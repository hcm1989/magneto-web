"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { E_UNREACH } from "@/lib/errtext.mjs";
import {
  BILL_CHECK_MS,
  BILLS_INVALID_ERROR,
  BILLS_INVALID_HINT,
  colorForTone,
  dueLine,
  formatKwh,
  formatSignedKwh,
  routeDeltaEurLine,
  routeEurLine,
  routeFooter,
  selectBills,
  shownCountLine,
  statusCopy,
  toneForBillCheck,
  toneForVerdict,
  verdictText,
} from "@/lib/billcard.mjs";

type BillRow = Record<string, unknown>;
type Result =
  | {
      ok: true;
      prices: { energy_eur_per_kwh: number; power_eur_per_day: number };
      bills: BillRow[];
    }
  | { ok: false; error: string };

const label: CSSProperties = {
  fontSize: "0.8rem",
  fontWeight: 600,
  letterSpacing: "0.04em",
  textTransform: "uppercase",
  opacity: 0.55,
  margin: "0 0 0.35rem",
};

const card: CSSProperties = {
  background: "rgba(255,255,255,0.03)",
  border: "1px solid rgba(255,255,255,0.08)",
  borderRadius: 12,
  padding: "0.85rem 1rem",
};

function lineStyle(extra?: CSSProperties): CSSProperties {
  return {
    margin: "0.15rem 0 0",
    fontSize: "0.95rem",
    fontVariantNumeric: "tabular-nums",
    ...extra,
  };
}

export default function BillCheckCard() {
  const [result, setResult] = useState<Result | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/bill-check", { cache: "no-store" });
      const data = (await res.json()) as Result;
      setResult(data);
    } catch {
      setResult({ ok: false, error: E_UNREACH("bill-check") }); // v1.54: = desktop friendly_net "<label> unreachable"
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const schedule = () => {
      clearTimeout(timer);
      if (cancelled || document.hidden) return;
      timer = setTimeout(async () => {
        if (document.hidden) return;
        await load();
        schedule();
      }, BILL_CHECK_MS);
    };

    const onVis = () => {
      if (!document.hidden) {
        void load().then(schedule);
      } else {
        clearTimeout(timer);
      }
    };

    void load().then(schedule);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  const shellTone = toneForBillCheck(result);
  const shellColor = colorForTone(shellTone);
  const billsForAlert =
    result && result.ok ? (selectBills(result.bills) as BillRow[]) : [];
  const hasBillAlert =
    shellTone === "amber" ||
    shellTone === "red" ||
    billsForAlert.some(
      (b) => toneForVerdict(typeof b.verdict === "string" ? b.verdict : null) === "amber",
    );
  const countLine = result && result.ok ? shownCountLine(result.bills.length) : null;

  return (
    <section
      style={card}
      aria-label="Mystique bill check"
      data-bill-check="1"
      {...(hasBillAlert ? { "data-bill-alert": "1" } : {})}
    >
      <h2 style={label}>Mystique bill check</h2>
      {result == null ? (
        <p style={lineStyle({ opacity: 0.65 })}>loading…</p>
      ) : !result.ok ? (
        <>
          <p
            className={shellTone === "grey" ? "waiting" : undefined}
            style={lineStyle({ color: shellColor })}
          >
            {result.error}
          </p>
          {result.error === BILLS_INVALID_ERROR ? (
            <p style={lineStyle({ opacity: 0.5, fontSize: "0.8rem" })}>{BILLS_INVALID_HINT}</p>
          ) : null}
        </>
      ) : result.bills.length === 0 ? (
        <p className="waiting" style={lineStyle({ color: colorForTone("grey") })}>
          no bills in file
        </p>
      ) : (
        <>
          {(selectBills(result.bills) as BillRow[]).map((b, i) => {
            const st = String(b.status || "");
            const verdict = typeof b.verdict === "string" ? b.verdict : null;
            const vTone = toneForVerdict(verdict);
            const vColor = colorForTone(vTone);
            const start = typeof b.start === "string" ? b.start : "?";
            const end = typeof b.end === "string" ? b.end : "?";
            const days = typeof b.days === "number" ? b.days : null;
            const lab = typeof b.label === "string" ? b.label : null;
            return (
              <div
                key={`${start}-${end}-${i}`}
                style={{
                  marginTop: i === 0 ? 0 : "0.85rem",
                  paddingTop: i === 0 ? 0 : "0.65rem",
                  borderTop: i === 0 ? undefined : "1px solid rgba(255,255,255,0.06)",
                }}
              >
                <p style={lineStyle({ opacity: 0.85 })}>
                  {start} → {end}
                  {lab ? ` · ${lab}` : ""}
                  {days != null ? ` · ${days} d` : ""}
                </p>
                <p style={lineStyle({ opacity: 0.75 })}>{statusCopy(b)}</p>
                {verdict ? (
                  <p style={lineStyle({ color: vColor, opacity: vColor ? 1 : 0.75 })}>
                    {verdictText(verdict)}
                  </p>
                ) : null}
                {typeof b.our_kwh === "number" && typeof b.billed_kwh === "number" ? (
                  <p style={lineStyle({ opacity: 0.75 })}>
                    ours {formatKwh(b.our_kwh)} kWh · billed {formatKwh(b.billed_kwh)} kWh
                  </p>
                ) : typeof b.billed_kwh === "number" ? (
                  <p style={lineStyle({ opacity: 0.75 })}>
                    billed {formatKwh(b.billed_kwh)} kWh
                  </p>
                ) : null}
                {typeof b.our_eur === "number" && typeof b.billed_eur === "number" ? (
                  <p style={lineStyle({ opacity: 0.75 })}>
                    {routeEurLine(b.our_eur, b.billed_eur)}
                  </p>
                ) : typeof b.billed_eur === "number" ? (
                  <p style={lineStyle({ opacity: 0.75 })}>
                    {routeEurLine(null, b.billed_eur)}
                  </p>
                ) : null}
                {typeof b.delta_kwh === "number" ? (
                  <p style={lineStyle({ opacity: 0.75 })}>
                    Δ {formatSignedKwh(b.delta_kwh)} kWh (ours − billed)
                  </p>
                ) : null}
                {typeof b.delta_eur === "number" ? (
                  <p style={lineStyle({ opacity: 0.75 })}>
                    {routeDeltaEurLine(b.delta_eur)}
                  </p>
                ) : null}
                {typeof b.amount_due_eur === "number" ? (
                  <p style={lineStyle({ opacity: 0.7 })}>
                    {dueLine(
                      b.amount_due_eur,
                      typeof b.other_charges_eur === "number" ? b.other_charges_eur : null,
                    )}
                  </p>
                ) : null}
                {typeof b.other_charges_label === "string" ? (
                  <p style={lineStyle({ opacity: 0.55, fontSize: "0.85rem" })}>
                    {b.other_charges_label}
                  </p>
                ) : null}
              </div>
            );
          })}
          {countLine ? (
            <p style={lineStyle({ opacity: 0.5, fontSize: "0.8rem", marginTop: "0.65rem" })}>
              {countLine}
            </p>
          ) : null}
          <p style={lineStyle({ opacity: 0.5, fontSize: "0.8rem", marginTop: "0.65rem" })}>
            {routeFooter(result.prices)}
          </p>
        </>
      )}
    </section>
  );
}
