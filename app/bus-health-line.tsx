"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createBusController, tokenColor, OPACITY_GREY, type BusLine } from "@/lib/bus.mjs";

/**
 * v0.94: read-only Mystique bus health verdict ("Bus ok · 0 rejects / 10 min") under the v0.83
 * ingest line. Reuses /api/ingest (no API change). Own 30 s chain — never the 12 s AutoRefresh
 * tick or magneto-refresh. Neutral colours only (never red/amber). No writes of any kind.
 */
const host: CSSProperties = {
  margin: "4px 0 0",
  fontSize: "0.8rem",
  fontVariantNumeric: "tabular-nums",
};

export default function BusHealthLine() {
  const [line, setLine] = useState<BusLine | null>(null);

  useEffect(() => {
    const ctrl = createBusController({
      fetchFn: async () => {
        const res = await fetch("/api/ingest", { cache: "no-store" });
        return res.json();
      },
      onLine: setLine,
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  return (
    <p
      id="bus-health"
      data-bus-health="1"
      aria-label="Mystique bus health"
      data-greyed={line && line.greyed ? "1" : undefined}
      title={line ? line.title : undefined}
      style={{ ...host, opacity: line && line.greyed ? OPACITY_GREY : 1 }}
    >
      {line
        ? line.tokens.map((t, i) => (
            <span key={i} style={{ color: tokenColor(t) }}>
              {t.text}
            </span>
          ))
        : "Bus …"}
    </p>
  );
}
