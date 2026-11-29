"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  createStatePersistController,
  createStatePersistState,
  buildStatePersistCard,
  toneColor,
  C_GREY,
  C_MUTED,
  C_NUM,
  OPACITY_STALE,
  TITLE,
  TOOLTIP,
  type StatePersistCard as StatePersistCardModel,
  type StatePersistLine,
} from "@/lib/state-persist.mjs";

/**
 * v1.81: read-only state-saving card (Health group, after the leaf-age card).
 * Own 30 s chain on /api/state-persist (never the 12 s AutoRefresh tick); paused while the tab is hidden.
 * Display only: no button, no input, no role=switch, no tabindex. Text nodes only.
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
const pillS: CSSProperties = { fontSize: "0.78rem", letterSpacing: "0.04em", fontVariantNumeric: "tabular-nums" };
const lineS: CSSProperties = { margin: "0.15rem 0", fontSize: "0.85rem", color: C_NUM, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const mutedS: CSSProperties = { margin: "0.15rem 0", fontSize: "0.85rem", color: C_MUTED, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const msgS: CSSProperties = { margin: 0, fontSize: "0.85rem", color: C_MUTED, overflowWrap: "anywhere" };

function Line({ ln }: { ln: StatePersistLine }) {
  return (
    <p title={ln.title || undefined} style={ln.muted ? mutedS : lineS}>
      {ln.text}
    </p>
  );
}

export function StatePersistCardView({ card }: { card: StatePersistCardModel }) {
  return (
    <section
      style={host}
      aria-labelledby="state-persist-title"
      title={card.tooltip || TOOLTIP}
      data-state-persist="1"
      data-state={card.stateKey}
      data-greyed={card.greyed ? "1" : "0"}
      data-tone={card.tone}
    >
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 id="state-persist-title" style={titleS}>{TITLE}</h2>
        {card.pill ? (
          <span style={{ ...pillS, color: toneColor(card.tone) }}>{card.pill}</span>
        ) : null}
      </div>
      <div role="group" aria-label={card.aria}>
        {card.lines.length > 0 ? (
          <div aria-hidden="true" style={{ opacity: card.greyed ? OPACITY_STALE : 1 }}>
            {card.lines.map((ln, i) => (
              <Line key={ln.text + ":" + i} ln={ln} />
            ))}
          </div>
        ) : null}
        {card.message ? (
          <p style={{ ...msgS, color: card.stateKey === "loading" ? C_GREY : C_MUTED }} aria-hidden="true">
            {card.message}
          </p>
        ) : null}
        {card.lastGood ? <p style={mutedS} aria-hidden="true">{card.lastGood}</p> : null}
        {card.footer ? <p style={mutedS} aria-hidden="true">{card.footer}</p> : null}
      </div>
    </section>
  );
}

export default function StatePersistCard() {
  const [card, setCard] = useState<StatePersistCardModel>(() => buildStatePersistCard(createStatePersistState()));

  useEffect(() => {
    const ctrl = createStatePersistController({
      fetchFn: async () => {
        const res = await fetch("/api/state-persist", { cache: "no-store" });
        return res.json();
      },
      onCard: (c) => setCard(c),
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  return <StatePersistCardView card={card} />;
}
