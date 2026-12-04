declare module "@/lib/months-cost.mjs" {
  export const MONTHS_COST_POLL_MS: number;
  export const KEEP_FAILS: number;
  export const MONTHS: number;
  export const RECENT_N: number;
  export const STALE_MS: number;
  export const C_GREEN: string;
  export const C_AMBER: string;
  export const C_NUM: string;
  export const C_MUTED: string;
  export const C_GREY: string;
  export const OPACITY_STALE: number;
  export const TITLE: string;
  export const CAPTION: string;
  export const TOOLTIP: string;
  export const LOADING: string;
  export const UNAUTH: string;
  export const E_OLD_API: string;
  export const E_BAD: string;
  export const E_SCHEMA: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const E_WAIT: string;
  export const E_TZ: string;
  export const LABEL: string;
  export const STALE_PILL: string;

  export type MonthsCostStatus = "ok" | "partial" | "in_progress" | "pending" | "unknown";
  export type MonthsCostRow = {
    month: string;
    status: MonthsCostStatus;
    reason: string | null;
    daysCovered: number | null;
    daysInMonth: number;
    kwh: number | null;
    energyC: number | null;
    powerC: number | null;
    totalC: number | null;
  };
  export type MonthsCostView = {
    today: string;
    asOf: string;
    requested: number;
    prices: { kwh: number; day: number };
    snapshots: { count: number; first: string; last: string };
    rows: MonthsCostRow[];
    counts: Record<MonthsCostStatus, number>;
    totals: { priced: number; unpriced: number; kwh: number | null; energyC: number | null; powerC: number | null; totalC: number | null };
  };
  export type MonthsCostError = { ok: false; code: number; error: string };
  export type MonthsCostNorm = { ok: true; view: MonthsCostView } | MonthsCostError;
  /** What the proxy returns: the consumed keys only, a code with no text, or a fixed error. */
  export type MonthsCostResult =
    | { ok: true; body: Record<string, unknown> }
    | { ok: false; code: number; error?: string; kind?: "token_unset" };
  export type MonthsCostState = {
    data: MonthsCostView | null;
    error: string | null;
    code: number | null;
    fails: number;
    seen: boolean;
    acceptedMono: number | null;
    acceptedWall: number | null;
    everGood: boolean;
  };
  export type MonthsCostDisplayRow = {
    key: string;
    label: string;
    value: string;
    note: string | null;
    muted: boolean;
    status: MonthsCostStatus;
    title: string;
    aria: string;
  };
  export type MonthsCostCard = {
    title: string;
    stateKey: "loading" | "ok" | "empty" | "waiting" | "error" | "unauth" | "kept" | "stale";
    greyed: boolean;
    tone: "green" | "amber" | "grey";
    pill: string | null;
    recent: MonthsCostDisplayRow[];
    older: MonthsCostDisplayRow[];
    olderLabel: string | null;
    message: string | null;
    total: string | null;
    footer: string | null;
    prices: string | null;
    kept: string | null;
    lastGood: string | null;
    caption: string;
    tooltip: string;
    aria: string;
  };
  export type MonthsCostClock = { mono: number; wall: number };

  export function fmtEurCents(c: number): string;
  export function fmtEur(v: unknown): string;
  export function fmtRate(v: unknown): string;
  /** Non-2xx map for the server fetcher: 401 code only; 404 old API; 503 detail read only when one of two fixed strings. */
  export function mapMonthsCostHttp(status: number, detail?: unknown): MonthsCostResult;
  export function normalizeMonthsCost(body: unknown): MonthsCostNorm;
  export function pickMonthsCost(body: Record<string, unknown>): Record<string, unknown>;
  /** Server catch -> timeout | bad payload (responded) | TOKEN_UNSET | unreachable. */
  export function catchMonthsCost(e: unknown, responded: boolean): string;
  export function safeError(input: unknown): string;
  export function createMonthsCostState(): MonthsCostState;
  export function stepMonthsCost(prev: MonthsCostState | null, input: unknown, now?: MonthsCostClock): MonthsCostState;
  export function buildMonthsCostCard(state: MonthsCostState | null, nowMono?: number): MonthsCostCard;
  export function toneColor(tone: string): string;
  export function createMonthsCostController(opts: {
    fetchFn: () => Promise<unknown>;
    onCard: (card: MonthsCostCard, state: MonthsCostState) => void;
    doc?: Document | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
    nowFn?: () => MonthsCostClock;
  }): { start: () => Promise<void>; stop: () => void; getState: () => MonthsCostState };
}
