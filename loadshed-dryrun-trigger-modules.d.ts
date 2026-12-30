/** v1.144: read-only load-shed dry-run trigger progress (lib/loadshed-dryrun-trigger.mjs). */
declare module "@/lib/loadshed-dryrun-trigger.mjs" {
  export const TRIGGER_POLL_MS: number;
  export const CLIENT_TIMEOUT_MS: number;
  export const OPACITY_KEPT: number;
  export const C_PRIMARY: string;
  export const C_MUTED: string;
  export const C_SUBTLE: string;
  export const PREFIX: string;
  export const SEP: string;
  export const DASH: string;
  export const TOP_KEYS: string[];
  export const RUN_KEYS: string[];
  export const FLAP_KEYS: string[];
  export const MODES: string[];
  export const CONFIG_ERRORS: string[];
  export const GATES: string[];
  export const HELD_REASONS: string[];
  export const GATE_WORDS: Record<string, string>;
  export const FOOTER: string;

  export type LoadshedDryrunTriggerRun = {
    active: boolean;
    started_at: number | null;
    held_s: number | null;
    remaining_s: number | null;
    met: boolean;
  };
  export type LoadshedDryrunTriggerFlap = {
    sheds_last_hour: number;
    max_sheds_per_hour: number;
    window_s: number;
    remaining_slots: number;
    capped: boolean;
    oldest_counted_age_s: number | null;
    next_slot_free_in_s: number | null;
    next_slot_free_at: number | null;
  };
  export type LoadshedDryrunTriggerData = {
    schema_version: 1;
    mode: "off" | "dryrun";
    config_error: "bad_mode" | "bad_table" | null;
    table_n: number;
    gate: string;
    held_reason: string | null;
    dryrun: true;
    as_of: number;
    warn_w: number;
    clear_w: number;
    hold_s: number;
    clear_hold_s: number;
    max_gap_s: number;
    last_w: number | null;
    last_sample_age_s: number | null;
    sample_gap_broken: boolean;
    raised: boolean;
    warn_run: LoadshedDryrunTriggerRun;
    clear_run: LoadshedDryrunTriggerRun;
    flap: LoadshedDryrunTriggerFlap;
  };
  export type LoadshedDryrunTriggerErrKind =
    | "bad_reply"
    | "unauthorized"
    | "notfound"
    | "token"
    | "waiting"
    | "timeout"
    | "offline";
  export type LoadshedDryrunTriggerResult =
    | { ok: true; data: LoadshedDryrunTriggerData }
    | { ok: false; kind: LoadshedDryrunTriggerErrKind; detail: string };
  export type LoadshedDryrunTriggerState = {
    data: LoadshedDryrunTriggerData | null;
    err: { kind: string; detail: string } | null;
    kept: boolean;
    updatedAt: number | null;
    seen: boolean;
  };
  export type LoadshedDryrunTriggerView = {
    summary: string;
    rows: { label: string; value: string }[];
    notes: string[];
    footer: string;
    kept: boolean;
    loading: boolean;
    error: { kind: string; detail: string } | null;
    opacity: number;
    data: LoadshedDryrunTriggerData | null;
    progress: { warn: number | null; clear: number | null };
    gate: string | null;
  };

  export function exactKeys(v: unknown, keys: string[]): boolean;
  export function progressOf(d: LoadshedDryrunTriggerData | null): { warn: number | null; clear: number | null };
  export function normalizeLoadshedDryrunTrigger(raw: unknown): { ok: true; data: LoadshedDryrunTriggerData } | { ok: false };
  export function mapLoadshedDryrunTriggerHttp(status: number, body: unknown): LoadshedDryrunTriggerResult;
  export function catchLoadshedDryrunTrigger(err: unknown): LoadshedDryrunTriggerResult;
  export function createLoadshedDryrunTriggerState(): LoadshedDryrunTriggerState;
  export function stepLoadshedDryrunTrigger(prev: LoadshedDryrunTriggerState | null, input: unknown, now?: number): LoadshedDryrunTriggerState;
  export function buildLoadshedDryrunTriggerView(state: LoadshedDryrunTriggerState | null): LoadshedDryrunTriggerView;
  export function createLoadshedDryrunTriggerController(opts: {
    fetchFn: () => Promise<unknown>;
    onView: (view: LoadshedDryrunTriggerView, state: LoadshedDryrunTriggerState) => void;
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
    getState: () => LoadshedDryrunTriggerState;
  };
}
