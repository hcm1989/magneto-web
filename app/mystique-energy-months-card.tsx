"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { C_AMBER, C_GREY, cardErrColor, isWaiting } from "@/lib/waiting.mjs";
import {
  CAPTION,
  E_BAD,
  REFRESHING,
  TITLE,
  createEnergyMonthsScheduler,
  energyMonthsLines,
  type EnergyMonthBar,
  type EnergyMonthsScheduler,
  type EnergyMonthsView,
} from "@/lib/energy-months.mjs";
import { labelPlan } from "@/lib/energy-months-labels.mjs";

/**
 * v1.65: read-only Mystique monthly energy card.
 * Own 300 s chain on /api/energy-months (never the 12 s page tick). Months stay 12.
 * The generation counter lives in `gen` (useRef). Text nodes and divs only.
 */
const CYAN = "#7dd3fc";

const host: CSSProperties = {
  position: "relative",
  overflow: "hidden",
  border: "1px solid #2a3540",
  borderRadius: 12,
  padding: "1.25rem 1.35rem",
  marginBottom: "1rem",
  background: "#161d24",
  cursor: "default",
  minWidth: 0,
};

const accent: CSSProperties = {
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  height: 2,
  background: "linear-gradient(90deg, rgba(125,211,252,0.85), rgba(125,211,252,0.15) 55%, rgba(125,211,252,0) 100%)",
};

const titleS: CSSProperties = {
  fontSize: "0.75rem",
  fontWeight: 600,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  opacity: 0.65,
  margin: "0 0 0.35rem",
};

const captionS: CSSProperties = {
  margin: "0 0 0.65rem",
  fontSize: "0.75rem",
  lineHeight: 1.45,
  color: "#9ca3af",
};

const listS: CSSProperties = {
  display: "flex",
  alignItems: "flex-end",
  gap: 4,
  height: 148,
  margin: "0.35rem 0 0",
};

const itemS: CSSProperties = {
  flex: "1 1 0",
  minWidth: 0,
  height: "100%",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "flex-end",
};

const plotS: CSSProperties = {
  flex: "1 1 auto",
  width: "100%",
  display: "flex",
  alignItems: "flex-end",
  justifyContent: "center",
  minHeight: 0,
};

const numS: CSSProperties = {
  marginTop: 4,
  fontSize: "0.62rem",
  lineHeight: 1.2,
  color: "#e5e7eb",
  fontVariantNumeric: "tabular-nums",
  textAlign: "center",
  whiteSpace: "nowrap",
};

const tickS: CSSProperties = {
  marginTop: 2,
  fontSize: "0.6rem",
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  color: C_GREY,
  textAlign: "center",
  whiteSpace: "nowrap",
};

const footS: CSSProperties = {
  margin: "0.55rem 0 0",
  fontSize: "0.72rem",
  color: C_GREY,
  letterSpacing: "0.04em",
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
};

function barStyle(bar: EnergyMonthBar): CSSProperties {
  const h = bar.heightPct == null ? 0 : Math.max(0, Math.min(100, bar.heightPct));
  if (bar.slot === "unknown") {
    return {
      width: "70%",
      height: 28,
      boxSizing: "border-box",
      border: "1px dashed #6b7280",
      background: "transparent",
    };
  }
  if (bar.slot === "pending") {
    return {
      width: "70%",
      height: 28,
      boxSizing: "border-box",
      border: "1px solid #2a3540",
      background: "transparent",
    };
  }
  if (bar.slot === "progress") {
    return {
      width: "70%",
      height: `${h}%`,
      minHeight: h > 0 ? 4 : 0,
      boxSizing: "border-box",
      border: `1px solid ${CYAN}`,
      backgroundImage:
        "repeating-linear-gradient(135deg, transparent, transparent 3px, rgba(125,211,252,0.45) 3px, rgba(125,211,252,0.45) 5px)",
      backgroundColor: "transparent",
    };
  }
  if (bar.slot === "partial") {
    return {
      width: "70%",
      height: `${h}%`,
      minHeight: h > 0 ? 6 : 0,
      boxSizing: "border-box",
      background: `linear-gradient(${C_AMBER}, ${C_AMBER} 5px, ${CYAN} 5px)`,
    };
  }
  return {
    width: "70%",
    height: `${h}%`,
    minHeight: h > 0 ? 4 : 0,
    boxSizing: "border-box",
    background: CYAN,
  };
}

function Bars({ bars }: { bars: EnergyMonthBar[] }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [w, setW] = useState<number | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver((es) => {
      const r = es[0];
      if (r) setW(Math.round(r.contentRect.width * 100) / 100);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const plan = labelPlan(w, bars.map((b) => b.mark), bars.map((b) => b.month));
  const listStyle = plan.values === "stagger" ? { ...listS, height: "calc(148px + 0.93rem)" } : listS;
  return (
    <div ref={ref} role="list" style={listStyle} data-energy-months-bars="1" data-plan={plan.key}>
      {bars.map((bar, i) => (
        <div
          key={bar.month}
          role="listitem"
          title={bar.title}
          aria-label={bar.aria}
          data-energy-months-bar={bar.month}
          data-status={bar.status}
          style={itemS}
        >
          <div style={plotS}>
            <div style={barStyle(bar)} aria-hidden="true" />
          </div>
          <span
            style={{
              ...numS,
              color: bar.kwhText == null ? C_GREY : "#e5e7eb",
              ...(plan.values === "stagger"
                ? plan.valueRow[i] === 1
                  ? { display: "block", height: "2.7em", boxSizing: "border-box", paddingTop: "1.5em" }
                  : { display: "block", height: "2.7em", boxSizing: "border-box" }
                : null),
              visibility: plan.values === "hidden" ? "hidden" : "visible",
            }}
            data-energy-months-value="1"
            data-label-row={plan.valueRow[i]}
            aria-hidden="true"
          >
            {bar.mark}
          </span>
          <span
            style={{ ...tickS, visibility: plan.tickShown[i] ? "visible" : "hidden" }}
            data-energy-months-tick="1"
            aria-hidden="true"
          >
            {bar.tick}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function MystiqueEnergyMonthsCard({
  initialView = null,
}: {
  initialView?: EnergyMonthsView | null;
}) {
  const [view, setView] = useState<EnergyMonthsView>(initialView ?? { kind: "refreshing" });
  const gen = useRef(0);
  const schedRef = useRef<EnergyMonthsScheduler | null>(null);

  useEffect(() => {
    let remove = () => {};
    const sched = createEnergyMonthsScheduler({
      hidden: () => document.hidden,
      onLine: () => navigator.onLine,
      now: () => performance.now(),
      setView,
      fetch: (url, init) => fetch(url, init),
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
      removeListeners: () => remove(),
      onGen: (g) => {
        gen.current = g;
      },
    });
    schedRef.current = sched;
    const onVis = () => {
      if (document.hidden) sched.onHidden();
      else sched.onVisible();
    };
    const onOff = () => sched.onOffline();
    const onOn = () => sched.onOnline();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("offline", onOff);
    window.addEventListener("online", onOn);
    remove = () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("offline", onOff);
      window.removeEventListener("online", onOn);
    };
    sched.mount();
    return () => {
      sched.unmount();
      if (schedRef.current === sched) schedRef.current = null;
    };
  }, []);

  const shown = view.kind === "data" ? energyMonthsLines(view.data) : null;
  const errorText = view.kind === "error" ? view.error : view.kind === "data" && !shown ? E_BAD : null;
  const errColor = errorText ? cardErrColor({ error: errorText }) : undefined;
  const dim = view.kind === "data" && view.dim === true;

  return (
    <section style={host} aria-label="Mystique energy by month" data-energy-months="1">
      <div style={accent} aria-hidden="true" />
      <h2 style={titleS}>{TITLE}</h2>
      <p style={captionS} data-energy-months-caption="1">{CAPTION}</p>
      {errorText ? (
        <p
          className={isWaiting(errorText) ? "waiting" : undefined}
          style={{ margin: "0.5rem 0 0", fontSize: "0.85rem", color: errColor }}
          data-energy-months-error="1"
        >
          {errorText}
        </p>
      ) : view.kind === "refreshing" || !shown ? (
        <p style={{ margin: "0.5rem 0 0", fontSize: "0.85rem", color: C_GREY }} data-energy-months-refreshing="1">{REFRESHING}</p>
      ) : (
        <div style={{ opacity: dim ? 0.45 : 1 }} data-energy-months-dim={dim ? "1" : "0"}>
          {shown.historyNote ? (
            <p style={{ margin: "0 0 0.35rem", fontSize: "0.75rem", color: C_GREY }} data-energy-months-history="1">
              {shown.historyNote}
            </p>
          ) : null}
          <Bars bars={shown.bars} />
          {view.kind === "data" && view.staleNote ? (
            <p style={{ margin: "0.45rem 0 0", fontSize: "0.75rem", color: C_GREY }} data-energy-months-stale="1">{view.staleNote}</p>
          ) : null}
          <p style={footS} data-energy-months-footer="1">{shown.footer}</p>
        </div>
      )}
    </section>
  );
}
