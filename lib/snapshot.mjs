/**
 * v1.11: Sentinel card render from ONE GET /telemetry/sabretooth/sentinel/snapshot (magneto-api 0.103.0).
 * Pure mapper: snapshot response → exactly the 25 results the per-leaf fetchers in lib/magneto.ts give
 * today (status + 24 leaves), so every card, the mission strip and the fault ticker are unchanged.
 * The HTTP status of the one request is applied to every card the way each per-leaf fetcher applies its
 * own: 503 → "no … yet (FastAPI 503)", 401 → unauthorized, 504 → "<label> HTTP 504" (v1.54 Q5, = desktop lib.rs:1424),
 * other non-2xx → "<label> unavailable (HTTP <code>)" (v1.54, = desktop lib.rs:1426).
 * No fallback to per-leaf calls. Thrown errors (network, timeout, bad JSON) → failText(label, e, responded) (lib/errtext.mjs).
 */
import { failText, httpText } from "./errtext.mjs";

export const SNAPSHOT_PATH = "/telemetry/sabretooth/sentinel/snapshot";

/** [route-form name (snapshot key + text label), result key (the leaf route's body key)] in route order. */
export const SNAPSHOT_LEAVES = [
  ["door", "door"], ["manual", "manual"], ["auto", "auto"], ["cmd-230v", "cmd_230v"],
  ["d1", "d1"], ["d2", "d2"], ["d3", "d3"], ["d4", "d4"], ["d5", "d5"], ["d6", "d6"], ["d7", "d7"],
  ["d8", "d8"], ["d9", "d9"], ["kb", "kb"],
  ["k1", "k1"], ["k2", "k2"], ["k3", "k3"], ["k4", "k4"], ["k5", "k5"], ["k6", "k6"], ["k7", "k7"],
  ["k8", "k8"], ["k9", "k9"], ["id1", "id1"],
];

const UNAUTH = "unauthorized (check MAGNETO_API_TOKEN)";

/** v1.54 (Q1): the one shared lib/errtext.mjs failText, re-exported. */
export { failText };

const okVal = (name, v) => (name === "door" ? v === "OPEN" || v === "CLOSED" : v === "ON" || v === "OFF");

/**
 * @param {{ code: number, body?: unknown } | { thrown: unknown }} r
 * @returns {{ status: object, leaves: Record<string, object> }} leaves keyed by route-form name
 */
export function mapSnapshot(r) {
  const leaves = {};
  if ("thrown" in r) {
    const responded = r.responded === true;
    for (const [n] of SNAPSHOT_LEAVES) leaves[n] = { ok: false, error: failText(n, r.thrown, responded) };
    return { status: { ok: false, error: failText("status", r.thrown, responded) }, leaves };
  }
  const code = r.code;
  if (code !== 200) {
    const t = (n, yet) => (code === 503 ? yet : code === 401 ? UNAUTH : code === 504 ? `${n} HTTP 504` : httpText(n, code));
    for (const [n] of SNAPSHOT_LEAVES) leaves[n] = { ok: false, error: t(n, `no sentinel ${n} yet (FastAPI 503)`) };
    return { status: { ok: false, error: t("status", "no sabretooth status yet (FastAPI 503)") }, leaves };
  }
  const b = r.body && typeof r.body === "object" ? r.body : {};
  const src = b.leaves && typeof b.leaves === "object" && !Array.isArray(b.leaves) ? b.leaves : null;
  const ld = Array.isArray(b.link_down) ? b.link_down : [];
  for (const [n, key] of SNAPSHOT_LEAVES) {
    const v = src ? src[n] : undefined;
    if (src && okVal(n, v)) leaves[n] = { ok: true, [key]: v };
    else if (src && v === null && ld.includes(n)) leaves[n] = { ok: false, error: `${n} HTTP 504` };
    else if (src && v === null) leaves[n] = { ok: false, error: `no sentinel ${n} yet (FastAPI 503)` };
    else leaves[n] = { ok: false, error: `invalid ${key} payload` };
  }
  let status;
  if (b.status === "online" || b.status === "offline") status = { ok: true, status: b.status };
  else if (b.status === null && b.status_link_down === true) status = { ok: false, error: "status HTTP 504" };
  else if (b.status === null && "status_link_down" in b) status = { ok: false, error: "no sabretooth status yet (FastAPI 503)" };
  else status = { ok: false, error: "invalid status payload" };
  return { status, leaves };
}
