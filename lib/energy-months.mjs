/**
 * v1.65 — read-only Mystique calendar-month energy (magneto-api 0.117.0
 * GET /telemetry/mystique/energy/months). Schema 1 only. Months fixed at 12.
 * The card shows the API's rows. It does not add them up and it shows no euros.
 */
import { TOKEN_UNSET, httpText, isTimeout, isTokenUnset } from "./errtext.mjs";

/** Own setTimeout chain. Same period as the other energy cards, not the 12 s page tick. */
export const ENERGY_MONTHS_POLL_MS = 300_000;
/** Monotonic age after which an accepted snapshot is marked old. Two poll periods. */
export const ENERGY_MONTHS_FRESH_MS = 600_000;
export const LABEL = "energy months";
export const E_SCHEMA = "energy months: unsupported schema";
export const E_BAD = "energy months unavailable (bad payload)";
export const E_TIMEOUT = "energy months timeout";
export const E_UNREACH = "energy months unreachable";
export const TITLE = "Mystique energy by month \u00b7 read-only";
export const CAPTION =
  "Calendar-month kWh from the API's Lisbon-midnight energy_wh snapshots. " +
  "The current month runs to the last midnight, not live. No totals, no euros.";
export const STALE_NOTE = "snapshot older than 600 s (monotonic, this browser)";
export const REFRESHING = "refreshing\u2026";
export const MONTHS_FIXED = 12;
/** Frozen months rule. Anything else is null and the proxy answers 400. */
export const MONTHS_RE = /^(?:[1-9]|1[0-3])$/;

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const STATUSES = new Set(["ok", "partial", "unknown", "pending", "in_progress"]);
const MONTH_RE = /^\d{4}-\d{2}$/;
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
const AS_OF_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/;
const TOTAL_KEYS = ["months_ok", "months_partial", "months_unknown", "months_pending", "months_in_progress"];
const DOT = " \u00b7 ";
const EM = "\u2014";

function fin(v) {
  return typeof v === "number" && Number.isFinite(v);
}

function obj(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function intIn(v, lo, hi) {
  return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi;
}

/**
 * Server and client catch. Same order as power stats: timeout, then bad payload when a
 * response had arrived, then the missing-token text, then unreachable. Never the thrown message.
 */
export function catchEnergyMonths(e, responded) {
  if (isTimeout(e)) return E_TIMEOUT;
  if (responded === true) return E_BAD;
  if (isTokenUnset(e)) return TOKEN_UNSET;
  return E_UNREACH;
}

/**
 * Non-2xx map. 401 is UNAUTH via httpText. 404, 422 and 500 stay plain HTTP n.
 * The one empty-history 503 detail becomes the cockpit waiting string. Any other 503 is generic.
 * The result never sets stale.
 */
export function mapEnergyMonthsHttp(status, detail) {
  if (status === 503 && detail === "no energy snapshots yet") {
    return { ok: false, error: "no energy snapshots yet (FastAPI 503)" };
  }
  return { ok: false, error: httpText(LABEL, status) };
}

/**
 * months query for the proxy. Missing means 12. A repeated value, or any single value
 * outside the frozen pattern, is null: the proxy answers 400 and does not call Magneto.
 */
export function parseMonths(values) {
  if (!Array.isArray(values)) return null;
  if (values.length === 0) return MONTHS_FIXED;
  if (values.length > 1) return null;
  const raw = values[0];
  if (typeof raw !== "string" || !MONTHS_RE.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 13) return null;
  return n;
}

function bad() {
  return { ok: false, error: E_BAD };
}

function monthIndex(ym) {
  if (typeof ym !== "string" || !MONTH_RE.test(ym)) return null;
  const n = Number(ym.slice(5, 7));
  if (!Number.isInteger(n) || n < 1 || n > 12) return null;
  return n;
}

/** "Oct" , or "Jan 26" when the month is January. From the YYYY-MM text. */
export function monthTick(ym) {
  const n = monthIndex(ym);
  if (n == null) return null;
  const name = MONTH_NAMES[n - 1];
  if (n === 1) return `${name} ${ym.slice(2, 4)}`;
  return name;
}

/** "Oct 2026" from YYYY-MM. */
export function monthHeading(ym) {
  const n = monthIndex(ym);
  if (n == null) return null;
  return `${MONTH_NAMES[n - 1]} ${ym.slice(0, 4)}`;
}

/** "15 Oct 2026" from YYYY-MM-DD. */
export function formatDayLong(ymd) {
  const short = formatDayShort(ymd);
  if (!short || typeof ymd !== "string") return null;
  return `${short} ${ymd.slice(0, 4)}`;
}

/** "1 Nov" from YYYY-MM-DD. */
export function formatDayShort(ymd) {
  if (typeof ymd !== "string" || !YMD_RE.test(ymd)) return null;
  const n = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  if (!Number.isInteger(n) || n < 1 || n > 12) return null;
  if (!Number.isInteger(d) || d < 1 || d > 31) return null;
  return `${d} ${MONTH_NAMES[n - 1]}`;
}

/** 1 decimal always, so 253 and 0 stay "253.0" and "0.0". */
export function formatKwh1(n) {
  if (!fin(n)) return null;
  return n.toFixed(1);
}

/**
 * HH:MM taken from the as_of text after the offset pattern check.
 * A malformed string returns null and the footer says "as of —".
 */
export function asOfClock(asOf) {
  if (typeof asOf !== "string" || !AS_OF_RE.test(asOf)) return null;
  return asOf.slice(11, 16);
}

function normSnap(v) {
  if (v === null) return { ok: true, value: null };
  if (!obj(v)) return { ok: false };
  if (typeof v.wh !== "number" || !Number.isInteger(v.wh) || v.wh < 0) return { ok: false };
  if (typeof v.t !== "string" || v.t.length === 0) return { ok: false };
  if (typeof v.date !== "string" || !YMD_RE.test(v.date)) return { ok: false };
  if (typeof v.late !== "boolean") return { ok: false };
  return { ok: true, value: { wh: v.wh, t: v.t, late: v.late, date: v.date } };
}

function normRow(row) {
  if (!obj(row)) return null;
  if (monthIndex(row.month) == null) return null;
  if (typeof row.start_day !== "string" || !YMD_RE.test(row.start_day)) return null;
  if (typeof row.end_day !== "string" || !YMD_RE.test(row.end_day)) return null;
  if (!intIn(row.days_in_month, 28, 31)) return null;
  if (row.days_covered !== null && !intIn(row.days_covered, 0, 31)) return null;
  if (!STATUSES.has(row.status)) return null;
  if (row.reason !== null && typeof row.reason !== "string") return null;
  const start = normSnap(row.snap_start);
  const end = normSnap(row.snap_end);
  if (!start.ok || !end.ok) return null;
  if (row.wh !== null && (typeof row.wh !== "number" || !Number.isInteger(row.wh) || row.wh < 0)) return null;
  const numeric = row.status === "ok" || row.status === "partial" || row.status === "in_progress";
  if (numeric) {
    if (!fin(row.kwh) || row.kwh < 0) return null;
    if (row.reason !== null) return null;
    if (!intIn(row.days_covered, 0, row.days_in_month)) return null;
  } else if (row.kwh !== null) return null;
  if (row.status === "unknown") {
    if (row.reason !== "missing snapshot" && row.reason !== "counter decreased") return null;
    if (row.days_covered !== null) return null;
  }
  if (row.status === "pending") {
    if (row.reason !== null || row.days_covered !== null) return null;
  }
  return {
    month: row.month,
    start_day: row.start_day,
    end_day: row.end_day,
    days_in_month: row.days_in_month,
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
 * API body → view, or a fixed error. schema_version other than 1 yields E_SCHEMA and no numbers.
 * Only a 12-month body asked for as 12 is accepted. Extra fields are ignored.
 */
export function normalizeEnergyMonths(body, requested) {
  if (!obj(body)) return bad();
  if (body.schema_version !== 1) return { ok: false, error: E_SCHEMA };
  if (requested !== MONTHS_FIXED) return bad();
  if (typeof body.source !== "string" || typeof body.tz !== "string" || typeof body.as_of !== "string") return bad();
  if (!fin(body.as_of_t)) return bad();
  if (typeof body.today !== "string" || !YMD_RE.test(body.today)) return bad();
  if (body.months_requested !== MONTHS_FIXED) return bad();
  if (!Array.isArray(body.months) || body.months.length !== MONTHS_FIXED) return bad();
  const snaps = body.snapshots;
  if (!obj(snaps)) return bad();
  if (!intIn(snaps.count, 0, 1_000_000)) return bad();
  if (typeof snaps.first_day !== "string" || !YMD_RE.test(snaps.first_day)) return bad();
  if (typeof snaps.last_day !== "string" || !YMD_RE.test(snaps.last_day)) return bad();
  if (!intIn(snaps.retention_days, 1, 100_000)) return bad();
  const months = [];
  let prev = "";
  for (const row of body.months) {
    const next = normRow(row);
    if (!next) return bad();
    if (prev && next.month <= prev) return bad();
    prev = next.month;
    months.push(next);
  }
  if (months[months.length - 1].month !== body.today.slice(0, 7)) return bad();
  const totalsIn = body.totals;
  if (!obj(totalsIn)) return bad();
  const totals = {};
  let counted = 0;
  for (const key of TOTAL_KEYS) {
    if (!intIn(totalsIn[key], 0, MONTHS_FIXED)) return bad();
    totals[key] = totalsIn[key];
    counted = counted + totalsIn[key];
  }
  if (counted !== months.length) return bad();
  return {
    ok: true,
    schema_version: 1,
    source: body.source,
    tz: body.tz,
    as_of: body.as_of,
    as_of_t: body.as_of_t,
    today: body.today,
    months_requested: MONTHS_FIXED,
    snapshots: {
      count: snaps.count,
      first_day: snaps.first_day,
      last_day: snaps.last_day,
      retention_days: snaps.retention_days,
    },
    months,
    totals,
  };
}

/**
 * Bar scale. No numeric rows, or a max of zero, is flat: equal bars, no magnitude.
 * Null rows stay empty slots. Heights are percentages of the max.
 */
export function scaleHeights(values) {
  let max = 0;
  let saw = false;
  for (const v of values) {
    if (!fin(v)) continue;
    saw = true;
    if (v > max) max = v;
  }
  if (!saw || max === 0) return { flat: true, max: 0, heights: values.map(() => null) };
  return {
    flat: false,
    max,
    heights: values.map((v) => (fin(v) ? (v / max) * 100 : null)),
  };
}

function pendingTitle(today) {
  const short = formatDayShort(today);
  if (!short) return "pending \u00b7 waiting for the next reading";
  return `pending \u00b7 waiting for the ${short} reading`;
}

function historyNote(view) {
  const first = view.snapshots.first_day;
  const start = view.months[0] && view.months[0].start_day;
  if (typeof first !== "string" || typeof start !== "string" || first <= start) return null;
  const long = formatDayLong(first);
  if (!long) return null;
  return `history starts ${long}`;
}

function footerLine(view) {
  const pairs = [
    [view.totals.months_ok, "ok"],
    [view.totals.months_partial, "partial"],
    [view.totals.months_unknown, "unknown"],
    [view.totals.months_pending, "pending"],
    [view.totals.months_in_progress, "in progress"],
  ];
  const bits = [];
  for (const [n, label] of pairs) {
    if (n > 0) bits.push(`${n} ${label}`);
  }
  const clock = asOfClock(view.as_of);
  const asOf = clock == null ? `as of ${EM}` : `as of ${clock}`;
  if (bits.length === 0) return asOf;
  return `${bits.join(DOT)}${DOT}${asOf}`;
}

/** Text rows for an ok view. Null when the view is not ok, so an error has no numbers. */
export function energyMonthsLines(view) {
  if (!view || view.ok !== true) return null;
  const scale = scaleHeights(view.months.map((row) => row.kwh));
  const bars = [];
  for (let i = 0; i < view.months.length; i++) {
    const row = view.months[i];
    const heading = monthHeading(row.month);
    const tick = monthTick(row.month);
    const kwhText = formatKwh1(row.kwh);
    if (!heading || !tick) return null;
    let title;
    let aria;
    let slot;
    if (row.status === "ok") {
      if (kwhText == null) return null;
      title = `${heading}${DOT}${kwhText} kWh${DOT}${row.days_in_month} days`;
      aria = `${heading}, ${kwhText} kWh, ok`;
      slot = "solid";
    } else if (row.status === "partial") {
      if (kwhText == null) return null;
      title = `${heading}${DOT}${kwhText} kWh${DOT}partial (late snapshot)`;
      aria = `${heading}, ${kwhText} kWh, partial`;
      slot = "partial";
    } else if (row.status === "in_progress") {
      if (kwhText == null || row.days_covered == null) return null;
      title = `${heading}${DOT}${kwhText} kWh so far${DOT}${row.days_covered} of ${row.days_in_month} days`;
      aria = `${heading}, ${kwhText} kWh, in progress`;
      slot = "progress";
    } else if (row.status === "unknown") {
      title = `unknown \u00b7 ${row.reason}`;
      aria = `${heading}, ${title}`;
      slot = "unknown";
    } else if (row.status === "pending") {
      title = pendingTitle(view.today);
      aria = `${heading}, ${title}`;
      slot = "pending";
    } else return null;
    const heightPct = row.kwh == null ? null : scale.flat ? 40 : scale.heights[i];
    bars.push({
      month: row.month,
      tick,
      heading,
      title,
      aria,
      kwhText,
      mark: kwhText == null ? EM : kwhText,
      status: row.status,
      slot,
      heightPct,
    });
  }
  return {
    bars,
    flat: scale.flat,
    footer: footerLine(view),
    historyNote: historyNote(view),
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
 * Generation-identity scheduler trimmed from the power-stats card.
 * Months stay 12: there is no window toggle. Fetch runs only inside tryStart.
 */
export function createEnergyMonthsScheduler(opts) {
  const state = {
    disabled: false,
    wanted: false,
    pending: null,
    gen: 0,
    timer: null,
    freshTimer: null,
    acceptedAt: null,
    live: 0,
    maxLive: 0,
    seq: 0,
    controllers: new Map(),
    fetchVia: null,
    fetchFrom: null,
  };

  const hidden = () => opts.hidden() === true;
  const onLine = () => opts.onLine() === true;
  const eligible = () => !state.disabled && !hidden() && onLine();

  function noteLive() {
    if (state.live > state.maxLive) state.maxLive = state.live;
    if (typeof opts.onPending === "function") opts.onPending(state.pending, state.live);
  }

  function invalidateFreshness() {
    if (state.freshTimer != null) {
      opts.clearTimeout(state.freshTimer);
      state.freshTimer = null;
    }
    state.acceptedAt = null;
    if (!state.disabled) opts.setView({ kind: "refreshing" });
  }

  function publishGen() {
    if (typeof opts.onGen === "function") opts.onGen(state.gen);
  }

  function bump() {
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
    invalidateFreshness();
  }

  function armPoll() {
    state.timer = opts.setTimeout(() => {
      state.timer = null;
      requestLoad();
    }, ENERGY_MONTHS_POLL_MS);
  }

  function armFresh(stamp) {
    if (state.freshTimer != null) opts.clearTimeout(state.freshTimer);
    state.freshTimer = opts.setTimeout(() => {
      state.freshTimer = null;
      if (state.disabled) return;
      if (state.acceptedAt !== stamp) return;
      opts.setView({ kind: "data", data: state.lastData, dim: true, staleNote: STALE_NOTE });
    }, ENERGY_MONTHS_FRESH_MS);
  }

  function apply(result) {
    if (result && result.ok === true) {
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
    const error = result && typeof result.error === "string" ? result.error : E_BAD;
    opts.setView({ kind: "error", error });
  }

  function finish(captured, result) {
    const current = captured.gen === state.gen;
    try {
      if (current) apply(result);
    } finally {
      if (state.pending === captured.id) state.pending = null;
      state.live -= 1;
      state.controllers.delete(captured.id);
      noteLive();
      tryStart("settle");
      if (
        current &&
        !state.disabled &&
        eligible() &&
        !state.wanted &&
        state.pending === null &&
        state.timer == null
      ) {
        armPoll();
      }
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
        result = { ok: false, error: catchEnergyMonths(e, responded) };
      } finally {
        finish(captured, result);
      }
    })();
  }

  function tryStart(from) {
    state.fetchFrom = from;
    if (!(state.wanted && eligible() && state.pending === null)) return;
    const id = ++state.seq;
    state.pending = id;
    state.wanted = false;
    const captured = { id, gen: state.gen };
    const controller = new AbortController();
    state.controllers.set(id, controller);
    state.live += 1;
    noteLive();
    const url = "/api/energy-months?months=12";
    let promise;
    state.fetchVia = "tryStart";
    state.fetchFrom = from;
    try {
      promise = opts.fetch(url, { cache: "no-store", signal: controller.signal });
    } catch (e) {
      promise = Promise.reject(e);
    } finally {
      state.fetchVia = null;
    }
    consume(captured, promise);
  }

  function requestLoad() {
    if (state.disabled) return;
    state.wanted = true;
    tryStart("requestLoad");
  }

  function onHidden() {
    if (state.disabled) return;
    bump();
  }

  function onVisible() {
    requestLoad();
  }

  function onOffline() {
    if (state.disabled) return;
    bump();
  }

  function onOnline() {
    requestLoad();
  }

  function mount() {
    publishGen();
    requestLoad();
  }

  function unmount() {
    state.disabled = true;
    state.wanted = false;
    bump();
    if (typeof opts.removeListeners === "function") opts.removeListeners();
  }

  return {
    mount,
    unmount,
    requestLoad,
    onHidden,
    onVisible,
    onOffline,
    onOnline,
    get disabled() { return state.disabled; },
    get wanted() { return state.wanted; },
    get pending() { return state.pending; },
    get gen() { return state.gen; },
    get timer() { return state.timer; },
    get freshTimer() { return state.freshTimer; },
    get live() { return state.live; },
    get maxLive() { return state.maxLive; },
    get fetchVia() { return state.fetchVia; },
    get fetchFrom() { return state.fetchFrom; },
  };
}
