/**
 * v0.76 Mystique bill-check card helpers (display-only).
 * Signed deltas use U+2212 MINUS. Zero kWh → "0"; zero euro → "€0.00".
 * No euro arithmetic — format API 2-dp numbers via integer cents.
 */

export const BILL_CHECK_MS = 300_000;
export const MINUS = "\u2212";
export const MAX_BILLS = 3;

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

/** YYYY-MM-DD + 1 calendar day (UTC date parts; no TZ drift). */
export function addOneDayYmd(ymd) {
  if (typeof ymd !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [ys, ms, ds] = ymd.split("-");
  const y = Number(ys);
  const m = Number(ms);
  const d = Number(ds);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + 1);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

/** "11 Oct" from YYYY-MM-DD. */
export function formatDayShort(ymd) {
  if (typeof ymd !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const [ys, ms, ds] = ymd.split("-");
  const month = MONTHS[Number(ms) - 1];
  if (!month) return null;
  return `${Number(ds)} ${month}`;
}

export function endPlusOneDate(bill) {
  if (bill && bill.snap_end_plus_1 && typeof bill.snap_end_plus_1.date === "string") {
    return bill.snap_end_plus_1.date;
  }
  if (bill && typeof bill.end === "string") return addOneDayYmd(bill.end);
  return null;
}

export function pendingCopy(bill) {
  const ymd = endPlusOneDate(bill);
  const short = ymd ? formatDayShort(ymd) : null;
  if (short) return `pending · waiting for the ${short} reading`;
  return "pending · waiting for the next reading";
}

/** kWh: int when whole, else API precision (trim trailing zeros lightly via String). */
export function formatKwh(v) {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  if (Number.isInteger(v)) return String(v);
  // keep up to 3 dp as API emits
  const s = String(v);
  return s;
}

function eurCents(v) {
  return Math.round(Number(v) * 100);
}

export function formatEur(v) {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  const cents = eurCents(v);
  const neg = cents < 0;
  const a = Math.abs(cents);
  const whole = Math.floor(a / 100);
  const frac = String(a % 100).padStart(2, "0");
  return `${neg ? MINUS : ""}€${whole}.${frac}`;
}

/** Signed kWh delta: +3 / −2 / 0 */
export function formatSignedKwh(v) {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  if (v === 0) return "0";
  const body = formatKwh(Math.abs(v));
  return v > 0 ? `+${body}` : `${MINUS}${body}`;
}

/** Signed euro delta: +€0.49 / −€0.33 / €0.00 */
export function formatSignedEur(v) {
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  if (Math.round(v * 100) === 0) return "€0.00";
  const cents = Math.abs(eurCents(v));
  const whole = Math.floor(cents / 100);
  const frac = String(cents % 100).padStart(2, "0");
  const body = `€${whole}.${frac}`;
  return v > 0 ? `+${body}` : `${MINUS}${body}`;
}

export function statusCopy(bill) {
  const st = bill && bill.status;
  if (st === "ok") return "ok";
  if (st === "partial") return "partial (late snapshot)";
  if (st === "pending") return pendingCopy(bill);
  if (st === "unknown") {
    const r = bill.reason;
    return typeof r === "string" && r ? `unknown · ${r}` : "unknown";
  }
  if (st === "invalid") {
    const r = bill.reason;
    return typeof r === "string" && r ? `invalid · ${r}` : "invalid";
  }
  return String(st || "unknown");
}

function isYmd(s) {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
}

/** Valid YYYY-MM-DD ends first (newest first); garbage ends last; max MAX_BILLS. */
export function selectBills(bills) {
  if (!Array.isArray(bills)) return [];
  const copy = bills.slice();
  copy.sort((a, b) => {
    const aeOk = isYmd(a?.end);
    const beOk = isYmd(b?.end);
    if (aeOk !== beOk) return aeOk ? -1 : 1;
    const ae = aeOk ? a.end : "";
    const be = beOk ? b.end : "";
    if (ae !== be) return be < ae ? -1 : 1;
    const as = isYmd(a?.start) ? a.start : "";
    const bs = isYmd(b?.start) ? b.start : "";
    return bs < as ? -1 : bs > as ? 1 : 0;
  });
  return copy.slice(0, MAX_BILLS);
}

/**
 * Card-level tone for empty/error/verdict states (one tone at a time).
 * grey | amber | red | green | null (neutral ok/partial without verdict colour on shell)
 */
export function toneForBillCheck(result) {
  if (!result) return "red";
  if (result.ok === false) {
    const e = String(result.error || "");
    if (e === "no bills yet (FastAPI 503)" || /^no bills yet \(FastAPI 503\)$/.test(e)) {
      return "grey";
    }
    if (e.includes("bills invalid")) return "amber";
    if (e.includes("unauthorized")) return "red";
    return "red"; // timeout / down
  }
  return null; // populated — per-bill tones for verdict
}

export function toneForVerdict(verdict) {
  if (verdict === "within tolerance") return "green";
  if (verdict === "check") return "amber";
  return null;
}

export const C_GREY = "#6b7280";
export const C_AMBER = "#f0d78c";
export const C_RED = "#f0a8a8";
export const C_GREEN = "#6ee7a8";

export function colorForTone(tone) {
  if (tone === "grey") return C_GREY;
  if (tone === "amber") return C_AMBER;
  if (tone === "red") return C_RED;
  if (tone === "green") return C_GREEN;
  return undefined;
}
