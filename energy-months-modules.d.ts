/** v1.65: Mystique monthly energy card (lib/energy-months.mjs). */
declare module "@/lib/energy-months.mjs" {
  export const ENERGY_MONTHS_POLL_MS: number;
  export const ENERGY_MONTHS_FRESH_MS: number;
  export const LABEL: string;
  export const E_SCHEMA: string;
  export const E_BAD: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const TITLE: string;
  export const CAPTION: string;
  export const STALE_NOTE: string;
  export const REFRESHING: string;
  export const MONTHS_FIXED: number;
  export const MONTHS_RE: RegExp;

  export type EnergySnap = { wh: number; t: string; late: boolean; date: string };
  export type EnergyMonthRow = {
    month: string;
    start_day: string;
    end_day: string;
    days_in_month: number;
    days_covered: number | null;
    status: "ok" | "partial" | "unknown" | "pending" | "in_progress";
    reason: string | null;
    snap_start: EnergySnap | null;
    snap_end: EnergySnap | null;
    wh: number | null;
    kwh: number | null;
  };
  export type EnergyMonthsTotals = {
    months_ok: number;
    months_partial: number;
    months_unknown: number;
    months_pending: number;
    months_in_progress: number;
  };
  export type EnergyMonthsOk = {
    ok: true;
    schema_version: 1;
    source: string;
    tz: string;
    as_of: string;
    as_of_t: number;
    today: string;
    months_requested: 12;
    snapshots: { count: number; first_day: string; last_day: string; retention_days: number };
    months: EnergyMonthRow[];
    totals: EnergyMonthsTotals;
  };
  export type EnergyMonthsErr = { ok: false; error: string };
  export type EnergyMonthsResult = EnergyMonthsOk | EnergyMonthsErr;
  export type EnergyMonthBar = {
    month: string;
    tick: string;
    heading: string;
    title: string;
    aria: string;
    kwhText: string | null;
    mark: string;
    status: EnergyMonthRow["status"];
    slot: "solid" | "partial" | "progress" | "unknown" | "pending";
    heightPct: number | null;
  };
  export type EnergyMonthsLines = {
    bars: EnergyMonthBar[];
    flat: boolean;
    footer: string;
    historyNote: string | null;
    caption: string;
  };
  export type ScaleHeights = { flat: boolean; max: number; heights: Array<number | null> };

  export type EnergyMonthsView =
    | { kind: "refreshing" }
    | { kind: "error"; error: string }
    | { kind: "data"; data: EnergyMonthsOk; dim: boolean; staleNote: string | null };

  export type EnergyMonthsScheduler = {
    mount: () => void;
    unmount: () => void;
    requestLoad: () => void;
    onHidden: () => void;
    onVisible: () => void;
    onOffline: () => void;
    onOnline: () => void;
    readonly disabled: boolean;
    readonly wanted: boolean;
    readonly pending: number | null;
    readonly gen: number;
    readonly timer: unknown;
    readonly freshTimer: unknown;
    readonly live: number;
    readonly maxLive: number;
    readonly fetchVia: string | null;
    readonly fetchFrom: string | null;
  };

  export function catchEnergyMonths(e: unknown, responded: boolean): string;
  export function mapEnergyMonthsHttp(status: number, detail?: string): EnergyMonthsErr;
  export function parseMonths(values: unknown): number | null;
  export function normalizeEnergyMonths(body: unknown, requested: number): EnergyMonthsResult;
  export function monthTick(ym: string): string | null;
  export function monthHeading(ym: string): string | null;
  export function formatDayLong(ymd: string): string | null;
  export function formatDayShort(ymd: string): string | null;
  export function formatKwh1(n: number): string | null;
  export function asOfClock(asOf: string): string | null;
  export function scaleHeights(values: Array<number | null>): ScaleHeights;
  export function energyMonthsLines(view: EnergyMonthsResult | null | undefined): EnergyMonthsLines | null;
  export function createEnergyMonthsScheduler(opts: {
    hidden: () => boolean;
    onLine: () => boolean;
    now: () => number;
    setView: (view: EnergyMonthsView) => void;
    fetch: (url: string, init: { cache: "no-store"; signal: AbortSignal }) => Promise<{ json: () => Promise<unknown> }>;
    setTimeout: (fn: () => void, ms: number) => unknown;
    clearTimeout: (handle: unknown) => void;
    removeListeners?: () => void;
    onGen?: (gen: number) => void;
    onPending?: (pending: number | null, live: number) => void;
  }): EnergyMonthsScheduler;
}
