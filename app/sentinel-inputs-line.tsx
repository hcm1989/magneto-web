"use client";

import { useEffect, useState, type CSSProperties } from "react";
import { createInputsController, tokenColor, OPACITY_GREY, type InputsLine } from "@/lib/inputs.mjs";

/**
 * v0.93: read-only "Inputs K1 on · … · manual on · auto off → manual" line at the top of the
 * Sentinel group. Own 5 s chain (never the 12 s AutoRefresh tick). Input state, never "closed";
 * not relay coils. Greyed only when Sabretooth is offline or the API link is down (last known).
 */
const host: CSSProperties = {
  margin: "0 0 0.6rem",
  fontSize: "0.85rem",
  fontVariantNumeric: "tabular-nums",
  whiteSpace: "pre-wrap",
};

export default function SentinelInputsLine() {
  const [line, setLine] = useState<InputsLine | null>(null);

  useEffect(() => {
    const ctrl = createInputsController({
      fetchFn: async () => {
        const res = await fetch("/api/inputs", { cache: "no-store" });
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
      id="sentinel-inputs"
      data-sentinel-inputs="1"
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
        : "Inputs …"}
    </p>
  );
}
