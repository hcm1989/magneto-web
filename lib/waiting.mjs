/**
 * v0.66 waiting colour, shared with the v1.59 continuity card.
 * Same regex and colours as the cockpit cards: a "no … yet (FastAPI 503)" string is grey,
 * stale is amber, every other error is red. Client cards cannot import app/page.tsx.
 */
export const C_RED = "#f0a8a8";
export const C_AMBER = "#f0d78c";
export const C_GREY = "#6b7280";

export const WAITING_RE = /^no .+ yet \(FastAPI 503\)$/;

export function isWaiting(error) {
  return typeof error === "string" && WAITING_RE.test(error);
}

export function cardErrColor(r) {
  if (r && r.stale) return C_AMBER;
  if (r && isWaiting(r.error)) return C_GREY;
  return C_RED;
}
