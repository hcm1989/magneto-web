/** v1.108: daily energy cost card (lib/daily-cost.mjs). */
declare module "@/lib/daily-cost.mjs" {
  export const CLIENT_TIMEOUT_MS: number;
  export const DAYS_DEFAULT: number;
  export const DAYS_MIN: number;
  export const DAYS_MAX: number;
  export const LISBON: string;
  export const SOURCE: string;
  export const DATE_RE: RegExp;
  export const DAYS_RE: RegExp;
  export const C_GREEN: string;
  export const C_AMBER: string;
  export const C_NUM: string;
  export const C_MUTED: string;
  export const C_GREY: string;
  export const TITLE: string;
  export const CAPTION: string;
  export const LOADING: string;
  export const LABEL: string;
  export const UNAUTH: string;
  export const TOKEN_UNSET: string;
  export const E_OLD_API: string;
  export const E_BAD: string;
  export const E_SCHEMA: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const E_WAIT: string;
  export const E_TZ: string;
  export const E_422: string;
  export const E_400: string;
  export const BLIND: string;
  export const STALE_NOTE: string;
  export const R_MISSING: string;
  export const R_DECREASED: string;
  export const BODY_KEYS: string[];
  export const PRICE_KEYS: string[];
  export const STORE_KEYS: string[];
  export const ROW_KEYS: string[];
  export const TOTAL_KEYS: string[];
  export const ROUNDING: string;
  export const DAILY_PRESETS: number[];

  export type DailyCostStatus = "ok" | "partial" | "unknown" | "pending";
  export type DailyCostRow = {
    day: string;
    status: DailyCostStatus;
    reason: string | null;
    late: boolean;
    wh: number | null;
    kwh: number | null;
    energyC: number | null;
    powerC: number | null;
    totalC: number | null;
  };
  export type DailyCostView = {
    asOf: string;
    asOfMs: number | null;
    today: string;
    daysRequested: number;
    prices: { kwh: number; day: number };
    snapshots: { count: number; first: string; last: string; retention: number };
    days: DailyCostRow[];
    totals: {
      ok: number; partial: number; pending: number; unknown: number;
      priced: number; unpriced: number;
      kwh: number | null;
      energyC: number | null; powerC: number | null; totalC: number | null;
    };
    stale: boolean;
  };
  export type DailyCostNorm = { ok: true; view: DailyCostView } | { ok: false; code: number; error: string };
  export type DailyCostResult =
    | { ok: true; body: Record<string, unknown> }
    | { ok: false; code: number; error?: string; kind?: "token_unset" };
  export type DailyCostPhase = "idle" | "loading" | "ok" | "waiting" | "error" | "unauth";
  export type DailyCostState = {
    phase: DailyCostPhase;
    days: number;
    custom: string;
    data: DailyCostView | null;
    error: string | null;
    code: number | null;
    inflight: number | null;
    everGood: boolean;
    lastGoodWall: number | null;
  };
  export type DailyCostPresetButton = { id: string; days: number; text: string; pressed: boolean; disabled: boolean };
  export type DailyCostLine = { day: string; text: string; status: DailyCostStatus; partial: boolean };
  export type DailyCostCard = {
    title: string;
    stateKey: DailyCostPhase;
    tone: "green" | "amber" | "grey";
    busy: boolean;
    message: string | null;
    heading: string | null;
    value: string | null;
    split: string | null;
    rates: string | null;
    preview: DailyCostLine[] | null;
    table: DailyCostLine[] | null;
    note: string | null;
    stale: string | null;
    footer: string | null;
    lastGood: string | null;
    again: boolean;
    audit: string[] | null;
    presets: DailyCostPresetButton[];
    custom: string;
    applyDisabled: boolean;
    caption: string;
    aria: string;
    days: number;
  };

  export function parseDailyDays(values: unknown): number | null;
  export function fmtKwh(v: unknown): string;
  export function fmtEur(v: unknown): string;
  export function fmtEurCents(c: number): string;
  export function fmtRate(v: unknown): string;
  export function formatLisbonClock(iso: string | number): string | null;
  export function lisbonHm(ms: number): string | null;
  export function lisbonHms(ms: number): string | null;
  export function newestFirst<T>(days: T[]): T[];
  export function mapDailyCostHttp(status: number, detail?: unknown): DailyCostResult;
  export function normalizeDailyCost(raw: unknown, wantDays: number): DailyCostNorm;
  export function pickDailyCost(body: Record<string, unknown>): Record<string, unknown>;
  export function catchDailyCost(e: unknown, responded: boolean): string;
  export function safeError(input: unknown): string;
  export function reduceDailyGen(gen: number, event: { type: string }): number;
  export function createDailyCostState(): DailyCostState;
  export function stepDailyCost(prev: DailyCostState | null, event: { type: string; [key: string]: unknown }): DailyCostState;
  export function buildDailyCostCard(state: DailyCostState | null): DailyCostCard;
  export function toneColor(tone: string): string;
  export function createDailyCostController(opts: {
    fetchFn: (days: number, signal: AbortSignal) => Promise<unknown>;
    onCard: (card: DailyCostCard, state: DailyCostState) => void;
    wallFn?: () => number;
  }): {
    start: () => Promise<void>;
    stop: () => void;
    select: (days: number | string) => Promise<void> | void;
    setCustom: (value: string) => void;
    apply: () => Promise<void> | void;
    again: () => Promise<void> | void;
    getState: () => DailyCostState;
    readonly gen: number;
  };
}
