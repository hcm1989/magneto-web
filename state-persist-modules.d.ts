declare module "@/lib/state-persist.mjs" {
  export const STATE_PERSIST_POLL_MS: number;
  export const KEEP_FAILS: number;
  export const C_GREEN: string;
  export const C_AMBER: string;
  export const C_NUM: string;
  export const C_MUTED: string;
  export const C_GREY: string;
  export const OPACITY_STALE: number;
  export const TITLE: string;
  export const UNAUTH: string;
  export const OFF_LINE: string;
  export const FRESH_LINE: string;
  export const OLD_WRITE: string;
  export const RECOVERED: string;
  export const SKIP_TIP: string;
  export const E_OLD_API: string;
  export const E_BAD: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const TOOLTIP: string;
  export const LOADING: string;

  export type StatePersistErrorId = "permission" | "missing" | "notdir" | "os" | "other";
  export type StatePersistData = {
    ok: true;
    enabled: boolean;
    intervalS: number;
    writesOk: number;
    writesFailed: number;
    skipped: number;
    bytesLast: number | null;
    bytesTotal: number;
    lastWriteT: number | null;
    lastWriteAgeS: number | null;
    errorId: StatePersistErrorId | null;
    lastErrorT: number | null;
  };
  export type StatePersistError = { ok: false; code: number; error: string };
  export type StatePersistNorm = StatePersistData | StatePersistError;
  /** What the proxy returns: the 11 keys (last_error is a category id), a code with no text, or a fixed error. */
  export type StatePersistResult =
    | { ok: true; body: Record<string, unknown> }
    | { ok: false; code: number; error?: string; kind?: "token_unset" };
  export type StatePersistState = {
    data: StatePersistData | null;
    error: string | null;
    code: number | null;
    fails: number;
    seen: boolean;
    acceptedMono: number | null;
    acceptedWall: number | null;
    everGood: boolean;
  };
  export type StatePersistLine = { text: string; muted: boolean; title: string | null };
  export type StatePersistCard = {
    title: string;
    stateKey: "loading" | "ok" | "disabled" | "error" | "unauth" | "kept";
    greyed: boolean;
    tone: "green" | "amber" | "grey";
    pill: string | null;
    lines: StatePersistLine[];
    message: string | null;
    footer: string | null;
    lastGood: string | null;
    tooltip: string;
    aria: string;
  };
  export type StatePersistClock = { mono: number; wall: number };

  export function normalizeStatePersist(body: unknown): StatePersistNorm;
  export function pickStatePersist(body: Record<string, unknown>): Record<string, unknown>;
  /** Server catch → timeout | bad payload (responded) | TOKEN_UNSET | unreachable. */
  export function catchStatePersist(e: unknown, responded: boolean): string;
  export function safeError(input: unknown): string;
  export function createStatePersistState(): StatePersistState;
  export function stepStatePersist(prev: StatePersistState | null, input: unknown, now?: StatePersistClock): StatePersistState;
  export function buildStatePersistCard(state: StatePersistState | null, nowMono?: number): StatePersistCard;
  export function toneColor(tone: string): string;
  export function createStatePersistController(opts: {
    fetchFn: () => Promise<unknown>;
    onCard: (card: StatePersistCard, state: StatePersistState) => void;
    doc?: Document | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
    nowFn?: () => StatePersistClock;
  }): { start: () => Promise<void>; stop: () => void; getState: () => StatePersistState };
}
