import type { CSSProperties } from "react";
import { buildBarModel, CAPTION } from "@/lib/hours.mjs";

export type EnergyHoursResult =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string; status?: number };

const wrap: CSSProperties = {
  marginTop: 10,
  position: "relative",
};

const track: CSSProperties = {
  display: "flex",
  alignItems: "flex-end",
  gap: 2,
  height: 56,
  borderBottom: "1px solid rgba(255,255,255,0.12)",
  paddingTop: 14,
};

const axis: CSSProperties = {
  position: "relative",
  height: "1.1em",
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

/** v1.04: one strip per page (app/page.tsx), so a stable literal id (server component, no useId). */
const AXIS_DESC_ID = "energy-hours-axis-desc";

export default function EnergyHoursStrip({ hours }: { hours: EnergyHoursResult }) {
  let model;
  try {
    model = hours.ok
      ? buildBarModel(hours.data)
      : buildBarModel(null, { message: "hours unavailable" });
  } catch {
    model = buildBarModel(null, { message: "hours unavailable" });
  }

  if (!model.ok) {
    return (
      <div className="energy-hours" data-energy-hours="1" style={wrap}>
        <p style={errLine}>{model.errorLine}</p>
      </div>
    );
  }

  return (
    <div
      className="energy-hours"
      data-energy-hours="1"
      role="group"
      aria-label={model.ariaLabel}
      aria-describedby={AXIS_DESC_ID}
      style={wrap}
    >
      <span style={capLbl} aria-hidden="true" data-caption="1">{CAPTION}</span>
      <span style={maxLbl} aria-hidden="true">max {model.maxLabel}</span>
      <div style={track} role="list">
        {model.bars.map((b) => {
          const isGap = b.state === "gap";
          const isSlot = b.future || (b.empty && b.kwh <= 0 && !b.in_progress);
          const h = isSlot
            ? 2
            : Math.max(b.heightPct, b.kwh > 0 || b.in_progress ? 4 : 0);
          return (
            <div
              key={b.start}
              role="listitem"
              title={b.tooltip}
              aria-label={b.tooltip}
              data-state={b.state}
              style={{
                flex: 1,
                minWidth: 0,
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
                boxShadow: isGap
                  ? undefined
                  : isSlot
                    ? "inset 0 0 0 1px rgba(255,255,255,0.08)"
                    : b.in_progress
                      ? LIVE_EDGE
                      : undefined,
                alignSelf: "flex-end",
              }}
            />
          );
        })}
      </div>
      <div style={axis} aria-hidden="true">
        {model.axisLabels.map((l) => {
          const lab = typeof l === "string" ? l : l.label;
          const pct = typeof l === "string" ? 0 : l.pct;
          return (
            <span
              key={lab}
              data-axis-label={lab}
              data-axis-pct={String(pct)}
              style={{ position: "absolute", left: `${pct}%` }}
            >
              {lab}
            </span>
          );
        })}
      </div>
      <p style={srOnly}>{model.textAlt}</p>
      {/* v1.04: the axis read once, as the group's description (target aria-hidden → no double read) */}
      <span id={AXIS_DESC_ID} aria-hidden="true" style={srOnly} data-axis-desc="1">
        {model.axisDesc}
      </span>
    </div>
  );
}
