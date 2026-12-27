"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  buildHoursCostCard,
  createHoursCostPoller,
  createHoursCostState,
  C_AMBER,
  C_GREY,
  C_MUTED,
  C_NUM,
  OPACITY_STALE,
  TITLE,
  CAPTION,
  type HoursCostCard,
  type HoursCostDayView,
} from "@/lib/hours-cost.mjs";
import { isWaiting } from "@/lib/waiting.mjs";

/**
 * v1.129: read-only Mystique energy hours cost card (Mystique energy Today,
 * after the hours strip, before the days strip). Own 30 s chain on /api/hours-cost;
 * paused while hidden. Inline styles only. Text nodes only. Yesterday starts collapsed.
 */
const host: CSSProperties = {
  position: "relative",
  overflow: "hidden",
  border: "1px solid #2a3540",
  borderRadius: 12,
  padding: "1.25rem 1.35rem",
  marginTop: "0.85rem",
  marginBottom: "0.85rem",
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
const badgeS: CSSProperties = { display: "inline-block", margin: "0 0.35rem 0.35rem 0", fontSize: "0.72rem", letterSpacing: "0.04em", color: C_NUM, border: "1px solid #2a3540", borderRadius: 999, padding: "0.12rem 0.45rem" };
const sumS: CSSProperties = { margin: "0.2rem 0 0.45rem", fontSize: "0.8rem", color: C_MUTED, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const rowS: CSSProperties = { margin: "0.15rem 0 0", fontSize: "0.8rem", color: C_NUM, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };
const errS: CSSProperties = { margin: "0 0 0.5rem", fontSize: "0.8rem", color: C_AMBER, overflowWrap: "anywhere" };
const fieldS: CSSProperties = { margin: "0.55rem 0 0" };
const fieldTitleS: CSSProperties = { margin: "0 0 0.25rem", fontSize: "0.78rem", fontWeight: 600, color: C_NUM };
const barTrack: CSSProperties = { display: "flex", alignItems: "flex-end", gap: 2, height: 36, margin: "0.25rem 0 0.45rem" };
const expandS: CSSProperties = {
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

function DayBlock({
  day,
  expanded,
  onToggle,
}: {
  day: HoursCostDayView;
  expanded: boolean;
  onToggle?: () => void;
}) {
  const showBody = day.id === "today" || expanded || day.missing;
  return (
    <div data-day={day.id} style={fieldS}>
      <p style={fieldTitleS}>{day.id === "today" ? "Today" : "Yesterday"}</p>
      {day.id === "yesterday" && !day.missing ? (
        <button type="button" style={expandS} aria-expanded={expanded} data-yesterday-toggle="1" onClick={() => onToggle?.()}>
          {day.summary}
        </button>
      ) : (
        <p style={sumS} data-summary={day.id}>{day.summary}</p>
      )}
      {day.note ? <p style={sumS} data-day-note={day.id}>{day.note}</p> : null}
      {day.lowerBound && day.lowerBoundText ? <p style={sumS} data-lower-bound={day.id}>{day.lowerBoundText}</p> : null}
      {showBody && !day.missing ? (
        <div>
          <div style={barTrack} aria-hidden="true" data-bars={day.id}>
            {day.bars.map((row) => (
              <span
                key={row.start}
                data-bar={row.start}
                title={row.aria}
                style={{
                  flex: 1,
                  minWidth: 2,
                  height: row.unmeasured ? 10 : row.measuredZero ? 2 : Math.max(2, Math.round((row.pct / 100) * 36)),
                  background: row.unmeasured ? "transparent" : "#7dd3fc",
                  border: row.unmeasured ? "1px dashed #6b7280" : "none",
                  borderRadius: 2,
                  alignSelf: "flex-end",
                }}
              />
            ))}
          </div>
          {day.rows.map((row) => (
            <p
              key={row.start}
              style={rowS}
              data-hour={row.label}
              data-unmeasured={row.unmeasured ? "1" : "0"}
              aria-label={row.aria}
            >
              {row.text}
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function MystiqueHoursCostCardView({
  card,
  yesterdayOpen,
  onToggleYesterday,
}: {
  card: HoursCostCard;
  yesterdayOpen?: boolean;
  onToggleYesterday?: () => void;
}) {
  const errColor = card.error && isWaiting(card.error) ? C_GREY : card.stale ? C_AMBER : C_AMBER;
  const open = yesterdayOpen === true;
  return (
    <section style={host} aria-labelledby="mystique-hours-cost-title" data-hours-cost="1" data-state={card.stateKey}>
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 id="mystique-hours-cost-title" style={titleS}>{card.title}</h2>
      </div>
      <p style={captionS}>{card.caption}</p>
      <div role="group" aria-label={card.aria}>
        {card.error ? <p data-hours-cost-error="1" className={isWaiting(card.error) ? "waiting" : undefined} style={{ margin: errS.margin, fontSize: errS.fontSize, overflowWrap: errS.overflowWrap, color: errColor }}>{card.error}</p> : null}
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
            {card.price ? <p style={sumS} data-price="1">{card.price}</p> : null}
            {card.today ? <DayBlock day={card.today} expanded={true} /> : null}
            {card.yesterday ? <DayBlock day={card.yesterday} expanded={open} onToggle={onToggleYesterday} /> : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default function MystiqueHoursCostCard() {
  const [card, setCard] = useState<HoursCostCard>(() => buildHoursCostCard(createHoursCostState()));
  const [yesterdayOpen, setYesterdayOpen] = useState(false);
  const ref = useRef<ReturnType<typeof createHoursCostPoller> | null>(null);

  useEffect(() => {
    const ctrl = createHoursCostPoller({
      fetchFn: async (signal) => {
        const res = await fetch("/api/hours-cost", { cache: "no-store", signal });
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
    <MystiqueHoursCostCardView
      card={card}
      yesterdayOpen={yesterdayOpen}
      onToggleYesterday={() => setYesterdayOpen((v) => !v)}
    />
  );
}
