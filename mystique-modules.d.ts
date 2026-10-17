/** v1.14: Mystique snapshot mapper (lib/mystique-snapshot.mjs). */
declare module "@/lib/mystique-snapshot.mjs" {
  export const MYSTIQUE_SNAPSHOT_PATH: string;
  export const MYSTIQUE_LEAVES: [string, string, string, string][];
  export function failText(label: string, e: unknown): string;
  export function mapMystiqueSnapshot(
    r: { code: number; body?: unknown } | { thrown: unknown },
  ): Record<"power" | "voltage" | "current" | "frequency" | "energy", unknown>;
}
