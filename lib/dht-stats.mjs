/** v1.51 — read-only Sabretooth DHT 1 h / 24 h card: pure model + own 30 s controller. Display only.
 * Source: GET /telemetry/sabretooth/dht/stats (magneto-api 0.112.0 @ 07f85e40, schema_version 1;
 * app/leaf_health.py:141-210, route app/main.py:551-570). 200 once a live sample exists, else 503
 * "no live dht samples yet". No 504. Read-only: GET only through /api/dht-stats (token stays server-side).
 * C1 (Teca): a 503 means the API holds no live sample in this run, so the card goes to `waiting` with NO
 * values and no keep-last-good; only the last update time may show. Heat hint is wording only (n1): no
 * threshold drives any colour, word or state. Not consumed: last_live_at(_t), windows.*.*.last, as_of_t.
 * Formatters and colours come from ./link-health.mjs (unchanged). */
import { KEEP_FAILS, C_NUM, C_MUTED, C_GREY, OPACITY_STALE, UNAUTH, parseIso, fmtTime, fmtDur } from "./link-health.mjs";
import { TOKEN_UNSET, isTimeout, isTokenUnset } from "./errtext.mjs";

var DHT_STATS_POLL_MS = 30000; // own setTimeout chain: never the 12 s tick, never magneto-refresh
var DHT_OLD_S = 30; // = the API's DHT TTL (api:app/mqtt_cache.py:183 DEFAULT_STALE_TTL_S); display only
var SEP = " \u00b7 ";
var DASH = "\u2014";
var TITLE = "Sabretooth DHT \u00b7 1 h / 24 h";
var WAITING = "waiting for the first live DHT sample";
var NO_SAMPLES = "no samples in this window";
var CAP_NOTE = "(memory cap reached)";
var RESOLUTION = "DHT11 \u00b7 1 \u00b0C / 1 % steps \u00b7 panel air at the sensor, not room";
var E_OLD_API = "DHT stats need magneto-api 0.112.0";
var E_BAD = "DHT stats unavailable (bad payload)";
var E_SCHEMA = "DHT stats: unsupported schema";
var E_TIMEOUT = "DHT stats timeout";
var E_UNREACH = "DHT stats unreachable";
var E_WAIT = "no live dht samples yet"; // server → client marker for the 503; never shown (WAITING is)
var TOOLTIP = "Sabretooth DHT stats from the API's memory (read-only). Only live samples (retain=0) count; " +
  "everything resets when the API restarts. A mean shown to 1 decimal is an average of whole-number readings, " +
  "not extra precision. A DHT11 reading is the air at the sensor inside the panel, not room ambient. " +
  "The heat line is display only: nothing acts on it.";
var WINDOWS = [["1h", "1 h"], ["24h", "24 h"]];
var FIELDS = [["temperature_c", "\u00b0C"], ["humidity_pct", "%RH"]];

function fin(v) { return typeof v === "number" && Number.isFinite(v); }
function cnt(v) { return typeof v === "number" && Number.isInteger(v) && v >= 0; }
function finOrNull(v) { return v === null || fin(v); }
function ageOrNull(v) { return v === null || (fin(v) && v >= 0); }
function isoOrNull(v) { return v === null || !!parseIso(v); }
function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }

function normField(f) {
  if (!obj(f) || !cnt(f.samples) || !finOrNull(f.min) || !finOrNull(f.max) || !finOrNull(f.mean) ||
    !isoOrNull(f.min_at) || !isoOrNull(f.max_at)) return null;
  if (f.samples === 0) return { samples: 0, min: null, minAt: null, max: null, maxAt: null, mean: null };
  if (f.min === null || f.max === null || f.mean === null) return null;
  return { samples: f.samples, min: f.min, minAt: f.min_at, max: f.max, maxAt: f.max_at, mean: f.mean };
}

function normWindow(w) {
  if (!obj(w) || !cnt(w.window_s) || !fin(w.covered_s) || typeof w.complete !== "boolean" || !ageOrNull(w.max_gap_s)) return null;
  var t = normField(w.temperature_c), h = normField(w.humidity_pct);
  if (!t || !h) return null;
  return { windowS: w.window_s, coveredS: w.covered_s, complete: w.complete, maxGapS: w.max_gap_s, temperature_c: t, humidity_pct: h };
}

/** API body → {ok:true, ...} or {ok:false, code:200, error}. Strict on every consumed field (paper §3.2 C). */
function normalizeDhtStats(body) {
  if (!obj(body)) return { ok: false, code: 200, error: E_BAD };
  if (body.schema_version !== 1) return { ok: false, code: 200, error: E_SCHEMA };
  var c = body.counter, a = body.api_mqtt, l = body.last, w = body.windows, r = body.ring;
  if (!obj(c) || !obj(a) || !obj(l) || !obj(w) || !obj(r) || !parseIso(c.start) || typeof c.memory_only !== "boolean" ||
    (a.link !== "up" && a.link !== "down") || !ageOrNull(a.down_for_s) || !finOrNull(l.temperature_c) ||
    !finOrNull(l.humidity_pct) || !ageOrNull(l.age_s) || typeof r.truncated_24h !== "boolean" ||
    !(r.cap === undefined || cnt(r.cap))) return { ok: false, code: 200, error: E_BAD };
  var wins = {};
  for (var i = 0; i < WINDOWS.length; i++) {
    var nw = normWindow(w[WINDOWS[i][0]]);
    if (!nw) return { ok: false, code: 200, error: E_BAD };
    wins[WINDOWS[i][0]] = nw;
  }
  return {
    ok: true,
    asOf: typeof body.as_of === "string" ? body.as_of : null,
    start: c.start,
    memoryOnly: c.memory_only,
    linkDown: a.link === "down",
    downForS: a.down_for_s,
    temp: l.temperature_c,
    rh: l.humidity_pct,
    ageS: l.age_s,
    windows: wins,
    truncated: r.truncated_24h,
    cap: cnt(r.cap) ? r.cap : null,
    kept: cnt(r.kept_temperature_c) ? r.kept_temperature_c : null,
  };
}

/** The consumed fields of a raw API body, in the API's own shape (the server sends only these). */
function pickDhtStats(body) {
  var c = body.counter, a = body.api_mqtt, l = body.last, r = body.ring;
  var windows = {};
  WINDOWS.forEach(function (x) {
    var w = body.windows[x[0]];
    var out = { window_s: w.window_s, covered_s: w.covered_s, complete: w.complete, max_gap_s: w.max_gap_s };
    FIELDS.forEach(function (f) {
      var v = w[f[0]];
      out[f[0]] = { samples: v.samples, min: v.min, min_at: v.min_at, max: v.max, max_at: v.max_at, mean: v.mean };
    });
    windows[x[0]] = out;
  });
  return {
    schema_version: body.schema_version, as_of: body.as_of,
    counter: { start: c.start, memory_only: c.memory_only },
    api_mqtt: { link: a.link, down_for_s: a.down_for_s },
    last: { temperature_c: l.temperature_c, humidity_pct: l.humidity_pct, age_s: l.age_s },
    windows: windows,
    ring: { cap: r.cap, kept_temperature_c: r.kept_temperature_c, truncated_24h: r.truncated_24h },
  };
}

/** v1.54 (paper §5 F6): the server fetcher's catch (lib/magneto.ts) → a fixed text, in this order: timeout, then
 * bad payload when a response had arrived (responded), then the missing-token text, then unreachable.
 * Never the thrown message. */
function catchDhtStats(e, responded) {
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
  if (/^DHT stats unavailable \(HTTP [1-5]\d\d\)$/.test(e)) return e;
  return E_UNREACH;
}

function createDhtStatsState() {
  return { data: null, error: null, code: null, fails: 0, seen: false, waiting: false, lastAsOf: null };
}

/** input: the /api/dht-stats result ({ok:true, body} or {ok:false, code, error}) or null.
 * C1: a 503 clears the data at once (no keep-last-good), keeps only the last as_of time and does not count
 * toward KEEP_FAILS. Every other failure (W6) keeps the last good data for up to KEEP_FAILS polls. */
function stepDhtStats(prev, input) {
  var p = prev || createDhtStatsState();
  var lastAsOf = p.data ? p.data.asOf : p.lastAsOf;
  if (input && input.ok === true) input = normalizeDhtStats(input.body);
  if (input && input.ok !== true && input.code === 503) {
    return { data: null, error: null, code: 503, fails: 0, seen: true, waiting: true, lastAsOf: lastAsOf };
  }
  if (!input || input.ok !== true) {
    var fails = p.fails + 1;
    return { data: fails > KEEP_FAILS ? null : p.data, error: safeError(input), code: input && fin(input.code) ? input.code : 0,
      fails: fails, seen: true, waiting: false, lastAsOf: lastAsOf };
  }
  return { data: input, error: null, code: 200, fails: 0, seen: true, waiting: false, lastAsOf: input.asOf };
}

/** DHT11 readings are whole numbers; anything else to 1 decimal. */
function fmtV(x) { return x === null ? DASH : Number.isInteger(x) ? String(x) : x.toFixed(1); }
function fmtMean(x) { return x === null ? DASH : x.toFixed(1); }

function fieldRow(wkey, wlabel, fkey, flabel, d) {
  var w = d.windows[wkey], f = w[fkey];
  var label = wlabel + " " + flabel;
  var note = null;
  if (!w.complete) note = d.truncated ? CAP_NOTE : "since " + fmtTime(d.start, d.asOf) + ", building " + wlabel;
  if (f.samples === 0) return { label: label, text: NO_SAMPLES, note: note, grey: true };
  var times = fkey === "temperature_c";
  var text = "min " + fmtV(f.min) + (times ? " (" + fmtTime(f.minAt, d.asOf) + ")" : "") + SEP +
    "max " + fmtV(f.max) + (times ? " (" + fmtTime(f.maxAt, d.asOf) + ")" : "") + SEP + "mean " + fmtMean(f.mean);
  return { label: label, text: text, note: note, grey: false };
}

/** Heat hint (n1, n3): always "24 h max <max> °C · display only"; "—" when the 24 h window has no sample. */
function heatText(d) {
  return "24 h max " + fmtV(d.windows["24h"].temperature_c.max) + " \u00b0C" + SEP + "display only";
}

function emptyCard(stateKey, message, error, loading) {
  return { title: TITLE, empty: true, waiting: stateKey === "waiting", greyed: false, stateKey: stateKey, word: "", tone: "grey",
    sub: "", marker: null, rows: [], gap: "", heat: "", api: "", apiDown: false, resolution: "", footer: "",
    message: message, error: error, loading: loading, tooltip: TOOLTIP, aria: TITLE + ": " + (message || error || "loading") };
}

/**
 * state → card model. Stale (link down or last.age_s > DHT_OLD_S) greys the big values and adds a marker.
 * No colour depends on a temperature: the heat line is muted at any value.
 */
function buildDhtStatsCard(state) {
  var s = state || createDhtStatsState();
  var d = s.data;
  if (!d) {
    if (!s.seen) return emptyCard("loading", null, null, true);
    if (s.waiting) return emptyCard("waiting", WAITING + (s.lastAsOf ? SEP + "last update " + fmtTime(s.lastAsOf, null) : ""), null, false);
    return emptyCard("error", null, s.error || E_UNREACH, false);
  }
  var old = d.ageS !== null && d.ageS > DHT_OLD_S;
  var stale = d.linkDown || old;
  var marker = d.linkDown ? "STALE" + SEP + "API broker link down" + (d.downForS !== null ? " " + fmtDur(d.downForS) : "")
    : old ? "STALE" + SEP + "no live sample for " + fmtDur(d.ageS) : null;
  var word = fmtV(d.temp) + " \u00b0C" + SEP + fmtV(d.rh) + " %RH";
  var sub = d.ageS === null ? "" : "updated " + fmtDur(d.ageS) + " ago";
  var rows = [];
  WINDOWS.forEach(function (w) { FIELDS.forEach(function (f) { rows.push(fieldRow(w[0], w[1], f[0], f[1], d)); }); });
  var gap = "1 h " + (d.windows["1h"].maxGapS === null ? DASH : fmtDur(d.windows["1h"].maxGapS)) + SEP +
    "24 h " + (d.windows["24h"].maxGapS === null ? DASH : fmtDur(d.windows["24h"].maxGapS));
  var heat = heatText(d);
  var api = d.linkDown ? "down" + (d.downForS !== null ? " " + fmtDur(d.downForS) : "") : "up";
  var footer = (d.memoryOnly ? "memory only" + SEP : "") + "since " + fmtTime(d.start, d.asOf);
  var rhTimes = WINDOWS.map(function (w) {
    var f = d.windows[w[0]].humidity_pct;
    return f.samples ? "%RH " + w[1] + " min at " + fmtTime(f.minAt, d.asOf) + ", max at " + fmtTime(f.maxAt, d.asOf) : null;
  }).filter(Boolean);
  var off = (parseIso(d.asOf) || parseIso(d.start) || {}).off;
  var tooltip = TOOLTIP + (rhTimes.length ? " " + rhTimes.join("; ") + "." : "") +
    (d.cap !== null && d.kept !== null ? " Memory ring " + d.kept + "/" + d.cap + "." : "") +
    " Times: API clock, UTC" + (off || DASH) + " (offset from the API string).";
  var error = s.error ? s.error + SEP + "last update " + fmtTime(d.asOf, null) : null;
  var aria = TITLE + ": " + word + (sub ? " " + sub : "") + (marker ? "; " + marker : "") + "; " +
    rows.map(function (r) { return r.label + " " + r.text + (r.note ? SEP + r.note : ""); }).join("; ") +
    (rhTimes.length ? "; " + rhTimes.join("; ") : "") + "; largest gap " + gap + "; heat " + heat +
    "; API broker link " + api + "; " + RESOLUTION + (error ? "; " + error : "");
  return { title: TITLE, empty: false, waiting: false, greyed: !!s.error, stateKey: s.error ? "kept" : stale ? "ok-stale" : "ok",
    word: word, tone: stale ? "grey" : "num", sub: sub, marker: marker, rows: rows, gap: gap, heat: heat, api: api,
    apiDown: d.linkDown, resolution: RESOLUTION, footer: footer, message: null, error: error, loading: false,
    tooltip: tooltip, aria: aria };
}

/** Big-value colour: neutral number colour, grey when stale. Never red / amber / green, at any temperature. */
function toneColor(tone) {
  return tone === "num" ? C_NUM : C_GREY;
}

/** Own setTimeout chain (never the 12 s tick): same shape as createLinkHealthController. */
function createDhtStatsController(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var state = createDhtStatsState();
  var timer;
  var seq = 0;
  var stopped = false;
  var hidden = function () { return !!(doc && doc.hidden); };
  var poll = async function () {
    var id = ++seq;
    var input;
    try { input = await opts.fetchFn(); } catch (e) { input = null; }
    if (id !== seq || stopped) return;
    state = stepDhtStats(state, input);
    opts.onCard(buildDhtStatsCard(state), state);
  };
  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await poll();
      schedule();
    }, DHT_STATS_POLL_MS);
  };
  var kick = async function () { clearT(timer); await poll(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };
  return {
    start: async function () { if (doc) doc.addEventListener("visibilitychange", onVis); await kick(); },
    stop: function () { stopped = true; clearT(timer); if (doc) doc.removeEventListener("visibilitychange", onVis); },
    getState: function () { return state; },
  };
}

export { DHT_STATS_POLL_MS, DHT_OLD_S, KEEP_FAILS, C_NUM, C_MUTED, C_GREY, OPACITY_STALE, TITLE, UNAUTH, WAITING,
  NO_SAMPLES, CAP_NOTE, RESOLUTION, E_OLD_API, E_BAD, E_SCHEMA, E_TIMEOUT, E_UNREACH, E_WAIT, TOOLTIP,
  normalizeDhtStats, pickDhtStats, safeError, catchDhtStats, createDhtStatsState, stepDhtStats, buildDhtStatsCard, toneColor,
  createDhtStatsController };
