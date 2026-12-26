/** v1.126 Sabretooth DHT continuity. Display only.
 * One upstream route, called only by the server fetcher: the path string is not in this file.
 * Read-only: GET only. No command path, no write route, no topic strings, no MQTT.
 * Validator uses exactKeys at every object level (order-free key-set equality).
 * topics are validated structurally and dropped by pickDhtContinuity before the browser.
 * Keep-last-known-dimmed on fetch errors matches stepGaps, including 401/403 and 503.
 * Own 30 s setTimeout chain, paused while hidden. Generation + abort: a superseded abort is never a timeout.
 */
import { UNAUTH, TOKEN_UNSET, isTimeout, isTokenUnset, httpText } from "./errtext.mjs";
import { parseIso } from "./link-health.mjs";
import { isWaiting } from "./waiting.mjs";

var DHT_CONTINUITY_POLL_MS = 30000;
var CLIENT_TIMEOUT_MS = 10000;
var WINDOW_DEFAULT = 3600;
var WINDOW_MIN = 60;
var WINDOW_MAX = 86400;
var LIMIT_DEFAULT = 200;
var LIMIT_MIN = 1;
var LIMIT_MAX = 500;
var PARAM_RE = /^[1-9][0-9]{0,4}$/;
var LISBON = "Europe/Lisbon";
var LISBON_LABEL = " (Lisbon)";
var SOURCE = "dht_stats_ring";
var ORDER = "newest_first";
var C_NUM = "#e5e7eb";
var C_MUTED = "#9ca3af";
var C_GREY = "#6b7280";
var C_AMBER = "#f0d78c";
var C_ACCENT = "#7dd3fc";
var OPACITY_STALE = 0.6;
var SEP = " \u00b7 ";
var DASH = "\u2014";
var TITLE = "Sabretooth DHT \u00b7 continuity \u00b7 read-only";
var CAPTION = "Receive holes in DHT temperature and humidity as classified by magneto-api, not Sabretooth uptime.";
var LOADING = "loading\u2026";
var LABEL = "dht continuity";
var WAITING = "no live dht samples yet (FastAPI 503)";
var EMPTY_WINDOW = "no receive holes in this window";
var NO_SAMPLES = "no samples in this window";
var E_OLD_API = "dht continuity needs magneto-api 0.132.0";
var E_BAD = "dht continuity unavailable (bad payload)";
var E_SCHEMA = "dht continuity: unsupported schema";
var E_TIMEOUT = "dht continuity timeout";
var E_UNREACH = "dht continuity unreachable";
var E_422 = "dht continuity: query rejected by the API (HTTP 422)";
var HTTP_RE = /^dht continuity unavailable \(HTTP ([1-5][0-9][0-9])\)$/;
var VALID_KINDS = ["api_gap", "sensor_gap"];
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
var TOP_KEYS = ["schema_version", "source", "topics", "as_of", "as_of_t", "gap_threshold_s", "window_s", "limit", "counter", "api_mqtt", "window", "ring", "order", "truncated", "limit_truncated", "ring_truncated", "temperature_c", "humidity_pct"];
var PICKED_TOP_KEYS = ["schema_version", "source", "as_of", "as_of_t", "gap_threshold_s", "window_s", "limit", "counter", "api_mqtt", "window", "ring", "order", "truncated", "limit_truncated", "ring_truncated", "temperature_c", "humidity_pct"];
var TOPICS_KEYS = ["temperature_c", "humidity_pct"];
var COUNTER_KEYS = ["boot_t", "start", "uptime_s", "memory_only", "reset_on_restart"];
var API_MQTT_KEYS = ["link", "down_for_s", "grace_s"];
var WINDOW_KEYS = ["window_s", "covered_s", "complete"];
var RING_KEYS = ["cap", "kept_temperature_c", "kept_humidity_pct", "truncated_24h"];
var FIELD_KEYS = ["samples", "first_sample_t", "last_sample_t", "last_age_s", "open", "total_gaps", "returned", "api_gaps", "sensor_gaps", "gap_s", "api_gap_s", "max_gap_s", "truncated", "limit_truncated", "ring_truncated", "gaps"];
var ITEM_KEYS = ["seq", "kind", "start", "end", "t0", "t1", "dur_s", "start_age_s", "open"];

function fin(v) { return typeof v === "number" && Number.isFinite(v); }
function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function intGe0(v) { return typeof v === "number" && Number.isInteger(v) && v >= 0; }
function intGe1(v) { return typeof v === "number" && Number.isInteger(v) && v >= 1; }
function finGe0(v) { return fin(v) && v >= 0; }
function finGt0(v) { return fin(v) && v > 0; }
function numOrNull(v) { return v === null || fin(v); }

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

function parseDhtContinuityParams(windowVals, limitVals) {
  var w = parseOne(windowVals, WINDOW_DEFAULT, WINDOW_MIN, WINDOW_MAX);
  var l = parseOne(limitVals, LIMIT_DEFAULT, LIMIT_MIN, LIMIT_MAX);
  if (w == null || l == null) return null;
  return { windowS: w, limit: l };
}

function bad() { return { ok: false, code: 200, error: E_BAD }; }
function schema() { return { ok: false, code: 200, error: E_SCHEMA }; }

function topicOk(s) {
  return typeof s === "string" && s.length > 0 && s.length <= 128;
}

function normItem(row, prevSeq, gapThreshold) {
  if (!exactKeys(row, ITEM_KEYS)) return null;
  if (!intGe1(row.seq)) return null;
  if (prevSeq !== null && row.seq !== prevSeq - 1) return null;
  if (VALID_KINDS.indexOf(row.kind) < 0) return null;
  if (!isoOk(row.start) || !isoOk(row.end)) return null;
  if (!fin(row.t0) || !fin(row.t1) || row.t1 < row.t0) return null;
  if (!fin(row.dur_s) || !(row.dur_s > gapThreshold)) return null;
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

function normField(field, limit, gapThreshold) {
  if (!obj(field)) return null;
  if (!intGe0(field.samples)) return null;
  if (field.samples === 0) {
    if (field.first_sample_t !== null || field.last_sample_t !== null || field.last_age_s !== null) return null;
  } else {
    if (!fin(field.first_sample_t) || !fin(field.last_sample_t) || !fin(field.last_age_s)) return null;
  }
  if (typeof field.open !== "boolean") return null;
  if (!intGe0(field.total_gaps) || !intGe0(field.returned) || !intGe0(field.api_gaps) || !intGe0(field.sensor_gaps)) return null;
  if (!finGe0(field.gap_s) || !finGe0(field.api_gap_s)) return null;
  if (!(field.max_gap_s === null || finGe0(field.max_gap_s))) return null;
  if ((field.max_gap_s === null) !== (field.total_gaps === 0)) return null;
  if (typeof field.truncated !== "boolean" || typeof field.limit_truncated !== "boolean" || typeof field.ring_truncated !== "boolean") return null;
  if (field.returned !== field.gaps.length) return null;
  if (field.returned !== Math.min(limit, field.total_gaps)) return null;
  if (field.limit_truncated !== (field.total_gaps > limit)) return null;
  if (field.truncated !== (field.limit_truncated || field.ring_truncated)) return null;
  if (field.api_gaps + field.sensor_gaps !== field.total_gaps) return null;
  if (!Array.isArray(field.gaps)) return null;
  var out = [], prev = null, i, row;
  for (i = 0; i < field.gaps.length; i++) {
    row = normItem(field.gaps[i], prev, gapThreshold);
    if (!row) return null;
    if (row.open === true && i !== 0) return null;
    prev = row.seq;
    out.push(row);
  }
  if (out.length && out[0].seq !== field.total_gaps) return null;
  if (field.open === true) {
    if (field.returned < 1) return null;
    if (!out.length || out[0].seq !== field.total_gaps || out[0].open !== true) return null;
  } else {
    for (i = 0; i < out.length; i++) if (out[i].open === true) return null;
  }
  return {
    samples: field.samples,
    first_sample_t: field.first_sample_t,
    last_sample_t: field.last_sample_t,
    last_age_s: field.last_age_s,
    open: field.open,
    total_gaps: field.total_gaps,
    returned: field.returned,
    api_gaps: field.api_gaps,
    sensor_gaps: field.sensor_gaps,
    gap_s: field.gap_s,
    api_gap_s: field.api_gap_s,
    max_gap_s: field.max_gap_s,
    truncated: field.truncated,
    limit_truncated: field.limit_truncated,
    ring_truncated: field.ring_truncated,
    gaps: out,
  };
}

function normalizeDhtContinuity(body, expectedWindowS, expectedLimit) {
  if (!obj(body)) return bad();
  if (!Number.isInteger(body.schema_version)) return bad();
  if (body.schema_version !== 1) return schema();
  var hasTopics = "topics" in body;
  if (hasTopics) {
    if (!exactKeys(body, TOP_KEYS)) return bad();
    if (!exactKeys(body.topics, TOPICS_KEYS)) return bad();
    if (!topicOk(body.topics.temperature_c) || !topicOk(body.topics.humidity_pct)) return bad();
  } else if (!exactKeys(body, PICKED_TOP_KEYS)) return bad();
  if (body.source !== SOURCE) return bad();
  if (!isoOk(body.as_of) || !fin(body.as_of_t)) return bad();
  if (!finGt0(body.gap_threshold_s)) return bad();
  if (!Number.isInteger(body.window_s) || body.window_s < WINDOW_MIN || body.window_s > WINDOW_MAX) return bad();
  if (!Number.isInteger(body.limit) || body.limit < LIMIT_MIN || body.limit > LIMIT_MAX) return bad();
  if (expectedWindowS != null && body.window_s !== expectedWindowS) return bad();
  if (expectedLimit != null && body.limit !== expectedLimit) return bad();
  if (body.order !== ORDER) return bad();
  if (typeof body.truncated !== "boolean" || typeof body.limit_truncated !== "boolean" || typeof body.ring_truncated !== "boolean") return bad();
  var c = body.counter, a = body.api_mqtt, w = body.window, r = body.ring;
  if (!exactKeys(c, COUNTER_KEYS)) return bad();
  if (!exactKeys(a, API_MQTT_KEYS)) return bad();
  if (!exactKeys(w, WINDOW_KEYS)) return bad();
  if (!exactKeys(r, RING_KEYS)) return bad();
  if (!exactKeys(body.temperature_c, FIELD_KEYS)) return bad();
  if (!exactKeys(body.humidity_pct, FIELD_KEYS)) return bad();
  if (!fin(c.boot_t) || !isoOk(c.start) || !finGe0(c.uptime_s)) return bad();
  if (c.memory_only !== true || c.reset_on_restart !== true) return bad();
  if (a.link !== "up" && a.link !== "down") return bad();
  if (!(a.down_for_s === null || finGe0(a.down_for_s))) return bad();
  if (!finGe0(a.grace_s)) return bad();
  if (w.window_s !== body.window_s) return bad();
  if (!finGe0(w.covered_s) || typeof w.complete !== "boolean") return bad();
  if (!intGe0(r.cap) || !intGe0(r.kept_temperature_c) || !intGe0(r.kept_humidity_pct) || typeof r.truncated_24h !== "boolean") return bad();
  var temp = normField(body.temperature_c, body.limit, body.gap_threshold_s);
  var hum = normField(body.humidity_pct, body.limit, body.gap_threshold_s);
  if (!temp || !hum) return bad();
  if (body.limit_truncated !== (temp.limit_truncated || hum.limit_truncated)) return bad();
  if (body.ring_truncated !== (temp.ring_truncated || hum.ring_truncated)) return bad();
  if (body.truncated !== (body.limit_truncated || body.ring_truncated)) return bad();
  return { ok: true, body: pickDhtContinuity({
    schema_version: 1,
    source: SOURCE,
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
    window: { window_s: w.window_s, covered_s: w.covered_s, complete: w.complete },
    ring: {
      cap: r.cap,
      kept_temperature_c: r.kept_temperature_c,
      kept_humidity_pct: r.kept_humidity_pct,
      truncated_24h: r.truncated_24h,
    },
    order: ORDER,
    truncated: body.truncated,
    limit_truncated: body.limit_truncated,
    ring_truncated: body.ring_truncated,
    temperature_c: temp,
    humidity_pct: hum,
  }) };
}

function pickField(field) {
  var items = [], i, row;
  for (i = 0; i < field.gaps.length; i++) {
    row = field.gaps[i];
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
    samples: field.samples,
    first_sample_t: field.first_sample_t,
    last_sample_t: field.last_sample_t,
    last_age_s: field.last_age_s,
    open: field.open,
    total_gaps: field.total_gaps,
    returned: field.returned,
    api_gaps: field.api_gaps,
    sensor_gaps: field.sensor_gaps,
    gap_s: field.gap_s,
    api_gap_s: field.api_gap_s,
    max_gap_s: field.max_gap_s,
    truncated: field.truncated,
    limit_truncated: field.limit_truncated,
    ring_truncated: field.ring_truncated,
    gaps: items,
  };
}

function pickDhtContinuity(body) {
  return {
    schema_version: body.schema_version,
    source: body.source,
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
      covered_s: body.window.covered_s,
      complete: body.window.complete,
    },
    ring: {
      cap: body.ring.cap,
      kept_temperature_c: body.ring.kept_temperature_c,
      kept_humidity_pct: body.ring.kept_humidity_pct,
      truncated_24h: body.ring.truncated_24h,
    },
    order: body.order,
    truncated: body.truncated,
    limit_truncated: body.limit_truncated,
    ring_truncated: body.ring_truncated,
    temperature_c: pickField(body.temperature_c),
    humidity_pct: pickField(body.humidity_pct),
  };
}

function mapDhtContinuityHttp(status, detail) {
  if (status === 401 || status === 403) return { ok: false, code: 401, error: UNAUTH };
  if (status === 404) return { ok: false, code: 404, error: E_OLD_API };
  if (status === 422) return { ok: false, code: 422, error: E_422 };
  if (status === 503 && detail === "no live dht samples yet") return { ok: false, code: 503, error: WAITING };
  if (typeof status === "number" && status !== 200) return { ok: false, code: status, error: httpText("dht continuity", status) };
  return { ok: false, code: 0, error: E_UNREACH };
}

function catchDhtContinuity(e, responded) {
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

function createDhtContinuityState() {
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

function clearDhtContinuityQuery(prev, windowS, limit) {
  var p = prev || createDhtContinuityState();
  return { data: null, error: null, code: null, seen: false, windowS: windowS, limit: limit, kept: false };
}

/** input: normalized result ({ok:true, body} | {ok:false, code, error}) or null (fetch threw). */
function stepDhtContinuity(prev, input) {
  var p = prev || createDhtContinuityState();
  if (!input || input.ok !== true) {
    var code = input && fin(input.code) ? input.code : 0;
    var err = code === 401 ? UNAUTH : safeError(input);
    if (input && input.kind === "token_unset") err = TOKEN_UNSET;
    return { data: p.data, error: err, code: code, seen: true, windowS: p.windowS, limit: p.limit, kept: !!p.data };
  }
  var n = normalizeDhtContinuity(input.body, p.windowS, p.limit);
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

function fieldView(id, field, windowS) {
  var badges = [];
  var i;
  var kinds = {};
  for (i = 0; i < field.gaps.length; i++) kinds[field.gaps[i].kind] = true;
  if (kinds.api_gap) badges.push({ id: "api_gap", text: "api_gap" });
  if (kinds.sensor_gap) badges.push({ id: "sensor_gap", text: "sensor_gap" });
  if (field.total_gaps === 0) badges.push({ id: "no_gaps", text: "no_gaps" });
  if (field.open === true) badges.push({ id: "open", text: "open" });
  if (field.limit_truncated) badges.push({ id: "limit_truncated", text: "showing " + field.returned + " of " + field.total_gaps });
  if (field.ring_truncated) badges.push({ id: "ring_truncated", text: "ring cap reached; older coverage missing" });
  var last = field.samples === 0 ? NO_SAMPLES : ("last " + field.last_age_s + " s ago");
  var maxGap = field.max_gap_s === null ? DASH : (field.max_gap_s + " s");
  var summary = field.returned + " / " + field.total_gaps + " holes in " + windowS + " s" + SEP +
    "samples " + field.samples + SEP + last + SEP +
    "api_gaps " + field.api_gaps + SEP +
    "sensor_gaps " + field.sensor_gaps + SEP +
    "gap " + field.gap_s + " s" + SEP +
    "api gap " + field.api_gap_s + " s" + SEP +
    "max " + maxGap;
  var rows = [];
  for (i = 0; i < field.gaps.length; i++) rows.push(rowView(field.gaps[i]));
  var message = field.total_gaps === 0 ? EMPTY_WINDOW : (field.samples === 0 ? NO_SAMPLES : null);
  return {
    id: id,
    label: id,
    summary: summary,
    badges: badges,
    rows: rows,
    message: message,
  };
}

function buildDhtContinuityCard(state) {
  var s = state || createDhtContinuityState();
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
    fields: [],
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
      base.badges = [{ id: "loading", text: "loading" }];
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
  if (d.api_mqtt.link === "down") badges.push({ id: "link_down", text: "link_down (" + d.api_mqtt.down_for_s + " s)" });
  if (d.truncated) badges.push({ id: "truncated", text: "truncated" });
  badges.push({ id: "covered", text: "covered " + d.window.covered_s + " s (" + (d.window.complete ? "complete" : "partial") + ")" });
  badges.push({ id: "threshold", text: "threshold " + d.gap_threshold_s + " s" });
  badges.push({ id: "ring", text: "ring " + d.ring.kept_temperature_c + "/" + d.ring.kept_humidity_pct + " of " + d.ring.cap });
  if (s.kept) badges.push({ id: "kept", text: "kept" });
  if (s.error) badges.push({ id: isWaiting(s.error) ? "waiting" : "error", text: isWaiting(s.error) ? "waiting" : "error" });
  var temp = fieldView("temperature_c", d.temperature_c, d.window_s);
  var hum = fieldView("humidity_pct", d.humidity_pct, d.window_s);
  var fields = [temp, hum];
  var rows = temp.rows.concat(hum.rows);
  var noGaps = d.temperature_c.total_gaps === 0 && d.humidity_pct.total_gaps === 0;
  var message = noGaps ? EMPTY_WINDOW : null;
  var error = s.error || null;
  var waiting = isWaiting(error);
  var stateKey = s.error ? (s.kept ? "kept" : waiting ? "waiting" : "error") : noGaps ? "no_gaps" : "ok";
  var summary = temp.summary + SEP + hum.summary;
  var aria = TITLE + (message ? SEP + message : "") + SEP + summary + (error ? SEP + error : "");
  return {
    title: TITLE,
    caption: CAPTION,
    windowS: s.windowS,
    limit: s.limit,
    windows: windows,
    limits: limits,
    badges: badges,
    fields: fields,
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

function createDhtContinuityPoller(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var state = createDhtContinuityState();
  var timer;
  var gen = 0;
  var current = null;
  var inflight = false;
  var stopped = false;
  var hidden = function () { return !!(doc && doc.hidden); };

  function emit() { opts.onCard(buildDhtContinuityCard(state), state); }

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
      else input = { ok: false, code: 0, error: catchDhtContinuity(threw, false) };
    }
    state = stepDhtContinuity(state, input);
    emit();
  }

  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await issue();
      schedule();
    }, DHT_CONTINUITY_POLL_MS);
  };

  var kick = async function () { clearT(timer); await issue(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };

  function bumpAndClear(windowS, limit) {
    gen += 1;
    if (current) current.abort();
    inflight = false;
    state = clearDhtContinuityQuery(state, windowS, limit);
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
  DHT_CONTINUITY_POLL_MS, CLIENT_TIMEOUT_MS, WINDOW_DEFAULT, WINDOW_MIN, WINDOW_MAX, LIMIT_DEFAULT, LIMIT_MIN, LIMIT_MAX,
  PARAM_RE, LISBON, LISBON_LABEL, SOURCE, ORDER, C_NUM, C_MUTED, C_GREY, C_AMBER, C_ACCENT,
  OPACITY_STALE, TITLE, CAPTION, LOADING, LABEL, WAITING, EMPTY_WINDOW, NO_SAMPLES, UNAUTH, TOKEN_UNSET,
  E_OLD_API, E_BAD, E_SCHEMA, E_TIMEOUT, E_UNREACH, E_422, VALID_KINDS,
  WINDOW_PRESETS, LIMIT_PRESETS, TOP_KEYS, PICKED_TOP_KEYS, TOPICS_KEYS, COUNTER_KEYS, API_MQTT_KEYS, WINDOW_KEYS, RING_KEYS, FIELD_KEYS, ITEM_KEYS,
  exactKeys, parseDhtContinuityParams, normalizeDhtContinuity, pickDhtContinuity,
  mapDhtContinuityHttp, catchDhtContinuity, safeError, lisbonStamp,
  createDhtContinuityState, clearDhtContinuityQuery, stepDhtContinuity, buildDhtContinuityCard, createDhtContinuityPoller,
};
