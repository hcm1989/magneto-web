/** v1.129: Mystique energy hours cost card (lib/hours-cost.mjs). */
declare module "@/lib/hours-cost.mjs" {
  export const HOURS_COST_POLL_MS: number;
  export const CLIENT_TIMEOUT_MS: number;
  export const LISBON: string;
  export const C_NUM: string;
  export const C_MUTED: string;
  export const C_GREY: string;
  export const C_AMBER: string;
  export const C_ACCENT: string;
  export const OPACITY_STALE: number;
  export const TITLE: string;
  export const CAPTION: string;
  export const LOADING: string;
  export const LABEL: string;
  export const WAITING_WH: string;
  export const WAITING_HOURS: string;
  export const STALE: string;
  export const LOWER_BOUND: string;
  export const NO_YESTERDAY: string;
  export const NOT_MEASURED: string;
  export const UNAUTH: string;
  export const TOKEN_UNSET: string;
  export const E_OLD_API: string;
  export const E_BAD: string;
  export const E_SCHEMA: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const TOP_KEYS: string[];
  export const PRICES_KEYS: string[];
  export const DAY_KEYS: string[];
  export const BUCKET_KEYS: string[];

  export type HoursCostBucket = {
    start: string;
    kwh: number;
    wh: number;
    partial: boolean;
    in_progress: boolean;
    energy_eur: number | null;
  };
  export type HoursCostDay = {
    day: string;
    day_start: string;
    total: number;
    partial: boolean;
    since: string | null;
    hours_priced: number;
    hours_unpriced: number;
    hours_partial: number;
    energy_eur: number | null;
    lower_bound: boolean;
    buckets: HoursCostBucket[];
  };
  export type HoursCostBody = {
    schema_version: 1;
    tz: "Europe/Lisbon";
    as_of: string;
    prices: {
      energy_eur_per_kwh: number;
      power_eur_per_day: number;
      source: "bill_check";
      vat_included: false;
      rounding: string;
    };
    today: HoursCostDay;
    yesterday: HoursCostDay | null;
  };
  export type HoursCostNorm = { ok: true; body: HoursCostBody } | { ok: false; code: number; error: string };
  export type HoursCostResult =
    | { ok: true; body: HoursCostBody }
    | { ok: false; code: number; error?: string; kind?: "token_unset"; stale?: true };
  export type HoursCostState = {
    data: HoursCostBody | null;
    error: string | null;
    code: number | null;
    seen: boolean;
    kept: boolean;
    stale: boolean;
  };
  export type HoursCostBadge = { id: string; text: string };
  export type HoursCostRow = {
    start: string;
    label: string;
    wh: number;
    energy_eur: number | null;
    eur: string;
    chips: string[];
    unmeasured: boolean;
    measuredZero: boolean;
    pct: number;
    dashed: boolean;
    text: string;
    aria: string;
  };
  export type HoursCostDayView = {
    id: string;
    missing: boolean;
    day?: string;
    summary: string;
    note: string | null;
    lowerBound: boolean;
    lowerBoundText?: string | null;
    rows: HoursCostRow[];
    bars: HoursCostRow[];
    energy?: string;
  };
  export type HoursCostCard = {
    title: string;
    caption: string;
    price: string | null;
    badges: HoursCostBadge[];
    today: HoursCostDayView | null;
    yesterday: HoursCostDayView | null;
    message: string | null;
    error: string | null;
    kept: boolean;
    dim: boolean;
    loading: boolean;
    empty: boolean;
    waiting: boolean;
    stale: boolean;
    stateKey: string;
    aria: string;
  };

  export function exactKeys(v: unknown, keys: string[]): boolean;
  export function formatEur(v: number | null): string;
  export function normalizeHoursCost(body: unknown): HoursCostNorm;
  export function mapHoursCostHttp(status: number, detail?: unknown): HoursCostResult;
  export function catchHoursCost(e: unknown, responded: boolean): string;
  export function safeError(input: unknown): string;
  export function createHoursCostState(): HoursCostState;
  export function stepHoursCost(prev: HoursCostState | null, input: unknown): HoursCostState;
  export function buildHoursCostCard(state: HoursCostState | null): HoursCostCard;
  export function collectStrings(card: HoursCostCard): unknown[];
  export function createHoursCostPoller(opts: {
    fetchFn: (signal: AbortSignal) => Promise<unknown>;
    onCard: (card: HoursCostCard, state: HoursCostState) => void;
    doc?: { hidden: boolean; addEventListener: (t: string, fn: () => void) => void; removeEventListener: (t: string, fn: () => void) => void } | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
  }): {
    start: () => Promise<void>;
    stop: () => void;
    getState: () => HoursCostState;
    readonly gen: number;
  };
}
