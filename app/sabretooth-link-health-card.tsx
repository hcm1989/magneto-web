"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  createLinkHealthController,
  createLinkHealthState,
  buildLinkHealthCard,
  wordColor,
  C_GREY,
  C_MUTED,
  C_NUM,
  OPACITY_STALE,
  TOOLTIP,
  type LinkHealthCard,
} from "@/lib/link-health.mjs";

/**
 * v1.45: read-only Sabretooth link-health card (Sabretooth group, right after "Sabretooth status").
 * Own 30 s chain on /api/link-health (never the 12 s AutoRefresh tick, never magneto-refresh); paused
 * while the tab is hidden. Display only: no button, no input, no role=switch, no tabindex, no hover rule.
 * Inline styles only (S1 pins the page's two style elements; J1 pins the two spreads). Text nodes only.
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

export default function SabretoothLinkHealthCard() {
  const [card, setCard] = useState<LinkHealthCard>(() => buildLinkHealthCard(createLinkHealthState()));

  useEffect(() => {
    const ctrl = createLinkHealthController({
      fetchFn: async () => {
        const res = await fetch("/api/link-health", { cache: "no-store" });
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
      aria-labelledby="sabretooth-link-title"
      title={card.empty ? TOOLTIP : card.tooltip}
      data-link-health="1"
      data-state={card.stateKey}
      data-greyed={card.greyed ? "1" : "0"}
    >
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 id="sabretooth-link-title" style={titleS}>Sabretooth link · read-only</h2>
        {card.empty ? null : <span style={footS} aria-hidden="true">{card.footer}</span>}
      </div>
      <div role="group" aria-label={card.aria}>
        {card.empty ? (
          <p style={{ margin: 0, fontSize: "0.85rem", color: card.loading ? C_GREY : C_MUTED }} aria-hidden="true">
            {card.loading ? "loading…" : card.error}
          </p>
        ) : (
          <div aria-hidden="true" style={{ opacity: card.greyed ? OPACITY_STALE : 1 }}>
            <div style={wordRow}>
              <span style={{ fontSize: wordS.fontSize, letterSpacing: wordS.letterSpacing, color: wordColor(card.tone) }}>{card.word}</span>
              <span style={subS}>{card.sub}</span>
            </div>
            {card.rows.map((r) => (
              <div key={r.label} style={rowS}>
                <span style={keyS}>{r.label}</span>
                <span style={valS}>
                  {r.text}
                  {r.note ? <span style={noteS}>{sep + r.note}</span> : null}
                </span>
              </div>
            ))}
            <div style={rowS}>
              <span style={keyS}>Sessions (24 h)</span>
              <span style={valS}>{card.sessions}</span>
            </div>
            <div style={rowS}>
              <span style={keyS}>API broker link</span>
              <span style={card.apiDown ? greyS : valS}>{card.api}</span>
            </div>
            {card.gap ? <p style={{ margin: "0.35rem 0 0", fontSize: "0.78rem", color: C_MUTED }}>{card.gap}</p> : null}
            {card.rejected ? <p style={{ margin: "0.35rem 0 0", fontSize: "0.78rem", color: C_MUTED }} data-link-rejected="1">{card.rejected}</p> : null}
          </div>
        )}
        {!card.empty && card.error ? <p style={errS} aria-hidden="true">{card.error}</p> : null}
      </div>
    </section>
  );
}
