/** v1.117 Sabretooth LED mode. Display only.
 * One upstream route, called only by the server fetcher: the path string is not in this file.
 * Read-only: GET only. No command path, no write route, no topic strings, no MQTT.
 * Validator uses exactKeys at every object level (order-free key-set equality).
 * Keep-last-known-dimmed on fetch errors matches stepRelays, including 401/403.
 */
import { UNAUTH, TOKEN_UNSET, isTimeout, isTokenUnset, httpText } from "./errtext.mjs";

var LED_MODE_POLL_MS = 30000;
var STRIP_IDS = ["asteroid-m", "outdoor"];
var STRIP_LABELS = { "asteroid-m": "LED Asteroid M", outdoor: "LED Outdoor" };
var MODES = ["solid", "christmas", "unknown"];
var C_NUM = "#e5e7eb";
var C_ACCENT = "#7dd3fc";
var C_MUTED = "#9ca3af";
var C_GREY = "#6b7280";
var C_AMBER = "#f0d78c";
var OPACITY_STALE = 0.6;
var SEP = " \u00b7 ";
var DASH = "\u2014";
var TITLE = "Sabretooth LED \u00b7 mode \u00b7 read-only";
var CAPTION = "Reported by Sabretooth over MQTT \u00b7 change modes in Home Assistant";
var SRC_LIVE = "live";
var SRC_RETAINED = "last known (retained)";
var STALE_NOTE = "STALE \u00b7 last known";
var NEVER = "never reported";
var LOADING = "loading\u2026";
var LABEL = "LED mode";
var E_OLD_API = "LED mode needs magneto-api 0.129.0";
var E_BAD = "LED mode unavailable (bad payload)";
var E_SCHEMA = "LED mode response schema not supported";
var E_TIMEOUT = "LED mode timeout";
var E_UNREACH = "LED mode unreachable";
var BANNER_LINK = "API link to broker down \u00b7 last known, all stale";
var BANNER_OFFLINE = "Sabretooth offline \u00b7 last known, all stale";
var BANNER_UNKNOWN = "Sabretooth status unknown \u00b7 all stale";
var TOP_KEYS = ["schema_version", "status", "status_link_down", "strips"];
var STRIP_KEYS = ["id", "mode", "last_seen_t", "age_s", "from_retained", "stale", "rejects"];
var HTTP_RE = /^LED mode unavailable \(HTTP ([1-5][0-9][0-9])\)$/;

function fin(v) { return typeof v === "number" && Number.isFinite(v); }
function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function intGe0(v) { return typeof v === "number" && Number.isInteger(v) && v >= 0; }
function finOrNull(v) { return v === null || fin(v); }

function exactKeys(v, keys) {
  if (!obj(v)) return false;
  var got = Object.keys(v);
  if (got.length !== keys.length) return false;
  for (var i = 0; i < keys.length; i++) if (!(keys[i] in v)) return false;
  return true;
}

function bad() { return { ok: false, code: 200, error: E_BAD }; }
function schema() { return { ok: false, code: 200, error: E_SCHEMA }; }

function normStrip(row, expectId) {
  if (!exactKeys(row, STRIP_KEYS)) return null;
  if (row.id !== expectId) return null;
  if (MODES.indexOf(row.mode) < 0) return null;
  if (!finOrNull(row.last_seen_t)) return null;
  if (!(row.age_s === null || (fin(row.age_s) && row.age_s >= 0))) return null;
  if (typeof row.from_retained !== "boolean" || typeof row.stale !== "boolean") return null;
  if (!intGe0(row.rejects)) return null;
  return {
    id: row.id,
    mode: row.mode,
    last_seen_t: row.last_seen_t,
    age_s: row.age_s,
    from_retained: row.from_retained,
    stale: row.stale,
    rejects: row.rejects,
  };
}

function normalizeLedMode(body) {
  if (!obj(body)) return bad();
  if (body.schema_version !== 1) return schema();
  if (!exactKeys(body, TOP_KEYS)) return bad();
  if (!(body.status === "online" || body.status === "offline" || body.status === null)) return bad();
  if (typeof body.status_link_down !== "boolean") return bad();
  if (!Array.isArray(body.strips) || body.strips.length !== 2) return bad();
  var a = normStrip(body.strips[0], STRIP_IDS[0]);
  var b = normStrip(body.strips[1], STRIP_IDS[1]);
  if (!a || !b) return bad();
  if (a.id === b.id) return bad();
  return { ok: true, body: pickLedMode({ schema_version: 1, status: body.status, status_link_down: body.status_link_down, strips: [a, b] }) };
}

function pickLedMode(body) {
  function strip(row) {
    return {
      id: row.id,
      mode: row.mode,
      last_seen_t: row.last_seen_t,
      age_s: row.age_s,
      from_retained: row.from_retained,
      stale: row.stale,
      rejects: row.rejects,
    };
  }
  return {
    schema_version: body.schema_version,
    status: body.status,
    status_link_down: body.status_link_down,
    strips: [strip(body.strips[0]), strip(body.strips[1])],
  };
}

function mapLedModeHttp(status, detail) {
  if (status === 401 || status === 403) return { ok: false, code: 401, error: UNAUTH };
  if (status === 404) return { ok: false, code: 404, error: E_OLD_API };
  if (typeof status === "number" && status !== 200) return { ok: false, code: status, error: httpText("LED mode", status) };
  return { ok: false, code: 0, error: E_UNREACH };
}

function catchLedMode(e, responded) {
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
  if (e === E_OLD_API || e === E_BAD || e === E_SCHEMA || e === E_TIMEOUT || e === E_UNREACH || e === TOKEN_UNSET || e === UNAUTH) return e;
  if (HTTP_RE.test(e)) return e;
  return E_UNREACH;
}

function fmtAge(s) {
  if (!fin(s) || s < 0) return null;
  if (s < 60) return Math.floor(s) + " s";
  if (s < 3600) return Math.floor(s / 60) + " min";
  if (s < 86400) return Math.floor(s / 3600) + " h";
  return Math.floor(s / 86400) + " d";
}

function fmtHms(ms) {
  if (!fin(ms)) return null;
  var d = new Date(ms);
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
}

function createLedModeState() {
  return { data: null, error: null, code: null, seen: false, updated: null };
}

/** input: normalized result ({ok:true, body} | {ok:false, code, error}) or null (fetch threw). */
function stepLedMode(prev, input) {
  var p = prev || createLedModeState();
  if (!input || input.ok !== true) {
    var code = input && fin(input.code) ? input.code : 0;
    var err = code === 401 ? UNAUTH : safeError(input);
    if (input && input.kind === "token_unset") err = TOKEN_UNSET;
    return { data: p.data, error: err, code: code, seen: true, updated: p.updated };
  }
  var n = normalizeLedMode(input.body);
  if (!n.ok) {
    return { data: p.data, error: n.error, code: n.code, seen: true, updated: p.updated };
  }
  return { data: n.body, error: null, code: 200, seen: true, updated: p.updated };
}

function rowView(strip, forceStale) {
  var known = strip.mode !== "unknown";
  var stale = forceStale || strip.stale || !known;
  var word = known ? strip.mode.toUpperCase() : "UNKNOWN";
  var src = known ? (strip.from_retained ? SRC_RETAINED : SRC_LIVE) : null;
  var age = known && strip.age_s != null ? fmtAge(strip.age_s) : null;
  var sub;
  if (!known) sub = DASH + SEP + NEVER;
  else if (stale) sub = STALE_NOTE + (src ? SEP + src : "") + (age ? SEP + "seen " + age + " ago" : "");
  else sub = (src || "") + (age ? SEP + "seen " + age + " ago" : "");
  var color = !known ? C_GREY : strip.mode === "christmas" ? C_ACCENT : C_NUM;
  var aria = STRIP_LABELS[strip.id] + ": " + (known ? strip.mode : "unknown") +
    (src ? ", " + src : "") + (age ? ", seen " + age + " ago" : "") +
    (stale ? ", stale" : "") + (strip.rejects > 0 ? ", rejects " + strip.rejects : "");
  return {
    id: strip.id,
    label: STRIP_LABELS[strip.id],
    mode: strip.mode,
    word: word,
    sub: sub,
    color: color,
    stale: stale,
    dim: stale,
    rejects: strip.rejects > 0 ? strip.rejects : 0,
    aria: aria,
  };
}

function buildLedModeCard(state) {
  var s = state || createLedModeState();
  var d = s.data;
  var updated = s.updated ? "updated " + s.updated : null;
  if (!d) {
    var loading = !s.seen;
    var err = s.seen ? (s.error || E_UNREACH) : LOADING;
    return {
      title: TITLE,
      caption: CAPTION,
      stateKey: loading ? "loading" : "error",
      banner: loading ? null : { text: err, tone: "amber" },
      rows: [],
      empty: true,
      dim: false,
      updated: updated,
      aria: TITLE + SEP + err,
      error: loading ? null : err,
    };
  }
  var forceStale = !!s.error || d.status_link_down || d.status !== "online";
  var banner = null;
  var stateKey = "ok";
  if (s.error) {
    banner = { text: s.error + SEP + "showing last known", tone: "amber" };
    stateKey = "kept";
  } else if (d.status_link_down) {
    banner = { text: BANNER_LINK, tone: "amber" };
    stateKey = "link-down";
  } else if (d.status === "offline") {
    banner = { text: BANNER_OFFLINE, tone: "amber" };
    stateKey = "offline";
  } else if (d.status == null) {
    banner = { text: BANNER_UNKNOWN, tone: "muted" };
    stateKey = "status-unknown";
  } else if (d.strips[0].stale || d.strips[1].stale) {
    stateKey = "ok-stale";
  }
  var rows = [rowView(d.strips[0], forceStale), rowView(d.strips[1], forceStale)];
  var aria = TITLE + SEP + rows[0].aria + SEP + rows[1].aria + (banner ? SEP + banner.text : "") + (updated ? SEP + updated : "");
  return {
    title: TITLE,
    caption: CAPTION,
    stateKey: stateKey,
    banner: banner,
    rows: rows,
    empty: false,
    dim: forceStale,
    updated: updated,
    aria: aria,
    error: s.error,
  };
}

function createLedModeController(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var nowMs = opts.nowMsFn || function () { return Date.now(); };
  var state = createLedModeState();
  var timer;
  var seq = 0;
  var stopped = false;
  var hidden = function () { return !!(doc && doc.hidden); };
  var poll = async function () {
    var id = ++seq;
    var input;
    try { input = await opts.fetchFn(); } catch (e) { input = null; }
    if (id !== seq || stopped) return;
    state = stepLedMode(state, input);
    if (input && input.ok === true && state.error == null) state = { data: state.data, error: state.error, code: state.code, seen: state.seen, updated: fmtHms(nowMs()) };
    opts.onCard(buildLedModeCard(state), state);
  };
  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await poll();
      schedule();
    }, LED_MODE_POLL_MS);
  };
  var kick = async function () { clearT(timer); await poll(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };
  return {
    start: async function () { if (doc) doc.addEventListener("visibilitychange", onVis); await kick(); },
    stop: function () { stopped = true; clearT(timer); if (doc) doc.removeEventListener("visibilitychange", onVis); },
    getState: function () { return state; },
  };
}

export {
  LED_MODE_POLL_MS, STRIP_IDS, STRIP_LABELS, MODES, C_NUM, C_ACCENT, C_MUTED, C_GREY, C_AMBER, OPACITY_STALE,
  TITLE, CAPTION, SRC_LIVE, SRC_RETAINED, STALE_NOTE, NEVER, LOADING, LABEL, UNAUTH, TOKEN_UNSET,
  E_OLD_API, E_BAD, E_SCHEMA, E_TIMEOUT, E_UNREACH, BANNER_LINK, BANNER_OFFLINE, BANNER_UNKNOWN,
  TOP_KEYS, STRIP_KEYS, exactKeys, normalizeLedMode, pickLedMode, mapLedModeHttp, catchLedMode, safeError,
  fmtAge, fmtHms, createLedModeState, stepLedMode, buildLedModeCard, createLedModeController,
};
