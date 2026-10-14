"use client";

import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import {
  buildIngestLine,
  C_AMBER,
  C_MUTED,
  createApplyGate,
  createIngestPoller,
  INGEST_POLL_MS,
  UNAVAILABLE,
} from "@/lib/ingest.mjs";

type Result =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string };

/** No parent opacity — muted tokens dim themselves; amber stays vivid. */
const wrap: CSSProperties = {
  margin: "8px 0 0",
  fontSize: "0.8rem",
  fontVariantNumeric: "tabular-nums",
};

const mutedTok: CSSProperties = { color: C_MUTED, opacity: 0.55 };
const amberTok: CSSProperties = { color: C_AMBER, opacity: 1 };

export default function IngestHealthLine() {
  const [result, setResult] = useState<Result | null>(null);
  const gateRef = useRef(createApplyGate());

  useEffect(() => {
    const gate = gateRef.current;
    let active: ReturnType<typeof createIngestPoller> | null = null;

    const fetchOnce = async () => {
      const id = gate.start();
      try {
        const res = await fetch("/api/ingest", { cache: "no-store" });
        const data = (await res.json()) as Result;
        if (!gate.isCurrent(id)) return;
        setResult(data);
      } catch {
        if (!gate.isCurrent(id)) return;
        setResult({ ok: false, error: UNAVAILABLE });
      }
    };

    const begin = () => {
      active?.stop();
      active = createIngestPoller({
        fetchFn: fetchOnce,
        intervalMs: INGEST_POLL_MS,
        isHidden: () => document.hidden,
      });
      void active.start();
    };

    const onVis = () => {
      if (!document.hidden) begin();
      else active?.stop();
    };

    begin();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      active?.stop();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  const model =
    result == null
      ? null
      : result.ok
        ? buildIngestLine(result.data)
        : buildIngestLine(null, { unavailable: true });

  if (model == null) {
    return (
      <p data-ingest-health="1" style={{ ...wrap, ...mutedTok }} aria-label="Mystique ingest health">
        …
      </p>
    );
  }

  if (!model.ok) {
    return (
      <p data-ingest-health="1" style={{ ...wrap, ...mutedTok }} aria-label="Mystique ingest health">
        {model.plain}
      </p>
    );
  }

  return (
    <p data-ingest-health="1" style={wrap} aria-label="Mystique ingest health">
      {model.tokens.map((t, i) => (
        <Fragment key={t.text + i}>
          {i > 0 ? <span style={mutedTok}> · </span> : null}
          <span style={t.amber ? amberTok : mutedTok}>{t.text}</span>
        </Fragment>
      ))}
    </p>
  );
}
