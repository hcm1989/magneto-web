/** v1.51 — read-only leaf-age card (Health group): pure model + own 30 s controller. Display only.
 * Source: GET /telemetry/leaves/age (magneto-api 0.112.0 @ 07f85e40, schema_version 1;
 * app/leaf_health.py:58-106, route app/main.py:537-548). Always 200 when authorized; no 503, no 504.
 * Read-only: GET only through /api/leaves-age (token stays server-side). No command path, no topic strings,
 * no MQTT. Live only: the API counts retain=0 payloads only. Quiet leaves (relay / sentinel publish on change
 * only) are normal (v1.50 F12): an age never drives a colour. Not consumed: topic, newest_leaf, live_count,
 * last_live_at(_t), as_of_t, boot_t, uptime_s, grace_s. Every string shown is built here from fixed texts,
 * numbers and HH:MM cut from the API's ISO strings. Formatters and colours come from ./link-health.mjs. */
import { KEEP_FAILS, C_NUM, C_MUTED, C_GREY, OPACITY_STALE, UNAUTH, parseIso, fmtTime, fmtDur } from "./link-health.mjs";
import { TOKEN_UNSET, isTimeout, isTokenUnset } from "./errtext.mjs";

var LEAVES_AGE_POLL_MS = 30000; // own setTimeout chain: never the 12 s tick, never magneto-refresh
var SEP = " \u00b7 ";
var DASH = "\u2014";
var TITLE = "Leaf ages \u00b7 live only";
var NO_DATA = "no data yet";
var E_OLD_API = "leaf ages need magneto-api 0.112.0";
var E_BAD = "leaf ages unavailable (bad payload)";
var E_SCHEMA = "leaf ages: unsupported schema";
var E_TIMEOUT = "leaf ages timeout";
var E_UNREACH = "leaf ages unreachable";
var TOOLTIP_A = "Leaf ages from the API's memory (read-only). Only live messages (retain=0) count; retained replays never do. " +
  "Counts reset when the API restarts.";
var TOOLTIP_B = "Relay and sentinel leaves publish only when they change, so after an API restart they show no data yet, " +
  "and on a quiet day their age is large. A large age is not 'device down'. Only the Mystique leaves, Sabretooth status " +
  "and the DHT leaves are periodic.";
var TOOLTIP = TOOLTIP_A + " " + TOOLTIP_B;
/** Fixed device keys and labels (API order); unknown device keys are ignored. */
var DEVICES = [["mystique", "Mystique"], ["sabretooth", "Sabretooth"], ["apocalypse", "Apocalypse"]];
/** The Sabretooth periodic leaves (v1.50 F12), matched by fixed (device, leaf); labels are fixed here. */
var PERIODIC = [["status", "status"], ["dht/temperature", "temp"], ["dht/humidity", "RH"]];

function fin(v) { return typeof v === "number" && Number.isFinite(v); }
function cnt(v) { return typeof v === "number" && Number.isInteger(v) && v >= 0; }
function finOrNull(v) { return v === null || (fin(v) && v >= 0); }
function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }

/** API body → {ok:true, ...} or {ok:false, code:200, error}. Strict on every consumed field (paper §3.2 A). */
function normalizeLeavesAge(body) {
  if (!obj(body)) return { ok: false, code: 200, error: E_BAD };
  if (body.schema_version !== 1) return { ok: false, code: 200, error: E_SCHEMA };
  var c = body.counter, a = body.api_mqtt, dv = body.devices, lv = body.leaves;
  if (!obj(c) || !obj(a) || !obj(dv) || !Array.isArray(lv) || !parseIso(c.start) || typeof c.memory_only !== "boolean" ||
    (a.link !== "up" && a.link !== "down") || !finOrNull(a.down_for_s)) return { ok: false, code: 200, error: E_BAD };
  var devs = {};
  for (var i = 0; i < DEVICES.length; i++) {
    var d = dv[DEVICES[i][0]];
    if (!obj(d) || !cnt(d.leaves) || !cnt(d.heard_live) || d.heard_live > d.leaves ||
      !finOrNull(d.newest_age_s) || !finOrNull(d.oldest_age_s)) return { ok: false, code: 200, error: E_BAD };
    devs[DEVICES[i][0]] = { leaves: d.leaves, heard: d.heard_live, newest: d.newest_age_s, oldest: d.oldest_age_s };
  }
  var periodic = {};
  for (var j = 0; j < lv.length; j++) {
    var e = lv[j];
    if (!obj(e) || typeof e.device !== "string" || typeof e.leaf !== "string" || !finOrNull(e.age_s)) return { ok: false, code: 200, error: E_BAD };
    if (e.device !== "sabretooth") continue;
    for (var k = 0; k < PERIODIC.length; k++) if (PERIODIC[k][0] === e.leaf) periodic[e.leaf] = e.age_s;
  }
  var per = PERIODIC.map(function (p) { return { label: p[1], age: periodic[p[0]] === undefined ? null : periodic[p[0]] }; });
  return {
    ok: true,
    asOf: typeof body.as_of === "string" ? body.as_of : null,
    start: c.start,
    memoryOnly: c.memory_only,
    linkDown: a.link === "down",
    downForS: a.down_for_s,
    devices: devs,
    periodic: per,
  };
}

/** The consumed fields of a raw API body, in the API's own shape (the server sends only these to the browser;
 * the client re-validates them with normalizeLeavesAge). topic / newest_leaf never leave the server. */
function pickLeavesAge(body) {
  var c = body.counter, a = body.api_mqtt, dv = body.devices;
  var devices = {};
  DEVICES.forEach(function (x) {
    var d = dv[x[0]];
    devices[x[0]] = { leaves: d.leaves, heard_live: d.heard_live, newest_age_s: d.newest_age_s, oldest_age_s: d.oldest_age_s };
  });
  var leaves = body.leaves.filter(function (e) {
    return e.device === "sabretooth" && PERIODIC.some(function (p) { return p[0] === e.leaf; });
  }).map(function (e) { return { device: e.device, leaf: e.leaf, age_s: e.age_s }; });
  return {
    schema_version: body.schema_version, as_of: body.as_of,
    counter: { start: c.start, memory_only: c.memory_only },
    api_mqtt: { link: a.link, down_for_s: a.down_for_s },
    devices: devices,
    leaves: leaves,
  };
}

/** v1.54 (paper §5 F6): the server fetcher's catch (lib/magneto.ts) → a fixed text, in this order: timeout, then
 * bad payload when a response had arrived (responded), then the missing-token text, then unreachable.
 * Never the thrown message. */
function catchLeavesAge(e, responded) {
  if (isTimeout(e)) return E_TIMEOUT;
  if (responded === true) return E_BAD;
  if (isTokenUnset(e)) return TOKEN_UNSET;
  return E_UNREACH;
}

/** Error texts the card may show: fixed strings only (a proxy body can never inject text). */
function safeError(input) {
  var code = input && fin(input.code) ? input.code : 0;
  if (code === 401) return UNAUTH;
  var e = input && typeof input.error === "string" ? input.error : "";
  if (e === E_OLD_API || e === E_BAD || e === E_SCHEMA || e === E_TIMEOUT || e === E_UNREACH || e === TOKEN_UNSET) return e; // v1.54: + TOKEN_UNSET
  if (/^leaf ages unavailable \(HTTP [1-5]\d\d\)$/.test(e)) return e;
  return E_UNREACH;
}

function createLeavesAgeState() {
  return { data: null, error: null, code: null, fails: 0, seen: false };
}

/** input: the /api/leaves-age result ({ok:true, body} or {ok:false, code, error}) or null (fetch threw / bad JSON).
 * An ok body is re-validated here. A failure keeps the last good data for up to KEEP_FAILS polls. */
function stepLeavesAge(prev, input) {
  var p = prev || createLeavesAgeState();
  if (input && input.ok === true) input = normalizeLeavesAge(input.body);
  if (!input || input.ok !== true) {
    var fails = p.fails + 1;
    return { data: fails > KEEP_FAILS ? null : p.data, error: safeError(input), code: input && fin(input.code) ? input.code : 0, fails: fails, seen: true };
  }
  return { data: input, error: null, code: 200, fails: 0, seen: true };
}

function ageText(s) { return s === null ? NO_DATA : fmtDur(s); }

function deviceRow(label, d) {
  var quiet = d.leaves - d.heard;
  if (d.leaves === 1) {
    return { label: label, text: "1 leaf" + SEP + ageText(d.heard ? d.newest : null), note: null, grey: !d.heard };
  }
  if (d.heard === 0) return { label: label, text: "0/" + d.leaves + " live" + SEP + NO_DATA, note: null, grey: true };
  var text = d.heard + "/" + d.leaves + " live" + SEP + "newest " + ageText(d.newest) + SEP + "oldest " + ageText(d.oldest);
  return { label: label, text: text, note: quiet > 0 ? quiet + " quiet" : null, grey: false };
}

/**
 * state → card model. No colour ever depends on an age: numbers are C_NUM, "no data yet" / quiet are grey or
 * muted. The only grey word is STALE (API ↔ broker link down). No raw API string is ever returned.
 */
function buildLeavesAgeCard(state) {
  var s = state || createLeavesAgeState();
  var d = s.data;
  if (!d) {
    var err = s.seen ? (s.error || E_UNREACH) : null;
    return { title: TITLE, empty: true, greyed: false, stateKey: s.seen ? "error" : "loading", word: "", tone: "grey", sub: "",
      marker: null, rows: [], periodic: null, api: "", apiDown: false, footer: "", error: err,
      loading: !s.seen, tooltip: TOOLTIP, aria: TITLE + ": " + (s.seen ? err : "loading") };
  }
  var heard = 0, total = 0;
  var rows = DEVICES.map(function (x) {
    var dv = d.devices[x[0]];
    heard += dv.heard; total += dv.leaves;
    return deviceRow(x[1], dv);
  });
  var periodic = { label: "periodic", text: d.periodic.map(function (p) { return p.label + " " + ageText(p.age); }).join(SEP), note: null,
    grey: d.periodic.every(function (p) { return p.age === null; }) };
  var word = heard + "/" + total;
  var sub = "leaves heard live since " + fmtTime(d.start, d.asOf);
  var marker = d.linkDown ? "STALE" + SEP + "API broker link down" + (d.downForS !== null ? " " + fmtDur(d.downForS) : "") : null;
  var api = d.linkDown ? "down" + (d.downForS !== null ? " " + fmtDur(d.downForS) : "") + SEP + "ages keep counting" : "up";
  var footer = (d.memoryOnly ? "memory only" + SEP : "") + "since " + fmtTime(d.start, d.asOf) + SEP + "as of " + fmtTime(d.asOf, null);
  var off = (parseIso(d.asOf) || parseIso(d.start) || {}).off;
  var tooltip = TOOLTIP + " Times: API clock, UTC" + (off || DASH) + " (offset from the API string).";
  var error = s.error ? s.error + SEP + "last update " + fmtTime(d.asOf, null) : null;
  var aria = TITLE + ": " + word + " " + sub + (marker ? "; " + marker : "") + "; " +
    rows.map(function (r) { return r.label + " " + r.text + (r.note ? SEP + r.note : ""); }).join("; ") +
    "; Sabretooth periodic " + periodic.text + "; API broker link " + api + (error ? "; " + error : "");
  return { title: TITLE, empty: false, greyed: !!s.error, stateKey: s.error ? "kept" : d.linkDown ? "ok-stale" : "ok",
    word: word, tone: d.linkDown ? "grey" : "num", sub: sub, marker: marker, rows: rows, periodic: periodic, api: api,
    apiDown: d.linkDown, footer: footer, error: error, loading: false, tooltip: tooltip, aria: aria };
}

/** Word colour: neutral number colour, grey when the API ↔ broker link is down. Never red / amber / green. */
function toneColor(tone) {
  return tone === "num" ? C_NUM : C_GREY;
}

/** Own setTimeout chain (never the 12 s tick): fetch at start, then every LEAVES_AGE_POLL_MS; paused
 * while hidden; one fetch on visible; out-of-order replies dropped. Same shape as createLinkHealthController. */
function createLeavesAgeController(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var state = createLeavesAgeState();
  var timer;
  var seq = 0;
  var stopped = false;
  var hidden = function () { return !!(doc && doc.hidden); };
  var poll = async function () {
    var id = ++seq;
    var input;
    try { input = await opts.fetchFn(); } catch (e) { input = null; }
    if (id !== seq || stopped) return;
    state = stepLeavesAge(state, input);
    opts.onCard(buildLeavesAgeCard(state), state);
  };
  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await poll();
      schedule();
    }, LEAVES_AGE_POLL_MS);
  };
  var kick = async function () { clearT(timer); await poll(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };
  return {
    start: async function () { if (doc) doc.addEventListener("visibilitychange", onVis); await kick(); },
    stop: function () { stopped = true; clearT(timer); if (doc) doc.removeEventListener("visibilitychange", onVis); },
    getState: function () { return state; },
  };
}

export { LEAVES_AGE_POLL_MS, KEEP_FAILS, C_NUM, C_MUTED, C_GREY, OPACITY_STALE, TITLE, UNAUTH, NO_DATA,
  E_OLD_API, E_BAD, E_SCHEMA, E_TIMEOUT, E_UNREACH, TOOLTIP, normalizeLeavesAge, pickLeavesAge, safeError, catchLeavesAge,
  createLeavesAgeState, stepLeavesAge, buildLeavesAgeCard, toneColor, createLeavesAgeController };
