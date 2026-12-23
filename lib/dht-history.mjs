/** v1.111 Sabretooth DHT history. Display only.
 * One upstream route, called only by the server fetcher: the path string is not in this file.
 * No process.env. Zero polling timers. Each request arms one AbortSignal.timeout
 * and a manual AbortController. The generation check runs before any error mapping, so a
 * superseded abort is never shown as a timeout. Window switches clear the previous chart.
 * Validator uses exactKeys at every object level (order-free key-set equality). Sample wall times
 * are not required to be non-decreasing (NTP steps).
 */
import { UNAUTH, TOKEN_UNSET, isTimeout, isTokenUnset } from "./errtext.mjs";
import { parseIso, fmtDur } from "./link-health.mjs";

var CLIENT_TIMEOUT_MS = 10000;
var WINDOW_DEFAULT = 3600;
var WINDOW_MIN = 60;
var WINDOW_MAX = 86400;
var WINDOW_RE = /^(?:[1-9][0-9]{1,4})$/;
var LISBON = "Europe/Lisbon";
var LISBON_LABEL = " (Lisbon)";
var SOURCE = "dht_stats_ring";
var GAP_S = 30;
var OLD_S = 30;
var SAMPLE_PREVIEW = 50;
var C_NUM = "#e5e7eb";
var C_MUTED = "#9ca3af";
var C_GREY = "#6b7280";
var SEP = " \u00b7 ";
var DASH = "\u2014";
var TITLE = "Sabretooth DHT \u00b7 history \u00b7 read-only";
var RESOLUTION = "DHT11 \u00b7 1 \u00b0C / 1 % steps \u00b7 panel air at the sensor, not room";
var WAITING = "waiting for the first live DHT sample";
var NO_SAMPLES = "no samples in this window";
var CAP_NOTE = "(memory cap reached)";
var LOADING = "loading\u2026";
var LABEL = "dht history";
var E_OLD_API = "DHT history needs magneto-api 0.128.0";
var E_BAD = "DHT history unavailable (bad payload)";
var E_SCHEMA = "DHT history: unsupported schema";
var E_TIMEOUT = "DHT history timeout";
var E_UNREACH = "DHT history unreachable";
var E_WAIT = "no live dht samples yet";
var E_422 = "DHT history: window rejected by the API (HTTP 422)";
var E_400 = "dht history unavailable (HTTP 400)";
var HTTP_RE = /^DHT history unavailable \(HTTP ([1-5][0-9][0-9])\)$/;
var PRESETS = [
  { id: "15m", windowS: 900, text: "15 min" },
  { id: "1h", windowS: 3600, text: "1 h" },
  { id: "6h", windowS: 21600, text: "6 h" },
  { id: "24h", windowS: 86400, text: "24 h" },
];
var TOP_KEYS = ["schema_version", "source", "as_of", "as_of_t", "window_s", "covered_s", "complete", "truncated", "counter", "api_mqtt", "last", "temperature_c", "humidity_pct", "ring"];
var COUNTER_KEYS = ["boot_t", "start", "uptime_s", "memory_only", "reset_on_restart"];
var MQTT_KEYS = ["link", "down_for_s", "grace_s"];
var LAST_KEYS = ["temperature_c", "humidity_pct", "last_live_at", "last_live_at_t", "age_s"];
var FIELD_KEYS = ["count", "min", "max", "last", "samples"];
var RING_KEYS = ["cap", "kept_temperature_c", "kept_humidity_pct", "truncated_24h"];
var CHART_W = 280;
var CHART_H = 48;
var CHART_PAD = 3;

function fin(v) { return typeof v === "number" && Number.isFinite(v); }
function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function intGe0(v) { return typeof v === "number" && Number.isInteger(v) && v >= 0; }

function exactKeys(v, keys) {
  if (!obj(v)) return false;
  var got = Object.keys(v);
  if (got.length !== keys.length) return false;
  for (var i = 0; i < keys.length; i++) if (!(keys[i] in v)) return false;
  return true;
}

function parseDhtHistoryWindow(values) {
  if (!Array.isArray(values)) return null;
  if (values.length === 0) return WINDOW_DEFAULT;
  if (values.length > 1) return null;
  var raw = values[0];
  if (typeof raw !== "string" || !WINDOW_RE.test(raw)) return null;
  var n = Number(raw);
  if (!Number.isInteger(n) || n < WINDOW_MIN || n > WINDOW_MAX) return null;
  return n;
}

function bad() { return { ok: false, code: 200, error: E_BAD }; }
function schema() { return { ok: false, code: 200, error: E_SCHEMA }; }

function normField(f) {
  if (!exactKeys(f, FIELD_KEYS)) return null;
  if (!intGe0(f.count) || !Array.isArray(f.samples) || f.samples.length !== f.count) return null;
  var i, s, vals = [];
  for (i = 0; i < f.samples.length; i++) {
    s = f.samples[i];
    if (!Array.isArray(s) || s.length !== 2) return null;
    if (!fin(s[0]) || !(s[0] > 0) || !fin(s[1])) return null;
    vals.push(s[1]);
  }
  if (f.count === 0) {
    if (f.min !== null || f.max !== null || f.last !== null) return null;
    return { count: 0, min: null, max: null, last: null, samples: [] };
  }
  if (!fin(f.min) || !fin(f.max) || !fin(f.last)) return null;
  if (f.min > f.max) return null;
  var seenMin = false, seenMax = false;
  for (i = 0; i < vals.length; i++) {
    if (vals[i] < f.min || vals[i] > f.max) return null;
    if (vals[i] === f.min) seenMin = true;
    if (vals[i] === f.max) seenMax = true;
  }
  if (!seenMin || !seenMax) return null;
  if (f.last !== f.samples[f.count - 1][1]) return null;
  var samples = [];
  for (i = 0; i < f.samples.length; i++) samples.push([f.samples[i][0], f.samples[i][1]]);
  return { count: f.count, min: f.min, max: f.max, last: f.last, samples: samples };
}

function normalizeDhtHistory(body, requestedWindowS) {
  if (!obj(body)) return bad();
  if (body.schema_version !== 1) return schema();
  if (!exactKeys(body, TOP_KEYS)) return bad();
  if (body.source !== SOURCE) return bad();
  if (!parseIso(body.as_of)) return bad();
  if (!fin(body.as_of_t) || !(body.as_of_t > 0)) return bad();
  if (!Number.isInteger(requestedWindowS) || body.window_s !== requestedWindowS) return bad();
  if (!fin(body.covered_s) || body.covered_s < 0 || body.covered_s > body.window_s + 0.05) return bad();
  if (typeof body.complete !== "boolean" || typeof body.truncated !== "boolean") return bad();
  if (body.truncated === true && body.complete !== false) return bad();
  var c = body.counter, a = body.api_mqtt, l = body.last, r = body.ring;
  if (!exactKeys(c, COUNTER_KEYS) || !exactKeys(a, MQTT_KEYS) || !exactKeys(l, LAST_KEYS) || !exactKeys(r, RING_KEYS)) return bad();
  if (!fin(c.boot_t) || !parseIso(c.start) || !fin(c.uptime_s) || c.uptime_s < 0) return bad();
  if (c.memory_only !== true || c.reset_on_restart !== true) return bad();
  if (a.link !== "up" && a.link !== "down") return bad();
  if (!(a.down_for_s === null || (fin(a.down_for_s) && a.down_for_s >= 0))) return bad();
  if ((a.link === "up") !== (a.down_for_s === null)) return bad();
  if (!fin(a.grace_s) || a.grace_s < 0) return bad();
  if (!(l.temperature_c === null || fin(l.temperature_c))) return bad();
  if (!(l.humidity_pct === null || fin(l.humidity_pct))) return bad();
  if (!parseIso(l.last_live_at) || !fin(l.last_live_at_t) || !(l.last_live_at_t > 0) || !fin(l.age_s) || l.age_s < 0) return bad();
  var t = normField(body.temperature_c), h = normField(body.humidity_pct);
  if (!t || !h) return bad();
  if (!Number.isInteger(r.cap) || !(r.cap > 0)) return bad();
  if (!intGe0(r.kept_temperature_c) || r.kept_temperature_c > r.cap) return bad();
  if (!intGe0(r.kept_humidity_pct) || r.kept_humidity_pct > r.cap) return bad();
  if (typeof r.truncated_24h !== "boolean") return bad();
  if (t.count > r.kept_temperature_c || h.count > r.kept_humidity_pct) return bad();
  if (r.kept_temperature_c + r.kept_humidity_pct < 1) return bad();
  if (l.temperature_c === null && r.kept_temperature_c !== 0) return bad();
  if (l.humidity_pct === null && r.kept_humidity_pct !== 0) return bad();
  if (l.temperature_c !== null && r.kept_temperature_c === 0) return bad();
  if (l.humidity_pct !== null && r.kept_humidity_pct === 0) return bad();
  return { ok: true, body: pickDhtHistory(body) };
}

function pickDhtHistory(body) {
  function field(f) {
    var samples = [], i;
    for (i = 0; i < f.samples.length; i++) samples.push([f.samples[i][0], f.samples[i][1]]);
    return { count: f.count, min: f.min, max: f.max, last: f.last, samples: samples };
  }
  return {
    schema_version: body.schema_version,
    source: body.source,
    as_of: body.as_of,
    as_of_t: body.as_of_t,
    window_s: body.window_s,
    covered_s: body.covered_s,
    complete: body.complete,
    truncated: body.truncated,
    counter: {
      boot_t: body.counter.boot_t,
      start: body.counter.start,
      uptime_s: body.counter.uptime_s,
      memory_only: body.counter.memory_only,
      reset_on_restart: body.counter.reset_on_restart,
    },
    api_mqtt: { link: body.api_mqtt.link, down_for_s: body.api_mqtt.down_for_s, grace_s: body.api_mqtt.grace_s },
    last: {
      temperature_c: body.last.temperature_c,
      humidity_pct: body.last.humidity_pct,
      last_live_at: body.last.last_live_at,
      last_live_at_t: body.last.last_live_at_t,
      age_s: body.last.age_s,
    },
    temperature_c: field(body.temperature_c),
    humidity_pct: field(body.humidity_pct),
    ring: {
      cap: body.ring.cap,
      kept_temperature_c: body.ring.kept_temperature_c,
      kept_humidity_pct: body.ring.kept_humidity_pct,
      truncated_24h: body.ring.truncated_24h,
    },
  };
}

function mapDhtHistoryHttp(status, detail) {
  if (status === 401 || status === 403) return { ok: false, code: 401 };
  if (status === 404) return { ok: false, code: 404, error: E_OLD_API };
  if (status === 422) return { ok: false, code: 422, error: E_422 };
  if (status === 400) return { ok: false, code: 400, error: E_400 };
  if (status === 503 && detail === E_WAIT) return { ok: false, code: 503, error: E_WAIT };
  if (typeof status === "number" && status >= 400) return { ok: false, code: status, error: "DHT history unavailable (HTTP " + status + ")" };
  return { ok: false, code: 0, error: E_UNREACH };
}

function catchDhtHistory(e, responded) {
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
  if (e === E_OLD_API || e === E_BAD || e === E_SCHEMA || e === E_TIMEOUT || e === E_UNREACH || e === TOKEN_UNSET || e === E_WAIT || e === E_422 || e === E_400) return e;
  if (HTTP_RE.test(e)) return e;
  return E_UNREACH;
}

function fmtV(x) {
  if (x === null || x === undefined) return DASH;
  if (!fin(x)) return DASH;
  return Number.isInteger(x) ? String(x) : x.toFixed(1);
}

function lisbonHm(epochS) {
  if (!fin(epochS)) return null;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: LISBON, hour: "2-digit", minute: "2-digit", hour12: false,
    }).format(new Date(epochS * 1000));
  } catch (e) {
    return null;
  }
}

function lisbonHms(epochS) {
  if (!fin(epochS)) return null;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: LISBON, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
    }).format(new Date(epochS * 1000));
  } catch (e) {
    return null;
  }
}

function axisLabel(epochS) {
  var hm = lisbonHm(epochS);
  return hm ? hm + LISBON_LABEL : DASH;
}

function chartGeometry(samples, asOfT, windowS, ymin, ymax) {
  var t0 = asOfT - windowS;
  var t1 = asOfT;
  var dx = t1 - t0 || 1;
  var flat = !fin(ymin) || !fin(ymax) || ymin === ymax;
  var dy = flat ? 1 : ymax - ymin;
  function xOf(t) { return CHART_PAD + ((t - t0) / dx) * (CHART_W - 2 * CHART_PAD); }
  function yOf(v) {
    if (flat) return CHART_H / 2;
    return CHART_H - CHART_PAD - ((v - ymin) / dy) * (CHART_H - 2 * CHART_PAD);
  }
  var segs = [];
  if (!samples || !samples.length) {
    return { t0: t0, t1: t1, width: CHART_W, height: CHART_H, segments: segs, dots: [], interpolated: false };
  }
  var cur = [samples[0]];
  var i, dt;
  for (i = 1; i < samples.length; i++) {
    dt = samples[i][0] - samples[i - 1][0];
    if (dt > GAP_S || dt < 0) {
      segs.push(cur);
      cur = [samples[i]];
    } else {
      cur.push(samples[i]);
    }
  }
  segs.push(cur);
  var segments = [];
  var dots = [];
  for (i = 0; i < segs.length; i++) {
    var pts = segs[i].map(function (pt) { return { t: pt[0], v: pt[1], x: xOf(pt[0]), y: yOf(pt[1]) }; });
    if (pts.length === 1) dots.push(pts[0]);
    else segments.push(pts);
  }
  return { t0: t0, t1: t1, width: CHART_W, height: CHART_H, segments: segments, dots: dots, interpolated: false };
}

function timestampsOf(samples) {
  var out = [], i;
  for (i = 0; i < samples.length; i++) out.push(samples[i][0]);
  return out;
}

function sameTimestamps(a, b) {
  if (a.length !== b.length) return false;
  for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

/** Pair by index only when both series have equal length and identical timestamp sequences. */
function pairSampleRows(tempField, humField) {
  var ts = tempField && tempField.samples ? tempField.samples : [];
  var hs = humField && humField.samples ? humField.samples : [];
  var paired = ts.length === hs.length && sameTimestamps(timestampsOf(ts), timestampsOf(hs));
  var rows = [];
  var i, t, h, stamp;
  if (paired) {
    for (i = ts.length - 1; i >= 0 && rows.length < SAMPLE_PREVIEW; i--) {
      stamp = lisbonHms(ts[i][0]);
      rows.push({
        paired: true,
        t: ts[i][0],
        text: (stamp || DASH) + LISBON_LABEL + SEP + fmtV(ts[i][1]) + SEP + fmtV(hs[i][1]),
      });
    }
    return { paired: true, rows: rows };
  }
  var mixed = [];
  for (i = 0; i < ts.length; i++) mixed.push({ t: ts[i][0], i: i, field: "t", v: ts[i][1] });
  for (i = 0; i < hs.length; i++) mixed.push({ t: hs[i][0], i: i, field: "h", v: hs[i][1] });
  mixed.sort(function (a, b) {
    if (a.t !== b.t) return b.t - a.t;
    if (a.field !== b.field) return a.field < b.field ? -1 : 1;
    return b.i - a.i;
  });
  for (i = 0; i < mixed.length && rows.length < SAMPLE_PREVIEW; i++) {
    t = mixed[i];
    stamp = lisbonHms(t.t);
    rows.push({
      paired: false,
      t: t.t,
      text: (stamp || DASH) + LISBON_LABEL + SEP + (t.field === "t" ? fmtV(t.v) + SEP + DASH : DASH + SEP + fmtV(t.v)),
    });
  }
  return { paired: false, rows: rows };
}

function createDhtHistoryState() {
  return {
    phase: "idle",
    windowS: WINDOW_DEFAULT,
    custom: "",
    data: null,
    error: null,
    code: null,
    inflight: null,
  };
}

function reduceDhtHistoryGen(gen, event) {
  if (event && event.type === "bump") return gen + 1;
  return gen;
}

function stepDhtHistory(prev, event) {
  var p = prev || createDhtHistoryState();
  if (!event || !event.type) return p;
  if (event.type === "custom") {
    return { phase: p.phase, windowS: p.windowS, custom: typeof event.value === "string" ? event.value : "", data: p.data, error: p.error, code: p.code, inflight: p.inflight };
  }
  if (event.type === "loading") {
    return { phase: "loading", windowS: event.windowS, custom: p.custom, data: null, error: null, code: null, inflight: event.windowS };
  }
  if (event.type === "result") {
    if (p.inflight !== event.windowS) return p;
    var input = event.input;
    if (input && input.ok === true) {
      var n = normalizeDhtHistory(input.body, event.windowS);
      if (!n.ok) {
        return { phase: "error", windowS: p.windowS, custom: p.custom, data: null, error: n.error, code: n.code, inflight: null };
      }
      return { phase: "ok", windowS: p.windowS, custom: p.custom, data: n.body, error: null, code: 200, inflight: null };
    }
    var err = safeError(input);
    var code = input && fin(input.code) ? input.code : 0;
    var unauth = code === 401 || (input && input.kind === "token_unset");
    var phase = unauth ? "unauth" : err === E_WAIT ? "waiting" : "error";
    return {
      phase: phase,
      windowS: p.windowS,
      custom: p.custom,
      data: null,
      error: unauth ? (input && input.kind === "token_unset" ? TOKEN_UNSET : UNAUTH) : err,
      code: code,
      inflight: null,
    };
  }
  return p;
}

function fieldReadout(field, unit) {
  if (!field || field.count === 0) return NO_SAMPLES;
  return "min " + fmtV(field.min) + " " + unit + SEP + "max " + fmtV(field.max) + " " + unit + SEP + "last " + fmtV(field.last) + " " + unit + SEP + field.count + " samples";
}

function buildDhtHistoryCard(state) {
  var s = state || createDhtHistoryState();
  var customParsed = s.custom === "" ? WINDOW_DEFAULT : parseDhtHistoryWindow([s.custom]);
  var buttons = PRESETS.map(function (p) {
    return { id: p.id, windowS: p.windowS, text: p.text, pressed: s.windowS === p.windowS, disabled: false };
  });
  var busy = s.phase === "loading";
  var emptyBase = {
    title: TITLE,
    resolution: RESOLUTION,
    stateKey: s.phase,
    busy: busy,
    windowS: s.windowS,
    presets: buttons,
    custom: s.custom,
    applyDisabled: s.custom !== "" && customParsed == null,
    message: null,
    error: null,
    again: false,
    waiting: false,
    charts: null,
    tempReadout: null,
    humReadout: null,
    status: null,
    axisStart: null,
    axisEnd: null,
    asOfRaw: null,
    samples: null,
    ringLine: null,
    aria: TITLE,
  };
  if (s.phase === "idle" || s.phase === "loading") {
    emptyBase.message = LOADING;
    emptyBase.aria = TITLE + SEP + LOADING;
    return emptyBase;
  }
  if (s.phase === "waiting") {
    emptyBase.waiting = true;
    emptyBase.message = WAITING;
    emptyBase.aria = TITLE + SEP + WAITING;
    return emptyBase;
  }
  if (s.phase === "error" || s.phase === "unauth") {
    emptyBase.error = s.error || E_UNREACH;
    emptyBase.message = emptyBase.error;
    emptyBase.again = true;
    emptyBase.aria = TITLE + SEP + emptyBase.error;
    return emptyBase;
  }
  var d = s.data;
  if (!d) {
    emptyBase.error = E_UNREACH;
    emptyBase.message = E_UNREACH;
    emptyBase.again = true;
    return emptyBase;
  }
  var bothEmpty = d.temperature_c.count === 0 && d.humidity_pct.count === 0;
  var statusBits = ["covered " + fmtDur(d.covered_s) + " of " + fmtDur(d.window_s)];
  if (d.complete === false) statusBits.push(d.truncated ? CAP_NOTE : "building");
  if (d.api_mqtt.link === "down") statusBits.push("STALE" + SEP + "API broker link down " + fmtDur(d.api_mqtt.down_for_s));
  if (d.last.age_s > OLD_S) statusBits.push("STALE" + SEP + "last live sample " + fmtDur(d.last.age_s) + " ago");
  var axisStart = axisLabel(d.as_of_t - d.window_s);
  var axisEnd = axisLabel(d.as_of_t);
  var tempChart = d.temperature_c.count === 0 ? null : chartGeometry(d.temperature_c.samples, d.as_of_t, d.window_s, d.temperature_c.min, d.temperature_c.max);
  var humChart = d.humidity_pct.count === 0 ? null : chartGeometry(d.humidity_pct.samples, d.as_of_t, d.window_s, d.humidity_pct.min, d.humidity_pct.max);
  var paired = pairSampleRows(d.temperature_c, d.humidity_pct);
  var ringLine = "ring kept " + d.ring.kept_temperature_c + "/" + d.ring.cap + " temp, " + d.ring.kept_humidity_pct + "/" + d.ring.cap + " rh";
  var message = null;
  if (bothEmpty) message = NO_SAMPLES + SEP + "last live " + fmtDur(d.last.age_s) + " ago";
  var aria = TITLE + SEP + "window " + d.window_s + " s" + SEP +
    "temperature " + fieldReadout(d.temperature_c, "\u00b0C") + SEP +
    "humidity " + fieldReadout(d.humidity_pct, "%RH") + SEP +
    statusBits.join(SEP) + SEP + axisStart + " to " + axisEnd;
  return {
    title: TITLE,
    resolution: RESOLUTION,
    stateKey: "ok",
    busy: false,
    windowS: s.windowS,
    presets: buttons,
    custom: s.custom,
    applyDisabled: s.custom !== "" && customParsed == null,
    message: message,
    error: null,
    again: false,
    waiting: false,
    charts: {
      temperature: tempChart,
      humidity: humChart,
      tempEmpty: d.temperature_c.count === 0,
      humEmpty: d.humidity_pct.count === 0,
    },
    tempReadout: fieldReadout(d.temperature_c, "\u00b0C"),
    humReadout: fieldReadout(d.humidity_pct, "%RH"),
    status: statusBits.join(SEP),
    axisStart: axisStart,
    axisEnd: axisEnd,
    asOfRaw: d.as_of,
    samples: paired,
    ringLine: ringLine,
    aria: aria,
    sampleCount: d.temperature_c.count + d.humidity_pct.count,
  };
}

function toneColor() { return C_NUM; }

function fixedError(threw, timedOut) {
  if (timedOut || (threw && threw.name === "TimeoutError")) return { ok: false, code: 0, error: E_TIMEOUT };
  if (threw && threw.name === "AbortError") return { ok: false, code: 0, error: E_UNREACH };
  return { ok: false, code: 0, error: catchDhtHistory(threw, false) };
}

function createDhtHistoryController(opts) {
  var state = createDhtHistoryState();
  var gen = 0;
  var current = null;
  var stopped = false;

  function emit() { opts.onCard(buildDhtHistoryCard(state), state); }

  async function issue(windowS) {
    var id = reduceDhtHistoryGen(gen, { type: "bump" });
    gen = id;
    if (current) current.abort();
    var ac = new AbortController();
    current = ac;
    var timedOut = false;
    var timeoutSignal = AbortSignal.timeout(CLIENT_TIMEOUT_MS);
    var onTimeout = function () { timedOut = true; ac.abort(); };
    if (timeoutSignal.aborted) onTimeout();
    else timeoutSignal.addEventListener("abort", onTimeout);
    state = stepDhtHistory(state, { type: "loading", windowS: windowS });
    emit();
    var input = null;
    var threw = null;
    try {
      input = await opts.fetchFn(windowS, ac.signal);
    } catch (e) {
      threw = e;
    }
    timeoutSignal.removeEventListener("abort", onTimeout);
    if (id !== gen || stopped) return;
    if (threw) input = fixedError(threw, timedOut);
    state = stepDhtHistory(state, { type: "result", input: input, windowS: windowS });
    emit();
  }

  return {
    start: function () { return issue(WINDOW_DEFAULT); },
    stop: function () {
      stopped = true;
      gen = reduceDhtHistoryGen(gen, { type: "bump" });
      if (current) current.abort();
    },
    select: function (windowS) {
      var n = typeof windowS === "number" ? windowS : parseDhtHistoryWindow([String(windowS)]);
      if (n == null) return;
      return issue(n);
    },
    setCustom: function (value) {
      state = stepDhtHistory(state, { type: "custom", value: value });
      emit();
    },
    apply: function () {
      var n = parseDhtHistoryWindow(state.custom === "" ? [] : [state.custom]);
      if (n == null) return;
      return issue(n);
    },
    refresh: function () { return issue(state.windowS); },
    again: function () { return issue(state.windowS); },
    getState: function () { return state; },
    get gen() { return gen; },
  };
}

export {
  CLIENT_TIMEOUT_MS, WINDOW_DEFAULT, WINDOW_MIN, WINDOW_MAX, WINDOW_RE, LISBON, LISBON_LABEL, SOURCE,
  GAP_S, OLD_S, SAMPLE_PREVIEW, C_NUM, C_MUTED, C_GREY, TITLE, RESOLUTION, WAITING, NO_SAMPLES, CAP_NOTE,
  LOADING, LABEL, UNAUTH, TOKEN_UNSET, E_OLD_API, E_BAD, E_SCHEMA, E_TIMEOUT, E_UNREACH, E_WAIT, E_422, E_400,
  PRESETS, TOP_KEYS, COUNTER_KEYS, MQTT_KEYS, LAST_KEYS, FIELD_KEYS, RING_KEYS, CHART_W, CHART_H,
  exactKeys, parseDhtHistoryWindow, normalizeDhtHistory, pickDhtHistory, mapDhtHistoryHttp, catchDhtHistory,
  safeError, fmtV, lisbonHm, lisbonHms, axisLabel, chartGeometry, pairSampleRows,
  createDhtHistoryState, reduceDhtHistoryGen, stepDhtHistory, buildDhtHistoryCard, toneColor,
  createDhtHistoryController,
};
