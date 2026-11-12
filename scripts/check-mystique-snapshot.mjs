/**
 * CI: v1.14 the five Mystique cards (power, voltage, current, frequency, energy) of the 12 s render from ONE
 * GET /telemetry/mystique/snapshot (magneto-api 0.104.0). REAL lib/magneto.ts (transpiled) + REAL
 * lib/mystique-snapshot.mjs against a stubbed fetch that answers the snapshot AND the five single routes
 * consistently (magneto-api 0.104.0 semantics), M01–M14.
 * T1 parity: fetchMystiqueSnapshot's five results === the per-leaf fetchers' results FROZEN in
 *    scripts/fixtures/mystique-singles.json (recorded with GEN=1 from the real fetchers on main b13183b, sha-pinned;
 *    the fetchers themselves are removed in v1.15) in every state. Only V1 (accepted): in link-down states the text drops " (grace G s)".
 * T2 exactly one request (the snapshot) per call in every state, never a single route, no fallback (also on 404).
 * T3 mapper units, exact strings (paper §5 table).
 * T4 pins: page render calls none of the five per-leaf fetchers and fetchMystiqueSnapshot once (9 requests per
 *    render); v1.15: the five fetchers removed, result types kept; v1.16: /api/near-limit reads the snapshot too; no timer / magneto-refresh hook; locked prices (lib/eurh.mjs) and
 *    /api/near-limit untouched; titles v1.22; package 0.12.0. Named FAILs, never a crash.
 */
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fails = [];
const assert = (c, msg) => { n++; if (!c) fails.push(msg); };
const eq = (a, b, msg) => assert(a === b, `${msg}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:9";
process.env.MAGNETO_API_TOKEN = "check-dummy-token";

const LEAVES = ["power_w", "voltage_v", "current_a", "frequency_hz", "energy_wh"];
const KEY = { power_w: "power", voltage_v: "voltage", current_a: "current", frequency_hz: "frequency", energy_wh: "energy" };
const FN = { power: "fetchMystiquePower", voltage: "fetchMystiqueVoltage", current: "fetchMystiqueCurrent", frequency: "fetchMystiqueFrequency", energy: "fetchMystiqueEnergy" };
const VAL = { power_w: 2410.5, voltage_v: 231.4, current_a: 10.1, frequency_hz: 50.01, energy_wh: 1234567.0 };
// per-leaf state: "ok" | "never" | "link" | ["stale", detail] ; top: whole-response override
const all = (s) => Object.fromEntries(LEAVES.map((l) => [l, typeof s === "function" ? s(l) : s]));
const SC = {
  M01: { leaves: all("ok") },                                                          // all fresh, decimal power 2410.5 (Q3)
  M02: { leaves: { ...all("ok"), power_w: ["stale", "power_w stale: last update 20 s ago (ttl 12 s)"] } },
  M03: { leaves: all((l) => ["stale", `${l} stale: restored, last update 90 s ago`]) },   // restored after restart
  M04: { leaves: { ...all((l) => ["stale", `${l} stale: retained value, age unknown (ttl 30 s)`]), current_a: "ok" } },
  M05: { leaves: all("never") },                                                       // restart: never seen
  M06: { leaves: { ...all("link"), frequency_hz: "never" }, down: 40 },                // never-seen beats link-down (V1)
  M07: { leaves: all("link"), down: 40 },                                              // link down past grace (V1)
  M08: { leaves: { ...all("ok"), voltage_v: "never", energy_wh: ["stale", "energy_wh stale: last update 45 s ago (ttl 30 s)"] } },
  M09: { top: 401 },
  M10: { top: 500 },
  M11: { top: 404 },                                                                   // older API — no fallback
  M12: { top: "net" },                                                                 // connection refused
  M13: { top: "badjson" },                                                             // 200 with an HTML body
  M14: { top: 504 },                                                                   // proxy 504, HTML body
};
const IDS = Object.keys(SC);
const V1 = new Set(["M06", "M07"]);
const J = (status, obj) => ({ status, text: JSON.stringify(obj) });
const ROUTE = { "/telemetry/mystique/power": "power_w", "/telemetry/mystique/voltage": "voltage_v", "/telemetry/mystique/current": "current_a",
  "/telemetry/mystique/frequency": "frequency_hz", "/telemetry/mystique/energy": "energy_wh" };
function answer(p, sc) {
  if (sc.top === "net") throw new TypeError("fetch failed");
  if (sc.top === 401) return J(401, { detail: "Invalid token" });
  if (sc.top === 500) return J(500, { detail: "Internal Server Error" });
  if (sc.top === 404) return J(404, { detail: "Not Found" });
  if (sc.top === 504) return { status: 504, text: "<html>504 Gateway Time-out</html>" };
  if (sc.top === "badjson") return { status: 200, text: "<html>proxy</html>" };
  if (p === "/telemetry/mystique/snapshot") {
    const leaves = {}; const stale = {}; const ld = [];
    for (const l of LEAVES) {
      const s = sc.leaves[l];
      leaves[l] = s === "ok" ? VAL[l] : null;
      if (s === "link") ld.push(l);
      if (Array.isArray(s)) stale[l] = s[1];
    }
    leaves.energy_kwh = leaves.energy_wh === null ? null : Math.round(leaves.energy_wh) / 1000;
    return J(200, { leaves, stale, link_down: ld, mqtt_down_for_s: sc.down ?? null, as_of_t: 1792220000.4 });
  }
  const l = ROUTE[p];
  if (l) {
    const s = sc.leaves[l];
    if (s === "never") return J(503, { detail: `no ${l} yet` });
    if (s === "link") return J(504, { detail: `${l} stale: mqtt link down ${sc.down} s (grace 15 s)` });
    if (Array.isArray(s)) return J(504, { detail: s[1] });
    return J(200, l === "energy_wh" ? { energy_kwh: Math.round(VAL[l]) / 1000, energy_wh: VAL[l] } : { [l]: VAL[l] });
  }
  return J(404, { detail: "Not Found" });
}
let calls = [];
let cur = {};
globalThis.fetch = async (url) => {
  const p = new URL(String(url)).pathname;
  calls.push(p);
  const a = answer(p, cur);
  return new Response(a.text, { status: a.status, headers: { "content-type": "application/json" } });
};

const ts = (await import("typescript")).default;
const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-myst-"));
let M = null;
try {
  const src = read("lib/magneto.ts").replace(/from "@\/lib\/([\w-]+\.mjs)"/g, (_, f) => `from ${JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href)}`);
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  fs.writeFileSync(path.join(tmp, "magneto.mjs"), out);
  M = await import(pathToFileURL(path.join(tmp, "magneto.mjs")).href);
} catch (e) {
  assert(false, `load failed: ${e && e.message}`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// v1.15 GEN=1 (run ONCE on main b13183b, before the deletion): record the REAL per-leaf fetchers' results → frozen golden
const GOLD_PATH = "scripts/fixtures/mystique-singles.json";
if (process.env.GEN === "1") {
  const cases = {};
  for (const id of IDS) { cases[id] = {}; for (const k of Object.values(KEY)) { cur = SC[id]; cases[id][k] = await M[FN[k]](); } }
  fs.mkdirSync(path.join(root, "scripts/fixtures"), { recursive: true });
  fs.writeFileSync(path.join(root, GOLD_PATH), JSON.stringify({ _source: "magneto-web b13183b real fetchMystique{Power,Voltage,Current,Frequency,Energy}() (GEN=1, v1.15)", cases }, null, 1) + "\n");
  console.log("GEN wrote " + GOLD_PATH); process.exit(0);
}
const GOLD_RAW = read(GOLD_PATH);
let GOLD = { cases: {} };
try { GOLD = JSON.parse(GOLD_RAW); } catch { assert(false, `T1 ${GOLD_PATH} missing / not JSON`); }
eq(sha(GOLD_RAW), "2f3ba545b484f55dd5feefcb3ec2ddf6992b904054ae4d0384e5e13047d698a9", "T1 frozen singles golden byte-identical to the b13183b recording");
const gold = (id, k) => (GOLD.cases && GOLD.cases[id] ? GOLD.cases[id][k] : undefined);

// T1 parity with the FROZEN per-leaf results (recorded from the real fetchers on b13183b), T2 one request
// v1.54 (friendly error text, desktop v1.48 parity): the frozen golden stays byte-identical; its raw / non-desktop error
// shapes are translated to the v1.54 text before the compare (network → "<label> unreachable", bad JSON →
// "<label> unavailable (bad payload)", "<label> HTTP n" → "<label> unavailable (HTTP n)"). Labels = MYSTIQUE_LEAVES.
const LBL = { power: "power", voltage: "mystique voltage", current: "mystique current", frequency: "mystique frequency", energy: "mystique energy" };
const v154 = (r, k) => {
  if (!r || r.ok !== false || typeof r.error !== "string") return r;
  let e = r.error;
  if (e === "fetch failed") e = `${LBL[k]} unreachable`;
  else if (/Unexpected token|is not valid JSON/.test(e)) e = `${LBL[k]} unavailable (bad payload)`;
  else { const m = /^(.+) HTTP (\d{3})$/.exec(e); if (m && m[2] !== "504") e = `${m[1]} unavailable (HTTP ${m[2]})`; }
  return { ...r, error: e };
};
const noGrace = (r) => (r && typeof r.error === "string" ? { ...r, error: r.error.replace(/ \(grace \d+ s\)$/, "") } : r);
for (const id of IDS) {
  cur = SC[id];
  let snap = null;
  calls = [];
  try { snap = M && (await M.fetchMystiqueSnapshot()); } catch (e) { assert(false, `${id} snapshot run failed: ${e && e.message}`); }
  eq(JSON.stringify(calls), JSON.stringify(["/telemetry/mystique/snapshot"]), `T2 ${id} exactly 1 request (the snapshot)`);
  for (const k of Object.values(KEY)) {
    const single = v154(gold(id, k) ?? null, k);
    const want = V1.has(id) ? noGrace(single) : single;
    eq(JSON.stringify(snap && snap[k]), JSON.stringify(want), `T1 ${id} ${k} === golden ${FN[k]}()${V1.has(id) ? " minus (grace G s)" : ""} (v1.54 text)`);
    if (V1.has(id) && single && /mqtt link down/.test(single.error || "")) {
      assert(/ \(grace 15 s\)$/.test(single.error) && snap && snap[k] && snap[k].error === single.error.replace(" (grace 15 s)", ""), `T1 ${id} ${k} V1 is the only change`);
    }
  }
}
// sanity: the golden states really are what their names say (per-leaf fetcher texts on b13183b)
const p1 = gold("M01", "power");
eq(JSON.stringify(p1), JSON.stringify({ ok: true, power_w: 2410.5 }), "T1 sanity M01 decimal power 2410.5");
eq((gold("M05", "voltage") || {}).error, "no voltage_v yet (FastAPI 503)", "T1 sanity M05 503 text");
eq((gold("M07", "energy") || {}).error, "energy_wh stale: mqtt link down 40 s (grace 15 s)", "T1 sanity M07 link 504 text");
const SN = async (k) => { try { return ((typeof M.fetchMystiqueSnapshot === "function" ? await M.fetchMystiqueSnapshot() : null) || {})[k] || {}; } catch { return {}; } };
cur = SC.M07; eq((await SN("energy")).error, "energy_wh stale: mqtt link down 40 s", "T1 V1 M07 snapshot link text");
cur = SC.M02; eq(JSON.stringify(await SN("power")), JSON.stringify({ ok: false, stale: true, error: "power_w stale: last update 20 s ago (ttl 12 s)" }), "T1 M02 stale power");
cur = SC.M11; eq((await SN("voltage")).error, "mystique voltage unavailable (HTTP 404)", "T1 M11 404, no fallback (v1.54)");
cur = SC.M12; eq((await SN("power")).error, "power unreachable", "T1 M12 network (v1.54)");

// T3 mapper units
let S = { mapMystiqueSnapshot: () => new Proxy({}, { get: () => ({}) }) };
try { S = await import(pathToFileURL(path.join(root, "lib/mystique-snapshot.mjs")).href); } catch (e) { assert(false, `T3 lib/mystique-snapshot.mjs missing: ${e && e.code}`); }
const full = { power_w: 2410.5, voltage_v: 231.4, current_a: 10.1, frequency_hz: 50.01, energy_wh: 1234567, energy_kwh: 1234.567 };
const mk = (leaves = {}, extra = {}) => ({ code: 200, body: { leaves: { ...full, ...leaves }, stale: {}, link_down: [], mqtt_down_for_s: null, ...extra } });
let m = S.mapMystiqueSnapshot(mk());
eq(JSON.stringify(m.power), JSON.stringify({ ok: true, power_w: 2410.5 }), "T3 ok power");
eq(JSON.stringify(m.energy), JSON.stringify({ ok: true, energy_kwh: 1234.567, energy_wh: 1234567 }), "T3 ok energy kwh + wh");
eq(JSON.stringify(m.frequency), JSON.stringify({ ok: true, frequency_hz: 50.01 }), "T3 ok frequency");
eq(S.mapMystiqueSnapshot(mk({ current_a: null })).current?.error, "no current_a yet (FastAPI 503)", "T3 null alone → 503 text");
eq(S.mapMystiqueSnapshot(mk({ power_w: null }, { link_down: ["power_w"], mqtt_down_for_s: 40, stale: { power_w: "power_w stale: last update 20 s ago (ttl 12 s)" } })).power?.error, "power_w stale: mqtt link down 40 s", "T3 link_down wins over stale (paper §5 order)");
eq(JSON.stringify(S.mapMystiqueSnapshot(mk({ voltage_v: null }, { link_down: ["voltage_v"], mqtt_down_for_s: 40 })).voltage), JSON.stringify({ ok: false, stale: true, error: "voltage_v stale: mqtt link down 40 s" }), "T3 link_down → V1 text, stale");
eq(S.mapMystiqueSnapshot(mk({ voltage_v: null }, { link_down: ["voltage_v"] })).voltage?.error, "voltage_v stale (HTTP 504)", "T3 link_down without N → fixed fallback");
eq(S.mapMystiqueSnapshot(mk({ power_w: null }, { stale: { power_w: "power_w stale: last update 20 s ago (ttl 12 s)" } })).power?.error, "power_w stale: last update 20 s ago (ttl 12 s)", "T3 stale detail verbatim");
eq(S.mapMystiqueSnapshot(mk({ power_w: null }, { stale: { power_w: "voltage_v stale: x" } })).power?.error, "power_w stale (HTTP 504)", "T3 stale wrong prefix → fallback");
eq(S.mapMystiqueSnapshot(mk({ power_w: null }, { stale: { power_w: "power_w stale: " + "x".repeat(200) } })).power?.error, "power_w stale (HTTP 504)", "T3 stale > 160 → fallback");
eq(S.mapMystiqueSnapshot(mk({ power_w: "2410" })).power?.error, "invalid power payload", "T3 power string → invalid");
eq(S.mapMystiqueSnapshot(mk({ energy_kwh: null })).energy?.error, "invalid mystique energy payload", "T3 energy kwh missing → invalid");
eq(S.mapMystiqueSnapshot({ code: 200, body: {} }).voltage?.error, "invalid mystique voltage payload", "T3 no leaves → invalid");
for (const [code, k, want] of [[401, "power", "unauthorized (check MAGNETO_API_TOKEN)"], [404, "current", "mystique current unavailable (HTTP 404)"], [500, "power", "power unavailable (HTTP 500)"], [503, "frequency", "no frequency_hz yet (FastAPI 503)"], [504, "energy", "energy_wh stale (HTTP 504)"]])
  eq(S.mapMystiqueSnapshot({ code })[k]?.error, want, `T3 top ${code}`);
eq(S.mapMystiqueSnapshot({ code: 504 }).power?.stale, true, "T3 top 504 is stale (amber)");
const te = new Error("x"); te.name = "TimeoutError";
eq(S.mapMystiqueSnapshot({ thrown: te }).voltage?.error, "mystique voltage timeout", "T3 timeout label");
eq(S.mapMystiqueSnapshot({ thrown: "x" }).power?.error, "power unreachable", "T3 non-Error thrown (v1.54)");
eq(S.mapMystiqueSnapshot({ thrown: new Error("MAGNETO_API_TOKEN is not set") }).energy?.error, "MAGNETO_API_TOKEN is not set", "T3 missing token");

// T4 pins
const page = read("app/page.tsx");
const pa = page.slice(page.indexOf("await Promise.all(["), page.indexOf("]);", page.indexOf("await Promise.all([")));
for (const k of Object.keys(FN)) {
  assert(!new RegExp(`\\b${FN[k]}\\b`).test(page), `T4 page never names ${FN[k]} (v1.15: not even as a type)`);
  assert(!new RegExp(`\\b${FN[k]}\\(`).test(page), `T4 page never calls ${FN[k]}()`);
  assert(pa.includes(`mystique.then((m) => m.${k})`), `T4 ${k} card reads the shared Mystique snapshot`);
}
eq((page.match(/fetchMystiqueSnapshot\(\)/g) || []).length, 1, "T4 exactly one Mystique snapshot call in the page");
const net = new Set(pa.split("\n").map((l) => (l.match(/(fetch\w+)\(/) || [])[1]).filter(Boolean));
eq(net.size + 3, 8, "T4 8 requests per render (5 fetchers + 3 snapshots, v1.20)");
const mag = read("lib/magneto.ts");
for (const f of Object.values(FN)) assert(!new RegExp(`\\b${f}\\b`).test(mag), `T4 ${f} removed from lib/magneto.ts (v1.15)`);
for (const t of ["PowerResult", "VoltageResult", "CurrentResult", "FrequencyResult", "EnergyResult"]) assert(new RegExp(`export type ${t} =`).test(mag), `T4 ${t} kept (MystiqueSnapshotResults)`);
assert(/import type \{[^}]*\bPowerResult\b/.test(page) || /\btype PowerResult\b/.test(page), "T4 page types the power card with PowerResult");
const nl = mag.slice(mag.indexOf("export async function fetchNearLimitInput"), mag.indexOf("\n}\n", mag.indexOf("export async function fetchNearLimitInput")));
assert(nl.includes("bearerFetch(`${POWER_RECENT_PATH}?window_s=${NEAR_WINDOW_S}`)") && !nl.includes("MYSTIQUE_SNAPSHOT_PATH") && !['"/telemetry/mystique/power"', '"/telemetry/mystique/voltage"', '"/telemetry/mystique/current"'].some((r) => nl.includes(`bearerFetch(${r})`)), "T4 /api/near-limit reads /power/recent (snapshot inside, v1.22), no single routes");
const fm = mag.slice(mag.indexOf("export async function fetchMystiqueSnapshot"), mag.indexOf("\n}\n", mag.indexOf("export async function fetchMystiqueSnapshot")));
assert(fm.includes("MYSTIQUE_SNAPSHOT_PATH") && !/telemetry\/mystique\/(power|voltage|current|frequency|energy)"/.test(fm), "T4 no fallback to a single route");
assert(!/setInterval|setTimeout|magneto-refresh|addEventListener/.test(read("lib/mystique-snapshot.mjs") + fm), "T4 no timer / magneto-refresh in the Mystique snapshot path");
assert(!/mystique/i.test(read("app/auto-refresh.tsx")), "T4 auto-refresh untouched");
eq(sha(read("lib/eurh.mjs")), "ae1651f7fb0f9fcab9e3db7d9c26cd0189885b10fe9479289cef8d674e9c269b", "T4 locked prices lib/eurh.mjs byte-identical to main 016b672");
assert(read("app/api/near-limit/route.ts").includes("fetchNearLimitInput") && !/MystiqueSnapshot/.test(read("app/api/near-limit/route.ts")), "T4 /api/near-limit unchanged (Q2)");
assert(page.includes('title: "Magneto — v0.15.0"') && page.includes("Magneto — v0.15.0") && page.includes("web v0.15.0)"), "T4 titles v1.55");
eq(JSON.parse(read("package.json")).version, "0.15.0", "T4 package 0.12.0");

if (fails.length) { for (const f of fails) console.log("FAIL", f); console.log(`check-mystique-snapshot: ${fails.length} of ${n} asserts FAILED`); process.exit(1); }
console.log(`check-mystique-snapshot: ${n} asserts OK`);
