"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { cardErrColor } from "@/lib/waiting.mjs";
import {
  createMonthsCostController,
  createMonthsCostState,
  buildMonthsCostCard,
  toneColor,
  C_GREY,
  C_MUTED,
  C_NUM,
  OPACITY_STALE,
  TITLE,
  TOOLTIP,
  type MonthsCostCard as MonthsCostCardModel,
  type MonthsCostDisplayRow,
} from "@/lib/months-cost.mjs";

/**
 * v1.87: read-only energy cost by month (Mystique energy group, right after the monthly kWh card).
 * Own 300 s chain on /api/months-cost (never the 12 s AutoRefresh tick); paused while the tab is hidden.
 * Display only: no input, no button, no optimistic UI (nothing is written). Progressive disclosure: the newest 3 months
 * show; one native <details> folds the other 9 (all rows stay in the page). Text nodes only: every string comes from
 * the model, which builds it from validated numbers, month text and fixed strings.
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
  background: "linear-gradient(90deg, rgba(110,231,168,0.85), rgba(110,231,168,0.15) 55%, rgba(110,231,168,0) 100%)",
};
const head: CSSProperties = { display: "flex", alignItems: "baseline", gap: "0.75rem", flexWrap: "wrap", margin: "0 0 0.35rem" };
const titleS: CSSProperties = { fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", opacity: 0.65, margin: 0 };
const pillS: CSSProperties = { fontSize: "0.78rem", letterSpacing: "0.04em", fontVariantNumeric: "tabular-nums" };
const captionS: CSSProperties = { margin: "0 0 0.65rem", fontSize: "0.75rem", lineHeight: 1.45, color: C_MUTED };
const listS: CSSProperties = { listStyle: "none", margin: 0, padding: 0 };
const rowS: CSSProperties = { display: "flex", gap: "0.75rem", flexWrap: "wrap", margin: "0.15rem 0", fontSize: "0.85rem", color: C_NUM, fontVariantNumeric: "tabular-nums" };
const rowMutedS: CSSProperties = { ...rowS, color: C_MUTED };
const labelS: CSSProperties = { minWidth: "8.5rem" };
const valueS: CSSProperties = { minWidth: "6rem", textAlign: "right" };
const noteS: CSSProperties = { color: C_MUTED, overflowWrap: "anywhere" };
const totalS: CSSProperties = { margin: "0.5rem 0 0", fontSize: "0.9rem", color: C_NUM, fontVariantNumeric: "tabular-nums" };
const msgS: CSSProperties = { margin: 0, fontSize: "0.85rem", color: C_MUTED, overflowWrap: "anywhere" };
const footS: CSSProperties = { margin: "0.5rem 0 0", fontSize: "0.78rem", color: C_MUTED, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const sumS: CSSProperties = { margin: "0.4rem 0 0.2rem", fontSize: "0.8rem", color: C_MUTED };

function Row({ r }: { r: MonthsCostDisplayRow }) {
  return (
    <li title={r.title} aria-label={r.aria} style={r.muted ? rowMutedS : rowS} data-status={r.status}>
      <span style={labelS}>{r.label}</span>
      <span style={valueS}>{r.value}</span>
      {r.note ? <span style={noteS}>{r.note}</span> : null}
    </li>
  );
}

export function MonthsCostCardView({ card }: { card: MonthsCostCardModel }) {
  const hasRows = card.recent.length > 0;
  const bad = card.stateKey === "error" || card.stateKey === "unauth";
  const msgColor = bad ? cardErrColor({ error: card.message || "" }) : C_MUTED;
  return (
    <section
      style={host}
      aria-labelledby="months-cost-title"
      title={card.tooltip || TOOLTIP}
      data-months-cost="1"
      data-state={card.stateKey}
      data-greyed={card.greyed ? "1" : "0"}
      data-tone={card.tone}
    >
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 id="months-cost-title" style={titleS}>{TITLE}</h2>
        {card.pill ? <span style={{ ...pillS, color: toneColor(card.tone) }}>{card.pill}</span> : null}
      </div>
      <p style={captionS}>{card.caption}</p>
      <div role="group" aria-label={card.aria}>
        {hasRows ? (
          <div style={{ opacity: card.greyed ? OPACITY_STALE : 1 }}>
            <ul aria-label="Cost by month, newest first" style={listS}>
              {card.recent.map((r) => (
                <Row key={r.key} r={r} />
              ))}
            </ul>
            {card.older.length > 0 ? (
              <details>
                <summary style={sumS}>{card.olderLabel}</summary>
                <ul aria-label="Earlier months, newest first" style={listS}>
                  {card.older.map((r) => (
                    <Row key={r.key} r={r} />
                  ))}
                </ul>
              </details>
            ) : null}
            {card.total ? <p style={totalS}>{card.total}</p> : null}
          </div>
        ) : null}
        {card.message ? (
          <p style={{ ...msgS, color: card.stateKey === "loading" ? C_GREY : msgColor }}>{card.message}</p>
        ) : null}
        {card.lastGood ? <p style={footS}>{card.lastGood}</p> : null}
        {card.footer ? <p style={footS}>{card.footer}</p> : null}
        {card.prices ? <p style={footS}>{card.prices}</p> : null}
        {card.kept ? <p style={footS}>{card.kept}</p> : null}
      </div>
    </section>
  );
}

export default function MonthsCostCard() {
  const [card, setCard] = useState<MonthsCostCardModel>(() => buildMonthsCostCard(createMonthsCostState()));

  useEffect(() => {
    const ctrl = createMonthsCostController({
      fetchFn: async () => {
        const res = await fetch("/api/months-cost", { cache: "no-store" });
        return res.json();
      },
      onCard: (c) => setCard(c),
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  return <MonthsCostCardView card={card} />;
}
