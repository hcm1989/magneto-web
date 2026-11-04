/**
 * v1.14: the five Mystique cards (power, voltage, current, frequency, energy) of the 12 s render from ONE
 * GET /telemetry/mystique/snapshot (magneto-api 0.104.0). Pure mapper: snapshot response → exactly the five
 * results the per-leaf fetchers in lib/magneto.ts give today (kept, uncalled), so every card, the Mystique
 * strip light, the fault ticker and the group sum are unchanged.
 *   null + stale[leaf]  → that route's 504 text (stale[leaf] is the API's own detail; same prefix / 160 filter)
 *   null + link_down    → "<leaf> stale: mqtt link down N s" (v1.14 V1: the grace is not in the snapshot)
 *   null, neither       → "no <leaf> yet (FastAPI 503)"
 * The HTTP status of the one request is applied to every card the way each per-leaf fetcher applies its own.
 * No fallback to per-leaf calls. Thrown errors (network, timeout, bad JSON) → failText(label, e, responded) (lib/errtext.mjs);
 * other non-2xx → "<label> unavailable (HTTP <code>)" (v1.54, = desktop lib.rs:1527).
 */
import { failText, httpText } from "./errtext.mjs";

export const MYSTIQUE_SNAPSHOT_PATH = "/telemetry/mystique/snapshot";

/** [snapshot leaf, result key, per-leaf fetcher label, invalid-payload text] in card order. */
export const MYSTIQUE_LEAVES = [
  ["power_w", "power", "power", "invalid power payload"],
  ["voltage_v", "voltage", "mystique voltage", "invalid mystique voltage payload"],
  ["current_a", "current", "mystique current", "invalid mystique current payload"],
  ["frequency_hz", "frequency", "mystique frequency", "invalid mystique frequency payload"],
  ["energy_wh", "energy", "mystique energy", "invalid mystique energy payload"],
];

const UNAUTH = "unauthorized (check MAGNETO_API_TOKEN)";
const STALE_DETAIL_MAX = 160;

/** v1.54 (Q1): the one shared lib/errtext.mjs failText, re-exported (lib/energy-snapshot.mjs imports it from here). */
export { failText };

/** Same filter as lib/magneto.ts staleText, on an already-parsed detail. */
function staleDetail(leaf, d) {
  return typeof d === "string" && d.startsWith(`${leaf} stale: `) && d.length <= STALE_DETAIL_MAX ? d : `${leaf} stale (HTTP 504)`;
}

const fin = (v) => typeof v === "number" && Number.isFinite(v);

function okOf(leaf, src) {
  const v = src[leaf];
  if (leaf === "power_w") return typeof v === "number" ? { ok: true, power_w: v } : null;
  if (leaf === "energy_wh") {
    return fin(src.energy_kwh) && fin(v) ? { ok: true, energy_kwh: src.energy_kwh, energy_wh: v } : null;
  }
  return fin(v) ? { ok: true, [leaf]: v } : null;
}

/**
 * @param {{ code: number, body?: unknown } | { thrown: unknown }} r
 * @returns {Record<"power"|"voltage"|"current"|"frequency"|"energy", object>}
 */
export function mapMystiqueSnapshot(r) {
  const out = {};
  if ("thrown" in r) {
    const responded = r.responded === true;
    for (const [, key, label] of MYSTIQUE_LEAVES) out[key] = { ok: false, error: failText(label, r.thrown, responded) };
    return out;
  }
  const code = r.code;
  if (code !== 200) {
    for (const [leaf, key, label] of MYSTIQUE_LEAVES) {
      if (code === 503) out[key] = { ok: false, error: `no ${leaf} yet (FastAPI 503)` };
      else if (code === 401) out[key] = { ok: false, error: UNAUTH };
      else if (code === 504) out[key] = { ok: false, stale: true, error: `${leaf} stale (HTTP 504)` };
      else out[key] = { ok: false, error: httpText(label, code) };
    }
    return out;
  }
  const b = r.body && typeof r.body === "object" ? r.body : {};
  const src = b.leaves && typeof b.leaves === "object" && !Array.isArray(b.leaves) ? b.leaves : null;
  const stale = b.stale && typeof b.stale === "object" && !Array.isArray(b.stale) ? b.stale : {};
  const ld = Array.isArray(b.link_down) ? b.link_down : [];
  const down = b.mqtt_down_for_s;
  for (const [leaf, key, , invalid] of MYSTIQUE_LEAVES) {
    const ok = src ? okOf(leaf, src) : null;
    const v = src ? src[leaf] : undefined;
    if (ok) out[key] = ok;
    else if (src && v === null && ld.includes(leaf)) {
      out[key] = { ok: false, stale: true, error: fin(down) ? `${leaf} stale: mqtt link down ${Math.round(down)} s` : `${leaf} stale (HTTP 504)` };
    } else if (src && v === null && Object.prototype.hasOwnProperty.call(stale, leaf)) {
      out[key] = { ok: false, stale: true, error: staleDetail(leaf, stale[leaf]) };
    } else if (src && v === null) out[key] = { ok: false, error: `no ${leaf} yet (FastAPI 503)` };
    else out[key] = { ok: false, error: invalid };
  }
  return out;
}
