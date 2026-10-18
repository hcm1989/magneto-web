"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  createRelaysController,
  buildBoxLine,
  BOX_TOOLTIP,
  C_ACCENT,
  C_AMBER,
  C_GREY,
  C_MUTED,
  C_ON,
  OPACITY_STALE,
  TOOLTIP,
  type RelayCard,
  type BoxLine,
} from "@/lib/relays.mjs";

/**
 * v1.28 (R1-web): read-only Relays card in the Sabretooth group. Own 10 s chain on /api/relays
 * (never the 12 s AutoRefresh tick, never magneto-refresh). Nothing here is interactive: no button,
 * no input, no role=switch, no tabindex, no hover rule, default cursor. Shows what the board REPORTS;
 * the coil is not verified (echo_only_arming_unconfirmed is always true at API 0.107.0).
 */
const RELAY_CSS = [
  ".relay-grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }",
  "@media (max-width: 520px) { .relay-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }",
  ".relay-cell { cursor: default; user-select: text; border: 1px solid #2a3540; border-left-width: 3px; border-radius: 4px; padding: 6px 8px; background: #11171d; min-width: 0; }",
  ".relay-cell.stale { border-style: dashed; border-left-style: solid; }",
  // v1.31 panel selector strip (display only: spans, no hover rule, default cursor)
  ".box-line { display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; margin: 0 0 0.75rem; padding: 0.5rem 0.75rem; border: 1px solid #2a3540; border-radius: 8px; background: linear-gradient(90deg, rgba(125,211,252,0.06), rgba(17,23,29,0) 60%); cursor: default; }",
  ".box-line.stale { border-style: dashed; }",
  ".box-seg { display: inline-flex; border: 1px solid #2a3540; border-radius: 999px; overflow: hidden; }",
  ".box-seg span { padding: 2px 10px; font-size: 0.68rem; letter-spacing: 0.14em; text-transform: uppercase; color: #6b7280; }",
  ".box-seg span.lit { color: #0b1015; background: #7dd3fc; box-shadow: 0 0 12px rgba(125,211,252,0.55); }",
  ".box-seg.invalid { border-color: #f0d78c; }",
  ".box-seg.invalid span.lit { background: #f0d78c; box-shadow: 0 0 12px rgba(240,215,140,0.45); }",
  ".box-seg.unknown { border-style: dashed; }",
].join("\n");

const host: CSSProperties = {
  gridColumn: "1 / -1",
  border: "1px solid #2a3540",
  borderRadius: 12,
  padding: "1.1rem 1.25rem",
  marginBottom: "1rem",
  background: "#161d24",
  cursor: "default",
};
const head: CSSProperties = { display: "flex", alignItems: "baseline", gap: "0.75rem", flexWrap: "wrap", margin: "0 0 0.35rem" };
const titleS: CSSProperties = { fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.12em", textTransform: "uppercase", opacity: 0.65, margin: 0 };
const honestS: CSSProperties = { fontSize: "0.75rem", color: C_MUTED, letterSpacing: "0.04em", margin: 0 };
const sumS: CSSProperties = { marginLeft: "auto", fontSize: "0.85rem", color: C_MUTED, fontVariantNumeric: "tabular-nums" };
const nameS: CSSProperties = { fontSize: "0.7rem", letterSpacing: "0.08em", textTransform: "uppercase", color: C_MUTED, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };
const subS: CSSProperties = { fontSize: "0.68rem", color: C_MUTED, fontVariantNumeric: "tabular-nums", overflowWrap: "anywhere" };

function wordColor(state: string): string {
  return state === "ON" ? C_ON : state === "OFF" ? C_MUTED : C_GREY;
}
function barColor(state: string): string {
  return state === "ON" ? C_ACCENT : state === "OFF" ? "#3b4652" : "#2a3540";
}

export default function RelayStateCard() {
  const [card, setCard] = useState<RelayCard | null>(null);
  const [box, setBox] = useState<BoxLine | null>(null);

  useEffect(() => {
    const ctrl = createRelaysController({
      fetchFn: async () => {
        const res = await fetch("/api/relays", { cache: "no-store" });
        return res.json();
      },
      onCard: (c, s) => {
        setCard(c);
        setBox(buildBoxLine(s));
      },
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  const c = card;
  return (
    <section id="relay-state" data-relay-card="1" data-greyed={c && c.greyed ? "1" : undefined} aria-labelledby="relay-state-title" title={TOOLTIP} style={host}>
      <style>{RELAY_CSS}</style>
      <div style={head}>
        <h2 id="relay-state-title" style={titleS}>Relays · read-only</h2>
        <p style={honestS}>{c ? c.honest : "Reported by board · coil not verified"}</p>
        {c && c.summary ? <span style={sumS}>{c.summary}</span> : null}
      </div>
      {c && c.banner ? (
        <p data-relay-banner="1" style={{ margin: "0 0 0.5rem", fontSize: "0.8rem", color: c.banner.tone === "amber" ? C_AMBER : C_MUTED }}>
          {c.banner.text}
        </p>
      ) : null}
      {box ? (
        <div
          className={box.stale ? "box-line stale" : "box-line"}
          data-box-mode={box.mode}
          data-stale={box.stale ? "1" : undefined}
          aria-label={box.aria}
          title={BOX_TOOLTIP}
          style={{ opacity: box.stale ? OPACITY_STALE : 1 }}
        >
          <span aria-hidden="true" style={{ ...titleS, opacity: 0.8 }}>{box.title}</span>
          <span aria-hidden="true" className={"box-seg" + (box.mode === "invalid" ? " invalid" : box.mode === "unknown" ? " unknown" : "")}>
            <span className={box.lit.manual ? "lit" : ""}>Manual</span>
            <span className={box.lit.auto ? "lit" : ""}>Auto</span>
          </span>
          <span aria-hidden="true" style={{ fontSize: "0.95rem", fontWeight: 600, letterSpacing: "0.04em", color: box.mode === "invalid" ? C_AMBER : box.mode === "unknown" ? C_GREY : C_ON }}>
            {box.word}
          </span>
          <span aria-hidden="true" style={subS}>{box.sub}</span>
          {box.staleText ? <span aria-hidden="true" style={{ fontSize: "0.65rem", color: C_MUTED, letterSpacing: "0.08em" }}>{box.staleText}</span> : null}
        </div>
      ) : null}
      {c && !c.empty ? (
        <ul className="relay-grid" aria-label="Relay states reported by board">
          {c.cells.map((x) => (
            <li
              key={x.id}
              className={x.stale ? "relay-cell stale" : "relay-cell"}
              data-relay={x.id}
              data-state={x.state}
              data-stale={x.stale ? "1" : undefined}
              aria-label={x.aria}
              style={{ borderLeftColor: barColor(x.state), opacity: x.stale ? OPACITY_STALE : 1 }}
            >
              <div style={nameS} aria-hidden="true">{x.name}</div>
              <div aria-hidden="true" style={{ fontSize: "1.05rem", fontWeight: 600, letterSpacing: "0.06em", color: wordColor(x.state), fontVariantNumeric: "tabular-nums" }}>
                {x.word}
                {x.stale ? <span style={{ fontSize: "0.65rem", fontWeight: 400, color: C_MUTED, marginLeft: 6, letterSpacing: "0.08em" }}>STALE</span> : null}
              </div>
              <div style={subS} aria-hidden="true">{x.src ? `${x.src}${x.age ? " · " + x.age : ""}` : "never reported"}</div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
