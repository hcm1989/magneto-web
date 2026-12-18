"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cardErrColor, isWaiting } from "@/lib/waiting.mjs";
import {
  CAPTION,
  C_AMBER,
  C_GREY,
  C_MUTED,
  C_NUM,
  E_OLD_API,
  OPACITY_STALE,
  OPACITY_SWITCH,
  TITLE,
  TOOLTIP,
  WEEK_CHOICES,
  buildWeeksCostCard,
  createWeeksCostScheduler,
  createWeeksCostState,
  toneColor,
  type WeeksCostCard as WeeksCostCardModel,
  type WeeksCostDisplayRow,
  type WeeksCostScheduler,
} from "@/lib/weeks-cost.mjs";

/**
 * v1.99: read-only weekly EUR cost (Mystique energy group, after the ISO-week kWh card).
 * Own 300 s chain on /api/weeks-cost (never the 12 s AutoRefresh tick); paused while the tab is hidden.
 * Display only. Weeks 8 by default; 8, 13, 26 or 57 by choice (not persisted). Text nodes only.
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
const chipRow: CSSProperties = { display: "flex", gap: 6, flexWrap: "wrap", margin: "0 0 0.55rem" };
const chipS: CSSProperties = {
  font: "inherit", fontSize: "0.72rem", boxSizing: "border-box", minHeight: 24, padding: "0.25rem 0.6rem",
  borderRadius: 999, border: "1px solid #2a3540", background: "transparent", color: "#9ca3af", cursor: "pointer",
};
const chipOn: CSSProperties = { ...chipS, border: "1px solid #6ee7a8", color: "#e5e7eb", background: "rgba(110,231,168,0.12)" };
const listS: CSSProperties = { listStyle: "none", margin: 0, padding: 0 };
const rowS: CSSProperties = { display: "flex", gap: "0.75rem", flexWrap: "wrap", margin: "0.15rem 0", fontSize: "0.85rem", color: C_NUM, fontVariantNumeric: "tabular-nums" };
const rowMutedS: CSSProperties = { ...rowS, color: C_MUTED };
const labelS: CSSProperties = { minWidth: "11rem" };
const valueS: CSSProperties = { minWidth: "6rem", textAlign: "right" };
const noteS: CSSProperties = { color: C_MUTED, overflowWrap: "anywhere" };
const totalS: CSSProperties = { margin: "0.5rem 0 0", fontSize: "0.9rem", color: C_NUM, fontVariantNumeric: "tabular-nums" };
const msgS: CSSProperties = { margin: 0, fontSize: "0.85rem", color: C_MUTED, overflowWrap: "anywhere" };
const footS: CSSProperties = { margin: "0.5rem 0 0", fontSize: "0.78rem", color: C_MUTED, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const sumS: CSSProperties = { margin: "0.4rem 0 0.2rem", fontSize: "0.8rem", color: C_MUTED };
const cellS: CSSProperties = { padding: "0.15rem 0.5rem 0.15rem 0", verticalAlign: "top" };
const cellRight: CSSProperties = { ...cellS, textAlign: "right", whiteSpace: "nowrap" };

function Row({ r }: { r: WeeksCostDisplayRow }) {
  return (
    <li title={r.title} aria-label={r.aria} style={r.muted ? rowMutedS : rowS} data-status={r.status} data-weeks-cost-row={r.key}>
      <span style={labelS}>{r.label}</span>
      <span style={valueS}>{r.value}</span>
      {r.note ? <span style={noteS}>{r.note}</span> : null}
    </li>
  );
}

export function WeeksCostCardView({
  card,
  weeks = 8,
  onChoose,
}: {
  card: WeeksCostCardModel;
  weeks?: number;
  onChoose?: (n: number) => void;
}) {
  const hasRows = card.recent.length > 0;
  const bad = card.stateKey === "error" || card.stateKey === "unauth";
  const oldApi = card.message === E_OLD_API;
  const msgColor = oldApi ? C_GREY : bad ? cardErrColor({ error: card.message || "" }) : C_MUTED;
  const dim = card.stateKey === "switching" ? OPACITY_SWITCH : card.greyed ? OPACITY_STALE : 1;
  return (
    <section
      style={host}
      aria-labelledby="weeks-cost-title"
      title={card.tooltip || TOOLTIP}
      data-weeks-cost="1"
      data-state={card.stateKey}
      data-greyed={card.greyed ? "1" : "0"}
      data-tone={card.tone}
    >
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 id="weeks-cost-title" style={titleS}>{TITLE}</h2>
        {card.pill ? <span style={{ ...pillS, color: toneColor(card.tone) }}>{card.pill}</span> : null}
      </div>
      <p style={captionS}>{card.caption || CAPTION}</p>
      <div role="group" aria-label="Weeks shown" style={chipRow} data-weeks-cost-choices="1">
        {WEEK_CHOICES.map((n) => (
          <button
            key={n}
            type="button"
            aria-pressed={weeks === n}
            style={weeks === n ? chipOn : chipS}
            onClick={() => onChoose && onChoose(n)}
            data-weeks-cost-choice={String(n)}
          >
            {n === 57 ? "57 (max)" : String(n)}
          </button>
        ))}
      </div>
      <div role="group" aria-label={card.aria}>
        {hasRows ? (
          <div style={{ opacity: dim }} data-weeks-cost-dim={dim !== 1 ? "1" : "0"}>
            {card.switching ? <p style={msgS} data-weeks-cost-switching="1">{card.switching}</p> : null}
            {card.staleNote ? <p style={{ ...footS, color: C_AMBER }} data-weeks-cost-stale="1">{card.staleNote}</p> : null}
            {card.collapsed ? <p style={footS} data-weeks-cost-collapsed={String(card.collapsed.count)}>{card.collapsed.text}</p> : null}
            <ul aria-label="Cost by week, newest first" style={listS}>
              {card.recent.map((r) => (
                <Row key={r.key} r={r} />
              ))}
            </ul>
            {card.older.length > 0 ? (
              <details data-weeks-cost-details="1">
                <summary style={sumS}>{card.olderLabel}</summary>
                {card.collapsed ? <p style={footS}>{card.collapsed.text}</p> : null}
                <table style={{ borderCollapse: "collapse", marginTop: "0.35rem", fontVariantNumeric: "tabular-nums" }}>
                  <thead>
                    <tr>
                      <th style={cellS}>week</th>
                      <th style={cellRight}>kWh</th>
                      <th style={cellRight}>days</th>
                      <th style={cellRight}>energy</th>
                      <th style={cellRight}>power</th>
                      <th style={cellRight}>total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {card.older.map((r) => (
                      <tr key={r.key} data-weeks-cost-table={r.key} data-status={r.status} title={r.title} aria-label={r.aria}>
                        <td style={cellS}>{r.label}</td>
                        <td style={cellRight}>{r.kwh}</td>
                        <td style={cellRight}>{r.days}</td>
                        <td style={cellRight}>{r.energy}</td>
                        <td style={cellRight}>{r.power}</td>
                        <td style={cellRight}>{r.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            ) : null}
            {card.total ? <p style={totalS} data-weeks-cost-total="1">{card.total}</p> : null}
          </div>
        ) : null}
        {card.message ? (
          <p
            className={isWaiting(card.message) ? "waiting" : undefined}
            style={{ ...msgS, color: card.stateKey === "loading" ? C_GREY : msgColor }}
            data-weeks-cost-error={card.stateKey === "error" || card.stateKey === "unauth" || card.stateKey === "waiting" ? "1" : undefined}
          >
            {card.message}
          </p>
        ) : null}
        {card.lastGood ? <p style={footS}>{card.lastGood}</p> : null}
        {card.footer ? <p style={footS} data-weeks-cost-footer="1">{card.footer}</p> : null}
        {card.prices ? <p style={footS} data-weeks-cost-prices="1">{card.prices}</p> : null}
        {card.kept ? <p style={footS}>{card.kept}</p> : null}
      </div>
    </section>
  );
}

export default function WeeksCostCard() {
  const [card, setCard] = useState<WeeksCostCardModel>(() => buildWeeksCostCard(createWeeksCostState()));
  const [weeks, setWeeks] = useState<number>(8);
  const schedRef = useRef<WeeksCostScheduler | null>(null);

  useEffect(() => {
    let remove = () => {};
    const sched = createWeeksCostScheduler({
      hidden: () => document.hidden,
      onLine: () => navigator.onLine,
      nowFn: () => ({ mono: performance.now(), wall: Date.now() }),
      onCard: (c) => setCard(c),
      fetch: (url, init) => fetch(url, init),
      setTimeout: (fn, ms) => setTimeout(fn, ms),
      clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
      removeListeners: () => remove(),
    });
    schedRef.current = sched;
    const onVis = () => {
      if (document.hidden) sched.onHidden();
      else sched.onVisible();
    };
    const onOff = () => sched.onOffline();
    const onOn = () => sched.onOnline();
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("offline", onOff);
    window.addEventListener("online", onOn);
    remove = () => {
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("offline", onOff);
      window.removeEventListener("online", onOn);
    };
    sched.mount();
    return () => {
      sched.unmount();
      if (schedRef.current === sched) schedRef.current = null;
    };
  }, []);

  const choose = (n: number) => {
    const sched = schedRef.current;
    if (sched && sched.setWeeks(n)) setWeeks(n);
  };

  return <WeeksCostCardView card={card} weeks={weeks} onChoose={choose} />;
}
