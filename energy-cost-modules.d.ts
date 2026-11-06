declare module "@/lib/energy-cost.mjs" {
  export const ENERGY_COST_POLL_MS: number;
  export const ENERGY_COST_DAYS_KEY: string;
  export const LABEL: string;
  export const E_SCHEMA: string;
  export const E_BAD: string;
  export const E_TIMEOUT: string;
  export const E_UNREACH: string;
  export const CAPTION_7: string;
  export const CAPTION_31: string;
  export const VAT_NOTE: string;
  export const C_RED: string;
  export const C_MUTED: string;
  export const C_GREY: string;

  export type EnergyCostDays = 7 | 31;
  export type EnergyCostPrices = { energy: number; power: number };
  export type EnergyCostTotals = {
    kwh: number;
    energy_eur: number;
    power_eur: number;
    total_eur: number;
  };
  export type EnergyCostOk = {
    ok: true;
    daysRequested: number;
    prices: EnergyCostPrices | null;
    totals: EnergyCostTotals;
    days: Array<{ wh?: number | null; partial?: boolean }>;
    vatIncluded: boolean | null;
  };
  export type EnergyCostErr = { ok: false; error: string };
  export type EnergyCostResult = EnergyCostOk | EnergyCostErr;

  export function apiNum(n: number): string;
  export function catchEnergyCost(e: unknown, responded: boolean): string;
  export function mapEnergyCostHttp(status: number, detail?: string): EnergyCostErr;
  export function errorColor(error: string): string;
  export function readStoredEnergyCostDays(
    storage: { getItem(k: string): string | null } | null | undefined,
  ): EnergyCostDays;
  export function writeStoredEnergyCostDays(
    storage: { setItem(k: string, v: string): void; removeItem(k: string): void } | null | undefined,
    range: EnergyCostDays,
  ): void;
  export function lowerBoundNote(days: unknown): string | null;
  export function normalizeEnergyCost(body: unknown): EnergyCostResult;
  export function priceLine(view: EnergyCostResult | null | undefined): string | null;
  export function totalsLine(view: EnergyCostResult | null | undefined): string | null;
  export function renderEnergyCost(view: EnergyCostResult | null | undefined): string | null;
  export function vatNote(view: EnergyCostResult | null | undefined): string | null;
}
