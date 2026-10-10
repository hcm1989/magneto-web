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
