#!/usr/bin/env node
/**
 * CI (v1.51): read-only leaf-age card. REAL lib/leaves-age.mjs model + controller with a fake clock, fixture
 * bodies recorded from the REAL magneto-api 0.112.0 app/leaf_health.py (leaves_age_body @ 07f85e40, fake clocks
 * from the v1.51 paper §7.2, UTC), sha-pinned. Static guards: GET-only proxy, token server-side, no controls, no
 * style element, no spread, no topic strings, placement. Failures are collected (FAIL lines), never a crash.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0; const fails = [];
function assert(c, m) { n++; if (!c) { fails.push(m); console.error("FAIL:", m); } }
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const lf = (s) => s.replace(/\r\n/g, "\n");
const sha = (s) => crypto.createHash("sha256").update(lf(s)).digest("hex");
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
const tryRun = (f) => { try { return f(); } catch { return undefined; } };
let M = {};
try { M = await import(pathToFileURL(path.join(root, "lib/leaves-age.mjs")).href); } catch { M = {}; }
let LH = {};
try { LH = await import(pathToFileURL(path.join(root, "lib/link-health.mjs")).href); } catch { LH = {}; }
const has = typeof M.normalizeLeavesAge === "function" && typeof M.stepLeavesAge === "function" &&
  typeof M.buildLeavesAgeCard === "function" && typeof M.createLeavesAgeController === "function" && typeof M.pickLeavesAge === "function";
assert(has && M.LEAVES_AGE_POLL_MS === 30000 && M.KEEP_FAILS === 3, "T0 lib/leaves-age.mjs exports normalize/pick/step/build/controller, LEAVES_AGE_POLL_MS 30000, KEEP_FAILS 3");

// ---- fixtures (api 0.112.0 @ 07f85e40), sha-pinned ----
const FIX = {
  "normal": "dc0d41a62027d0c7d29071c4a423d9dfa853b7e524136f8c1e48ce60ad53bb95",
  "restart": "186e7b9d748fac057ab5745faf85218653719c3b876ad6a8a83efc6808114d88",
  "linkdown": "1e5987b05f01ff1e6a95d09fc14e83f81d9b79708b2457a581d60db122aba5a1",
  "quiet-day": "b9a91524e4af4544f60e14a5e83b2b56226295430491004d162afb282cce1a00",
  "apocalypse-heard": "d45451b0506da1ac86d81061f9bd812b28da6d22fe8cf960b564da9db186505a",
};
const B = {};
for (const [k, h] of Object.entries(FIX)) {
  const raw = read(`scripts/fixtures/leaves-age-bodies/${k}.json`);
  assert(raw.length > 0 && sha(raw) === h, `F0 fixture ${k}.json sha-pinned`);
  B[k] = tryRun(() => JSON.parse(raw)) || {};
}
const clone = (o) => JSON.parse(JSON.stringify(o));
const norm = (b) => (has ? M.normalizeLeavesAge(b) : { ok: false });
const okB = (b) => ({ ok: true, body: b }); // the /api/leaves-age ok shape
const step = (prev, input) => (has ? M.stepLeavesAge(prev, input) : null);
const card = (b) => { const x = has ? tryRun(() => M.buildLeavesAgeCard(M.stepLeavesAge(null, okB(b)))) : null; return x && !x.empty ? x : null; };
const rowsT = (c) => c.rows.flatMap((r) => [r.label, r.text, r.note || ""]).concat(c.periodic ? [c.periodic.label, c.periodic.text] : []);
const text = (c) => (c ? [c.title, c.word, c.sub, c.marker || "", ...rowsT(c), c.api, c.footer, c.error || "", c.tooltip, c.aria].join(" | ") : "");
const T = (b) => text(card(b));
const row = (c, label) => (c ? c.rows.find((r) => r.label === label) : undefined);
const E_BAD = "leaf ages unavailable (bad payload)";

// ---- N1-N8 normalize ----
const good = norm(B["normal"]);
assert(good.ok === true && good.devices?.sabretooth?.heard === 16 && good.devices?.sabretooth?.leaves === 43 && good.devices?.mystique?.heard === 5, "N1 good body → ok (16/43, 5/5)");
const noDev = clone(B["normal"]); tryRun(() => delete noDev.devices.apocalypse);
assert(norm(noDev)?.error === E_BAD, "N2 missing devices.apocalypse → bad payload");
assert(norm({ ...clone(B["normal"]), schema_version: 2 })?.error === "leaf ages: unsupported schema", "N3 schema_version 2 → unsupported schema");
const nanA = clone(B["normal"]); tryRun(() => { nanA.devices.mystique.newest_age_s = NaN; });
const strA = clone(B["normal"]); tryRun(() => { strA.leaves[0].age_s = "5"; });
const negA = clone(B["normal"]); tryRun(() => { negA.devices.sabretooth.oldest_age_s = -1; });
assert(norm(nanA)?.error === E_BAD && norm(strA)?.error === E_BAD && norm(negA)?.error === E_BAD && norm(null)?.ok === false && norm([])?.ok === false, "N4 NaN / string / negative age, null, array → bad payload");
const extra = clone(B["normal"]); extra.devices.sentinel = { leaves: 9, heard_live: 9, newest_age_s: 1, oldest_age_s: 2 }; extra.future = 1;
assert(norm(extra)?.ok === true && T(extra) === T(B["normal"]), "N5 extra device key / unknown keys ignored");
const noPer = clone(B["normal"]); noPer.leaves = noPer.leaves.filter((l) => l.device !== "sabretooth" || !["status", "dht/temperature", "dht/humidity"].includes(l.leaf));
assert(card(noPer)?.periodic?.text === "status no data yet · temp no data yet · RH no data yet", "N6 leaves[] without the periodic leaves → no data yet");
const over = clone(B["normal"]); tryRun(() => { over.devices.mystique.heard_live = 6; });
const badStart = clone(B["normal"]); tryRun(() => { badStart.counter.start = "yesterday"; });
assert(norm(over)?.error === E_BAD && norm(badStart)?.error === E_BAD, "N7 heard_live > leaves or unparseable counter.start → bad payload");
const picked = has ? Object.keys(B).map((k) => tryRun(() => M.pickLeavesAge(B[k]))) : [];
const pj = JSON.stringify(picked);
const mag0 = read("lib/magneto.ts");
assert(has && picked.length === 5 && picked.every((p, i) => p && T(p) === T(B[Object.keys(B)[i]])) && !/"topic"|qe\/|newest_leaf|live_count|as_of_t/.test(pj) &&
  picked[0].leaves.length === 3 && step(null, okB({ schema_version: 1 }))?.error === E_BAD &&
  /const n = normalizeLeavesAge\(body\);\s*return n\.ok \? \{ ok: true, body: pickLeavesAge\(body\) \} : n;/.test(mag0),
  "N8 server sends only consumed fields (no topic / newest_leaf); client re-validates the ok body");

// ---- L-S1 to L-S9 states ----
let c = card(B["normal"]);
assert(c && c.stateKey === "ok" && c.tone === "num" && c.marker === null && row(c, "Mystique")?.text === "5/5 live · newest 2 s · oldest 9 s" &&
  row(c, "Sabretooth")?.text === "16/43 live · newest 3 s · oldest 10 min" && row(c, "Sabretooth")?.note === "27 quiet" &&
  c.periodic?.text === "status 12 s · temp 3 s · RH 3 s" && c.api === "up", "L-S1 full: device rows, 27 quiet, periodic sub-row, API up");
c = card(B["restart"]);
assert(c && c.stateKey === "ok" && c.error === null && row(c, "Mystique")?.text === "0/5 live · no data yet" && row(c, "Sabretooth")?.text === "0/43 live · no data yet" &&
  row(c, "Mystique")?.grey === true && c.periodic?.grey === true && c.word === "0/49", "L-S2 after restart: every row no data yet (grey), data-state ok, no error");
assert(row(card(B["normal"]), "Apocalypse")?.text === "1 leaf · no data yet" && row(card(B["apocalypse-heard"]), "Apocalypse")?.text === "1 leaf · 4 min" &&
  row(card(B["apocalypse-heard"]), "Apocalypse")?.grey === false, "L-S3 Apocalypse null → 1 leaf · no data yet; heard → 1 leaf · 4 min");
c = card(B["linkdown"]);
assert(c && c.stateKey === "ok-stale" && c.tone === "grey" && c.marker === "STALE · API broker link down 40 s" && c.apiDown && c.api === "down 40 s · ages keep counting" &&
  row(c, "Mystique")?.text === "5/5 live · newest 2 s · oldest 9 s", "L-S4 link down → STALE marker, word grey, ages kept");
c = card(B["quiet-day"]);
assert(c && c.stateKey === "ok" && c.tone === "num" && row(c, "Sabretooth")?.text === "16/43 live · newest 3 s · oldest 5 h 12 min" && row(c, "Sabretooth")?.grey === false, "L-S5 quiet day: oldest 5 h 12 min, neutral");
assert(card(B["normal"])?.word === "21/49" && card(B["apocalypse-heard"])?.word === "22/49" && card(B["normal"])?.sub === "leaves heard live since 00:06", "L-S6 totals: sum heard_live / sum leaves, since counter.start");
assert(card(B["normal"])?.footer === "memory only · since 00:06 · as of 00:16" && card(B["quiet-day"])?.footer === "memory only · since 00:06 · as of 05:18", "L-S7 footer memory only · since · as of");
c = card(B["normal"]);
assert(c && c.tooltip.includes("Only live messages (retain=0) count; retained replays never do.") && c.tooltip.includes("A large age is not 'device down'.") &&
  c.tooltip.includes("Relay and sentinel leaves publish only when they change") && c.tooltip.includes("Counts reset when the API restarts."), "L-S8 tooltip carries the F12 text");
assert(c && c.aria.startsWith("Leaf ages · live only: 21/49 leaves heard live since 00:06") && c.aria.includes("Sabretooth 16/43 live") && c.aria.includes("API broker link up"), "L-S9 aria group text");

// ---- L-W wording ----
assert(has && M.TITLE === "Leaf ages · live only" && c && c.title === M.TITLE && M.NO_DATA === "no data yet", "L-W1 title and no data yet wording");
const big = clone(B["normal"]); tryRun(() => { big.devices.sabretooth.oldest_age_s = 1e7; big.devices.mystique.newest_age_s = 59.4; });
assert(row(card(big), "Sabretooth")?.text === "16/43 live · newest 3 s · oldest 2777 h 47 min" && row(card(big), "Mystique")?.text.includes("newest 59 s"), "L-W2 fmtDur wording for large / fractional ages");

// ---- L-C colours ----
const lib = read("lib/leaves-age.mjs");
const comp = read("app/leaves-age-card.tsx");
assert(lib.length > 0 && !/C_OFFLINE|C_ONLINE|#f0a8a8|#6ee7a8|#fbbf24|#f59e0b|#ef4444|red|amber/i.test(code(lib + comp)), "L-C1 no C_OFFLINE / alarm colour in lib or card");
const ages = [0, 9, 31, 600, 3600, 86400, 1e7];
const tones = ages.map((a) => { const b = clone(B["normal"]); tryRun(() => { b.devices.sabretooth.oldest_age_s = a; b.devices.sabretooth.newest_age_s = Math.min(a, 3); }); const x = card(b); return x ? x.tone + x.stateKey + x.rows.map((r) => r.grey).join() : "x"; });
assert(has && tones.every((t) => t === tones[0]) && M.toneColor("num") === LH.C_NUM && M.toneColor("grey") === LH.C_GREY, "L-C2 tone / state / greys identical for any age up to 1e7 s; colours from link-health");
assert(row(card(B["restart"]), "Sabretooth")?.grey === true && row(card(B["normal"]), "Apocalypse")?.grey === true && row(card(B["normal"]), "Sabretooth")?.grey === false, "L-C3 null age → grey row");

// ---- L-E1 to L-E7 errors ----
const err = (input) => (has ? M.buildLeavesAgeCard(M.stepLeavesAge(null, input)) : null);
assert(err({ ok: false, code: 401, error: "whatever" })?.error === "unauthorized (check MAGNETO_API_TOKEN)" && err({ ok: false, code: 401, error: "x" })?.stateKey === "error", "L-E1 401 → exact UNAUTH text");
assert(err({ ok: false, code: 404, error: "leaf ages need magneto-api 0.112.0" })?.error === "leaf ages need magneto-api 0.112.0", "L-E2 404 → need magneto-api 0.112.0");
assert(err({ ok: false, code: 500, error: "leaf ages unavailable (HTTP 500)" })?.error === "leaf ages unavailable (HTTP 500)" &&
  err({ ok: false, code: 503, error: "leaf ages unavailable (HTTP 503)" })?.error === "leaf ages unavailable (HTTP 503)" &&
  err({ ok: false, code: 500, error: "leaf ages unavailable (HTTP 5000)" })?.error === "leaf ages unreachable", "L-E3 500/503 → unavailable (HTTP n); other text → unreachable");
assert(err({ ok: false, code: 200, error: E_BAD })?.error === E_BAD && err(okB("{not json"))?.error === E_BAD, "L-E4 bad JSON / bad payload");
assert(err({ ok: false, code: 200, error: "leaf ages: unsupported schema" })?.error === "leaf ages: unsupported schema", "L-E5 schema 2");
assert(err({ ok: false, code: 0, error: "leaf ages timeout" })?.error === "leaf ages timeout", "L-E6 timeout");
assert(err({ ok: false, code: 0, error: "leaf ages unreachable" })?.error === "leaf ages unreachable" && err(null)?.error === "leaf ages unreachable", "L-E7 unreachable / fetch threw");
for (const [id, input] of [["401", { ok: false, code: 401, error: "x" }], ["500", { ok: false, code: 500, error: "leaf ages unavailable (HTTP 500)" }],
  ["timeout", { ok: false, code: 0, error: "leaf ages timeout" }], ["bad", { ok: false, code: 200, error: E_BAD }]]) {
  let st = step(null, okB(B["normal"])); const seq = [];
  for (let i = 0; i < 4; i++) { st = step(st, input); seq.push(has ? M.buildLeavesAgeCard(st) : null); }
  assert(seq[0] && seq[0].greyed && seq[0].stateKey === "kept" && seq[0].word === "21/49" && / · last update 00:16$/.test(seq[0].error || "") &&
    seq[2].greyed && !seq[2].empty && seq[3].empty && !seq[3].greyed && seq[3].stateKey === "error" && !/last update/.test(seq[3].error || ""),
    `L-E keep-last-good ${id}: dimmed for 3 polls, error alone at 4`);
}
const planted = ["Bear" + "er", "PLANTED-FAKE-" + "0123456789"].join(" "); // fake, built so leak scans stay at 0
const e7 = err({ ok: false, code: 500, error: planted });
const e7b = has ? M.buildLeavesAgeCard(M.stepLeavesAge(step(null, okB(B["normal"])), { ok: false, code: 0, error: "MAGNETO_API_TOKEN is not set " + planted })) : null;
assert(e7 && e7.error === "leaf ages unreachable" && e7b && !/PLANTED|Bearer|MAGNETO_API_TOKEN is not set/.test(text(e7) + text(e7b)), "L-E8 planted token-looking error never shown");

// ---- K1-K4 controller (fake clock) ----
function fakeClock() {
  let t = 0; let id = 0; const q = new Map();
  return {
    setTimeoutFn: (f, ms) => { id++; q.set(id, { at: t + ms, f }); return id; },
    clearTimeoutFn: (i) => { q.delete(i); },
    async advance(ms) {
      const end = t + ms;
      for (;;) {
        let next = null;
        for (const [k, v] of q) if (v.at <= end && (!next || v.at < next[1].at)) next = [k, v];
        if (!next) break;
        q.delete(next[0]); t = next[1].at; await next[1].f(); await new Promise((r) => setImmediate(r));
      }
      t = end;
    },
    pending: () => q.size,
  };
}
function fakeDoc() {
  const ls = new Set();
  return { hidden: false, addEventListener: (_e, f) => ls.add(f), removeEventListener: (_e, f) => ls.delete(f), fire() { for (const f of ls) f(); }, count: () => ls.size };
}
if (has) {
  const clk = fakeClock(); const doc = fakeDoc(); let calls = 0; const cards = [];
  const ctrl = M.createLeavesAgeController({ fetchFn: async () => { calls++; return okB(B["normal"]); }, onCard: (x) => cards.push(x), doc, setTimeoutFn: clk.setTimeoutFn, clearTimeoutFn: clk.clearTimeoutFn });
  await ctrl.start();
  const c0 = calls;
  await clk.advance(29999); const c1 = calls;
  await clk.advance(1); const c2 = calls;
  await clk.advance(60000); const c3 = calls;
  assert(c0 === 1 && c1 === 1 && c2 === 2 && c3 === 4 && cards.length === 4 && cards[0].word === "21/49", "K1 1 fetch at start, then every 30 s");
  doc.hidden = true; doc.fire(); await clk.advance(120000); const h1 = calls;
  doc.hidden = false; doc.fire(); await new Promise((r) => setImmediate(r)); const h2 = calls;
  await clk.advance(30000); const h3 = calls;
  assert(h1 === 4 && h2 === 5 && h3 === 6, "K2 paused while hidden, 1 fetch on visible, then the 30 s chain again");
  ctrl.stop(); await clk.advance(120000);
  assert(calls === 6 && doc.count() === 0 && clk.pending() === 0, "K3 stop clears the timer and the listener");
  const clk3 = fakeClock(); let j = 0; const got3 = []; let rel3; const slow3 = new Promise((r) => { rel3 = r; });
  const doc3 = fakeDoc();
  const ctrl3 = M.createLeavesAgeController({
    fetchFn: async () => { j++; if (j === 1) { await slow3; return okB(B["restart"]); } return okB(B["normal"]); },
    onCard: (x) => got3.push(x.word), doc: doc3, setTimeoutFn: clk3.setTimeoutFn, clearTimeoutFn: clk3.clearTimeoutFn,
  });
  const s3 = ctrl3.start();
  await new Promise((r) => setImmediate(r));
  doc3.fire();
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  rel3(); await s3;
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  assert(got3.length === 1 && got3[0] === "21/49" && j === 2, "K4 out-of-order reply dropped (seq gate)");
  ctrl3.stop();
} else {
  for (const m of ["K1", "K2", "K3", "K4"]) assert(false, `${m} controller (module missing)`);
}

// ---- X1 hostile strings ----
const hx = clone(B["normal"]);
tryRun(() => { hx.devices.sabretooth.newest_leaf = "<script>alert(1)</script>"; hx.leaves[0].topic = "<img src=x onerror=alert(1)>"; hx.leaves[0].leaf = "<b>\u202ertl"; hx.as_of = "javascript:alert(1)"; });
const hy = clone(B["normal"]); tryRun(() => { hy.leaves.push({ device: "sabretooth", leaf: "x".repeat(5000), age_s: 1 }); });
const hxs = T(hx) + T(hy);
assert(card(hx) && card(hy) && !/[<>]|onerror|alert|script|javascript|\u202e|xxxxxxxx/i.test(hxs) && card(hx).footer === "memory only · since 00:06 · as of —", "X1 hostile strings never reach the card model (labels fixed, times parsed)");

// ---- L1-L9 static ----
const route = read("app/api/leaves-age/route.ts");
const mag = read("lib/magneto.ts");
const page = read("app/page.tsx");
const exportsR = route.match(/export\s+(async\s+)?(function|const)\s+(\w+)/g) || [];
assert(route.length > 0 && /export async function GET\(\)/.test(route) && exportsR.length === 2 && exportsR.some((e) => /const dynamic/.test(e)) &&
  !/\b(POST|PUT|PATCH|DELETE)\b/.test(code(route)) && /fetchLeavesAge\(\)/.test(route), "L1 /api/leaves-age exports only GET (+ dynamic)");
assert(/export const dynamic = "force-dynamic";/.test(route) && /"Cache-Control": "no-store"/.test(route), "L2 force-dynamic + Cache-Control no-store");
assert(comp.startsWith('"use client";') && !/@\/lib\/magneto["']/.test(comp) && !/MAGNETO_API_TOKEN|NEXT_PUBLIC|process\.env/.test(comp) && !/NEXT_PUBLIC|process\.env/.test(lib) &&
  /fetch\("\/api\/leaves-age", \{ cache: "no-store" \}\)/.test(comp) && comp.includes('data-leaves-age="1"'), "L3 client card: use client, no @/lib/magneto, no token / NEXT_PUBLIC, fetches /api/leaves-age");
assert(comp.length > 0 && !/<button|<input|<select|<a\s|onClick|onKey|role="switch"|tabIndex|method:|cursor:\s*"pointer"|:hover/i.test(code(comp + lib + route)), "L4 no control affordance / write method");
assert(comp.length > 0 && !/AutoRefresh|magneto-refresh|AUTO_REFRESH_MS|router\.refresh|setInterval/.test(code(comp + lib)), "L5 no 12 s tick / magneto-refresh hook");
assert(comp.length > 0 && !/<style/i.test(comp) && !/\{\s*\.\.\./.test(code(comp)), "L6 no <style> and no JSX spread in the card (S1/J1)");
const appFiles = [];
(function walk(d) { const full = path.join(root, d); if (!fs.existsSync(full)) return; for (const e of fs.readdirSync(full, { withFileTypes: true })) {
  const rel = path.join(d, e.name); if (e.isDirectory()) walk(rel); else if (/\.(tsx?|mjs|js)$/.test(e.name)) appFiles.push(rel); } })("app");
const libFiles = fs.readdirSync(path.join(root, "lib")).filter((f) => /\.(tsx?|mjs|js)$/.test(f)).map((f) => "lib/" + f);
assert(lib.length > 0 && ![...appFiles, ...libFiles].some((f) => /["'`]qe\//.test(read(f))), "L7 no qe/ topic string in app/** or lib/*");
const iH = page.indexOf("<h2 style={label}>FastAPI /health</h2>"), iL = page.indexOf("<LeavesAgeCard />"), iM = page.indexOf('<MgGroup label="Mystique"');
assert(iH > 0 && iL > iH && iM > iL && (page.match(/<LeavesAgeCard \/>/g) || []).length === 1 &&
  /<MgGroup label="Health"[\s\S]*?FastAPI \/health[\s\S]*?<\/section>\s*\{\/\*[^\n]*\*\/\}\s*<LeavesAgeCard \/>\s*\{\/\*[^\n]*\*\/\}\s*<StatePersistCard \/>\s*<\/div>\s*<\/MgGroup>/.test(page) &&
  /import LeavesAgeCard from "\.\/leaves-age-card";/.test(page), "L8 card placed in the Health group right after FastAPI /health");
const fl = mag.indexOf("export async function fetchLeavesAge"); const fls = fl >= 0 ? mag.slice(fl, fl + 1100) : "";
assert(mag.includes('const LEAVES_AGE_PATH = "/telemetry/leaves/age";') && fls.includes("bearerFetch(LEAVES_AGE_PATH)") &&
  fls.includes("leaf ages unavailable (HTTP ${res.status})") && !/e\.message|String\(e\)|detail/.test(code(fls)), "L9 server fetch: read route only, fixed error texts (no thrown message / API detail)");

// ---- V1 titles, W CI ----
assert(page.includes('title: "Magneto — v0.21.0"') && /<h1[\s\S]*?Magneto — v0\.21\.0/.test(page) && page.includes("web v0.21.0)") &&
  JSON.parse(read("package.json") || "{}").version === "0.21.0", "V1 titles v1.55 ×3, package 0.12.0");
assert(/- run: node scripts\/check-link-health\.mjs\n\s+- run: node scripts\/check-leaves-age\.mjs\n/.test(read(".github/workflows/ci.yml")), "W CI runs check-leaves-age after check-link-health");

console.log(`check-leaves-age: ${n - fails.length}/${n} passed`);
process.exit(fails.length ? 1 : 0);
