"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  buildIntegrityCard,
  createIntegrityController,
  createIntegrityState,
  C_AMBER,
  C_GREEN,
  C_MUTED,
  C_NUM,
  OPACITY_GREYED,
  type IntegrityCard,
} from "@/lib/integrity-card.mjs";

/**
 * v1.72: read-only Mystique energy integrity card (Mystique group, right after the bus line).
 * Own 30 s chain on the existing /api/ingest (never the 12 s tick). Display only: no button,
 * no input, no write. Inline styles only. Text nodes only.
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
  background: "linear-gradient(90deg, rgba(110,231,168,0.85), rgba(240,215,140,0.35) 55%, rgba(240,215,140,0) 100%)",
};
const head: CSSProperties = {
  display: "flex",
  alignItems: "baseline",
  gap: "0.75rem",
  flexWrap: "wrap",
  margin: "0 0 0.65rem",
};
const titleS: CSSProperties = {
  fontSize: "0.75rem",
  fontWeight: 600,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  opacity: 0.65,
  margin: 0,
};
const tickS: CSSProperties = {
  marginLeft: "auto",
  fontSize: "0.72rem",
  fontWeight: 600,
  letterSpacing: "0.14em",
};
const strip: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(7, minmax(0, 1fr))",
  gap: "0.35rem",
  margin: "0 0 0.65rem",
};
const cell: CSSProperties = { minWidth: 0 };
const cellLabel: CSSProperties = {
  display: "block",
  fontSize: "0.62rem",
  letterSpacing: "0.08em",
  color: C_MUTED,
};
const cellNum: CSSProperties = {
  display: "block",
  fontSize: "0.95rem",
  fontVariantNumeric: "tabular-nums",
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace",
};
const lineS: CSSProperties = {
  margin: "0.12rem 0",
  fontSize: "0.85rem",
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
};
const footS: CSSProperties = {
  margin: "0.55rem 0 0",
  fontSize: "0.75rem",
  color: C_MUTED,
  fontVariantNumeric: "tabular-nums",
};
const mutedP: CSSProperties = { margin: 0, fontSize: "0.85rem", color: C_MUTED };
const errS: CSSProperties = { margin: "0.45rem 0 0", fontSize: "0.85rem", color: C_MUTED, overflowWrap: "anywhere" };

function cellColor(text: string, amber: boolean): string {
  if (amber) return C_AMBER;
  if (text === "--") return C_MUTED;
  return C_GREEN;
}

export default function MystiqueIntegrityCard() {
  const [card, setCard] = useState<IntegrityCard>(() => buildIntegrityCard(createIntegrityState()));

  useEffect(() => {
    const ctrl = createIntegrityController({
      fetchFn: async () => {
        const res = await fetch("/api/ingest", { cache: "no-store" });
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
      aria-labelledby="mystique-integrity-title"
      data-integrity="1"
      data-state={card.stateKey}
      data-greyed={card.greyed ? "1" : "0"}
    >
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 id="mystique-integrity-title" style={titleS}>{card.title}</h2>
        {card.tick ? <span style={{ ...tickS, color: card.tickColor }}>{card.tick}</span> : null}
      </div>
      <div role="group" aria-label={card.aria}>
        {card.loading ? (
          <p style={mutedP}>{card.loadingText}</p>
        ) : card.empty ? (
          <p style={mutedP}>{card.error}</p>
        ) : (
          <div aria-hidden="true" style={{ opacity: card.greyed ? OPACITY_GREYED : 1 }}>
            <div style={strip}>
              {card.cells.map((c) => (
                <div key={c.label} style={cell}>
                  <span style={cellLabel}>{c.label}</span>
                  <span style={{ ...cellNum, color: cellColor(c.text, c.amber) }}>{c.text}</span>
                </div>
              ))}
            </div>
            {card.lines.map((ln) => (
              <p key={ln.text} style={{ ...lineS, color: ln.amber ? C_AMBER : ln.muted ? C_MUTED : C_NUM }}>{ln.text}</p>
            ))}
            <p style={footS}>{card.footer}</p>
          </div>
        )}
        {!card.empty && card.error ? <p style={errS}>{card.error}</p> : null}
      </div>
    </section>
  );
}
