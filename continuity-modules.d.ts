/** v1.59: shared cockpit waiting colour (lib/waiting.mjs). */
declare module "@/lib/waiting.mjs" {
  export const C_RED: string;
  export const C_AMBER: string;
  export const C_GREY: string;
  export const WAITING_RE: RegExp;
  export function isWaiting(error: string | undefined): boolean;
  export function cardErrColor(r: { error?: string; stale?: boolean }): string;
}

/** v1.59: Mystique receive-continuity card (lib/continuity.mjs). */
declare module "@/lib/continuity.mjs" {
  export const CONTINUITY_POLL_MS: number;
  export const LABEL: string;
  export const E_SCHEMA: string;
  export const E_BAD: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const TITLE: string;
  export const N1_NOTE: string;
  export const CAPTION: string;
  export const API_SIDE_LABEL: string;
  export const SUM_NOTE: string;
  export const SUM_TOLERANCE_S: number;
  export const SUM_EPS: number;
  export const SES_LABEL: string;
  export const SES_NONE: string;
  export const SES_BAD: string;
  export const SES_NOTE: string;

  export type ContinuitySessions =
    | {
        state: "ok";
        complete: number;
        min_s: number;
        median_s: number;
        max_s: number;
        last_s: number;
      }
    | { state: "none"; complete: 0 }
    | { state: "bad" };

  export type ContinuityWindow = {
    window_s: number;
    coverage_start: string | number;
    covered_s: number;
    complete: boolean;
    online_s: number;
    gap_s: number;
    api_gaps: number;
    api_gap_s: number;
    disconnects: number;
    open: number;
  };
  export type ContinuityOk = {
    ok: true;
    source: string;
    asOf: string;
    gapThresholdS: number;
    truncated: boolean;
    sumNote: string | null;
    window: ContinuityWindow;
    sessions: ContinuitySessions;
  };
  export type ContinuityErr = { ok: false; error: string };
  export type ContinuityResult = ContinuityOk | ContinuityErr;
  export type ContinuityDisplay = {
    coverage: string;
    disconnects: string;
    n1: string;
    apiSide: string;
    source: string;
    footer: string;
    sumNote: string | null;
    truncated: boolean;
    complete: boolean;
    sessions: string;
    sessionsState: "ok" | "none" | "bad";
    sessionsNote: string | null;
  };

  export function apiNum(n: number): string;
  export function fmtSessionS(s: number): string;
  export function normalizeSessions(sessions: unknown, coveredS: number): ContinuitySessions;
  export function sumAbsDiff(covered: number, online: number, gap: number, apiGap: number): number;
  export function sumExceeds(covered: number, online: number, gap: number, apiGap: number): boolean;
  export function catchContinuity(e: unknown, responded: boolean): string;
  export function mapContinuityHttp(status: number, detail?: string): ContinuityErr;
  export function parseWindowS(values: unknown): number | null;
  export function normalizeContinuity(body: unknown): ContinuityResult;
  export function continuityDisplay(view: ContinuityResult | null | undefined): ContinuityDisplay | null;
}
