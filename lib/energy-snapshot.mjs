/**
 * v1.20: the Energy today card + the hours strip of the 12 s render from ONE
 * GET /telemetry/mystique/energy/snapshot?days=1 (magneto-api 0.105.0). days=1 (Benje): the days part is unused here; the
 * days strip keeps its own 300 s /api/days → /energy/days. Pure mapper: snapshot response → exactly the results
 * fetchMystiqueEnergyToday() / fetchMystiqueEnergyHours() in lib/magneto.ts give today (kept, uncalled).
 *   part body          → the single route's 200 result (same validation)
 *   link_down          → "energy_wh stale: mqtt link down N s" (V1 as v1.14: the grace is not in the snapshot) / hours stale
 *   stale[part]        → that route's 504 text (same "energy_wh stale: " prefix / 160 filter) / hours stale
 *   unavailable[part]  → "<detail> (FastAPI 503)" / hours unavailable
 * The HTTP status of the one request is applied to both the way each single fetcher applies its own.
 * No fallback to the single routes (also on 404). Thrown errors (network, timeout, bad JSON) → as the single fetchers
 * (v1.54: failText(label, e, responded) of lib/errtext.mjs via ./mystique-snapshot.mjs; other non-2xx →
 * "mystique energy today unavailable (HTTP <code>)", = desktop lib.rs:1636).
 */
import { failText } from "./mystique-snapshot.mjs";
import { httpText } from "./errtext.mjs";

export const ENERGY_SNAPSHOT_PATH = "/telemetry/mystique/energy/snapshot?days=1";

const UNAUTH = "unauthorized (check MAGNETO_API_TOKEN)";
const STALE_DETAIL_MAX = 160;
const TODAY_LABEL = "mystique energy today";
const TODAY_INVALID = "invalid mystique energy today payload";

const obj = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : null);
const has = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
const fin = (v) => typeof v === "number" && Number.isFinite(v);

function staleDetail(d) {
  return typeof d === "string" && d.startsWith("energy_wh stale: ") && d.length <= STALE_DETAIL_MAX ? d : "energy_wh stale (HTTP 504)";
}
function waiting(d) {
  return `${typeof d === "string" ? d : "no energy today yet"} (FastAPI 503)`;
}

/** Same validation and shaping as fetchMystiqueEnergyToday's 200 path. */
function todayOk(data) {
  if (
    typeof data.tz !== "string" ||
    typeof data.day_start !== "string" ||
    typeof data.today_kwh !== "number" ||
    !Number.isFinite(data.today_kwh) ||
    typeof data.partial !== "boolean" ||
    typeof data.as_of !== "string"
  ) {
    return { ok: false, error: TODAY_INVALID };
  }
  const since = data.since == null ? null : String(data.since);
  const yesterday_kwh = data.yesterday_kwh == null ? null : fin(data.yesterday_kwh) ? data.yesterday_kwh : null;
  const yesterday_partial = data.yesterday_partial == null ? null : Boolean(data.yesterday_partial);
  return { ok: true, tz: data.tz, day_start: data.day_start, today_kwh: data.today_kwh, partial: data.partial, since,
    yesterday_kwh, yesterday_partial, as_of: data.as_of };
}

/**
 * @param {{ code: number, body?: unknown } | { thrown: unknown }} r  body: parsed JSON (any status) or undefined
 * @returns {{ today: object, hours: object }}
 */
export function mapEnergySnapshot(r) {
  if ("thrown" in r) {
    return { today: { ok: false, error: failText(TODAY_LABEL, r.thrown, r.responded === true) }, hours: { ok: false, error: "hours unavailable", status: 0 } };
  }
  const code = r.code;
  const b = obj(r.body) || {};
  if (code !== 200) {
    let today;
    if (code === 503) today = { ok: false, error: waiting(b.detail) };
    else if (code === 401) today = { ok: false, error: UNAUTH };
    else if (code === 504) today = { ok: false, stale: true, error: staleDetail(b.detail) };
    else today = { ok: false, error: httpText(TODAY_LABEL, code) };
    return { today, hours: { ok: false, error: code === 504 ? "hours stale" : "hours unavailable", status: code } };
  }
  const parts = obj(b.parts);
  const un = obj(b.unavailable);
  const stale = obj(b.stale);
  const ld = Array.isArray(b.link_down) ? b.link_down : [];
  const down = b.mqtt_down_for_s;

  let today;
  const t = parts ? parts.today : null;
  if (obj(t)) today = todayOk(t);
  else if (ld.includes("today")) today = { ok: false, stale: true, error: fin(down) ? `energy_wh stale: mqtt link down ${Math.round(down)} s` : "energy_wh stale (HTTP 504)" };
  else if (has(stale, "today")) today = { ok: false, stale: true, error: staleDetail(stale.today) };
  else if (has(un, "today")) today = { ok: false, error: waiting(un.today) };
  else today = { ok: false, error: TODAY_INVALID };

  let hours;
  const h = parts ? parts.hours : null;
  if (obj(h)) hours = h.today ? { ok: true, data: h } : { ok: false, error: "hours unavailable" };
  else if (ld.includes("hours") || has(stale, "hours")) hours = { ok: false, error: "hours stale", status: 504 };
  else if (has(un, "hours")) hours = { ok: false, error: "hours unavailable", status: 503 };
  else hours = { ok: false, error: "hours unavailable" };
  return { today, hours };
}
