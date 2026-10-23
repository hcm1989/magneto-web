/** v0.86 — pure 7-day energy bar model (Europe/Lisbon). */

export const TZ = "Europe/Lisbon";
export const PARTIAL_OPACITY = 0.4;
export const LIVE_OPACITY = 1;
export const EMPTY_OPACITY = 0.25;
export const SCALE_FLOOR = 5.0;
export const SCALE_STEP = 2.5;
export const DAYS_POLL_MS = 300_000;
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
export function buildDayBarModel(api, err = null, opts = null) {
  try {
    const m = buildDayBarModelInner(api, err);
    // v1.39: the 30-day view (days=31) adds its extras on top; the 7-day model is returned untouched.
    if (m.ok && normalizeDaysRange(opts && opts.range) === 31) return withWindow(m);
    return m;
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

// ---------------------------------------------------------------------------------------------
// v1.39 — 30-day view: days=31 = 30 completed Lisbon days + today (the API includes today).
// Display only; the 7-day model above is unchanged. Text is rendered as plain text (textContent).

/** The only ranges the UI asks for; /api/days accepts exactly these (or nothing = 7). */
export const DAYS_RANGES = [7, 31];
/** Per-browser pick (only "31" is ever stored; 7 = key removed). */
export const DAYS_RANGE_KEY = "magneto.web.daysRange";
export const CAPTION_30 = "30 days + today";
/** Visible label spacing on the 31-bar axis: today and every 7th day back. */
export const AXIS_EVERY = 7;

/**
 * /api/days `days` query → 7 | 31, or null (reject). No param → 7 (old tabs keep working).
 * Exact strings only: "30", "32", "0", "-1", "31abc", "1e1", " 31", "07" → null.
 * @param {string|null|undefined} s
 */
export function parseDaysParam(s) {
  if (s == null) return 7;
  if (s === "7") return 7;
  if (s === "31") return 31;
  return null;
}

/** Anything that is not exactly the number 31 is the default 7. */
export function normalizeDaysRange(x) {
  return x === 31 ? 31 : 7;
}

/** @param {{ getItem(k: string): string|null }|null|undefined} storage */
export function readStoredRange(storage) {
  try {
    return storage && storage.getItem(DAYS_RANGE_KEY) === "31" ? 31 : 7;
  } catch {
    return 7;
  }
}

/** @param {{ setItem(k: string, v: string): void, removeItem(k: string): void }|null|undefined} storage */
export function writeStoredRange(storage, range) {
  try {
    if (!storage) return;
    if (range === 31) storage.setItem(DAYS_RANGE_KEY, "31");
    else storage.removeItem(DAYS_RANGE_KEY);
  } catch {
    /* private mode / quota: the pick just is not remembered */
  }
}

function barWh(b) {
  if (typeof b.wh === "number" && Number.isFinite(b.wh)) return Math.max(0, Math.round(b.wh));
  if (typeof b.kwh === "number" && Number.isFinite(b.kwh)) return Math.max(0, Math.round(b.kwh * 1000));
  return 0;
}

/**
 * Σ / average over the completed days (today, in progress, is drawn but never counted).
 * Σ = every completed day with data (partial included: real, measured energy).
 * avg = complete (non-partial) completed days only. Integer Wh, so no tenths drift.
 * @param {Array<{ kwh: number|null, wh?: number|null, partial?: boolean, in_progress?: boolean, empty?: boolean }>} bars
 */
export function summarizeWindow(bars) {
  const list = Array.isArray(bars) ? bars : [];
  const done = list.filter((b) => b && !b.in_progress);
  const withData = done.filter((b) => !b.empty && typeof b.kwh === "number" && Number.isFinite(b.kwh));
  const complete = withData.filter((b) => !b.partial);
  const totalWh = withData.reduce((s, b) => s + barWh(b), 0);
  const fullWh = complete.reduce((s, b) => s + barWh(b), 0);
  return {
    days: done.length,
    withData: withData.length,
    complete: complete.length,
    missing: done.length - withData.length,
    partial: withData.length - complete.length,
    totalKwh: totalWh / 1000,
    avgKwh: complete.length ? fullWh / complete.length / 1000 : null,
  };
}

/**
 * v1.41: returns new bar / label objects; the 7-day model passed in is never mutated.
 * Exported for scripts/check-days-nits.mjs (as desktop exports its withWindow).
 */
export function withWindow(m) {
  const n = m.bars.length;
  const bars = m.bars.map((b, idx) => {
    const shown = (n - 1 - idx) % AXIS_EVERY === 0;
    const valid = typeof b.day === "string" && dayLabel(b.day) !== "—";
    return { ...b, label: shown ? (valid ? String(Number(b.day.slice(8, 10))) : "—") : "" };
  });
  // One slot per bar (keeps the flex axis aligned under the bars); thinned slots are "".
  const axisLabels = bars.map((b, idx) => ({ label: b.label, idx, pct: n > 0 ? ((idx + 0.5) / n) * 100 : 0 }));
  const w = summarizeWindow(bars);
  const totalTxt = w.totalKwh.toFixed(1);
  const avgTxt = w.avgKwh == null ? "—" : w.avgKwh.toFixed(1);
  const windowTokens = [`Σ ${totalTxt} kWh`, `avg ${avgTxt} kWh/day`, `${w.complete}/${w.days} full days`];
  const done = bars.filter((b) => !b.in_progress);
  const first = done.length ? dayLabel(done[0].day) : "—";
  const last = done.length ? dayLabel(done[done.length - 1].day) : "—";
  const range = first !== "—" && last !== "—" ? `, ${first} to ${last}` : "";
  const windowSr = w.days === 0
    ? "No completed days yet; today not included."
    : `${w.days} completed days${range}: total ${totalTxt} kWh; ` +
      (w.avgKwh == null ? "average unknown, no full days" : `average ${avgTxt} kWh per full day over ${w.complete} full days`) +
      `; ${w.missing} missing, ${w.partial} partial; today not included.`;
  // v1.41: 30 d peaks name completed full days only (no today, partial, empty or zero day), as desktop v1.40.
  const topped = bars
    .filter((b) => !b.in_progress && !b.today && !b.partial && !b.empty && typeof b.kwh === "number" && b.kwh > 0)
    .sort((a, b) => b.kwh - a.kwh)
    .slice(0, 3);
  const peaks = topped.map((b) => `${dayLabel(b.day)} ${Number(b.kwh).toFixed(1)} kWh`).join(", ");
  return {
    ...m,
    bars,
    axisLabels,
    // 5 Tuesdays in 31 bars: peaks name the date, not just the weekday.
    ariaLabel: `Last 30 days and today, max ${m.maxLabel}${peaks ? `, peaks ${peaks}` : ""}`,
    textAlt: topped.length
      ? "Top days: " + topped.map((b) => `${b.day} ${Number(b.kwh).toFixed(1)} kWh`).join("; ") + "."
      : "No daily energy yet.",
    textAltSr: topped.length
      ? "Top days: " + topped.map((b) => `${dayLabel(b.day)} ${Number(b.kwh).toFixed(1)} kWh`).join("; ") + "."
      : "No daily energy yet.",
    range: 31,
    caption: CAPTION_30,
    window: w,
    windowTokens,
    windowLine: windowTokens.join(" · "),
    windowSr,
    avgPct: w.avgKwh == null || !(m.maxY > 0) ? null : Math.min(100, (w.avgKwh / m.maxY) * 100),
  };
}
