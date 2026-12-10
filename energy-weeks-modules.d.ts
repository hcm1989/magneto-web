/** v1.96: Mystique ISO-week energy card (lib/energy-weeks.mjs). */
declare module "@/lib/energy-weeks.mjs" {
  export const ENERGY_WEEKS_POLL_MS: number;
  export const ENERGY_WEEKS_FRESH_MS: number;
  export const LABEL: string;
  export const E_SCHEMA: string;
  export const E_BAD: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const E_OLD_API: string;
  export const E_TZ: string;
  export const WAITING: string;
  export const TITLE: string;
  export const CAPTION: string;
  export const STALE_NOTE: string;
  export const REFRESHING: string;
  export const VACUOUS_NOTE: string;
  export const WEEKS_DEFAULT: number;
  export const WEEKS_MAX: number;
  export const WEEK_CHOICES: number[];
  export const VALUES_MAX_BARS: number;
  export const WEEKS_RE: RegExp;

  export type WeekStatus = "ok" | "partial" | "unknown" | "pending" | "in_progress";
  export type EnergyWeekSnap = { wh: number; t: string; late: boolean; date: string };
  export type EnergyWeekRow = {
    week: string;
    start_day: string;
    end_day: string;
    days_in_week: 7;
    days_covered: number | null;
    status: WeekStatus;
    reason: string | null;
    snap_start: EnergyWeekSnap | null;
    snap_end: EnergyWeekSnap | null;
    wh: number | null;
    kwh: number | null;
  };
  export type EnergyWeeksTotals = {
    weeks_ok: number;
    weeks_partial: number;
    weeks_unknown: number;
    weeks_pending: number;
    weeks_in_progress: number;
  };
  export type EnergyWeeksOk = {
    ok: true;
    schema_version: 1;
    source: string;
    tz: string;
    as_of: string;
    as_of_t: number;
    today: string;
    weeks_requested: number;
    snapshots: { count: number; first_day: string; last_day: string; retention_days: number };
    weeks: EnergyWeekRow[];
    totals: EnergyWeeksTotals;
  };
  export type EnergyWeeksResult = EnergyWeeksOk | { ok: false; error: string };
  export type EnergyWeekBar = {
    week: string;
    tick: string;
    tickShown: boolean;
    title: string;
    aria: string;
    kwhText: string | null;
    mark: string;
    valueShown: boolean;
    status: WeekStatus;
    slot: "solid" | "partial" | "progress" | "unknown" | "pending";
    heightPct: number | null;
  };
  export type EnergyWeekTableRow = { week: string; span: string; detail: string; status: WeekStatus; collapsed: boolean };
  export type EnergyWeeksLines = {
    heading: string;
    bars: EnergyWeekBar[];
    table: EnergyWeekTableRow[];
    collapsed: { count: number; text: string } | null;
    flat: boolean;
    vacuous: boolean;
    vacuousNote: string | null;
    footer: string;
    historyNote: string | null;
    staleNote: string | null;
    tzNote: string | null;
    caption: string;
  };
  export type EnergyWeeksView =
    | { kind: "refreshing" }
    | { kind: "switching"; data: EnergyWeeksOk; weeks: number }
    | { kind: "data"; data: EnergyWeeksOk; dim: boolean; staleNote: string | null }
    | { kind: "error"; error: string };
  export type EnergyWeeksScheduler = {
    mount(): void;
    unmount(): void;
    requestLoad(): void;
    setWeeks(n: number): boolean;
    onHidden(): void;
    onVisible(): void;
    onOffline(): void;
    onOnline(): void;
    readonly disabled: boolean;
    readonly pending: number | null;
    readonly gen: number;
    readonly timer: unknown;
    readonly weeks: number;
    readonly live: number;
    readonly maxLive: number;
    readonly lastUrl: string | null;
  };

  export function dayNumber(ymd: unknown): number | null;
  export function isoWeekLabel(ymd: unknown): string | null;
  export function weekSpan(startYmd: string, endYmd: string): string | null;
  export function weekTick(label: unknown, prevLabel: unknown): string | null;
  export function clockChange(row: EnergyWeekRow): { hours: number | null } | null;
  export function catchEnergyWeeks(e: unknown, responded: boolean): string;
  export function mapEnergyWeeksHttp(status: number, detail?: unknown): { ok: false; error: string };
  export function parseWeeks(values: unknown): number | null;
  export function normalizeEnergyWeeks(body: unknown, requested: number): EnergyWeeksResult;
  export function leadingGap(view: EnergyWeeksOk): number;
  export function energyWeeksLines(view: EnergyWeeksResult | null | undefined): EnergyWeeksLines | null;
  export function createEnergyWeeksScheduler(opts: {
    hidden: () => boolean;
    onLine: () => boolean;
    now: () => number;
    setView: (v: EnergyWeeksView) => void;
    fetch: (url: string, init: RequestInit) => Promise<Response>;
    setTimeout: (fn: () => void, ms: number) => unknown;
    clearTimeout: (handle: unknown) => void;
    removeListeners?: () => void;
    onGen?: (g: number) => void;
  }): EnergyWeeksScheduler;
}
