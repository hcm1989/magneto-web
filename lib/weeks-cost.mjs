/**
 * v1.99 — read-only weekly EUR cost (magneto-api 0.124.0
 * GET /telemetry/mystique/energy/weeks/cost?weeks=N). Schema 1 only.
 * Display only: the card shows the API's own EUR, kWh and day counts. It never
 * multiplies kWh or days by a tariff, never re-rounds, and never sums row EUR
 * to invent a displayed total. Validation may cross-check that priced rows add
 * up; a mismatch is a bad payload, never a number on screen.
 * Own 300 s chain, paused while the tab is hidden. Chip choice is not persisted.
 */
import { UNAUTH, TOKEN_UNSET, isTimeout, isTokenUnset } from "./errtext.mjs";

export const WEEKS_COST_POLL_MS = 300_000;
export const KEEP_FAILS = 2;
export const STALE_MS = 900_000;
export const WEEKS_DEFAULT = 8;
export const WEEKS_MAX = 57;
export const WEEK_CHOICES = [8, 13, 26, 57];
export const RECENT_N = 3;
export const WEEKS_RE = /^(?:[1-9]|[1-4][0-9]|5[0-7])$/;
export const LABEL = "weeks cost";
export const TITLE = "Energy cost by week \u00b7 read-only";
export const CAPTION =
  "Each ISO week's kWh priced by the API (energy + daily power), no VAT. A week the API cannot price shows a dash, never 0.";
export const TOOLTIP =
  "Euros per ISO week from the API's priced weekly energy (read-only). Pending and unknown weeks are not priced. Information only, not a bill.";
export const LOADING = "loading\u2026";
export const E_OLD_API = "weeks cost needs magneto-api 0.124.0";
export const E_BAD = "weeks cost unavailable (bad payload)";
export const E_SCHEMA = "weeks cost: unsupported schema";
export const E_TIMEOUT = "weeks cost timeout";
export const E_UNREACH = "weeks cost unreachable";
export const E_WAIT = "no energy snapshots yet (FastAPI 503)";
export const E_TZ = "weeks cost unavailable (API timezone, HTTP 503)";
export const STALE_PILL = "stale";
export const VACUOUS_NOTE = "no priced week yet \u00b7 waiting for Monday snapshots";
export const PENDING_NOTE = "pending \u00b7 waiting for Monday reading";
export const C_GREEN = "#6ee7a8";
export const C_AMBER = "#fbbf24";
export const C_NUM = "#e5e7eb";
export const C_MUTED = "#9ca3af";
export const C_GREY = "#6b7280";
export const OPACITY_STALE = 0.6;
export const OPACITY_SWITCH = 0.45;

const HTTP_RE = /^weeks cost unavailable \(HTTP ([1-5]\d\d)\)$/;
const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;
const WEEK_RE = /^(\d{4})-W(\d{2})$/;
const STATUSES = ["ok", "partial", "in_progress", "pending", "unknown"];
const R_MISSING = "missing snapshot";
const R_DECREASED = "counter decreased";
const BODY_KEYS = ["schema_version", "as_of", "today", "weeks_requested", "prices", "snapshots", "weeks", "totals"];
const ROW_KEYS = ["week", "start_day", "end_day", "days_in_week", "days_covered", "status", "reason", "wh", "kwh", "energy_eur", "power_eur", "total_eur"];
const TOTAL_KEYS = ["weeks_ok", "weeks_partial", "weeks_in_progress", "weeks_pending", "weeks_unknown", "weeks_priced", "weeks_unpriced",
  "kwh", "energy_eur", "power_eur", "total_eur"];
const EUR_KEYS = ["energy_eur", "power_eur", "total_eur"];
const DAY_MS = 86_400_000;
const SEP = " \u00b7 ";
const EM = "\u2014";
const EN = "\u2013";
const NBSP = "\u00a0";
const LISBON = " (Lisbon)";
const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function fin(v) { return typeof v === "number" && Number.isFinite(v); }
function intIn(v, lo, hi) { return typeof v === "number" && Number.isInteger(v) && v >= lo && v <= hi; }
function obj(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
function pad(n) { return (n < 10 ? "0" : "") + n; }

function ymdOk(s) {
  if (typeof s !== "string" || !YMD_RE.test(s)) return false;
  const y = Number(s.slice(0, 4)), m = Number(s.slice(5, 7)), d = Number(s.slice(8, 10));
  const t = new Date(Date.UTC(y, m - 1, d));
  return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
}

export function dayNumber(ymd) {
  if (!ymdOk(ymd)) return null;
  return Math.round(Date.UTC(Number(ymd.slice(0, 4)), Number(ymd.slice(5, 7)) - 1, Number(ymd.slice(8, 10))) / DAY_MS);
}

function weekday(n) {
  return (new Date(n * DAY_MS).getUTCDay() + 6) % 7;
}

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

function cents(v) {
  if (!fin(v) || v < 0) return null;
  const c = Math.round(v * 100);
  return Math.abs(v * 100 - c) < 1e-6 ? c : null;
}

export function fmtEurCents(c) {
  const neg = c < 0;
  let a = Math.abs(c);
  let ip = String(Math.floor(a / 100));
  const fp = pad(a % 100);
  if (ip.length >= 5) {
    let out = "";
    while (ip.length > 3) { out = NBSP + ip.slice(-3) + out; ip = ip.slice(0, -3); }
    ip = ip + out;
  }
  return (neg ? "-" : "") + ip + "," + fp + NBSP + "\u20ac";
}
export function fmtEur(v) { const c = cents(v); return c === null ? EM : fmtEurCents(c); }
export function fmtRate(v) {
  if (!fin(v) || v <= 0) return EM;
  const t = Math.round(v * 10000);
  return Math.floor(t / 10000) + "," + String(10000 + (t % 10000)).slice(1);
}
export function fmtKwh1(v) { return fin(v) ? v.toFixed(1) : EM; }

function bad() { return { ok: false, code: 200, error: E_BAD }; }

export function mapWeeksCostHttp(status, detail) {
  if (status === 401) return { ok: false, code: 401 };
  if (status === 404) return { ok: false, code: 404, error: E_OLD_API };
  if (status === 503 && detail === "no energy snapshots yet") return { ok: false, code: 503, error: E_WAIT };
  if (status === 503 && detail === "timezone unavailable") return { ok: false, code: 503, error: E_TZ };
  return { ok: false, code: status, error: "weeks cost unavailable (HTTP " + status + ")" };
}

/** Exact === compare. reason is required to be null whenever status !== "unknown". */
export function canonReason(status, reason) {
  if (status !== "unknown") return null;
  return reason === R_MISSING ? R_MISSING : reason === R_DECREASED ? R_DECREASED : null;
}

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

function kwhTenth(v) {
  return fin(v) && v >= 0 && Math.abs(v * 10 - Math.round(v * 10)) <= 1e-6;
}

function normRow(r) {
  if (!obj(r)) return null;
  for (let j = 0; j < ROW_KEYS.length; j++) if (!(ROW_KEYS[j] in r)) return null;
  const s = dayNumber(r.start_day);
  const e = dayNumber(r.end_day);
  if (s == null || e == null) return null;
  if (weekday(s) !== 0 || e - s !== 6) return null;
  if (typeof r.week !== "string" || r.week !== isoWeekLabel(r.start_day) || !WEEK_RE.test(r.week)) return null;
  if (r.days_in_week !== 7) return null;
  if (STATUSES.indexOf(r.status) < 0) return null;
  const allNull = r.energy_eur === null && r.power_eur === null && r.total_eur === null;
  if (r.status === "pending" || r.status === "unknown") {
    if (r.wh !== null || r.kwh !== null || r.days_covered !== null || !allNull) return null;
    if (r.status !== "unknown" && r.reason !== null) return null;
    if (r.reason !== null && typeof r.reason !== "string") return null;
    const reason = canonReason(r.status, r.reason);
    return {
      week: r.week, startDay: r.start_day, endDay: r.end_day, status: r.status, reason,
      daysCovered: null, daysInWeek: 7, kwh: null, energyC: null, powerC: null, totalC: null,
    };
  }
  if (r.reason !== null) return null;
  if (!intIn(r.wh, 0, 9007199254740991) || !kwhTenth(r.kwh)) return null;
  if (Math.round(r.kwh * 10) !== Math.round(r.wh / 100)) return null;
  if (!intIn(r.days_covered, 0, 7)) return null;
  if ((r.status === "ok" || r.status === "partial") && r.days_covered !== 7) return null;
  if (r.status === "in_progress" && r.days_covered > 6) return null;
  if (r.days_covered === 0) {
    if (!allNull) return null;
    return {
      week: r.week, startDay: r.start_day, endDay: r.end_day, status: r.status, reason: null,
      daysCovered: 0, daysInWeek: 7, kwh: r.kwh, energyC: null, powerC: null, totalC: null,
    };
  }
  const ec = cents(r.energy_eur), pc = cents(r.power_eur), tc = cents(r.total_eur);
  if (ec === null || pc === null || tc === null || ec + pc !== tc) return null;
  return {
    week: r.week, startDay: r.start_day, endDay: r.end_day, status: r.status, reason: null,
    daysCovered: r.days_covered, daysInWeek: 7, kwh: r.kwh, energyC: ec, powerC: pc, totalC: tc,
  };
}

function asOfMs(asOf) {
  if (typeof asOf !== "string" || asOf.length < 19) return null;
  const ms = Date.parse(asOf);
  return Number.isFinite(ms) ? ms : null;
}

export function lisbonHm(ms) {
  if (!fin(ms)) return null;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", hour12: false,
    }).format(new Date(ms));
  } catch {
    return null;
  }
}

export function lisbonHms(ms) {
  if (!fin(ms)) return null;
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Lisbon", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
    }).format(new Date(ms));
  } catch {
    return null;
  }
}

export function normalizeWeeksCost(body, requested) {
  if (!obj(body)) return bad();
  for (let i = 0; i < BODY_KEYS.length; i++) if (!(BODY_KEYS[i] in body)) return bad();
  if (body.schema_version !== 1) return { ok: false, code: 200, error: E_SCHEMA };
  if (!intIn(requested, 1, WEEKS_MAX)) return bad();
  if (!ymdOk(body.today) || asOfMs(body.as_of) === null) return bad();
  if (body.weeks_requested !== requested) return bad();
  const pr = body.prices;
  if (!obj(pr) || !fin(pr.energy_eur_per_kwh) || pr.energy_eur_per_kwh <= 0 || !fin(pr.power_eur_per_day) || pr.power_eur_per_day <= 0) return bad();
  if (pr.vat_included !== false) return bad();
  const sn = body.snapshots;
  if (!obj(sn) || !intIn(sn.count, 1, 9007199254740991) || !ymdOk(sn.first_day) || !ymdOk(sn.last_day)) return bad();
  if (sn.first_day > sn.last_day || sn.last_day > body.today) return bad();
  if (!Array.isArray(body.weeks) || body.weeks.length !== requested) return bad();
  const todayN = dayNumber(body.today);
  const rows = [];
  const counts = { ok: 0, partial: 0, in_progress: 0, pending: 0, unknown: 0 };
  let priced = 0, sumT = 0, sumE = 0, sumP = 0, sumK = 0;
  let prev = null;
  for (let k = 0; k < requested; k++) {
    const row = normRow(body.weeks[k]);
    if (!row) return bad();
    const s = dayNumber(row.startDay);
    if (prev != null && s !== prev + 7) return bad();
    prev = s;
    const current = k === requested - 1;
    if (current && (row.status === "ok" || row.status === "partial")) return bad();
    if (!current && row.status === "in_progress") return bad();
    counts[row.status] += 1;
    if (row.totalC !== null) {
      priced += 1;
      sumT += row.totalC;
      sumE += row.energyC;
      sumP += row.powerC;
      sumK += Math.round(row.kwh * 10);
    }
    rows.push(row);
  }
  const last = rows[rows.length - 1];
  const ls = dayNumber(last.startDay);
  if (!(ls <= todayN && todayN <= ls + 6)) return bad();
  const t = body.totals;
  if (!obj(t)) return bad();
  for (let q = 0; q < TOTAL_KEYS.length; q++) if (!(TOTAL_KEYS[q] in t)) return bad();
  if (t.weeks_ok !== counts.ok || t.weeks_partial !== counts.partial || t.weeks_in_progress !== counts.in_progress) return bad();
  if (t.weeks_pending !== counts.pending || t.weeks_unknown !== counts.unknown) return bad();
  if (t.weeks_priced !== priced || t.weeks_unpriced !== requested - priced) return bad();
  let totals;
  if (priced === 0) {
    if (t.kwh !== null || t.energy_eur !== null || t.power_eur !== null || t.total_eur !== null) return bad();
    totals = { priced: 0, unpriced: requested, kwh: null, energyC: null, powerC: null, totalC: null };
  } else {
    if (!kwhTenth(t.kwh) || Math.round(t.kwh * 10) !== sumK) return bad();
    if (cents(t.total_eur) !== sumT || cents(t.energy_eur) !== sumE || cents(t.power_eur) !== sumP) return bad();
    totals = { priced, unpriced: requested - priced, kwh: t.kwh, energyC: sumE, powerC: sumP, totalC: sumT };
  }
  return {
    ok: true,
    view: {
      today: body.today, asOf: body.as_of, asOfMs: asOfMs(body.as_of), requested,
      prices: { kwh: pr.energy_eur_per_kwh, day: pr.power_eur_per_day },
      snapshots: { count: sn.count, first: sn.first_day, last: sn.last_day },
      rows, counts, totals,
    },
  };
}

export function pickWeeksCost(body) {
  const pr = body.prices, sn = body.snapshots, t = body.totals;
  return {
    schema_version: body.schema_version,
    as_of: body.as_of,
    today: body.today,
    weeks_requested: body.weeks_requested,
    prices: { energy_eur_per_kwh: pr.energy_eur_per_kwh, power_eur_per_day: pr.power_eur_per_day, vat_included: pr.vat_included },
    snapshots: { count: sn.count, first_day: sn.first_day, last_day: sn.last_day },
    weeks: body.weeks.map(function (r) {
      const o = {};
      for (let j = 0; j < ROW_KEYS.length; j++) o[ROW_KEYS[j]] = r[ROW_KEYS[j]];
      o.reason = canonReason(r.status, r.reason);
      return o;
    }),
    totals: (function () { const o = {}; for (let q = 0; q < TOTAL_KEYS.length; q++) o[TOTAL_KEYS[q]] = t[TOTAL_KEYS[q]]; return o; })(),
  };
}

export function catchWeeksCost(e, responded) {
  if (isTimeout(e)) return E_TIMEOUT;
  if (responded === true) return E_BAD;
  if (isTokenUnset(e)) return TOKEN_UNSET;
  return E_UNREACH;
}

export function safeError(input) {
  const code = input && fin(input.code) ? input.code : 0;
  if (code === 401) return UNAUTH;
  if (input && input.kind === "token_unset") return TOKEN_UNSET;
  const e = input && typeof input.error === "string" ? input.error : "";
  if (e === E_OLD_API || e === E_BAD || e === E_SCHEMA || e === E_TIMEOUT || e === E_UNREACH || e === E_WAIT || e === E_TZ || e === TOKEN_UNSET) return e;
  if (HTTP_RE.test(e)) return e;
  return E_UNREACH;
}

function keepable(input, err) {
  if (!input) return true;
  if (input.kind === "token_unset") return false;
  const code = fin(input.code) ? input.code : 0;
  if (code === 401) return false;
  if (err === E_TIMEOUT || err === E_UNREACH) return true;
  const m = HTTP_RE.exec(err);
  if (!m) return false;
  const n = Number(m[1]);
  return n === 502 || n === 503 || n === 504;
}

export function createWeeksCostState() {
  return { data: null, error: null, code: null, fails: 0, seen: false, acceptedMono: null, acceptedWall: null, everGood: false, requested: WEEKS_DEFAULT };
}

function clockOf(now) {
  if (now && fin(now.mono) && fin(now.wall)) return { mono: now.mono, wall: now.wall };
  const mono = typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : Date.now();
  return { mono, wall: Date.now() };
}

export function stepWeeksCost(prev, input, now, requested) {
  const p = prev || createWeeksCostState();
  const clock = clockOf(now);
  const asked = intIn(requested, 1, WEEKS_MAX) ? requested : p.requested;
  if (input && input.ok === true) input = normalizeWeeksCost(input.body, asked);
  if (input && input.ok === true) {
    return { data: input.view, error: null, code: 200, fails: 0, seen: true, acceptedMono: clock.mono, acceptedWall: clock.wall, everGood: true, requested: asked };
  }
  const code = input && fin(input.code) ? input.code : 0;
  const err = safeError(input);
  if (code === 401) {
    return { data: null, error: UNAUTH, code: 401, fails: KEEP_FAILS + 1, seen: true, acceptedMono: null, acceptedWall: null, everGood: false, requested: asked };
  }
  if (!keepable(input, err)) {
    return { data: null, error: err, code, fails: KEEP_FAILS + 1, seen: true, acceptedMono: null, acceptedWall: p.acceptedWall, everGood: p.everGood, requested: asked };
  }
  const fails = p.fails + 1;
  const drop = fails > KEEP_FAILS || !p.data;
  return {
    data: drop ? null : p.data, error: err, code, fails, seen: true,
    acceptedMono: drop ? null : p.acceptedMono, acceptedWall: p.acceptedWall, everGood: p.everGood, requested: asked,
  };
}

export function toneColor(tone) { return tone === "green" ? C_GREEN : tone === "amber" ? C_AMBER : C_GREY; }

export function leadingGap(view) {
  let n = 0;
  const rows = view.rows;
  for (let i = 0; i < rows.length - 1; i++) {
    const row = rows[i];
    if (row.status === "unknown" && row.reason === R_MISSING && row.startDay < view.snapshots.first) n += 1;
    else break;
  }
  return n;
}

function buildRow(r) {
  const span = weekSpan(r.startDay, r.endDay) || r.week;
  const head = r.week + SEP + span;
  if (r.totalC === null) {
    let note;
    if (r.status === "pending") note = PENDING_NOTE;
    else if (r.status === "unknown") note = r.reason ? "unknown" + SEP + r.reason : "unknown" + SEP + "not priced";
    else note = "in progress" + SEP + "no full day yet";
    return {
      key: r.week, label: head, value: EM, note, muted: true, status: r.status,
      title: r.week + SEP + note, aria: head + ", not priced, " + note,
      kwh: EM, days: r.daysCovered === 0 ? "0" : EM, energy: EM, power: EM, total: EM,
    };
  }
  const bits = [fmtKwh1(r.kwh) + " kWh", r.daysCovered + " d"];
  if (r.status === "partial") bits.push("late snapshot");
  if (r.status === "in_progress") bits.push("so far");
  const note = bits.join(SEP);
  const total = fmtEurCents(r.totalC);
  const split = fmtEurCents(r.energyC) + " energy + " + fmtEurCents(r.powerC) + " power";
  return {
    key: r.week, label: head, value: total, note, muted: false, status: r.status,
    title: r.week + SEP + split + SEP + note, aria: head + ", " + total + ", " + split + ", " + note,
    kwh: fmtKwh1(r.kwh), days: String(r.daysCovered), energy: fmtEurCents(r.energyC), power: fmtEurCents(r.powerC), total,
  };
}

function blank(stateKey, message, extra) {
  const e = extra || {};
  return {
    title: TITLE, stateKey, greyed: false, tone: "grey", pill: null, recent: [], older: [], olderLabel: null,
    collapsed: null, message, total: null, footer: null, prices: null, kept: null, lastGood: e.lastGood || null,
    staleNote: null, caption: CAPTION, tooltip: TOOLTIP, switching: null, requested: e.requested || WEEKS_DEFAULT,
    aria: TITLE + ": " + (e.aria || message),
  };
}

function ageSec(s, nowMono) {
  if (fin(s.acceptedMono) && fin(nowMono)) return Math.max(0, Math.round((nowMono - s.acceptedMono) / 1000));
  return 0;
}

function lastGoodLine(wall) {
  const hms = lisbonHms(wall);
  return hms ? "last good " + hms + LISBON : null;
}

export function buildWeeksCostCard(state, nowMono, extra) {
  const s = state || createWeeksCostState();
  const x = extra || {};
  const d = s.data;
  if (!s.seen && !x.switching) return blank("loading", LOADING, { aria: "loading", requested: s.requested });
  if (!d) {
    const err = s.error || E_UNREACH;
    if (err === UNAUTH || s.code === 401) return blank("unauth", UNAUTH, { aria: UNAUTH, requested: s.requested });
    if (err === E_WAIT) return blank("waiting", E_WAIT, { aria: E_WAIT, requested: s.requested });
    const lastGood = s.everGood && fin(s.acceptedWall) ? lastGoodLine(s.acceptedWall) : null;
    return blank("error", err, { lastGood, aria: err + (lastGood ? SEP + lastGood : ""), requested: s.requested });
  }
  const kept = !!s.error;
  const age = ageSec(s, nowMono);
  const old = !kept && fin(nowMono) && fin(s.acceptedMono) && nowMono - s.acceptedMono > STALE_MS;
  const gap = leadingGap(d);
  const skip = gap >= 2 ? gap : 0;
  const shown = [];
  for (let i = d.rows.length - 1; i >= skip; i--) shown.push(buildRow(d.rows[i]));
  let collapsed = null;
  if (skip > 0) {
    const a = d.rows[0].week;
    const b = d.rows[skip - 1].week;
    collapsed = { count: skip, text: skip + " earlier weeks before history (" + a + " " + EN + " " + b + ")" + SEP + "no Monday reading" };
  }
  const empty = d.totals.priced === 0;
  const switching = typeof x.switching === "number" ? x.switching : null;
  const pill = kept || old ? STALE_PILL : d.totals.priced + " of " + d.requested + " priced";
  const total = empty ? null
    : d.totals.priced + " of " + d.requested + " weeks priced" + SEP + fmtKwh1(d.totals.kwh) + " kWh" + SEP
      + fmtEurCents(d.totals.totalC) + " (" + fmtEurCents(d.totals.energyC) + " energy + " + fmtEurCents(d.totals.powerC) + " power)";
  const asHm = lisbonHm(d.asOfMs);
  const footer = asHm === null ? "as of " + EM + LISBON : "as of " + asHm + LISBON;
  const prices = "EDP tariff (ex-VAT): " + fmtRate(d.prices.kwh) + NBSP + "\u20ac/kWh + " + fmtRate(d.prices.day) + NBSP + "\u20ac/day" + SEP + "bill-check rounding";
  let keptLine = null;
  if (kept) keptLine = (s.error || E_UNREACH) + SEP + (lastGoodLine(s.acceptedWall) || "last good none") + SEP + age + " s ago";
  else if (old) keptLine = "not refreshed for " + age + " s" + SEP + (lastGoodLine(s.acceptedWall) || "last good none");
  const staleNote = d.snapshots.last < d.today
    ? "newest reading " + d.snapshots.last + " (today " + d.today + ")" + SEP + "no reading since"
    : null;
  const message = empty ? VACUOUS_NOTE : null;
  const recentN = d.requested >= 8 ? RECENT_N : shown.length;
  const recent = shown.slice(0, recentN);
  const older = shown.slice();
  const olderLabel = "All " + d.requested + " weeks" + SEP + "week by week";
  const ariaBits = [pill, empty ? message : total, shown[0] ? shown[0].aria : "", footer, prices];
  if (keptLine) ariaBits.push(keptLine);
  if (staleNote) ariaBits.push(staleNote);
  if (collapsed) ariaBits.push(collapsed.text);
  if (switching) ariaBits.push("loading " + switching + " weeks\u2026");
  return {
    title: TITLE, stateKey: switching ? "switching" : kept ? "kept" : old ? "stale" : empty ? "empty" : "ok",
    greyed: kept || old || !!switching, tone: kept || old ? "amber" : empty ? "grey" : "green", pill,
    recent, older, olderLabel, collapsed, message, total: empty ? null : total, footer, prices,
    kept: keptLine, lastGood: null, staleNote, caption: CAPTION, tooltip: TOOLTIP,
    switching: switching ? "loading " + switching + " weeks\u2026" : null,
    requested: d.requested, aria: TITLE + ": " + ariaBits.filter(Boolean).join(SEP),
  };
}

/**
 * Own 300 s chain. Chip switch supersedes by generation: the previous view stays
 * dimmed and labelled with the new count until the new answer is accepted.
 */
export function createWeeksCostScheduler(opts) {
  const state = {
    disabled: false, wanted: false, pending: null, gen: 0, timer: null,
    lastState: createWeeksCostState(), live: 0, seq: 0, weeks: WEEKS_DEFAULT,
    controllers: new Map(), lastUrl: null,
  };
  const hidden = () => opts.hidden() === true;
  const onLine = () => (typeof opts.onLine === "function" ? opts.onLine() === true : true);
  const eligible = () => !state.disabled && !hidden() && onLine();
  const nowFn = opts.nowFn || clockOf;

  function publish() {
    const card = buildWeeksCostCard(state.lastState, nowFn().mono, state.switching ? { switching: state.weeks } : {});
    opts.onCard(card, state.lastState);
  }
  function bump(keep) {
    state.gen += 1;
    if (state.timer != null) { opts.clearTimeout(state.timer); state.timer = null; }
    if (state.pending != null) {
      const c = state.controllers.get(state.pending);
      if (c) c.abort();
    }
    if (keep && state.lastState.data) {
      state.switching = true;
      publish();
    } else if (!keep) {
      state.switching = false;
    }
  }
  function armPoll() {
    state.timer = opts.setTimeout(() => { state.timer = null; requestLoad(); }, WEEKS_COST_POLL_MS);
  }
  function apply(result, asked) {
    const now = nowFn();
    state.lastState = stepWeeksCost(state.lastState, result, now, asked);
    state.switching = false;
    publish();
  }
  function finish(captured, result) {
    const current = captured.gen === state.gen;
    try {
      if (current) apply(result, captured.weeks);
    } finally {
      if (state.pending === captured.id) state.pending = null;
      state.live -= 1;
      state.controllers.delete(captured.id);
      tryStart();
      if (current && !state.disabled && eligible() && !state.wanted && state.pending === null && state.timer == null) armPoll();
    }
  }
  function consume(captured, promise) {
    void (async () => {
      let responded = false;
      let result = { ok: false, code: 0, error: E_BAD };
      try {
        const res = await promise;
        responded = true;
        result = await res.json();
      } catch (e) {
        result = { ok: false, code: 0, error: catchWeeksCost(e, responded) };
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
    const url = "/api/weeks-cost?weeks=" + state.weeks;
    state.lastUrl = url;
    let promise;
    try { promise = opts.fetch(url, { cache: "no-store", signal: controller.signal }); }
    catch (e) { promise = Promise.reject(e); }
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
    mount() { requestLoad(); },
    unmount() {
      state.disabled = true;
      state.wanted = false;
      bump(false);
      if (typeof opts.removeListeners === "function") opts.removeListeners();
    },
    requestLoad, setWeeks,
    onHidden() { if (!state.disabled) bump(false); },
    onVisible() {
      if (state.disabled) return;
      if (state.lastState.seen) publish();
      requestLoad();
    },
    onOffline() { if (!state.disabled) bump(false); },
    onOnline: requestLoad,
    get disabled() { return state.disabled; },
    get pending() { return state.pending; },
    get gen() { return state.gen; },
    get timer() { return state.timer; },
    get weeks() { return state.weeks; },
    get live() { return state.live; },
    get lastUrl() { return state.lastUrl; },
    get lastState() { return state.lastState; },
  };
}

export { UNAUTH, TOKEN_UNSET };
