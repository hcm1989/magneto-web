declare module "@/lib/hours.mjs" {
  export const TZ: string;
  export const PARTIAL_OPACITY: number;
  export const LIVE_OPACITY: number;
  export const EMPTY_OPACITY: number;
  export const SCALE_FLOOR: number;
  export const SCALE_STEP: number;

  export type AxisLabel = { label: string; idx: number; pct: number };

  export type HourBar = {
    start: string;
    kwh: number;
    wh: number;
    partial: boolean;
    in_progress: boolean;
    empty: boolean;
    future: boolean;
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
      };

  export function listHourStarts(dayIso: string, timeZone?: string): string[];
  export function resolveTz(tz: string | undefined | null): string;
  export function scaleMaxKwh(kwhList: number[]): { maxY: number; label: string };
  export function hourLabelHH(startIso: string): string;
  export function axisLabelSlots(frame: string[]): AxisLabel[];
  export function tooltipFor(
    bar: { start: string; kwh?: number; partial?: boolean; in_progress?: boolean; future?: boolean },
    nextStart?: string,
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
