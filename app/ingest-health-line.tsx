"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import {
  buildIngestLine,
  C_AMBER,
  C_MUTED,
  INGEST_POLL_MS,
  UNAVAILABLE,
} from "@/lib/ingest.mjs";

type Result =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; error: string };

const wrap: CSSProperties = {
  margin: "8px 0 0",
  fontSize: "0.8rem",
  opacity: 0.55,
  fontVariantNumeric: "tabular-nums",
  color: C_MUTED,
};

export default function IngestHealthLine() {
  const [result, setResult] = useState<Result | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/ingest", { cache: "no-store" });
      const data = (await res.json()) as Result;
      setResult(data);
    } catch {
      setResult({ ok: false, error: UNAVAILABLE });
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const schedule = () => {
      clearTimeout(timer);
      if (cancelled || document.hidden) return;
      timer = setTimeout(async () => {
        if (document.hidden) return;
        await load();
        schedule();
      }, INGEST_POLL_MS);
    };

    const onVis = () => {
      if (!document.hidden) {
        void load().then(schedule);
      } else {
        clearTimeout(timer);
      }
    };

    // Benje: Refresh (auto-refresh tick) also fetches ingest
    const onRefresh = () => {
      void load().then(schedule);
    };

    void load().then(schedule);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("magneto-refresh", onRefresh);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
      window.removeEventListener("magneto-refresh", onRefresh);
    };
  }, [load]);

  const model =
    result == null
      ? null
      : result.ok
        ? buildIngestLine(result.data)
        : buildIngestLine(null, { unavailable: true });

  if (model == null) {
    return (
      <p data-ingest-health="1" style={wrap} aria-label="Mystique ingest health">
        …
      </p>
    );
  }

  if (!model.ok) {
    return (
      <p data-ingest-health="1" style={wrap} aria-label="Mystique ingest health">
        {model.plain}
      </p>
    );
  }

  return (
    <p data-ingest-health="1" style={wrap} aria-label="Mystique ingest health">
      {model.tokens.map((t, i) => (
        <span key={t.text + i}>
          {i > 0 ? <span style={{ color: C_MUTED }}> · </span> : null}
          <span style={t.amber ? { color: C_AMBER, opacity: 1 } : { color: C_MUTED }}>
            {t.text}
          </span>
        </span>
      ))}
    </p>
  );
}
