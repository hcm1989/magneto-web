declare module "@/lib/offline.mjs" {
  export const OFFLINE_POLL_MS: number;
  export const RAISE_S: number;
  export const CLEAR_S: number;
  export const RAISE_POLLS: number;
  export const C_AMBER: string;
  export const C_MUTED: string;
  export const UNAVAILABLE: string;
  export const MYSTIQUE_LEAVES: string[];

  export type OfflineToken = { text: string; amber: boolean };
  export type OfflineLine = { tokens: OfflineToken[]; visible: boolean; text: string };
  export type DeviceState = { offline: boolean; streak: number; age: number | null };
  export type OfflineState = {
    mystique: DeviceState;
    sabretooth: DeviceState;
    unavailable: boolean;
    seen: boolean;
  };

  export function mystiqueAge(liveAges: unknown): number | null;
  export function sabretoothAge(liveAges: unknown): number | null;
  export function formatOfflineFor(ageS: number | null): string;
  export function createOfflineState(): OfflineState;
  export function stepOffline(state: OfflineState, input: unknown): OfflineState;
  export function buildOfflineLine(state: OfflineState): OfflineLine;
  export function bannerHostProps(line: { visible: boolean } | null | undefined): {
    role: "status";
    "aria-live": "polite";
    "aria-atomic": "true";
    "aria-label": string;
    "data-offline-banner": "1";
    "data-empty": "1" | undefined;
    style: import("react").CSSProperties;
  };
  export function createOfflineController(opts: {
    fetchFn: () => Promise<unknown>;
    onModel: (line: OfflineLine, state: OfflineState) => void;
    doc?: {
      hidden: boolean;
      addEventListener: (t: string, f: () => void) => void;
      removeEventListener: (t: string, f: () => void) => void;
    } | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
  }): {
    start(): Promise<void>;
    refresh(): Promise<void>;
    stop(): void;
    getState(): OfflineState;
  };
}

declare module "@/lib/peak.mjs" {
  export const PEAK_POLL_MS: number;
  export const DASH: string;
  export const C_MUTED: string;
  export const OPACITY_FRESH: number;
  export const OPACITY_MUTED: number;
  export function formatPeakW(w: unknown): string | null;
  export function buildPeakLine(
    result:
      | { ok: true; data: Record<string, unknown> }
      | { ok: false; error?: string }
      | null
      | undefined,
    opts?: { muted?: boolean },
  ): { text: string; title: string; dash: boolean; opacity: number };
}

declare module "@/lib/nearlimit.mjs" {
  export const CONTRACTED_VA: number;
  export const WARN_W: number;
  export const CLEAR_W: number;
  export const HOLD_S: number;
  export const CLEAR_HOLD_S: number;
  export const MAX_GAP_S: number;
  export const S_RAISE_POLLS: number;
  export const NEAR_POLL_MS: number;
  export const NEAR_WINDOW_S: number;
  export function createNearController(opts: {
    fetchFn: () => Promise<unknown>;
    onState: (st: NearState) => void;
    doc?: { hidden: boolean; addEventListener: Function; removeEventListener: Function };
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
  }): { start(): Promise<void>; refresh(): Promise<void>; stop(): void; getState(): NearState };
  export type NearState = {
    raised: boolean; by: "W" | "VA" | null; value: number | null; heldS: number | null;
    sStreak: number; sRaised: boolean;
  };
  export type NearToken = { text: string; amber: boolean };
  export function scanPower(samples: unknown, startRaised?: boolean): { raised: boolean; w: number | null; heldS: number | null };
  export function createNearState(): NearState;
  export function stepNear(prev: NearState | null, input: unknown): NearState;
  export function formatKilo(x: number): string;
  export function formatHeld(s: number): string;
  export function buildNearTokens(st: NearState | null): NearToken[];
  export function withNearLimit(
    line: { tokens: NearToken[] } | null, st: NearState | null, mystiqueOffline: boolean,
  ): { tokens: NearToken[]; visible: boolean; text: string };
}

declare module "@/lib/inputs.mjs" {
  export const INPUTS_POLL_MS: number;
  export const K_KEYS: string[];
  export const C_ON: string;
  export const C_MUTED: string;
  export const OPACITY_GREY: number;
  export const UNAVAILABLE: string;
  export type InputsToken = { text: string; on: boolean | null };
  export type InputsState = {
    leaves: Record<string, "ON" | "OFF" | null>;
    status: "online" | "offline" | null;
    linkDown: boolean;
    unavailable: boolean;
    seen: boolean;
  };
  export type InputsLine = { tokens: InputsToken[]; greyed: boolean; text: string; mode: string | null; title: string };
  export function onOff(v: unknown): "ON" | "OFF" | null;
  export function deriveMode(manual: unknown, auto: unknown): string;
  export function createInputsState(): InputsState;
  export function stepInputs(prev: InputsState | null, input: unknown): InputsState;
  export function buildInputsLine(state: InputsState | null): InputsLine;
  export function tokenColor(t: InputsToken): string;
  export function createInputsController(opts: {
    fetchFn: () => Promise<unknown>;
    onLine: (line: InputsLine, state: InputsState) => void;
    doc?: { hidden: boolean; addEventListener: Function; removeEventListener: Function };
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
  }): { start(): Promise<void>; refresh(): Promise<void>; stop(): void; getState(): InputsState };
}

declare module "@/lib/loadshed.mjs" {
  export const LOADSHED_POLL_MS: number;
  export const STALE_AFTER_MS: number;
  export const OFFLINE_AFTER_MS: number;
  export const RESTORE_SHOW_MS: number;
  export const FLAP_CAP: number;
  export const C_ON: string;
  export const C_MUTED: string;
  export const OPACITY_GREY: number;
  export const PREFIX: string;
  export const HELD_TEXT: Record<string, string>;
  export const ERR_TEXT: Record<string, string>;
  export type LoadshedToken = { text: string; on: boolean | null };
  export type LoadshedState = {
    seen: boolean;
    last: unknown;
    lastOkAt: number | null;
    err: string | null;
    restore: { ks: string[]; at: number; baseKey: string } | null;
  };
  export type LoadshedLine = { tokens: LoadshedToken[]; greyed: boolean; text: string; title: string };
  export function kLabel(k: unknown): string;
  export function fmtW(v: unknown): string;
  export function describe(b: unknown): { key: string; text: string; on: boolean | null };
  export function createLoadshedState(): LoadshedState;
  export function stepLoadshed(prev: LoadshedState | null, input: unknown, now: number): LoadshedState;
  export function buildLoadshedLine(state: LoadshedState | null, now: number): LoadshedLine;
  export function tokenColor(t: LoadshedToken): string;
  export function createLoadshedController(opts: {
    fetchFn: () => Promise<unknown>;
    onLine: (line: LoadshedLine, state: LoadshedState) => void;
    doc?: { hidden: boolean; addEventListener: Function; removeEventListener: Function };
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
    nowFn?: () => number;
  }): { start(): Promise<void>; stop(): void; getState(): LoadshedState };
}

declare module "@/lib/loadshed-summary.mjs" {
  export const SUMMARY_POLL_MS: number;
  export const KEEP_MS: number;
  export const OFFLINE_MS: number;
  export const C_ON: string;
  export const C_MUTED: string;
  export const OPACITY_GREY: number;
  export const PREFIX: string;
  export const REASONS: string[];
  export const ERR_TEXT: Record<string, string>;
  export type SummaryToken = { text: string; on: boolean | null };
  export type SummaryState = { seen: boolean; last: unknown; lastOkAt: number | null; err: string | null };
  export type SummaryLine = { tokens: SummaryToken[]; greyed: boolean; text: string; title: string };
  export function kLabel(k: unknown): string;
  export function fmtHeld(s: unknown): string | null;
  export function hhmm(at: unknown, withOffset: boolean): string | null;
  export const PARTIAL_GAP_S: number;
  export function todayGap(d: unknown, elapsed: unknown): number | null;
  export function describe(b: unknown): { text: string; on: boolean | null; title: string };
  export function createSummaryState(): SummaryState;
  export function stepSummary(prev: SummaryState | null, input: unknown, now: number): SummaryState;
  export function buildSummaryLine(state: SummaryState | null, now: number): SummaryLine;
  export function tokenColor(t: SummaryToken): string;
  export function createSummaryController(opts: {
    fetchFn: () => Promise<unknown>;
    onLine: (line: SummaryLine, state: SummaryState) => void;
    doc?: { hidden: boolean; addEventListener: Function; removeEventListener: Function };
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
    nowFn?: () => number;
  }): { start(): Promise<void>; stop(): void; getState(): SummaryState };
}

declare module "@/lib/bus.mjs" {
  export type BusToken = { text: string; role: "verdict" | "muted" };
  export type BusLine = { text: string; tokens: BusToken[]; greyed: boolean; title: string };
  export type BusState = { ring: unknown[]; line: BusLine | null; shown?: BusLine };
  export const BUS_POLL_MS: number;
  export const WINDOW_S: number;
  export const REJECTS_DEGRADED: number;
  export const REBASES_DEGRADED: number;
  export const LIVE_STALE_S: number;
  export const MYSTIQUE_AGE_KEYS: string[];
  export const C_VERDICT: string;
  export const C_MUTED: string;
  export const OPACITY_GREY: number;
  export const UNAVAILABLE: string;
  export function toSample(body: unknown): unknown;
  export function createBusState(): BusState;
  export function stepBus(state: BusState, input: unknown): BusState;
  export function buildBusLine(state: BusState): BusLine;
  export function tokenColor(t: BusToken): string;
  export function createBusController(opts: {
    fetchFn: () => Promise<unknown>;
    onLine: (line: BusLine, state: BusState) => void;
    doc?: Document | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
  }): { start(): Promise<void>; refresh(): Promise<void>; stop(): void; getState(): BusState; getPolls(): number };
}

declare module "@/lib/near-bus.mjs" {
  import type { NearState } from "@/lib/nearlimit.mjs";
  export type NearSnapshot = { near: NearState | null; mystiqueOffline: boolean };
  export function publishNear(near: NearState | null, mystiqueOffline: boolean): void;
  export function getNear(): NearSnapshot;
  export function subscribeNear(f: () => void): () => void;
}

declare module "@/lib/relays.mjs" {
  export const RELAYS_POLL_MS: number;
  export const RELAY_IDS: string[];
  export const C_ON: string;
  export const C_ACCENT: string;
  export const C_MUTED: string;
  export const C_GREY: string;
  export const C_AMBER: string;
  export const OPACITY_STALE: number;
  export const HONEST: string;
  export const SRC_LIVE: string;
  export const SRC_RETAINED: string;
  export const UNAUTH: string;
  export const TOOLTIP: string;
  export type RelayEntry = { id: string; name: string; state: "ON" | "OFF" | "unknown"; lastSeenT: number | null; retained: boolean; stale: boolean };
  export type RelaysResult =
    | { ok: true; status: "online" | "offline" | null; linkDown: boolean; relays: RelayEntry[]; box?: BoxMode }
    | { ok: false; code: number; error: string };
  export type RelaysState = { data: Extract<RelaysResult, { ok: true }> | null; error: string | null; code: number | null; seen: boolean };
  export type RelayCell = { id: string; name: string; state: string; word: string; src: string | null; age: string | null; stale: boolean; aria: string };
  export type RelayCard = { title: string; honest: string; banner: { text: string; tone: "amber" | "muted" } | null; summary: string; cells: RelayCell[]; greyed: boolean; empty: boolean };
  export type BoxMode = { mode: "manual" | "auto" | "invalid" | "unknown"; manual: "ON" | "OFF" | null; auto: "ON" | "OFF" | null; stale: boolean };
  export type BoxLine = { title: string; word: string; sub: string; mode: BoxMode["mode"]; stale: boolean; staleText: string | null; lit: { manual: boolean; auto: boolean }; aria: string };
  export const BOX_TITLE: string;
  export const BOX_TOOLTIP: string;
  export function normalizeBoxMode(bm: unknown): BoxMode;
  export function buildBoxLine(state: RelaysState | null): BoxLine | null;
  export function normalizeRelays(body: unknown): RelaysResult;
  /** v1.54: server catch → timeout | bad payload (responded) | TOKEN_UNSET | unreachable. */
  export function catchRelays(e: unknown, responded: boolean): string;
  export function createRelaysState(): RelaysState;
  export function stepRelays(prev: RelaysState | null, input: unknown): RelaysState;
  export function fmtAge(s: number): string | null;
  export function buildRelayCard(state: RelaysState | null, nowS: number): RelayCard;
  export function createRelaysController(opts: {
    fetchFn: () => Promise<unknown>;
    onCard: (c: RelayCard, s: RelaysState) => void;
    doc?: Document | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
    nowFn?: () => number;
  }): { start(): Promise<void>; stop(): void; getState(): RelaysState };
}

declare module "@/lib/link-health.mjs" {
  export const LINK_HEALTH_POLL_MS: number;
  export const KEEP_FAILS: number;
  export const C_ONLINE: string;
  export const C_OFFLINE: string;
  export const C_NUM: string;
  export const C_MUTED: string;
  export const C_GREY: string;
  export const C_ACCENT: string;
  export const OPACITY_STALE: number;
  export const TITLE: string;
  export const UNAUTH: string;
  export const E_OLD_API: string;
  export const E_BAD: string;
  export const E_SCHEMA: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const TOOLTIP: string;
  /** v1.68: null = field absent (shown "—"); sumNote set when online + offline + unknown misses window_s by > LH_SUM_TOL_S + LH_SUM_EPS. */
  export type LinkTime = { onS: number | null; offS: number | null; unkS: number | null; downS: number | null; sumNote: string | null };
  export type LinkWindow = { windowS: number; coveredS: number; complete: boolean; o2f: number; f2o: number; time: LinkTime;
    sessions?: { complete: number; medianS: number | null; maxS: number | null; lastS: number | null; minS: number | null } };
  export type LinkHealthData = {
    ok: true;
    state: "online" | "offline" | "stale" | "unknown" | "other";
    reason: "never_seen" | "api_mqtt_link_down" | "not_seen_since_reconnect" | "other" | null;
    lastKnown: "online" | "offline" | null;
    since: string | null;
    observedSince: string | null;
    asOf: string | null;
    start: string;
    memoryOnly: boolean;
    w1: LinkWindow;
    w24: LinkWindow;
    baselines: number;
    gap: number;
    rejected: number | null;
    linkDown: boolean;
    downForS: number | null;
    discTotal: number;
    disc24: number;
    truncated: boolean;
    kept: number | null;
    cap: number | null;
  };
  export type LinkHealthError = { ok: false; code: number; error: string };
  export type LinkHealthNorm = LinkHealthData | LinkHealthError;
  /** What /api/link-health returns: the consumed raw fields (re-validated client-side), or a fixed error. */
  export type LinkHealthResult = { ok: true; body: Record<string, unknown> } | LinkHealthError;
  export type LinkHealthState = { data: LinkHealthData | null; error: string | null; code: number | null; fails: number; seen: boolean };
  export type LinkRow = { label: string; text: string; note: string | null };
  export type LinkHealthCard = {
    title: string; empty: boolean; greyed: boolean; stateKey: string; word: string; tone: "online" | "offline" | "grey";
    sub: string; rows: LinkRow[]; sessions: string; api: string; apiDown: boolean; gap: string | null; rejected: string | null; footer: string;
    error: string | null; loading: boolean; tooltip: string; aria: string;
  };
  export function parseIso(s: unknown): { date: string; day: string; hm: string; off: string | null } | null;
  export function fmtTime(s: unknown, asOf: unknown): string;
  export function fmtDur(s: unknown): string;
  export function fmtSpan(s: unknown): string;
  export function fmtSpanSpoken(s: unknown): string;
  export const LH_SUM_TOL_S: number;
  export const LH_SUM_EPS: number;
  export const SUM_NOTE_T: string;
  export const SES_MAX_S: number;
  export function normalizeLinkHealth(body: unknown): LinkHealthNorm;
  export function pickLinkHealth(body: unknown): Record<string, unknown>;
  /** v1.54: server catch → timeout | bad payload (responded) | TOKEN_UNSET | unreachable. */
  export function catchLinkHealth(e: unknown, responded: boolean): string;
  export function safeError(input: unknown): string;
  export function createLinkHealthState(): LinkHealthState;
  export function stepLinkHealth(prev: LinkHealthState | null, input: unknown): LinkHealthState;
  export function buildLinkHealthCard(state: LinkHealthState | null): LinkHealthCard;
  export function wordColor(tone: string): string;
  export function createLinkHealthController(opts: {
    fetchFn: () => Promise<unknown>;
    onCard: (card: LinkHealthCard, state: LinkHealthState) => void;
    doc?: Document | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
  }): { start: () => Promise<void>; stop: () => void; getState: () => LinkHealthState };
}

declare module "@/lib/leaves-age.mjs" {
  export const LEAVES_AGE_POLL_MS: number;
  export const KEEP_FAILS: number;
  export const C_NUM: string;
  export const C_MUTED: string;
  export const C_GREY: string;
  export const OPACITY_STALE: number;
  export const TITLE: string;
  export const UNAUTH: string;
  export const NO_DATA: string;
  export const E_OLD_API: string;
  export const E_BAD: string;
  export const E_SCHEMA: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const TOOLTIP: string;
  export type LeavesDevice = { leaves: number; heard: number; newest: number | null; oldest: number | null };
  export type LeavesAgeData = {
    ok: true;
    asOf: string | null;
    start: string;
    memoryOnly: boolean;
    linkDown: boolean;
    downForS: number | null;
    devices: { mystique: LeavesDevice; sabretooth: LeavesDevice; apocalypse: LeavesDevice };
    periodic: { label: string; age: number | null }[];
  };
  export type LeavesAgeError = { ok: false; code: number; error: string };
  export type LeavesAgeNorm = LeavesAgeData | LeavesAgeError;
  /** What /api/leaves-age returns: the consumed raw fields (re-validated client-side), or a fixed error. */
  export type LeavesAgeResult = { ok: true; body: Record<string, unknown> } | LeavesAgeError;
  export type LeavesAgeState = { data: LeavesAgeData | null; error: string | null; code: number | null; fails: number; seen: boolean };
  export type LeavesRow = { label: string; text: string; note: string | null; grey: boolean };
  export type LeavesAgeCard = {
    title: string; empty: boolean; greyed: boolean; stateKey: string; word: string; tone: "num" | "grey"; sub: string;
    marker: string | null; rows: LeavesRow[]; periodic: LeavesRow | null; api: string; apiDown: boolean; footer: string;
    error: string | null; loading: boolean; tooltip: string; aria: string;
  };
  export function normalizeLeavesAge(body: unknown): LeavesAgeNorm;
  export function pickLeavesAge(body: unknown): Record<string, unknown>;
  /** v1.54: server catch → timeout | bad payload (responded) | TOKEN_UNSET | unreachable. */
  export function catchLeavesAge(e: unknown, responded: boolean): string;
  export function safeError(input: unknown): string;
  export function createLeavesAgeState(): LeavesAgeState;
  export function stepLeavesAge(prev: LeavesAgeState | null, input: unknown): LeavesAgeState;
  export function buildLeavesAgeCard(state: LeavesAgeState | null): LeavesAgeCard;
  export function toneColor(tone: string): string;
  export function createLeavesAgeController(opts: {
    fetchFn: () => Promise<unknown>;
    onCard: (card: LeavesAgeCard, state: LeavesAgeState) => void;
    doc?: Document | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
  }): { start: () => Promise<void>; stop: () => void; getState: () => LeavesAgeState };
}

declare module "@/lib/dht-stats.mjs" {
  export const DHT_STATS_POLL_MS: number;
  export const DHT_OLD_S: number;
  export const KEEP_FAILS: number;
  export const C_NUM: string;
  export const C_MUTED: string;
  export const C_GREY: string;
  export const OPACITY_STALE: number;
  export const TITLE: string;
  export const UNAUTH: string;
  export const WAITING: string;
  export const NO_SAMPLES: string;
  export const CAP_NOTE: string;
  export const RESOLUTION: string;
  export const E_OLD_API: string;
  export const E_BAD: string;
  export const E_SCHEMA: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const E_WAIT: string;
  export const TOOLTIP: string;
  export type DhtField = { samples: number; min: number | null; minAt: string | null; max: number | null; maxAt: string | null; mean: number | null };
  export type DhtWindow = { windowS: number; coveredS: number; complete: boolean; maxGapS: number | null; temperature_c: DhtField; humidity_pct: DhtField };
  export type DhtStatsData = {
    ok: true;
    asOf: string | null;
    start: string;
    memoryOnly: boolean;
    linkDown: boolean;
    downForS: number | null;
    temp: number | null;
    rh: number | null;
    ageS: number | null;
    windows: { "1h": DhtWindow; "24h": DhtWindow };
    truncated: boolean;
    cap: number | null;
    kept: number | null;
  };
  export type DhtStatsError = { ok: false; code: number; error: string };
  export type DhtStatsNorm = DhtStatsData | DhtStatsError;
  /** What /api/dht-stats returns: the consumed raw fields (re-validated client-side), or a fixed error (503 → waiting). */
  export type DhtStatsResult = { ok: true; body: Record<string, unknown> } | DhtStatsError;
  export type DhtStatsState = {
    data: DhtStatsData | null; error: string | null; code: number | null; fails: number; seen: boolean;
    waiting: boolean; lastAsOf: string | null;
  };
  export type DhtRow = { label: string; text: string; note: string | null; grey: boolean };
  export type DhtStatsCard = {
    title: string; empty: boolean; waiting: boolean; greyed: boolean; stateKey: string; word: string; tone: "num" | "grey";
    sub: string; marker: string | null; rows: DhtRow[]; gap: string; heat: string; api: string; apiDown: boolean;
    resolution: string; footer: string; message: string | null; error: string | null; loading: boolean; tooltip: string; aria: string;
  };
  export function normalizeDhtStats(body: unknown): DhtStatsNorm;
  export function pickDhtStats(body: unknown): Record<string, unknown>;
  /** v1.54: server catch → timeout | bad payload (responded) | TOKEN_UNSET | unreachable. */
  export function catchDhtStats(e: unknown, responded: boolean): string;
  export function safeError(input: unknown): string;
  export function createDhtStatsState(): DhtStatsState;
  export function stepDhtStats(prev: DhtStatsState | null, input: unknown): DhtStatsState;
  export function buildDhtStatsCard(state: DhtStatsState | null): DhtStatsCard;
  export function toneColor(tone: string): string;
  export function createDhtStatsController(opts: {
    fetchFn: () => Promise<unknown>;
    onCard: (card: DhtStatsCard, state: DhtStatsState) => void;
    doc?: Document | null;
    setTimeoutFn?: typeof setTimeout;
    clearTimeoutFn?: typeof clearTimeout;
  }): { start: () => Promise<void>; stop: () => void; getState: () => DhtStatsState };
}
