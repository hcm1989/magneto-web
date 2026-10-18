"use client";

import { Fragment, useEffect, useState, type CSSProperties } from "react";
import {
  bannerHostProps,
  C_AMBER,
  C_MUTED,
  createOfflineController,
  type OfflineLine,
} from "@/lib/offline.mjs";
import { createNearController, withNearLimit, type NearState } from "@/lib/nearlimit.mjs";
import { publishNear } from "@/lib/near-bus.mjs";

/**
 * v0.88: one line above the device groups (outside #cockpit-cards). Always-mounted polite live
 * region; empty → zero space. Only "offline N min" and (v0.92) the near-limit number are amber.
 * Never red. Display only.
 */
const mutedTok: CSSProperties = { color: C_MUTED, opacity: 0.55 };
const amberTok: CSSProperties = { color: C_AMBER, opacity: 1 };

export default function OfflineBanner() {
  const [offLine, setOffLine] = useState<OfflineLine | null>(null);
  const [mystiqueOffline, setMystiqueOffline] = useState(false);
  const [near, setNear] = useState<NearState | null>(null);

  useEffect(() => {
    // Offline data: its own 30 s chain (unchanged).
    const ctrl = createOfflineController({
      fetchFn: async () => {
        const res = await fetch("/api/offline", { cache: "no-store" });
        return res.json();
      },
      onModel: (l, st) => {
        setOffLine(l);
        setMystiqueOffline(!!st?.mystique?.offline);
      },
      doc: document,
    });
    // v0.92: near-limit: its own 10 s chain (never the 12 s tick, not the 30 s banner poll).
    const nearCtrl = createNearController({
      fetchFn: async () => {
        const res = await fetch("/api/near-limit", { cache: "no-store" });
        return res.json();
      },
      onState: setNear,
      doc: document,
    });
    void ctrl.start();
    void nearCtrl.start();
    return () => {
      ctrl.stop();
      nearCtrl.stop();
    };
  }, []);

  // v1.25: share the same state with the power card line (no extra fetch).
  useEffect(() => {
    publishNear(near, mystiqueOffline);
  }, [near, mystiqueOffline]);

  const line = withNearLimit(offLine, near, mystiqueOffline);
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
