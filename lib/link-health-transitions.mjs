/** v1.120 Sabretooth link-health transitions. Display only.
 * One upstream route, called only by the server fetcher: the path string is not in this file.
 * Read-only: GET only. No command path, no write route, no topic strings, no MQTT.
 * Validator uses exactKeys at every object level (order-free key-set equality).
 * Keep-last-known-dimmed on fetch errors matches stepLedMode, including 401/403.
 * Own 30 s setTimeout chain, paused while hidden. Generation + abort: a superseded abort is never a timeout.
 */
import { UNAUTH, TOKEN_UNSET, isTimeout, isTokenUnset, httpText } from "./errtext.mjs";
import { parseIso, fmtDur } from "./link-health.mjs";

var TRANSITIONS_POLL_MS = 30000;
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
var SOURCE = "sabretooth_link_ring";
var ORDER = "newest_first";
var C_ONLINE = "#6ee7a8";
var C_OFFLINE = "#f0a8a8";
var C_NUM = "#e5e7eb";
var C_MUTED = "#9ca3af";
var C_GREY = "#6b7280";
var C_AMBER = "#f0d78c";
var C_ACCENT = "#7dd3fc";
var OPACITY_STALE = 0.6;
var SEP = " \u00b7 ";
var DASH = "\u2014";
var ARROW = "\u2192";
var TITLE = "Sabretooth link \u00b7 transitions \u00b7 read-only";
var CAPTION = "Memory-only ring (resets on API restart; LWT can arrive up to ~45 s after loss).";
var LOADING = "loading\u2026";
var LABEL = "link-health transitions";
var WAITING = "waiting for first Sabretooth status";
var EMPTY_WINDOW = "no transitions in this window";
var E_OLD_API = "link-health transitions need magneto-api 0.130.0";
var E_BAD = "link-health transitions unavailable (bad payload)";
var E_SCHEMA = "link-health transitions: unsupported schema";
var E_TIMEOUT = "link-health transitions timeout";
var E_UNREACH = "link-health transitions unreachable";
var E_422 = "link-health transitions: query rejected by the API (HTTP 422)";
var HTTP_RE = /^link-health transitions unavailable \(HTTP ([1-5][0-9][0-9])\)$/;
var STATES = ["online", "offline", "stale", "unknown"];
var REASONS = ["never_seen", "api_mqtt_link_down", "not_seen_since_reconnect"];
var VALID_KINDS = ["flip_online", "flip_offline", "baseline_online", "baseline_offline", "api_down", "api_up"];
var COUNTED_KINDS = ["flip_online", "flip_offline"];
var FROM_TO = ["online", "offline", "unknown"];
var WINDOW_PRESETS = [
  { id: "15m", windowS: 900, text: "15 min" },
  { id: "1h", windowS: 3600, text: "1 h" },
  { id: "6h", windowS: 21600, text: "6 h" },
  { id: "24h", windowS: 86400, text: "24 h" },
];
var LIMIT_PRESETS = [
  { id: "50", limit: 50, text: "50" },
  { id: "200", limit: 200, text: "200" },
  { id: "500", limit: 500, text: "500" },
];
var TOP_KEYS = ["schema_version", "source", "topic", "as_of", "as_of_t", "state", "stale_reason", "window_s", "limit", "covered_s", "complete", "total_in_window", "returned", "truncated", "limit_truncated", "ring_truncated", "order", "counter", "api_mqtt", "ring", "transitions"];
var COUNTER_KEYS = ["boot_t", "start", "uptime_s", "first_status_at", "memory_only", "reset_on_restart"];
var API_MQTT_KEYS = ["link", "down_for_s", "grace_s", "disconnects_total"];
var RING_KEYS = ["cap", "kept", "truncated_24h"];
var ITEM_KEYS = ["seq", "at", "t", "age_s", "kind", "counted", "from_state", "to_state", "api_down_before", "api_down_after"];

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

function parseTransitionsParams(windowVals, limitVals) {
  var w = parseOne(windowVals, WINDOW_DEFAULT, WINDOW_MIN, WINDOW_MAX);
  var l = parseOne(limitVals, LIMIT_DEFAULT, LIMIT_MIN, LIMIT_MAX);
  if (w == null || l == null) return null;
  return { windowS: w, limit: l };
}

function bad() { return { ok: false, code: 200, error: E_BAD }; }
function schema() { return { ok: false, code: 200, error: E_SCHEMA }; }

function countedOf(kind) {
  return kind === "flip_online" || kind === "flip_offline";
}

function normItem(row, prevSeq) {
  if (!exactKeys(row, ITEM_KEYS)) return null;
  if (!intGe1(row.seq)) return null;
  if (prevSeq !== null && !(row.seq < prevSeq)) return null;
  if (!parseIso(row.at)) return null;
  if (!fin(row.t)) return null;
  if (!fin(row.age_s) || row.age_s < 0) return null;
  if (VALID_KINDS.indexOf(row.kind) < 0) return null;
  if (typeof row.counted !== "boolean" || row.counted !== countedOf(row.kind)) return null;
  if (FROM_TO.indexOf(row.from_state) < 0 || FROM_TO.indexOf(row.to_state) < 0) return null;
  if (typeof row.api_down_before !== "boolean" || typeof row.api_down_after !== "boolean") return null;
  return {
    seq: row.seq,
    at: row.at,
    t: row.t,
    age_s: row.age_s,
    kind: row.kind,
    counted: row.counted,
    from_state: row.from_state,
    to_state: row.to_state,
    api_down_before: row.api_down_before,
    api_down_after: row.api_down_after,
  };
}

function normalizeLinkHealthTransitions(body, expectedWindowS, expectedLimit) {
  if (!obj(body)) return bad();
  if (!Number.isInteger(body.schema_version)) return bad();
  if (body.schema_version !== 1) return schema();
  if (!exactKeys(body, TOP_KEYS)) return bad();
  if (body.source !== SOURCE) return bad();
  if (typeof body.topic !== "string" || body.topic.length < 1 || body.topic.length > 128) return bad();
  if (!parseIso(body.as_of) || !fin(body.as_of_t)) return bad();
  if (STATES.indexOf(body.state) < 0) return bad();
  if (!(body.stale_reason === null || REASONS.indexOf(body.stale_reason) >= 0)) return bad();
  if (body.state === "unknown" && body.stale_reason !== "never_seen") return bad();
  if (body.state === "stale" && body.stale_reason !== "api_mqtt_link_down" && body.stale_reason !== "not_seen_since_reconnect") return bad();
  if ((body.state === "online" || body.state === "offline") && body.stale_reason !== null) return bad();
  if (!Number.isInteger(body.window_s) || body.window_s < WINDOW_MIN || body.window_s > WINDOW_MAX) return bad();
  if (!Number.isInteger(body.limit) || body.limit < LIMIT_MIN || body.limit > LIMIT_MAX) return bad();
  if (expectedWindowS != null && body.window_s !== expectedWindowS) return bad();
  if (expectedLimit != null && body.limit !== expectedLimit) return bad();
  if (!fin(body.covered_s) || body.covered_s < 0) return bad();
  if (typeof body.complete !== "boolean") return bad();
  if (!intGe0(body.total_in_window) || !intGe0(body.returned)) return bad();
  if (body.returned > body.limit || body.returned > body.total_in_window) return bad();
  if (typeof body.truncated !== "boolean" || typeof body.limit_truncated !== "boolean" || typeof body.ring_truncated !== "boolean") return bad();
  if (body.truncated !== (body.limit_truncated || body.ring_truncated)) return bad();
  if (body.order !== ORDER) return bad();
  var c = body.counter, a = body.api_mqtt, r = body.ring, items = body.transitions;
  if (!exactKeys(c, COUNTER_KEYS) || !exactKeys(a, API_MQTT_KEYS) || !exactKeys(r, RING_KEYS)) return bad();
  if (!fin(c.boot_t) || !parseIso(c.start) || !fin(c.uptime_s) || c.uptime_s < 0) return bad();
  if (!(c.first_status_at === null || parseIso(c.first_status_at))) return bad();
  if (c.memory_only !== true || c.reset_on_restart !== true) return bad();
  if (a.link !== "up" && a.link !== "down") return bad();
  if (!(a.down_for_s === null || (fin(a.down_for_s) && a.down_for_s >= 0))) return bad();
  if ((a.link === "up") !== (a.down_for_s === null)) return bad();
  if (!fin(a.grace_s) || a.grace_s < 0) return bad();
  if (!intGe0(a.disconnects_total)) return bad();
  if (!intGe1(r.cap) || !intGe0(r.kept) || r.kept > r.cap) return bad();
  if (typeof r.truncated_24h !== "boolean") return bad();
  if (!Array.isArray(items) || items.length !== body.returned) return bad();
  var out = [], prev = null, i, row;
  for (i = 0; i < items.length; i++) {
    row = normItem(items[i], prev);
    if (!row) return bad();
    prev = row.seq;
    out.push(row);
  }
  return { ok: true, body: pickLinkHealthTransitions({
    schema_version: 1,
    source: SOURCE,
    topic: body.topic,
    as_of: body.as_of,
    as_of_t: body.as_of_t,
    state: body.state,
    stale_reason: body.stale_reason,
    window_s: body.window_s,
    limit: body.limit,
    covered_s: body.covered_s,
    complete: body.complete,
    total_in_window: body.total_in_window,
    returned: body.returned,
    truncated: body.truncated,
    limit_truncated: body.limit_truncated,
    ring_truncated: body.ring_truncated,
    order: ORDER,
    counter: {
      boot_t: c.boot_t,
      start: c.start,
      uptime_s: c.uptime_s,
      first_status_at: c.first_status_at,
      memory_only: true,
      reset_on_restart: true,
    },
    api_mqtt: { link: a.link, down_for_s: a.down_for_s, grace_s: a.grace_s, disconnects_total: a.disconnects_total },
    ring: { cap: r.cap, kept: r.kept, truncated_24h: r.truncated_24h },
    transitions: out,
  }) };
}

function pickLinkHealthTransitions(body) {
  var items = [], i, row;
  for (i = 0; i < body.transitions.length; i++) {
    row = body.transitions[i];
    items.push({
      seq: row.seq,
      at: row.at,
      t: row.t,
      age_s: row.age_s,
      kind: row.kind,
      counted: row.counted,
      from_state: row.from_state,
      to_state: row.to_state,
      api_down_before: row.api_down_before,
      api_down_after: row.api_down_after,
    });
  }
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
    total_in_window: body.total_in_window,
    returned: body.returned,
    truncated: body.truncated,
    limit_truncated: body.limit_truncated,
    ring_truncated: body.ring_truncated,
    order: body.order,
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
    ring: { cap: body.ring.cap, kept: body.ring.kept, truncated_24h: body.ring.truncated_24h },
    transitions: items,
  };
}

function mapTransitionsHttp(status, detail) {
  if (status === 401 || status === 403) return { ok: false, code: 401, error: UNAUTH };
  if (status === 404) return { ok: false, code: 404, error: E_OLD_API };
  if (status === 422) return { ok: false, code: 422, error: E_422 };
  if (typeof status === "number" && status !== 200) return { ok: false, code: status, error: httpText("link-health transitions", status) };
  return { ok: false, code: 0, error: E_UNREACH };
}

function catchTransitions(e, responded) {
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
  if (e === E_OLD_API || e === E_BAD || e === E_SCHEMA || e === E_TIMEOUT || e === E_UNREACH || e === TOKEN_UNSET || e === UNAUTH || e === E_422) return e;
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

function createTransitionsState() {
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

function clearTransitionsQuery(prev, windowS, limit) {
  var p = prev || createTransitionsState();
  return { data: null, error: null, code: null, seen: false, windowS: windowS, limit: limit, kept: false };
}

/** input: normalized result ({ok:true, body} | {ok:false, code, error}) or null (fetch threw). */
function stepTransitions(prev, input) {
  var p = prev || createTransitionsState();
  if (!input || input.ok !== true) {
    var code = input && fin(input.code) ? input.code : 0;
    var err = code === 401 ? UNAUTH : safeError(input);
    if (input && input.kind === "token_unset") err = TOKEN_UNSET;
    return { data: p.data, error: err, code: code, seen: true, windowS: p.windowS, limit: p.limit, kept: !!p.data };
  }
  var n = normalizeLinkHealthTransitions(input.body, p.windowS, p.limit);
  if (!n.ok) {
    return { data: p.data, error: n.error, code: n.code, seen: true, windowS: p.windowS, limit: p.limit, kept: !!p.data };
  }
  return { data: n.body, error: null, code: 200, seen: true, windowS: p.windowS, limit: p.limit, kept: false };
}

function stateColor(state) {
  if (state === "online") return C_ONLINE;
  if (state === "offline") return C_OFFLINE;
  if (state === "stale") return C_AMBER;
  return C_GREY;
}

function rowView(item) {
  var stamp = lisbonStamp(item.t) || DASH;
  var age = fmtDur(item.age_s);
  var counted = item.counted ? "counted" : "uncounted";
  var trans = item.from_state + " " + ARROW + " " + item.to_state;
  var apiDown = item.api_down_before || item.api_down_after;
  var text = "#" + item.seq + SEP + stamp + SEP + age + " ago" + SEP + item.kind + SEP + counted + SEP + trans + (apiDown ? SEP + "api_down" : "");
  return {
    seq: item.seq,
    kind: item.kind,
    counted: item.counted,
    text: text,
    aria: "seq " + item.seq + ", " + item.kind + ", " + counted + ", " + item.from_state + " to " + item.to_state,
  };
}

function buildTransitionsCard(state) {
  var s = state || createTransitionsState();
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
    base.stateKey = "error";
    base.badges = [{ id: "error", text: "error" }];
    base.aria = TITLE + SEP + base.error;
    return base;
  }
  var badges = [];
  badges.push({ id: d.state, text: d.state });
  if (d.stale_reason !== null) badges.push({ id: "stale_reason", text: "stale: " + d.stale_reason });
  if (d.api_mqtt.link === "down") badges.push({ id: "link_down", text: "link_down (" + fmtDur(d.api_mqtt.down_for_s) + ")" });
  if (d.limit_truncated) badges.push({ id: "limit_truncated", text: "showing " + d.returned + " of " + d.total_in_window });
  if (d.ring_truncated) badges.push({ id: "ring_truncated", text: "ring cap " + d.ring.cap + " evicted older events" });
  if (d.truncated) badges.push({ id: "truncated", text: "truncated" });
  var cold = d.state === "unknown" && d.stale_reason === "never_seen" && d.covered_s === 0;
  var emptyWin = !cold && d.total_in_window === 0;
  if (cold) badges.push({ id: "cold_start", text: "cold_start" });
  if (emptyWin) badges.push({ id: "empty", text: "empty" });
  if (s.kept) badges.push({ id: "kept", text: "kept" });
  if (s.error) badges.push({ id: "error", text: "error" });
  var summary = d.returned + " / " + d.total_in_window + " in " + d.window_s + " s" + SEP +
    "covered " + fmtDur(d.covered_s) + " (" + (d.complete ? "complete" : "building") + ")" + SEP +
    "ring " + d.ring.kept + "/" + d.ring.cap;
  var rows = [];
  var i;
  for (i = 0; i < d.transitions.length; i++) rows.push(rowView(d.transitions[i]));
  var message = null;
  if (cold) message = WAITING;
  else if (emptyWin) message = EMPTY_WINDOW;
  var error = s.error || null;
  var stateKey = s.error ? "kept" : cold ? "cold_start" : emptyWin ? "empty" : d.state;
  var aria = TITLE + SEP + d.state + (message ? SEP + message : "") + SEP + summary + (error ? SEP + error : "");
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
    stateKey: stateKey,
    stateColor: stateColor(d.state),
    aria: aria,
  };
}

function createTransitionsPoller(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var state = createTransitionsState();
  var timer;
  var gen = 0;
  var current = null;
  var inflight = false;
  var stopped = false;
  var hidden = function () { return !!(doc && doc.hidden); };

  function emit() { opts.onCard(buildTransitionsCard(state), state); }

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
      else input = { ok: false, code: 0, error: catchTransitions(threw, false) };
    }
    state = stepTransitions(state, input);
    emit();
  }

  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await issue();
      schedule();
    }, TRANSITIONS_POLL_MS);
  };

  var kick = async function () { clearT(timer); await issue(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };

  function bumpAndClear(windowS, limit) {
    gen += 1;
    if (current) current.abort();
    inflight = false;
    state = clearTransitionsQuery(state, windowS, limit);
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
  TRANSITIONS_POLL_MS, CLIENT_TIMEOUT_MS, WINDOW_DEFAULT, WINDOW_MIN, WINDOW_MAX, LIMIT_DEFAULT, LIMIT_MIN, LIMIT_MAX,
  PARAM_RE, LISBON, LISBON_LABEL, SOURCE, ORDER, C_ONLINE, C_OFFLINE, C_NUM, C_MUTED, C_GREY, C_AMBER, C_ACCENT,
  OPACITY_STALE, TITLE, CAPTION, LOADING, LABEL, WAITING, EMPTY_WINDOW, UNAUTH, TOKEN_UNSET,
  E_OLD_API, E_BAD, E_SCHEMA, E_TIMEOUT, E_UNREACH, E_422, STATES, REASONS, VALID_KINDS, COUNTED_KINDS,
  WINDOW_PRESETS, LIMIT_PRESETS, TOP_KEYS, COUNTER_KEYS, API_MQTT_KEYS, RING_KEYS, ITEM_KEYS,
  exactKeys, parseTransitionsParams, normalizeLinkHealthTransitions, pickLinkHealthTransitions,
  mapTransitionsHttp, catchTransitions, safeError, lisbonStamp, fmtDur,
  createTransitionsState, clearTransitionsQuery, stepTransitions, buildTransitionsCard, createTransitionsPoller,
};
