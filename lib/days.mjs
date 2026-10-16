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
export const CAPTION = "Last 7 days";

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
 * Short weekday (Mon, Tue, …) for a YYYY-MM-DD calendar day.
 * v0.87 (Benje rider): the API day is already a Lisbon calendar date, so the weekday comes from
 * getUTCDay on the date string itself — no timezone conversion. Impossible dates (2026-02-30) → "—".
 * `timeZone` is kept for call-site compatibility and ignored.
 * @param {string} dayIso
 * @param {string} [_timeZone]
 */
export function weekdayShort(dayIso, _timeZone = TZ) {
  if (typeof dayIso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dayIso)) return "—";
  const d = new Date(`${dayIso}T00:00:00Z`);
  if (!Number.isFinite(d.getTime()) || d.toISOString().slice(0, 10) !== dayIso) return "—";
  return WEEKDAY_SHORT[d.getUTCDay()] || "—";
}

const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** v0.95: "Sun 11 Oct" for a YYYY-MM-DD Lisbon calendar day (same no-TZ rule as weekdayShort). */
export function dayLabel(dayIso) {
  const wd = weekdayShort(dayIso);
  if (wd === "—") return "—";
  const m = Number(dayIso.slice(5, 7));
  return `${wd} ${Number(dayIso.slice(8, 10))} ${MONTH_SHORT[m - 1]}`;
}

/**
 * v0.95 tooltip (also the per-bar screen-reader label): "Sun 11 Oct · 12.4 kWh" (+ flags).
 * @param {{ day: string, kwh: number|null, empty?: boolean, partial?: boolean, in_progress?: boolean, today?: boolean, dst_hours?: number }} bar
 */
export function tooltipFor(bar) {
  const day = dayLabel(typeof bar.day === "string" ? bar.day : "");
  // v1.05: DST days say which way the clocks moved; today says "today".
  const dst = bar.dst_hours === 25 ? " · 25 h day (clocks back)" : bar.dst_hours === 23 ? " · 23 h day (clocks forward)" : "";
  if (bar.empty || bar.kwh == null || !Number.isFinite(bar.kwh)) return `${day} · no data${dst}`;
  const kShow = Number(bar.kwh).toFixed(1);
  if (bar.in_progress) return `${day} · today · ${kShow} kWh so far${dst}`;
  return `${day} · ${kShow} kWh` + (bar.partial ? " · partial" : "") + dst;
}

/** v1.05: id of the one sr-only week sentence the group points to (aria-describedby). */
export const WEEK_DESC_ID = "energy-days-desc";

/**
 * v1.05: one screen-reader sentence for the week: range, today (by flag, not position), DST day.
 * @param {Array<{ day: string, label: string, in_progress?: boolean, today?: boolean, dst_hours?: number }>} bars
 */
export function weekDescFor(bars) {
  const list = Array.isArray(bars) ? bars : [];
  const n = list.length;
  const first = n ? dayLabel(list[0].day) : "—";
  const last = n ? dayLabel(list[n - 1].day) : "—";
  let s = first !== "—" && last !== "—" ? `${n} days, ${first} to ${last}` : `${n} days`;
  const t = list.find((b) => b && (b.in_progress || b.today));
  if (t && dayLabel(t.day) !== "—") s += `; ${dayLabel(t.day)} is today, in progress`;
  for (const b of list) {
    if (!b || (b.dst_hours !== 23 && b.dst_hours !== 25)) continue;
    const dl = dayLabel(b.day);
    if (dl === "—") continue;
    const verb = b.in_progress || b.today ? "has" : "had";
    s += `; ${dl} ${verb} ${b.dst_hours} hours (${b.dst_hours === 25 ? "clocks back" : "clocks forward"})`;
  }
  return s + ".";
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
    textAltSr: "Weekly energy unavailable.",
    weekDesc: "",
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
        state: "gap",
        tooltip: "— · no data",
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
      state: empty ? "gap" : in_progress ? "live" : partial ? "partial" : "value",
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
      return `Last ${bars.length} days, max ${label}${peaks ? `, peaks ${peaks}` : ""}`;
    })(),
    textAlt: (() => {
      if (!topped.length) return "No daily energy yet.";
      return (
        "Top days: " +
        topped.map((b) => `${b.day} ${Number(b.kwh).toFixed(1)} kWh`).join("; ") +
        "."
      );
    })(),
    // v1.05 (Benje): screen readers hear "Mon 12 Oct"; the ISO textAlt text above stays unchanged.
    textAltSr: topped.length
      ? "Top days: " + topped.map((b) => `${dayLabel(b.day)} ${Number(b.kwh).toFixed(1)} kWh`).join("; ") + "."
      : "No daily energy yet.",
    weekDesc: weekDescFor(bars),
  };
}
