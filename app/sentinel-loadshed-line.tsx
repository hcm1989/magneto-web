"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createLoadshedController, tokenColor, OPACITY_GREY, type LoadshedLine } from "@/lib/loadshed.mjs";

/**
 * v0.99: read-only "Load-shed (dry run) · …" line under the v0.93 Inputs line in the Sentinel group.
 * Own 5 s chain (never the 12 s AutoRefresh tick). Plain text in greys; nothing to press.
 */
const host: CSSProperties = {
  margin: "0 0 0.6rem",
  fontSize: "0.85rem",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "pre-wrap",
};

export default function SentinelLoadshedLine() {
  const [line, setLine] = useState<LoadshedLine | null>(null);

  useEffect(() => {
    const ctrl = createLoadshedController({
      fetchFn: async () => {
        const res = await fetch("/api/loadshed", { cache: "no-store" });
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
      id="sentinel-loadshed"
      data-sentinel-loadshed="1"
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
        : "Load-shed (dry run) …"}
    </p>
  );
}
