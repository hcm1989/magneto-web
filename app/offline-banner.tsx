"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { pinGroupOpen } from "./strip-nav";
import {
  C_AMBER,
  C_MUTED,
  createOfflineController,
  type OfflineLine,
} from "@/lib/offline.mjs";

/** v0.87: one muted line above the ingest line; only "offline N min" is amber. Never red. */
const wrap: CSSProperties = {
  margin: "8px 0 0",
  fontSize: "0.8rem",
  fontVariantNumeric: "tabular-nums",
};
const mutedTok: CSSProperties = { color: C_MUTED, opacity: 0.55 };
const amberTok: CSSProperties = { color: C_AMBER, opacity: 1 };

export default function OfflineBanner() {
  const [line, setLine] = useState<OfflineLine | null>(null);
  const shown = useRef(false);

  useEffect(() => {
    const ctrl = createOfflineController({
      fetchFn: async () => {
        const res = await fetch("/api/offline", { cache: "no-store" });
        return res.json();
      },
      onModel: (l) => {
        // Rising edge: open the Mystique group (no scroll) so silent/collapse never hides it.
        if (l.visible && !shown.current) pinGroupOpen("Mystique");
        shown.current = l.visible;
        setLine(l);
      },
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  if (!line || !line.visible) return null;
  return (
    <p data-offline-banner="1" style={wrap} aria-label="Device offline status">
      {line.tokens.map((t, i) => (
        <Fragment key={t.text + i}>
          <span style={t.amber ? amberTok : mutedTok}>{t.text}</span>
        </Fragment>
      ))}
    </p>
  );
}
