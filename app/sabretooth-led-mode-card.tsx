"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  buildLedModeCard,
  createLedModeController,
  createLedModeState,
  C_AMBER,
  C_GREY,
  C_MUTED,
  OPACITY_STALE,
  TITLE,
  CAPTION,
  type LedModeCard,
} from "@/lib/led-mode.mjs";

/**
 * v1.117: read-only Sabretooth LED mode card (Sabretooth group, after DHT history, before Relays).
 * Own 30 s chain on /api/led-mode (never the 12 s AutoRefresh tick, never magneto-refresh); paused
 * while the tab is hidden. Display only: no button, no input, no role=switch, no tabindex, no hover rule.
 * Inline styles only. Text nodes only.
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
const footS: CSSProperties = { marginLeft: "auto", fontSize: "0.72rem", color: C_GREY, letterSpacing: "0.04em", fontVariantNumeric: "tabular-nums" };
const rowS: CSSProperties = { display: "grid", gridTemplateColumns: "8.4rem minmax(0, 1fr)", columnGap: "0.75rem", alignItems: "baseline", padding: "0.28rem 0", borderTop: "1px solid #1f2a33" };
const keyS: CSSProperties = { fontSize: "0.66rem", lineHeight: 1.35, letterSpacing: "0.1em", textTransform: "uppercase", color: C_GREY };
const wordS: CSSProperties = { fontSize: "1.05rem", letterSpacing: "0.08em", fontWeight: 650 };
const subS: CSSProperties = { fontSize: "0.78rem", color: C_MUTED, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const noteS: CSSProperties = { marginLeft: "0.45rem", fontSize: "0.7rem", color: C_GREY, letterSpacing: "0.04em" };
const errS: CSSProperties = { margin: "0 0 0.5rem", fontSize: "0.8rem", overflowWrap: "anywhere" };

export function SabretoothLedModeCardView({ card }: { card: LedModeCard }) {
  return (
    <section style={host} aria-labelledby="sabretooth-led-mode-title" data-led-mode-card="1" data-state={card.stateKey}>
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 id="sabretooth-led-mode-title" style={titleS}>{card.title}</h2>
        {card.updated ? <span style={footS}>{card.updated}</span> : null}
      </div>
      <p style={captionS}>{card.caption}</p>
      <div role="group" aria-label={card.aria}>
        {card.banner ? (
          <p data-led-mode-banner="1" style={{ margin: errS.margin, fontSize: errS.fontSize, overflowWrap: errS.overflowWrap, color: card.banner.tone === "amber" ? C_AMBER : C_MUTED }}>
            {card.banner.text}
          </p>
        ) : null}
        {card.empty ? (
          <p style={{ margin: 0, fontSize: "0.85rem", color: card.stateKey === "loading" ? C_GREY : C_MUTED }}>{card.stateKey === "loading" ? "loading\u2026" : card.error}</p>
        ) : (
          card.rows.map((row) => (
            <div
              key={row.id}
              role="group"
              aria-label={row.aria}
              data-strip={row.id}
              data-mode={row.mode}
              data-stale={row.stale ? "1" : "0"}
              style={{ display: rowS.display, gridTemplateColumns: rowS.gridTemplateColumns, columnGap: rowS.columnGap, alignItems: rowS.alignItems, padding: rowS.padding, borderTop: rowS.borderTop, opacity: row.dim ? OPACITY_STALE : 1 }}
            >
              <span style={keyS}>{row.label}</span>
              <span>
                <span style={{ fontSize: wordS.fontSize, letterSpacing: wordS.letterSpacing, fontWeight: wordS.fontWeight, color: row.color }}>{row.word}</span>
                <span style={{ display: "block", fontSize: subS.fontSize, color: subS.color, fontVariantNumeric: subS.fontVariantNumeric, overflowWrap: subS.overflowWrap }}>{row.sub}</span>
                {row.rejects > 0 ? <span style={noteS}>{"rejects " + row.rejects}</span> : null}
              </span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

export default function SabretoothLedModeCard() {
  const [card, setCard] = useState<LedModeCard>(() => buildLedModeCard(createLedModeState()));

  useEffect(() => {
    const ctrl = createLedModeController({
      fetchFn: async () => {
        const res = await fetch("/api/led-mode", { cache: "no-store" });
        return res.json();
      },
      onCard: (c) => setCard(c),
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  return <SabretoothLedModeCardView card={card} />;
}
