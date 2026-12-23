"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  buildDhtHistoryCard,
  createDhtHistoryController,
  createDhtHistoryState,
  C_GREY,
  C_MUTED,
  C_NUM,
  E_BAD,
  TITLE,
  type DhtHistoryCard as DhtHistoryCardModel,
  type DhtHistoryChart,
} from "@/lib/dht-history.mjs";

/**
 * v1.111: read-only Sabretooth DHT history card (Sabretooth group, after the 1 h / 24 h stats card).
 * One request at a time, on demand, through /api/dht-history. Not the 12 s tick.
 * Text nodes and React SVG elements only. Zero polling timers.
 */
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
const head: CSSProperties = { display: "flex", alignItems: "baseline", gap: "0.75rem", flexWrap: "wrap", margin: "0 0 0.35rem" };
const titleS: CSSProperties = { fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", opacity: 0.65, margin: 0 };
const captionS: CSSProperties = { margin: "0 0 0.65rem", fontSize: "0.75rem", lineHeight: 1.45, color: C_MUTED, overflowWrap: "anywhere" };
const groupS: CSSProperties = { display: "flex", flexWrap: "wrap", gap: "0.4rem", margin: "0 0 0.65rem" };
const btnS: CSSProperties = {
  font: "inherit",
  fontSize: "0.78rem",
  lineHeight: 1.35,
  textAlign: "left",
  color: C_NUM,
  background: "#1c2530",
  border: "1px solid #2a3540",
  borderRadius: 8,
  padding: "0.35rem 0.55rem",
  overflowWrap: "anywhere",
};
const sumS: CSSProperties = { margin: "0.2rem 0", fontSize: "0.8rem", color: C_MUTED, cursor: "pointer" };
const labelS: CSSProperties = { display: "block", marginTop: "0.45rem", fontSize: "0.75rem", color: C_MUTED };
const inputS: CSSProperties = { display: "block", font: "inherit", fontSize: "0.85rem", marginTop: "0.15rem", maxWidth: "11rem", color: C_NUM, background: "#10161c", border: "1px solid #2a3540", borderRadius: 6, padding: "0.25rem 0.4rem" };
const msgS: CSSProperties = { margin: "0.35rem 0 0", fontSize: "0.85rem", overflowWrap: "anywhere" };
const footS: CSSProperties = { margin: "0.35rem 0 0", fontSize: "0.78rem", color: C_MUTED, overflowWrap: "anywhere" };
const rowS: CSSProperties = { margin: "0.15rem 0 0", fontSize: "0.8rem", color: C_NUM, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const axisS: CSSProperties = { display: "flex", justifyContent: "space-between", fontSize: "0.72rem", color: C_GREY, fontVariantNumeric: "tabular-nums" };

function HistoryChart({ chart, label }: { chart: DhtHistoryChart; label: string }) {
  const paths = chart.segments.map((seg, k) => {
    const d = seg.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ");
    return <path key={"p" + k} d={d} fill="none" stroke={C_NUM} strokeWidth="1" />;
  });
  const dots = chart.dots.map((pt, k) => (
    <circle key={"d" + k} cx={pt.x.toFixed(1)} cy={pt.y.toFixed(1)} r="1.5" fill={C_NUM} />
  ));
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${chart.width} ${chart.height}`} width="100%" height={String(chart.height)} aria-hidden="true" data-chart={label}>
      {paths}
      {dots}
    </svg>
  );
}

export function SabretoothDhtHistoryCardView({
  card,
  onPreset,
  onCustom,
  onApply,
  onRefresh,
  onAgain,
}: {
  card: DhtHistoryCardModel;
  onPreset?: (windowS: number) => void;
  onCustom?: (value: string) => void;
  onApply?: () => void;
  onRefresh?: () => void;
  onAgain?: () => void;
}) {
  const msgColor = card.stateKey === "loading" || card.stateKey === "idle" || card.waiting ? C_GREY : card.error ? C_MUTED : C_MUTED;
  return (
    <section style={host} aria-labelledby="dht-history-title" data-dht-history="1" data-state={card.stateKey}>
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 id="dht-history-title" style={titleS}>{card.title}</h2>
      </div>
      <p style={captionS}>{card.resolution}</p>
      <div role="group" aria-label="History window presets" style={groupS}>
        {card.presets.map((p) => (
          <button
            key={p.id}
            type="button"
            style={{
              font: btnS.font,
              fontSize: btnS.fontSize,
              lineHeight: btnS.lineHeight,
              textAlign: btnS.textAlign,
              color: btnS.color,
              background: btnS.background,
              border: p.pressed ? "1px solid #7dd3fc" : "1px solid #2a3540",
              borderRadius: btnS.borderRadius,
              padding: btnS.padding,
              overflowWrap: btnS.overflowWrap,
              fontWeight: p.pressed ? 700 : 450,
              boxShadow: p.pressed ? "inset 0 0 0 1px #7dd3fc" : "none",
            }}
            aria-pressed={p.pressed}
            disabled={p.disabled}
            data-preset={p.id}
            onClick={(e) => { onPreset?.(p.windowS); e.currentTarget.focus(); }}
          >
            {p.text}
          </button>
        ))}
        <button type="button" data-refresh="1" style={btnS} onClick={(e) => { onRefresh?.(); e.currentTarget.focus(); }}>Refresh</button>
      </div>
      <details data-custom="1">
        <summary style={sumS}>Custom window (60..86400 s)</summary>
        <label htmlFor="dh-window" style={labelS}>Window seconds</label>
        <input id="dh-window" inputMode="numeric" value={card.custom} style={inputS} onChange={(e) => onCustom?.(e.target.value)} />
        <button type="button" data-apply="1" disabled={card.applyDisabled} style={{ font: btnS.font, fontSize: btnS.fontSize, lineHeight: btnS.lineHeight, textAlign: btnS.textAlign, color: btnS.color, background: btnS.background, border: btnS.border, borderRadius: btnS.borderRadius, padding: btnS.padding, overflowWrap: btnS.overflowWrap, marginTop: "0.55rem" }} onClick={(e) => { onApply?.(); e.currentTarget.focus(); }}>Apply</button>
      </details>
      <div role="group" aria-label={card.aria} data-result="1" aria-live="polite" aria-busy={card.busy ? "true" : "false"}>
        {card.charts ? (
          <div aria-hidden="true">
            {card.charts.tempEmpty ? <p style={footS}>no samples in this window</p> : card.charts.temperature ? <HistoryChart chart={card.charts.temperature} label="temperature" /> : null}
            {card.tempReadout ? <p style={rowS} data-readout="temperature">{card.tempReadout}</p> : null}
            {card.charts.humEmpty ? <p style={footS}>no samples in this window</p> : card.charts.humidity ? <HistoryChart chart={card.charts.humidity} label="humidity" /> : null}
            {card.humReadout ? <p style={rowS} data-readout="humidity">{card.humReadout}</p> : null}
            {card.axisStart && card.axisEnd ? <p style={axisS} data-axis="1"><span>{card.axisStart}</span><span>{card.axisEnd}</span></p> : null}
          </div>
        ) : null}
        {card.status ? <p style={footS} data-status="1">{card.status}</p> : null}
        {card.asOfRaw ? <p style={footS} data-as-of="1">{card.asOfRaw} (Lisbon)</p> : null}
        {card.message ? <p style={{ margin: msgS.margin, fontSize: msgS.fontSize, overflowWrap: msgS.overflowWrap, color: msgColor }}>{card.message}</p> : null}
        {card.again ? <button type="button" data-again="1" style={{ font: btnS.font, fontSize: btnS.fontSize, lineHeight: btnS.lineHeight, textAlign: btnS.textAlign, color: btnS.color, background: btnS.background, border: btnS.border, borderRadius: btnS.borderRadius, padding: btnS.padding, overflowWrap: btnS.overflowWrap, marginTop: "0.55rem" }} onClick={(e) => { onAgain?.(); e.currentTarget.focus(); }}>Retry</button> : null}
      </div>
      {card.samples ? (
        <details data-samples="1">
          <summary style={sumS}>Samples ({card.sampleCount ?? card.samples.rows.length})</summary>
          {card.samples.rows.map((row, i) => (
            <p key={"s" + i} style={rowS}>{row.text}</p>
          ))}
          {card.ringLine ? <p style={footS}>{card.ringLine}</p> : null}
        </details>
      ) : null}
    </section>
  );
}

export default function SabretoothDhtHistoryCard() {
  const [card, setCard] = useState<DhtHistoryCardModel>(() => buildDhtHistoryCard(createDhtHistoryState()));
  const ref = useRef<ReturnType<typeof createDhtHistoryController> | null>(null);

  useEffect(() => {
    const ctrl = createDhtHistoryController({
      fetchFn: async (windowS, signal) => {
        const res = await fetch("/api/dht-history?window_s=" + windowS, { cache: "no-store", signal });
        const text = await res.text();
        try {
          return JSON.parse(text) as unknown;
        } catch {
          return { ok: false, code: res.status, error: E_BAD };
        }
      },
      onCard: (next) => setCard(next),
    });
    ref.current = ctrl;
    void ctrl.start();
    return () => {
      ctrl.stop();
      if (ref.current === ctrl) ref.current = null;
    };
  }, []);

  return (
    <SabretoothDhtHistoryCardView
      card={card}
      onPreset={(windowS) => { void ref.current?.select(windowS); }}
      onCustom={(value) => ref.current?.setCustom(value)}
      onApply={() => { void ref.current?.apply(); }}
      onRefresh={() => { void ref.current?.refresh(); }}
      onAgain={() => { void ref.current?.again(); }}
    />
  );
}
