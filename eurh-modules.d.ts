/** Types for the plain ESM helper imported by magneto.ts / check-eurh.mjs. */
declare module "@/lib/eurh.mjs" {
  export const EDP_ENERGY_EUR_PER_KWH: number;
  export function powerEurPerHourTooltip(): string;
  export function formatPowerEurPerHour(power_w: number): string | null;
}

/** v1.54: friendly error text (lib/errtext.mjs, desktop v1.48 parity). */
declare module "@/lib/errtext.mjs" {
  export const UNAUTH: string;
  export const TOKEN_UNSET: string;
  export function E_TIMEOUT(label: string): string;
  export function E_UNREACH(label: string): string;
  export function E_BAD(label: string): string;
  export function isTimeout(e: unknown): boolean;
  export function isTokenUnset(e: unknown): boolean;
  export function failText(label: string, e: unknown, responded?: boolean): string;
  export function httpText(label: string, code: number): string;
}

/** v1.11: Sentinel snapshot mapper (lib/snapshot.mjs). */
declare module "@/lib/snapshot.mjs" {
  export const SNAPSHOT_PATH: string;
  export const SNAPSHOT_LEAVES: [string, string][];
  export function failText(label: string, e: unknown, responded?: boolean): string;
  export function mapSnapshot(
    r: { code: number; body?: unknown } | { thrown: unknown; responded?: boolean },
  ): { status: unknown; leaves: Record<string, unknown> };
}
