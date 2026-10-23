"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  buildDayBarModel,
  CAPTION,
  CAPTION_30,
  DAYS_POLL_MS,
  normalizeDaysRange,
  readStoredRange,
  UNAVAILABLE,
  WEEK_DESC_ID,
  writeStoredRange,
  type DaysRange,
} from "@/lib/days.mjs";
import { createApplyGate, createIngestPoller } from "@/lib/ingest.mjs";

type Result =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string };

const wrap: CSSProperties = {
  marginTop: 10,
  position: "relative",
};

const track: CSSProperties = {
  display: "flex",
  alignItems: "flex-end",
  gap: 4,
  height: 56,
  borderBottom: "1px solid rgba(255,255,255,0.12)",
  paddingTop: 14,
};

/** v1.39 (30 d only): 31 bars need the tighter gap; 7 d keeps `track` untouched. */
const trackWide: CSSProperties = { ...track, gap: 2 };

const axis: CSSProperties = {
  display: "flex",
  gap: 4,
  marginTop: 4,
  fontSize: "0.7rem",
  opacity: 0.45,
  fontVariantNumeric: "tabular-nums",
};

const axisWide: CSSProperties = { ...axis, gap: 2 };

/** Thinned 30 d labels ("6") are wider than a bar: flex-centre so they overflow both sides evenly. */
const axisSlot: CSSProperties = {
  flex: 1,
  minWidth: 0,
  display: "flex",
  justifyContent: "center",
  position: "relative",
  whiteSpace: "nowrap",
};

/** 1 px tick under the 23 h / 25 h day (the tooltip and SR text carry the words). */
const dstTick: CSSProperties = {
  position: "absolute",
  top: -4,
  left: "50%",
  width: 1,
  height: 4,
  background: "rgba(125, 211, 252, 0.85)",
};

const maxLbl: CSSProperties = {
  position: "absolute",
  top: 0,
  right: 0,
  fontSize: "0.65rem",
  opacity: 0.5,
  fontVariantNumeric: "tabular-nums",
};

/**
 * v1.39: the caption is also the 7 d / 30 d switch. The button sits where the caption sat;
 * padding + negative offset give a ≥24 px tap target without moving the caption text.
 */
const capBtn: CSSProperties = {
  position: "absolute",
  top: -7,
  left: -8,
  padding: "7px 8px",
  minHeight: 24,
  boxSizing: "border-box",
  margin: 0,
  border: 0,
  background: "transparent",
  color: "inherit",
  font: "inherit",
  lineHeight: 1,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
};

const capTxt: CSSProperties = {
  fontSize: "0.65rem",
  opacity: 0.5,
};

const pips: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 3,
};

const pip = (on: boolean): CSSProperties => ({
  display: "inline-block",
  width: on ? 10 : 4,
  height: 4,
  borderRadius: 2,
  background: on ? "rgba(110, 231, 168, 0.85)" : "rgba(255, 255, 255, 0.3)",
});

/** v1.39 (30 d only): average over full days, as a quiet dashed line across the bars. */
const AVG_LINE = "1px dashed rgba(125, 211, 252, 0.55)";
/** Track geometry: bars live in the 56 px below the 14 px caption row. */
const TRACK_TOP = 14;
const TRACK_H = 56;

const windowLine: CSSProperties = {
  marginTop: 6,
  fontSize: "0.7rem",
  opacity: 0.6,
  letterSpacing: "0.04em",
  fontVariantNumeric: "tabular-nums",
};

const nowrap: CSSProperties = { whiteSpace: "nowrap" };

/** v1.41 (N3): old content dims to half its opacity while a new range loads (desktop v1.40 uses 0.5 too). */
const PENDING_OPACITY = 0.5;

function safeStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** v0.95: quiet "live edge" on the in-progress bar; dashed outline for missing data. */
const LIVE_EDGE = "inset 0 1px 0 rgba(229, 231, 235, 0.6)";
const GAP_BORDER = "1px dashed rgba(255, 255, 255, 0.18)";

const errLine: CSSProperties = {
  margin: "8px 0 0",
  fontSize: "0.8rem",
  opacity: 0.55,
  color: "#9ca3af",
};

const srOnly: CSSProperties = {
  position: "absolute",
  width: 1,
  height: 1,
  padding: 0,
  margin: -1,
  overflow: "hidden",
  clip: "rect(0,0,0,0)",
  whiteSpace: "nowrap",
  border: 0,
};

const markerStyle: CSSProperties = {
  position: "absolute",
  top: -6,
  left: "50%",
  transform: "translateX(-50%)",
  width: 4,
  height: 4,
  borderRadius: "50%",
  background: "#9ca3af",
  opacity: 0.85,
};

export default function EnergyDaysStrip() {
  const [result, setResult] = useState<Result | null>(null);
  const gateRef = useRef(createApplyGate());
  // v1.39: requested range (7 = default) and the range the shown data was fetched for.
  const [rangeRaw, setRange] = useState<DaysRange>(7);
  const range = normalizeDaysRange(rangeRaw);
  const shownRangeRef = useRef<DaysRange>(7);
  const storageReadRef = useRef(false);
  // v1.41: the stored pick we are switching to on mount (0 = none). A replayed mount effect
  // (React StrictMode, dev only) still sees range 7 and must not fetch days=7 first.
  const pendingStoredRef = useRef<DaysRange | 0>(0);

  useEffect(() => {
    // Read the per-browser pick once, after mount (never during render: no hydration mismatch).
    if (!storageReadRef.current) {
      storageReadRef.current = true;
      const stored = readStoredRange(safeStorage());
      if (stored !== range) {
        pendingStoredRef.current = stored;
        setRange(stored);
        return;
      }
    }
    if (pendingStoredRef.current !== 0) {
      if (range !== pendingStoredRef.current) return;
      pendingStoredRef.current = 0;
    }
    const gate = gateRef.current;
    const url = range === 31 ? "/api/days?days=31" : "/api/days";
    let active: ReturnType<typeof createIngestPoller> | null = null;

    const fetchOnce = async () => {
      const id = gate.start();
      try {
        const res = await fetch(url, { cache: "no-store" });
        const data = (await res.json()) as Result;
        if (!gate.isCurrent(id)) return;
        shownRangeRef.current = range;
        setResult(data);
      } catch {
        if (!gate.isCurrent(id)) return;
        shownRangeRef.current = range;
        setResult({ ok: false, error: UNAVAILABLE });
      }
    };

    const begin = () => {
      active?.stop();
      active = createIngestPoller({
        fetchFn: fetchOnce,
        intervalMs: DAYS_POLL_MS,
        isHidden: () => document.hidden,
      });
      void active.start();
    };

    const onVis = () => {
      if (!document.hidden) begin();
      else active?.stop();
    };

    begin();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      active?.stop();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [range]);

  const shown = normalizeDaysRange(shownRangeRef.current);
  // v1.41 (N3): a tap shows the new range on the button at once; the old bars stay, dimmed, until it lands.
  const pending = range !== shown;
  const busy = pending ? "true" : undefined;
  const dim = (st: CSSProperties): CSSProperties =>
    pending ? { ...st, opacity: (typeof st.opacity === "number" ? st.opacity : 1) * PENDING_OPACITY } : st;
  const toggle = () => {
    const next: DaysRange = range === 31 ? 7 : 31;
    writeStoredRange(safeStorage(), next);
    setRange(next);
  };
  const capButton = (
    <button
      type="button"
      onClick={toggle}
      aria-label={range === 31 ? "30 days and today, show last 7 days" : "Last 7 days, show 30 days and today"}
      data-days-toggle={range}
      style={capBtn}
    >
      <span style={capTxt} aria-hidden="true" data-caption="1">{range === 31 ? CAPTION_30 : CAPTION}</span>
      <span style={pips} aria-hidden="true">
        <span style={pip(range === 7)} data-pip="7" />
        <span style={pip(range === 31)} data-pip="31" />
      </span>
    </button>
  );

  let model;
  try {
    model =
      result == null
        ? null
        : result.ok
          ? shown === 31
            ? buildDayBarModel(result.data, null, { range: 31 })
            : buildDayBarModel(result.data)
          : buildDayBarModel(null, { message: UNAVAILABLE });
  } catch {
    model = buildDayBarModel(null, { message: UNAVAILABLE });
  }

  // v1.41 (N2): first load and both error states keep the switch (always the root's first child,
  // so React reuses the focused button across states).
  if (model == null || !model.ok) {
    return (
      <div className="energy-days" data-energy-days="1" aria-busy={busy} style={wrap}>
        {capButton}
        <p style={dim({ ...errLine, paddingTop: 14 })}>{model == null ? "…" : model.errorLine}</p>
      </div>
    );
  }

  const wide = shown === 31 && model.range === 31;

  return (
    <div
      className="energy-days"
      data-energy-days="1"
      role="group"
      aria-label={model.ariaLabel}
      aria-describedby={WEEK_DESC_ID}
      aria-busy={busy}
      style={wrap}
    >
      {capButton}
      <span style={dim(maxLbl)} aria-hidden="true">max {model.maxLabel}</span>
      {wide && model.avgPct != null ? (
        <span
          aria-hidden="true"
          data-avg-line="1"
          style={dim({
            position: "absolute",
            left: 0,
            right: 0,
            top: TRACK_TOP + TRACK_H - Math.round((model.avgPct / 100) * TRACK_H),
            borderTop: AVG_LINE,
            pointerEvents: "none",
            zIndex: 1,
          })}
        />
      ) : null}
      <div style={dim(wide ? trackWide : track)} role="list">
        {model.bars.map((b) => {
          const isSlot = b.empty;
          const isGap = b.state === "gap";
          const h = isSlot
            ? 2
            : Math.max(b.heightPct, b.kwh != null && b.kwh > 0 || b.in_progress ? 4 : 0);
          return (
            <div
              key={b.day}
              role="listitem"
              title={b.tooltip}
              data-state={b.state}
              data-day={b.day}
              data-partial={b.partial ? "1" : "0"}
              data-today={b.today || b.in_progress ? "1" : "0"}
              style={{
                flex: 1,
                minWidth: 0,
                position: "relative",
                height: isGap ? 6 : isSlot ? 2 : `${h}%`,
                boxSizing: "border-box",
                background: isSlot
                  ? "transparent"
                  : b.in_progress
                    ? "rgba(110, 231, 168, 0.85)"
                    : "rgba(110, 231, 168, 0.55)",
                opacity: b.opacity,
                borderRadius: "2px 2px 0 0",
                border: isGap ? GAP_BORDER : undefined,
                boxShadow: isGap ? undefined : isSlot ? "inset 0 0 0 1px rgba(255,255,255,0.08)" : b.in_progress ? LIVE_EDGE : undefined,
                alignSelf: "flex-end",
              }}
            >
              {b.marker ? <span style={markerStyle} data-partial-marker="1" /> : null}
            </div>
          );
        })}
      </div>
      {wide ? (
        <div style={axisWide} aria-hidden="true">
          {model.bars.map((b) => (
            <span
              key={b.day + "-lbl"}
              data-axis-label={b.label}
              data-day={b.day}
              style={axisSlot}
            >
              {b.dst_hours !== 24 ? <span style={dstTick} data-dst-tick={b.dst_hours} /> : null}
              {b.label}
            </span>
          ))}
        </div>
      ) : (
        <div style={axis} aria-hidden="true">
          {model.bars.map((b) => (
            <span
              key={b.day + "-lbl"}
              data-axis-label={b.label}
              data-day={b.day}
              style={{ flex: 1, textAlign: "center", minWidth: 0 }}
            >
              {b.label}
            </span>
          ))}
        </div>
      )}
      {wide && model.windowTokens ? (
        <div style={windowLine} aria-hidden="true" data-window-line="1">
          {model.windowTokens.map((t, i) => (
            <span key={t}>
              {i > 0 ? " · " : null}
              <span style={nowrap}>{t}</span>
            </span>
          ))}
        </div>
      ) : null}
      {/* v1.05 (Benje): the ISO text stays as is but is hidden from screen readers; they hear the
          "Mon 12 Oct" copy instead, then the week sentence once via aria-describedby. */}
      <p style={srOnly} aria-hidden="true" data-text-alt="1">{model.textAlt}</p>
      <span style={srOnly} data-text-alt-sr="1">{model.textAltSr}</span>
      <span id={WEEK_DESC_ID} aria-hidden="true" style={srOnly} data-week-desc="1">
        {model.weekDesc}
      </span>
      {wide && model.windowSr ? (
        <span style={srOnly} data-window-sr="1">{model.windowSr}</span>
      ) : null}
    </div>
  );
}
