/** v1.65 r3.2: label plan for the monthly energy card (lib/energy-months-labels.mjs). */
declare module "@/lib/energy-months-labels.mjs" {
  export const GAP_PX: number;
  export const SLOTS: number;
  export const CLEAR_PX: number;
  export const VALUE_FONT_PX: number;
  export const TICK_FONT_PX: number;
  export const TICK_TRACK_EM: number;
  export const STAGGER_OFFSET_EM: number;

  export type LabelPlan = {
    slot: number | null;
    values: "row" | "stagger" | "hidden";
    ticks: "all" | "odd" | "quarter" | "hidden";
    valueRow: number[];
    tickShown: boolean[];
    key: string;
  };

  export function labelPx(text: string, fontPx: number, trackEm: number): number;
  export function slotPx(w: number | null): number | null;
  export function labelPlan(listWidthPx: number | null, marks: string[], months: string[]): LabelPlan;
}
