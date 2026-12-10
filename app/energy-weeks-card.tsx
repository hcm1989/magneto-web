"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { C_AMBER, C_GREY, cardErrColor, isWaiting } from "@/lib/waiting.mjs";
import {
  CAPTION,
  E_BAD,
  E_OLD_API,
  REFRESHING,
  TITLE,
  WEEK_CHOICES,
  createEnergyWeeksScheduler,
  energyWeeksLines,
  type EnergyWeekBar,
  type EnergyWeeksScheduler,
  type EnergyWeeksView,
} from "@/lib/energy-weeks.mjs";

/**
 * v1.96: read-only Mystique ISO-week energy card.
 * Own 300 s chain on /api/energy-weeks (never the 12 s page tick). Weeks 8 by default; 8, 13, 26 or 57 by choice
 * (not persisted). Text nodes and divs only; the week-by-week table sits in a native details element.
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
const captionS: CSSProperties = { margin: "0 0 0.65rem", fontSize: "0.75rem", lineHeight: 1.45, color: "#9ca3af" };
const noteS: CSSProperties = { margin: "0 0 0.35rem", fontSize: "0.75rem", color: C_GREY };
const chipRow: CSSProperties = { display: "flex", gap: 6, flexWrap: "wrap", margin: "0 0 0.55rem" };
const chipS: CSSProperties = {
  font: "inherit",
  fontSize: "0.72rem",
  boxSizing: "border-box",
  minHeight: 24,
  padding: "0.25rem 0.6rem",
  borderRadius: 999,
  border: "1px solid #2a3540",
  background: "transparent",
  color: "#9ca3af",
  cursor: "pointer",
};
const chipOn: CSSProperties = { ...chipS, border: "1px solid " + CYAN, color: "#e5e7eb", background: "rgba(125,211,252,0.12)" };
const listS: CSSProperties = { display: "flex", alignItems: "flex-end", height: 148, margin: "0.35rem 0 0" };
const itemS: CSSProperties = {
  flex: "1 1 0",
  minWidth: 0,
  height: "100%",
  display: "flex",
  flexDirection: "column",
  alignItems: "center",
  justifyContent: "flex-end",
};
const plotS: CSSProperties = { flex: "1 1 auto", width: "100%", display: "flex", alignItems: "flex-end", justifyContent: "center", minHeight: 0 };
const numS: CSSProperties = {
  marginTop: 4,
  fontSize: "0.62rem",
  lineHeight: 1.2,
  fontVariantNumeric: "tabular-nums",
  textAlign: "center",
  whiteSpace: "nowrap",
};
const tickS: CSSProperties = {
  marginTop: 2,
  fontSize: "0.6rem",
  letterSpacing: "0.04em",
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
const cellS: CSSProperties = { padding: "0.15rem 0.5rem 0.15rem 0", verticalAlign: "top" };
const cellNoWrap: CSSProperties = { ...cellS, whiteSpace: "nowrap" };

function barStyle(bar: EnergyWeekBar): CSSProperties {
  const h = bar.heightPct == null ? 0 : Math.max(0, Math.min(100, bar.heightPct));
  const w = "min(70%, 56px)";
  if (bar.slot === "unknown") return { width: w, height: 28, boxSizing: "border-box", border: "1px dashed #6b7280", background: "transparent" };
  if (bar.slot === "pending") return { width: w, height: 28, boxSizing: "border-box", border: "1px solid #2a3540", background: "transparent" };
  if (bar.slot === "progress") {
    return {
      width: w,
      height: h + "%",
      minHeight: h > 0 ? 4 : 0,
      boxSizing: "border-box",
      border: "1px solid " + CYAN,
      backgroundImage:
        "repeating-linear-gradient(135deg, transparent, transparent 3px, rgba(125,211,252,0.45) 3px, rgba(125,211,252,0.45) 5px)",
      backgroundColor: "transparent",
    };
  }
  if (bar.slot === "partial") {
    return { width: w, height: h + "%", minHeight: h > 0 ? 6 : 0, boxSizing: "border-box", background: "linear-gradient(" + C_AMBER + ", " + C_AMBER + " 5px, " + CYAN + " 5px)" };
  }
  return { width: w, height: h + "%", minHeight: h > 0 ? 4 : 0, boxSizing: "border-box", background: CYAN };
}

function Bars({ bars }: { bars: EnergyWeekBar[] }) {
  const gap = bars.length > 13 ? 2 : 4;
  return (
    <div role="list" style={{ ...listS, gap }} data-energy-weeks-bars={String(bars.length)}>
      {bars.map((bar) => (
        <div key={bar.week} role="listitem" title={bar.title} aria-label={bar.aria} data-energy-weeks-bar={bar.week} data-status={bar.status} style={itemS}>
          <div style={plotS}>
            <div style={barStyle(bar)} aria-hidden="true" />
          </div>
          <span
            style={{ ...numS, color: bar.kwhText == null ? C_GREY : "#e5e7eb", display: bar.valueShown ? "block" : "none" }}
            data-energy-weeks-value="1"
            aria-hidden="true"
          >
            {bar.mark}
          </span>
          <span style={{ ...tickS, visibility: bar.tickShown ? "visible" : "hidden" }} data-energy-weeks-tick="1" aria-hidden="true">
            {bar.tick}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function EnergyWeeksCard({ initialView = null }: { initialView?: EnergyWeeksView | null }) {
  const [view, setView] = useState<EnergyWeeksView>(initialView ?? { kind: "refreshing" });
  const [weeks, setWeeks] = useState<number>(8);
  const gen = useRef(0);
  const schedRef = useRef<EnergyWeeksScheduler | null>(null);

  useEffect(() => {
    let remove = () => {};
    const sched = createEnergyWeeksScheduler({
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

  const choose = (n: number) => {
    const sched = schedRef.current;
    if (sched && sched.setWeeks(n)) setWeeks(n);
  };

  const data = view.kind === "data" || view.kind === "switching" ? view.data : null;
  const shown = data ? energyWeeksLines(data) : null;
  const errorText = view.kind === "error" ? view.error : data && !shown ? E_BAD : null;
  const errColor = errorText === E_OLD_API ? C_GREY : errorText ? cardErrColor({ error: errorText }) : undefined;
  const dim = (view.kind === "data" && view.dim === true) || view.kind === "switching";

  return (
    <section style={host} aria-label="Mystique energy by week" data-energy-weeks="1">
      <div style={accent} aria-hidden="true" />
      <h2 style={titleS}>{TITLE}</h2>
      <p style={captionS} data-energy-weeks-caption="1">{CAPTION}</p>
      <div role="group" aria-label="Weeks shown" style={chipRow} data-energy-weeks-choices="1">
        {WEEK_CHOICES.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={weeks === n}
            style={weeks === n ? chipOn : chipS}
            onClick={() => choose(n)}
            data-energy-weeks-choice={String(n)}
          >
            {n === 57 ? "57 (max)" : String(n)}
          </button>
        ))}
      </div>
      {errorText ? (
        <p
          className={isWaiting(errorText) ? "waiting" : undefined}
          style={{ margin: "0.5rem 0 0", fontSize: "0.85rem", color: errColor }}
          data-energy-weeks-error="1"
        >
          {errorText}
        </p>
      ) : view.kind === "refreshing" || !shown ? (
        <p style={{ margin: "0.5rem 0 0", fontSize: "0.85rem", color: C_GREY }} data-energy-weeks-refreshing="1">{REFRESHING}</p>
      ) : (
        <div style={{ opacity: dim ? 0.45 : 1 }} data-energy-weeks-dim={dim ? "1" : "0"}>
          <p style={{ ...noteS, color: "#9ca3af" }} data-energy-weeks-heading="1">
            {shown.heading}
            {view.kind === "switching" ? " \u00b7 loading " + view.weeks + " weeks\u2026" : ""}
          </p>
          {shown.tzNote ? <p style={noteS} data-energy-weeks-tz="1">{shown.tzNote}</p> : null}
          {shown.historyNote ? <p style={noteS} data-energy-weeks-history="1">{shown.historyNote}</p> : null}
          {shown.staleNote ? <p style={{ ...noteS, color: C_AMBER }} data-energy-weeks-old="1">{shown.staleNote}</p> : null}
          {shown.collapsed ? <p style={noteS} data-energy-weeks-collapsed={String(shown.collapsed.count)}>{shown.collapsed.text}</p> : null}
          {shown.vacuousNote ? <p style={noteS} data-energy-weeks-vacuous="1">{shown.vacuousNote}</p> : null}
          <Bars bars={shown.bars} />
          {view.kind === "data" && view.staleNote ? (
            <p style={{ margin: "0.45rem 0 0", fontSize: "0.75rem", color: C_GREY }} data-energy-weeks-stale="1">{view.staleNote}</p>
          ) : null}
          <p style={footS} data-energy-weeks-footer="1">{shown.footer}</p>
          <details style={{ marginTop: "0.45rem", fontSize: "0.75rem", color: "#9ca3af" }} data-energy-weeks-details="1">
            <summary style={{ cursor: "pointer" }}>Week by week</summary>
            <table style={{ borderCollapse: "collapse", marginTop: "0.35rem", fontVariantNumeric: "tabular-nums" }}>
              <tbody>
                {shown.collapsed ? (
                  <tr data-energy-weeks-row="collapsed">
                    <td style={cellS} colSpan={3}>{shown.collapsed.text}</td>
                  </tr>
                ) : null}
                {shown.table
                  .filter((r) => !r.collapsed)
                  .map((r) => (
                    <tr key={r.week} data-energy-weeks-row={r.week} data-status={r.status}>
                      <td style={cellNoWrap}>{r.week}</td>
                      <td style={cellNoWrap}>{r.span}</td>
                      <td style={cellS}>{r.detail}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </details>
        </div>
      )}
    </section>
  );
}
