/** v1.138: read-only load-shed dry-run active would-shed set (lib/loadshed-dryrun-active.mjs). */
declare module "@/lib/loadshed-dryrun-active.mjs" {
  export const LOADSHED_ACTIVE_POLL_MS: number;
  export const OPACITY_KEPT: number;
  export const C_PRIMARY: string;
  export const C_MUTED: string;
  export const C_SUBTLE: string;
  export const PREFIX: string;
  export const SEP: string;
  export const DASH: string;
  export const TOP_KEYS: string[];
  export const ENTRY_KEYS: string[];
  export const BLOCK_KEYS: string[];
  export const BLOCKER_ORDER: string[];
  export const MODES: string[];
  export const CONFIG_ERRORS: string[];
  export const FOOTER: string;

  export type LoadshedDryrunActiveEntry = {
    shed_seq: number;
    shed_order: number;
    slot: number;
    k: string;
    label: string;
    min_off_s: number;
    min_on_s: number;
    shed_at: number;
    dwell_s: number;
    min_off_remaining_s: number;
    min_off_met: boolean;
    next_restore: boolean;
  };
  export type LoadshedDryrunActiveBlock = {
    k: string;
    shed_order: number;
    restored_at: number;
    since_restore_s: number;
    min_on_s: number;
    min_on_remaining_s: number;
  };
  export type LoadshedDryrunActiveData = {
    schema_version: 1;
    mode: "off" | "dryrun";
    config_error: "bad_mode" | "bad_table" | null;
    table_n: number;
    gate: string;
    held_reason: string | null;
    dryrun: true;
    as_of: number;
    active_n: number;
    settle_s: number;
    restore_cooldown_s: number;
    clear_hold_s: number;
    max_gap_s: number;
    last_shed_age_s: number | null;
    last_restore_age_s: number | null;
    next_restore_k: string | null;
    restore_blockers: string[];
    restore_ready: boolean;
    min_on_blocked: LoadshedDryrunActiveBlock[];
    active: LoadshedDryrunActiveEntry[];
  };
  export type LoadshedDryrunActiveNorm =
    | { ok: true; data: LoadshedDryrunActiveData }
    | { ok: false };
  export type LoadshedDryrunActiveErrKind =
    | "bad_reply"
    | "unauthorized"
    | "notfound"
    | "token"
    | "waiting"
    | "offline";
  export type LoadshedDryrunActiveResult =
    | { ok: true; data: LoadshedDryrunActiveData }
    | { ok: false; kind: LoadshedDryrunActiveErrKind; detail: string };
  export type LoadshedDryrunActiveState = {
    data: LoadshedDryrunActiveData | null;
    err: { kind: string; detail: string } | null;
    kept: boolean;
    updatedAt: number | null;
    seen: boolean;
  };
  export type LoadshedDryrunActiveRow = {
    label: string;
    value: string;
  };
  export type LoadshedDryrunActiveTableRow = {
    shed_seq: number;
    shed_order: number;
    slot: number;
    k: string;
    label: string;
    dwell: string;
    min_off: string;
    min_off_remaining: string;
    min_off_met: string;
    next_restore: string;
  };
  export type LoadshedDryrunActiveView = {
    summary: string;
    rows: LoadshedDryrunActiveRow[];
    table: LoadshedDryrunActiveTableRow[];
    minOn: string[];
    emptyNote: string;
    footer: string;
    kept: boolean;
    loading: boolean;
    error: { kind: string; detail: string } | null;
    opacity: number;
    data: LoadshedDryrunActiveData | null;
    activeN: number;
  };

  export function exactKeys(v: unknown, keys: string[]): boolean;
  export function normalizeLoadshedDryrunActive(raw: unknown): LoadshedDryrunActiveNorm;
  export function mapLoadshedDryrunActiveHttp(status: number, body: unknown): LoadshedDryrunActiveResult;
  export function catchLoadshedDryrunActive(err: unknown): LoadshedDryrunActiveResult;
  export function createLoadshedDryrunActiveState(): LoadshedDryrunActiveState;
  export function stepLoadshedDryrunActive(
    prev: LoadshedDryrunActiveState | null,
    input: unknown,
    now?: number,
  ): LoadshedDryrunActiveState;
  export function buildLoadshedDryrunActiveView(state: LoadshedDryrunActiveState | null): LoadshedDryrunActiveView;
  export function createLoadshedDryrunActiveController(opts: {
    fetchFn: () => Promise<unknown>;
    onView: (view: LoadshedDryrunActiveView, state: LoadshedDryrunActiveState) => void;
    doc?: {
      hidden?: boolean;
      visibilityState?: string;
      addEventListener: (t: string, fn: () => void) => void;
      removeEventListener: (t: string, fn: () => void) => void;
    } | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
    nowFn?: () => number;
  }): {
    start: () => Promise<void>;
    stop: () => void;
    getState: () => LoadshedDryrunActiveState;
  };
}
