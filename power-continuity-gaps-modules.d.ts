/** v1.123: Mystique power continuity gaps card (lib/power-continuity-gaps.mjs). */
declare module "@/lib/power-continuity-gaps.mjs" {
  export const GAPS_POLL_MS: number;
  export const CLIENT_TIMEOUT_MS: number;
  export const WINDOW_DEFAULT: number;
  export const WINDOW_MIN: number;
  export const WINDOW_MAX: number;
  export const LIMIT_DEFAULT: number;
  export const LIMIT_MIN: number;
  export const LIMIT_MAX: number;
  export const PARAM_RE: RegExp;
  export const LISBON: string;
  export const LISBON_LABEL: string;
  export const SOURCE: string;
  export const ORDER: string;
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
  export const WAITING: string;
  export const EMPTY_WINDOW: string;
  export const UNAUTH: string;
  export const TOKEN_UNSET: string;
  export const E_OLD_API: string;
  export const E_BAD: string;
  export const E_SCHEMA: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const E_422: string;
  export const VALID_KINDS: string[];
  export const WINDOW_PRESETS: { id: string; windowS: number; text: string }[];
  export const LIMIT_PRESETS: { id: string; limit: number; text: string }[];
  export const TOP_KEYS: string[];
  export const COUNTER_KEYS: string[];
  export const API_MQTT_KEYS: string[];
  export const WINDOW_KEYS: string[];
  export const SESSION_KEYS: string[];
  export const RING_KEYS: string[];
  export const ITEM_KEYS: string[];

  export type GapsItem = {
    seq: number;
    kind: "api_gap" | "disconnect" | "gap";
    start: string;
    end: string;
    t0: number;
    t1: number;
    dur_s: number;
    start_age_s: number;
    open: boolean;
  };
  export type GapsBody = {
    schema_version: 1;
    source: "magneto-api live receive of power_w";
    topic: string;
    as_of: string;
    as_of_t: number;
    gap_threshold_s: number;
    window_s: number;
    limit: number;
    counter: {
      boot_t: number;
      start: string;
      uptime_s: number;
      memory_only: true;
      reset_on_restart: true;
    };
    api_mqtt: { link: "up" | "down"; down_for_s: number | null; grace_s: number };
    window: {
      window_s: number;
      coverage_start: number;
      covered_s: number;
      complete: boolean;
      samples: number;
      online_s: number;
      gap_s: number;
      api_gaps: number;
      api_gap_s: number;
      disconnects: number;
      sessions: {
        complete: number;
        open: number;
        last_s: number | null;
        min_s: number | null;
        median_s: number | null;
        max_s: number | null;
      };
      max_gap_s: number;
    };
    ring: { cap: number; kept: number; history_window_s: number; truncated: boolean };
    total_gaps: number;
    returned: number;
    truncated: boolean;
    limit_truncated: boolean;
    ring_truncated: boolean;
    order: "newest_first";
    gaps: GapsItem[];
  };
  export type GapsNorm = { ok: true; body: GapsBody } | { ok: false; code: number; error: string };
  export type ContinuityGapsResult =
    | { ok: true; body: GapsBody }
    | { ok: false; code: number; error?: string; kind?: "token_unset" };
  export type GapsState = {
    data: GapsBody | null;
    error: string | null;
    code: number | null;
    seen: boolean;
    windowS: number;
    limit: number;
    kept: boolean;
  };
  export type GapsBadge = { id: string; text: string };
  export type GapsRow = { seq: number; kind: string; open: boolean; text: string; aria: string };
  export type GapsCard = {
    title: string;
    caption: string;
    windowS: number;
    limit: number;
    windows: { id: string; windowS: number; text: string; pressed: boolean }[];
    limits: { id: string; limit: number; text: string; pressed: boolean }[];
    badges: GapsBadge[];
    summary: string | null;
    rows: GapsRow[];
    message: string | null;
    error: string | null;
    kept: boolean;
    dim: boolean;
    loading: boolean;
    empty: boolean;
    waiting: boolean;
    stateKey: string;
    aria: string;
  };

  export function exactKeys(v: unknown, keys: string[]): boolean;
  export function parseGapsParams(windowVals: unknown, limitVals: unknown): { windowS: number; limit: number } | null;
  export function normalizeContinuityGaps(body: unknown, expectedWindowS?: number, expectedLimit?: number): GapsNorm;
  export function pickContinuityGaps(body: GapsBody): GapsBody;
  export function mapGapsHttp(status: number, detail?: unknown): ContinuityGapsResult;
  export function catchGaps(e: unknown, responded: boolean): string;
  export function safeError(input: unknown): string;
  export function lisbonStamp(epochS: unknown): string | null;
  export function createGapsState(): GapsState;
  export function clearGapsQuery(prev: GapsState | null, windowS: number, limit: number): GapsState;
  export function stepGaps(prev: GapsState | null, input: unknown): GapsState;
  export function buildGapsCard(state: GapsState | null): GapsCard;
  export function createGapsPoller(opts: {
    fetchFn: (windowS: number, limit: number, signal: AbortSignal) => Promise<unknown>;
    onCard: (card: GapsCard, state: GapsState) => void;
    doc?: { hidden: boolean; addEventListener: (t: string, fn: () => void) => void; removeEventListener: (t: string, fn: () => void) => void } | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
  }): {
    start: () => Promise<void>;
    stop: () => void;
    selectWindow: (windowS: number) => Promise<void> | undefined;
    selectLimit: (limit: number) => Promise<void> | undefined;
    getState: () => GapsState;
    readonly gen: number;
  };
}
