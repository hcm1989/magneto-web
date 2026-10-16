"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  buildDayBarModel,
  CAPTION,
  DAYS_POLL_MS,
  UNAVAILABLE,
  WEEK_DESC_ID,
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

const axis: CSSProperties = {
  display: "flex",
  gap: 4,
  marginTop: 4,
  fontSize: "0.7rem",
  opacity: 0.45,
  fontVariantNumeric: "tabular-nums",
};

const maxLbl: CSSProperties = {
  position: "absolute",
  top: 0,
  right: 0,
  fontSize: "0.65rem",
  opacity: 0.5,
  fontVariantNumeric: "tabular-nums",
};

/** v0.95: caption (left) in the same row as the max label (right). */
const capLbl: CSSProperties = {
  position: "absolute",
  top: 0,
  left: 0,
  fontSize: "0.65rem",
  opacity: 0.5,
};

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

  useEffect(() => {
    const gate = gateRef.current;
    let active: ReturnType<typeof createIngestPoller> | null = null;

    const fetchOnce = async () => {
      const id = gate.start();
      try {
        const res = await fetch("/api/days", { cache: "no-store" });
        const data = (await res.json()) as Result;
        if (!gate.isCurrent(id)) return;
        setResult(data);
      } catch {
        if (!gate.isCurrent(id)) return;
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
  }, []);

  let model;
  try {
    model =
      result == null
        ? null
        : result.ok
          ? buildDayBarModel(result.data)
          : buildDayBarModel(null, { message: UNAVAILABLE });
  } catch {
    model = buildDayBarModel(null, { message: UNAVAILABLE });
  }

  if (model == null) {
    return (
      <div className="energy-days" data-energy-days="1" style={wrap}>
        <p style={errLine}>…</p>
      </div>
    );
  }

  if (!model.ok) {
    return (
      <div className="energy-days" data-energy-days="1" style={wrap}>
        <p style={errLine}>{model.errorLine}</p>
      </div>
    );
  }

  return (
    <div
      className="energy-days"
      data-energy-days="1"
      role="group"
      aria-label={model.ariaLabel}
      aria-describedby={WEEK_DESC_ID}
      style={wrap}
    >
      <span style={capLbl} aria-hidden="true" data-caption="1">{CAPTION}</span>
      <span style={maxLbl} aria-hidden="true">max {model.maxLabel}</span>
      <div style={track} role="list">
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
              aria-label={b.tooltip}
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
      {/* v1.05 (Benje): the ISO text stays as is but is hidden from screen readers; they hear the
          "Mon 12 Oct" copy instead, then the week sentence once via aria-describedby. */}
      <p style={srOnly} aria-hidden="true" data-text-alt="1">{model.textAlt}</p>
      <span style={srOnly} data-text-alt-sr="1">{model.textAltSr}</span>
      <span id={WEEK_DESC_ID} aria-hidden="true" style={srOnly} data-week-desc="1">
        {model.weekDesc}
      </span>
    </div>
  );
}
