/**
 * v1.59 — read-only Mystique power receive continuity (magneto-api 0.115.0
 * GET /telemetry/mystique/power/continuity). Schema 1 only. No MQTT. No writes.
 * Durations stay at the API's own precision. The sum check is a soft note.
 */
import { TOKEN_UNSET, httpText, isTimeout, isTokenUnset } from "./errtext.mjs";

/** Own setTimeout chain. Same period as link-health, not the 12 s page tick. */
export const CONTINUITY_POLL_MS = 30_000;
export const LABEL = "continuity";
export const E_SCHEMA = "continuity: unsupported schema";
export const E_BAD = "continuity unavailable (bad payload)";
export const E_TIMEOUT = "continuity timeout";
export const E_UNREACH = "continuity unreachable";
export const TITLE = "Mystique continuity \u00b7 read-only";
export const N1_NOTE = "A link blip under the 15 s grace can still count as a disconnect (API N1).";
export const CAPTION = "Receive continuity, not Mystique uptime. " + N1_NOTE;
export const API_SIDE_LABEL = "API-side \u2014 not Mystique\u2019s fault";
export const SUM_NOTE = "sum check: covered_s differs from online_s + gap_s + api_gap_s";
export const SUM_TOLERANCE_S = 0.1;
export const SUM_EPS = 1e-9;

const DOT = " \u00b7 ";

function fin(v) {
  return typeof v === "number" && Number.isFinite(v);
}

function obj(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

function count(v) {
  return typeof v === "number" && Number.isInteger(v) && v >= 0;
}

function dur(v) {
  return fin(v) && v >= 0;
}

/** API number at the precision JSON.parse already holds. */
export function apiNum(n) {
  return JSON.stringify(n);
}

/**
 * |covered_s - (online_s + gap_s + api_gap_s)| > 0.1 + 1e-9.
 * A published 0.1000000002 stays inside the tolerance.
 */
export function sumAbsDiff(covered, online, gap, apiGap) {
  return Math.abs(covered - (online + gap + apiGap));
}

export function sumExceeds(covered, online, gap, apiGap) {
  return sumAbsDiff(covered, online, gap, apiGap) > SUM_TOLERANCE_S + SUM_EPS;
}

/**
 * Server and client catch. Relays / energy-cost order: timeout, then bad payload when a
 * response had arrived, then the missing-token text, then unreachable. Never the thrown message.
 * (failText checks the missing token before `responded`; this card follows the relays order.)
 */
export function catchContinuity(e, responded) {
  if (isTimeout(e)) return E_TIMEOUT;
  if (responded === true) return E_BAD;
  if (isTokenUnset(e)) return TOKEN_UNSET;
  return E_UNREACH;
}

/**
 * Non-2xx map. 401 is UNAUTH via httpText. 504 is the same httpText and carries no stale flag.
 * The one empty-history 503 detail becomes the cockpit waiting string. Any other 503 is generic.
 */
export function mapContinuityHttp(status, detail) {
  if (status === 503 && detail === "no power_w history yet") {
    return { ok: false, error: "no power_w history yet (FastAPI 503)" };
  }
  return { ok: false, error: httpText(LABEL, status) };
}

/**
 * window_s query for the proxy. Missing means 3600. A repeated value, a non-integer,
 * or anything outside 60..3600 is null: the proxy answers 400 and does not call Magneto.
 */
export function parseWindowS(values) {
  if (!Array.isArray(values) || values.length > 1) return null;
  if (values.length === 0) return 3600;
  const raw = values[0];
  if (typeof raw !== "string" || !/^[0-9]+$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 60 || n > 3600) return null;
  return n;
}

/** API body → view, or a fixed error. schema_version other than 1 yields E_SCHEMA and no numbers. */
export function normalizeContinuity(body) {
  if (!obj(body)) return { ok: false, error: E_BAD };
  if (body.schema_version !== 1) return { ok: false, error: E_SCHEMA };
  const w = body.window;
  const ring = body.ring;
  if (!obj(w) || !obj(ring) || !obj(w.sessions)) return { ok: false, error: E_BAD };
  if (typeof body.source !== "string" || body.source.length === 0) return { ok: false, error: E_BAD };
  if (typeof body.as_of !== "string" || body.as_of.length === 0) return { ok: false, error: E_BAD };
  if (!dur(body.gap_threshold_s)) return { ok: false, error: E_BAD };
  if (!dur(w.window_s) || !dur(w.covered_s) || typeof w.complete !== "boolean") return { ok: false, error: E_BAD };
  if (!dur(w.online_s) || !dur(w.gap_s) || !dur(w.api_gap_s)) return { ok: false, error: E_BAD };
  if (!count(w.disconnects) || !count(w.api_gaps) || !count(w.sessions.open)) return { ok: false, error: E_BAD };
  if (typeof ring.truncated !== "boolean") return { ok: false, error: E_BAD };
  const coverageStart = w.coverage_start;
  if (!(typeof coverageStart === "string" || fin(coverageStart))) return { ok: false, error: E_BAD };
  const sumNote = sumExceeds(w.covered_s, w.online_s, w.gap_s, w.api_gap_s) ? SUM_NOTE : null;
  return {
    ok: true,
    source: body.source,
    asOf: body.as_of,
    gapThresholdS: body.gap_threshold_s,
    truncated: ring.truncated,
    sumNote,
    window: {
      window_s: w.window_s,
      coverage_start: coverageStart,
      covered_s: w.covered_s,
      complete: w.complete,
      online_s: w.online_s,
      gap_s: w.gap_s,
      api_gaps: w.api_gaps,
      api_gap_s: w.api_gap_s,
      disconnects: w.disconnects,
      open: w.sessions.open,
    },
  };
}

/** Lines for a successful card. Null when the view is not ok, so a schema error has no numbers. */
export function continuityDisplay(view) {
  if (!view || view.ok !== true) return null;
  const w = view.window;
  const complete = w.complete ? "yes" : "no";
  let coverage = `${apiNum(w.covered_s)} / ${apiNum(w.window_s)} s${DOT}complete ${complete}`;
  if (view.truncated) coverage += `${DOT}truncated`;
  if (view.truncated || w.complete === false) {
    coverage += `${DOT}coverage_start ${w.coverage_start}`;
  }
  return {
    coverage,
    disconnects: `${apiNum(w.disconnects)}${DOT}${apiNum(w.gap_s)} s${DOT}receive holes`,
    n1: N1_NOTE,
    apiSide: `${apiNum(w.api_gaps)}${DOT}${apiNum(w.api_gap_s)} s${DOT}${API_SIDE_LABEL}`,
    source: view.source,
    footer: `${view.asOf}${DOT}${apiNum(view.gapThresholdS)}${DOT}open ${apiNum(w.open)}`,
    sumNote: view.sumNote,
    truncated: view.truncated,
    complete: w.complete,
  };
}
