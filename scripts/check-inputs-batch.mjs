/**
 * CI: v1.07 Sentinel inputs line — one GET /telemetry/sabretooth/sentinel/inputs per tick instead of
 * 12, with the 404-only fallback (60 s memo). REAL lib/magneto.ts (transpiled) + REAL lib/inputs.mjs
 * against a stubbed fetch that answers BOTH the batch route and the 12 single routes consistently
 * (mirroring magneto-api 0.102.0 semantics). I01–I12 fetch result (the /api/inputs body, byte for byte)
 * and rendered line must equal the golden recorded on main c877fcc (scripts/fixtures/inputs-batch-golden.json,
 * GEN=1). T3 counts requests per tick. Named FAILs, never a crash.
 */
import fs from "node:fs";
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

const KEYS = ["k1", "k2", "k3", "k4", "k5", "k6", "k7", "k8", "k9", "manual", "auto"];
const BASE = { k1: "ON", k2: "OFF", k3: "ON", k4: "OFF", k5: "OFF", k6: "OFF", k7: "ON", k8: "OFF", k9: "OFF", manual: "ON", auto: "OFF" };
// never: leaves never seen (single 503); link: link past grace (seen → single 504); top: whole-API answer
const SC = {
  I01: {},
  I02: { never: ["k3"] },
  I03: { never: ["manual", "auto"] },
  I04: { link: true },
  I05: { never: ["k3"], link: true },
  I06: { status: "offline" },
  I07: { statusLink: true },
  I08: { top: 401 },
  I09: { top: "net" },
  I10: { old: true, never: ["k5"] },
  I11: { top: 500 },
  I12: { top: "badjson" },
  // extra (beyond I01–I12): proxy 504 on every route — batch must mimic the 12-call look
  P504: { top: 504 },
};
const IDS = Object.keys(SC);
const J = (status, obj) => ({ status, text: JSON.stringify(obj) });
function answer(p, sc, batchExists) {
  if (sc.top === "net") throw new TypeError("fetch failed");
  if (sc.top === 401) return J(401, { detail: "Invalid token" });
  if (sc.top === 500) return J(500, { detail: "Internal Server Error" });
  if (sc.top === 504) return { status: 504, text: "<html>504 Gateway Time-out</html>" };
  if (sc.top === "badjson") return { status: 200, text: "<html>proxy</html>" };
  const never = new Set(sc.never || []);
  const seen = (k) => !never.has(k);
  if (p === "/telemetry/sabretooth/sentinel/inputs") {
    if (!batchExists || sc.old) return J(404, { detail: "Not Found" });
    const leaves = {}; const ld = [];
    for (const k of KEYS) { if (seen(k) && sc.link) { ld.push(k); leaves[k] = null; } else leaves[k] = seen(k) ? BASE[k] : null; }
    const stLink = !!(sc.link || sc.statusLink);
    // extra fields + reversed key order: the client must drop / reorder them
    return J(200, { as_of_t: 1792170000.4, mqtt_down_for_s: sc.link ? 40 : null, link_down: ld.reverse(), leaves: Object.fromEntries(Object.entries(leaves).reverse()), status_link_down: stLink, status: stLink ? null : sc.status || "online" });
  }
  if (p === "/telemetry/sabretooth/status") {
    if (sc.link || sc.statusLink) return J(504, { detail: "sabretooth status stale: mqtt link down 40 s (grace 15 s)" });
    return J(200, { status: sc.status || "online" });
  }
  const m = p.match(/^\/telemetry\/sabretooth\/sentinel\/([\w-]+)$/);
  if (m && KEYS.includes(m[1])) {
    const k = m[1];
    if (!seen(k)) return J(503, { detail: `no sentinel ${k} yet` });
    if (sc.link) return J(504, { detail: `sentinel ${k} stale: mqtt link down 40 s (grace 15 s)` });
    return J(200, { [k]: BASE[k] });
  }
  return J(404, { detail: "Not Found" });
}
let calls = [];
let cur = { sc: {}, batchExists: true };
globalThis.fetch = async (url) => {
  const p = new URL(String(url)).pathname;
  calls.push(p);
  const a = answer(p, cur.sc, cur.batchExists);
  return new Response(a.text, { status: a.status, headers: { "content-type": "application/json" } });
};
let clock = Date.parse("2026-10-17T00:00:00Z");
Date.now = () => clock;

// --- REAL lib/magneto.ts (fresh module instance per scenario so the 60 s memo starts clean) ---
const ts = (await import("typescript")).default;
const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-inputs-"));
let loads = 0;
async function loadMagneto() {
  const src = read("lib/magneto.ts").replace(/from "@\/lib\/([\w-]+\.mjs)"/g, (_, f) => `from ${JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href)}`);
  const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText;
  const f = path.join(tmp, `magneto-${++loads}.mjs`);
  fs.writeFileSync(f, out);
  return import(pathToFileURL(f).href);
}
const I = await import(pathToFileURL(path.join(root, "lib/inputs.mjs")).href);
const PREV = I.stepInputs(null, { ok: true, status: "online", status_link_down: false, link_down: [], leaves: Object.fromEntries(KEYS.map((k) => [k, "ON"])) });
const lineOf = (res) => { const l = I.buildInputsLine(I.stepInputs(PREV, JSON.parse(JSON.stringify(res)))); return { text: l.text, greyed: l.greyed, colors: l.tokens.map((t) => I.tokenColor(t)).join(","), mode: l.mode }; };

const got = {};
const counts = {};
try {
  for (const id of IDS) {
    const M = await loadMagneto();
    cur = { sc: SC[id], batchExists: true };
    calls = [];
    const res = await M.fetchSentinelInputs();
    counts[id] = calls.slice();
    got[id] = { body: JSON.stringify(res), line: lineOf(res) };
  }
} catch (e) {
  assert(false, `run failed: ${e && e.message}`);
}
if (process.env.GEN === "1") {
  console.log(JSON.stringify({ _source: "magneto-web c877fcc GEN=1 (12-call fetchSentinelInputs)", cases: got }, null, 1));
  fs.rmSync(tmp, { recursive: true, force: true });
  process.exit(0);
}
const G = JSON.parse(read("scripts/fixtures/inputs-batch-golden.json") || "{}").cases || {};
// T1 fetch result (= /api/inputs body, byte for byte) === main; T2 rendered line === main
for (const id of IDS) {
  eq(got[id] && got[id].body, G[id] && G[id].body, `T1 ${id} fetch result === main`);
  eq(JSON.stringify(got[id] && got[id].line), JSON.stringify(G[id] && G[id].line), `T2 ${id} rendered line === main`);
}
// T2 spot checks of what the line shows today (golden sanity)
assert(G.I02 && /K3 —/.test(G.I02.line.text) && !G.I02.line.greyed, "T2 golden: 503 never seen → K3 —, not greyed");
assert(G.I04 && G.I04.line.greyed && /link down, last known$/.test(G.I04.line.text) && /K2 on/.test(G.I04.line.text), "T2 golden: 504 → greyed, last known kept");
assert(G.I05 && /K3 —/.test(G.I05.line.text) && /K2 on/.test(G.I05.line.text), "T2 golden: never-seen + link down → K3 — but K2 last known");
assert(G.I08 && G.I08.line.text === "inputs unavailable", "T2 golden: 401 → inputs unavailable");
// T3 request count per tick
const B = "/telemetry/sabretooth/sentinel/inputs";
eq(JSON.stringify(counts.I01), JSON.stringify([B]), "T3 I01 exactly 1 request (the batch)");
for (const id of ["I02", "I03", "I04", "I05", "I06", "I07", "I11", "I12", "P504"]) eq(counts[id] && counts[id].length, 1, `T3 ${id} 1 request`);
// I10 old API: 13 first tick, 12 while memo holds, probe again after 60 s
try {
  const M = await loadMagneto();
  cur = { sc: SC.I10, batchExists: true };
  const tick = async () => { calls = []; const r = await M.fetchSentinelInputs(); return { n: calls.length, first: calls[0], r: JSON.stringify(r) }; };
  const t1 = await tick(); clock += 5000; const t2 = await tick(); clock += 54000; const t3 = await tick(); clock += 1500; const t4 = await tick();
  eq(t1.n, 13, "T3 I10 old API first tick: batch 404 + 12"); eq(t1.first, B, "T3 I10 tries the batch first");
  eq(t2.n, 12, "T3 I10 memo: 12 at +5 s"); assert(t2.first !== B, "T3 I10 memo: no batch probe at +5 s");
  eq(t3.n, 12, "T3 I10 memo still held at +59 s");
  eq(t4.n, 13, "T3 I10 re-probe after 60 s"); eq(t4.first, B, "T3 I10 re-probe hits the batch first");
  assert(t1.r === t2.r && t2.r === t4.r, "T3 I10 same result on every tick");
  // upgraded API picked up after the memo expires
  cur = { sc: SC.I01, batchExists: true }; clock += 61000; const t5 = await tick();
  eq(t5.n, 1, "T3 upgraded API used after memo expiry");
} catch (e) { assert(false, `T3 I10 run failed: ${e && e.message}`); }
// T4 no fallback on 401 / network / bad JSON; fallback on 404 only
eq(counts.I08 && counts.I08.length, 1, "T4 401 → no fallback (1 request)");
eq(counts.I09 && counts.I09.length, 1, "T4 network → no fallback (1 request)");
eq(counts.I12 && counts.I12.length, 1, "T4 bad JSON → no fallback (1 request)");
eq(counts.I10 && counts.I10.length, 13, "T4 404 → fallback");
// T5 /api/inputs body: no extra fields, key order
for (const id of ["I01", "I04", "I06"]) {
  const b = JSON.parse((got[id] && got[id].body) || "{}");
  eq(Object.keys(b).join(","), "ok,status,status_link_down,leaves,link_down", `T5 ${id} body keys/order`);
  eq(Object.keys(b.leaves || {}).join(","), KEYS.join(","), `T5 ${id} leaves order`);
  assert(!("mqtt_down_for_s" in b) && !("as_of_t" in b), `T5 ${id} extra fields dropped`);
}
eq(JSON.parse((got.I04 && got.I04.body) || "{}").link_down?.join(","), KEYS.join(","), "T5 I04 link_down in INPUT_LEAVES order");
// T6 pins
const page = read("app/page.tsx");
assert(page.includes('title: "Magneto — v1.07"') && page.includes("web v1.07)"), "T6 titles v1.07");
eq(JSON.parse(read("package.json")).version, "0.12.0", "T6 package 0.12.0");
const comp = read("app/sentinel-inputs-line.tsx") + read("lib/inputs.mjs");
assert(!/router\.refresh|magneto-refresh|AUTO_REFRESH/.test(comp), "T6 never hooks the 12 s tick / magneto-refresh");
assert(/fetch\("\/api\/inputs"/.test(read("app/sentinel-inputs-line.tsx")), "T6 line still polls /api/inputs on its own chain");
assert(!/relay\/|\/set\b/.test(read("lib/magneto.ts").slice(read("lib/magneto.ts").indexOf("INPUTS_BATCH_PATH"))), "T6 batch path GET only, no relay//set");
fs.rmSync(tmp, { recursive: true, force: true });
if (fails.length) { for (const f of fails) console.error("FAIL", f); console.error(`check-inputs-batch: ${fails.length}/${n} failed`); process.exit(1); }
console.log(`check-inputs-batch: ${n} asserts OK`);
