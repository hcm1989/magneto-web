"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  buildLoadshedTableView,
  createLoadshedTableController,
  createLoadshedTableState,
  C_MUTED,
  C_PRIMARY,
  C_SUBTLE,
  OPACITY_KEPT,
  PREFIX,
  type LoadshedDryrunTableView,
} from "@/lib/loadshed-dryrun-table.mjs";

/**
 * v1.132: read-only load-shed DRY-RUN priority table disclosure under the v1.01 summary line.
 * Own 60 s chain (never the 12 s AutoRefresh tick, never the 5 s load-shed chain).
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
const metaS: CSSProperties = {
  margin: "0.45rem 0 0.35rem",
  color: C_MUTED,
  fontSize: "0.8rem",
};
const tableS: CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
  fontSize: "0.8rem",
  color: C_PRIMARY,
  fontVariantNumeric: "tabular-nums",
};
const thS: CSSProperties = {
  textAlign: "left",
  color: C_SUBTLE,
  fontWeight: 500,
  padding: "0.15rem 0.55rem 0.15rem 0",
};
const tdS: CSSProperties = {
  padding: "0.12rem 0.55rem 0.12rem 0",
  color: C_PRIMARY,
};
const noteS: CSSProperties = {
  margin: "0.4rem 0 0",
  color: C_SUBTLE,
  fontSize: "0.8rem",
};
const footS: CSSProperties = {
  margin: "0.45rem 0 0",
  color: C_SUBTLE,
  fontSize: "0.75rem",
};

export function SentinelLoadshedTableDisclosureView({ view }: { view: LoadshedDryrunTableView }) {
  return (
    <details
      id="sentinel-loadshed-table"
      data-sentinel-loadshed-table="1"
      data-dryrun="1"
      data-kept={view.kept ? "1" : undefined}
      style={{ ...host, opacity: view.kept ? OPACITY_KEPT : 1 }}
    >
      <summary style={summaryS}>{view.summary}</summary>
      {view.detail ? <p style={metaS}>{view.detail}</p> : null}
      {view.rows.length > 0 ? (
        <table style={tableS}>
          <thead>
            <tr>
              <th style={thS}>#</th>
              <th style={thS}>Slot</th>
              <th style={thS}>Relay</th>
              <th style={thS}>Label</th>
              <th style={thS}>Min off</th>
              <th style={thS}>Min on</th>
            </tr>
          </thead>
          <tbody>
            {view.rows.map((row) => (
              <tr key={row.shed_order}>
                <td style={tdS}>{row.shed_order}</td>
                <td style={tdS}>{row.slot}</td>
                <td style={tdS}>{row.relay}</td>
                <td style={tdS}>{row.label}</td>
                <td style={tdS}>{row.min_off}</td>
                <td style={tdS}>{row.min_on}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : view.emptyNote ? (
        <p style={noteS}>{view.emptyNote}</p>
      ) : null}
      <p style={footS}>{view.footer}</p>
    </details>
  );
}

export default function SentinelLoadshedTableDisclosure() {
  const [view, setView] = useState<LoadshedDryrunTableView>(() => buildLoadshedTableView(createLoadshedTableState()));

  useEffect(() => {
    const ctrl = createLoadshedTableController({
      fetchFn: async () => {
        const res = await fetch("/api/loadshed-dryrun-table", { cache: "no-store" });
        return res.json();
      },
      onView: setView,
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  return <SentinelLoadshedTableDisclosureView view={view.summary ? view : { ...view, summary: PREFIX + " \u2026" }} />;
}
