"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  buildLinkHealthSessionsView,
  createLinkHealthSessionsController,
  createLinkHealthSessionsState,
  C_MUTED,
  C_PRIMARY,
  C_SUBTLE,
  DASH,
  OPACITY_KEPT,
  PREFIX,
  type LinkHealthSessionsView,
} from "@/lib/link-health-sessions.mjs";

/**
 * v1.141: read-only Sabretooth link-health sessions disclosure in the Sabretooth grid,
 * after the transitions card and before Sabretooth DHT.
 * Own 30 s chain (never the 12 s AutoRefresh tick). Collapsed by default. Greys only.
 * Text nodes and inline styles. Nothing to press.
 */
const host: CSSProperties = {
  border: "1px solid #2a3540",
  borderRadius: 12,
  padding: "0.85rem 1.05rem",
  marginBottom: "1rem",
  background: "#161d24",
  minWidth: 0,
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
const errS: CSSProperties = {
  margin: "0.35rem 0 0",
  color: C_SUBTLE,
  fontSize: "0.8rem",
};
const footS: CSSProperties = {
  margin: "0.45rem 0 0",
  color: C_SUBTLE,
  fontSize: "0.75rem",
};

export function SabretoothLinkSessionsDisclosureView({ view }: { view: LinkHealthSessionsView }) {
  return (
    <details
      id="sabretooth-link-sessions"
      data-link-health-sessions="1"
      data-kept={view.kept ? "1" : undefined}
      style={{ ...host, opacity: view.kept ? OPACITY_KEPT : 1 }}
    >
      <summary style={summaryS}>{view.summary}</summary>
      {view.error && view.kept ? <p style={errS}>{view.error}</p> : null}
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
              <th style={thS}>Started (Lisbon)</th>
              <th style={thS}>Ended (Lisbon)</th>
              <th style={thS}>Duration</th>
              <th style={thS}>Age</th>
            </tr>
          </thead>
          <tbody>
            {view.table.map((row) => (
              <tr key={row.seq}>
                <td style={tdS}>{row.seq}</td>
                <td style={tdS}>{row.started}</td>
                <td style={tdS}>{row.ended}</td>
                <td style={tdS}>{row.duration}</td>
                <td style={tdS}>{row.age}</td>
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

export default function SabretoothLinkSessionsDisclosure() {
  const [view, setView] = useState<LinkHealthSessionsView>(() => buildLinkHealthSessionsView(createLinkHealthSessionsState()));

  useEffect(() => {
    const ctrl = createLinkHealthSessionsController({
      fetchFn: async (signal) => {
        const res = await fetch("/api/link-health-sessions", { cache: "no-store", signal });
        return res.json();
      },
      onView: setView,
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  return <SabretoothLinkSessionsDisclosureView view={view.summary ? view : { ...view, summary: PREFIX + " \u2026" }} />;
}
