/** v1.141: Sabretooth link-health sessions disclosure (lib/link-health-sessions.mjs). */
declare module "@/lib/link-health-sessions.mjs" {
  export const SESSIONS_POLL_MS: number;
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
  export const SCHEMA_VERSION: number;
  export const C_PRIMARY: string;
  export const C_MUTED: string;
  export const C_SUBTLE: string;
  export const OPACITY_KEPT: number;
  export const PREFIX: string;
  export const SEP: string;
  export const DASH: string;
  export const LOADING: string;
  export const LABEL: string;
  export const WAITING: string;
  export const EMPTY_WINDOW: string;
  export const FOOTER: string;
  export const UNAUTH: string;
  export const TOKEN_UNSET: string;
  export const E_OLD_API: string;
  export const E_BAD: string;
  export const E_SCHEMA: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const E_422: string;
  export const STATES: string[];
  export const REASONS: string[];
  export const TOP_KEYS: string[];
  export const SUMMARY_KEYS: string[];
  export const ITEM_KEYS: string[];
  export const OPEN_KEYS: string[];
  export const COUNTER_KEYS: string[];
  export const API_MQTT_KEYS: string[];

  export type LinkHealthSessionsItem = {
    seq: number;
    started_at: string;
    started_t: number;
    ended_at: string;
    ended_t: number;
    duration_s: number;
    ended_age_s: number;
  };
  export type LinkHealthSessionsOpen = {
    started_at: string;
    started_t: number;
    elapsed_s: number;
  };
  export type LinkHealthSessionsBody = {
    schema_version: 1;
    source: "sabretooth_link_sessions";
    topic: string;
    as_of: string;
    as_of_t: number;
    state: "online" | "offline" | "stale" | "unknown";
    stale_reason: null | "never_seen" | "api_mqtt_link_down" | "not_seen_since_reconnect";
    window_s: number;
    limit: number;
    covered_s: number;
    complete: boolean;
    total_sessions: number;
    returned: number;
    truncated: boolean;
    order: "newest_first";
    summary: {
      complete: number;
      last_s: number | null;
      min_s: number | null;
      median_s: number | null;
      max_s: number | null;
    };
    open_session: LinkHealthSessionsOpen | null;
    counter: {
      boot_t: number;
      start: string;
      uptime_s: number;
      first_status_at: string | null;
      memory_only: true;
      reset_on_restart: true;
    };
    api_mqtt: { link: "up" | "down"; down_for_s: number | null; grace_s: number; disconnects_total: number };
    sessions: LinkHealthSessionsItem[];
  };
  export type LinkHealthSessionsNorm = { ok: true; body: LinkHealthSessionsBody } | { ok: false; code: number; error: string };
  export type LinkHealthSessionsResult =
    | { ok: true; body: LinkHealthSessionsBody }
    | { ok: false; code: number; error?: string; kind?: "token_unset" };
  export type LinkHealthSessionsState = {
    data: LinkHealthSessionsBody | null;
    error: string | null;
    code: number | null;
    seen: boolean;
    windowS: number;
    limit: number;
    kept: boolean;
  };
  export type LinkHealthSessionsRow = { label: string; value: string };
  export type LinkHealthSessionsTableRow = {
    seq: number;
    started: string;
    ended: string;
    duration: string;
    age: string;
  };
  export type LinkHealthSessionsView = {
    summary: string;
    rows: LinkHealthSessionsRow[];
    table: LinkHealthSessionsTableRow[];
    emptyNote: string;
    footer: string;
    kept: boolean;
    dim: boolean;
    loading: boolean;
    error: string | null;
    opacity: number;
    data: LinkHealthSessionsBody | null;
  };

  export function exactKeys(v: unknown, keys: string[]): boolean;
  export function parseSessionsParams(windowVals: unknown, limitVals: unknown): { windowS: number; limit: number } | null;
  export function normalizeLinkHealthSessions(raw: unknown, wantWindowS?: number, wantLimit?: number): LinkHealthSessionsNorm;
  export function pickLinkHealthSessions(body: LinkHealthSessionsBody): LinkHealthSessionsBody;
  export function mapLinkHealthSessionsHttp(status: number): LinkHealthSessionsResult;
  export function catchLinkHealthSessions(err: unknown, hasResponse: boolean): string;
  export function safeError(input: unknown): string;
  export function lisbonStamp(epochS: unknown): string | null;
  export function fmtDur(s: unknown): string;
  export function fmtSessDur(s: unknown): string;
  export function createLinkHealthSessionsState(): LinkHealthSessionsState;
  export function stepLinkHealthSessions(prev: LinkHealthSessionsState | null, input: unknown): LinkHealthSessionsState;
  export function buildLinkHealthSessionsView(state: LinkHealthSessionsState | null): LinkHealthSessionsView;
  export function createLinkHealthSessionsController(opts: {
    fetchFn: (signal: AbortSignal) => Promise<unknown>;
    onView: (view: LinkHealthSessionsView, state: LinkHealthSessionsState) => void;
    doc?: {
      hidden?: boolean;
      visibilityState?: string;
      addEventListener: (t: string, fn: () => void) => void;
      removeEventListener: (t: string, fn: () => void) => void;
    } | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
  }): {
    start: () => Promise<void>;
    stop: () => void;
    getState: () => LinkHealthSessionsState;
    readonly seq: number;
  };
}
