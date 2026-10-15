"use client";

import { Fragment, useEffect, useState, type CSSProperties } from "react";
import {
  bannerHostProps,
  C_AMBER,
  C_MUTED,
  createOfflineController,
  type OfflineLine,
} from "@/lib/offline.mjs";

/**
 * v0.88: one line above the device groups (outside #cockpit-cards). Always-mounted polite live
 * region; empty → zero space. Only "offline N min" and (v0.92) the near-limit number are amber.
 * Never red. Display only.
 */
const mutedTok: CSSProperties = { color: C_MUTED, opacity: 0.55 };
const amberTok: CSSProperties = { color: C_AMBER, opacity: 1 };

export default function OfflineBanner() {
  const [line, setLine] = useState<OfflineLine | null>(null);

  useEffect(() => {
    const ctrl = createOfflineController({
      fetchFn: async () => {
        const res = await fetch("/api/offline", { cache: "no-store" });
        return res.json();
      },
      onModel: setLine,
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  const props = bannerHostProps(line);
  return (
    <p {...props}>
      {line && line.visible
        ? line.tokens.map((t, i) => (
            <Fragment key={t.text + i}>
              <span style={t.amber ? amberTok : mutedTok}>{t.text}</span>
            </Fragment>
          ))
        : null}
    </p>
  );
}
