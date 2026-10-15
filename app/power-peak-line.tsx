"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { buildPeakLine, C_MUTED, PEAK_POLL_MS } from "@/lib/peak.mjs";
import { createApplyGate, createIngestPoller } from "@/lib/ingest.mjs";

type Result =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string };

const base: CSSProperties = {
  margin: "0.2rem 0 0",
  fontSize: "0.95rem",
  fontVariantNumeric: "tabular-nums",
};

/**
 * v0.91: "Peak today 3.2 kW at 19:41" under the €/h line. Own 60 s chain (never the 12 s
 * AutoRefresh tick); `muted` comes from the server-rendered power card (stale/err/waiting).
 */
export default function PowerPeakLine({ muted }: { muted: boolean }) {
  const [result, setResult] = useState<Result | null>(null);
  const gateRef = useRef(createApplyGate());

  useEffect(() => {
    const gate = gateRef.current;
    let active: ReturnType<typeof createIngestPoller> | null = null;

    const fetchOnce = async () => {
      const id = gate.start();
      try {
        const res = await fetch("/api/peak", { cache: "no-store" });
        const data = (await res.json()) as Result;
        if (!gate.isCurrent(id)) return;
        setResult(data);
      } catch {
        if (!gate.isCurrent(id)) return;
        setResult({ ok: false, error: "peak unavailable" });
      }
    };

    const begin = () => {
      active?.stop();
      active = createIngestPoller({
        fetchFn: fetchOnce,
        intervalMs: PEAK_POLL_MS,
        isHidden: () => document.hidden,
      });
      void active.start();
    };

    const onVis = () => {
      if (!document.hidden) begin();
      else active?.stop();
    };

    begin();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      active?.stop();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const line = buildPeakLine(result, { muted });
  return (
    <p
      data-power-peak="1"
      title={line.title || undefined}
      style={{ ...base, opacity: line.opacity, color: line.dash ? C_MUTED : undefined }}
    >
      {line.text}
    </p>
  );
}
