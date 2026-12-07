/** v1.90 energy window, v1.92 Lisbon-clock fallback. Display only.
 * One upstream route, called only by the server fetcher: the path string is not in this file.
 * No process.env. Presets resolve from an explicit clock, never during a render.
 * No timer chain and no visibility listener. Each request arms one AbortSignal.timeout
 * and a manual AbortController (AbortSignal.any is not used). The sequence check at
 * lib/energy-window.mjs:613 runs before any error mapping, so a superseded abort is never shown as a timeout.
 * Mutant map (each kills at least one row of scripts/check-energy-window.mjs):
 * EM1  send end+1 as end            EW10
 * EM2  browser-local or UTC today   EW3
 * EM3  presets end at today         EW3
 * EM4  show kwh when pending / 0    EW6
 * EM5  drop the (partial) marker    EW5
 * EM6  recompute kWh from wh        EW4
 * EM7  skip the echo check          EW8
 * EM8  forward detail or reason     EW7 EW9
 * EM9  null snap shown as on time   EW6
 * EM10 422 list differs from string EW9
 * EM11 skip supersede               EW13
 * EM12 keep the old number on error EW13
 * EM13 accept status in_progress    EW8
 * EM14 add a timer                  EW13
 * EM15 move the mount               EW14
 * EM16 weaken [0-9] to \d           EW2
 * EM17 leave package.json at 0.21.0 EW15
 * EM18 map a superseded abort to timeout EW13
 * EM19 Last 7 days as 6 or 8 days   EW3
 * EM20 This month so far on the 1st EW3
 * EM21 swap bounds and order checks EW2
 * EM22 400-day check off by one     EW2
 * EM23 page imports the fetcher     EW14
 * EM24 proxy forwards extra params  EW11
 * EM25 presets resolved during render EW12
 * EM26 tz string echoed in the note EW7
 * EM27 same-range no-op keeps the old preset pressed EW13
 * EM28 lisbonToday throws (not total)   EW17 EW18
 * EM29 start() is not a Promise         EW17
 * EM30 again returns without clockDown  EW19
 * EM31 clockDown keeps inflight         EW19
 * EM32 clock note is not rendered       EW20
 */
import { UNAUTH, TOKEN_UNSET } from "./errtext.mjs";
import { asOfClock, formatDayLong } from "./energy-months.mjs";

var CLIENT_TIMEOUT_MS = 10000;
var MAX_DAYS = 400;
var DATE_MIN = "2020-01-01";
var DATE_MAX = "2100-12-31";
var LISBON = "Europe/Lisbon";
var DATE_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
var AS_OF_RE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}[+-][0-9]{2}:[0-9]{2}$/;
var C_GREEN = "#6ee7a8";
var C_AMBER = "#fbbf24";
var C_NUM = "#e5e7eb";
var C_MUTED = "#9ca3af";
var C_GREY = "#6b7280";
var SEP = " \u00b7 ";
var EM = "\u2014";
var TITLE = "Energy in a date range \u00b7 read-only";
var CAPTION = "Presets use the Europe/Lisbon calendar and end at yesterday. Until today's midnight reading is stored, Yesterday, Last 7 days, This month so far, and (on the 1st) Last month stay pending. The figure is the API's own kWh. Nothing is estimated.";
var LOADING = "loading\u2026";
var LABEL = "energy window";
var E_OLD_API = "energy window needs magneto-api 0.122.0";
var E_BAD = "energy window unavailable (bad payload)";
var E_SCHEMA = "energy window: unsupported schema";
var E_TIMEOUT = "energy window timeout";
var E_UNREACH = "energy window unreachable";
var E_WAIT = "no energy snapshots yet (FastAPI 503)";
var E_TZ = "energy window unavailable (API timezone, HTTP 503)";
var E_422 = "energy window: range rejected by the API (HTTP 422)";
var E_400 = "energy window unavailable (HTTP 400)";
var E_CLOCK = "energy window: Lisbon calendar unavailable";
var OK_NOTE = "Difference of two stored midnight readings. Nothing is estimated.";
var TZ_NOTE = "API calendar is not Europe/Lisbon: preset dates may be off by a day";
var SKEW_PREFIX = "dates were computed by this browser; the API's today is ";
var HINT_OPEN = "ends today or later: not closed yet (Lisbon)";
var HINT_FUTURE = "starts in the future";
var RETENTION = "readings are kept 400 days";
var BLIND = "Both boundary readings exist and no decrease was seen among the stored readings in this range. No decrease is vacuously true when no interior snapshot is stored. A reset during a gap in the stored days is not detected.";
var R_MISSING = "missing snapshot";
var R_DECREASED = "counter decreased";
var REASON_ENTER = "enter both dates";
var REASON_BAD = "bad date";
var REASON_BOUNDS = "date out of bounds";
var REASON_ORDER = "end before start";
var REASON_LONG = "period too long";
var STATUSES = ["ok", "partial", "pending", "unknown"];
var BODY_KEYS = ["schema_version", "source", "tz", "as_of", "as_of_t", "today", "start", "end", "days", "status", "reason", "snap_start", "snap_end", "late", "wh", "kwh", "snapshots"];
var SNAP_KEYS = ["wh", "t", "late", "date"];
var STORE_KEYS = ["count", "first_day", "last_day", "retention_days"];
var PRESET_ORDER = ["yesterday", "last7", "monthSoFar", "lastMonth"];
var PRESET_LABEL = { yesterday: "Yesterday", last7: "Last 7 days", monthSoFar: "This month so far", lastMonth: "Last month" };
var HTTP_RE = /^energy window unavailable \(HTTP ([1-5][0-9][0-9])\)$/;

function fin(v) { return typeof v === "number" && Number.isFinite(v); }
function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function pad2(n) { return (n < 10 ? "0" : "") + n; }
function pad4(n) { var s = String(n); while (s.length < 4) s = "0" + s; return s; }

/** Real calendar date, or null. setUTCFullYear so years 0001-0099 stay in that year
 * (Date.UTC maps 0-99 onto 1900-1999). Year 0 is not a date (Python date.min is year 1). */
function ymdParts(s) {
  if (typeof s !== "string" || !DATE_RE.test(s)) return null;
  var y = Number(s.slice(0, 4)), m = Number(s.slice(5, 7)), d = Number(s.slice(8, 10));
  if (y < 1) return null;
  var t = new Date(0);
  t.setUTCFullYear(y, m - 1, d);
  t.setUTCHours(0, 0, 0, 0);
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null;
  return { y: y, m: m, d: d, ms: t.getTime() };
}

function formatYmd(ms) {
  var t = new Date(ms);
  return pad4(t.getUTCFullYear()) + "-" + pad2(t.getUTCMonth() + 1) + "-" + pad2(t.getUTCDate());
}

function addDays(ymd, n) {
  var p = ymdParts(ymd);
  if (!p || !fin(n) || !Number.isInteger(n)) return null;
  return formatYmd(p.ms + n * 86400000);
}

function inclusiveDays(start, end) {
  var a = ymdParts(start), b = ymdParts(end);
  if (!a || !b) return null;
  return Math.round((b.ms - a.ms) / 86400000) + 1;
}

/** Europe/Lisbon calendar day for an absolute instant, or null. Not the browser zone, not UTC.
 * Total: nowFn, the constructor, formatToParts and the parts walk all sit in the try.
 * Neither guard is needed to stop a throw (the try turns any throw into null), and neither is redundant: Array.isArray rejects a non-throwing array-like and limits the walk to real arrays, and the element check rejects a primitive element. They stay as defence in depth. */
function lisbonToday(nowMs) {
  try {
    if (typeof nowMs === "function") nowMs = nowMs();
    if (!fin(nowMs)) return null;
    var fmt = new Intl.DateTimeFormat("en-GB", { timeZone: LISBON, year: "numeric", month: "2-digit", day: "2-digit" });
    var parts = fmt.formatToParts(new Date(nowMs));
    if (!Array.isArray(parts)) return null;
    var map = {};
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i];
      if (!part || typeof part !== "object") return null;
      map[part.type] = part.value;
    }
    if (!map.year || !map.month || !map.day) return null;
    var ymd = pad4(Number(map.year)) + "-" + map.month + "-" + map.day;
    return ymdParts(ymd) ? ymd : null;
  } catch (e) {
    return null;
  }
}

function presets(today) {
  if (!ymdParts(today)) return null;
  var yest = addDays(today, -1);
  var first = today.slice(0, 8) + "01";
  var onFirst = today.slice(8) === "01";
  var prevEnd = addDays(first, -1);
  var prevStart = prevEnd.slice(0, 8) + "01";
  return {
    today: today,
    yesterday: { id: "yesterday", label: "Yesterday", start: yest, end: yest, disabled: false, scent: null },
    last7: { id: "last7", label: "Last 7 days", start: addDays(today, -7), end: yest, disabled: false, scent: "7 closed days" },
    monthSoFar: { id: "monthSoFar", label: "This month so far", start: onFirst ? null : first, end: onFirst ? null : yest, disabled: onFirst, scent: null },
    lastMonth: { id: "lastMonth", label: "Last month", start: prevStart, end: prevEnd, disabled: false, scent: null },
  };
}

/** Same four reasons and the same order as the API parse_window.
 * An empty field is "bad date" here (the API's answer). The form maps "" to "enter both dates" first. */
function validateRange(start, end) {
  if (typeof start !== "string" || typeof end !== "string" || !ymdParts(start) || !ymdParts(end)) return { ok: false, reason: REASON_BAD };
  if (start < DATE_MIN || end > DATE_MAX || start > DATE_MAX || end < DATE_MIN) return { ok: false, reason: REASON_BOUNDS };
  if (end < start) return { ok: false, reason: REASON_ORDER };
  var days = inclusiveDays(start, end);
  if (days == null || days > MAX_DAYS) return { ok: false, reason: REASON_LONG };
  return { ok: true, start: start, end: end };
}

function customForm(start, end) {
  if (start == null || end == null || start === "" || end === "") return { ok: false, message: REASON_ENTER };
  var v = validateRange(start, end);
  if (!v.ok) return { ok: false, message: v.reason };
  return { ok: true, message: null, start: v.start, end: v.end };
}

function rangeHint(start, end, today) {
  if (!ymdParts(start) || !ymdParts(end) || !ymdParts(today)) return null;
  if (start > today) return HINT_FUTURE;
  if (end >= today) return HINT_OPEN;
  return null;
}

function bad() { return { ok: false, code: 200, error: E_BAD }; }

function mapEnergyWindowHttp(status, detail) {
  if (status === 401) return { ok: false, code: 401 };
  if (status === 404) return { ok: false, code: 404, error: E_OLD_API };
  if (status === 422) return { ok: false, code: 422, error: E_422 };
  if (status === 400) return { ok: false, code: 400, error: E_400 };
  if (status === 503 && detail === "no energy snapshots yet") return { ok: false, code: 503, error: E_WAIT };
  if (status === 503 && detail === "timezone unavailable") return { ok: false, code: 503, error: E_TZ };
  return { ok: false, code: status, error: LABEL + " unavailable (HTTP " + status + ")" };
}

/** Exact match only. "constructor" and "__proto__" never become text. */
function canonReason(status, reason) {
  if (status !== "unknown") return null;
  return reason === R_MISSING ? R_MISSING : reason === R_DECREASED ? R_DECREASED : null;
}

function normSnap(v, expectDate) {
  if (v == null) return { ok: true, value: null };
  if (!obj(v)) return { ok: false };
  for (var i = 0; i < SNAP_KEYS.length; i++) if (!(SNAP_KEYS[i] in v)) return { ok: false };
  if (typeof v.wh !== "number" || !Number.isSafeInteger(v.wh) || v.wh < 0) return { ok: false };
  if (typeof v.t !== "string" || !AS_OF_RE.test(v.t)) return { ok: false };
  if (typeof v.late !== "boolean") return { ok: false };
  if (v.date !== expectDate || !ymdParts(v.date)) return { ok: false };
  return { ok: true, value: { wh: v.wh, t: v.t, late: v.late, date: v.date } };
}

function normalizeEnergyWindow(body, req) {
  if (!obj(body)) return bad();
  for (var i = 0; i < BODY_KEYS.length; i++) if (!(BODY_KEYS[i] in body)) return bad();
  if (body.schema_version !== 1) return { ok: false, code: 200, error: E_SCHEMA };
  if (!obj(req) || body.start !== req.start || body.end !== req.end) return bad();
  if (!ymdParts(body.start) || !ymdParts(body.end)) return bad();
  var days = inclusiveDays(body.start, body.end);
  if (body.days !== days) return bad();
  if (STATUSES.indexOf(body.status) < 0) return bad();
  if (!ymdParts(body.today) || typeof body.as_of !== "string" || asOfClock(body.as_of) === null) return bad();
  if (typeof body.source !== "string" || typeof body.tz !== "string") return bad();
  if (!fin(body.as_of_t)) return bad();
  if (typeof body.late !== "boolean") return bad();
  var end1 = addDays(body.end, 1);
  if (!end1) return bad();
  var ss = normSnap(body.snap_start, body.start);
  var se = normSnap(body.snap_end, end1);
  if (!ss.ok || !se.ok) return bad();
  var sn = body.snapshots;
  if (!obj(sn)) return bad();
  for (var k = 0; k < STORE_KEYS.length; k++) if (!(STORE_KEYS[k] in sn)) return bad();
  if (typeof sn.count !== "number" || !Number.isSafeInteger(sn.count) || sn.count < 1) return bad();
  if (!ymdParts(sn.first_day) || !ymdParts(sn.last_day)) return bad();
  if (sn.first_day > sn.last_day || sn.last_day > body.today) return bad();
  if (typeof sn.retention_days !== "number" || !Number.isSafeInteger(sn.retention_days) || sn.retention_days < 1) return bad();
  if (ss.value && (ss.value.date < sn.first_day || ss.value.date > sn.last_day)) return bad();
  if (se.value && (se.value.date < sn.first_day || se.value.date > sn.last_day)) return bad();
  var status = body.status;
  if ((status === "ok" || status === "partial") && end1 > body.today) return bad();
  if (status === "ok" || status === "partial") {
    if (body.reason !== null) return bad();
    if (typeof body.wh !== "number" || !Number.isSafeInteger(body.wh) || body.wh < 0) return bad();
    if (!fin(body.kwh) || body.kwh < 0) return bad();
    if (Math.abs(body.kwh * 10 - Math.round(body.kwh * 10)) > 1e-6) return bad();
    if (Math.round(body.kwh * 10) !== Math.round(body.wh / 100)) return bad();
    if (!ss.value || !se.value) return bad();
    if (body.wh !== se.value.wh - ss.value.wh) return bad();
    if (status === "ok" && (body.late !== false || ss.value.late || se.value.late)) return bad();
    if (status === "partial" && (body.late !== true || (!ss.value.late && !se.value.late))) return bad();
  } else {
    if (body.wh !== null || body.kwh !== null) return bad();
    if (status === "unknown") {
      if (body.reason !== null && typeof body.reason !== "string") return bad();
    } else if (body.reason !== null) return bad();
  }
  return {
    ok: true,
    view: {
      tzLisbon: body.tz === LISBON,
      asOf: body.as_of,
      today: body.today,
      start: body.start,
      end: body.end,
      days: days,
      status: status,
      reason: canonReason(status, body.reason),
      snapStart: ss.value,
      snapEnd: se.value,
      late: body.late,
      wh: status === "ok" || status === "partial" ? body.wh : null,
      kwh: status === "ok" || status === "partial" ? body.kwh : null,
      snapshots: { count: sn.count, first: sn.first_day, last: sn.last_day },
    },
  };
}

function pickSnap(s) {
  if (s == null) return null;
  return { wh: s.wh, t: s.t, late: s.late, date: s.date };
}

function pickEnergyWindow(body) {
  var sn = body.snapshots;
  return {
    schema_version: body.schema_version,
    source: "",
    tz: body.tz === LISBON ? LISBON : "",
    as_of: body.as_of,
    as_of_t: body.as_of_t,
    today: body.today,
    start: body.start,
    end: body.end,
    days: body.days,
    status: body.status,
    reason: canonReason(body.status, body.reason),
    snap_start: pickSnap(body.snap_start),
    snap_end: pickSnap(body.snap_end),
    late: body.late,
    wh: body.wh,
    kwh: body.kwh,
    snapshots: { count: sn.count, first_day: sn.first_day, last_day: sn.last_day, retention_days: sn.retention_days },
  };
}

function catchEnergyWindow(e, responded) {
  if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) return E_TIMEOUT;
  if (responded === true) return E_BAD;
  if (e instanceof Error && e.message === TOKEN_UNSET) return TOKEN_UNSET;
  return E_UNREACH;
}

function safeError(input) {
  var code = input && fin(input.code) ? input.code : 0;
  if (code === 401) return UNAUTH;
  if (input && input.kind === "token_unset") return TOKEN_UNSET;
  var e = input && typeof input.error === "string" ? input.error : "";
  if (e === E_OLD_API || e === E_BAD || e === E_SCHEMA || e === E_TIMEOUT || e === E_UNREACH || e === E_WAIT || e === E_TZ || e === E_422 || e === E_400 || e === TOKEN_UNSET) return e;
  if (HTTP_RE.test(e)) return e;
  return E_UNREACH;
}

function createEnergyWindowState() {
  return {
    phase: "idle",
    presets: null,
    selected: "lastMonth",
    today: null,
    customStart: "",
    customEnd: "",
    range: null,
    data: null,
    error: null,
    code: null,
    inflight: null,
  };
}

function stepEnergyWindow(prev, event) {
  var p = prev || createEnergyWindowState();
  if (!event || !event.type) return p;
  if (event.type === "custom") {
    return {
      phase: p.phase, presets: p.presets, selected: p.selected, today: p.today,
      customStart: typeof event.start === "string" ? event.start : "",
      customEnd: typeof event.end === "string" ? event.end : "",
      range: p.range, data: p.data, error: p.error, code: p.code, inflight: p.inflight,
    };
  }
  if (event.type === "loading") {
    return {
      phase: "loading", presets: event.presets, selected: event.selected, today: event.today,
      customStart: p.customStart, customEnd: p.customEnd,
      range: { start: event.start, end: event.end },
      data: null, error: null, code: null, inflight: { start: event.start, end: event.end },
    };
  }
  if (event.type === "result") {
    if (p.inflight && (p.inflight.start !== event.start || p.inflight.end !== event.end)) return p;
    var input = event.input;
    if (input && input.ok === true) {
      var n = normalizeEnergyWindow(input.body, { start: event.start, end: event.end });
      if (!n.ok) {
        return {
          phase: "error", presets: p.presets, selected: p.selected, today: p.today,
          customStart: p.customStart, customEnd: p.customEnd, range: p.range,
          data: null, error: n.error, code: n.code, inflight: null,
        };
      }
      return {
        phase: n.view.status, presets: p.presets, selected: p.selected, today: p.today,
        customStart: p.customStart, customEnd: p.customEnd,
        range: { start: n.view.start, end: n.view.end },
        data: n.view, error: null, code: 200, inflight: null,
      };
    }
    var err = safeError(input);
    var code = input && fin(input.code) ? input.code : 0;
    var phase = code === 401 ? "unauth" : err === E_WAIT ? "waiting" : "error";
    return {
      phase: phase, presets: p.presets, selected: p.selected, today: p.today,
      customStart: p.customStart, customEnd: p.customEnd, range: p.range,
      data: null, error: phase === "unauth" ? UNAUTH : err, code: code, inflight: null,
    };
  }
  return p;
}

function presetText(p) {
  if (p.disabled) return "This month so far \u00b7 from the 2nd";
  var text = p.label + SEP + (formatDayLong(p.start) || p.start) + " \u2013 " + (formatDayLong(p.end) || p.end);
  if (p.scent) text += SEP + p.scent;
  return text;
}

function headingOf(start, end) {
  var n = inclusiveDays(start, end);
  var noun = n === 1 ? "calendar day" : "calendar days";
  return (formatDayLong(start) || start) + " \u2013 " + (formatDayLong(end) || end) + SEP + n + " " + noun;
}

function valueOf(view) {
  if (!view) return null;
  if (view.status === "ok") return view.kwh.toFixed(1) + " kWh";
  if (view.status === "partial") return view.kwh.toFixed(1) + " kWh (partial)";
  return EM;
}

function lateSide(view) {
  var a = !!(view.snapStart && view.snapStart.late);
  var b = !!(view.snapEnd && view.snapEnd.late);
  if (a && b) return "both";
  if (a) return "start";
  return "end";
}

function pendingNote(view) {
  var end1 = addDays(view.end, 1);
  var shown = formatDayLong(end1) || end1;
  if (view.start > view.today) return "Starts in the future: waits for the midnight reading of " + shown + ".";
  if (end1 > view.today) return "Not closed yet: waits for the midnight reading of " + shown + ".";
  if (end1 === view.today && view.snapEnd == null) return "Waiting for today's midnight reading to be stored.";
  return "Pending.";
}

function unknownNote(view) {
  if (view.reason === R_DECREASED) return "No number: the meter counter went down inside this range (reset or rollover).";
  if (view.reason !== R_MISSING) return "No number.";
  var bits = ["No number: a midnight reading at a range boundary is not stored."];
  if (view.snapStart == null) bits.push("start reading " + view.start + " missing");
  if (view.snapEnd == null) bits.push("end reading " + addDays(view.end, 1) + " missing");
  bits.push("newest stored reading: " + view.snapshots.last);
  if (view.snapStart == null) bits.push("oldest stored reading: " + view.snapshots.first);
  return bits.join(" ");
}

function noteOf(view) {
  if (view.status === "ok") return OK_NOTE;
  if (view.status === "partial") return "A boundary reading was taken late (" + lateSide(view) + "). The figure can be slightly off.";
  if (view.status === "pending") return pendingNote(view);
  return unknownNote(view);
}

function snapAudit(label, snap) {
  if (snap == null) return label + ": not stored";
  var clock = asOfClock(snap.t) || EM;
  return label + ": " + snap.date + " " + snap.wh + " Wh " + clock + " late " + (snap.late ? "yes" : "no");
}

function auditOf(view) {
  var lines = [snapAudit("start reading", view.snapStart), snapAudit("end reading", view.snapEnd)];
  if (view.status === "ok" || view.status === "partial") lines.push("difference " + view.wh + " Wh");
  lines.push("readings stored: " + view.snapshots.first + " \u2026 " + view.snapshots.last + " (" + view.snapshots.count + ")");
  lines.push(BLIND);
  return lines;
}

function toneOf(phase) {
  if (phase === "ok") return "green";
  if (phase === "partial") return "amber";
  return "grey";
}

function toneColor(tone) {
  return tone === "green" ? C_GREEN : tone === "amber" ? C_AMBER : C_GREY;
}

function buildEnergyWindowCard(state) {
  var s = state || createEnergyWindowState();
  var form = customForm(s.customStart, s.customEnd);
  var hint = form.ok ? rangeHint(form.start, form.end, s.today) : null;
  var buttons = [];
  if (!s.presets && s.phase !== "idle") {
    for (var j = 0; j < PRESET_ORDER.length; j++) buttons.push({ id: PRESET_ORDER[j], text: PRESET_LABEL[PRESET_ORDER[j]], pressed: false, disabled: true });
  } else if (s.presets) {
    for (var i = 0; i < PRESET_ORDER.length; i++) {
      var p = s.presets[PRESET_ORDER[i]];
      buttons.push({ id: p.id, text: presetText(p), pressed: s.selected === p.id, disabled: !!p.disabled });
    }
  }
  var d = s.data;
  var heading = null;
  var value = null;
  var note = null;
  var footer = null;
  var audit = null;
  var tzNote = null;
  var skewNote = null;
  var pill = null;
  if (d) {
    heading = headingOf(d.start, d.end);
    value = valueOf(d);
    note = noteOf(d);
    pill = d.status;
    var clock = asOfClock(d.asOf);
    footer = "as of " + (clock || EM) + " (API time)";
    audit = auditOf(d);
    if (!d.tzLisbon) tzNote = TZ_NOTE;
    if (s.today && d.today !== s.today) skewNote = SKEW_PREFIX + d.today;
  } else if (s.phase === "loading" && s.range) {
    heading = headingOf(s.range.start, s.range.end);
  }
  var message = null;
  if (s.phase === "idle" || s.phase === "loading") message = LOADING;
  else if (!d && s.error) message = s.error;
  else if (s.phase === "invalid") message = form.message;
  var again = s.phase === "ok" || s.phase === "partial" || s.phase === "pending" || s.phase === "unknown" || s.phase === "error" || s.phase === "waiting" || s.phase === "unauth";
  var ariaBits = [TITLE];
  if (pill) ariaBits.push(pill);
  if (heading) ariaBits.push(heading);
  if (value) ariaBits.push(value);
  if (note) ariaBits.push(note);
  if (message) ariaBits.push(message);
  if (footer) ariaBits.push(footer);
  return {
    title: TITLE,
    stateKey: s.phase,
    tone: toneOf(s.phase),
    pill: pill,
    busy: s.phase === "loading",
    message: message,
    heading: heading,
    value: value,
    note: note,
    tzNote: tzNote,
    skewNote: skewNote,
    hint: hint,
    footer: footer,
    again: again,
    audit: audit,
    presets: buttons,
    customStart: s.customStart,
    customEnd: s.customEnd,
    clockNote: s.today == null && s.phase !== "idle" && message !== E_CLOCK ? E_CLOCK : null,
    customMessage: form.message,
    applyDisabled: !form.ok,
    retention: RETENTION,
    caption: CAPTION,
    aria: ariaBits.join(SEP),
  };
}

function fixedError(threw, timedOut) {
  if (timedOut || (threw && threw.name === "TimeoutError")) return { ok: false, code: 0, error: E_TIMEOUT };
  if (threw && threw.name === "AbortError") return { ok: false, code: 0, error: E_UNREACH };
  return { ok: false, code: 0, error: catchEnergyWindow(threw, false) };
}

/** One request at a time. A newer request aborts the previous one. The sequence
 * check at lib/energy-window.mjs:613 returns before fixedError, so a superseded abort is never mapped. */
function createEnergyWindowController(opts) {
  var nowFn = opts.nowFn || function () { return Date.now(); };
  var state = createEnergyWindowState();
  var seq = 0;
  var current = null;
  var stopped = false;

  function emit() { opts.onCard(buildEnergyWindowCard(state), state); }
  function clockDown() {
    seq += 1;
    if (current) current.abort();
    state = {
      phase: "error", presets: null, selected: state.selected, today: null,
      customStart: state.customStart, customEnd: state.customEnd, range: null,
      data: null, error: E_CLOCK, code: 0, inflight: null,
    };
    emit();
  }

  async function issue(start, end, selected, why) {
    if (why !== "again" && state.inflight && state.inflight.start === start && state.inflight.end === end) {
      if (selected !== state.selected) {
        state = {
          phase: state.phase, presets: state.presets, selected: selected, today: state.today,
          customStart: state.customStart, customEnd: state.customEnd, range: state.range,
          data: state.data, error: state.error, code: state.code, inflight: state.inflight,
        };
        emit();
      }
      return;
    }
    var id = ++seq;
    if (current) current.abort();
    var ac = new AbortController();
    current = ac;
    var timedOut = false;
    var timeoutSignal = AbortSignal.timeout(CLIENT_TIMEOUT_MS);
    var onTimeout = function () { timedOut = true; ac.abort(); };
    if (timeoutSignal.aborted) onTimeout();
    else timeoutSignal.addEventListener("abort", onTimeout);
    var today = lisbonToday(nowFn);
    state = stepEnergyWindow(state, { type: "loading", presets: presets(today), today: today, selected: selected, start: start, end: end });
    emit();
    var input = null;
    var threw = null;
    try {
      input = await opts.fetchFn(start, end, ac.signal);
    } catch (e) {
      threw = e;
    }
    timeoutSignal.removeEventListener("abort", onTimeout);
    if (id !== seq || stopped) return;
    if (threw) input = fixedError(threw, timedOut);
    state = stepEnergyWindow(state, { type: "result", input: input, start: start, end: end });
    emit();
  }

  return {
    start: function () {
      var set0 = presets(lisbonToday(nowFn));
      if (!set0) { clockDown(); return Promise.resolve(); }
      var p = set0.lastMonth;
      return issue(p.start, p.end, "lastMonth", "mount");
    },
    stop: function () {
      stopped = true;
      seq += 1;
      if (current) current.abort();
    },
    select: function (id) {
      var set = presets(lisbonToday(nowFn));
      if (!set) { clockDown(); return; }
      var p = set[id];
      if (!p || p.disabled) return;
      return issue(p.start, p.end, id, "preset");
    },
    setCustom: function (start, end) {
      state = stepEnergyWindow(state, { type: "custom", start: start, end: end });
      emit();
    },
    apply: function () {
      var form = customForm(state.customStart, state.customEnd);
      if (!form.ok) {
        if (!state.data) {
          state = {
            phase: "invalid", presets: state.presets, selected: state.selected, today: state.today,
            customStart: state.customStart, customEnd: state.customEnd, range: state.range,
            data: null, error: null, code: null, inflight: state.inflight,
          };
          emit();
        }
        return;
      }
      return issue(form.start, form.end, "custom", "apply");
    },
    again: function () {
      if (state.selected && state.selected !== "custom") {
        var setA = presets(lisbonToday(nowFn));
        if (!setA) { clockDown(); return; }
        var p = setA[state.selected];
        if (!p || p.disabled) return;
        return issue(p.start, p.end, state.selected, "again");
      }
      var form = customForm(state.customStart, state.customEnd);
      if (!form.ok) return;
      return issue(form.start, form.end, "custom", "again");
    },
    getState: function () { return state; },
  };
}

export {
  CLIENT_TIMEOUT_MS, MAX_DAYS, DATE_MIN, DATE_MAX, LISBON, DATE_RE, C_GREEN, C_AMBER, C_NUM, C_MUTED, C_GREY,
  TITLE, CAPTION, LOADING, LABEL, UNAUTH, E_OLD_API, E_BAD, E_SCHEMA, E_TIMEOUT, E_UNREACH, E_WAIT, E_TZ, E_422, E_400, E_CLOCK, PRESET_LABEL,
  OK_NOTE, TZ_NOTE, HINT_OPEN, HINT_FUTURE, RETENTION, BLIND, R_MISSING, R_DECREASED,
  REASON_ENTER, REASON_BAD, REASON_BOUNDS, REASON_ORDER, REASON_LONG,
  lisbonToday, addDays, inclusiveDays, presets, validateRange, customForm, rangeHint,
  mapEnergyWindowHttp, normalizeEnergyWindow, pickEnergyWindow, catchEnergyWindow, safeError,
  createEnergyWindowState, stepEnergyWindow, buildEnergyWindowCard, toneColor, createEnergyWindowController,
};
