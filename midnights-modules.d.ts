declare module "@/lib/midnights.mjs" {
  export const MIDNIGHTS_POLL_MS: number;
  export const KEEP_FAILS: number;
  export const DAYS: number;
  export const RECENT_N: number;
  export const C_GREEN: string;
  export const C_NUM: string;
  export const C_MUTED: string;
  export const C_GREY: string;
  export const OPACITY_STALE: number;
  export const TITLE: string;
  export const CAPTION: string;
  export const TOOLTIP: string;
  export const LOADING: string;
  export const UNAUTH: string;
  export const E_OLD_API: string;
  export const E_BAD: string;
  export const E_SCHEMA: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const E_WAIT: string;
  export const E_TZ: string;
  export const LABEL: string;

  export type MidnightsRow = { date: string; wh: number | null; t: string | null; late: boolean | null };
  export type MidnightsView = {
    today: string;
    asOf: string;
    requested: number;
    stored: { count: number; first: string; last: string };
    rows: MidnightsRow[];
    totals: { present: number; missing: number; late: number };
  };
  export type MidnightsError = { ok: false; code: number; error: string };
  export type MidnightsNorm = { ok: true; view: MidnightsView } | MidnightsError;
  /** What the proxy returns: the consumed keys only, a code with no text, or a fixed error. */
  export type MidnightsResult =
    | { ok: true; body: Record<string, unknown> }
    | { ok: false; code: number; error?: string; kind?: "token_unset" };
  export type MidnightsState = {
    data: MidnightsView | null;
    error: string | null;
    code: number | null;
    fails: number;
    seen: boolean;
    acceptedMono: number | null;
    acceptedWall: number | null;
    everGood: boolean;
  };
  export type MidnightsDisplayRow = {
    key: string;
    label: string;
    value: string;
    note: string | null;
    muted: boolean;
    title: string;
    aria: string;
  };
  export type MidnightsCard = {
    title: string;
    stateKey: "loading" | "ok" | "empty" | "waiting" | "error" | "unauth" | "kept";
    greyed: boolean;
    tone: "green" | "grey";
    pill: string | null;
    recent: MidnightsDisplayRow[];
    older: MidnightsDisplayRow[];
    olderLabel: string | null;
    message: string | null;
    footer: string | null;
    stored: string | null;
    kept: string | null;
    lastGood: string | null;
    caption: string;
    tooltip: string;
    aria: string;
  };
  export type MidnightsClock = { mono: number; wall: number };

  export function fmtKwh1(wh: number): string;
  export function fmtKwh3(wh: number): string;
  export function dayLabel(ymd: string): string | null;
  /** Non-2xx map for the server fetcher: 401 code only; 404 old API; 503 detail read only when one of two fixed strings. */
  export function mapMidnightsHttp(status: number, detail?: unknown): MidnightsResult;
  export function normalizeMidnights(body: unknown): MidnightsNorm;
  export function pickMidnights(body: Record<string, unknown>): Record<string, unknown>;
  /** Server catch -> timeout | bad payload (responded) | TOKEN_UNSET | unreachable. */
  export function catchMidnights(e: unknown, responded: boolean): string;
  export function safeError(input: unknown): string;
  export function createMidnightsState(): MidnightsState;
  export function stepMidnights(prev: MidnightsState | null, input: unknown, now?: MidnightsClock): MidnightsState;
  export function buildMidnightsCard(state: MidnightsState | null, nowMono?: number): MidnightsCard;
  export function toneColor(tone: string): string;
  export function createMidnightsController(opts: {
    fetchFn: () => Promise<unknown>;
    onCard: (card: MidnightsCard, state: MidnightsState) => void;
    doc?: Document | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
    nowFn?: () => MidnightsClock;
  }): { start: () => Promise<void>; stop: () => void; getState: () => MidnightsState };
}
