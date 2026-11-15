#!/usr/bin/env node
/**
 * CI: v1.22 — /api/near-limit reads ONE GET /telemetry/mystique/power/recent?window_s=90 (magneto-api
 * 0.106.0) instead of snapshot + /power/history. REAL lib/magneto.ts fetchNearLimitInput (transpiled) +
 * REAL lib/nearlimit.mjs banner text vs a FROZEN golden recorded ONCE (GEN=1) on web main 2599d90.
 * The in-process fake answers every scenario coherently on the old routes AND on /power/recent.
 * Half-failure states (N10 bad snapshot JSON, N15 older API 404) are not golden: asserted all-empty.
 * No fallback on 404, no 12 s tick / magneto-refresh hook, lib/nearlimit.mjs + route + banner untouched,
 * titles v1.22, package 0.12.0, no deps. Named FAILs, never a crash.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
let n = 0;
const fails = [];
const assert = (c, m) => { n++; if (!c) { fails.push(m); console.error("FAIL:", m); } };
const eq = (a, b, m) => assert(a === b, `${m}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const sha = (t) => crypto.createHash("sha256").update(t).digest("hex");

process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:9";
process.env.MAGNETO_API_TOKEN = "check-dummy-token";

let M = null;
try { M = await import(pathToFileURL(path.join(root, "lib/nearlimit.mjs")).href); } catch (e) { assert(false, `load lib/nearlimit.mjs: ${e && e.message}`); }
const txt = (inp) => (M ? M.buildNearTokens(M.stepNear(null, inp)).map((t) => t.text).join("") : "");

// --- Scenarios: one state, answered on /snapshot, /power/history and /power/recent ---
const LV = ["power_w", "voltage_v", "current_a", "frequency_hz", "energy_wh"];
const VAL = { power_w: 3260.5, voltage_v: 231.0, current_a: 14.1, frequency_hz: 50.01, energy_wh: 1234567.0 };
const all = (s) => Object.fromEntries(LV.map((l) => [l, s]));
const T1 = 1792220000;
const ST = (l) => ["stale", `${l} stale: last update 20 s ago (ttl 12 s)`];
function series(kind) {
  const s = [];
  if (kind === "gap") { for (let t = T1 - 120; t <= T1; t += 2) if (!(t > T1 - 40 && t < T1 - 30)) s.push([t, 3260.5]); return s; }
  if (kind === "one") return [[T1 + 0.25, 3120.4]];
  if (kind === "f45" || kind === "f1800") {
    const N = kind === "f45" ? 45 : 1800;
    for (let k = 0; k < N; k++) s.push([T1 - 2 * (N - 1 - k) + (k % 7) * 0.0137, Math.round((2900 + ((k * 37) % 400)) * 10 + 5) / 10]);
    return s;
  }
  for (let t = T1 - 120; t <= T1; t += 2) s.push([t, 3260.5]); // includes t = T1 - 90 exactly (>= boundary)
  return s;
}
const SC = {
  N01: { leaves: all("ok") },
  N02: { leaves: { ...all("ok"), power_w: ST("power_w") } },
  N03: { leaves: { ...all("ok"), power_w: "link" }, down: 40 },
  N04: { leaves: { ...all("ok"), power_w: "never" } },
  N05: { leaves: { ...all("ok"), voltage_v: ST("voltage_v") } },
  N06: { leaves: { ...all("ok"), current_a: "link" }, down: 40 },
  N07: { leaves: all("link"), down: 40 },
  N08: { top: 401 },
  N09: { top: 500 },
  N11: { leaves: all("ok"), hist: "empty" },
  N12: { top: "net" },
  N13: { leaves: all("ok"), hist: "gap" },
  N14: { leaves: { ...all("ok"), voltage_v: "never", current_a: "never" } },
  N16: { leaves: { ...all("ok"), power_w: "str", current_a: "str" } },
  R01: { leaves: all("ok"), nowNull: true }, // no live power_w since API start → now_w null
  R02: { leaves: all("ok"), hist: "one" },
  R03: { leaves: all("ok"), hist: "f45" },
  R04: { leaves: all("ok"), hist: "f1800" }, // varying w: min_w / max_w ≠ now_w
  R05: { leaves: all("ok"), hist: "f1800", wide: true }, // server tail wider than 90 s → client trim still applies
  R06: { leaves: { ...all("ok"), power_w: "never" }, hist: "empty" },
  // branch-only (Q2): half-failure states a single response cannot express → all-empty
  N10: { leaves: all("ok"), badjson: true, half: true },
  N15: { leaves: all("ok"), old404: true, half: true },
};
const GOLD_IDS = Object.keys(SC).filter((k) => !SC[k].half);
const J = (status, o) => ({ status, text: JSON.stringify(o) });
function snapBody(sc) {
  const leaves = {}, stale = {}, ld = [];
  for (const l of LV) { const s = sc.leaves[l]; leaves[l] = s === "ok" ? VAL[l] : s === "str" ? String(VAL[l]) : null; if (s === "link") ld.push(l); if (Array.isArray(s)) stale[l] = s[1]; }
  leaves.energy_kwh = leaves.energy_wh === null ? null : 1234.567;
  return { leaves, stale, link_down: ld, mqtt_down_for_s: sc.down ?? null, as_of_t: T1 + 0.4 };
}
function histBody(s, sc, w) { const ws = s.map((x) => x[1]); return { window_s: w, samples: s, min_w: Math.min(...ws), max_w: Math.max(...ws), now_w: sc.nowNull ? null : ws[ws.length - 1] }; }
function answer(u, sc) {
  if (sc.top === "net") throw new TypeError("fetch failed");
  if (sc.top === 401) return J(401, { detail: "Invalid token" });
  if (sc.top === 500) return J(500, { detail: "Internal Server Error" });
  const p = u.pathname;
  const s = sc.hist === "empty" ? [] : series(sc.hist);
  if (p === "/telemetry/mystique/power/history") return s.length ? J(200, histBody(s, sc, 3600)) : J(503, { detail: "no power_w history yet" });
  if (p === "/telemetry/mystique/snapshot") return sc.badjson ? { status: 200, text: "<html>proxy</html>" } : sc.old404 ? J(404, { detail: "Not Found" }) : J(200, snapBody(sc));
  if (p === "/telemetry/mystique/power/recent") {
    if (sc.old404) return J(404, { detail: "Not Found" });
    if (sc.badjson) return { status: 200, text: "<html>proxy</html>" };
    const raw = u.searchParams.get("window_s");
    const w = raw === null ? 90 : Number(raw);
    if (!Number.isInteger(w) || w < 10 || w > 3600) return J(422, { detail: "window_s out of range" });
    const tail = !s.length ? [] : sc.wide ? s : s.filter((x) => x[0] >= s[s.length - 1][0] - w);
    return J(200, { snapshot: snapBody(sc), history: tail.length ? histBody(tail, sc, w) : null, unavailable: tail.length ? {} : { history: "no power_w history yet" }, window_s: w, as_of_t: T1 + 0.4 });
  }
  return J(404, { detail: "Not Found" });
}

let calls = [], cur = {};
const realFetch = globalThis.fetch;
globalThis.fetch = async (url) => { const u = new URL(String(url)); calls.push(u.pathname + u.search); const a = answer(u, cur); return new Response(a.text, { status: a.status, headers: { "content-type": "application/json" } }); };
const ts = (await import("typescript")).default;
const tmp = fs.mkdtempSync(path.join(root, "scripts", ".tmp-nlr-"));
let G = null;
try {
  const src = read("lib/magneto.ts").replace(/from "@\/lib\/([\w-]+\.mjs)"/g, (_, f) => `from ${JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href)}`);
  fs.writeFileSync(path.join(tmp, "magneto.mjs"), ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020 } }).outputText);
  G = await import(pathToFileURL(path.join(tmp, "magneto.mjs")).href);
} catch (e) { assert(false, `load lib/magneto.ts failed: ${e && e.message}`); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
const run = async (id) => { cur = SC[id]; calls = []; try { return await G.fetchNearLimitInput(); } catch (e) { return { thrown: String(e) }; } };

const GOLD_PATH = "scripts/fixtures/nearlimit-recent-golden.json";
if (process.env.GEN === "1") {
  const cases = {};
  for (const id of GOLD_IDS) { const out = await run(id); cases[id] = { out, text: txt(out) }; }
  fs.writeFileSync(path.join(root, GOLD_PATH), JSON.stringify({ _source: "magneto-web 2599d90 real fetchNearLimitInput() + lib/nearlimit.mjs text (GEN=1, v1.22)", cases }, null, 1) + "\n");
  console.log("GEN wrote " + GOLD_PATH + " sha256 " + sha(read(GOLD_PATH)));
  process.exit(0);
}

// --- G: frozen golden (recorded on main 2599d90) ---
const RAW = read(GOLD_PATH);
let GOLD = { cases: {} };
try { GOLD = JSON.parse(RAW); } catch { assert(false, `G1 ${GOLD_PATH} missing / not JSON`); }
eq(sha(RAW), "b3e80fddd4818db34be4a58aa5ea484d43e549d2481f01f07d93608a63b336f8", "G1 frozen near-limit golden byte-identical to the 2599d90 recording");
eq(Object.keys(GOLD.cases || {}).join(","), GOLD_IDS.join(","), "G1 golden covers every non-half state");
const ONE = JSON.stringify(["/telemetry/mystique/power/recent?window_s=90"]);
for (const id of GOLD_IDS) {
  const out = await run(id);
  const g = (GOLD.cases || {})[id] || {};
  eq(JSON.stringify(out), JSON.stringify(g.out), `G2 ${id} /api/near-limit output byte-identical to 2599d90`);
  eq(txt(out), g.text, `G3 ${id} banner text identical`);
  eq(JSON.stringify(calls), ONE, `R1 ${id} exactly 1 upstream request (/power/recent?window_s=90)`);
}
assert(/^Near limit 3\.3 kW of 3\.45 kVA/.test((GOLD.cases.N01 || {}).text || ""), "G3 N01 golden warns 'Near limit 3.3 kW of 3.45 kVA'");
assert(((GOLD.cases.N02 || {}).text) === "", "G3 N02 stale power never warns");
const N11g = (GOLD.cases.N11 || {}).out || {};
assert(N11g.power_ok === true && N11g.now_w === null && Array.isArray(N11g.samples) && N11g.samples.length === 0, "G3 N11 history empty → now_w null, samples []");

// --- H: half-failure states (Q2) → all-empty, no warning, no fallback ---
const NONE = JSON.stringify({ power_ok: false, now_w: null, samples: [], v_ok: false, voltage_v: null, i_ok: false, current_a: null });
for (const id of ["N10", "N15"]) {
  const out = await run(id);
  eq(JSON.stringify(out), NONE, `H1 ${id} half-failure → all-empty`);
  eq(JSON.stringify(calls), ONE, `H2 ${id} exactly 1 request, no fallback`);
  eq(txt(out), "", `H3 ${id} no near-limit warning`);
}
globalThis.fetch = realFetch;

// --- S: source wiring ---
const mag = read("lib/magneto.ts");
const i0 = mag.indexOf("export async function fetchNearLimitInput");
const nl = i0 < 0 ? "" : mag.slice(i0, mag.indexOf("\n}\n", i0));
assert(/POWER_RECENT_PATH\s*=\s*"\/telemetry\/mystique\/power\/recent"/.test(mag) && /window_s=\$\{NEAR_WINDOW_S\}/.test(nl), "S1 one /power/recent read, window from NEAR_WINDOW_S (Q1)");
assert(!/power\/history|MYSTIQUE_SNAPSHOT_PATH|Promise\.all/.test(nl), "S2 inline /power/history read + snapshot pair deleted (Q3)");
assert(!/\bsnapshotLeaves\b/.test(mag), "S2 snapshotLeaves removed (only caller gone)");
assert(/export async function fetchMystiquePowerHistory/.test(mag) && /fetchMystiquePowerHistory\(\)/.test(read("app/page.tsx")), "S3 fetchMystiquePowerHistory kept for the chart");
assert(!/setInterval|setTimeout|magneto-refresh|addEventListener/.test(nl), "S4 no timer / magneto-refresh hook in fetchNearLimitInput");
eq(sha(read("lib/nearlimit.mjs")), "30f257ca8c7fff7580ac09ce98521c4ef83d2053719cc37cf2e2d8037ac19dca", "S5 lib/nearlimit.mjs byte-identical to 2599d90");
eq(sha(read("app/api/near-limit/route.ts")), "e96eb151a33631f1b5a4238ebdaed098e94411517c875bb8299e94b7ea4769c1", "S5 app/api/near-limit/route.ts byte-identical");
eq(sha(read("app/offline-banner.tsx")), "2b91329843f4c3975845f5d7960bfcc5c04b8de8ffd6a75ad80d4404a1e7dbbe", "S5 app/offline-banner.tsx byte-identical (v1.25: + publishNear effect, controllers untouched)");
eq(sha(read("package-lock.json")), "39fcc3b72f738387a2acd1ede4deff6c4056e4aff39274bd6f40f6ab7e437e43", "S6 lock pinned to v1.47 (next 15.5.28, postcss 8.5.32; no new deps)");
const pkg = JSON.parse(read("package.json") || "{}");
eq(pkg.version, "0.18.0", "S6 package stays 0.12.0");
eq(JSON.stringify([pkg.dependencies, pkg.devDependencies]), JSON.stringify([{ next: "^15.0.0", react: "^19.0.0", "react-dom": "^19.0.0" }, { "@types/node": "^22.0.0", "@types/react": "^19.0.0", "@types/react-dom": "^19.0.0", typescript: "^5.6.0" }]), "S6 no new deps");
const page = read("app/page.tsx");
assert(page.includes('title: "Magneto — v0.18.0"') && page.includes("Magneto — v0.18.0") && page.includes("web v0.18.0)"), "S7 titles v1.55");

if (fails.length) { for (const f of fails) console.log("FAIL", f); console.log(`check-nearlimit-recent: ${fails.length} of ${n} asserts FAILED`); process.exit(1); }
console.log(`check-nearlimit-recent: ${n} asserts OK`);
