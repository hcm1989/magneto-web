/** Types for the plain ESM helper imported by magneto.ts / check-eurh.mjs. */
declare module "@/lib/eurh.mjs" {
  export const EDP_ENERGY_EUR_PER_KWH: number;
  export function powerEurPerHourTooltip(): string;
  export function formatPowerEurPerHour(power_w: number): string | null;
}
