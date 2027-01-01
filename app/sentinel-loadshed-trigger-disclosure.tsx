"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  buildLoadshedDryrunTriggerView,
  createLoadshedDryrunTriggerController,
  createLoadshedDryrunTriggerState,
  CLIENT_TIMEOUT_MS,
  C_MUTED,
  C_PRIMARY,
  C_SUBTLE,
  OPACITY_KEPT,
  PREFIX,
  type LoadshedDryrunTriggerView,
} from "@/lib/loadshed-dryrun-trigger.mjs";

/**
 * v1.144: read-only load-shed DRY-RUN trigger progress disclosure under the v1.138 active disclosure.
 * Own 10 s chain (never the 12 s AutoRefresh tick, never the 5 s load-shed chain).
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
// Same padding as `.mg-group summary` in app/page.tsx: 0.65rem 0.9rem.
// Applied only to the open body so the collapsed summary keeps its own inset.
const bodyS: CSSProperties = {
  padding: "0 0.9rem 0.65rem",
  overflowWrap: "anywhere",
};

export function SentinelLoadshedTriggerDisclosureView({ view }: { view: LoadshedDryrunTriggerView }) {
  return (
    <details
      id="loadshed-dryrun-trigger"
      data-loadshed-dryrun-trigger="1"
      data-gate={view.gate ?? undefined}
      data-kept={view.kept ? "1" : undefined}
      style={{ ...host, opacity: view.kept ? OPACITY_KEPT : 1 }}
    >
      <summary style={summaryS}>{view.summary}</summary>
      <div data-loadshed-dryrun-trigger-body="1" style={bodyS}>
        {view.rows.length > 0 ? (
          <dl style={dlS}>
            {view.rows.map((row) => (
              <div key={row.label}>
                <dt style={dtS}>{row.label}</dt>
                <dd style={{ ...ddS, overflowWrap: "anywhere" }}>{row.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {view.notes.map((line) => (
          <p key={line} style={noteS}>{line}</p>
        ))}
        <p style={footS}>{view.footer}</p>
      </div>
    </details>
  );
}

export default function SentinelLoadshedTriggerDisclosure() {
  const [view, setView] = useState<LoadshedDryrunTriggerView>(() => buildLoadshedDryrunTriggerView(createLoadshedDryrunTriggerState()));

  useEffect(() => {
    const ctrl = createLoadshedDryrunTriggerController({
      fetchFn: async () => {
        const res = await fetch("/api/loadshed-dryrun-trigger", { cache: "no-store", signal: AbortSignal.timeout(CLIENT_TIMEOUT_MS) });
        return res.json();
      },
      onView: setView,
      doc: document,
    });
    void ctrl.start();
    return () => ctrl.stop();
  }, []);

  return <SentinelLoadshedTriggerDisclosureView view={view.summary ? view : { ...view, summary: PREFIX + " \u2026" }} />;
}
