/** v1.62: Mystique power-stats card (lib/power-stats.mjs). */
declare module "@/lib/power-stats.mjs" {
  export const POWER_STATS_POLL_MS: number;
  export const POWER_STATS_FRESH_MS: number;
  export const LABEL: string;
  export const E_SCHEMA: string;
  export const E_BAD: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const TITLE: string;
  export const CAPTION: string;
  export const TOPIC_FRESH: string;
  export const TOPIC_STALE: string;
  export const STALE_NOTE: string;
  export const REFRESHING: string;
  export const WINDOWS: readonly number[];

  export type PowerStatsCoverage = {
    first_t: number;
    last_t: number;
    span_s: number;
    largest_gap_s: number | null;
  };
  export type PowerStatsW = {
    min: number;
    min_t: number;
    max: number;
    max_t: number;
    mean: number;
    median: number;
    p95: number;
  };
  export type PowerStatsLast = { w: number; t: number; age_s: number; live: boolean };
  export type PowerStatsMqtt = { link: "up" | "down"; down_for_s: number | null };
  export type PowerStatsPersistence = {
    ring_persist_capable: boolean;
    restored_samples_included: boolean;
  };
  export type PowerStatsOk = {
    ok: true;
    schema_version: 1;
    source: string;
    topic: string;
    as_of: string;
    as_of_t: number;
    window_s: number;
    samples: number;
    coverage: PowerStatsCoverage;
    w: PowerStatsW;
    last: PowerStatsLast;
    api_mqtt: PowerStatsMqtt;
    persistence: PowerStatsPersistence;
  };
  export type PowerStatsErr = { ok: false; error: string };
  export type PowerStatsResult = PowerStatsOk | PowerStatsErr;
  export type PowerStatsLines = {
    latest: string;
    topic: string;
    topicLive: boolean;
    range: string;
    rangeTitle: string;
    typical: string;
    coverage: string;
    link: string | null;
    caption: string;
    footer: string;
  };
  export type RailResult = { kind: "center" | "ticks" | "omit"; positions: number[] };

  export type PowerStatsView =
    | { kind: "refreshing" }
    | { kind: "error"; error: string }
    | { kind: "data"; data: PowerStatsOk; dim: boolean; staleNote: string | null };

  export type PowerStatsScheduler = {
    mount: () => void;
    unmount: () => void;
    requestLoad: () => void;
    changeWindow: (next: number) => void;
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

  export function catchPowerStats(e: unknown, responded: boolean): string;
  export function mapPowerStatsHttp(status: number, detail?: string): PowerStatsErr;
  export function parseWindowS(values: unknown): number | null;
  export function normalizePowerStats(body: unknown, requestedWindowS: number): PowerStatsResult;
  export function formatWatts(n: number): string | null;
  export function formatSeconds(n: number): string | null;
  export function formatLocalTime(epochS: number): string | null;
  export function railPositions(min: number, max: number, xs?: number[]): RailResult;
  export function powerStatsLines(view: PowerStatsResult | null | undefined): PowerStatsLines | null;
  export function createPowerStatsScheduler(opts: {
    hidden: () => boolean;
    onLine: () => boolean;
    now: () => number;
    getWindow: () => number;
    setWindow: (next: number) => void;
    setView: (view: PowerStatsView) => void;
    fetch: (url: string, init: { cache: "no-store"; signal: AbortSignal }) => Promise<{ json: () => Promise<unknown> }>;
    setTimeout: (fn: () => void, ms: number) => unknown;
    clearTimeout: (handle: unknown) => void;
    removeListeners?: () => void;
    onGen?: (gen: number) => void;
    onPending?: (pending: number | null, live: number) => void;
  }): PowerStatsScheduler;
}
