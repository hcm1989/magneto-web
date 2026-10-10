import type { CSSProperties } from "react";
import { buildBarModel } from "@/lib/hours.mjs";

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
      role="img"
      aria-label={model.ariaLabel}
      style={wrap}
    >
      <span style={maxLbl}>{model.maxLabel}</span>
      <div style={track}>
        {model.bars.map((b) => {
          const isSlot = b.future || (b.empty && b.kwh <= 0 && !b.in_progress);
          const h = isSlot
            ? 2
            : Math.max(b.heightPct, b.kwh > 0 || b.in_progress ? 4 : 0);
          return (
            <div
              key={b.start}
              title={b.tooltip}
              aria-label={b.tooltip}
              style={{
                flex: 1,
                minWidth: 0,
                height: isSlot ? 2 : `${h}%`,
                background: isSlot
                  ? "transparent"
                  : b.in_progress
                    ? "rgba(110, 231, 168, 0.85)"
                    : "rgba(110, 231, 168, 0.55)",
                opacity: b.opacity,
                borderRadius: "2px 2px 0 0",
                boxShadow: isSlot ? "inset 0 0 0 1px rgba(255,255,255,0.08)" : undefined,
                alignSelf: "flex-end",
              }}
            />
          );
        })}
      </div>
      <div style={axis}>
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
    </div>
  );
}
