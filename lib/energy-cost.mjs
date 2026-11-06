/**
 * v1.55 — read-only Mystique energy-cost card (magneto-api 0.113.0 GET /telemetry/mystique/energy/cost).
 * Consumes schema_version 1 only. Prices and kWh are printed at the API's own precision.
 * Euro totals may use formatEur. This module does not recompute a tariff.
 */
import { formatEur } from "./billcard.mjs";
import { TOKEN_UNSET, httpText, isTimeout, isTokenUnset } from "./errtext.mjs";

export const ENERGY_COST_POLL_MS = 300_000;
/** Per-browser pick. Only "31" is stored; 7 removes the key (same rule as the days strip). */
export const ENERGY_COST_DAYS_KEY = "magneto.web.energyCostDays";
export const LABEL = "energy cost";
export const E_SCHEMA = "energy cost: unsupported schema";
export const E_BAD = "energy cost unavailable (bad payload)";
export const E_TIMEOUT = "energy cost timeout";
export const E_UNREACH = "energy cost unreachable";
export const CAPTION_7 = "7 days, incl. today so far";
export const CAPTION_31 = "30 days + today, incl. today so far";
export const VAT_NOTE = "ex-VAT, before taxes/fees";
export const C_RED = "#f0a8a8";
export const C_MUTED = "#9ca3af";
export const C_GREY = "#6b7280";

const DOT = " \u00b7 ";
const WAITING_RE = /^no .+ yet \(FastAPI 503\)$/;

function fin(v) {
  return typeof v === "number" && Number.isFinite(v);
}

function obj(v) {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

/** Finite JSON number, at the precision the parser already holds. */
export function apiNum(n) {
  return JSON.stringify(n);
}

/**
 * Server catch, relays order (lib/relays.mjs catchRelays): timeout, then bad payload when a response
 * had arrived, then the missing-token text, then unreachable. Never the thrown message.
 */
export function catchEnergyCost(e, responded) {
  if (isTimeout(e)) return E_TIMEOUT;
  if (responded === true) return E_BAD;
  if (isTokenUnset(e)) return TOKEN_UNSET;
  return E_UNREACH;
}

/**
 * Non-2xx map. 401 is UNAUTH via httpText. 504 is the same httpText and carries no stale flag.
 * 503 keeps a FastAPI "no … yet" detail only for the two fixed strings; any other detail is generic.
 */
export function mapEnergyCostHttp(status, detail) {
  if (status === 503) {
    if (detail === "no energy_wh yet" || detail === "no energy days yet") {
      return { ok: false, error: `${detail} (FastAPI 503)` };
    }
    return { ok: false, error: httpText(LABEL, 503) };
  }
  return { ok: false, error: httpText(LABEL, status) };
}

/** 504 and every other failure are red. The two "no … yet" 503 strings stay the cockpit waiting grey. */
export function errorColor(error) {
  if (typeof error === "string" && WAITING_RE.test(error)) return C_GREY;
  return C_RED;
}

/** @param {{ getItem(k: string): string|null }|null|undefined} storage */
export function readStoredEnergyCostDays(storage) {
  try {
    return storage && storage.getItem(ENERGY_COST_DAYS_KEY) === "31" ? 31 : 7;
  } catch {
    return 7;
  }
}

/** @param {{ setItem(k: string, v: string): void, removeItem(k: string): void }|null|undefined} storage */
export function writeStoredEnergyCostDays(storage, range) {
  try {
    if (!storage) return;
    if (range === 31) storage.setItem(ENERGY_COST_DAYS_KEY, "31");
    else storage.removeItem(ENERGY_COST_DAYS_KEY);
  } catch {
    /* private mode / quota: the pick just is not remembered */
  }
}

/**
 * M = days with wh == null. P = days with partial && wh != null (priced-partial only).
 * totals.days_partial counts missing as well, so it is not P. A zero side is omitted.
 */
export function lowerBoundNote(days) {
  const list = Array.isArray(days) ? days : [];
  let missing = 0;
  let partial = 0;
  for (const row of list) {
    if (!row || typeof row !== "object") continue;
    if (row.wh == null) missing += 1;
    else if (row.partial === true) partial += 1;
  }
  if (missing === 0 && partial === 0) return null;
  const parts = ["lower bound"];
  if (missing > 0) parts.push(`${missing} missing`);
  if (partial > 0) parts.push(`${partial} partial`);
  return parts.join(DOT);
}

/** API body → view, or a fixed error. schema_version other than 1 yields E_SCHEMA and no numbers. */
export function normalizeEnergyCost(body) {
  if (!obj(body)) return { ok: false, error: E_BAD };
  if (body.schema_version !== 1) return { ok: false, error: E_SCHEMA };
  const totals = body.totals;
  if (!obj(totals) || !Array.isArray(body.days)) return { ok: false, error: E_BAD };
  if (!fin(totals.kwh) || !fin(totals.energy_eur) || !fin(totals.power_eur) || !fin(totals.total_eur)) {
    return { ok: false, error: E_BAD };
  }
  if (typeof body.days_requested !== "number" || !Number.isInteger(body.days_requested)) {
    return { ok: false, error: E_BAD };
  }
  for (const row of body.days) {
    if (!obj(row) || !(row.wh == null || fin(row.wh))) return { ok: false, error: E_BAD };
  }
  let vatIncluded = null;
  if (obj(body.prices)) {
    if (body.prices.vat_included === false) vatIncluded = false;
    else if (body.prices.vat_included === true) vatIncluded = true;
  }
  let prices = null;
  if (obj(body.prices) && fin(body.prices.energy_eur_per_kwh) && fin(body.prices.power_eur_per_day)) {
    prices = { energy: body.prices.energy_eur_per_kwh, power: body.prices.power_eur_per_day };
  }
  return {
    ok: true,
    daysRequested: body.days_requested,
    prices,
    totals: {
      kwh: totals.kwh,
      energy_eur: totals.energy_eur,
      power_eur: totals.power_eur,
      total_eur: totals.total_eur,
    },
    days: body.days,
    vatIncluded,
  };
}

/** Unit prices at the API's own precision, or null when prices are missing or non-finite. */
export function priceLine(view) {
  if (!view || view.ok !== true || !view.prices) return null;
  if (!fin(view.prices.energy) || !fin(view.prices.power)) return null;
  return `${apiNum(view.prices.energy)} €/kWh${DOT}${apiNum(view.prices.power)} €/day`;
}

/** kWh at the API's own precision. Euro totals go through formatEur and nothing else. */
export function totalsLine(view) {
  if (!view || view.ok !== true || !view.totals) return null;
  const t = view.totals;
  const energy = formatEur(t.energy_eur);
  const power = formatEur(t.power_eur);
  const total = formatEur(t.total_eur);
  if (energy == null || power == null || total == null || !fin(t.kwh)) return null;
  return `${apiNum(t.kwh)} kWh${DOT}energy ${energy}${DOT}power ${power}${DOT}total ${total}`;
}

/**
 * The one number-line rendering: price line, then totals line, joined by a newline.
 * Null when the view is not a successful card (no numbers).
 */
export function renderEnergyCost(view) {
  if (!view || view.ok !== true) return null;
  const lines = [];
  const price = priceLine(view);
  const totals = totalsLine(view);
  if (price) lines.push(price);
  if (totals) lines.push(totals);
  return lines.length ? lines.join("\n") : null;
}

export function vatNote(view) {
  if (!view || view.ok !== true || view.vatIncluded !== false) return null;
  return VAT_NOTE;
}
