/**
 * v1.54 — friendly error text for every web card (desktop v1.48 parity, magneto-desktop cb9207c). Pure, no imports.
 * Mirrors desk:src-tauri/src/lib.rs friendly_net (:102-110) and http_text (:113-119), and the fixed texts of
 * desk:src/errtext.js (UNAUTH, TOKEN_UNSET). A thrown error's own message is never returned, except the one fixed
 * TOKEN_UNSET string (thrown only by lib/magneto.ts bearerFetch), matched by equality.
 */
export const UNAUTH = "unauthorized (check MAGNETO_API_TOKEN)";
export const TOKEN_UNSET = "MAGNETO_API_TOKEN is not set";

export const E_TIMEOUT = (label) => `${label} timeout`;
export const E_UNREACH = (label) => `${label} unreachable`;
export const E_BAD = (label) => `${label} unavailable (bad payload)`;

/** True for the errors AbortSignal.timeout / an aborted body read raise. */
export function isTimeout(e) {
  return e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
}

/** True only for the one fixed missing-token error. */
export function isTokenUnset(e) {
  return e instanceof Error && e.message === TOKEN_UNSET;
}

/**
 * friendly_net: timeout → "<label> timeout"; the missing-token error → TOKEN_UNSET; a SyntaxError (res.json()) or any
 * error after a response had arrived (responded) → "<label> unavailable (bad payload)"; anything else (network down,
 * non-Error) → "<label> unreachable".
 */
export function failText(label, e, responded = false) {
  if (isTimeout(e)) return E_TIMEOUT(label);
  if (isTokenUnset(e)) return TOKEN_UNSET;
  if (e instanceof SyntaxError) return E_BAD(label);
  if (responded === true) return E_BAD(label);
  return E_UNREACH(label);
}

/** http_text: 401 → UNAUTH; any other code → "<label> unavailable (HTTP n)". */
export function httpText(label, code) {
  if (code === 401) return UNAUTH;
  return `${label} unavailable (HTTP ${code})`;
}
