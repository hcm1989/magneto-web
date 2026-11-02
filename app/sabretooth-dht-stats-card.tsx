"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  createDhtStatsController,
  createDhtStatsState,
  buildDhtStatsCard,
  toneColor,
  C_GREY,
  C_MUTED,
  C_NUM,
  OPACITY_STALE,
  TITLE,
  TOOLTIP,
  type DhtStatsCard,
} from "@/lib/dht-stats.mjs";

/**
 * v1.51: read-only Sabretooth DHT 1 h / 24 h card (Sabretooth group, after "Sabretooth DHT", before Relays).
 * Own 30 s chain on /api/dht-stats (never the 12 s AutoRefresh tick, never magneto-refresh); paused while
 * the tab is hidden. Display only. A 503 shows `waiting` with no values (C1). The heat line is wording only:
 * no colour or state at any temperature. Inline styles only. Text nodes only.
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
const head: CSSProperties = { display: "flex", alignItems: "baseline", gap: "0.75rem", flexWrap: "wrap", margin: "0 0 0.5rem" };
const titleS: CSSProperties = { fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", opacity: 0.65, margin: 0 };
const footS: CSSProperties = { marginLeft: "auto", fontSize: "0.72rem", color: C_GREY, letterSpacing: "0.04em", fontVariantNumeric: "tabular-nums" };
const wordRow: CSSProperties = { display: "flex", alignItems: "baseline", gap: "0.6rem", flexWrap: "wrap", margin: "0 0 0.6rem" };
const wordS: CSSProperties = { fontSize: "1.35rem", letterSpacing: "0.06em" };
const subS: CSSProperties = { fontSize: "0.85rem", color: C_MUTED, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const rowS: CSSProperties = { display: "grid", gridTemplateColumns: "5.6rem minmax(0, 1fr)", columnGap: "0.75rem", alignItems: "baseline", padding: "0.18rem 0", borderTop: "1px solid #1f2a33" };
const keyS: CSSProperties = { fontSize: "0.66rem", lineHeight: 1.35, letterSpacing: "0.1em", textTransform: "uppercase", color: C_GREY };
const valS: CSSProperties = { fontSize: "0.85rem", color: C_NUM, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const noteS: CSSProperties = { color: C_MUTED };
const greyS: CSSProperties = { fontSize: "0.85rem", color: C_GREY, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const errS: CSSProperties = { margin: "0.5rem 0 0", fontSize: "0.85rem", color: C_MUTED, overflowWrap: "anywhere" };
const sep = " \u00b7 ";
const markS: CSSProperties = { margin: "0 0 0.5rem", fontSize: "0.78rem", letterSpacing: "0.04em", color: C_GREY };
const heatS: CSSProperties = { fontSize: "0.85rem", color: C_MUTED, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const resS: CSSProperties = { margin: "0.45rem 0 0", fontSize: "0.72rem", color: C_GREY, letterSpacing: "0.04em", overflowWrap: "anywhere" };

export default function SabretoothDhtStatsCard() {
  const [card, setCard] = useState<DhtStatsCard>(() => buildDhtStatsCard(createDhtStatsState()));

  useEffect(() => {
    const ctrl = createDhtStatsController({
      fetchFn: async () => {
        const res = await fetch("/api/dht-stats", { cache: "no-store" });
        return res.json();
      },
      onCard: (c) => setCard(c),
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  return (
    <section
      style={host}
      aria-labelledby="dht-stats-title"
      title={card.empty ? TOOLTIP : card.tooltip}
      data-dht-stats="1"
      data-state={card.stateKey}
      data-greyed={card.greyed ? "1" : "0"}
    >
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 id="dht-stats-title" style={titleS}>{TITLE}</h2>
        {card.empty ? null : <span style={footS} aria-hidden="true">{card.footer}</span>}
      </div>
      <div role="group" aria-label={card.aria}>
        {card.empty ? (
          <p style={{ margin: 0, fontSize: "0.85rem", color: card.loading || card.waiting ? C_GREY : C_MUTED }} aria-hidden="true">
            {card.loading ? "loading\u2026" : card.waiting ? card.message : card.error}
          </p>
        ) : (
          <div aria-hidden="true" style={{ opacity: card.greyed ? OPACITY_STALE : 1 }}>
            <div style={wordRow}>
              <span style={{ fontSize: wordS.fontSize, letterSpacing: wordS.letterSpacing, color: toneColor(card.tone), fontVariantNumeric: "tabular-nums" }}>{card.word}</span>
              <span style={subS}>{card.sub}</span>
            </div>
            {card.marker ? <p style={markS}>{card.marker}</p> : null}
            {card.rows.map((r) => (
              <div key={r.label} style={rowS}>
                <span style={keyS}>{r.label}</span>
                <span style={r.grey ? greyS : valS}>
                  {r.text}
                  {r.note ? <span style={noteS}>{sep + r.note}</span> : null}
                </span>
              </div>
            ))}
            <div style={rowS}>
              <span style={keyS}>Largest gap</span>
              <span style={valS}>{card.gap}</span>
            </div>
            <div style={rowS}>
              <span style={keyS}>Heat</span>
              <span style={heatS}>{card.heat}</span>
            </div>
            <div style={rowS}>
              <span style={keyS}>{"API \u2194 broker"}</span>
              <span style={card.apiDown ? greyS : valS}>{card.api}</span>
            </div>
            <p style={resS}>{card.resolution}</p>
          </div>
        )}
        {!card.empty && card.error ? <p style={errS} aria-hidden="true">{card.error}</p> : null}
      </div>
    </section>
  );
}
