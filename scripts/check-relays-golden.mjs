#!/usr/bin/env node
/**
 * CI (v1.31): replay the SHARED relays golden (byte-identical cases with magneto-desktop v1.29
 * scripts/fixtures/relays-golden.json; only web_sha differs until desktop bumps its pin) on the REAL
 * lib/relays.mjs. The golden records the sha of the lib it was generated from, so any lib change
 * without regenerating (scripts/gen-relays-golden.mjs) and re-pinning fails here.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const GOLDEN_SHA = "6d5d765de2829691c899793a0b5b0f8e065a4bd66eb3b84ec48b9618b04a3e0b"; // v1.54: regenerated, only web_sha changed
let n = 0; const fails = [];
function assert(c, m) { n++; if (!c) { fails.push(m); console.error("FAIL:", m); } }
const J = (x) => JSON.stringify(x);
const raw = fs.readFileSync(path.join(root, "scripts/fixtures/relays-golden.json"));
const libRaw = fs.existsSync(path.join(root, "lib/relays.mjs")) ? fs.readFileSync(path.join(root, "lib/relays.mjs")) : Buffer.from("");
const h = (b) => crypto.createHash("sha256").update(b).digest("hex");
assert(h(raw) === GOLDEN_SHA, "G0 golden sha pinned");
const G = JSON.parse(raw);
assert(G.web_sha === h(libRaw), "G0 golden generated from this lib/relays.mjs (regenerate + re-pin on any lib change)");
let M = {};
try { M = await import(pathToFileURL(path.join(root, "lib/relays.mjs")).href); } catch { M = {}; }
for (const k of Object.keys(G.constants)) assert(J(M[k]) === J(G.constants[k]), "G1 constant " + k);
for (const [k, c] of Object.entries(G.cases)) {
  let ok = typeof M.normalizeRelays === "function";
  const norm = ok ? c.inputs.map((x) => (x && x.ok === false ? x : M.normalizeRelays(x))) : null;
  assert(ok && J(norm) === J(c.norm), "G2 normalised " + k);
  let s = ok ? M.createRelaysState() : null;
  if (ok) for (const x of norm) s = M.stepRelays(s, x);
  assert(ok && J(M.buildRelayCard(s, G.now)) === J(c.card), "G3 card " + k);
}
assert(typeof M.fmtAge === "function" && J(G.ages.map(([a]) => [a, M.fmtAge(a)])) === J(G.ages), "G4 ages");
// invoke table = desktop's Rust-result mapping onto THIS repo's fetcher results (lib/magneto.ts fetchSabretoothRelays)
// v1.54: the catch texts (timeout / unreachable) moved into lib/relays.mjs catchRelays, called by that catch.
const mag = fs.readFileSync(path.join(root, "lib/magneto.ts"), "utf8") + "\n" + (/catchRelays\(e, res !== undefined\)/.test(fs.readFileSync(path.join(root, "lib/magneto.ts"), "utf8")) ? libRaw.toString("utf8") : "");
for (const [inp, exp] of G.invoke) {
  if (exp && exp.ok === false) {
    const lit = exp.code === 0 ? exp.error : exp.code === 401 ? exp.error : "relay state unavailable (HTTP ${res.status})";
    assert(mag.includes(lit), "G5 web fetcher has the same result text: " + exp.error);
  } else assert(typeof M.normalizeRelays === "function" && J(M.normalizeRelays(inp.body)) === J(exp), "G5 200 body → normalizeRelays");
}
console.log(`check-relays-golden: ${n - fails.length}/${n} passed`);
process.exit(fails.length ? 1 : 0);
