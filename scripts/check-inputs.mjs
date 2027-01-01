#!/usr/bin/env node
/**
 * CI: v0.93 read-only Sentinel inputs line (K1–K9 + manual/auto). Wiring + REAL lib/inputs.mjs model
 * (mode never invented, 503 → —, Sabretooth offline / link down → greyed last known, no age logic,
 * never red, input-state wording) + cadence on the REAL controller with a fake clock: own 5 s chain,
 * never the 12 s tick, paused while hidden. Failures are collected (named FAIL lines), never a crash.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
let n = 0;
const fails = [];
function assert(cond, msg) {
  n++;
  if (!cond) {
    fails.push(msg);
    console.error("FAIL:", msg);
  }
}
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");

// --- Wiring ---
const page = read("app/page.tsx");
const lib = read("lib/inputs.mjs");
const comp = read("app/sentinel-inputs-line.tsx");
const route = read("app/api/inputs/route.ts");
const mag = read("lib/magneto.ts");
const ar = read("app/auto-refresh.tsx");
const pkg = JSON.parse(read("package.json") || "{}");
assert(/Magneto — v0\.38\.0/.test(page) && page.includes("web v0.38.0"), "title v1.55");
assert(pkg.version === "0.38.0", "package version unchanged 0.12.0");
assert(lib.length > 0, "lib/inputs.mjs exists");
assert(/<MgGroup label="Sentinel"[^>]*>\s*(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?<SentinelInputsLine \/>\s*(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?(?:<SentinelLoadshedLine \/>\s*)?(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?(?:<SentinelLoadshedSummaryLine \/>\s*)?(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?(?:<SentinelLoadshedTableDisclosure \/>\s*)?(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?(?:<SentinelLoadshedActiveDisclosure \/>\s*)?(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?(?:<SentinelLoadshedTriggerDisclosure \/>\s*)?(?:\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*)?<div className="mg-grid">/.test(page), "inputs line at the top of the Sentinel group");
assert(/createInputsController\(\{[\s\S]*?fetch\("\/api\/inputs"/.test(comp), "component runs the inputs controller on /api/inputs");
assert(/fetchSentinelInputs\(\)/.test(route) && /export async function GET\(\)/.test(route) && !/POST|PUT|PATCH|DELETE/.test(route), "/api/inputs is GET-only and proxies fetchSentinelInputs");
const fsi = mag.slice(mag.indexOf("export async function fetchSentinelInputs"));
assert(fsi.length > 0 && fsi.includes("bearerFetch(INPUTS_BATCH_PATH)") && mag.includes('export const INPUTS_BATCH_PATH = "/telemetry/sabretooth/sentinel/inputs";') && !/sentinel\/\$\{n\}/.test(fsi), "v1.08: batch route only (no 12-call fan-out)");
assert(/const INPUT_LEAVES = \["k1", "k2", "k3", "k4", "k5", "k6", "k7", "k8", "k9", "manual", "auto"\] as const;/.test(mag), "exactly k1..k9 + manual + auto (no kb / d / id1 / cmd-230v)");
assert(!/relay\//.test(fsi + comp + route + lib.replace(/^\s*\/\/.*$/gm, "")), "never relay/{nn}/state");
assert(/if \(code === 504\) link_down\.push\(n\);/.test(mag), "504 → link_down (last known kept)");
assert(!/inputs|Inputs/.test(ar) && !/router\.refresh|auto-refresh|magneto-refresh/.test(comp + lib), "never hooks the 12 s tick / magneto-refresh");
// v1.11: the 12 s render's raw K1–K9 cards now come from the one Sentinel snapshot (not from /inputs)
assert(["k1", "k2", "k3", "k4", "k5", "k6", "k7", "k8", "k9"].every((k) => page.includes(`snapshot.then((s) => s.leaves["${k}"])`)) && !page.includes("fetchSentinelInputs"), "12 s render takes its raw K cards from the snapshot, never from /inputs");

let M = null;
try { M = await import(pathToFileURL(path.join(root, "lib/inputs.mjs")).href); } catch {}
// --- Model (real code) ---
const has = !!(M && M.stepInputs && M.buildInputsLine && M.deriveMode);
assert(has, "model loads");
const st = (inp, prev = null) => (has ? M.stepInputs(prev, inp) : null);
const line = (s) => (has ? M.buildInputsLine(s) : { text: "", tokens: [], greyed: false, mode: null });
const ON9 = { k1: "ON", k2: "OFF", k3: "ON", k4: "OFF", k5: "OFF", k6: "OFF", k7: "OFF", k8: "OFF", k9: "ON" };
const inp = (extra = {}, leaves = {}) => ({ ok: true, status: "online", status_link_down: false, link_down: [], leaves: { ...ON9, manual: "ON", auto: "OFF", ...leaves }, ...extra });
const L0 = line(st(inp()));
assert(L0.text === "Inputs K1 on · K2 off · K3 on · K4 off · K5 off · K6 off · K7 off · K8 off · K9 on   manual on · auto off → manual", "all 9 K mapped in order + manual: " + JSON.stringify(L0.text));
assert(!L0.greyed, "online → not greyed");
assert(has && M.deriveMode("ON", "OFF") === "manual", "manual ON + auto OFF → manual");
assert(has && M.deriveMode("OFF", "ON") === "auto", "auto ON + manual OFF → auto");
assert(has && M.deriveMode("ON", "ON") === "unknown", "both ON → unknown (never pick)");
assert(has && M.deriveMode("OFF", "OFF") === "unknown", "both OFF → unknown (never pick)");
assert(has && M.deriveMode(null, "ON") === "—" && M.deriveMode("ON", "x") === "—", "missing / junk → —");
assert(line(st(inp({}, { manual: "ON", auto: "ON" }))).text.endsWith("manual on · auto on → unknown"), "both ON line shows unknown");
const modeTok = line(st(inp({}, { manual: "OFF", auto: "OFF" }))).tokens.at(-1);
assert(!!modeTok && modeTok.text === " → unknown" && modeTok.on === null, "unknown mode is muted");
assert(line(st(inp({}, { k4: null }))).text.includes("K4 —"), "503 leaf → K4 —");
assert(!line(st(inp({}, { k4: null }))).text.includes("K4 off"), "503 is never shown as off");
assert(line(st(inp({}, { k5: "closed" }))).text.includes("K5 —"), "junk payload → —");
const off = line(st(inp({ status: "offline" })));
assert(off.greyed && off.text.endsWith(" · Sabretooth offline, last known") && off.text.includes("K1 on"), "Sabretooth offline → greyed, last known values");
const prev = st(inp());
const ld = line(st(inp({ status: null, status_link_down: true, link_down: ["k1", "k2", "k3", "k4", "k5", "k6", "k7", "k8", "k9", "manual", "auto"] }, Object.fromEntries(Object.keys({ ...ON9, manual: 1, auto: 1 }).map((k) => [k, null]))), prev));
assert(ld.greyed && ld.text.includes("K1 on") && ld.text.includes("K9 on") && ld.text.endsWith(" · link down, last known"), "link down (504) → last known values kept, greyed: " + JSON.stringify(ld.text));
const un = line(st({ ok: false }));
assert(un.text === "inputs unavailable" && !un.greyed, "401 / error → inputs unavailable");
assert(line(st(inp(), st({ ok: false }))).text.startsWith("Inputs K1 on"), "recovers after unavailable");
const old = line(st(inp({ updated_at: Date.now() / 1000 - 7200, age_s: 7200 })));
assert(!old.greyed && old.text === L0.text, "2 h-old retained values render normally while online (no age / TTL)");
assert(!/\bage\b|ttl|Date\.now|_s\b.*>/i.test(lib.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")), "model has no age / TTL logic");
const colors = has ? L0.tokens.map((t) => M.tokenColor(t)) : [];
assert(colors.length > 0 && colors.every((c) => c === M.C_ON || c === M.C_MUTED), "only plain / muted colours");
assert(has && M.tokenColor({ on: false }) === M.C_MUTED && M.tokenColor({ on: true }) === M.C_ON, "on plain, off muted");
assert(!/#ef4444|#f0a8a8|#f0d78c|C_RED|C_AMBER|"red"|amber/i.test(lib.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "")), "never red / amber");
assert(!/closed|contactor|relay|coil/i.test(L0.text + off.text + ld.text), "wording is input state (no closed / relay / coil)");
assert(!/relay\/|\/set\b|ENABLE_RELAYS|method:\s*"(POST|PUT|PATCH|DELETE)"|publish\(/i.test(lib.replace(/^\s*\/\/.*$/gm, "")), "display only: no relay, no /set, no ENABLE_RELAYS, no writes, no publish");

assert(has && M.INPUTS_POLL_MS === 5000, "own 5 s chain");

// --- Cadence (REAL createInputsController, fake clock) ---
function fakeClock() {
  let now = 0;
  let seq = 0;
  const q = new Map();
  return {
    now: () => now,
    setTimeoutFn: (fn, ms) => { const id = ++seq; q.set(id, { fn, at: now + ms }); return id; },
    clearTimeoutFn: (id) => { q.delete(id); },
    async advance(ms) {
      const end = now + ms;
      for (;;) {
        let next = null;
        for (const [id, e] of q) if (e.at <= end && (!next || e.at < next[1].at)) next = [id, e];
        if (!next) break;
        q.delete(next[0]);
        now = next[1].at;
        await next[1].fn();
        for (let k = 0; k < 10; k++) await Promise.resolve();
      }
      now = end;
    },
  };
}
const flushQ = async () => { for (let k = 0; k < 20; k++) await Promise.resolve(); };
if (M && M.createInputsController) {
  const clk = fakeClock();
  const ls = [];
  const doc = { hidden: false, addEventListener(_, f) { ls.push(f); }, removeEventListener(_, f) { const k = ls.indexOf(f); if (k >= 0) ls.splice(k, 1); } };
  const fireVis = async () => { for (const f of ls.slice()) f(); await flushQ(); };
  const at = [];
  let cur = inp();
  let last = null;
  const c = M.createInputsController({
    fetchFn: async () => { at.push(clk.now()); return cur; },
    onLine: (l) => { last = l; },
    doc, setTimeoutFn: clk.setTimeoutFn, clearTimeoutFn: clk.clearTimeoutFn,
  });
  await c.start();
  assert(at.join() === "0" && !!last && last.text.startsWith("Inputs K1 on"), "cadence: fetch + render at start");
  await clk.advance(5_000);
  assert(at.join() === "0,5000", "cadence: fetch at 5 s: " + at.join());
  await clk.advance(5_000);
  assert(at.join() === "0,5000,10000", "cadence: fetch at 10 s: " + at.join());
  await clk.advance(2_000);
  assert(at.length === 3, "cadence: nothing extra at the 12 s tick");
  await clk.advance(3_000);
  assert(at.join() === "0,5000,10000,15000", "cadence: 15 s");
  cur = inp({ status: "offline" });
  await clk.advance(5_000);
  assert(last && last.greyed, "cadence: offline on the next 5 s poll → greyed");
  doc.hidden = true;
  await fireVis();
  const h0 = at.length;
  await clk.advance(60_000);
  assert(at.length === h0, "cadence: paused while hidden");
  doc.hidden = false;
  await fireVis();
  assert(at.length === h0 + 1, "cadence: exactly one fetch on visible");
  const tv = clk.now();
  await clk.advance(5_000);
  assert(at.length === h0 + 2 && at.at(-1) === tv + 5_000, "cadence: chain resumes 5 s after visible");
  c.stop();
  await clk.advance(30_000);
  assert(at.length === h0 + 2, "cadence: stop ends the chain");
  {
    const c2 = fakeClock();
    const d2 = { hidden: false, addEventListener() {}, removeEventListener() {} };
    const at2 = [];
    let release;
    const ctl = M.createInputsController({
      fetchFn: () => { at2.push(c2.now()); return at2.length === 2 ? new Promise((r) => { release = () => r(inp()); }) : Promise.resolve(inp()); },
      onLine: () => {},
      doc: d2, setTimeoutFn: c2.setTimeoutFn, clearTimeoutFn: c2.clearTimeoutFn,
    });
    await ctl.start();
    const tick = c2.advance(5_000);
    await flushQ();
    d2.hidden = true;
    release();
    await tick;
    await c2.advance(60_000);
    assert(at2.length === 2, "cadence: hidden during an in-flight fetch → no further polls");
    ctl.stop();
  }
  {
    const c3 = fakeClock();
    const lines = [];
    let slow;
    let k3 = 0;
    const ctl = M.createInputsController({
      fetchFn: () => { k3++; return k3 === 1 ? new Promise((r) => { slow = () => r(inp()); }) : Promise.resolve({ ok: false }); },
      onLine: (l) => lines.push(l.text),
      setTimeoutFn: c3.setTimeoutFn, clearTimeoutFn: c3.clearTimeoutFn,
    });
    void ctl.start();
    await flushQ();
    await ctl.refresh();
    slow();
    await flushQ();
    assert(lines.join("|") === "inputs unavailable", "cadence: older reply dropped: " + lines.join("|"));
    ctl.stop();
  }
} else {
  assert(false, "cadence: inputs controller exists");
  // Main: the only Sentinel refresh is the 12 s server render — no 5 s chain. Measured from source.
  const m = ar.match(/AUTO_REFRESH_MS = ([\d_]+)/);
  const ms = m ? Number(m[1].replace(/_/g, "")) : NaN;
  assert(ms === 5000, "cadence: Sentinel inputs refresh every 5 s (main: only the " + ms + " ms render)");
}

if (fails.length) {
  console.error(`check-inputs: ${fails.length} of ${n} FAIL`);
  process.exit(1);
}
console.log(`OK check-inputs.mjs (${n} asserts)`);
