/** v1.141 Sabretooth link-health sessions. Display only.
 * One upstream route, called only by the server fetcher: the path string is not in this file.
 * Read-only: GET only. No command path, no write route, no topic strings, no MQTT.
 * Validator uses exactKeys at every object level (order-free key-set equality).
 * Keep-last-known-dimmed on fetch errors matches stepTransitions, including 401/403.
 * Own 30 s setTimeout chain, paused while hidden. Generation + abort: a superseded abort is never a timeout.
 */
import { UNAUTH, TOKEN_UNSET, isTimeout, isTokenUnset, httpText } from "./errtext.mjs";
import { parseIso, fmtDur } from "./link-health.mjs";

var SESSIONS_POLL_MS = 30000;
var CLIENT_TIMEOUT_MS = 10000;
var WINDOW_DEFAULT = 86400;
var WINDOW_MIN = 60;
var WINDOW_MAX = 86400;
var LIMIT_DEFAULT = 200;
var LIMIT_MIN = 1;
var LIMIT_MAX = 500;
var PARAM_RE = /^[1-9][0-9]{0,4}$/;
var LISBON = "Europe/Lisbon";
var LISBON_LABEL = " (Lisbon)";
var SOURCE = "sabretooth_link_sessions";
var ORDER = "newest_first";
var SCHEMA_VERSION = 1;
var C_PRIMARY = "#e5e7eb";
var C_MUTED = "#9ca3af";
var C_SUBTLE = "#6b7280";
var OPACITY_KEPT = 0.6;
var SEP = " \u00b7 ";
var DASH = "\u2014";
var PREFIX = "Sabretooth link sessions";
var LOADING = "loading\u2026";
var LABEL = "link-health sessions";
var WAITING = "waiting for first Sabretooth status";
var EMPTY_WINDOW = "no completed sessions in this window";
var FOOTER = "Memory-only tracker (resets on API restart; completed online sessions only).";
var E_OLD_API = "link-health sessions need magneto-api 0.137.0";
var E_BAD = "link-health sessions unavailable (bad payload)";
var E_SCHEMA = "link-health sessions: unsupported schema";
var E_TIMEOUT = "link-health sessions timeout";
var E_UNREACH = "link-health sessions unreachable";
var E_422 = "link-health sessions: query rejected by the API (HTTP 422)";
var HTTP_RE = /^link-health sessions unavailable \(HTTP ([1-5][0-9][0-9])\)$/;
var STATES = ["online", "offline", "stale", "unknown"];
var REASONS = ["never_seen", "api_mqtt_link_down", "not_seen_since_reconnect"];
var TOPIC_RE = /^[^#+\s]+$/;
var TOP_KEYS = ["schema_version", "source", "topic", "as_of", "as_of_t", "state", "stale_reason", "window_s", "limit", "covered_s", "complete", "total_sessions", "returned", "truncated", "order", "summary", "open_session", "counter", "api_mqtt", "sessions"];
var SUMMARY_KEYS = ["complete", "last_s", "min_s", "median_s", "max_s"];
var ITEM_KEYS = ["seq", "started_at", "started_t", "ended_at", "ended_t", "duration_s", "ended_age_s"];
var OPEN_KEYS = ["started_at", "started_t", "elapsed_s"];
var COUNTER_KEYS = ["boot_t", "start", "uptime_s", "first_status_at", "memory_only", "reset_on_restart"];
var API_MQTT_KEYS = ["link", "down_for_s", "grace_s", "disconnects_total"];

function fin(v) { return typeof v === "number" && Number.isFinite(v); }
function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function intGe0(v) { return typeof v === "number" && Number.isInteger(v) && v >= 0; }
function intGe1(v) { return typeof v === "number" && Number.isInteger(v) && v >= 1; }

function exactKeys(v, keys) {
  if (!obj(v)) return false;
  var got = Object.keys(v);
  if (got.length !== keys.length) return false;
  for (var i = 0; i < keys.length; i++) if (!(keys[i] in v)) return false;
  return true;
}

function parseOne(values, def, min, max) {
  if (!Array.isArray(values)) return null;
  if (values.length === 0) return def;
  if (values.length > 1) return null;
  var raw = values[0];
  if (typeof raw !== "string" || !PARAM_RE.test(raw)) return null;
  var n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) return null;
  return n;
}

function parseSessionsParams(windowVals, limitVals) {
  var w = parseOne(windowVals, WINDOW_DEFAULT, WINDOW_MIN, WINDOW_MAX);
  var l = parseOne(limitVals, LIMIT_DEFAULT, LIMIT_MIN, LIMIT_MAX);
  if (w == null || l == null) return null;
  return { windowS: w, limit: l };
}

function bad() { return { ok: false, code: 200, error: E_BAD }; }
function schema() { return { ok: false, code: 200, error: E_SCHEMA }; }

function fmtSessDur(s) {
  if (!fin(s) || s < 0) return DASH;
  if (s < 60) return s.toFixed(1) + " s";
  return fmtDur(s);
}

function windowText(windowS) {
  if (windowS === 86400) return "24 h";
  return fmtSessDur(windowS);
}

function lisbonStamp(epochS) {
  if (!fin(epochS)) return null;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: LISBON, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
    }).format(new Date(epochS * 1000)) + LISBON_LABEL;
  } catch (e) {
    return null;
  }
}

function normItem(row, wantSeq) {
  if (!exactKeys(row, ITEM_KEYS)) return null;
  if (!intGe1(row.seq) || row.seq !== wantSeq) return null;
  if (!parseIso(row.started_at) || !parseIso(row.ended_at)) return null;
  if (!fin(row.started_t) || !fin(row.ended_t) || row.started_t > row.ended_t) return null;
  if (!fin(row.duration_s) || row.duration_s < 0) return null;
  if (!fin(row.ended_age_s) || row.ended_age_s < 0) return null;
  return {
    seq: row.seq,
    started_at: row.started_at,
    started_t: row.started_t,
    ended_at: row.ended_at,
    ended_t: row.ended_t,
    duration_s: row.duration_s,
    ended_age_s: row.ended_age_s,
  };
}

function normOpen(open) {
  if (open === null) return null;
  if (!exactKeys(open, OPEN_KEYS)) return false;
  if (!parseIso(open.started_at) || !fin(open.started_t)) return false;
  if (!fin(open.elapsed_s) || open.elapsed_s < 0) return false;
  return { started_at: open.started_at, started_t: open.started_t, elapsed_s: open.elapsed_s };
}

function normalizeLinkHealthSessions(raw, wantWindowS, wantLimit) {
  if (!obj(raw)) return bad();
  if (!Number.isInteger(raw.schema_version)) return bad();
  if (raw.schema_version !== SCHEMA_VERSION) return schema();
  if (!exactKeys(raw, TOP_KEYS)) return bad();
  if (raw.source !== SOURCE) return bad();
  if (typeof raw.topic !== "string" || raw.topic.length < 1 || raw.topic.length > 128 || !TOPIC_RE.test(raw.topic)) return bad();
  if (!parseIso(raw.as_of) || !fin(raw.as_of_t)) return bad();
  if (STATES.indexOf(raw.state) < 0) return bad();
  if (!(raw.stale_reason === null || REASONS.indexOf(raw.stale_reason) >= 0)) return bad();
  if (!Number.isInteger(raw.window_s) || raw.window_s < WINDOW_MIN || raw.window_s > WINDOW_MAX) return bad();
  if (!Number.isInteger(raw.limit) || raw.limit < LIMIT_MIN || raw.limit > LIMIT_MAX) return bad();
  if (wantWindowS != null && raw.window_s !== wantWindowS) return bad();
  if (wantLimit != null && raw.limit !== wantLimit) return bad();
  if (!fin(raw.covered_s) || raw.covered_s < 0 || raw.covered_s > raw.window_s) return bad();
  if (typeof raw.complete !== "boolean" || raw.complete !== (raw.covered_s >= raw.window_s)) return bad();
  if (!intGe0(raw.total_sessions) || !intGe0(raw.returned)) return bad();
  if (!Array.isArray(raw.sessions) || raw.returned !== raw.sessions.length) return bad();
  if (raw.returned > raw.limit || raw.returned > raw.total_sessions) return bad();
  if (typeof raw.truncated !== "boolean" || raw.truncated !== (raw.total_sessions > raw.limit)) return bad();
  if (raw.order !== ORDER) return bad();
  var sum = raw.summary;
  if (!exactKeys(sum, SUMMARY_KEYS)) return bad();
  if (sum.complete !== raw.total_sessions) return bad();
  if (raw.total_sessions === 0) {
    if (!(sum.last_s === null && sum.min_s === null && sum.median_s === null && sum.max_s === null)) return bad();
  } else {
    if (!fin(sum.last_s) || sum.last_s < 0) return bad();
    if (!fin(sum.min_s) || sum.min_s < 0) return bad();
    if (!fin(sum.median_s) || sum.median_s < 0) return bad();
    if (!fin(sum.max_s) || sum.max_s < 0) return bad();
    if (sum.min_s > sum.median_s || sum.median_s > sum.max_s) return bad();
    if (sum.min_s > sum.last_s || sum.last_s > sum.max_s) return bad();
  }
  var open = normOpen(raw.open_session);
  if (open === false) return bad();
  var c = raw.counter, a = raw.api_mqtt;
  if (!exactKeys(c, COUNTER_KEYS) || !exactKeys(a, API_MQTT_KEYS)) return bad();
  if (!fin(c.boot_t) || !parseIso(c.start) || !fin(c.uptime_s) || c.uptime_s < 0) return bad();
  if (!(c.first_status_at === null || parseIso(c.first_status_at))) return bad();
  if (c.memory_only !== true || c.reset_on_restart !== true) return bad();
  if (a.link !== "up" && a.link !== "down") return bad();
  if (!(a.down_for_s === null || (fin(a.down_for_s) && a.down_for_s >= 0))) return bad();
  if ((a.link === "up") !== (a.down_for_s === null)) return bad();
  if (!fin(a.grace_s) || a.grace_s < 0) return bad();
  if (!intGe0(a.disconnects_total)) return bad();
  var out = [], i, row;
  for (i = 0; i < raw.sessions.length; i++) {
    row = normItem(raw.sessions[i], raw.total_sessions - i);
    if (!row) return bad();
    out.push(row);
  }
  return { ok: true, body: pickLinkHealthSessions({
    schema_version: 1,
    source: SOURCE,
    topic: raw.topic,
    as_of: raw.as_of,
    as_of_t: raw.as_of_t,
    state: raw.state,
    stale_reason: raw.stale_reason,
    window_s: raw.window_s,
    limit: raw.limit,
    covered_s: raw.covered_s,
    complete: raw.complete,
    total_sessions: raw.total_sessions,
    returned: raw.returned,
    truncated: raw.truncated,
    order: ORDER,
    summary: { complete: sum.complete, last_s: sum.last_s, min_s: sum.min_s, median_s: sum.median_s, max_s: sum.max_s },
    open_session: open,
    counter: {
      boot_t: c.boot_t,
      start: c.start,
      uptime_s: c.uptime_s,
      first_status_at: c.first_status_at,
      memory_only: true,
      reset_on_restart: true,
    },
    api_mqtt: { link: a.link, down_for_s: a.down_for_s, grace_s: a.grace_s, disconnects_total: a.disconnects_total },
    sessions: out,
  }) };
}

function pickLinkHealthSessions(body) {
  var items = [], i, row;
  for (i = 0; i < body.sessions.length; i++) {
    row = body.sessions[i];
    items.push({
      seq: row.seq,
      started_at: row.started_at,
      started_t: row.started_t,
      ended_at: row.ended_at,
      ended_t: row.ended_t,
      duration_s: row.duration_s,
      ended_age_s: row.ended_age_s,
    });
  }
  var open = body.open_session === null ? null : {
    started_at: body.open_session.started_at,
    started_t: body.open_session.started_t,
    elapsed_s: body.open_session.elapsed_s,
  };
  return {
    schema_version: body.schema_version,
    source: body.source,
    topic: body.topic,
    as_of: body.as_of,
    as_of_t: body.as_of_t,
    state: body.state,
    stale_reason: body.stale_reason,
    window_s: body.window_s,
    limit: body.limit,
    covered_s: body.covered_s,
    complete: body.complete,
    total_sessions: body.total_sessions,
    returned: body.returned,
    truncated: body.truncated,
    order: body.order,
    summary: {
      complete: body.summary.complete,
      last_s: body.summary.last_s,
      min_s: body.summary.min_s,
      median_s: body.summary.median_s,
      max_s: body.summary.max_s,
    },
    open_session: open,
    counter: {
      boot_t: body.counter.boot_t,
      start: body.counter.start,
      uptime_s: body.counter.uptime_s,
      first_status_at: body.counter.first_status_at,
      memory_only: body.counter.memory_only,
      reset_on_restart: body.counter.reset_on_restart,
    },
    api_mqtt: {
      link: body.api_mqtt.link,
      down_for_s: body.api_mqtt.down_for_s,
      grace_s: body.api_mqtt.grace_s,
      disconnects_total: body.api_mqtt.disconnects_total,
    },
    sessions: items,
  };
}

function mapLinkHealthSessionsHttp(status) {
  if (status === 401 || status === 403) return { ok: false, code: 401, error: UNAUTH };
  if (status === 404) return { ok: false, code: 404, error: E_OLD_API };
  if (status === 422) return { ok: false, code: 422, error: E_422 };
  if (typeof status === "number" && status !== 200) return { ok: false, code: status, error: httpText("link-health sessions", status) };
  return { ok: false, code: 0, error: E_UNREACH };
}

function catchLinkHealthSessions(err, hasResponse) {
  if (isTimeout(err)) return E_TIMEOUT;
  if (hasResponse === true) return E_BAD;
  if (isTokenUnset(err)) return TOKEN_UNSET;
  return E_UNREACH;
}

function safeError(input) {
  var code = input && fin(input.code) ? input.code : 0;
  if (input && input.kind === "token_unset") return TOKEN_UNSET;
  if (code === 401) return UNAUTH;
  var e = input && typeof input.error === "string" ? input.error : "";
  if (e === E_OLD_API || e === E_BAD || e === E_SCHEMA || e === E_TIMEOUT || e === E_UNREACH || e === TOKEN_UNSET || e === UNAUTH || e === E_422) return e;
  if (HTTP_RE.test(e)) return e;
  return E_UNREACH;
}

function createLinkHealthSessionsState() {
  return {
    data: null,
    error: null,
    code: null,
    seen: false,
    windowS: WINDOW_DEFAULT,
    limit: LIMIT_DEFAULT,
    kept: false,
  };
}

function stepLinkHealthSessions(prev, input) {
  var p = prev || createLinkHealthSessionsState();
  if (!input || input.ok !== true) {
    var code = input && fin(input.code) ? input.code : 0;
    var err = code === 401 ? UNAUTH : safeError(input);
    if (input && input.kind === "token_unset") err = TOKEN_UNSET;
    return { data: p.data, error: err, code: code, seen: true, windowS: p.windowS, limit: p.limit, kept: !!p.data };
  }
  var n = normalizeLinkHealthSessions(input.body);
  if (!n.ok) {
    return { data: p.data, error: n.error, code: n.code, seen: true, windowS: p.windowS, limit: p.limit, kept: !!p.data };
  }
  return { data: n.body, error: null, code: 200, seen: true, windowS: p.windowS, limit: p.limit, kept: false };
}

function summaryForData(d, kept) {
  var text = PREFIX;
  var cold = d.state === "unknown" && d.stale_reason === "never_seen";
  if (cold) {
    text += SEP + WAITING;
  } else if (d.total_sessions === 0) {
    text += SEP + "0 complete in " + windowText(d.window_s);
  } else {
    text += SEP + d.total_sessions + " complete (last " + fmtSessDur(d.summary.last_s) + SEP + "med " + fmtSessDur(d.summary.median_s) + SEP + "max " + fmtSessDur(d.summary.max_s) + ")";
    if (d.truncated) text += SEP + "showing " + d.returned + " of " + d.total_sessions;
  }
  if (d.open_session !== null) text += SEP + "open " + fmtSessDur(d.open_session.elapsed_s);
  if (kept) text += SEP + "kept";
  return text;
}

function emptyNote(d) {
  if (!d || d.sessions.length !== 0) return "";
  var cold = d.state === "unknown" && d.stale_reason === "never_seen";
  var note = cold ? WAITING : EMPTY_WINDOW;
  if (d.api_mqtt.disconnects_total > 0) note += SEP + "API MQTT gap (disconnects " + d.api_mqtt.disconnects_total + ")";
  return note;
}

function buildLinkHealthSessionsView(state) {
  var s = state || createLinkHealthSessionsState();
  var view = {
    summary: PREFIX + SEP + LOADING,
    rows: [],
    table: [],
    emptyNote: "",
    footer: FOOTER,
    kept: false,
    dim: false,
    loading: !s.seen,
    error: null,
    opacity: 1,
    data: s.data,
  };
  if (!s.seen) return view;
  if (!s.data) {
    view.loading = false;
    view.error = s.error || E_UNREACH;
    view.summary = PREFIX + SEP + view.error;
    return view;
  }
  var d = s.data;
  view.loading = false;
  view.summary = summaryForData(d, !!s.kept);
  view.rows = [
    { label: "Window", value: windowText(d.window_s) + SEP + "covered " + fmtDur(d.covered_s) + (d.complete ? "" : SEP + "partial") },
    { label: "Completed", value: String(d.summary.complete) },
    { label: "Last / Min / Median / Max", value: (d.summary.last_s === null ? DASH : fmtDur(d.summary.last_s)) + " / " + (d.summary.min_s === null ? DASH : fmtDur(d.summary.min_s)) + " / " + (d.summary.median_s === null ? DASH : fmtDur(d.summary.median_s)) + " / " + (d.summary.max_s === null ? DASH : fmtDur(d.summary.max_s)) },
    { label: "Open session", value: d.open_session === null ? DASH : ("started " + (lisbonStamp(d.open_session.started_t) || DASH) + SEP + "elapsed " + fmtSessDur(d.open_session.elapsed_s)) },
  ];
  var i, item;
  for (i = 0; i < d.sessions.length; i++) {
    item = d.sessions[i];
    view.table.push({
      seq: item.seq,
      started: lisbonStamp(item.started_t) || DASH,
      ended: lisbonStamp(item.ended_t) || DASH,
      duration: fmtDur(item.duration_s),
      age: fmtDur(item.ended_age_s),
    });
  }
  view.emptyNote = emptyNote(d);
  if (s.error) {
    view.error = s.error;
    if (s.kept) {
      view.kept = true;
      view.dim = true;
      view.opacity = OPACITY_KEPT;
    }
  }
  return view;
}

function createLinkHealthSessionsController(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var state = createLinkHealthSessionsState();
  var timer;
  var seq = 0;
  var current = null;
  var inflight = false;
  var stopped = false;
  var hidden = function () {
    if (!doc) return false;
    if (doc.visibilityState === "hidden") return true;
    if (doc.hidden === true) return true;
    return false;
  };

  function emit() { opts.onView(buildLinkHealthSessionsView(state), state); }

  async function issue() {
    if (stopped) return;
    if (inflight) return;
    inflight = true;
    var id = ++seq;
    if (current) current.abort();
    var ac = new AbortController();
    current = ac;
    var timedOut = false;
    var timeoutSignal = AbortSignal.timeout(CLIENT_TIMEOUT_MS);
    var onTimeout = function () { timedOut = true; ac.abort(); };
    if (timeoutSignal.aborted) onTimeout();
    else timeoutSignal.addEventListener("abort", onTimeout);
    var input = null;
    var threw = null;
    try {
      input = await opts.fetchFn(ac.signal);
    } catch (e) {
      threw = e;
    }
    timeoutSignal.removeEventListener("abort", onTimeout);
    inflight = false;
    if (id !== seq || stopped) return;
    if (threw) {
      if (timedOut || (threw && threw.name === "TimeoutError")) input = { ok: false, code: 0, error: E_TIMEOUT };
      else if (threw && threw.name === "AbortError") input = { ok: false, code: 0, error: E_UNREACH };
      else input = { ok: false, code: 0, error: catchLinkHealthSessions(threw, false) };
    }
    state = stepLinkHealthSessions(state, input);
    emit();
  }

  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await issue();
      schedule();
    }, SESSIONS_POLL_MS);
  };

  var kick = async function () { clearT(timer); await issue(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };

  return {
    start: async function () { stopped = false; if (doc) doc.addEventListener("visibilitychange", onVis); await kick(); },
    stop: function () {
      stopped = true;
      seq += 1;
      inflight = false;
      clearT(timer);
      if (current) current.abort();
      if (doc) doc.removeEventListener("visibilitychange", onVis);
    },
    getState: function () { return state; },
    get seq() { return seq; },
  };
}

export {
  SESSIONS_POLL_MS, CLIENT_TIMEOUT_MS, WINDOW_DEFAULT, WINDOW_MIN, WINDOW_MAX, LIMIT_DEFAULT, LIMIT_MIN, LIMIT_MAX,
  PARAM_RE, LISBON, LISBON_LABEL, SOURCE, ORDER, SCHEMA_VERSION, C_PRIMARY, C_MUTED, C_SUBTLE, OPACITY_KEPT,
  PREFIX, SEP, DASH, LOADING, LABEL, WAITING, EMPTY_WINDOW, FOOTER, UNAUTH, TOKEN_UNSET,
  E_OLD_API, E_BAD, E_SCHEMA, E_TIMEOUT, E_UNREACH, E_422, STATES, REASONS,
  TOP_KEYS, SUMMARY_KEYS, ITEM_KEYS, OPEN_KEYS, COUNTER_KEYS, API_MQTT_KEYS,
  exactKeys, parseSessionsParams, normalizeLinkHealthSessions, pickLinkHealthSessions,
  mapLinkHealthSessionsHttp, catchLinkHealthSessions, safeError, lisbonStamp, fmtDur, fmtSessDur,
  createLinkHealthSessionsState, stepLinkHealthSessions, buildLinkHealthSessionsView, createLinkHealthSessionsController,
};
