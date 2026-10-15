"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createSummaryController, tokenColor, OPACITY_GREY, type SummaryLine } from "@/lib/loadshed-summary.mjs";

/**
 * v1.01: read-only "Load-shed summary (dry run) · Today: …" line directly under the v0.99 dry-run
 * line. Own 60 s chain (never the 12 s AutoRefresh tick). Plain text in greys; nothing to press.
 */
const host: CSSProperties = {
  margin: "0 0 0.6rem",
  fontSize: "0.85rem",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "pre-wrap",
};

export default function SentinelLoadshedSummaryLine() {
  const [line, setLine] = useState<SummaryLine | null>(null);

  useEffect(() => {
    const ctrl = createSummaryController({
      fetchFn: async () => {
        const res = await fetch("/api/loadshed-summary", { cache: "no-store" });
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
      id="sentinel-loadshed-summary"
      data-sentinel-loadshed-summary="1"
      data-dryrun="1"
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
        : "Load-shed summary (dry run) …"}
    </p>
  );
}
