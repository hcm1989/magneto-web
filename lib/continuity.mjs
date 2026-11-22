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
export const SES_LABEL = "Sessions";
export const SES_NONE = "none ended in this window";
export const SES_BAD = "session stats unavailable (bad payload)";
export const SES_NOTE = "Ended = closed by a receive disconnect inside this window; the open session (footer) and a run cut by an API-side gap or a stale tail are not counted.";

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
 * A session length that has already passed the 1-decimal rule.
 * Under 60 s: the API number plus " s". At 60 s and over: whole seconds, floored, as minutes and two-digit seconds.
 */
export function fmtSessionS(s) {
  if (s < 60) return apiNum(s) + " s";
  const whole = Math.floor(s);
  const m = Math.floor(whole / 60);
  const ss = whole % 60;
  return m + "m " + String(ss).padStart(2, "0") + "s";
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

const SESSION_LEN_KEYS = ["last_s", "min_s", "median_s", "max_s"];

/**
 * Sessions row only. A bad shape does not fail the card (the sum-check soft note).
 * ok keys, in order: state, complete, min_s, median_s, max_s, last_s.
 * none keys: state, complete. bad keys: state.
 */
export function normalizeSessions(s, coveredS) {
  if (!obj(s) || !count(s.complete)) return { state: "bad" };
  for (const k of SESSION_LEN_KEYS) {
    if (!(k in s)) return { state: "bad" };
  }
  if (s.complete === 0) {
    for (const k of SESSION_LEN_KEYS) {
      if (s[k] !== null) return { state: "bad" };
    }
    return { state: "none", complete: 0 };
  }
  const lim = coveredS + SUM_TOLERANCE_S + SUM_EPS;
  const lens = {};
  for (const k of SESSION_LEN_KEYS) {
    const x = s[k];
    if (typeof x !== "number" || !Number.isFinite(x) || x < 0) return { state: "bad" };
    if (Math.round(x * 10) / 10 !== x) return { state: "bad" };
    if (x > lim) return { state: "bad" };
    lens[k] = x;
  }
  if (!(lens.min_s <= lens.median_s && lens.median_s <= lens.max_s)) return { state: "bad" };
  if (!(lens.min_s <= lens.last_s && lens.last_s <= lens.max_s)) return { state: "bad" };
  return {
    state: "ok",
    complete: s.complete,
    min_s: lens.min_s,
    median_s: lens.median_s,
    max_s: lens.max_s,
    last_s: lens.last_s,
  };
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
    sessions: normalizeSessions(w.sessions, w.covered_s),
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
  const ses = view.sessions;
  let sessions;
  let sessionsState;
  let sessionsNote;
  if (ses && ses.state === "ok") {
    sessionsState = "ok";
    sessions = `${apiNum(ses.complete)} ended${DOT}min ${fmtSessionS(ses.min_s)}${DOT}median ${fmtSessionS(ses.median_s)}${DOT}max ${fmtSessionS(ses.max_s)}${DOT}last ${fmtSessionS(ses.last_s)}`;
    sessionsNote = SES_NOTE;
  } else if (ses && ses.state === "none") {
    sessionsState = "none";
    sessions = SES_NONE;
    sessionsNote = SES_NOTE;
  } else {
    sessionsState = "bad";
    sessions = SES_BAD;
    sessionsNote = null;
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
    sessions,
    sessionsState,
    sessionsNote,
  };
}
