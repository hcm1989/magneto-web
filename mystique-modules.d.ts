/** v1.14: Mystique snapshot mapper (lib/mystique-snapshot.mjs). */
declare module "@/lib/mystique-snapshot.mjs" {
  export const MYSTIQUE_SNAPSHOT_PATH: string;
  export const MYSTIQUE_LEAVES: [string, string, string, string][];
  export function failText(label: string, e: unknown, responded?: boolean): string;
  export function mapMystiqueSnapshot(
    r: { code: number; body?: unknown } | { thrown: unknown; responded?: boolean },
  ): Record<"power" | "voltage" | "current" | "frequency" | "energy", unknown>;
}

/** v1.20: energy snapshot mapper (lib/energy-snapshot.mjs). */
declare module "@/lib/energy-snapshot.mjs" {
  export const ENERGY_SNAPSHOT_PATH: string;
  export function mapEnergySnapshot(
    r: { code: number; body?: unknown } | { thrown: unknown; responded?: boolean },
  ): { today: unknown; hours: unknown };
}
