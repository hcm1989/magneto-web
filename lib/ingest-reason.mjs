/**
 * v1.72 — closed reason set for fetchMystiqueIngest failures (Q-2 B).
 * Pure. The only import is lib/errtext.mjs. `reason` is one of 8 fixed words
 * and is added only on ok:false. ok, error and status stay as they are at 3f29d240.
 */
import { isTimeout, isTokenUnset } from "./errtext.mjs";

/** Closed set. Order is the paper's list. */
export const INGEST_REASONS = Object.freeze([
  "token_unset",
  "timeout",
  "unreachable",
  "unauthorized",
  "not_found",
  "http_error",
  "bad_json",
  "bad_payload",
]);

/**
 * Same predicates as failText (lib/errtext.mjs), in the paper's order:
 * isTokenUnset, then isTimeout, then "a Response had arrived" → bad_json, else unreachable.
 * A body-read abort is a timeout even when a response had arrived.
 * @param {unknown} e
 * @param {boolean} [responded]
 * @returns {typeof INGEST_REASONS[number]}
 */
export function ingestFailReason(e, responded) {
  if (isTokenUnset(e)) return "token_unset";
  if (isTimeout(e)) return "timeout";
  if (responded === true) return "bad_json";
  return "unreachable";
}

/**
 * The ok:false object fetchMystiqueIngest returns. `status` is omitted when
 * the caller does not pass it (bad_payload: no status key, as at 3f29d240).
 * @param {typeof INGEST_REASONS[number]} reason
 * @param {number} [status]
 */
export function ingestFailure(reason, status) {
  const out = { ok: false, error: "health unavailable", reason };
  if (status !== undefined) out.status = status;
  return out;
}
