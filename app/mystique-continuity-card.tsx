"use client";

import { useCallback, useEffect, useState, type CSSProperties } from "react";
import {
  CAPTION,
  CONTINUITY_POLL_MS,
  E_BAD,
  SES_LABEL,
  TITLE,
  catchContinuity,
  continuityDisplay,
  type ContinuityResult,
} from "@/lib/continuity.mjs";
import { C_GREY, cardErrColor, isWaiting } from "@/lib/waiting.mjs";

/**
 * v1.59: read-only Mystique power receive-continuity card.
 * Own 30 s chain on /api/continuity (never the 12 s page tick). Paused while the
 * tab is hidden. Text nodes only. Grey waiting comes from isWaiting / cardErrColor.
 */
const host: CSSProperties = {
  position: "relative",
  overflow: "hidden",
  border: "1px solid #2a3540",
  borderRadius: 12,
  padding: "1.25rem 1.35rem",
  marginBottom: "1rem",
  background: "#161d24",
  cursor: "default",
  minWidth: 0,
};

const accent: CSSProperties = {
  position: "absolute",
  top: 0,
  left: 0,
  right: 0,
  height: 2,
  background: "linear-gradient(90deg, rgba(125,211,252,0.85), rgba(125,211,252,0.15) 55%, rgba(125,211,252,0) 100%)",
};

const head: CSSProperties = {
  display: "flex",
  alignItems: "baseline",
  gap: "0.75rem",
  flexWrap: "wrap",
  margin: "0 0 0.35rem",
};

const titleS: CSSProperties = {
  fontSize: "0.75rem",
  fontWeight: 600,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  opacity: 0.65,
  margin: 0,
};

const captionS: CSSProperties = {
  margin: "0 0 0.65rem",
  fontSize: "0.75rem",
  lineHeight: 1.45,
  color: "#9ca3af",
};

const rowS: CSSProperties = {
  display: "grid",
  gridTemplateColumns: "6.4rem minmax(0, 1fr)",
  columnGap: "0.75rem",
  alignItems: "baseline",
  padding: "0.18rem 0",
  borderTop: "1px solid #1f2a33",
};

const keyS: CSSProperties = {
  fontSize: "0.66rem",
  lineHeight: 1.35,
  letterSpacing: "0.1em",
  textTransform: "uppercase",
  color: C_GREY,
};

const valS: CSSProperties = {
  fontSize: "0.85rem",
  color: "#e5e7eb",
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
};

const noteS: CSSProperties = {
  margin: "0.35rem 0 0",
  fontSize: "0.78rem",
  color: "#9ca3af",
};

const footS: CSSProperties = {
  margin: "0.55rem 0 0",
  fontSize: "0.72rem",
  color: C_GREY,
  letterSpacing: "0.04em",
  fontVariantNumeric: "tabular-nums",
  overflowWrap: "anywhere",
};

function asResult(data: unknown): ContinuityResult {
  if (!data || typeof data !== "object") return { ok: false, error: E_BAD };
  const rec = data as { ok?: unknown; error?: unknown };
  if (rec.ok === true) return data as ContinuityResult;
  if (typeof rec.error === "string") return { ok: false, error: rec.error };
  return { ok: false, error: E_BAD };
}

export default function MystiqueContinuityCard({
  initialResult = null,
}: {
  initialResult?: ContinuityResult | null;
}) {
  const [result, setResult] = useState<ContinuityResult | null>(initialResult);

  const load = useCallback(async () => {
    let res: Response | undefined;
    try {
      res = await fetch("/api/continuity", { cache: "no-store" });
      const data: unknown = await res.json();
      setResult(asResult(data));
    } catch (e) {
      setResult({ ok: false, error: catchContinuity(e, res !== undefined) });
    }
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let cancelled = false;

    const schedule = () => {
      clearTimeout(timer);
      if (cancelled || document.hidden) return;
      timer = setTimeout(async () => {
        if (cancelled || document.hidden) return;
        await load();
        schedule();
      }, CONTINUITY_POLL_MS);
    };

    const onVis = () => {
      if (cancelled) return;
      if (!document.hidden) {
        void load().then(schedule);
      } else {
        clearTimeout(timer);
      }
    };

    void load().then(schedule);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      cancelled = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  const shown = result && result.ok ? continuityDisplay(result) : null;
  const errorText = result && !result.ok ? result.error : result && result.ok && !shown ? E_BAD : null;
  const errColor = errorText ? cardErrColor({ error: errorText }) : undefined;

  return (
    <section style={host} aria-label="Mystique continuity" data-continuity="1">
      <div style={accent} aria-hidden="true" />
      <div style={head}>
        <h2 style={titleS}>{TITLE}</h2>
      </div>
      <p style={captionS} data-continuity-caption="1">{CAPTION}</p>
      {errorText ? (
        <p
          className={isWaiting(errorText) ? "waiting" : undefined}
          style={{ margin: "0.5rem 0 0", fontSize: "0.85rem", color: errColor }}
          data-continuity-error="1"
        >
          {errorText}
        </p>
      ) : !shown ? (
        <p style={{ margin: "0.5rem 0 0", fontSize: "0.85rem", color: C_GREY }} data-continuity-loading="1">loading…</p>
      ) : (
        <>
          <div style={rowS}>
            <span style={keyS}>Coverage</span>
            <span style={valS} data-continuity-coverage="1" data-continuity-truncated={shown.truncated ? "1" : "0"}>{shown.coverage}</span>
          </div>
          <div style={rowS}>
            <span style={keyS}>Disconnects</span>
            <span style={valS} data-continuity-disconnects="1">{shown.disconnects}</span>
          </div>
          <p style={noteS} data-continuity-n1="1">{shown.n1}</p>
          <div style={rowS}>
            <span style={keyS}>API-side</span>
            <span style={valS} data-continuity-api-side="1">{shown.apiSide}</span>
          </div>
          <div style={rowS}>
            <span style={keyS}>{SES_LABEL}</span>
            <span style={valS} data-continuity-sessions="1" data-continuity-sessions-state={shown.sessionsState}>{shown.sessions}</span>
          </div>
          {shown.sessionsNote ? <p style={noteS} data-continuity-sessions-note="1">{shown.sessionsNote}</p> : null}
          <div style={rowS}>
            <span style={keyS}>Source</span>
            <span style={valS} data-continuity-source="1">{shown.source}</span>
          </div>
          {shown.sumNote ? <p style={noteS} data-continuity-sum="1">{shown.sumNote}</p> : null}
          <p style={footS} data-continuity-footer="1">{shown.footer}</p>
        </>
      )}
    </section>
  );
}
