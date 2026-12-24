/** v1.117: Sabretooth LED mode card (lib/led-mode.mjs). */
declare module "@/lib/led-mode.mjs" {
  export const LED_MODE_POLL_MS: number;
  export const STRIP_IDS: string[];
  export const STRIP_LABELS: { "asteroid-m": string; outdoor: string };
  export const MODES: string[];
  export const C_NUM: string;
  export const C_ACCENT: string;
  export const C_MUTED: string;
  export const C_GREY: string;
  export const C_AMBER: string;
  export const OPACITY_STALE: number;
  export const TITLE: string;
  export const CAPTION: string;
  export const SRC_LIVE: string;
  export const SRC_RETAINED: string;
  export const STALE_NOTE: string;
  export const NEVER: string;
  export const LOADING: string;
  export const LABEL: string;
  export const UNAUTH: string;
  export const TOKEN_UNSET: string;
  export const E_OLD_API: string;
  export const E_BAD: string;
  export const E_SCHEMA: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const BANNER_LINK: string;
  export const BANNER_OFFLINE: string;
  export const BANNER_UNKNOWN: string;
  export const TOP_KEYS: string[];
  export const STRIP_KEYS: string[];

  export type LedModeStrip = {
    id: "asteroid-m" | "outdoor";
    mode: "solid" | "christmas" | "unknown";
    last_seen_t: number | null;
    age_s: number | null;
    from_retained: boolean;
    stale: boolean;
    rejects: number;
  };
  export type LedModeBody = {
    schema_version: 1;
    status: "online" | "offline" | null;
    status_link_down: boolean;
    strips: [LedModeStrip, LedModeStrip];
  };
  export type LedModeNorm = { ok: true; body: LedModeBody } | { ok: false; code: number; error: string };
  export type LedModeResult =
    | { ok: true; body: LedModeBody }
    | { ok: false; code: number; error?: string; kind?: "token_unset" };
  export type LedModeState = {
    data: LedModeBody | null;
    error: string | null;
    code: number | null;
    seen: boolean;
    updated: string | null;
  };
  export type LedModeRow = {
    id: "asteroid-m" | "outdoor";
    label: string;
    mode: string;
    word: string;
    sub: string;
    color: string;
    stale: boolean;
    dim: boolean;
    rejects: number;
    aria: string;
  };
  export type LedModeCard = {
    title: string;
    caption: string;
    stateKey: "loading" | "ok" | "ok-stale" | "link-down" | "offline" | "status-unknown" | "kept" | "error";
    banner: { text: string; tone: "amber" | "muted" } | null;
    rows: LedModeRow[];
    empty: boolean;
    dim: boolean;
    updated: string | null;
    aria: string;
    error: string | null;
  };

  export function exactKeys(v: unknown, keys: string[]): boolean;
  export function normalizeLedMode(body: unknown): LedModeNorm;
  export function pickLedMode(body: LedModeBody): LedModeBody;
  export function mapLedModeHttp(status: number, detail?: unknown): LedModeResult;
  export function catchLedMode(e: unknown, responded: boolean): string;
  export function safeError(input: unknown): string;
  export function fmtAge(s: unknown): string | null;
  export function fmtHms(ms: unknown): string | null;
  export function createLedModeState(): LedModeState;
  export function stepLedMode(prev: LedModeState | null, input: unknown): LedModeState;
  export function buildLedModeCard(state: LedModeState | null): LedModeCard;
  export function createLedModeController(opts: {
    fetchFn: () => Promise<unknown>;
    onCard: (card: LedModeCard, state: LedModeState) => void;
    doc?: { hidden: boolean; addEventListener: (t: string, fn: () => void) => void; removeEventListener: (t: string, fn: () => void) => void } | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
    nowMsFn?: () => number;
  }): {
    start: () => Promise<void>;
    stop: () => void;
    getState: () => LedModeState;
  };
}
