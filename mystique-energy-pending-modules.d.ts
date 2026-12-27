/** v1.135: read-only Mystique energy pending candidate (lib/mystique-energy-pending.mjs). */
declare module "@/lib/mystique-energy-pending.mjs" {
  export const MYSTIQUE_PENDING_POLL_MS: number;
  export const OPACITY_KEPT: number;
  export const C_PRIMARY: string;
  export const C_MUTED: string;
  export const C_SUBTLE: string;
  export const PREFIX: string;
  export const SEP: string;
  export const DASH: string;
  export const TOP_KEYS: string[];
  export const DIRECTIONS: string[];
  export const CANDIDATE_NULLABLE_WHEN_IDLE: string[];
  export const FOOTER: string;

  export type MystiqueEnergyPendingDirection = "up" | "down" | "flat";
  export type MystiqueEnergyPendingData = {
    schema_version: 1;
    pending: boolean;
    meter_masked: boolean;
    accepted_last_wh: number | null;
    base_wh: number | null;
    latest_wh: number | null;
    delta_from_accepted_wh: number | null;
    direction: MystiqueEnergyPendingDirection | null;
    count: number;
    confirm_min_count: number;
    confirm_min_span_s: number;
    carry_over_s: number;
    first_t: number | null;
    last_t: number | null;
    span_s: number | null;
    age_s: number | null;
    idle_s: number | null;
    confirm_span_remaining_s: number | null;
    expire_remaining_s: number | null;
    expired: boolean;
  };
  export type MystiqueEnergyPendingNorm =
    | { ok: true; data: MystiqueEnergyPendingData }
    | { ok: false };
  export type MystiqueEnergyPendingErrKind =
    | "bad_reply"
    | "unauthorized"
    | "notfound"
    | "token"
    | "waiting"
    | "offline";
  export type MystiqueEnergyPendingResult =
    | { ok: true; data: MystiqueEnergyPendingData }
    | { ok: false; kind: MystiqueEnergyPendingErrKind; detail: string };
  export type MystiqueEnergyPendingState = {
    data: MystiqueEnergyPendingData | null;
    err: { kind: string; detail: string } | null;
    kept: boolean;
    updatedAt: number | null;
    seen: boolean;
  };
  export type MystiqueEnergyPendingRow = {
    label: string;
    value: string;
  };
  export type MystiqueEnergyPendingView = {
    summary: string;
    rows: MystiqueEnergyPendingRow[];
    footer: string;
    kept: boolean;
    loading: boolean;
    error: { kind: string; detail: string } | null;
    opacity: number;
    data: MystiqueEnergyPendingData | null;
    pending: boolean;
  };

  export function exactKeys(v: unknown, keys: string[]): boolean;
  export function normalizeMystiqueEnergyPending(raw: unknown): MystiqueEnergyPendingNorm;
  export function mapMystiqueEnergyPendingHttp(status: number, body: unknown): MystiqueEnergyPendingResult;
  export function catchMystiqueEnergyPending(err: unknown): MystiqueEnergyPendingResult;
  export function createMystiqueEnergyPendingState(): MystiqueEnergyPendingState;
  export function stepMystiqueEnergyPending(
    prev: MystiqueEnergyPendingState | null,
    input: unknown,
    now?: number,
  ): MystiqueEnergyPendingState;
  export function buildMystiqueEnergyPendingView(state: MystiqueEnergyPendingState | null): MystiqueEnergyPendingView;
  export function createMystiqueEnergyPendingController(opts: {
    fetchFn: () => Promise<unknown>;
    onView: (view: MystiqueEnergyPendingView, state: MystiqueEnergyPendingState) => void;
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
    getState: () => MystiqueEnergyPendingState;
  };
}
