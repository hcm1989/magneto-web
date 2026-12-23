"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cardErrColor } from "@/lib/waiting.mjs";
import {
  buildDailyCostCard,
  createDailyCostController,
  createDailyCostState,
  toneColor,
  C_AMBER,
  C_GREY,
  C_MUTED,
  C_NUM,
  E_BAD,
  type DailyCostCard as DailyCostCardModel,
} from "@/lib/daily-cost.mjs";

/**
 * v1.108: read-only daily EUR card (Mystique group, after the daily kWh card).
 * One request at a time, on demand, through /api/daily-cost. Not the 12 s tick.
 * Text nodes only. Newest rows first via a non-mutating copy. Zero polling timers.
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
const valueS: CSSProperties = { margin: "0.35rem 0 0", fontSize: "1.35rem", color: C_NUM, fontVariantNumeric: "tabular-nums" };
const rowS: CSSProperties = { margin: "0.15rem 0 0", fontSize: "0.8rem", color: C_NUM, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };

export function DailyCostCardView({
  card,
  onPreset,
  onCustom,
  onApply,
  onAgain,
}: {
  card: DailyCostCardModel;
  onPreset?: (days: number) => void;
  onCustom?: (value: string) => void;
  onApply?: () => void;
  onAgain?: () => void;
}) {
  const bad = card.stateKey === "error" || card.stateKey === "unauth" || card.stateKey === "waiting";
  const msgColor = card.stateKey === "loading" || card.stateKey === "idle" ? C_GREY : bad ? cardErrColor({ error: card.message || "" }) : C_MUTED;
  return (
    <section style={host} aria-labelledby="daily-cost-title" data-daily-cost="1" data-state={card.stateKey} data-tone={card.tone}>
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 id="daily-cost-title" style={titleS}>{card.title}</h2>
        <span style={{ fontSize: "0.78rem", color: toneColor(card.tone) }}>{card.days}d</span>
      </div>
      <p style={captionS}>{card.caption}</p>
      <div role="group" aria-label="Day-range presets" style={groupS}>
        {card.presets.map((p) => (
          <button
            key={p.id}
            type="button"
            style={{
              ...btnS,
              fontWeight: p.pressed ? 700 : 450,
              borderColor: p.pressed ? "#6ee7a8" : "#2a3540",
              boxShadow: p.pressed ? "inset 0 0 0 1px #6ee7a8" : "none",
            }}
            aria-pressed={p.pressed}
            disabled={p.disabled}
            data-preset={p.id}
            onClick={(e) => { onPreset?.(p.days); e.currentTarget.focus(); }}
          >
            {p.text}
          </button>
        ))}
      </div>
      <details data-custom="1">
        <summary style={sumS}>Custom days (1..399)</summary>
        <label htmlFor="dc-days" style={labelS}>Days</label>
        <input id="dc-days" inputMode="numeric" value={card.custom} style={inputS} onChange={(e) => onCustom?.(e.target.value)} />
        <button type="button" data-apply="1" disabled={card.applyDisabled} style={{ ...btnS, marginTop: "0.55rem" }} onClick={(e) => { onApply?.(); e.currentTarget.focus(); }}>Apply</button>
      </details>
      <div role="group" aria-label={card.aria} data-result="1" aria-live="polite" aria-busy={card.busy ? "true" : "false"}>
        {card.heading ? <p style={footS}>{card.heading}</p> : null}
        {card.value ? <p data-value="1" style={valueS}>{card.value}</p> : null}
        {card.split ? <p style={footS} data-split="1">{card.split}</p> : null}
        {card.rates ? <p style={footS} data-rates="1">{card.rates}</p> : null}
        {card.preview ? card.preview.map((row) => (
          <p key={row.day} style={rowS} data-day={row.day} data-status={row.status}>{row.text}</p>
        )) : null}
        {card.stale ? <p style={{ ...footS, color: C_AMBER }} data-stale="1">{card.stale}</p> : null}
        {card.message ? <p style={{ ...msgS, color: msgColor }}>{card.message}</p> : null}
        {card.footer ? <p style={footS}>{card.footer}</p> : null}
        {card.lastGood ? <p style={footS} data-last-good="1">{card.lastGood}</p> : null}
        {card.again ? <button type="button" data-again="1" style={{ ...btnS, marginTop: "0.55rem" }} onClick={(e) => { onAgain?.(); e.currentTarget.focus(); }}>Retry</button> : null}
      </div>
      {card.table ? (
        <details data-audit="1">
          <summary style={sumS}>All {card.days} days</summary>
          {card.table.map((row) => (
            <p key={row.day} style={rowS} data-day={row.day} data-status={row.status}>{row.text}</p>
          ))}
          {card.audit ? card.audit.map((line, i) => (
            <p key={"a" + i} style={footS}>{line}</p>
          )) : null}
          {card.note ? <p style={footS}>{card.note}</p> : null}
        </details>
      ) : null}
    </section>
  );
}

export default function DailyCostCard() {
  const [card, setCard] = useState<DailyCostCardModel>(() => buildDailyCostCard(createDailyCostState()));
  const ref = useRef<ReturnType<typeof createDailyCostController> | null>(null);

  useEffect(() => {
    const ctrl = createDailyCostController({
      fetchFn: async (days, signal) => {
        const res = await fetch("/api/daily-cost?days=" + days, { cache: "no-store", signal });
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
    <DailyCostCardView
      card={card}
      onPreset={(days) => { void ref.current?.select(days); }}
      onCustom={(value) => ref.current?.setCustom(value)}
      onApply={() => { void ref.current?.apply(); }}
      onAgain={() => { void ref.current?.again(); }}
    />
  );
}
