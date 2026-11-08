"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { C_GREY, cardErrColor, isWaiting } from "@/lib/waiting.mjs";
import {
  CAPTION,
  E_BAD,
  REFRESHING,
  TITLE,
  TOPIC_FRESH,
  createPowerStatsScheduler,
  powerStatsLines,
  railPositions,
  type PowerStatsOk,
  type PowerStatsScheduler,
  type PowerStatsView,
} from "@/lib/power-stats.mjs";

/**
 * v1.62: read-only Mystique power-stats card.
 * Own 30 s chain on /api/power-stats (never the 12 s page tick). The generation
 * counter lives in `gen` (useRef) and is the scheduler's gen. Text nodes and divs only.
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

const head: CSSProperties = {
  display: "flex",
  alignItems: "baseline",
  justifyContent: "space-between",
  gap: "0.75rem",
  flexWrap: "wrap",
  margin: "0 0 0.35rem",
};

const titleS: CSSProperties = {
  fontSize: "0.75rem",
  fontWeight: 600,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  opacity: 0.65,
  margin: 0,
};

const captionS: CSSProperties = {
  margin: "0 0 0.65rem",
  fontSize: "0.75rem",
  lineHeight: 1.45,
  color: "#9ca3af",
};

const rowS: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "9.2rem minmax(0, 1fr)",
  columnGap: "0.75rem",
  alignItems: "baseline",
  padding: "0.18rem 0",
  borderTop: "1px solid #1f2a33",
};

const keyS: CSSProperties = {
  fontSize: "0.66rem",
  lineHeight: 1.35,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: C_GREY,
};

const valS: CSSProperties = {
  fontSize: "0.85rem",
  color: "#e5e7eb",
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
};

const footS: CSSProperties = {
  margin: "0.55rem 0 0",
  fontSize: "0.72rem",
  color: C_GREY,
  letterSpacing: "0.04em",
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
};

const track: CSSProperties = {
  position: "relative",
  height: 6,
  marginTop: 6,
  borderRadius: 999,
  background: "#1f2a33",
};

function tickStyle(p: number): CSSProperties {
  return {
    position: "absolute",
    left: `${p}%`,
    top: 0,
    width: 2,
    height: "100%",
    background: CYAN,
    transform: "translateX(-1px)",
  };
}

function btnStyle(on: boolean): CSSProperties {
  return {
    font: "inherit",
    fontSize: "0.66rem",
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: on ? "#0b1218" : "#9ca3af",
    background: on ? CYAN : "transparent",
    border: "1px solid #2a3540",
    borderRadius: 999,
    padding: "0.15rem 0.5rem",
    cursor: "pointer",
  };
}

function Rail({ data }: { data: PowerStatsOk }) {
  const marks = [data.w.min, data.w.max, data.last.w, data.w.mean, data.w.median, data.w.p95];
  if (data.w.min <= 0 && data.w.max >= 0) marks.push(0);
  const rail = railPositions(data.w.min, data.w.max, marks);
  if (rail.kind === "omit" || rail.positions.length === 0) return null;
  return (
    <div style={track} data-power-stats-rail="1" aria-hidden="true">
      {rail.positions.map((p, i) => (
        <div key={i} style={tickStyle(p)} />
      ))}
    </div>
  );
}

export default function MystiquePowerStatsCard({
  initialView = null,
}: {
  initialView?: PowerStatsView | null;
}) {
  const [windowS, setWindowS] = useState(initialView && initialView.kind === "data" ? initialView.data.window_s : 3600);
  const [view, setView] = useState<PowerStatsView>(initialView ?? { kind: "refreshing" });
  const windowRef = useRef(windowS);
  const gen = useRef(0);
  const schedRef = useRef<PowerStatsScheduler | null>(null);
  windowRef.current = windowS;

  useEffect(() => {
    let remove = () => {};
    const sched = createPowerStatsScheduler({
      hidden: () => document.hidden,
      onLine: () => navigator.onLine,
      now: () => performance.now(),
      getWindow: () => windowRef.current,
      setWindow: (next) => {
        windowRef.current = next;
        setWindowS(next);
      },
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

  const shown = view.kind === "data" ? powerStatsLines(view.data) : null;
  const errorText = view.kind === "error" ? view.error : view.kind === "data" && !shown ? E_BAD : null;
  const errColor = errorText ? cardErrColor({ error: errorText }) : undefined;
  const dim = view.kind === "data" && view.dim === true;

  return (
    <section style={host} aria-label="Mystique power stats" data-power-stats="1">
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 style={titleS}>{TITLE}</h2>
        <div role="group" aria-label="Window">
          <button
            type="button"
            style={btnStyle(windowS === 900)}
            aria-pressed={windowS === 900}
            data-power-stats-window="900"
            onClick={() => schedRef.current?.changeWindow(900)}
          >
            15 min
          </button>
          <button
            type="button"
            style={{ ...btnStyle(windowS === 3600), marginLeft: 6 }}
            aria-pressed={windowS === 3600}
            data-power-stats-window="3600"
            onClick={() => schedRef.current?.changeWindow(3600)}
          >
            1 h
          </button>
        </div>
      </div>
      <p style={captionS} data-power-stats-caption="1">{CAPTION}</p>
      {errorText ? (
        <p
          className={isWaiting(errorText) ? "waiting" : undefined}
          style={{ margin: "0.5rem 0 0", fontSize: "0.85rem", color: errColor }}
          data-power-stats-error="1"
        >
          {errorText}
        </p>
      ) : view.kind === "refreshing" || !shown ? (
        <p style={{ margin: "0.5rem 0 0", fontSize: "0.85rem", color: C_GREY }} data-power-stats-refreshing="1">{REFRESHING}</p>
      ) : (
        <div style={{ opacity: dim ? 0.45 : 1 }} data-power-stats-dim={dim ? "1" : "0"}>
          <div style={rowS}>
            <span style={keyS}>Latest in window</span>
            <span style={valS} data-power-stats-latest="1">{shown.latest}</span>
          </div>
          <div style={rowS}>
            <span style={keyS}>Topic</span>
            <span style={{ ...valS, color: shown.topic === TOPIC_FRESH ? CYAN : C_GREY }} data-power-stats-topic="1">{shown.topic}</span>
          </div>
          <div style={rowS}>
            <span style={keyS}>Range</span>
            <span style={valS} data-power-stats-range="1" title={shown.rangeTitle}>
              {shown.range}
              {view.kind === "data" ? <Rail data={view.data} /> : null}
            </span>
          </div>
          <div style={rowS}>
            <span style={keyS}>Typical</span>
            <span style={valS} data-power-stats-typical="1">{shown.typical}</span>
          </div>
          <div style={rowS}>
            <span style={keyS}>Coverage</span>
            <span style={valS} data-power-stats-coverage="1">{shown.coverage}</span>
          </div>
          {shown.link ? (
            <div style={rowS}>
              <span style={keyS}>Link</span>
              <span style={valS} data-power-stats-link="1">{shown.link}</span>
            </div>
          ) : null}
          {view.kind === "data" && view.staleNote ? (
            <p style={{ margin: "0.45rem 0 0", fontSize: "0.75rem", color: C_GREY }} data-power-stats-stale="1">{view.staleNote}</p>
          ) : null}
          <p style={footS} data-power-stats-footer="1">{shown.footer}</p>
        </div>
      )}
    </section>
  );
}
