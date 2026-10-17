/** Types for the plain ESM helper imported by magneto.ts / check-eurh.mjs. */
declare module "@/lib/eurh.mjs" {
  export const EDP_ENERGY_EUR_PER_KWH: number;
  export function powerEurPerHourTooltip(): string;
  export function formatPowerEurPerHour(power_w: number): string | null;
}

/** v1.11: Sentinel snapshot mapper (lib/snapshot.mjs). */
declare module "@/lib/snapshot.mjs" {
  export const SNAPSHOT_PATH: string;
  export const SNAPSHOT_LEAVES: [string, string][];
  export function failText(label: string, e: unknown): string;
  export function mapSnapshot(
    r: { code: number; body?: unknown } | { thrown: unknown },
  ): { status: unknown; leaves: Record<string, unknown> };
}
