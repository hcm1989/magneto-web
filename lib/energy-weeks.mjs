/**
 * v1.96 — read-only Mystique ISO-week energy (magneto-api 0.123.0
 * GET /telemetry/mystique/energy/weeks?weeks=N). Schema 1 only. Pure, no I/O except the scheduler's injected fetch.
 * The card shows the API's rows. It never computes a week, never adds weeks up and shows no euros.
 * Weeks are the API's ISO-8601 weeks in MAGNETO_TZ (Monday 00:00 to Monday 00:00); the web only cross-checks the
 * label against start_day with calendar-date arithmetic (no instants, no time zone database).
 */
import { TOKEN_UNSET, httpText, isTimeout, isTokenUnset } from "./errtext.mjs";
import { formatDayShort, formatKwh1, scaleHeights, asOfClock } from "./energy-months.mjs";

/** Own setTimeout chain. Same period as the other energy cards, not the 12 s page tick. */
export const ENERGY_WEEKS_POLL_MS = 300_000;
/** Monotonic age after which an accepted snapshot is marked old. Two poll periods. */
export const ENERGY_WEEKS_FRESH_MS = 600_000;
export const LABEL = "energy weeks";
export const E_SCHEMA = "energy weeks: unsupported schema";
export const E_BAD = "energy weeks unavailable (bad payload)";
export const E_TIMEOUT = "energy weeks timeout";
export const E_UNREACH = "energy weeks unreachable";
export const E_OLD_API = "energy weeks need magneto-api 0.123.0 (HTTP 404)";
export const E_TZ = "energy weeks: API timezone unavailable (HTTP 503)";
export const WAITING = "no energy snapshots yet (FastAPI 503)";
export const TITLE = "Mystique energy by week \u00b7 read-only";
export const CAPTION =
  "ISO weeks, Monday 00:00 to Monday 00:00 (Lisbon), from the API's midnight energy_wh snapshots. " +
  "The current week runs to the last midnight, not live. No totals, no euros.";
export const STALE_NOTE = "snapshot older than 600 s (monotonic, this browser)";
export const REFRESHING = "refreshing\u2026";
export const VACUOUS_NOTE = "no complete week yet \u00b7 nothing to chart";
export const WEEKS_DEFAULT = 8;
export const WEEKS_MAX = 57;
export const WEEK_CHOICES = [8, 13, 26, 57];
/** Values above bars only up to this many visible bars; the table carries them beyond it. */
export const VALUES_MAX_BARS = 13;
/** Canonical decimal 1..57 only. The API's lax int parsing (README "8_0 is read as 80") is never relied on. */
export const WEEKS_RE = /^(?:[1-9]|[1-4][0-9]|5[0-7])$/;

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const STATUSES = new Set(["ok", "partial", "unknown", "pending", "in_progress"]);
const REASONS = new Set(["missing snapshot", "counter decreased"]);
const WEEK_RE = /^(\d{4})-W(\d{2})$/;
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
const OFFSET_RE = /([+-])(\d{2}):(\d{2})$/;
const TOTAL_KEYS = ["weeks_ok", "weeks_partial", "weeks_unknown", "weeks_pending", "weeks_in_progress"];
const DAY_MS = 86_400_000;
const DOT = " \u00b7 ";
const EM = "\u2014";
const EN = "\u2013";

function fin(v) {
  return typeof v === "number" && Number.isFinite(v);
}
function obj(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}
function intIn(v, lo, hi) {
  return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
}

/** YYYY-MM-DD to a UTC day number, or null. Calendar arithmetic only: no instant, no zone. */
export function dayNumber(ymd) {
  if (typeof ymd !== "string" || !YMD_RE.test(ymd)) return null;
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  const ms = Date.UTC(y, m - 1, d);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== m - 1 || back.getUTCDate() !== d) return null;
  return Math.round(ms / DAY_MS);
}

function ymdOf(n) {
  const t = new Date(n * DAY_MS);
  const mm = String(t.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(t.getUTCDate()).padStart(2, "0");
  return String(t.getUTCFullYear()).padStart(4, "0") + "-" + mm + "-" + dd;
}

/** Monday 0 .. Sunday 6. */
function weekday(n) {
  return (new Date(n * DAY_MS).getUTCDay() + 6) % 7;
}

/** ISO-8601 week label "YYYY-Www" of a calendar day (the ISO week-numbering year, never the calendar year). */
export function isoWeekLabel(ymd) {
  const n = dayNumber(ymd);
  if (n == null) return null;
  const thursday = n - weekday(n) + 3;
  const isoYear = new Date(thursday * DAY_MS).getUTCFullYear();
  const jan4 = Math.round(Date.UTC(isoYear, 0, 4) / DAY_MS);
  const week1Monday = jan4 - weekday(jan4);
  const week = 1 + Math.floor((n - weekday(n) - week1Monday) / 7);
  return String(isoYear).padStart(4, "0") + "-W" + String(week).padStart(2, "0");
}

/** "7" + EN + "13 Dec", "30 Nov " + EN + " 6 Dec", "28 Dec 2026 " + EN + " 3 Jan 2027". */
export function weekSpan(startYmd, endYmd) {
  const a = dayNumber(startYmd);
  const b = dayNumber(endYmd);
  if (a == null || b == null) return null;
  const sy = startYmd.slice(0, 4);
  const ey = endYmd.slice(0, 4);
  const sm = Number(startYmd.slice(5, 7));
  const em = Number(endYmd.slice(5, 7));
  const sd = Number(startYmd.slice(8, 10));
  const ed = Number(endYmd.slice(8, 10));
  if (sy !== ey) return sd + " " + MONTH_NAMES[sm - 1] + " " + sy + " " + EN + " " + ed + " " + MONTH_NAMES[em - 1] + " " + ey;
  if (sm !== em) return sd + " " + MONTH_NAMES[sm - 1] + " " + EN + " " + ed + " " + MONTH_NAMES[em - 1];
  return sd + EN + ed + " " + MONTH_NAMES[sm - 1];
}

/** Bar tick: "W50"; "W01 27" when the ISO year changes from the previous visible bar. */
export function weekTick(label, prevLabel) {
  const m = WEEK_RE.exec(typeof label === "string" ? label : "");
  if (!m) return null;
  const p = WEEK_RE.exec(typeof prevLabel === "string" ? prevLabel : "");
  if (p && p[1] !== m[1]) return "W" + m[2] + " " + m[1].slice(2);
  return "W" + m[2];
}

function offsetMinutes(t) {
  const m = OFFSET_RE.exec(typeof t === "string" ? t : "");
  if (!m) return null;
  const v = Number(m[2]) * 60 + Number(m[3]);
  return m[1] === "-" ? -v : v;
}

/**
 * Clock change inside the row's reading span, from the two snapshot offsets the API sent (no zone database).
 * Returns { hours } for a full week (167 or 169), { hours: null } for an open week, or null when there is none.
 */
export function clockChange(row) {
  if (!row || !row.snap_start || !row.snap_end) return null;
  const a = offsetMinutes(row.snap_start.t);
  const b = offsetMinutes(row.snap_end.t);
  if (a == null || b == null || a === b) return null;
  if (row.status === "ok" || row.status === "partial") return { hours: 168 - (b - a) / 60 };
  return { hours: null };
}

/**
 * Server and client catch. Same order as the months card: timeout, then bad payload when a
 * response had arrived, then the missing-token text, then unreachable. Never the thrown message.
 */
export function catchEnergyWeeks(e, responded) {
  if (isTimeout(e)) return E_TIMEOUT;
  if (responded === true) return E_BAD;
  if (isTokenUnset(e)) return TOKEN_UNSET;
  return E_UNREACH;
}

/**
 * Non-2xx map. 401 is UNAUTH via httpText. 404 is the pre-0.123.0 API (route absent): graceful degradation, grey.
 * The two fixed 503 details of the route map to fixed texts; any other code stays plain "HTTP n".
 */
export function mapEnergyWeeksHttp(status, detail) {
  if (status === 503 && detail === "no energy snapshots yet") return { ok: false, error: WAITING };
  if (status === 503 && detail === "timezone unavailable") return { ok: false, error: E_TZ };
  if (status === 404) return { ok: false, error: E_OLD_API };
  return { ok: false, error: httpText(LABEL, status) };
}

/**
 * weeks query for the proxy. Missing means 8. A repeated value, or any single value outside
 * the canonical 1..57 pattern, is null: the proxy answers 400 and does not call Magneto.
 */
export function parseWeeks(values) {
  if (!Array.isArray(values)) return null;
  if (values.length === 0) return WEEKS_DEFAULT;
  if (values.length > 1) return null;
  const raw = values[0];
  if (typeof raw !== "string" || !WEEKS_RE.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > WEEKS_MAX) return null;
  return n;
}

function bad() {
  return { ok: false, error: E_BAD };
}

function normSnap(v) {
  if (v === null) return { ok: true, value: null };
  if (!obj(v)) return { ok: false };
  if (typeof v.wh !== "number" || !Number.isInteger(v.wh) || v.wh < 0) return { ok: false };
  if (typeof v.t !== "string" || v.t.length === 0) return { ok: false };
  if (dayNumber(v.date) == null) return { ok: false };
  if (typeof v.late !== "boolean") return { ok: false };
  return { ok: true, value: { wh: v.wh, t: v.t, late: v.late, date: v.date } };
}

function normRow(row) {
  if (!obj(row)) return null;
  const s = dayNumber(row.start_day);
  const e = dayNumber(row.end_day);
  if (s == null || e == null) return null;
  if (weekday(s) !== 0 || e - s !== 6) return null;
  if (typeof row.week !== "string" || row.week !== isoWeekLabel(row.start_day)) return null;
  if (row.days_in_week !== 7) return null;
  if (!STATUSES.has(row.status)) return null;
  if (row.reason !== null && typeof row.reason !== "string") return null;
  if (row.days_covered !== null && !intIn(row.days_covered, 0, 7)) return null;
  const start = normSnap(row.snap_start);
  const end = normSnap(row.snap_end);
  if (!start.ok || !end.ok) return null;
  if (row.wh !== null && (typeof row.wh !== "number" || !Number.isInteger(row.wh) || row.wh < 0)) return null;
  const numeric = row.status === "ok" || row.status === "partial" || row.status === "in_progress";
  if (numeric) {
    if (!fin(row.kwh) || row.kwh < 0 || row.wh === null) return null;
    if (Math.abs(row.kwh - row.wh / 1000) > 0.05 + 1e-9) return null;
    if (row.reason !== null || !start.value || !end.value) return null;
    if (start.value.date !== row.start_day) return null;
    if (row.status === "in_progress") {
      if (!intIn(row.days_covered, 0, 6)) return null;
      if (dayNumber(end.value.date) !== s + row.days_covered) return null;
      if (row.days_covered === 0 && (row.wh !== 0 || row.kwh !== 0)) return null;
    } else {
      if (row.days_covered !== 7 || dayNumber(end.value.date) !== s + 7) return null;
      const late = start.value.late || end.value.late;
      if ((row.status === "partial") !== late) return null;
    }
  } else {
    if (row.kwh !== null || row.wh !== null || row.days_covered !== null) return null;
    if (row.status === "unknown" && !REASONS.has(row.reason)) return null;
    if (row.status === "pending" && row.reason !== null) return null;
  }
  return {
    week: row.week,
    start_day: row.start_day,
    end_day: row.end_day,
    days_in_week: 7,
    days_covered: row.days_covered,
    status: row.status,
    reason: row.reason,
    snap_start: start.value,
    snap_end: end.value,
    wh: row.wh,
    kwh: numeric ? row.kwh : null,
  };
}

/**
 * API body to view, or a fixed error. schema_version other than 1 yields E_SCHEMA and no numbers.
 * Echo check: weeks_requested and the row count must equal what was asked. Rows must be contiguous ISO weeks,
 * oldest first, the last one holding today; past weeks can not be in_progress and the current week can not be
 * closed. Totals must equal the row counts. Extra fields are ignored.
 */
export function normalizeEnergyWeeks(body, requested) {
  if (!obj(body)) return bad();
  if (body.schema_version !== 1) return { ok: false, error: E_SCHEMA };
  if (!intIn(requested, 1, WEEKS_MAX)) return bad();
  if (typeof body.source !== "string" || typeof body.tz !== "string" || typeof body.as_of !== "string") return bad();
  if (!fin(body.as_of_t)) return bad();
  const today = dayNumber(body.today);
  if (today == null) return bad();
  if (body.weeks_requested !== requested) return bad();
  if (!Array.isArray(body.weeks) || body.weeks.length !== requested) return bad();
  const snaps = body.snapshots;
  if (!obj(snaps)) return bad();
  if (!intIn(snaps.count, 1, 1_000_000)) return bad();
  const first = dayNumber(snaps.first_day);
  const last = dayNumber(snaps.last_day);
  if (first == null || last == null || first > last || last > today) return bad();
  if (!intIn(snaps.retention_days, 1, 100_000)) return bad();
  const weeks = [];
  let prev = null;
  for (let i = 0; i < body.weeks.length; i++) {
    const next = normRow(body.weeks[i]);
    if (!next) return bad();
    const s = dayNumber(next.start_day);
    if (prev != null && s !== prev + 7) return bad();
    prev = s;
    const current = i === body.weeks.length - 1;
    if (current && (next.status === "ok" || next.status === "partial")) return bad();
    if (!current && next.status === "in_progress") return bad();
    weeks.push(next);
  }
  const lastRow = weeks[weeks.length - 1];
  const ls = dayNumber(lastRow.start_day);
  if (!(ls <= today && today <= ls + 6)) return bad();
  const totalsIn = body.totals;
  if (!obj(totalsIn)) return bad();
  const totals = {};
  for (const key of TOTAL_KEYS) {
    if (!intIn(totalsIn[key], 0, WEEKS_MAX)) return bad();
    const status = key.slice("weeks_".length);
    if (weeks.filter((w) => w.status === status).length !== totalsIn[key]) return bad();
    totals[key] = totalsIn[key];
  }
  return {
    ok: true,
    schema_version: 1,
    source: body.source,
    tz: body.tz,
    as_of: body.as_of,
    as_of_t: body.as_of_t,
    today: body.today,
    weeks_requested: requested,
    snapshots: {
      count: snaps.count,
      first_day: snaps.first_day,
      last_day: snaps.last_day,
      retention_days: snaps.retention_days,
    },
    weeks,
    totals,
  };
}

/**
 * Leading run of "before history" weeks: unknown, missing snapshot, Monday before snapshots.first_day.
 * The last row (the current week) is never part of the run: it always keeps its own bar.
 */
export function leadingGap(view) {
  let n = 0;
  for (const row of view.weeks.slice(0, -1)) {
    if (row.status === "unknown" && row.reason === "missing snapshot" && row.start_day < view.snapshots.first_day) n += 1;
    else break;
  }
  return n;
}

function longDay(ymd) {
  const short = formatDayShort(ymd);
  return short ? short + " " + ymd.slice(0, 4) : null;
}

function footerLine(view) {
  const pairs = [
    [view.totals.weeks_ok, "ok"],
    [view.totals.weeks_partial, "partial"],
    [view.totals.weeks_unknown, "unknown"],
    [view.totals.weeks_pending, "pending"],
    [view.totals.weeks_in_progress, "in progress"],
  ];
  const bits = [];
  for (const [n, label] of pairs) if (n > 0) bits.push(n + " " + label);
  const clock = asOfClock(view.as_of);
  const asOf = clock == null ? "as of " + EM : "as of " + clock;
  return bits.length === 0 ? asOf : bits.join(DOT) + DOT + asOf;
}

function rowText(row, today) {
  const span = weekSpan(row.start_day, row.end_day);
  const zeroDay = row.status === "in_progress" && row.days_covered === 0;
  const kwhText = zeroDay ? null : formatKwh1(row.kwh);
  const cc = clockChange(row);
  const ccText = cc == null ? "" : cc.hours == null ? DOT + "clock change this week" : DOT + "clock change (" + cc.hours + " h)";
  let detail;
  if (row.status === "ok") detail = kwhText + " kWh" + DOT + "7 days" + ccText;
  else if (row.status === "partial") detail = kwhText + " kWh" + DOT + "partial (late Monday reading)" + ccText;
  else if (row.status === "in_progress") {
    const to = formatDayShort(row.snap_end && row.snap_end.date);
    const head = zeroDay ? "no full day yet" : kwhText + " kWh so far";
    detail = head + DOT + row.days_covered + " of 7 days (to " + to + " 00:00)" + ccText;
  } else if (row.status === "unknown") detail = "unknown" + DOT + row.reason;
  else {
    const short = formatDayShort(today);
    detail = short ? "pending" + DOT + "waiting for the " + short + " reading" : "pending" + DOT + "waiting for the next reading";
  }
  return { span, kwhText, detail };
}

/**
 * Text and bar model for an ok view. Null when the view is not ok, so an error has no numbers.
 * A leading run of 2 or more before-history weeks is collapsed into one line (progressive disclosure).
 * The table model keeps one entry per week and marks the folded ones collapsed. The card renders
 * that run as a single folded row and lists only the weeks that are not collapsed.
 */
export function energyWeeksLines(view) {
  if (!view || view.ok !== true || !Array.isArray(view.weeks) || view.weeks.length === 0) return null;
  const gap = leadingGap(view);
  const skip = gap >= 2 ? gap : 0;
  const shownRows = view.weeks.slice(skip);
  const scale = scaleHeights(shownRows.map((row) => row.kwh));
  const n = shownRows.length;
  const step = n <= VALUES_MAX_BARS ? 1 : Math.ceil(n / VALUES_MAX_BARS);
  const bars = [];
  const table = [];
  for (let i = 0; i < view.weeks.length; i++) {
    const row = view.weeks[i];
    const t = rowText(row, view.today);
    if (!t.span) return null;
    const numbered = row.status === "ok" || row.status === "partial" || (row.status === "in_progress" && row.days_covered !== 0);
    if (numbered && t.kwhText == null) return null;
    table.push({ week: row.week, span: t.span, detail: t.detail, status: row.status, collapsed: i < skip });
  }
  for (let i = 0; i < n; i++) {
    const row = shownRows[i];
    const t = rowText(row, view.today);
    const prev = i > 0 ? shownRows[i - 1].week : null;
    const tick = weekTick(row.week, prev);
    if (!tick) return null;
    const slot = row.status === "ok" ? "solid" : row.status === "in_progress" ? "progress" : row.status;
    bars.push({
      week: row.week,
      tick,
      tickShown: (n - 1 - i) % step === 0,
      title: row.week + DOT + t.span + DOT + t.detail,
      aria: row.week + ", " + t.span + ", " + t.detail,
      kwhText: t.kwhText,
      mark: t.kwhText == null ? EM : t.kwhText,
      valueShown: n <= VALUES_MAX_BARS,
      status: row.status,
      slot,
      heightPct: row.kwh == null ? null : scale.flat ? 0 : scale.heights[i],
    });
  }
  let collapsed = null;
  if (skip > 0) {
    const a = view.weeks[0].week;
    const b = view.weeks[skip - 1].week;
    collapsed = { count: skip, text: skip + " earlier weeks before history (" + a + " " + EN + " " + b + ")" + DOT + "no Monday reading" };
  }
  const numeric = view.weeks.some((w) => w.kwh != null);
  const first = view.snapshots.first_day;
  const historyNote = first > view.weeks[0].start_day && longDay(first) ? "history starts " + longDay(first) : null;
  const staleNote = view.snapshots.last_day < view.today
    ? "newest reading " + formatDayShort(view.snapshots.last_day) + " (today " + formatDayShort(view.today) + ")" + DOT + "no reading since"
    : null;
  const tzNote = view.tz === "Europe/Lisbon" ? null : "weeks in " + view.tz + " (MAGNETO_TZ)";
  return {
    heading: view.weeks.length === 1
      ? "1 week" + DOT + view.weeks[0].week
      : view.weeks_requested + " weeks" + DOT + view.weeks[0].week + " " + EN + " " + view.weeks[view.weeks.length - 1].week,
    bars,
    table,
    collapsed,
    flat: scale.flat,
    vacuous: !numeric,
    vacuousNote: numeric ? null : VACUOUS_NOTE,
    footer: footerLine(view),
    historyNote,
    staleNote,
    tzNote,
    caption: CAPTION,
  };
}

function asProxyResult(data) {
  if (!data || typeof data !== "object") return { ok: false, error: E_BAD };
  if (data.ok === true) return data;
  if (typeof data.error === "string") return { ok: false, error: data.error };
  return { ok: false, error: E_BAD };
}

/**
 * Generation-identity scheduler, from the months card, plus setWeeks (supersede: a new count aborts the
 * in-flight request and its late answer is dropped by generation). Fetch runs only inside tryStart.
 */
export function createEnergyWeeksScheduler(opts) {
  const state = {
    disabled: false,
    wanted: false,
    pending: null,
    gen: 0,
    timer: null,
    freshTimer: null,
    acceptedAt: null,
    lastData: null,
    live: 0,
    maxLive: 0,
    seq: 0,
    weeks: WEEKS_DEFAULT,
    controllers: new Map(),
    lastUrl: null,
  };
  const hidden = () => opts.hidden() === true;
  const onLine = () => opts.onLine() === true;
  const eligible = () => !state.disabled && !hidden() && onLine();

  function noteLive() {
    if (state.live > state.maxLive) state.maxLive = state.live;
  }
  function publishGen() {
    if (typeof opts.onGen === "function") opts.onGen(state.gen);
  }
  function invalidateFreshness(keep) {
    if (state.freshTimer != null) {
      opts.clearTimeout(state.freshTimer);
      state.freshTimer = null;
    }
    state.acceptedAt = null;
    if (state.disabled) return;
    if (keep && state.lastData) opts.setView({ kind: "switching", data: state.lastData, weeks: state.weeks });
    else opts.setView({ kind: "refreshing" });
  }
  function bump(keep) {
    state.gen += 1;
    publishGen();
    if (state.timer != null) {
      opts.clearTimeout(state.timer);
      state.timer = null;
    }
    if (state.pending != null) {
      const c = state.controllers.get(state.pending);
      if (c) c.abort();
    }
    invalidateFreshness(keep === true);
  }
  function armPoll() {
    state.timer = opts.setTimeout(() => {
      state.timer = null;
      requestLoad();
    }, ENERGY_WEEKS_POLL_MS);
  }
  function armFresh(stamp) {
    if (state.freshTimer != null) opts.clearTimeout(state.freshTimer);
    state.freshTimer = opts.setTimeout(() => {
      state.freshTimer = null;
      if (state.disabled || state.acceptedAt !== stamp) return;
      opts.setView({ kind: "data", data: state.lastData, dim: true, staleNote: STALE_NOTE });
    }, ENERGY_WEEKS_FRESH_MS);
  }
  function apply(result, asked) {
    if (result && result.ok === true && result.weeks_requested === asked) {
      const stamp = opts.now();
      state.acceptedAt = stamp;
      state.lastData = result;
      armFresh(stamp);
      opts.setView({ kind: "data", data: result, dim: false, staleNote: null });
      return;
    }
    state.acceptedAt = null;
    state.lastData = null;
    if (state.freshTimer != null) {
      opts.clearTimeout(state.freshTimer);
      state.freshTimer = null;
    }
    const error = result && result.ok !== true && typeof result.error === "string" ? result.error : E_BAD;
    opts.setView({ kind: "error", error });
  }
  function finish(captured, result) {
    const current = captured.gen === state.gen;
    try {
      if (current) apply(result, captured.weeks);
    } finally {
      if (state.pending === captured.id) state.pending = null;
      state.live -= 1;
      state.controllers.delete(captured.id);
      noteLive();
      tryStart();
      if (current && !state.disabled && eligible() && !state.wanted && state.pending === null && state.timer == null) armPoll();
    }
  }
  function consume(captured, promise) {
    void (async () => {
      let responded = false;
      let result = { ok: false, error: E_BAD };
      try {
        const res = await promise;
        responded = true;
        const data = await res.json();
        result = asProxyResult(data);
      } catch (e) {
        result = { ok: false, error: catchEnergyWeeks(e, responded) };
      } finally {
        finish(captured, result);
      }
    })();
  }
  function tryStart() {
    if (!(state.wanted && eligible() && state.pending === null)) return;
    const id = ++state.seq;
    state.pending = id;
    state.wanted = false;
    const captured = { id, gen: state.gen, weeks: state.weeks };
    const controller = new AbortController();
    state.controllers.set(id, controller);
    state.live += 1;
    noteLive();
    const url = "/api/energy-weeks?weeks=" + state.weeks;
    state.lastUrl = url;
    let promise;
    try {
      promise = opts.fetch(url, { cache: "no-store", signal: controller.signal });
    } catch (e) {
      promise = Promise.reject(e);
    }
    consume(captured, promise);
  }
  function requestLoad() {
    if (state.disabled) return;
    state.wanted = true;
    tryStart();
  }
  function setWeeks(n) {
    if (state.disabled || WEEK_CHOICES.indexOf(n) < 0 || n === state.weeks) return false;
    state.weeks = n;
    bump(true);
    requestLoad();
    return true;
  }
  return {
    mount() {
      publishGen();
      requestLoad();
    },
    unmount() {
      state.disabled = true;
      state.wanted = false;
      bump(false);
      if (typeof opts.removeListeners === "function") opts.removeListeners();
    },
    requestLoad,
    setWeeks,
    onHidden() {
      if (!state.disabled) bump(false);
    },
    onVisible: requestLoad,
    onOffline() {
      if (!state.disabled) bump(false);
    },
    onOnline: requestLoad,
    get disabled() { return state.disabled; },
    get pending() { return state.pending; },
    get gen() { return state.gen; },
    get timer() { return state.timer; },
    get weeks() { return state.weeks; },
    get live() { return state.live; },
    get maxLive() { return state.maxLive; },
    get lastUrl() { return state.lastUrl; },
  };
}
