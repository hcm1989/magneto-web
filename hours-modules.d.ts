declare module "@/lib/hours.mjs" {
  export const TZ: string;
  export const PARTIAL_OPACITY: number;
  export const LIVE_OPACITY: number;
  export const EMPTY_OPACITY: number;
  export const SCALE_FLOOR: number;
  export const SCALE_STEP: number;
  export const CAPTION: string;
  export const WH_KWH_BOUNDARY: number;
  export function formatEnergyWh(wh: number): string;

  export type AxisLabel = { label: string; idx: number; pct: number };

  export type HourBar = {
    start: string;
    kwh: number;
    wh: number;
    partial: boolean;
    in_progress: boolean;
    empty: boolean;
    future: boolean;
    gap?: boolean;
    state?: "live" | "gap" | "zero" | "future" | "value" | "partial";
    opacity: number;
    heightPct: number;
    tooltip?: string;
  };

  export type BarModel =
    | {
        ok: true;
        errorLine: null;
        bars: HourBar[];
        maxY: number;
        maxLabel: string;
        day: string;
        axisLabels: AxisLabel[];
        ariaLabel: string;
        textAlt: string;
        axisDesc: string;
      }
    | {
        ok: false;
        errorLine: string;
        bars: HourBar[];
        maxY: number;
        maxLabel: string;
        day: null;
        axisLabels: AxisLabel[];
        ariaLabel?: string;
        textAlt?: string;
        axisDesc?: string;
      };

  export function listHourStarts(dayIso: string, timeZone?: string): string[];
  export function resolveTz(tz: string | undefined | null): string;
  export function scaleMaxKwh(kwhList: number[]): { maxY: number; label: string };
  export function hourLabelHH(startIso: string): string;
  export function axisLabelSlots(frame: string[]): AxisLabel[];
  export const AXIS_DESC_HEAD: string;
  export function axisDescFor(frame: string[]): string;
  export function tooltipFor(
    bar: { start: string; kwh?: number; partial?: boolean; in_progress?: boolean; future?: boolean },
    showOffset?: boolean,
  ): string;
  export function buildBarModel(
    api: Record<string, unknown> | null,
    err?: { kind?: string; message?: string } | null,
  ): BarModel;
  export function errorFromHttp(
    status: number,
    detail?: string,
  ): { message: string };
}

declare module "@/lib/ingest.mjs" {
  export const INGEST_POLL_MS: number;
  export const LIVE_STALE_S: number;
  export const UPTIME_CAP_DAYS: number;
  export const C_AMBER: string;
  export const C_MUTED: string;
  export const UNAVAILABLE: string;

  export type Token = { text: string; amber: boolean };
  export type LineModel =
    | { ok: true; tokens: Token[]; plain: string }
    | { ok: false; plain: string; tokens: Token[] };

  export function formatLiveAge(age: number | null | undefined): Token;
  export function formatRejects(rejects: Record<string, unknown> | null | undefined): Token;
  export function formatHolds(episodes: unknown): Token;
  export function formatRebases(count: unknown): Token;
  export function formatUptime(uptimeS: unknown): Token;
  export function buildIngestLine(
    body: Record<string, unknown> | null | undefined,
    opts?: { unavailable?: boolean },
  ): LineModel;
  export function createApplyGate(): {
    start(): number;
    isCurrent(id: number): boolean;
  };
  export function createIngestPoller(opts: {
    fetchFn: () => Promise<void>;
    intervalMs?: number;
    isHidden?: () => boolean;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
  }): { start(): Promise<void>; schedule(): void; stop(): void };
}

declare module "@/lib/days.mjs" {
  export const TZ: string;
  export const PARTIAL_OPACITY: number;
  export const LIVE_OPACITY: number;
  export const EMPTY_OPACITY: number;
  export const SCALE_FLOOR: number;
  export const SCALE_STEP: number;
  export const DAYS_POLL_MS: number;
  export const UNAVAILABLE: string;
  export const CAPTION: string;
  export const CAPTION_30: string;
  export const DAYS_RANGES: readonly [7, 31];
  export const DAYS_RANGE_KEY: string;
  export const AXIS_EVERY: number;
  export type DaysRange = 7 | 31;
  export function parseDaysParam(s: string | null | undefined): DaysRange | null;
  export function normalizeDaysRange(x: unknown): DaysRange;
  export function readStoredRange(storage: Pick<Storage, "getItem"> | null | undefined): DaysRange;
  export function writeStoredRange(
    storage: Pick<Storage, "setItem" | "removeItem"> | null | undefined,
    range: DaysRange,
  ): void;
  export type DaysWindow = {
    days: number;
    withData: number;
    complete: number;
    missing: number;
    partial: number;
    totalKwh: number;
    avgKwh: number | null;
  };
  export function summarizeWindow(bars: DayBar[]): DaysWindow;
  export function dayLabel(dayIso: string): string;
  /** v1.41: 30 d extras on a 7 d model; returns new bar / label objects (input untouched). */
  export function withWindow(m: DayBarModel): DayBarModel;

  export type AxisLabel = { label: string; idx: number; pct: number };

  export type DayBar = {
    day: string;
    kwh: number | null;
    wh: number | null;
    partial: boolean;
    in_progress: boolean;
    today: boolean;
    empty: boolean;
    dst_hours: number;
    opacity: number;
    heightPct: number;
    marker: boolean;
    label: string;
    state?: "live" | "gap" | "value" | "partial";
    tooltip: string;
  };

  export type DayBarModel =
    | {
        ok: true;
        errorLine: null;
        bars: DayBar[];
        maxY: number;
        maxLabel: string;
        axisLabels: AxisLabel[];
        ariaLabel: string;
        textAlt: string;
        textAltSr: string;
        weekDesc: string;
        /** v1.39: present only for the 30-day view (opts.range === 31). */
        range?: 31;
        caption?: string;
        window?: DaysWindow;
        windowTokens?: string[];
        windowLine?: string;
        windowSr?: string;
        avgPct?: number | null;
      }
    | {
        ok: false;
        errorLine: string;
        bars: DayBar[];
        maxY: number;
        maxLabel: string;
        axisLabels: AxisLabel[];
        ariaLabel?: string;
        textAlt?: string;
        textAltSr?: string;
        weekDesc?: string;
      };

  export const WEEK_DESC_ID: string;
  export function weekDescFor(bars: DayBar[]): string;
  export function resolveTz(tz: string | undefined | null): string;
  export function scaleMaxKwh(kwhList: number[]): { maxY: number; label: string };
  export function weekdayShort(dayIso: string, timeZone?: string): string;
  export function tooltipFor(bar: {
    day: string;
    kwh: number | null;
    empty?: boolean;
    partial?: boolean;
    in_progress?: boolean;
    today?: boolean;
    dst_hours?: number;
  }): string;
  export function buildDayBarModel(
    api: Record<string, unknown> | null,
    err?: { kind?: string; message?: string } | null,
    opts?: { range?: DaysRange } | null,
  ): DayBarModel;
}
