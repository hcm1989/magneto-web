"use client";

import { useSyncExternalStore, type CSSProperties } from "react";
import { buildNearTokens } from "@/lib/nearlimit.mjs";
import { C_AMBER, C_MUTED } from "@/lib/offline.mjs";
import { getNear, subscribeNear } from "@/lib/near-bus.mjs";

/**
 * v1.25: near-limit line on the Mystique power card. Same state and tokens as the "Device status"
 * banner (lib/near-bus.mjs; zero extra requests, no timer, no 12 s tick hook). Hidden when power is
 * stale (muted), Mystique is offline or nothing is raised. Not a live region (the banner announces);
 * the ▲ is aria-hidden. Only the number is amber; never red.
 */
const box: CSSProperties = {
  margin: "0.35rem 0 0",
  padding: "0.15rem 0 0.15rem 0.5rem",
  borderLeft: `2px solid ${C_AMBER}`,
  fontSize: "0.95rem",
  fontVariantNumeric: "tabular-nums",
};
const glyph: CSSProperties = { color: C_AMBER, marginRight: 6 };

export default function NearLimitCardLine({ muted }: { muted: boolean }) {
  const s = useSyncExternalStore(subscribeNear, getNear, getNear);
  const toks = muted || s.mystiqueOffline ? [] : buildNearTokens(s.near);
  if (!toks.length) return null;
  return (
    <p data-near-card="1" style={box}>
      <span aria-hidden="true" style={glyph}>▲</span>
      {toks.map((t, i) => (
        <span key={i} style={{ color: t.amber ? C_AMBER : C_MUTED }}>{t.text}</span>
      ))}
    </p>
  );
}
