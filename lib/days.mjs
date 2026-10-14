/** v0.86 — pure 7-day energy bar model (Europe/Lisbon). */

export const TZ = "Europe/Lisbon";
export const PARTIAL_OPACITY = 0.4;
export const LIVE_OPACITY = 1;
export const EMPTY_OPACITY = 0.25;
export const SCALE_FLOOR = 5.0;
export const SCALE_STEP = 2.5;
export const DAYS_POLL_MS = 300_000;
export const DAYS_QUERY = 7;
export const UNAVAILABLE = "days unavailable";

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Safe TZ: only Europe/Lisbon (or validated); unknown → TZ constant. */
export function resolveTz(tz) {
  if (typeof tz !== "string" || !tz) return TZ;
  if (tz === TZ) return TZ;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz }).format(new Date());
    return tz;
  } catch {
    return TZ;
  }
}

/** @param {number[]} kwhList */
export function scaleMaxKwh(kwhList) {
  let raw = 0;
  for (const k of kwhList) {
    if (typeof k === "number" && Number.isFinite(k) && k > raw) raw = k;
  }
  const stepped = Math.ceil(raw / SCALE_STEP - 1e-12) * SCALE_STEP;
  const maxY = Math.max(SCALE_FLOOR, stepped || 0);
  const label = `${maxY.toFixed(1)} kWh`;
  return { maxY, label };
}

/**
 * Short weekday (Mon, Tue, …) in Lisbon for YYYY-MM-DD.
 * @param {string} dayIso
 * @param {string} [timeZone]
 */
export function weekdayShort(dayIso, timeZone = TZ) {
  if (typeof dayIso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dayIso)) return "—";
  const tz = resolveTz(timeZone);
  try {
    const dtf = new Intl.DateTimeFormat("en-GB", {
      timeZone: tz,
      weekday: "short",
    });
    // Noon UTC avoids date-boundary surprises for Lisbon.
    const parts = dtf.formatToParts(new Date(`${dayIso}T12:00:00Z`));
    const w = parts.find((p) => p.type === "weekday");
    if (w && w.value) {
      // en-GB short is Mon, Tue, … — normalise capitalisation
      const s = String(w.value);
      return s.charAt(0).toUpperCase() + s.slice(1, 3);
    }
  } catch {
    /* fall through */
  }
  // Fallback: JS getUTCDay on noon
  const dow = new Date(`${dayIso}T12:00:00Z`).getUTCDay();
  return WEEKDAY_SHORT[dow] || "—";
}

/**
 * Tooltip: date + kWh (+ flags). Benje: date and kWh in tooltip.
 * @param {{ day: string, kwh: number|null, empty?: boolean, partial?: boolean, in_progress?: boolean, today?: boolean, dst_hours?: number }} bar
 */
export function tooltipFor(bar) {
  const day = typeof bar.day === "string" ? bar.day : "—";
  if (bar.empty || bar.kwh == null || !Number.isFinite(bar.kwh)) {
    let t = `${day} · — kWh`;
    if (bar.dst_hours === 23 || bar.dst_hours === 25) t += ` · ${bar.dst_hours} h day`;
    return t;
  }
  const kShow = Number(bar.kwh).toFixed(1);
  let s = `${day} · ${kShow} kWh`;
  if (bar.in_progress) s += " · in progress";
  else if (bar.partial) s += " · partial";
  if (bar.dst_hours === 23 || bar.dst_hours === 25) s += ` · ${bar.dst_hours} h day`;
  return s;
}

/**
 * Full week bar model from /energy/days JSON (or error).
 * Never throws on malformed API data.
 * @param {object|null} api
 * @param {{ kind?: string, message?: string }|null} err
 */
export function buildDayBarModel(api, err = null) {
  try {
    return buildDayBarModelInner(api, err);
  } catch {
    return errorModel(err?.message || UNAVAILABLE);
  }
}

function errorModel(message) {
  return {
    ok: false,
    errorLine: message || UNAVAILABLE,
    bars: [],
    maxY: SCALE_FLOOR,
    maxLabel: `${SCALE_FLOOR.toFixed(1)} kWh`,
    axisLabels: [],
    ariaLabel: "Weekly energy unavailable",
    textAlt: "Weekly energy unavailable.",
  };
}

function buildDayBarModelInner(api, err) {
  if (err) return errorModel(err.message || UNAVAILABLE);
  if (!api || typeof api !== "object" || !Array.isArray(api.days)) {
    return errorModel(UNAVAILABLE);
  }
  const tz = resolveTz(typeof api.tz === "string" ? api.tz : TZ);
  const rows = api.days;
  if (rows.length === 0) return errorModel(UNAVAILABLE);

  const bars = rows.map((row, i) => {
    if (!row || typeof row !== "object") {
      return {
        day: `unknown-${i}`,
        kwh: null,
        wh: null,
        partial: true,
        in_progress: false,
        today: false,
        empty: true,
        dst_hours: 24,
        opacity: EMPTY_OPACITY,
        heightPct: 0,
        marker: false,
        label: "—",
        tooltip: "— · — kWh",
      };
    }
    const day = typeof row.day === "string" ? row.day : `unknown-${i}`;
    const dst_hours =
      typeof row.dst_hours === "number" && Number.isFinite(row.dst_hours)
        ? Math.trunc(row.dst_hours)
        : 24;
    const in_progress = Boolean(row.in_progress || row.today);
    let kwh =
      typeof row.kwh === "number" && Number.isFinite(row.kwh) ? row.kwh : null;
    if (kwh != null && kwh < 0) kwh = 0;
    const empty = kwh == null;
    const partial = Boolean(row.partial) && !in_progress && !empty;
    const label = weekdayShort(day, tz);
    const bar = {
      day,
      kwh,
      wh: typeof row.wh === "number" && Number.isFinite(row.wh) ? row.wh : null,
      partial,
      in_progress,
      today: Boolean(row.today),
      empty,
      dst_hours,
      opacity: empty
        ? EMPTY_OPACITY
        : in_progress
          ? LIVE_OPACITY
          : partial
            ? PARTIAL_OPACITY
            : LIVE_OPACITY,
      heightPct: 0,
      marker: partial,
      label,
      tooltip: "",
    };
    bar.tooltip = tooltipFor(bar);
    return bar;
  });

  const { maxY, label } = scaleMaxKwh(
    bars.map((b) => (typeof b.kwh === "number" && Number.isFinite(b.kwh) ? b.kwh : 0)),
  );
  for (const b of bars) {
    const k = typeof b.kwh === "number" && Number.isFinite(b.kwh) ? b.kwh : 0;
    b.heightPct = maxY > 0 ? Math.min(100, (k / maxY) * 100) : 0;
  }

  const axisLabels = bars.map((b, idx) => ({
    label: b.label,
    idx,
    pct: bars.length > 0 ? ((idx + 0.5) / bars.length) * 100 : 0,
  }));

  const topped = [...bars]
    .filter((b) => typeof b.kwh === "number" && b.kwh > 0)
    .sort((a, b) => b.kwh - a.kwh)
    .slice(0, 3);

  return {
    ok: true,
    errorLine: null,
    bars,
    maxY,
    maxLabel: label,
    axisLabels,
    ariaLabel: (() => {
      const peaks = topped
        .map((b) => `${b.label} ${Number(b.kwh).toFixed(1)} kWh`)
        .join(", ");
      return `Last ${bars.length} days energy, max ${label}${peaks ? `, peaks ${peaks}` : ""}`;
    })(),
    textAlt: (() => {
      if (!topped.length) return "No daily energy yet.";
      return (
        "Top days: " +
        topped.map((b) => `${b.day} ${Number(b.kwh).toFixed(1)} kWh`).join("; ") +
        "."
      );
    })(),
  };
}
