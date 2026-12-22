/** v1.105: daily energy kWh card (lib/energy-daily.mjs). */
declare module "@/lib/energy-daily.mjs" {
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
  export const STORE_KEYS: string[];
  export const ROW_KEYS: string[];
  export const TOTAL_KEYS: string[];
  export const DAILY_PRESETS: number[];

  export type EnergyDailyStatus = "ok" | "partial" | "unknown" | "pending";
  export type EnergyDailyRow = {
    day: string;
    status: EnergyDailyStatus;
    reason: string | null;
    late: boolean;
    wh: number | null;
    kwh: number | null;
  };
  export type EnergyDailyView = {
    asOf: string;
    asOfMs: number | null;
    today: string;
    daysRequested: number;
    snapshots: { count: number; first: string; last: string; retention: number };
    days: EnergyDailyRow[];
    totals: { ok: number; partial: number; unknown: number; pending: number };
    validCount: number;
    validKwh: number | null;
    stale: boolean;
  };
  export type EnergyDailyNorm = { ok: true; view: EnergyDailyView } | { ok: false; code: number; error: string };
  export type EnergyDailyResult =
    | { ok: true; body: Record<string, unknown> }
    | { ok: false; code: number; error?: string; kind?: "token_unset" };
  export type EnergyDailyPhase = "idle" | "loading" | "ok" | "waiting" | "error" | "unauth";
  export type EnergyDailyState = {
    phase: EnergyDailyPhase;
    days: number;
    custom: string;
    data: EnergyDailyView | null;
    error: string | null;
    code: number | null;
    inflight: number | null;
    everGood: boolean;
    lastGoodWall: number | null;
  };
  export type EnergyDailyPresetButton = { id: string; days: number; text: string; pressed: boolean; disabled: boolean };
  export type EnergyDailyLine = { day: string; text: string; status: EnergyDailyStatus; partial: boolean };
  export type EnergyDailyCard = {
    title: string;
    stateKey: EnergyDailyPhase;
    tone: "green" | "amber" | "grey";
    busy: boolean;
    message: string | null;
    heading: string | null;
    value: string | null;
    preview: EnergyDailyLine[] | null;
    table: EnergyDailyLine[] | null;
    note: string | null;
    stale: string | null;
    footer: string | null;
    lastGood: string | null;
    again: boolean;
    audit: string[] | null;
    presets: EnergyDailyPresetButton[];
    custom: string;
    applyDisabled: boolean;
    caption: string;
    aria: string;
    days: number;
  };

  export function parseDailyDays(values: unknown): number | null;
  export function fmtKwh(v: unknown): string;
  export function formatLisbonClock(iso: string | number): string | null;
  export function lisbonHm(ms: number): string | null;
  export function lisbonHms(ms: number): string | null;
  export function newestFirst<T>(days: T[]): T[];
  export function mapEnergyDailyHttp(status: number, detail?: unknown): EnergyDailyResult;
  export function normalizeEnergyDaily(raw: unknown, wantDays: number): EnergyDailyNorm;
  export function pickEnergyDaily(body: Record<string, unknown>): Record<string, unknown>;
  export function catchEnergyDaily(e: unknown, responded: boolean): string;
  export function safeError(input: unknown): string;
  export function reduceDailyGen(gen: number, event: { type: string }): number;
  export function createEnergyDailyState(): EnergyDailyState;
  export function stepEnergyDaily(prev: EnergyDailyState | null, event: { type: string; [key: string]: unknown }): EnergyDailyState;
  export function buildEnergyDailyCard(state: EnergyDailyState | null): EnergyDailyCard;
  export function toneColor(tone: string): string;
  export function createEnergyDailyController(opts: {
    fetchFn: (days: number, signal: AbortSignal) => Promise<unknown>;
    onCard: (card: EnergyDailyCard, state: EnergyDailyState) => void;
    wallFn?: () => number;
  }): {
    start: () => Promise<void>;
    stop: () => void;
    select: (days: number | string) => Promise<void> | void;
    setCustom: (value: string) => void;
    apply: () => Promise<void> | void;
    again: () => Promise<void> | void;
    getState: () => EnergyDailyState;
    readonly gen: number;
  };
}
