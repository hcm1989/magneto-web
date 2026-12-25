"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  buildGapsCard,
  createGapsPoller,
  createGapsState,
  C_AMBER,
  C_GREY,
  C_MUTED,
  C_NUM,
  OPACITY_STALE,
  TITLE,
  CAPTION,
  type GapsCard,
} from "@/lib/power-continuity-gaps.mjs";
import { isWaiting } from "@/lib/waiting.mjs";

/**
 * v1.123: read-only Mystique power continuity gaps card (Mystique group, after power stats,
 * before Mystique voltage). Own 30 s chain on /api/continuity-gaps; paused while hidden.
 * Query selectors are GET-only. Inline styles only. Text nodes only.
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
const groupS: CSSProperties = { display: "flex", flexWrap: "wrap", gap: "0.4rem", margin: "0 0 0.45rem" };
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
const badgeS: CSSProperties = { display: "inline-block", margin: "0 0.35rem 0.35rem 0", fontSize: "0.72rem", letterSpacing: "0.04em", color: C_NUM, border: "1px solid #2a3540", borderRadius: 999, padding: "0.12rem 0.45rem" };
const sumS: CSSProperties = { margin: "0.2rem 0 0.45rem", fontSize: "0.8rem", color: C_MUTED, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const rowS: CSSProperties = { margin: "0.15rem 0 0", fontSize: "0.8rem", color: C_NUM, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const msgS: CSSProperties = { margin: "0.35rem 0 0", fontSize: "0.85rem", overflowWrap: "anywhere" };
const errS: CSSProperties = { margin: "0 0 0.5rem", fontSize: "0.8rem", color: C_AMBER, overflowWrap: "anywhere" };

function presetStyle(pressed: boolean): CSSProperties {
  return {
    font: btnS.font,
    fontSize: btnS.fontSize,
    lineHeight: btnS.lineHeight,
    textAlign: btnS.textAlign,
    color: btnS.color,
    background: btnS.background,
    border: pressed ? "1px solid #7dd3fc" : "1px solid #2a3540",
    borderRadius: btnS.borderRadius,
    padding: btnS.padding,
    overflowWrap: btnS.overflowWrap,
    fontWeight: pressed ? 700 : 450,
    boxShadow: pressed ? "inset 0 0 0 1px #7dd3fc" : "none",
  };
}

export function MystiquePowerContinuityGapsCardView({
  card,
  onWindow,
  onLimit,
}: {
  card: GapsCard;
  onWindow?: (windowS: number) => void;
  onLimit?: (limit: number) => void;
}) {
  const errColor = card.error && isWaiting(card.error) ? C_GREY : C_AMBER;
  return (
    <section style={host} aria-labelledby="mystique-continuity-gaps-title" data-continuity-gaps="1" data-state={card.stateKey}>
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 id="mystique-continuity-gaps-title" style={titleS}>{card.title}</h2>
      </div>
      <p style={captionS}>{card.caption}</p>
      <div role="group" aria-label="Continuity gaps window presets" style={groupS}>
        {card.windows.map((p) => (
          <button
            key={p.id}
            type="button"
            style={presetStyle(p.pressed)}
            aria-pressed={p.pressed}
            data-window={p.id}
            onClick={(e) => { onWindow?.(p.windowS); e.currentTarget.focus(); }}
          >
            {p.text}
          </button>
        ))}
      </div>
      <div role="group" aria-label="Continuity gaps limit presets" style={groupS}>
        {card.limits.map((p) => (
          <button
            key={p.id}
            type="button"
            style={presetStyle(p.pressed)}
            aria-pressed={p.pressed}
            data-limit={p.id}
            onClick={(e) => { onLimit?.(p.limit); e.currentTarget.focus(); }}
          >
            {p.text}
          </button>
        ))}
      </div>
      <div role="group" aria-label={card.aria}>
        {card.error ? <p data-gaps-error="1" className={isWaiting(card.error) ? "waiting" : undefined} style={{ margin: errS.margin, fontSize: errS.fontSize, overflowWrap: errS.overflowWrap, color: errColor }}>{card.error}</p> : null}
        {card.badges.length ? (
          <p style={{ margin: "0 0 0.35rem" }}>
            {card.badges.map((b) => (
              <span key={b.id} data-badge={b.id} style={badgeS}>{b.text}</span>
            ))}
          </p>
        ) : null}
        {card.loading ? <p style={{ margin: 0, fontSize: "0.85rem", color: C_GREY }}>{card.message}</p> : null}
        {!card.loading && card.empty && card.error ? <p style={{ margin: 0, fontSize: "0.85rem", color: card.waiting ? C_GREY : C_MUTED }}>{card.error}</p> : null}
        {!card.empty ? (
          <div aria-hidden="true" style={{ opacity: card.dim ? OPACITY_STALE : 1 }}>
            {card.summary ? <p style={sumS} data-summary="1">{card.summary}</p> : null}
            {card.message ? <p style={{ margin: msgS.margin, fontSize: msgS.fontSize, overflowWrap: msgS.overflowWrap, color: C_MUTED }}>{card.message}</p> : null}
            {card.rows.map((row) => (
              <p key={"g" + row.seq} style={rowS} data-seq={String(row.seq)} data-kind={row.kind} data-open={row.open ? "1" : "0"}>{row.text}</p>
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default function MystiquePowerContinuityGapsCard() {
  const [card, setCard] = useState<GapsCard>(() => buildGapsCard(createGapsState()));
  const ref = useRef<ReturnType<typeof createGapsPoller> | null>(null);

  useEffect(() => {
    const ctrl = createGapsPoller({
      fetchFn: async (windowS, limit, signal) => {
        const res = await fetch("/api/continuity-gaps?window_s=" + windowS + "&limit=" + limit, { cache: "no-store", signal });
        return res.json();
      },
      onCard: (c) => setCard(c),
      doc: document,
    });
    ref.current = ctrl;
    void ctrl.start();
    return () => {
      ctrl.stop();
      if (ref.current === ctrl) ref.current = null;
    };
  }, []);

  return (
    <MystiquePowerContinuityGapsCardView
      card={card}
      onWindow={(windowS) => { void ref.current?.selectWindow(windowS); }}
      onLimit={(limit) => { void ref.current?.selectLimit(limit); }}
    />
  );
}
