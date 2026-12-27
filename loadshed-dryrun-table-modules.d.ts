/** v1.132: read-only load-shed dry-run priority table (lib/loadshed-dryrun-table.mjs). */
declare module "@/lib/loadshed-dryrun-table.mjs" {
  export const LOADSHED_TABLE_POLL_MS: number;
  export const OPACITY_KEPT: number;
  export const C_PRIMARY: string;
  export const C_MUTED: string;
  export const C_SUBTLE: string;
  export const PREFIX: string;
  export const SEP: string;
  export const DASH: string;
  export const TOP_KEYS: string[];
  export const ENTRY_KEYS: string[];
  export const FOOTER: string;

  export type LoadshedDryrunTableEntry = {
    shed_order: number;
    slot: number;
    k: string;
    label: string;
    min_off_s: number;
    min_on_s: number;
  };
  export type LoadshedDryrunTableData = {
    mode: "off" | "dryrun";
    config_error: string | null;
    table_n: number;
    held_reason: string | null;
    dryrun: true;
    entries: LoadshedDryrunTableEntry[];
  };
  export type LoadshedDryrunTableNorm =
    | { ok: true; data: LoadshedDryrunTableData }
    | { ok: false };
  export type LoadshedDryrunTableErrKind =
    | "bad_reply"
    | "unauthorized"
    | "notfound"
    | "token"
    | "waiting"
    | "offline";
  export type LoadshedDryrunTableResult =
    | { ok: true; data: LoadshedDryrunTableData }
    | { ok: false; kind: LoadshedDryrunTableErrKind; detail: string };
  export type LoadshedDryrunTableState = {
    data: LoadshedDryrunTableData | null;
    err: { kind: string; detail: string } | null;
    kept: boolean;
    updatedAt: number | null;
    seen: boolean;
  };
  export type LoadshedDryrunTableRow = {
    shed_order: number;
    slot: number;
    relay: string;
    label: string;
    min_off: string;
    min_on: string;
  };
  export type LoadshedDryrunTableView = {
    summary: string;
    detail: string;
    emptyNote: string;
    footer: string;
    rows: LoadshedDryrunTableRow[];
    kept: boolean;
    loading: boolean;
    error: { kind: string; detail: string } | null;
    opacity: number;
    data: LoadshedDryrunTableData | null;
  };

  export function exactKeys(v: unknown, keys: string[]): boolean;
  export function normalizeLoadshedDryrunTable(raw: unknown): LoadshedDryrunTableNorm;
  export function mapLoadshedDryrunTableHttp(status: number, body: unknown): LoadshedDryrunTableResult;
  export function catchLoadshedDryrunTable(err: unknown): LoadshedDryrunTableResult;
  export function createLoadshedTableState(): LoadshedDryrunTableState;
  export function stepLoadshedTable(
    prev: LoadshedDryrunTableState | null,
    input: unknown,
    now?: number,
  ): LoadshedDryrunTableState;
  export function buildLoadshedTableView(state: LoadshedDryrunTableState | null): LoadshedDryrunTableView;
  export function createLoadshedTableController(opts: {
    fetchFn: () => Promise<unknown>;
    onView: (view: LoadshedDryrunTableView, state: LoadshedDryrunTableState) => void;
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
    getState: () => LoadshedDryrunTableState;
  };
}
