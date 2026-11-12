/**
 * CI: v1.11/v1.12 Sentinel cards from ONE GET /telemetry/sabretooth/sentinel/snapshot. REAL lib/magneto.ts
 * (transpiled) + REAL lib/snapshot.mjs against a stubbed fetch that answers the snapshot AND the 25 single
 * routes (status + 24 leaves) consistently (magneto-api 0.103.0 semantics), S01–S12.
 * T1 golden: the 25 card results (they drive every card text / colour, the Sentinel + Sabretooth strip
 *    lights and the fault ticker, whose page code is unchanged) === main 5be873d's 25 per-leaf fetchers,
 *    recorded with GEN=1 into scripts/fixtures/snapshot-golden.json. v1.12: the per-leaf fetchers are gone, so the
 *    golden is FROZEN (no GEN any more): _source + file sha256 pinned.
 * T2 one request per render for the 25 cards, never a leaf / status route, no fallback (also on 404).
 * T3 mapper units: each row of the paper's §2.3 tables, exact strings.
 * T4 pins: page.tsx render Promise.all has 13 entries and calls none of the 25 per-leaf fetchers (v1.12: removed —
 *    0 exported; offline banner fetchOfflineStatus byte-identical to main); no timer / magneto-refresh hook; /inputs code byte-identical to
 *    main; titles (v1.16); package 0.12.0. Named FAILs, never a crash.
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
process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:9";
process.env.MAGNETO_API_TOKEN = "check-dummy-token";

const LEAVES = ["door", "manual", "auto", "cmd-230v", "d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9", "kb",
  "k1", "k2", "k3", "k4", "k5", "k6", "k7", "k8", "k9", "id1"];
const BODYKEY = (k) => k.replace("-", "_");
const FN = { door: "Door", manual: "Manual", auto: "Auto", "cmd-230v": "Cmd230v", kb: "Kb", id1: "Id1" };
const fnOf = (k) => `fetchSabretoothSentinel${FN[k] || k.toUpperCase()}`;
const base = (k) => (k === "door" ? "CLOSED" : ["k1", "manual", "k7"].includes(k) ? "ON" : "OFF");
const SC = {
  S01: {},                                   // all fresh, status online
  S02: { status: "offline" },                // status offline
  S03: { never: LEAVES, noStatus: true },    // restart: never seen → all 503 / null
  S04: { link: true },                       // link down past grace → all 504 / link_down
  S05: { link: true, never: ["kb"] },        // never-seen beats link-down
  S06: { vals: { door: "OPEN", k3: "ON", d4: "ON", auto: "ON" } }, // mixed
  S07: { top: 401 },
  S08: { top: 504 },                         // proxy 504, HTML body
  S09: { top: 500 },
  S10: { top: 404 },                         // API / proxy answering 404 everywhere — no fallback
  S11: { top: "badjson" },                   // 200 with an HTML body
  S12: { top: "net" },                       // connection refused
};
const IDS = Object.keys(SC);
const J = (status, obj) => ({ status, text: JSON.stringify(obj) });
function answer(p, sc) {
  if (sc.top === "net") throw new TypeError("fetch failed");
  if (sc.top === 401) return J(401, { detail: "Invalid token" });
  if (sc.top === 500) return J(500, { detail: "Internal Server Error" });
  if (sc.top === 404) return J(404, { detail: "Not Found" });
  if (sc.top === 504) return { status: 504, text: "<html>504 Gateway Time-out</html>" };
  if (sc.top === "badjson") return { status: 200, text: "<html>proxy</html>" };
  const never = new Set(sc.never || []);
  const val = (k) => (sc.vals && k in sc.vals ? sc.vals[k] : base(k));
  const stNever = !!sc.noStatus;
  if (p === "/telemetry/sabretooth/sentinel/snapshot") {
    const leaves = {}; const ld = [];
    for (const k of LEAVES) { if (never.has(k)) leaves[k] = null; else if (sc.link) { leaves[k] = null; ld.push(k); } else leaves[k] = val(k); }
    const stLink = !stNever && !!sc.link;
    return J(200, { status: stNever || stLink ? null : sc.status || "online", status_link_down: stLink, leaves, link_down: ld, mqtt_down_for_s: sc.link ? 40 : null, as_of_t: 1792200000.4 });
  }
  if (p === "/telemetry/sabretooth/status") {
    if (stNever) return J(503, { detail: "no sabretooth status yet" });
    if (sc.link) return J(504, { detail: "sabretooth status stale: mqtt link down 40 s (grace 15 s)" });
    return J(200, { status: sc.status || "online" });
  }
  const m = p.match(/^\/telemetry\/sabretooth\/sentinel\/([\w-]+)$/);
  if (m && LEAVES.includes(m[1])) {
    const k = m[1];
    if (never.has(k)) return J(503, { detail: `no sentinel ${k} yet` });
    if (sc.link) return J(504, { detail: `sentinel ${k} stale: mqtt link down 40 s (grace 15 s)` });
    return J(200, { [BODYKEY(k)]: val(k) });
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
const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-snap-"));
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

// 25 card results per scenario from the one snapshot call (v1.12: compared to the frozen 5be873d golden)
const got = {};
const counts = {};
for (const id of IDS) {
  cur = SC[id]; calls = [];
  try {
    const s = await M.fetchSentinelSnapshot();
    got[id] = Object.fromEntries([["status", s.status], ...LEAVES.map((k) => [k, s.leaves[k]])]);
  } catch (e) {
    assert(false, `${id} run failed: ${e && e.message}`);
  }
  counts[id] = calls.slice();
}
const G = JSON.parse(read("scripts/fixtures/snapshot-golden.json") || "{}");
eq(G._source, "magneto-web 5be873d GEN=1 (25 per-leaf fetchers)", "T1 golden recorded on main 5be873d");
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");
eq(sha(read("scripts/fixtures/snapshot-golden.json")), "eb824fc2f78721e919933e920474ffea4f93e55c3df08747fe0b58d8cbbdd178", "T1 v1.12 frozen golden byte-identical to e96a40f");
// v1.54 (friendly error text, desktop v1.48 parity): the frozen golden stays byte-identical; its three raw / non-desktop
// error shapes are translated to the v1.54 text before the compare (network → "<n> unreachable", bad JSON →
// "<n> unavailable (bad payload)", non-504 "<n> HTTP n" → "<n> unavailable (HTTP n)"; 504 kept, Q5). Nothing else changes.
const v154 = (r, label) => {
  if (!r || r.ok !== false || typeof r.error !== "string") return r;
  let e = r.error;
  if (e === "fetch failed") e = `${label} unreachable`;
  else if (/Unexpected token|is not valid JSON/.test(e)) e = `${label} unavailable (bad payload)`;
  else { const m = /^(.+) HTTP (\d{3})$/.exec(e); if (m && m[2] !== "504") e = `${m[1]} unavailable (HTTP ${m[2]})`; }
  return { ...r, error: e };
};
for (const id of IDS) {
  for (const k of ["status", ...LEAVES]) eq(JSON.stringify(got[id] && got[id][k]), JSON.stringify(v154(G.cases && G.cases[id] && G.cases[id][k], k)), `T1 ${id} ${k} === main (v1.54 text)`);
}
// golden sanity: what the cards show today
const gc = (id, k) => (G.cases && G.cases[id] && G.cases[id][k]) || {};
eq(gc("S03", "kb").error, "no sentinel kb yet (FastAPI 503)", "T1 golden S03 503 text");
eq(gc("S04", "cmd-230v").error, "cmd-230v HTTP 504", "T1 golden S04 504 text");
eq(gc("S05", "kb").error, "no sentinel kb yet (FastAPI 503)", "T1 golden S05 never-seen beats link-down");
eq(gc("S04", "status").error, "status HTTP 504", "T1 golden S04 status 504");
eq(gc("S03", "status").error, "no sabretooth status yet (FastAPI 503)", "T1 golden S03 status 503");
eq(gc("S07", "door").error, "unauthorized (check MAGNETO_API_TOKEN)", "T1 golden S07 401");
eq(gc("S08", "id1").error, "id1 HTTP 504", "T1 golden S08 proxy 504");
eq(gc("S12", "d3").error, "fetch failed", "T1 golden S12 network");

// T2 requests: exactly one snapshot GET, never a leaf / status route, in every state (no fallback)
for (const id of IDS) eq(JSON.stringify(counts[id]), JSON.stringify(["/telemetry/sabretooth/sentinel/snapshot"]), `T2 ${id} exactly 1 request (the snapshot)`);

// T3 mapper units (lib/snapshot.mjs), exact strings
let S = { mapSnapshot: () => ({ status: {}, leaves: new Proxy({}, { get: () => ({}) }) }) };
try { S = await import(pathToFileURL(path.join(root, "lib/snapshot.mjs")).href); } catch (e) { assert(false, `T3 lib/snapshot.mjs missing: ${e && e.code}`); }
const mk = (leaves, extra = {}) => ({ code: 200, body: { status: "online", status_link_down: false, leaves: Object.fromEntries(LEAVES.map((k) => [k, base(k)])), link_down: [], ...extra, ...(leaves ? { leaves: { ...Object.fromEntries(LEAVES.map((k) => [k, base(k)])), ...leaves } } : {}) } });
let m = S.mapSnapshot(mk({ d2: null }));
eq(m.leaves?.d2?.error, "no sentinel d2 yet (FastAPI 503)", "T3 null not listed → 503 text");
m = S.mapSnapshot(mk({ d2: null }, { link_down: ["d2"] }));
eq(m.leaves?.d2?.error, "d2 HTTP 504", "T3 null + link_down → HTTP 504");
m = S.mapSnapshot(mk({ "cmd-230v": "MAYBE" }));
eq(m.leaves?.["cmd-230v"]?.error, "invalid cmd_230v payload", "T3 bad value cmd-230v → invalid cmd_230v payload");
m = S.mapSnapshot(mk({ door: "ON" }));
eq(m.leaves?.door?.error, "invalid door payload", "T3 door must be OPEN/CLOSED");
eq(JSON.stringify(S.mapSnapshot(mk(null)).leaves?.["cmd-230v"]), JSON.stringify({ ok: true, cmd_230v: "OFF" }), "T3 cmd-230v result key cmd_230v");
eq(S.mapSnapshot(mk(null, { status: null, status_link_down: true })).status?.error, "status HTTP 504", "T3 status link down");
eq(S.mapSnapshot(mk(null, { status: null })).status?.error, "no sabretooth status yet (FastAPI 503)", "T3 status never seen");
eq(S.mapSnapshot(mk(null, { status: "maybe" })).status?.error, "invalid status payload", "T3 bad status");
eq(S.mapSnapshot({ code: 200, body: { status: "online", status_link_down: false } }).leaves?.k1?.error, "invalid k1 payload", "T3 no leaves object → invalid");
for (const [code, want] of [[401, "unauthorized (check MAGNETO_API_TOKEN)"], [404, "k9 unavailable (HTTP 404)"], [500, "k9 unavailable (HTTP 500)"], [504, "k9 HTTP 504"], [503, "no sentinel k9 yet (FastAPI 503)"]])
  eq(S.mapSnapshot({ code }).leaves?.k9?.error, want, `T3 top ${code}`);
eq(S.mapSnapshot({ code: 404 }).status?.error, "status unavailable (HTTP 404)", "T3 top 404 status (v1.54)");
const te = new Error("x"); te.name = "TimeoutError";
eq(S.mapSnapshot({ thrown: te }).leaves?.door?.error, "door timeout", "T3 timeout");
eq(S.mapSnapshot({ thrown: new TypeError("fetch failed") }).status?.error, "status unreachable", "T3 network (v1.54)");
eq(S.mapSnapshot({ thrown: "x" }).leaves?.kb?.error, "kb unreachable", "T3 non-Error thrown (v1.54)");
eq(S.mapSnapshot({ thrown: new Error("MAGNETO_API_TOKEN is not set") }).leaves?.id1?.error, "MAGNETO_API_TOKEN is not set", "T3 missing token");

// T4 pins
const page = read("app/page.tsx");
const pa = page.slice(page.indexOf("await Promise.all(["), page.indexOf("]);", page.indexOf("await Promise.all([")));
const entries = pa.split("\n").filter((l) => /^\s+\S.*\),?$/.test(l));
eq(entries.length, 37, "T4 render Promise.all keeps 37 card slots (25 fed by one snapshot)");
const net = new Set(entries.map((l) => (l.match(/(fetch\w+)\(/) || [])[1]).filter(Boolean));
eq(net.size, 5, "T4 v1.20 5 distinct fetchers + the Sentinel, Mystique and energy snapshots = 8 requests per render");
assert(!/fetchSabretoothSentinel\w+|fetchSabretoothStatus/.test(page), "T4 page never calls the 25 per-leaf fetchers");
assert((page.match(/fetchSentinelSnapshot\(\)/g) || []).length === 1, "T4 exactly one snapshot call in the page");
const mag = read("lib/magneto.ts");
// v1.12: the 25 per-leaf fetchers are gone (status + 24 leaves); result types stay (snapshot uses them)
for (const f of ["fetchSabretoothStatus", ...LEAVES.map(fnOf)]) assert(!new RegExp(`function ${f}\\b`).test(mag) && !new RegExp(`\\b${f}\\b`).test(page), `T4 v1.12 ${f} removed`);
assert(!/fetchSabretooth(Status|Sentinel)/.test(fs.readdirSync(path.join(root, "app/api")).map((d) => read(`app/api/${d}/route.ts`)).join("")), "T4 v1.12 no /api route uses a removed fetcher");
assert(/export type SabretoothStatusResult =/.test(mag) && /export type SentinelId1Result =/.test(mag), "T4 v1.12 result types kept (used by SentinelSnapshotResults)");
{ const a = mag.indexOf("export async function fetchOfflineStatus"); eq(a > 0 ? sha(mag.slice(a, mag.indexOf("\n}\n", a) + 3)) : "", "03d41e82ec687a2ab75eb4ccf7b6b78786870071e62b5d948b8db6cd1b9f5d42", "T4 v1.12 offline banner fetchOfflineStatus byte-identical to main"); }
assert(!/setInterval|setTimeout|magneto-refresh/.test(read("lib/snapshot.mjs") + (mag.indexOf("v1.11: the 12 s render") > 0 ? mag.slice(mag.indexOf("v1.11: the 12 s render"), mag.indexOf("SENTINEL_SNAPSHOT_LEAVES")) : "MISSING setTimeout")), "T4 no timer / magneto-refresh in the snapshot path");
assert(!/snapshot/i.test(read("app/auto-refresh.tsx")), "T4 auto-refresh untouched");
const fsiEnd = mag.indexOf("/**\n * v1.11: the 12 s render") > 0 ? mag.indexOf("/**\n * v1.11: the 12 s render") : mag.indexOf("/** v0.99: read-only load-shed");
const fsi = mag.slice(mag.indexOf("export const INPUTS_BATCH_PATH"), fsiEnd);
eq((await import("node:crypto")).createHash("sha256").update(fsi).digest("hex"), "8e02369e50e0cd75de79e07d6f8d9b9c96e2b60c5491cb24a2bc530b906521d1", "T4 /inputs code block sha256 === main 5be873d");
assert(fsi.includes('"/telemetry/sabretooth/sentinel/inputs"') && !fsi.includes("snapshot"), "T4 /inputs code unchanged (no snapshot)");
assert(page.includes('title: "Magneto — v0.15.0"') && page.includes("Magneto — v0.15.0") && page.includes("web v0.15.0)"), "T4 titles v1.55");
eq(JSON.parse(read("package.json")).version, "0.15.0", "T4 package 0.12.0");

if (fails.length) { for (const f of fails) console.log("FAIL", f); console.log(`check-snapshot: ${fails.length} of ${n} asserts FAILED`); process.exit(1); }
console.log(`check-snapshot: ${n} asserts OK`);
