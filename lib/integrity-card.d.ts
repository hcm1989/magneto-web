declare module "@/lib/ingest-reason.mjs" {
  export const INGEST_REASONS: readonly [
    "token_unset",
    "timeout",
    "unreachable",
    "unauthorized",
    "not_found",
    "http_error",
    "bad_json",
    "bad_payload",
  ];
  export type IngestFailReason = (typeof INGEST_REASONS)[number];
  export function ingestFailReason(e: unknown, responded?: boolean): IngestFailReason;
  export function ingestFailure(
    reason: IngestFailReason,
    status?: number,
  ): { ok: false; error: string; status?: number; reason: IngestFailReason };
}

declare module "@/lib/integrity-card.mjs" {
  export const INTEGRITY_POLL_MS: number;
  export const KEEP_FAILS: number;
  export const C_GREEN: string;
  export const C_AMBER: string;
  export const C_MUTED: string;
  export const C_NUM: string;
  export const OPACITY_GREYED: number;
  export const TITLE: string;
  export const INTEGRITY_REASONS: readonly string[];
  export type IntegrityCell = { label: string; text: string; amber: boolean };
  export type IntegrityLine = { text: string; amber: boolean; muted: boolean };
  export type IntegrityView = {
    kind: "clean" | "empty" | "events" | "partial";
    tick: "CLEAN" | "EVENTS" | "PARTIAL";
    cells: IntegrityCell[];
    lines: IntegrityLine[];
    footer: string;
  };
  export type IntegrityState = {
    data: IntegrityView | null;
    error: string | null;
    fails: number;
    seen: boolean;
    kind: string | null;
  };
  export type IntegrityCard = {
    title: string;
    tick: string;
    tickColor: string;
    cells: IntegrityCell[];
    lines: IntegrityLine[];
    footer: string;
    error: string | null;
    loading: boolean;
    loadingText: string;
    empty: boolean;
    greyed: boolean;
    stateKey: string;
    aria: string;
  };
  export function normalizeIntegrity(body: unknown): IntegrityView;
  export function createIntegrityState(): IntegrityState;
  export function stepIntegrity(prev: IntegrityState | null, input: unknown): IntegrityState;
  export function buildIntegrityCard(state: IntegrityState | null): IntegrityCard;
  export function createIntegrityController(opts: {
    fetchFn: () => Promise<unknown>;
    onCard: (card: IntegrityCard, state: IntegrityState) => void;
    doc?: Document | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
  }): { start: () => Promise<void>; stop: () => void; getState: () => IntegrityState };
}
