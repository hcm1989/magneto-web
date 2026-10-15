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
export const CAPTION = "Today by hour";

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

/** Safe TZ: only Europe/Lisbon (or validated); unknown → TZ constant. */
export function resolveTz(tz) {
  if (typeof tz !== "string" || !tz) return TZ;
  if (tz === TZ) return TZ;
  try {
    // Probe — throws RangeError for unknown zones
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

/** @param {string} startIso */
export function hourLabelHH(startIso) {
  const m = String(startIso).match(/T(\d{2}):/);
  return m ? m[1] : "";
}

/**
 * Axis labels at frame slot positions: left = idx/n × 100%.
 * @param {string[]} frame
 * @returns {{ label: string, idx: number, pct: number }[]}
 */
export function axisLabelSlots(frame) {
  const n = frame.length || 1;
  const wanted = ["00", "06", "12", "18"];
  const out = [];
  for (const h of wanted) {
    const idx = frame.findIndex((s) => s.includes(`T${h}:`));
    if (idx >= 0) out.push({ label: h, idx, pct: (idx / n) * 100 });
  }
  return out;
}

/** v0.95: hourly energy text — exact Wh below 1 kWh, 2-decimal kWh from 1 kWh up. */
export const WH_KWH_BOUNDARY = 1000;
export function formatEnergyWh(wh) {
  const w = typeof wh === "number" && Number.isFinite(wh) ? Math.max(0, Math.round(wh)) : 0;
  return w < WH_KWH_BOUNDARY ? `${w} Wh` : `${(w / 1000).toFixed(2)} kWh`;
}

/**
 * v0.95 tooltip (also the per-bar screen-reader label). UTC offset only when showOffset (DST day:
 * the frame is not 24 slots). Future hours never claim a value; a gap says "no data".
 * @param {object} bar
 * @param {string} [nextStart]
 * @param {boolean} [showOffset]
 */
export function tooltipFor(bar, nextStart, showOffset = false) {
  const hh = hourLabelHH(bar.start);
  let end = "??";
  let off = (String(bar.start).match(/([+-]\d{2}:\d{2})$/) || [])[1] || "";
  if (nextStart) {
    end = hourLabelHH(nextStart);
    const nextOff = (String(nextStart).match(/([+-]\d{2}:\d{2})$/) || [])[1] || "";
    // DST fold: repeated clock hour — show end as next distinct hour + end offset
    // e.g. 01:00(+01) → 01:00(+00) becomes "01:00–02:00 (+00:00)"
    if (end === hh && nextOff) {
      end = String((parseInt(end, 10) + 1) % 24).padStart(2, "0");
      off = nextOff;
    }
  } else {
    end = String((parseInt(hh, 10) + 1) % 24).padStart(2, "0");
  }
  let t = `${hh}:00–${end}:00`;
  if (showOffset && off) t += ` (${off})`;
  if (bar.future) return `${t} · later today`;
  if (bar.gap) return `${t} · no data`;
  const wh =
    typeof bar.wh === "number" && Number.isFinite(bar.wh)
      ? bar.wh
      : typeof bar.kwh === "number" && Number.isFinite(bar.kwh)
        ? bar.kwh * 1000
        : 0;
  if (bar.in_progress) return `${t} · ${formatEnergyWh(wh)} so far`;
  return `${t} · ${formatEnergyWh(wh)}` + (bar.partial ? " · partial" : "");
}

/**
 * Full-day bar model from /energy/hours JSON (or error).
 * Never throws on malformed API data.
 * @param {object|null} api
 * @param {{ kind?: string, message?: string }|null} err
 */
export function buildBarModel(api, err = null) {
  try {
    return buildBarModelInner(api, err);
  } catch {
    return {
      ok: false,
      errorLine: "hours unavailable",
      bars: [],
      maxY: SCALE_FLOOR,
      maxLabel: `${SCALE_FLOOR.toFixed(1)} kWh`,
      day: null,
      axisLabels: [
        { label: "00", idx: 0, pct: 0 },
        { label: "06", idx: 6, pct: 25 },
        { label: "12", idx: 12, pct: 50 },
        { label: "18", idx: 18, pct: 75 },
      ],
      ariaLabel: "Hourly energy unavailable",
      textAlt: "Hourly energy unavailable.",
    };
  }
}

function buildBarModelInner(api, err) {
  if (err) {
    return {
      ok: false,
      errorLine: err.message || "hours unavailable",
      bars: [],
      maxY: SCALE_FLOOR,
      maxLabel: `${SCALE_FLOOR.toFixed(1)} kWh`,
      day: null,
      axisLabels: [
        { label: "00", idx: 0, pct: 0 },
        { label: "06", idx: 6, pct: 25 },
        { label: "12", idx: 12, pct: 50 },
        { label: "18", idx: 18, pct: 75 },
      ],
      ariaLabel: "Hourly energy unavailable",
      textAlt: "Hourly energy unavailable.",
    };
  }
  if (!api || typeof api !== "object" || !api.today || !Array.isArray(api.today.buckets)) {
    return buildBarModelInner(null, { message: "hours unavailable" });
  }
  const day = String(api.today.day || "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    return buildBarModelInner(null, { message: "hours unavailable" });
  }
  const tz = resolveTz(typeof api.tz === "string" ? api.tz : TZ);
  const frame = listHourStarts(day, tz);
  const by = new Map();
  for (const b of api.today.buckets) {
    if (b && typeof b.start === "string") by.set(b.start, b);
  }
  let curStart = null;
  for (const b of api.today.buckets) {
    if (b && b.in_progress && typeof b.start === "string") curStart = b.start;
  }
  if (!curStart) {
    for (let i = api.today.buckets.length - 1; i >= 0; i--) {
      const b = api.today.buckets[i];
      if (b && typeof b.start === "string") {
        curStart = b.start;
        break;
      }
    }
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
        gap: !future, // v0.95: a past hour with no bucket is missing data, not zero
        state: future ? "future" : "gap",
        opacity: EMPTY_OPACITY,
        heightPct: 0,
      };
    }
    // v0.95: exact Wh when present (API kwh is rounded to tenths); clamp negatives to 0
    let kwhApi = typeof b.kwh === "number" && Number.isFinite(b.kwh) ? b.kwh : 0;
    if (kwhApi < 0) kwhApi = 0;
    const whOk = typeof b.wh === "number" && Number.isFinite(b.wh);
    const wh = whOk ? Math.max(0, b.wh) : kwhApi * 1000;
    const kwh = wh / 1000;
    const in_progress = Boolean(b.in_progress);
    const partial = Boolean(b.partial) && !in_progress;
    const empty = wh <= 0 && !in_progress;
    const gap = partial && wh <= 0; // API: past empty hour → partial (gap / boot)
    return {
      start,
      kwh,
      wh,
      partial,
      in_progress,
      empty,
      future: false,
      gap,
      state: in_progress ? "live" : gap ? "gap" : empty ? "zero" : partial ? "partial" : "value",
      opacity: in_progress ? LIVE_OPACITY : partial ? PARTIAL_OPACITY : LIVE_OPACITY,
      heightPct: 0,
    };
  });

  const { maxY, label } = scaleMaxKwh(bars.map((b) => b.kwh));
  for (const b of bars) {
    b.heightPct = maxY > 0 ? Math.min(100, (b.kwh / maxY) * 100) : 0;
    b.tooltip = tooltipFor(b, frame[frame.indexOf(b.start) + 1], frame.length !== 24);
  }

  const axisLabels = axisLabelSlots(frame);

  return {
    ok: true,
    errorLine: null,
    bars,
    maxY,
    maxLabel: label,
    day,
    axisLabels,
    ariaLabel: (() => {
      const topped = [...bars].filter((b) => b.kwh > 0).sort((a, b) => b.kwh - a.kwh).slice(0, 3);
      const peaks = topped
        .map((b) => `${hourLabelHH(b.start)}:00 ${formatEnergyWh(b.wh)}`)
        .join(", ");
      return `Today by hour, max ${label}${peaks ? `, peaks ${peaks}` : ""}`;
    })(),
    textAlt: (() => {
      const topped = [...bars].filter((b) => b.kwh > 0).sort((a, b) => b.kwh - a.kwh).slice(0, 3);
      if (!topped.length) return "No hourly energy yet.";
      return (
        "Top hours: " +
        topped.map((b) => `${hourLabelHH(b.start)}:00 ${formatEnergyWh(b.wh)}`).join("; ") +
        "."
      );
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
