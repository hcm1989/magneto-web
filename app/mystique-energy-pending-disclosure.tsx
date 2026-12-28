"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  buildMystiqueEnergyPendingView,
  createMystiqueEnergyPendingController,
  createMystiqueEnergyPendingState,
  C_MUTED,
  C_PRIMARY,
  C_SUBTLE,
  DASH,
  OPACITY_KEPT,
  PREFIX,
  type MystiqueEnergyPendingView,
} from "@/lib/mystique-energy-pending.mjs";

/**
 * v1.135: read-only Mystique energy pending candidate disclosure under the Mystique group header.
 * Own 60 s chain (never the 12 s AutoRefresh tick).
 * Collapsed by default. Greys only. Text nodes and inline styles. Nothing to press.
 */
const host: CSSProperties = {
  margin: "0 0 0.6rem",
  fontSize: "0.85rem",
  fontVariantNumeric: "tabular-nums",
  color: C_PRIMARY,
};
const summaryS: CSSProperties = {
  cursor: "pointer",
  color: C_MUTED,
  fontVariantNumeric: "tabular-nums",
};
const dlS: CSSProperties = {
  margin: "0.45rem 0 0.35rem",
  color: C_PRIMARY,
  fontSize: "0.8rem",
  fontVariantNumeric: "tabular-nums",
};
const dtS: CSSProperties = {
  color: C_SUBTLE,
  fontWeight: 500,
  margin: "0.2rem 0 0",
};
const ddS: CSSProperties = {
  margin: "0.05rem 0 0.15rem",
  color: C_PRIMARY,
};
const footS: CSSProperties = {
  margin: "0.45rem 0 0",
  color: C_SUBTLE,
  fontSize: "0.75rem",
};

export function MystiqueEnergyPendingDisclosureView({ view }: { view: MystiqueEnergyPendingView }) {
  return (
    <details
      id="mystique-energy-pending"
      data-mystique-energy-pending="1"
      data-pending={view.pending ? "1" : undefined}
      data-kept={view.kept ? "1" : undefined}
      style={{ ...host, opacity: view.kept ? OPACITY_KEPT : 1 }}
    >
      <summary style={summaryS}>{view.summary}</summary>
      {view.rows.length > 0 ? (
        <dl style={dlS}>
          {view.rows.map((row) => (
            <div key={row.label}>
              <dt style={dtS}>{row.label}</dt>
              <dd style={ddS}>{row.value == null || row.value === "" || row.value === DASH ? DASH : row.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
      <p style={footS}>{view.footer}</p>
    </details>
  );
}

export default function MystiqueEnergyPendingDisclosure() {
  const [view, setView] = useState<MystiqueEnergyPendingView>(() => buildMystiqueEnergyPendingView(createMystiqueEnergyPendingState()));

  useEffect(() => {
    const ctrl = createMystiqueEnergyPendingController({
      fetchFn: async () => {
        const res = await fetch("/api/mystique-energy-pending", { cache: "no-store" });
        return res.json();
      },
      onView: setView,
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  return <MystiqueEnergyPendingDisclosureView view={view.summary ? view : { ...view, summary: PREFIX + " \u2026" }} />;
}
