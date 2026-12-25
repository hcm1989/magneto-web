/** v1.123 Mystique power continuity gaps. Display only.
 * One upstream route, called only by the server fetcher: the path string is not in this file.
 * Read-only: GET only. No command path, no write route, no topic strings, no MQTT.
 * Validator uses exactKeys at every object level (order-free key-set equality).
 * Keep-last-known-dimmed on fetch errors matches stepTransitions, including 401/403 and 503.
 * Own 30 s setTimeout chain, paused while hidden. Generation + abort: a superseded abort is never a timeout.
 */
import { UNAUTH, TOKEN_UNSET, isTimeout, isTokenUnset, httpText } from "./errtext.mjs";
import { parseIso } from "./link-health.mjs";
import { isWaiting } from "./waiting.mjs";

var GAPS_POLL_MS = 30000;
var CLIENT_TIMEOUT_MS = 10000;
var WINDOW_DEFAULT = 3600;
var WINDOW_MIN = 60;
var WINDOW_MAX = 3600;
var LIMIT_DEFAULT = 200;
var LIMIT_MIN = 1;
var LIMIT_MAX = 500;
var PARAM_RE = /^[1-9][0-9]{0,4}$/;
var LISBON = "Europe/Lisbon";
var LISBON_LABEL = " (Lisbon)";
var SOURCE = "magneto-api live receive of power_w";
var ORDER = "newest_first";
var C_NUM = "#e5e7eb";
var C_MUTED = "#9ca3af";
var C_GREY = "#6b7280";
var C_AMBER = "#f0d78c";
var C_ACCENT = "#7dd3fc";
var OPACITY_STALE = 0.6;
var SEP = " \u00b7 ";
var DASH = "\u2014";
var TITLE = "Mystique continuity \u00b7 gaps \u00b7 read-only";
var CAPTION = "Receive holes in power_w as classified by magneto-api, not Mystique uptime.";
var LOADING = "loading\u2026";
var LABEL = "continuity gaps";
var WAITING = "no power_w history yet (FastAPI 503)";
var EMPTY_WINDOW = "no receive holes in this window";
var E_OLD_API = "continuity gaps need magneto-api 0.131.0";
var E_BAD = "continuity gaps unavailable (bad payload)";
var E_SCHEMA = "continuity gaps: unsupported schema";
var E_TIMEOUT = "continuity gaps timeout";
var E_UNREACH = "continuity gaps unreachable";
var E_422 = "continuity gaps: query rejected by the API (HTTP 422)";
var HTTP_RE = /^continuity gaps unavailable \(HTTP ([1-5][0-9][0-9])\)$/;
var VALID_KINDS = ["api_gap", "disconnect", "gap"];
var WINDOW_PRESETS = [
  { id: "5m", windowS: 300, text: "5 min" },
  { id: "15m", windowS: 900, text: "15 min" },
  { id: "30m", windowS: 1800, text: "30 min" },
  { id: "1h", windowS: 3600, text: "1 h" },
];
var LIMIT_PRESETS = [
  { id: "50", limit: 50, text: "50" },
  { id: "200", limit: 200, text: "200" },
  { id: "500", limit: 500, text: "500" },
];
var TOP_KEYS = ["schema_version", "source", "topic", "as_of", "as_of_t", "gap_threshold_s", "window_s", "limit", "counter", "api_mqtt", "window", "ring", "total_gaps", "returned", "truncated", "limit_truncated", "ring_truncated", "order", "gaps"];
var COUNTER_KEYS = ["boot_t", "start", "uptime_s", "memory_only", "reset_on_restart"];
var API_MQTT_KEYS = ["link", "down_for_s", "grace_s"];
var WINDOW_KEYS = ["window_s", "coverage_start", "covered_s", "complete", "samples", "online_s", "gap_s", "api_gaps", "api_gap_s", "disconnects", "sessions", "max_gap_s"];
var SESSION_KEYS = ["complete", "open", "last_s", "min_s", "median_s", "max_s"];
var RING_KEYS = ["cap", "kept", "history_window_s", "truncated"];
var ITEM_KEYS = ["seq", "kind", "start", "end", "t0", "t1", "dur_s", "start_age_s", "open"];

function fin(v) { return typeof v === "number" && Number.isFinite(v); }
function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function intGe0(v) { return typeof v === "number" && Number.isInteger(v) && v >= 0; }
function intGe1(v) { return typeof v === "number" && Number.isInteger(v) && v >= 1; }
function finGe0(v) { return fin(v) && v >= 0; }
function numOrNull(v) { return v === null || finGe0(v); }

function exactKeys(v, keys) {
  if (!obj(v)) return false;
  var got = Object.keys(v);
  if (got.length !== keys.length) return false;
  for (var i = 0; i < keys.length; i++) if (!(keys[i] in v)) return false;
  return true;
}

function isoOk(s) {
  var p = parseIso(s);
  return !!(p && p.off);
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

function parseGapsParams(windowVals, limitVals) {
  var w = parseOne(windowVals, WINDOW_DEFAULT, WINDOW_MIN, WINDOW_MAX);
  var l = parseOne(limitVals, LIMIT_DEFAULT, LIMIT_MIN, LIMIT_MAX);
  if (w == null || l == null) return null;
  return { windowS: w, limit: l };
}

function bad() { return { ok: false, code: 200, error: E_BAD }; }
function schema() { return { ok: false, code: 200, error: E_SCHEMA }; }

function normItem(row, prevSeq) {
  if (!exactKeys(row, ITEM_KEYS)) return null;
  if (!intGe1(row.seq)) return null;
  if (prevSeq !== null && row.seq !== prevSeq - 1) return null;
  if (VALID_KINDS.indexOf(row.kind) < 0) return null;
  if (!isoOk(row.start) || !isoOk(row.end)) return null;
  if (!fin(row.t0) || !fin(row.t1) || row.t1 < row.t0) return null;
  if (!finGe0(row.dur_s) || Math.abs(row.dur_s - (row.t1 - row.t0)) > 1e-6) return null;
  if (!finGe0(row.start_age_s)) return null;
  if (typeof row.open !== "boolean") return null;
  return {
    seq: row.seq,
    kind: row.kind,
    start: row.start,
    end: row.end,
    t0: row.t0,
    t1: row.t1,
    dur_s: row.dur_s,
    start_age_s: row.start_age_s,
    open: row.open,
  };
}

function normalizeContinuityGaps(body, expectedWindowS, expectedLimit) {
  if (!obj(body)) return bad();
  if (!Number.isInteger(body.schema_version)) return bad();
  if (body.schema_version !== 1) return schema();
  if (!exactKeys(body, TOP_KEYS)) return bad();
  if (body.source !== SOURCE) return bad();
  if (typeof body.topic !== "string" || body.topic.length < 1 || body.topic.length > 128) return bad();
  if (!isoOk(body.as_of) || !fin(body.as_of_t)) return bad();
  if (!finGe0(body.gap_threshold_s)) return bad();
  if (!Number.isInteger(body.window_s) || body.window_s < WINDOW_MIN || body.window_s > WINDOW_MAX) return bad();
  if (!Number.isInteger(body.limit) || body.limit < LIMIT_MIN || body.limit > LIMIT_MAX) return bad();
  if (expectedWindowS != null && body.window_s !== expectedWindowS) return bad();
  if (expectedLimit != null && body.limit !== expectedLimit) return bad();
  if (!intGe0(body.total_gaps) || !intGe0(body.returned)) return bad();
  if (body.returned > body.limit || body.returned > body.total_gaps) return bad();
  if (body.returned !== Math.min(body.limit, body.total_gaps)) return bad();
  if (typeof body.truncated !== "boolean" || typeof body.limit_truncated !== "boolean" || typeof body.ring_truncated !== "boolean") return bad();
  if (body.limit_truncated !== (body.total_gaps > body.limit)) return bad();
  if (body.order !== ORDER) return bad();
  var c = body.counter, a = body.api_mqtt, w = body.window, r = body.ring, items = body.gaps;
  if (!exactKeys(c, COUNTER_KEYS)) return bad();
  if (!exactKeys(w, WINDOW_KEYS) || !exactKeys(w.sessions, SESSION_KEYS)) return bad();
  if (!exactKeys(r, RING_KEYS) || !exactKeys(a, API_MQTT_KEYS)) return bad();
  if (!fin(c.boot_t) || !isoOk(c.start) || !finGe0(c.uptime_s)) return bad();
  if (c.memory_only !== true || c.reset_on_restart !== true) return bad();
  if (a.link !== "up" && a.link !== "down") return bad();
  if (!(a.down_for_s === null || finGe0(a.down_for_s))) return bad();
  if (!finGe0(a.grace_s)) return bad();
  if (w.window_s !== body.window_s) return bad();
  if (!fin(w.coverage_start) || !finGe0(w.covered_s) || typeof w.complete !== "boolean") return bad();
  if (!intGe0(w.samples) || !finGe0(w.online_s) || !finGe0(w.gap_s) || !intGe0(w.api_gaps) || !finGe0(w.api_gap_s) || !intGe0(w.disconnects) || !finGe0(w.max_gap_s)) return bad();
  if (!intGe0(w.sessions.complete) || !intGe0(w.sessions.open)) return bad();
  if (!numOrNull(w.sessions.last_s) || !numOrNull(w.sessions.min_s) || !numOrNull(w.sessions.median_s) || !numOrNull(w.sessions.max_s)) return bad();
  if (!intGe0(r.cap) || !intGe0(r.kept) || !finGe0(r.history_window_s) || typeof r.truncated !== "boolean") return bad();
  if (body.ring_truncated !== r.truncated) return bad();
  if (body.truncated !== (body.limit_truncated || body.ring_truncated)) return bad();
  if (!Array.isArray(items) || items.length !== body.returned) return bad();
  var out = [], prev = null, i, row;
  for (i = 0; i < items.length; i++) {
    row = normItem(items[i], prev);
    if (!row) return bad();
    if (row.open === true && i !== 0) return bad();
    if (row.open === true && w.sessions.open !== 0) return bad();
    if (row.open === true && row.seq !== body.total_gaps) return bad();
    if (row.open === true && row.t1 !== body.as_of_t) return bad();
    prev = row.seq;
    out.push(row);
  }
  if (out.length && out[0].seq !== body.total_gaps) return bad();
  if (w.sessions.open === 0 && body.total_gaps >= 1) {
    if (!out.length || out[0].open !== true) return bad();
  }
  return { ok: true, body: pickContinuityGaps({
    schema_version: 1,
    source: SOURCE,
    topic: body.topic,
    as_of: body.as_of,
    as_of_t: body.as_of_t,
    gap_threshold_s: body.gap_threshold_s,
    window_s: body.window_s,
    limit: body.limit,
    counter: {
      boot_t: c.boot_t,
      start: c.start,
      uptime_s: c.uptime_s,
      memory_only: true,
      reset_on_restart: true,
    },
    api_mqtt: { link: a.link, down_for_s: a.down_for_s, grace_s: a.grace_s },
    window: {
      window_s: w.window_s,
      coverage_start: w.coverage_start,
      covered_s: w.covered_s,
      complete: w.complete,
      samples: w.samples,
      online_s: w.online_s,
      gap_s: w.gap_s,
      api_gaps: w.api_gaps,
      api_gap_s: w.api_gap_s,
      disconnects: w.disconnects,
      sessions: {
        complete: w.sessions.complete,
        open: w.sessions.open,
        last_s: w.sessions.last_s,
        min_s: w.sessions.min_s,
        median_s: w.sessions.median_s,
        max_s: w.sessions.max_s,
      },
      max_gap_s: w.max_gap_s,
    },
    ring: { cap: r.cap, kept: r.kept, history_window_s: r.history_window_s, truncated: r.truncated },
    total_gaps: body.total_gaps,
    returned: body.returned,
    truncated: body.truncated,
    limit_truncated: body.limit_truncated,
    ring_truncated: body.ring_truncated,
    order: ORDER,
    gaps: out,
  }) };
}

function pickContinuityGaps(body) {
  var items = [], i, row;
  for (i = 0; i < body.gaps.length; i++) {
    row = body.gaps[i];
    items.push({
      seq: row.seq,
      kind: row.kind,
      start: row.start,
      end: row.end,
      t0: row.t0,
      t1: row.t1,
      dur_s: row.dur_s,
      start_age_s: row.start_age_s,
      open: row.open,
    });
  }
  return {
    schema_version: body.schema_version,
    source: body.source,
    topic: body.topic,
    as_of: body.as_of,
    as_of_t: body.as_of_t,
    gap_threshold_s: body.gap_threshold_s,
    window_s: body.window_s,
    limit: body.limit,
    counter: {
      boot_t: body.counter.boot_t,
      start: body.counter.start,
      uptime_s: body.counter.uptime_s,
      memory_only: body.counter.memory_only,
      reset_on_restart: body.counter.reset_on_restart,
    },
    api_mqtt: {
      link: body.api_mqtt.link,
      down_for_s: body.api_mqtt.down_for_s,
      grace_s: body.api_mqtt.grace_s,
    },
    window: {
      window_s: body.window.window_s,
      coverage_start: body.window.coverage_start,
      covered_s: body.window.covered_s,
      complete: body.window.complete,
      samples: body.window.samples,
      online_s: body.window.online_s,
      gap_s: body.window.gap_s,
      api_gaps: body.window.api_gaps,
      api_gap_s: body.window.api_gap_s,
      disconnects: body.window.disconnects,
      sessions: {
        complete: body.window.sessions.complete,
        open: body.window.sessions.open,
        last_s: body.window.sessions.last_s,
        min_s: body.window.sessions.min_s,
        median_s: body.window.sessions.median_s,
        max_s: body.window.sessions.max_s,
      },
      max_gap_s: body.window.max_gap_s,
    },
    ring: {
      cap: body.ring.cap,
      kept: body.ring.kept,
      history_window_s: body.ring.history_window_s,
      truncated: body.ring.truncated,
    },
    total_gaps: body.total_gaps,
    returned: body.returned,
    truncated: body.truncated,
    limit_truncated: body.limit_truncated,
    ring_truncated: body.ring_truncated,
    order: body.order,
    gaps: items,
  };
}

function mapGapsHttp(status, detail) {
  if (status === 401 || status === 403) return { ok: false, code: 401, error: UNAUTH };
  if (status === 404) return { ok: false, code: 404, error: E_OLD_API };
  if (status === 422) return { ok: false, code: 422, error: E_422 };
  if (status === 503 && detail === "no power_w history yet") return { ok: false, code: 503, error: WAITING };
  if (typeof status === "number" && status !== 200) return { ok: false, code: status, error: httpText("continuity gaps", status) };
  return { ok: false, code: 0, error: E_UNREACH };
}

function catchGaps(e, responded) {
  if (isTimeout(e)) return E_TIMEOUT;
  if (responded === true) return E_BAD;
  if (isTokenUnset(e)) return TOKEN_UNSET;
  return E_UNREACH;
}

function safeError(input) {
  var code = input && fin(input.code) ? input.code : 0;
  if (input && input.kind === "token_unset") return TOKEN_UNSET;
  if (code === 401) return UNAUTH;
  var e = input && typeof input.error === "string" ? input.error : "";
  if (e === E_OLD_API || e === E_BAD || e === E_SCHEMA || e === E_TIMEOUT || e === E_UNREACH || e === TOKEN_UNSET || e === UNAUTH || e === E_422 || e === WAITING) return e;
  if (HTTP_RE.test(e)) return e;
  return E_UNREACH;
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

function createGapsState() {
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

function clearGapsQuery(prev, windowS, limit) {
  var p = prev || createGapsState();
  return { data: null, error: null, code: null, seen: false, windowS: windowS, limit: limit, kept: false };
}

/** input: normalized result ({ok:true, body} | {ok:false, code, error}) or null (fetch threw). */
function stepGaps(prev, input) {
  var p = prev || createGapsState();
  if (!input || input.ok !== true) {
    var code = input && fin(input.code) ? input.code : 0;
    var err = code === 401 ? UNAUTH : safeError(input);
    if (input && input.kind === "token_unset") err = TOKEN_UNSET;
    return { data: p.data, error: err, code: code, seen: true, windowS: p.windowS, limit: p.limit, kept: !!p.data };
  }
  var n = normalizeContinuityGaps(input.body, p.windowS, p.limit);
  if (!n.ok) {
    return { data: p.data, error: n.error, code: n.code, seen: true, windowS: p.windowS, limit: p.limit, kept: !!p.data };
  }
  return { data: n.body, error: null, code: 200, seen: true, windowS: p.windowS, limit: p.limit, kept: false };
}

function rowView(item) {
  var start = lisbonStamp(item.t0) || DASH;
  var end = lisbonStamp(item.t1) || DASH;
  var text = "#" + item.seq + SEP + item.kind + SEP + start + SEP + end + SEP + item.dur_s + " s" + SEP + "started " + item.start_age_s + " s ago" + (item.open ? SEP + "open" : "");
  return {
    seq: item.seq,
    kind: item.kind,
    open: item.open,
    text: text,
    aria: "seq " + item.seq + ", " + item.kind + ", " + item.dur_s + " s" + (item.open ? ", open" : ""),
  };
}

function buildGapsCard(state) {
  var s = state || createGapsState();
  var d = s.data;
  var windows = WINDOW_PRESETS.map(function (p) {
    return { id: p.id, windowS: p.windowS, text: p.text, pressed: s.windowS === p.windowS };
  });
  var limits = LIMIT_PRESETS.map(function (p) {
    return { id: p.id, limit: p.limit, text: p.text, pressed: s.limit === p.limit };
  });
  var base = {
    title: TITLE,
    caption: CAPTION,
    windowS: s.windowS,
    limit: s.limit,
    windows: windows,
    limits: limits,
    badges: [],
    summary: null,
    rows: [],
    message: null,
    error: null,
    kept: false,
    dim: false,
    loading: false,
    empty: true,
    waiting: false,
    stateKey: "loading",
    aria: TITLE,
  };
  if (!d) {
    if (!s.seen) {
      base.loading = true;
      base.message = LOADING;
      base.stateKey = "loading";
      base.aria = TITLE + SEP + LOADING;
      return base;
    }
    base.error = s.error || E_UNREACH;
    base.message = base.error;
    base.waiting = isWaiting(base.error);
    base.stateKey = base.waiting ? "waiting" : "error";
    base.badges = [{ id: base.waiting ? "waiting" : "error", text: base.waiting ? "waiting" : "error" }];
    base.aria = TITLE + SEP + base.error;
    return base;
  }
  var badges = [];
  var kinds = {};
  var i;
  for (i = 0; i < d.gaps.length; i++) kinds[d.gaps[i].kind] = true;
  if (kinds.api_gap) badges.push({ id: "api_gap", text: "api_gap" });
  if (kinds.disconnect) badges.push({ id: "disconnect", text: "disconnect" });
  if (kinds.gap) badges.push({ id: "gap", text: "gap" });
  if (d.gaps.length && d.gaps[0].open) badges.push({ id: "open", text: "open" });
  if (d.api_mqtt.link === "down") badges.push({ id: "link_down", text: "link_down (" + d.api_mqtt.down_for_s + " s)" });
  if (d.limit_truncated) badges.push({ id: "limit_truncated", text: "showing " + d.returned + " of " + d.total_gaps });
  if (d.ring_truncated) badges.push({ id: "ring_truncated", text: "ring cap reached; older coverage missing" });
  if (d.truncated) badges.push({ id: "truncated", text: "truncated" });
  var noGaps = d.total_gaps === 0;
  if (noGaps) badges.push({ id: "no_gaps", text: "no_gaps" });
  if (s.kept) badges.push({ id: "kept", text: "kept" });
  if (s.error) badges.push({ id: isWaiting(s.error) ? "waiting" : "error", text: isWaiting(s.error) ? "waiting" : "error" });
  var summary = d.returned + " / " + d.total_gaps + " holes in " + d.window_s + " s" + SEP +
    "covered " + d.window.covered_s + " s (" + (d.window.complete ? "complete" : "partial") + ")" + SEP +
    "api_gaps " + d.window.api_gaps + SEP +
    "disconnects " + d.window.disconnects + SEP +
    "threshold " + d.gap_threshold_s + " s" + SEP +
    "ring " + d.ring.kept + "/" + d.ring.cap + SEP +
    "sessions.open " + d.window.sessions.open;
  var rows = [];
  for (i = 0; i < d.gaps.length; i++) rows.push(rowView(d.gaps[i]));
  var message = noGaps ? EMPTY_WINDOW : null;
  var error = s.error || null;
  var waiting = isWaiting(error);
  var stateKey = s.error ? (s.kept ? "kept" : waiting ? "waiting" : "error") : noGaps ? "no_gaps" : "ok";
  var aria = TITLE + (message ? SEP + message : "") + SEP + summary + (error ? SEP + error : "");
  return {
    title: TITLE,
    caption: CAPTION,
    windowS: s.windowS,
    limit: s.limit,
    windows: windows,
    limits: limits,
    badges: badges,
    summary: summary,
    rows: rows,
    message: message,
    error: error,
    kept: !!s.kept,
    dim: !!s.error,
    loading: false,
    empty: false,
    waiting: waiting,
    stateKey: stateKey,
    aria: aria,
  };
}

function createGapsPoller(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var state = createGapsState();
  var timer;
  var gen = 0;
  var current = null;
  var inflight = false;
  var stopped = false;
  var hidden = function () { return !!(doc && doc.hidden); };

  function emit() { opts.onCard(buildGapsCard(state), state); }

  async function issue() {
    if (stopped) return;
    if (inflight) return;
    inflight = true;
    var id = ++gen;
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
      input = await opts.fetchFn(state.windowS, state.limit, ac.signal);
    } catch (e) {
      threw = e;
    }
    timeoutSignal.removeEventListener("abort", onTimeout);
    inflight = false;
    if (id !== gen || stopped) return;
    if (threw) {
      if (timedOut || (threw && threw.name === "TimeoutError")) input = { ok: false, code: 0, error: E_TIMEOUT };
      else if (threw && threw.name === "AbortError") input = { ok: false, code: 0, error: E_UNREACH };
      else input = { ok: false, code: 0, error: catchGaps(threw, false) };
    }
    state = stepGaps(state, input);
    emit();
  }

  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await issue();
      schedule();
    }, GAPS_POLL_MS);
  };

  var kick = async function () { clearT(timer); await issue(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };

  function bumpAndClear(windowS, limit) {
    gen += 1;
    if (current) current.abort();
    inflight = false;
    state = clearGapsQuery(state, windowS, limit);
    emit();
  }

  return {
    start: async function () { if (doc) doc.addEventListener("visibilitychange", onVis); await kick(); },
    stop: function () {
      stopped = true;
      gen += 1;
      clearT(timer);
      if (current) current.abort();
      if (doc) doc.removeEventListener("visibilitychange", onVis);
    },
    selectWindow: function (windowS) {
      var n = typeof windowS === "number" ? windowS : parseOne([String(windowS)], null, WINDOW_MIN, WINDOW_MAX);
      if (n == null) return;
      bumpAndClear(n, state.limit);
      return kick();
    },
    selectLimit: function (limit) {
      var n = typeof limit === "number" ? limit : parseOne([String(limit)], null, LIMIT_MIN, LIMIT_MAX);
      if (n == null) return;
      bumpAndClear(state.windowS, n);
      return kick();
    },
    getState: function () { return state; },
    get gen() { return gen; },
  };
}

export {
  GAPS_POLL_MS, CLIENT_TIMEOUT_MS, WINDOW_DEFAULT, WINDOW_MIN, WINDOW_MAX, LIMIT_DEFAULT, LIMIT_MIN, LIMIT_MAX,
  PARAM_RE, LISBON, LISBON_LABEL, SOURCE, ORDER, C_NUM, C_MUTED, C_GREY, C_AMBER, C_ACCENT,
  OPACITY_STALE, TITLE, CAPTION, LOADING, LABEL, WAITING, EMPTY_WINDOW, UNAUTH, TOKEN_UNSET,
  E_OLD_API, E_BAD, E_SCHEMA, E_TIMEOUT, E_UNREACH, E_422, VALID_KINDS,
  WINDOW_PRESETS, LIMIT_PRESETS, TOP_KEYS, COUNTER_KEYS, API_MQTT_KEYS, WINDOW_KEYS, SESSION_KEYS, RING_KEYS, ITEM_KEYS,
  exactKeys, parseGapsParams, normalizeContinuityGaps, pickContinuityGaps,
  mapGapsHttp, catchGaps, safeError, lisbonStamp,
  createGapsState, clearGapsQuery, stepGaps, buildGapsCard, createGapsPoller,
};
