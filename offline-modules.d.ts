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
