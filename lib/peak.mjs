/** v0.91 — today's peak power line (pure model; shared with check-peak). Display only. */

export const PEAK_POLL_MS = 60_000;
export const DASH = "Peak today —";
export const C_MUTED = "#9ca3af";
export const OPACITY_FRESH = 0.65;
export const OPACITY_MUTED = 0.45;
const HHMM_RE = /^\d{2}:\d{2}$/;

/**
 * W below 1000 (after rounding) as integer W; otherwise kW with 1 dp.
 * 845 → "845 W", 999.4 → "999 W", 999.6 → "1.0 kW", 3184 → "3.2 kW". Invalid → null.
 * @param {unknown} w
 * @returns {string|null}
 */
export function formatPeakW(w) {
  if (typeof w !== "number" || !Number.isFinite(w) || w < 0) return null;
  const r = Math.round(w);
  if (r < 1000) return `${r} W`;
  return `${(w / 1000).toFixed(1)} kW`;
}

/**
 * @param {{ok: true, data: Record<string, unknown>} | {ok: false, error?: string} | null | undefined} result
 * @param {{ muted?: boolean }} [opts] muted: power card stale / err / waiting
 * @returns {{ text: string, title: string, dash: boolean, opacity: number }}
 */
export function buildPeakLine(result, opts = {}) {
  const muted = !!opts.muted;
  if (result && result.ok === true && result.data && typeof result.data === "object") {
    const d = result.data;
    const fmt = formatPeakW(d.peak_w);
    const hhmm = typeof d.hhmm === "string" && HHMM_RE.test(d.hhmm) ? d.hhmm : null;
    if (fmt != null && hhmm != null) {
      return {
        text: `Peak today ${fmt} at ${hhmm}`,
        title: typeof d.peak_at === "string" ? d.peak_at : "",
        dash: false,
        opacity: muted ? OPACITY_MUTED : OPACITY_FRESH,
      };
    }
  }
  const err =
    result && result.ok === false && typeof result.error === "string" ? result.error : "no peak yet";
  return { text: DASH, title: err, dash: true, opacity: OPACITY_MUTED };
}
