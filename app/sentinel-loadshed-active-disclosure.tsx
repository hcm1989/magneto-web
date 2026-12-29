"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  buildLoadshedDryrunActiveView,
  createLoadshedDryrunActiveController,
  createLoadshedDryrunActiveState,
  C_MUTED,
  C_PRIMARY,
  C_SUBTLE,
  DASH,
  OPACITY_KEPT,
  PREFIX,
  type LoadshedDryrunActiveView,
} from "@/lib/loadshed-dryrun-active.mjs";

/**
 * v1.138: read-only load-shed DRY-RUN active would-shed disclosure under the v1.132 table disclosure.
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
const listS: CSSProperties = {
  margin: "0.4rem 0 0",
  padding: 0,
  listStyle: "none",
  color: C_PRIMARY,
  fontSize: "0.8rem",
};
const footS: CSSProperties = {
  margin: "0.45rem 0 0",
  color: C_SUBTLE,
  fontSize: "0.75rem",
};

export function SentinelLoadshedActiveDisclosureView({ view }: { view: LoadshedDryrunActiveView }) {
  return (
    <details
      id="loadshed-dryrun-active"
      data-loadshed-dryrun-active="1"
      data-active-n={view.activeN}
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
      {view.table.length > 0 ? (
        <table style={tableS}>
          <thead>
            <tr>
              <th style={thS}>#</th>
              <th style={thS}>Order</th>
              <th style={thS}>Slot</th>
              <th style={thS}>K</th>
              <th style={thS}>Label</th>
              <th style={thS}>Dwell</th>
              <th style={thS}>Min off</th>
              <th style={thS}>Min off remaining</th>
              <th style={thS}>Min off met</th>
              <th style={thS}>Next restore</th>
            </tr>
          </thead>
          <tbody>
            {view.table.map((row) => (
              <tr key={row.shed_seq}>
                <td style={tdS}>{row.shed_seq}</td>
                <td style={tdS}>{row.shed_order}</td>
                <td style={tdS}>{row.slot}</td>
                <td style={tdS}>{row.k}</td>
                <td style={tdS}>{row.label}</td>
                <td style={tdS}>{row.dwell}</td>
                <td style={tdS}>{row.min_off}</td>
                <td style={tdS}>{row.min_off_remaining}</td>
                <td style={tdS}>{row.min_off_met}</td>
                <td style={tdS}>{row.next_restore}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : view.emptyNote ? (
        <p style={noteS}>{view.emptyNote}</p>
      ) : null}
      {view.minOn.length > 0 ? (
        <ul style={listS}>
          {view.minOn.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      ) : null}
      <p style={footS}>{view.footer}</p>
    </details>
  );
}

export default function SentinelLoadshedActiveDisclosure() {
  const [view, setView] = useState<LoadshedDryrunActiveView>(() => buildLoadshedDryrunActiveView(createLoadshedDryrunActiveState()));

  useEffect(() => {
    const ctrl = createLoadshedDryrunActiveController({
      fetchFn: async () => {
        const res = await fetch("/api/loadshed-dryrun-active", { cache: "no-store" });
        return res.json();
      },
      onView: setView,
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  return <SentinelLoadshedActiveDisclosureView view={view.summary ? view : { ...view, summary: PREFIX + " \u2026" }} />;
}
