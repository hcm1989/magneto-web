"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import {
  CAPTION_7,
  CAPTION_31,
  C_GREY,
  C_MUTED,
  E_BAD,
  ENERGY_COST_POLL_MS,
  catchEnergyCost,
  errorColor,
  lowerBoundNote,
  readStoredEnergyCostDays,
  renderEnergyCost,
  vatNote,
  writeStoredEnergyCostDays,
  type EnergyCostDays,
  type EnergyCostResult,
} from "@/lib/energy-cost.mjs";

/**
 * v1.55: read-only Mystique energy-cost card. Own 300 s chain on /api/energy-cost
 * (never the 12 s AutoRefresh tick). Paused while the tab is hidden. Text nodes only.
 */
const host: CSSProperties = {
  border: "1px solid #2a3540",
  borderRadius: 12,
  padding: "1.25rem 1.35rem",
  marginBottom: "1rem",
  background: "#161d24",
  minWidth: 0,
};

const head: CSSProperties = {
  display: "flex",
  alignItems: "baseline",
  justifyContent: "space-between",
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

const capBtn: CSSProperties = {
  padding: "7px 8px",
  minHeight: 24,
  boxSizing: "border-box",
  margin: 0,
  border: 0,
  background: "transparent",
  color: "inherit",
  font: "inherit",
  lineHeight: 1,
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: 6,
};

const capTxt: CSSProperties = {
  fontSize: "0.65rem",
  opacity: 0.5,
};

const pips: CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: 3,
};

const pip = (on: boolean): CSSProperties => ({
  display: "inline-block",
  width: on ? 10 : 4,
  height: 4,
  borderRadius: 2,
  background: on ? "rgba(110, 231, 168, 0.85)" : "rgba(255, 255, 255, 0.3)",
});

const num: CSSProperties = {
  margin: "0.15rem 0 0",
  fontSize: "0.95rem",
  fontVariantNumeric: "tabular-nums",
};

const note: CSSProperties = {
  margin: "0.35rem 0 0",
  fontSize: "0.8rem",
  color: C_MUTED,
};

function safeStorage(): Pick<Storage, "getItem" | "setItem" | "removeItem"> | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function asResult(data: unknown): EnergyCostResult {
  if (!data || typeof data !== "object") return { ok: false, error: E_BAD };
  const rec = data as { ok?: unknown; error?: unknown };
  if (rec.ok === true) return data as EnergyCostResult;
  if (typeof rec.error === "string") return { ok: false, error: rec.error };
  return { ok: false, error: E_BAD };
}

export default function EnergyCostCard() {
  const [range, setRange] = useState<EnergyCostDays>(7);
  const [hydrated, setHydrated] = useState(false);
  const [result, setResult] = useState<EnergyCostResult | null>(null);

  useEffect(() => {
    setRange(readStoredEnergyCostDays(safeStorage()));
    setHydrated(true);
  }, []);

  const load = useCallback(async (days: EnergyCostDays) => {
    let res: Response | undefined;
    try {
      res = await fetch(days === 31 ? "/api/energy-cost?days=31" : "/api/energy-cost?days=7", {
        cache: "no-store",
      });
      const data: unknown = await res.json();
      setResult(asResult(data));
    } catch (e) {
      setResult({ ok: false, error: catchEnergyCost(e, res !== undefined) });
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;
    setResult(null);

    const schedule = () => {
      clearTimeout(timer);
      if (cancelled || document.hidden) return;
      timer = setTimeout(async () => {
        if (cancelled || document.hidden) return;
        await load(range);
        schedule();
      }, ENERGY_COST_POLL_MS);
    };

    const onVis = () => {
      if (cancelled) return;
      if (!document.hidden) {
        void load(range).then(schedule);
      } else {
        clearTimeout(timer);
      }
    };

    void load(range).then(schedule);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [hydrated, range, load]);

  const toggle = () => {
    const next: EnergyCostDays = range === 31 ? 7 : 31;
    writeStoredEnergyCostDays(safeStorage(), next);
    setRange(next);
  };

  const caption = range === 31 ? CAPTION_31 : CAPTION_7;
  const rendered = result && result.ok ? renderEnergyCost(result) : null;
  const lines = rendered ? rendered.split("\n") : [];
  const lower = result && result.ok ? lowerBoundNote(result.days) : null;
  const vat = result && result.ok ? vatNote(result) : null;
  const errorText = result && !result.ok ? result.error : result && result.ok && !rendered ? E_BAD : null;

  return (
    <section style={host} aria-label="Energy cost" data-energy-cost="1" data-energy-cost-days={range}>
      <div style={head}>
        <h2 style={titleS}>Energy cost</h2>
        <button
          type="button"
          onClick={toggle}
          aria-label={range === 31 ? "30 days and today, show 7 days" : "7 days, show 30 days and today"}
          data-energy-cost-toggle={range}
          style={capBtn}
        >
          <span style={capTxt} data-caption="1">{caption}</span>
          <span style={pips} aria-hidden="true">
            <span style={pip(range === 7)} data-pip="7" />
            <span style={pip(range === 31)} data-pip="31" />
          </span>
        </button>
      </div>
      {errorText ? (
        <p style={{ ...num, color: errorColor(errorText) }} data-energy-cost-error="1">{errorText}</p>
      ) : lines.length === 0 ? (
        <p style={{ ...num, color: C_GREY }}>loading…</p>
      ) : (
        <>
          {lines.map((line, i) => (
            <p key={i} style={num} data-energy-cost-line={i}>{line}</p>
          ))}
          {lower ? <p style={note} data-lower-bound="1">{lower}</p> : null}
          {vat ? <p style={note} data-vat="1">{vat}</p> : null}
        </>
      )}
    </section>
  );
}
