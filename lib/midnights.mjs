/** v1.84 - read-only midnight-readings card (Mystique energy group): pure model + own 300 s controller. Display only.
 * Consumes the midnights route of magneto-api 0.120.0 (days=31, schema 1; the path lives only in lib/magneto.ts).
 * Shows the API's stored Lisbon-midnight meter readings. It adds nothing up, shows no euros and no daily use.
 * The browser sees validated numbers, validated date text and fixed strings, never an API error string,
 * a path, an env value or a token. Own 300 s chain: never the 12 s tick. Paused while the tab is hidden. */
import { UNAUTH, TOKEN_UNSET, isTimeout, isTokenUnset } from "./errtext.mjs";
import { asOfClock, formatDayShort, formatDayLong } from "./energy-months.mjs";

var MIDNIGHTS_POLL_MS = 300000;
var KEEP_FAILS = 3;
var DAYS = 31;
var RECENT_N = 7;
var C_GREEN = "#6ee7a8";
var C_NUM = "#e5e7eb";
var C_MUTED = "#9ca3af";
var C_GREY = "#6b7280";
var OPACITY_STALE = 0.6;
var SEP = " \u00b7 ";
var EM = "\u2014";
var TITLE = "Midnight meter readings \u00b7 read-only";
var CAPTION = "Meter energy reading stored at each Lisbon midnight (the API's snapshots). Readings only: not daily use, no totals, no euros.";
var TOOLTIP = "Midnight energy readings from the API's stored snapshots (read-only). A day with no snapshot shows no reading. Information only.";
var LOADING = "loading\u2026";
var E_OLD_API = "midnights needs magneto-api 0.120.0";
var E_BAD = "midnights unavailable (bad payload)";
var E_SCHEMA = "midnights: unsupported schema";
var E_TIMEOUT = "midnights timeout";
var E_UNREACH = "midnights unreachable";
var E_WAIT = "no energy snapshots yet (FastAPI 503)";
var E_TZ = "midnights unavailable (API timezone, HTTP 503)";
var LABEL = "midnights";
var HTTP_RE = /^midnights unavailable \(HTTP ([1-5]\d\d)\)$/;
var YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
var T_RE = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}):\d{2}(?:\.\d+)?[+-]\d{2}:\d{2}$/;
var WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
var BODY_KEYS = ["schema_version", "as_of", "today", "days_requested", "stored", "days", "totals"];
var ROW_KEYS = ["date", "wh", "kwh", "t", "late"];

function fin(v) { return typeof v === "number" && Number.isFinite(v); }
function intGe0(v) { return typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= 9007199254740991; }
function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function pad(n) { return (n < 10 ? "0" : "") + n; }

/** YYYY-MM-DD that is a real calendar day, else null. Returns a UTC ms. */
function ymdMs(s) {
  if (typeof s !== "string" || !YMD_RE.test(s)) return null;
  var ms = Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
  var d = new Date(ms);
  if (d.getUTCFullYear() !== Number(s.slice(0, 4)) || d.getUTCMonth() !== Number(s.slice(5, 7)) - 1 || d.getUTCDate() !== Number(s.slice(8, 10))) return null;
  return ms;
}
function ymdOf(ms) {
  var d = new Date(ms);
  return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
}

/** Reading in kWh, one decimal, half-up from the integer Wh (no float rounding): 5354392 -> "5354.4". */
function fmtKwh1(wh) {
  var tenths = Math.floor((wh + 50) / 100);
  return Math.floor(tenths / 10) + "." + (tenths % 10);
}
/** Exact reading, three decimals, same digits as the API's kwh: 5169920 -> "5169.920". */
function fmtKwh3(wh) {
  var r = wh % 1000;
  return Math.floor(wh / 1000) + "." + (r < 10 ? "00" : r < 100 ? "0" : "") + r;
}
function dayLabel(ymd) {
  var ms = ymdMs(ymd);
  var short = formatDayShort(ymd);
  if (ms === null || !short) return null;
  return WEEK[new Date(ms).getUTCDay()] + " " + short;
}

function bad() { return { ok: false, code: 200, error: E_BAD }; }

/** Non-2xx map (server side). 401 is a code only. 503 detail is read only when it is one of the two fixed strings. */
function mapMidnightsHttp(status, detail) {
  if (status === 401) return { ok: false, code: 401 };
  if (status === 404) return { ok: false, code: 404, error: E_OLD_API };
  if (status === 503 && detail === "no energy snapshots yet") return { ok: false, code: 503, error: E_WAIT };
  if (status === 503 && detail === "timezone unavailable") return { ok: false, code: 503, error: E_TZ };
  return { ok: false, code: status, error: "midnights unavailable (HTTP " + status + ")" };
}

/** API or picked body -> {ok:true, view} or {ok:false, code:200, error}. Missing key, wrong kind, a gap or an
 * inconsistent count -> E_BAD (schema_version other than 1 -> E_SCHEMA). Extra keys are ignored. */
function normalizeMidnights(body) {
  if (!obj(body)) return bad();
  for (var i = 0; i < BODY_KEYS.length; i++) if (!(BODY_KEYS[i] in body)) return bad();
  if (body.schema_version !== 1) return { ok: false, code: 200, error: E_SCHEMA };
  var todayMs = ymdMs(body.today);
  if (todayMs === null) return bad();
  if (asOfClock(body.as_of) === null) return bad();
  if (body.days_requested !== DAYS) return bad();
  var st = body.stored;
  if (!obj(st) || !intGe0(st.count)) return bad();
  var firstMs = ymdMs(st.first_day);
  var lastMs = ymdMs(st.last_day);
  if (firstMs === null || lastMs === null || firstMs > lastMs || lastMs > todayMs) return bad();
  if (!Array.isArray(body.days) || body.days.length !== DAYS) return bad();
  var rows = [];
  var present = 0;
  var late = 0;
  for (var k = 0; k < DAYS; k++) {
    var r = body.days[k];
    if (!obj(r)) return bad();
    for (var j = 0; j < ROW_KEYS.length; j++) if (!(ROW_KEYS[j] in r)) return bad();
    if (r.date !== ymdOf(todayMs - (DAYS - 1 - k) * 86400000)) return bad();
    if (r.wh === null) {
      if (r.kwh !== null || r.t !== null || r.late !== null) return bad();
      rows.push({ date: r.date, wh: null, t: null, late: null });
      continue;
    }
    if (!intGe0(r.wh) || !fin(r.kwh) || Math.abs(r.kwh - r.wh / 1000) > 0.0006) return bad();
    if (typeof r.t !== "string" || !T_RE.test(r.t) || typeof r.late !== "boolean") return bad();
    if (ymdMs(r.t.slice(0, 10)) === null) return bad();
    present += 1;
    if (r.late) late += 1;
    rows.push({ date: r.date, wh: r.wh, t: r.t, late: r.late });
  }
  var tot = body.totals;
  if (!obj(tot) || tot.present !== present || tot.missing !== DAYS - present || tot.late !== late) return bad();
  if (st.count < present) return bad();
  return {
    ok: true,
    view: {
      today: body.today, asOf: body.as_of, requested: DAYS,
      stored: { count: st.count, first: st.first_day, last: st.last_day },
      rows: rows, totals: { present: present, missing: DAYS - present, late: late },
    },
  };
}

/** The consumed keys only (source, tz, as_of_t, retention_days and anything extra are dropped). */
function pickMidnights(body) {
  var st = body.stored;
  return {
    schema_version: body.schema_version,
    as_of: body.as_of,
    today: body.today,
    days_requested: body.days_requested,
    stored: { count: st.count, first_day: st.first_day, last_day: st.last_day },
    days: body.days.map(function (r) { return { date: r.date, wh: r.wh, kwh: r.kwh, t: r.t, late: r.late }; }),
    totals: { present: body.totals.present, missing: body.totals.missing, late: body.totals.late },
  };
}

/** Server catch -> a fixed text, in this order: timeout, bad payload when a response had arrived, missing token,
 * unreachable. Never the thrown message. The proxy turns the missing-token result into a code before it is sent. */
function catchMidnights(e, responded) {
  if (isTimeout(e)) return E_TIMEOUT;
  if (responded === true) return E_BAD;
  if (isTokenUnset(e)) return TOKEN_UNSET;
  return E_UNREACH;
}

/** Error texts the card may show: fixed strings only (a proxy body can never inject text). */
function safeError(input) {
  var code = input && fin(input.code) ? input.code : 0;
  if (code === 401) return UNAUTH;
  if (input && input.kind === "token_unset") return TOKEN_UNSET;
  var e = input && typeof input.error === "string" ? input.error : "";
  if (e === E_OLD_API || e === E_BAD || e === E_SCHEMA || e === E_TIMEOUT || e === E_UNREACH || e === E_WAIT || e === E_TZ || e === TOKEN_UNSET) return e;
  if (HTTP_RE.test(e)) return e;
  return E_UNREACH;
}

function keepable(input, err) {
  if (!input) return true;
  if (input.kind === "token_unset") return false;
  var code = fin(input.code) ? input.code : 0;
  if (code === 401) return false;
  if (err === E_TIMEOUT || err === E_UNREACH) return true;
  var m = HTTP_RE.exec(err);
  if (!m) return false;
  var n = Number(m[1]);
  return n === 502 || n === 503 || n === 504;
}

function createMidnightsState() {
  return { data: null, error: null, code: null, fails: 0, seen: false, acceptedMono: null, acceptedWall: null, everGood: false };
}

function clockOf(now) {
  if (now && fin(now.mono) && fin(now.wall)) return { mono: now.mono, wall: now.wall };
  var mono = typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
  return { mono: mono, wall: Date.now() };
}

/** input: {ok:true, body} or {ok:false, code, error?} or {ok:false, code:0, kind:"token_unset"} or null.
 * 401 drops last good at once. Bad payload, schema, 404, 500, the 503 waiting / timezone answers and a missing token
 * do not keep (the data on screen would be wrong or gone). Timeout, unreachable and 502/503/504 keep for KEEP_FAILS polls. */
function stepMidnights(prev, input, now) {
  var p = prev || createMidnightsState();
  var clock = clockOf(now);
  if (input && input.ok === true) input = normalizeMidnights(input.body);
  if (input && input.ok === true) {
    return { data: input.view, error: null, code: 200, fails: 0, seen: true, acceptedMono: clock.mono, acceptedWall: clock.wall, everGood: true };
  }
  var code = input && fin(input.code) ? input.code : 0;
  var err = safeError(input);
  if (code === 401) {
    return { data: null, error: UNAUTH, code: 401, fails: KEEP_FAILS + 1, seen: true, acceptedMono: null, acceptedWall: null, everGood: false };
  }
  if (!keepable(input, err)) {
    return { data: null, error: err, code: code, fails: KEEP_FAILS + 1, seen: true, acceptedMono: null, acceptedWall: p.acceptedWall, everGood: p.everGood };
  }
  var fails = p.fails + 1;
  var drop = fails > KEEP_FAILS || !p.data;
  return {
    data: drop ? null : p.data, error: err, code: code, fails: fails, seen: true,
    acceptedMono: drop ? null : p.acceptedMono, acceptedWall: p.acceptedWall, everGood: p.everGood,
  };
}

function fmtHmsMs(ms) {
  var d = new Date(ms);
  return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
}

function toneColor(tone) { return tone === "green" ? C_GREEN : C_GREY; }

/** One display row from a validated row. All text is built here from validated numbers and date text. */
function buildRow(r, today) {
  var label = dayLabel(r.date);
  var isToday = r.date === today;
  var head = label + (isToday ? SEP + "today" : "");
  var longDay = formatDayLong(r.date);
  if (r.wh === null) {
    var gone = isToday ? "no reading yet" : "no reading";
    return {
      key: r.date, label: head, value: EM, note: gone, muted: true,
      title: r.date + SEP + gone, aria: longDay + ", " + gone,
    };
  }
  var m = T_RE.exec(r.t);
  var tDay = m[1];
  var tHm = m[2];
  var note = null;
  if (tDay !== r.date) note = "read " + tHm + " on " + (formatDayShort(tDay) || tDay);
  else if (r.late) note = "late, read " + tHm;
  var exact = fmtKwh3(r.wh);
  return {
    key: r.date, label: head, value: fmtKwh1(r.wh) + " kWh", note: note, muted: false,
    title: r.date + SEP + exact + " kWh" + SEP + r.wh + " Wh" + SEP + "read " + r.t,
    aria: longDay + ", " + exact + " kWh" + (note ? ", " + note : ""),
  };
}

function blank(stateKey, message, extra) {
  var e = extra || {};
  return {
    title: TITLE, stateKey: stateKey, greyed: false, tone: "grey", pill: null, recent: [], older: [], olderLabel: null,
    message: message, footer: null, stored: null, kept: null, lastGood: e.lastGood || null, caption: CAPTION, tooltip: TOOLTIP,
    aria: TITLE + ": " + (e.aria || message),
  };
}

function keptFooter(s, nowMono) {
  var err = s.error || E_UNREACH;
  var when = fin(s.acceptedWall) ? fmtHmsMs(s.acceptedWall) : "none";
  var ageS = 0;
  if (fin(s.acceptedMono) && fin(nowMono)) ageS = Math.max(0, Math.round((nowMono - s.acceptedMono) / 1000));
  return err + SEP + "last good " + when + SEP + ageS + " s ago";
}

function footerOf(v) {
  var bits = [v.totals.missing + " missing"];
  if (v.totals.late > 0) bits.push(v.totals.late + " late");
  var clock = asOfClock(v.asOf);
  bits.push(clock === null ? "as of " + EM : "as of " + clock);
  return bits.join(SEP);
}

/** state -> card model. nowMono is the browser monotonic clock (performance.now) used for the kept age.
 * Rows are newest first (today on top); the API sends them oldest first. */
function buildMidnightsCard(state, nowMono) {
  var s = state || createMidnightsState();
  var d = s.data;
  if (!s.seen) return blank("loading", LOADING, { aria: "loading" });
  if (!d) {
    var err = s.error || E_UNREACH;
    if (err === UNAUTH || s.code === 401) return blank("unauth", UNAUTH, { aria: UNAUTH });
    if (err === E_WAIT) return blank("waiting", E_WAIT, { aria: E_WAIT });
    var lastGood = s.everGood && fin(s.acceptedWall) ? "last good " + fmtHmsMs(s.acceptedWall) : null;
    return blank("error", err, { lastGood: lastGood, aria: err + (lastGood ? SEP + lastGood : "") });
  }
  var kept = !!s.error;
  var rows = [];
  for (var i = d.rows.length - 1; i >= 0; i--) rows.push(buildRow(d.rows[i], d.today));
  var empty = d.totals.present === 0;
  var pill = d.totals.present + " of " + d.requested + " days";
  var footer = footerOf(d);
  var storedLine = d.stored.count + " stored" + SEP + (formatDayLong(d.stored.first) || d.stored.first) + " to " + (formatDayLong(d.stored.last) || d.stored.last);
  var keptLine = kept ? keptFooter(s, nowMono) : null;
  var recent = empty ? [] : rows.slice(0, RECENT_N);
  var older = empty ? [] : rows.slice(RECENT_N);
  var message = empty ? "No midnight reading in the last " + d.requested + " days. Newest stored: " + (formatDayLong(d.stored.last) || d.stored.last) + "." : null;
  var ariaBits = [pill, empty ? message : "newest " + rows[0].aria, footer, storedLine];
  if (keptLine) ariaBits.push(keptLine);
  return {
    title: TITLE, stateKey: kept ? "kept" : (empty ? "empty" : "ok"), greyed: kept, tone: empty ? "grey" : "green", pill: pill,
    recent: recent, older: older, olderLabel: older.length > 0 ? "Earlier " + older.length + " days" : null,
    message: message, footer: footer, stored: storedLine, kept: keptLine, lastGood: null,
    caption: CAPTION, tooltip: TOOLTIP, aria: TITLE + ": " + ariaBits.join(SEP),
  };
}

/** Own setTimeout chain (never the 12 s tick): fetch at start, then every MIDNIGHTS_POLL_MS; paused while hidden;
 * one fetch on visible; out-of-order replies dropped. */
function createMidnightsController(opts) {
  var doc = opts.doc || null;
  var setT = opts.setTimeoutFn || setTimeout;
  var clearT = opts.clearTimeoutFn || clearTimeout;
  var nowFn = opts.nowFn || clockOf;
  var state = createMidnightsState();
  var timer;
  var seq = 0;
  var stopped = false;
  var hidden = function () { return !!(doc && doc.hidden); };
  var poll = async function () {
    var id = ++seq;
    var input;
    try { input = await opts.fetchFn(); } catch (e) { input = null; }
    if (id !== seq || stopped) return;
    var now = nowFn();
    state = stepMidnights(state, input, now);
    opts.onCard(buildMidnightsCard(state, now.mono), state);
  };
  var schedule = function () {
    clearT(timer);
    if (stopped || hidden()) return;
    timer = setT(async function () {
      if (stopped || hidden()) return;
      await poll();
      schedule();
    }, MIDNIGHTS_POLL_MS);
  };
  var kick = async function () { clearT(timer); await poll(); schedule(); };
  var onVis = function () { clearT(timer); if (!hidden()) void kick(); };
  return {
    start: async function () { if (doc) doc.addEventListener("visibilitychange", onVis); await kick(); },
    stop: function () { stopped = true; clearT(timer); if (doc) doc.removeEventListener("visibilitychange", onVis); },
    getState: function () { return state; },
  };
}

export { MIDNIGHTS_POLL_MS, KEEP_FAILS, DAYS, RECENT_N, C_GREEN, C_NUM, C_MUTED, C_GREY, OPACITY_STALE, TITLE, CAPTION, TOOLTIP,
  LOADING, UNAUTH, E_OLD_API, E_BAD, E_SCHEMA, E_TIMEOUT, E_UNREACH, E_WAIT, E_TZ, LABEL,
  fmtKwh1, fmtKwh3, dayLabel, mapMidnightsHttp, normalizeMidnights, pickMidnights, catchMidnights, safeError,
  createMidnightsState, stepMidnights, buildMidnightsCard, toneColor, createMidnightsController };
