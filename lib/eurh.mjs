/**
 * EDP Simples 3.45 kVA: 0.1671 €/kWh pre-discount → 0.1638 after 2%
 * (Helder; FT2026 K3426/340032072964). Display-only; not from API.
 */
export const EDP_ENERGY_EUR_PER_KWH = 0.1638;

const TOOLTIP = "energy only, 0.1638 €/kWh, no VAT/fixed";

/** Tooltip for the live €/h line (web title= / desktop element.title). */
export function powerEurPerHourTooltip() {
  return TOOLTIP;
}

/**
 * Live energy-only €/h from Mystique power_w.
 * Returns null → hide the line (stale/waiting/err handled by caller; also neg/non-finite).
 * Rounding: half-up on integer milli-euros via Math.round(power_w * 1638 / 10000)
 * (1638/10000 === 0.1638). Exact match to integer half-up for integer W in 0..20k.
 */
export function formatPowerEurPerHour(power_w) {
  if (typeof power_w !== "number" || !Number.isFinite(power_w) || power_w < 0) {
    return null;
  }
  const milli = Math.round((power_w * 1638) / 10000);
  return "≈ €" + (milli / 1000).toFixed(3) + "/h";
}
