declare module "@/lib/billcard.mjs" {
  export const BILL_CHECK_MS: number;
  export const MINUS: string;
  export const MAX_BILLS: number;
  export const C_GREY: string;
  export const C_AMBER: string;
  export const C_RED: string;
  export const C_GREEN: string;
  export function addOneDayYmd(ymd: string): string | null;
  export function formatDayShort(ymd: string): string | null;
  export function endPlusOneDate(bill: Record<string, unknown>): string | null;
  export function pendingCopy(bill: Record<string, unknown>): string;
  export function formatKwh(v: number): string | null;
  export function formatEur(v: number): string | null;
  export function formatSignedKwh(v: number): string | null;
  export function formatSignedEur(v: number): string | null;
  export function statusCopy(bill: Record<string, unknown>): string;
  export function selectBills(bills: unknown[]): unknown[];
  export function toneForBillCheck(result: { ok?: boolean; error?: string } | null): string | null;
  export function toneForVerdict(verdict: string | null | undefined): string | null;
  export function colorForTone(tone: string | null | undefined): string | undefined;
  export const ROUTE_TOLERANCE_KWH: number;
  export const BILLS_INVALID_ERROR: string;
  export const BILLS_INVALID_HINT: string;
  export function verdictText(verdict: string): string;
  export function routeEurLine(our_eur: number | null, billed_eur: number | null): string | null;
  export function routeDeltaEurLine(delta_eur: number | null): string | null;
  export function routeFooter(prices: { energy_eur_per_kwh: number; power_eur_per_day: number }): string;
  /** null when n ≤ MAX_BILLS. */
  export function shownCountLine(total: number): string | null;
  export function billCheck503Error(body: unknown): string;
  export function dueLine(amount_due_eur: number | null, other_charges_eur: number | null): string | null;
}
