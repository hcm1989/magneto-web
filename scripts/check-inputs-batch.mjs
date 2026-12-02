/**
 * CI: v1.08 Sentinel inputs line — exactly one GET /telemetry/sabretooth/sentinel/inputs per tick, no 12-call
 * fallback, no 404 memo (v1.07's compatibility path removed). REAL lib/magneto.ts (transpiled) + REAL lib/inputs.mjs
 * against a stubbed fetch that answers BOTH the batch route and the 12 single routes consistently (magneto-api
 * 0.102.0 semantics). I01–I09, I11, I12, P504: fetch result (the /api/inputs body, byte for byte) and rendered line
 * === the golden recorded on main 39ed7ad (scripts/fixtures/inputs-batch-golden.json, GEN=1). I10 (404) is the one
 * intended change: pinned to main's I08 (401) → "inputs unavailable". I07 and P504 are FAKE-ONLY states (a real
 * 0.102.0 Pi cannot send them) kept as mapping guards. T3: 1 request per tick, even on a 404. Named FAILs.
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
// T1 fetch result (= /api/inputs body) === main; T2 rendered line === main. I10 (404) → main's I08 (401).
const FAKE_ONLY = new Set(["I07", "P504"]);
for (const id of IDS) {
  const want = id === "I10" ? "I08" : id;
  const tag = FAKE_ONLY.has(id) ? " [fake-only]" : "";
  eq(got[id] && got[id].body, G[want] && G[want].body, `T1 ${id} fetch result === main ${want}${tag}`);
  eq(JSON.stringify(got[id] && got[id].line), JSON.stringify(G[want] && G[want].line), `T2 ${id} rendered line === main ${want}${tag}`);
}
eq(got.I10 && got.I10.line.text, "inputs unavailable", "T2 I10 404 → plain inputs unavailable");
// T2 spot checks of what the line shows today (golden sanity)
assert(G.I02 && /K3 —/.test(G.I02.line.text) && !G.I02.line.greyed, "T2 golden: 503 never seen → K3 —, not greyed");
assert(G.I04 && G.I04.line.greyed && /link down, last known$/.test(G.I04.line.text) && /K2 on/.test(G.I04.line.text), "T2 golden: 504 → greyed, last known kept");
assert(G.I05 && /K3 —/.test(G.I05.line.text) && /K2 on/.test(G.I05.line.text), "T2 golden: never-seen + link down → K3 — but K2 last known");
assert(G.I08 && G.I08.line.text === "inputs unavailable", "T2 golden: 401 → inputs unavailable");
// T3 request count per tick: always exactly 1 (the batch), every state, never a single-leaf route
const B = "/telemetry/sabretooth/sentinel/inputs";
for (const id of IDS.filter((x) => x !== "I09")) eq(JSON.stringify(counts[id]), JSON.stringify([B]), `T3 ${id} exactly 1 request (the batch)`);
eq(counts.I09 && counts.I09.length, 1, "T3 I09 network: 1 attempt, no retry");
// I10 old API (404) ticked at 0, +5, +59, +61 s → 1,1,1,1 (no fallback, no memo, no re-probe pattern)
try {
  const M = await loadMagneto();
  cur = { sc: SC.I10, batchExists: true };
  const seq = [];
  for (const dt of [0, 5000, 54000, 2000]) { clock += dt; calls = []; const r = await M.fetchSentinelInputs(); seq.push({ n: calls.length, paths: calls.slice(), r: JSON.stringify(r) }); }
  eq(seq.map((x) => x.n).join(","), "1,1,1,1", "T3 I10 404: 1 request on every tick");
  assert(seq.every((x) => x.paths.length === 1 && x.paths[0] === B), "T3 I10 404: only the batch path, never a single leaf");
  assert(seq.every((x) => x.r === (G.I08 && G.I08.body)), "T3 I10 404: inputs unavailable on every tick");
  cur = { sc: SC.I01, batchExists: true }; calls = []; await M.fetchSentinelInputs();
  eq(calls.length, 1, "T3 after 404 ticks an upgraded API is read at once (no memo)");
} catch (e) { assert(false, `T3 I10 run failed: ${e && e.message}`); }
// T4 dead code gone
const magSrc = read("lib/magneto.ts");
assert(!/Fanout|fanout|MissingUntil|404_MEMO|"fallback"/.test(magSrc), "T4 no fan-out, no memo, no fallback in lib/magneto.ts");
assert(!/sentinel\/\$\{n\}/.test(magSrc.slice(magSrc.indexOf("INPUTS_BATCH_PATH"))), "T4 no single-leaf fan-out in the inputs path");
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
assert(page.includes('title: "Magneto — v0.20.0"') && page.includes("web v0.20.0)"), "T6 titles v1.55");
eq(JSON.parse(read("package.json")).version, "0.20.0", "T6 package 0.12.0");
const comp = read("app/sentinel-inputs-line.tsx") + read("lib/inputs.mjs");
assert(!/router\.refresh|magneto-refresh|AUTO_REFRESH/.test(comp), "T6 never hooks the 12 s tick / magneto-refresh");
assert(/fetch\("\/api\/inputs"/.test(read("app/sentinel-inputs-line.tsx")), "T6 line still polls /api/inputs on its own chain");
assert(!/relay\/|\/set\b/.test(read("lib/magneto.ts").slice(read("lib/magneto.ts").indexOf("INPUTS_BATCH_PATH"))), "T6 batch path GET only, no relay//set");
fs.rmSync(tmp, { recursive: true, force: true });
if (fails.length) { for (const f of fails) console.error("FAIL", f); console.error(`check-inputs-batch: ${fails.length}/${n} failed`); process.exit(1); }
console.log(`check-inputs-batch: ${n} asserts OK`);
