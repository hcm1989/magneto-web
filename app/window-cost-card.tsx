"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cardErrColor } from "@/lib/waiting.mjs";
import {
  buildWindowCostCard,
  createWindowCostController,
  createWindowCostState,
  toneColor,
  C_GREY,
  C_MUTED,
  C_NUM,
  E_BAD,
  type WindowCostCard as WindowCostCardModel,
} from "@/lib/window-cost.mjs";

/**
 * v1.102: read-only EUR for a date range (Mystique group, after the energy-window card).
 * One request at a time, on demand, through /api/window-cost. Not the 12 s tick.
 * Text nodes only. Preset dates are resolved in the effect, so the first render has no clock.
 * A broken Lisbon clock stays inside this card. The clock sentence is rendered once.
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

export function WindowCostCardView({
  card,
  onPreset,
  onCustom,
  onApply,
  onAgain,
}: {
  card: WindowCostCardModel;
  onPreset?: (id: string) => void;
  onCustom?: (start: string, end: string) => void;
  onApply?: () => void;
  onAgain?: () => void;
}) {
  const bad = card.stateKey === "error" || card.stateKey === "unauth" || card.stateKey === "waiting";
  const msgColor = card.stateKey === "loading" || card.stateKey === "idle" ? C_GREY : bad ? cardErrColor({ error: card.message || "" }) : C_MUTED;
  return (
    <section style={host} aria-labelledby="window-cost-title" data-window-cost="1" data-state={card.stateKey} data-tone={card.tone}>
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 id="window-cost-title" style={titleS}>{card.title}</h2>
        {card.pill ? <span style={{ ...pillS, color: toneColor(card.tone) }}>{card.pill}</span> : null}
      </div>
      <p style={captionS}>{card.caption}</p>
      <div role="group" aria-label="Range presets" style={groupS}>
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
            onClick={(e) => { onPreset?.(p.id); e.currentTarget.focus(); }}
          >
            {p.text}
          </button>
        ))}
      </div>
      <details data-custom="1">
        <summary style={sumS}>Custom range</summary>
        <label htmlFor="wc-from" style={labelS}>From (inclusive)</label>
        <input id="wc-from" type="date" min="2020-01-01" max="2100-12-31" value={card.customStart} style={inputS} onChange={(e) => onCustom?.(e.target.value, card.customEnd)} />
        <label htmlFor="wc-to" style={labelS}>To (inclusive)</label>
        <input id="wc-to" type="date" min="2020-01-01" max="2100-12-31" value={card.customEnd} style={inputS} onChange={(e) => onCustom?.(card.customStart, e.target.value)} />
        <button type="button" data-apply="1" disabled={card.applyDisabled} style={{ ...btnS, marginTop: "0.55rem" }} onClick={(e) => { onApply?.(); e.currentTarget.focus(); }}>Apply</button>
        {card.customMessage ? <p role="status" style={footS}>{card.customMessage}</p> : null}
        {card.hint ? <p style={footS}>{card.hint}</p> : null}
        <p style={footS}>{card.retention}</p>
      </details>
      <div role="group" aria-label={card.aria} data-result="1" aria-live="polite" aria-busy={card.busy ? "true" : "false"}>
        {card.heading ? <p style={footS}>{card.heading}</p> : null}
        {card.value ? <p data-value="1" style={valueS}>{card.value}</p> : null}
        {card.split ? <p style={footS} data-split="1">{card.split}</p> : null}
        {card.kwh ? <p style={footS} data-kwh="1">{card.kwh}{card.days ? " \u00b7 " + card.days + (card.days === "1" ? " day" : " days") : ""}</p> : null}
        {card.note ? <p style={msgS}>{card.note}</p> : null}
        {card.message ? <p style={{ ...msgS, color: msgColor }}>{card.message}</p> : null}
        {card.clockNote ? <p data-clock="1" style={footS}>{card.clockNote}</p> : null}
        {card.tzNote ? <p style={footS}>{card.tzNote}</p> : null}
        {card.skewNote ? <p style={footS}>{card.skewNote}</p> : null}
        {card.footer ? <p style={footS}>{card.footer}</p> : null}
        {card.prices ? <p style={footS} data-prices="1">{card.prices}</p> : null}
        {card.lastGood ? <p style={footS} data-last-good="1">{card.lastGood}</p> : null}
        {card.again ? <button type="button" data-again="1" style={{ ...btnS, marginTop: "0.55rem" }} onClick={(e) => { onAgain?.(); e.currentTarget.focus(); }}>Check again</button> : null}
      </div>
      {card.audit ? (
        <details data-audit="1">
          <summary style={sumS}>How this was measured</summary>
          {card.audit.map((line, i) => (
            <p key={i} style={footS}>{line}</p>
          ))}
        </details>
      ) : null}
    </section>
  );
}

export default function WindowCostCard() {
  const [card, setCard] = useState<WindowCostCardModel>(() => buildWindowCostCard(createWindowCostState()));
  const ref = useRef<ReturnType<typeof createWindowCostController> | null>(null);

  useEffect(() => {
    const ctrl = createWindowCostController({
      fetchFn: async (start, end, signal) => {
        const res = await fetch("/api/window-cost?start=" + start + "&end=" + end, { cache: "no-store", signal });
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
    <WindowCostCardView
      card={card}
      onPreset={(id) => { void ref.current?.select(id); }}
      onCustom={(start, end) => ref.current?.setCustom(start, end)}
      onApply={() => { void ref.current?.apply(); }}
      onAgain={() => { void ref.current?.again(); }}
    />
  );
}
