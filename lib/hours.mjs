/**
 * v0.81 — pure hourly energy bar model (Europe/Lisbon).
 * API today returns buckets only through the current hour
 * (magneto-api energy_hours.py through_current); client draws the full day frame.
 */

export const TZ = "Europe/Lisbon";
export const PARTIAL_OPACITY = 0.4;
export const LIVE_OPACITY = 1;
export const EMPTY_OPACITY = 0.25;
export const SCALE_FLOOR = 1.0;
export const SCALE_STEP = 0.5;

/** @param {string} dayIso YYYY-MM-DD @param {string} [timeZone] */
export function listHourStarts(dayIso, timeZone = TZ) {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
    timeZoneName: "longOffset",
  });
  function parts(ms) {
    const bag = Object.fromEntries(
      dtf.formatToParts(new Date(ms)).map((p) => [p.type, p.value]),
    );
    const date = `${bag.year}-${bag.month}-${bag.day}`;
    let off = bag.timeZoneName || "GMT";
    let offset = "+00:00";
    if (off !== "GMT" && off !== "UTC") {
      const m = off.match(/GMT([+-])(\d+)(?::?(\d+))?/);
      if (m) {
        offset = `${m[1]}${String(m[2]).padStart(2, "0")}:${String(m[3] || "0").padStart(2, "0")}`;
      }
    }
    return {
      date,
      minute: +bag.minute,
      second: +bag.second,
      iso: `${date}T${bag.hour}:${bag.minute}:${bag.second}${offset}`,
    };
  }
  const base = Date.parse(`${dayIso}T00:00:00Z`) - 6 * 3600 * 1000;
  const out = [];
  for (let i = 0; i < 48 * 60; i++) {
    const p = parts(base + i * 60 * 1000);
    if (p.date !== dayIso) continue;
    if (p.minute === 0 && p.second === 0) {
      if (!out.length || out[out.length - 1] !== p.iso) out.push(p.iso);
    }
  }
  return out;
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

/** @param {string} startIso */
export function hourLabelHH(startIso) {
  const m = startIso.match(/T(\d{2}):/);
  return m ? m[1] : "";
}

/** @param {object} bar */
export function tooltipFor(bar, nextStart) {
  const hh = hourLabelHH(bar.start);
  let end = "??";
  if (nextStart) end = hourLabelHH(nextStart);
  else {
    const n = (parseInt(hh, 10) + 1) % 24;
    end = String(n).padStart(2, "0");
  }
  const off = (bar.start.match(/([+-]\d{2}:\d{2})$/) || [])[1] || "";
  let t = `${hh}:00–${end}:00`;
  if (off) t += ` (${off})`;
  // API kwh as Energy today: one decimal (0.1 → "0.1")
  const kShow =
    typeof bar.kwh === "number" && Number.isFinite(bar.kwh)
      ? Number(bar.kwh).toFixed(1)
      : "0.0";
  let s = `${t} · ${kShow} kWh`;
  if (bar.in_progress) s += " · in progress";
  else if (bar.partial) s += " · partial";
  if (bar.future) s += " · future";
  return s;
}

/**
 * Full-day bar model from /energy/hours JSON (or error).
 * @param {object|null} api
 * @param {{ kind?: string, message?: string }|null} err
 */
export function buildBarModel(api, err = null) {
  if (err) {
    return {
      ok: false,
      errorLine: err.message || "hours unavailable",
      bars: [],
      maxY: SCALE_FLOOR,
      maxLabel: `${SCALE_FLOOR.toFixed(1)} kWh`,
      day: null,
      axisLabels: ["00", "06", "12", "18"],
    };
  }
  if (!api || typeof api !== "object" || !api.today || !Array.isArray(api.today.buckets)) {
    return buildBarModel(null, { message: "hours unavailable" });
  }
  const day = String(api.today.day || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return buildBarModel(null, { message: "hours unavailable" });
  }
  const frame = listHourStarts(day, typeof api.tz === "string" ? api.tz : TZ);
  const by = new Map();
  for (const b of api.today.buckets) {
    if (b && typeof b.start === "string") by.set(b.start, b);
  }
  // Current hour = last in_progress from API, or last API bucket start
  let curStart = null;
  for (const b of api.today.buckets) {
    if (b && b.in_progress) curStart = b.start;
  }
  if (!curStart && api.today.buckets.length) {
    curStart = api.today.buckets[api.today.buckets.length - 1].start;
  }
  const curIdx = curStart ? frame.indexOf(curStart) : -1;

  const bars = frame.map((start, i) => {
    const b = by.get(start);
    const future = curIdx >= 0 ? i > curIdx : false;
    if (!b) {
      return {
        start,
        kwh: 0,
        wh: 0,
        partial: false,
        in_progress: false,
        empty: true,
        future,
        opacity: future ? EMPTY_OPACITY : EMPTY_OPACITY,
        heightPct: 0,
      };
    }
    const kwh = typeof b.kwh === "number" && Number.isFinite(b.kwh) ? b.kwh : 0;
    const in_progress = Boolean(b.in_progress);
    const partial = Boolean(b.partial) && !in_progress;
    return {
      start,
      kwh,
      wh: typeof b.wh === "number" ? b.wh : 0,
      partial,
      in_progress,
      empty: kwh <= 0 && !in_progress,
      future: false,
      opacity: in_progress ? LIVE_OPACITY : partial ? PARTIAL_OPACITY : LIVE_OPACITY,
      heightPct: 0, // filled after scale
    };
  });

  const { maxY, label } = scaleMaxKwh(bars.map((b) => b.kwh));
  for (const b of bars) {
    b.heightPct = maxY > 0 ? Math.min(100, (b.kwh / maxY) * 100) : 0;
    b.tooltip = tooltipFor(b, frame[frame.indexOf(b.start) + 1]);
  }

  return {
    ok: true,
    errorLine: null,
    bars,
    maxY,
    maxLabel: label,
    day,
    axisLabels: ["00", "06", "12", "18"],
    ariaLabel: (() => {
      const topped = [...bars].filter((b) => b.kwh > 0).sort((a, b) => b.kwh - a.kwh).slice(0, 3);
      const peaks = topped
        .map((b) => `${hourLabelHH(b.start)}:00 ${Number(b.kwh).toFixed(1)} kWh`)
        .join(", ");
      return `Today hourly energy, max ${label}${peaks ? `, peaks ${peaks}` : ""}`;
    })(),
    textAlt: (() => {
      const topped = [...bars].filter((b) => b.kwh > 0).sort((a, b) => b.kwh - a.kwh).slice(0, 3);
      if (!topped.length) return "No hourly energy yet.";
      return "Top hours: " + topped.map((b) => `${hourLabelHH(b.start)}:00 ${Number(b.kwh).toFixed(1)} kWh`).join("; ") + ".";
    })(),
  };
}

/** Map fetch failure to strip error (never touches Energy today card). */
export function errorFromHttp(status, detail) {
  if (status === 401) return { message: "hours unavailable" };
  if (status === 504) return { message: "hours stale" };
  if (status === 503) return { message: "hours unavailable" };
  if (status === 0) return { message: "hours unavailable" };
  return { message: "hours unavailable" };
}
