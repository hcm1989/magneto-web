#!/usr/bin/env node
/**
 * CI (v1.51): read-only Sabretooth DHT 1 h / 24 h card. REAL lib/dht-stats.mjs model + controller with a fake
 * clock, fixture bodies recorded from the REAL magneto-api 0.112.0 app/leaf_health.py (DhtStats.on_sample /
 * .snapshot @ 07f85e40, fake clocks from the v1.51 paper §7.2, UTC), sha-pinned. C1: a 503 is `waiting` with
 * no values and no keep-last-good. Static guards as check-link-health. Failures are collected, never a crash.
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
try { M = await import(pathToFileURL(path.join(root, "lib/dht-stats.mjs")).href); } catch { M = {}; }
let LH = {};
try { LH = await import(pathToFileURL(path.join(root, "lib/link-health.mjs")).href); } catch { LH = {}; }
const has = typeof M.normalizeDhtStats === "function" && typeof M.stepDhtStats === "function" &&
  typeof M.buildDhtStatsCard === "function" && typeof M.createDhtStatsController === "function" && typeof M.pickDhtStats === "function";
assert(has && M.DHT_STATS_POLL_MS === 30000 && M.DHT_OLD_S === 30 && M.KEEP_FAILS === 3, "T0 lib/dht-stats.mjs exports, DHT_STATS_POLL_MS 30000, DHT_OLD_S 30, KEEP_FAILS 3");

// ---- fixtures (api 0.112.0 @ 07f85e40), sha-pinned ----
const FIX = {
  "complete": "4054d82b9f2206deb29268b3f01a133842cfe39cbbd21a669416e15b46893c96",
  "building": "92974bc0fbfa0ae14c787a16673379a59a854a72dbe51f1c9f4ec89857e94cfa",
  "truncated": "cfe73f312ba5d1a5445edcab40c031ed7c83212e86b0256ecdad2ecf83f08cc6",
  "empty-1h": "e8bed1356d8c22ddb7c017335baa287c6f3dba542b0ef45f0f3fac79f84b8986",
  "linkdown": "50a39332f3d836376b1c9eac02a3cf8d51a555349634424ecb2c23810cc77ab7",
  "no-humidity": "4013bff765b54e89796435fd39e6494b75795d3b7279186068d4852206b4e365",
  "age-30": "968e3dc6922242c7685bb71d372aede7490e04750a0d3bafaec7679299bee3a7",
  "age-31": "260db0cf1471cb630ecb5c44969391ebba17ef4ed73709b166d4f71a45ae0d14",
  "old": "93f5fc557a9676053c340b7cd6c5f0d93ed12531f5ad239e4b88a25316988032",
  "hot": "f5af9488cd3f2f164501c30358704879b6d33573651307d8721bd10bba740203",
  "cold": "08e872ce0637ceea2b54b45a211a7086b91c4b713719ee57fba4ab574f0bad21",
};
const B = {};
for (const [k, h] of Object.entries(FIX)) {
  const raw = read(`scripts/fixtures/dht-stats-bodies/${k}.json`);
  assert(raw.length > 0 && sha(raw) === h, `F0 fixture ${k}.json sha-pinned`);
  B[k] = tryRun(() => JSON.parse(raw)) || {};
}
const clone = (o) => JSON.parse(JSON.stringify(o));
const norm = (b) => (has ? M.normalizeDhtStats(b) : { ok: false });
const okB = (b) => ({ ok: true, body: b });
const W503 = { ok: false, code: 503, error: "no live dht samples yet" };
const step = (prev, input) => (has ? M.stepDhtStats(prev, input) : null);
const build = (st) => (has ? tryRun(() => M.buildDhtStatsCard(st)) : null);
const card = (b) => { const x = build(step(null, okB(b))); return x && !x.empty ? x : null; };
const text = (c) => (c ? [c.title, c.word, c.sub, c.marker || "", ...c.rows.flatMap((r) => [r.label, r.text, r.note || ""]), c.gap, c.heat, c.api,
  c.resolution, c.footer, c.message || "", c.error || "", c.tooltip, c.aria].join(" | ") : "");
const T = (b) => text(card(b));
const row = (c, label) => (c ? c.rows.find((r) => r.label === label) : undefined);
const E_BAD = "DHT stats unavailable (bad payload)";

// ---- N1-N8 normalize ----
const good = norm(B["complete"]);
assert(good.ok === true && good.temp === 22 && good.rh === 55 && good.windows?.["24h"]?.complete === true && good.windows?.["24h"]?.temperature_c?.samples === 8640, "N1 good body → ok");
const noW = clone(B["complete"]); tryRun(() => delete noW.windows["24h"]);
assert(norm(noW)?.error === E_BAD, "N2 missing windows[\"24h\"] → bad payload");
assert(norm({ ...clone(B["complete"]), schema_version: 2 })?.error === "DHT stats: unsupported schema", "N3 schema_version 2 → unsupported schema");
const nanT = clone(B["complete"]); tryRun(() => { nanT.last.temperature_c = "22"; });
const nanM = clone(B["complete"]); tryRun(() => { nanM.windows["1h"].humidity_pct.mean = NaN; });
const badAt = clone(B["complete"]); tryRun(() => { badAt.windows["1h"].temperature_c.min_at = "noon"; });
assert(norm(nanT)?.error === E_BAD && norm(nanM)?.error === E_BAD && norm(badAt)?.error === E_BAD && norm(null)?.ok === false && norm([])?.ok === false, "N4 string / NaN value, unparseable *_at, null, array → bad payload");
const extra = clone(B["complete"]); extra.future = { x: 1 }; tryRun(() => { extra.windows["1h"].new_field = 3; extra.windows["6h"] = {}; });
assert(norm(extra)?.ok === true && T(extra) === T(B["complete"]), "N5 extra unknown keys / windows ignored");
const holes = clone(B["complete"]); tryRun(() => { holes.windows["1h"].temperature_c.min = null; });
assert(norm(holes)?.error === E_BAD, "N6 samples > 0 with a null min → bad payload");
const noRing = clone(B["complete"]); tryRun(() => delete noRing.ring.truncated_24h);
assert(norm(noRing)?.error === E_BAD, "N7 missing ring.truncated_24h → bad payload");
const picked = has ? Object.keys(B).map((k) => tryRun(() => M.pickDhtStats(B[k]))) : [];
const mag0 = read("lib/magneto.ts");
assert(has && picked.length === 11 && picked.every((p, i) => p && T(p) === T(B[Object.keys(B)[i]])) && !/last_live_at|as_of_t|"last":\s*\d/.test(JSON.stringify(picked)) &&
  step(null, okB({ schema_version: 1 }))?.error === E_BAD &&
  /const n = normalizeDhtStats\(body\);\s*return n\.ok \? \{ ok: true, body: pickDhtStats\(body\) \} : n;/.test(mag0),
  "N8 server sends only consumed fields; client re-validates the ok body");

// ---- D-S1 to D-S10 states ----
let c = card(B["complete"]);
assert(c && c.stateKey === "ok" && c.tone === "num" && c.word === "22 °C · 55 %RH" && c.sub === "updated 8 s ago" && c.marker === null &&
  row(c, "24 h °C")?.text === "min 22 (1 Nov 04:06) · max 25 (1 Nov 03:06) · mean 23.5" && row(c, "24 h °C")?.note === null &&
  row(c, "1 h %RH")?.text === "min 54 · max 55 · mean 54.5" && c.footer === "memory only · since 1 Nov 00:06", "D-S1 complete: values, rows with °C times (day when not as_of day), %RH without times");
c = card(B["building"]);
assert(c && row(c, "24 h °C")?.note === "since 00:06, building 24 h" && row(c, "1 h °C")?.note === "since 00:06, building 1 h" && row(c, "1 h °C")?.text === "min 22 (00:06) · max 22 (00:06) · mean 22.0", "D-S2 building: since HH:MM, building 1 h / 24 h");
c = card(B["truncated"]);
assert(c && row(c, "24 h °C")?.note === "(memory cap reached)" && row(c, "24 h %RH")?.note === "(memory cap reached)" && c.tooltip.includes("Memory ring 100/100."), "D-S3 truncated → (memory cap reached); ring in tooltip");
c = card(B["empty-1h"]);
assert(c && row(c, "1 h °C")?.text === "no samples in this window" && row(c, "1 h °C")?.grey === true && row(c, "24 h °C")?.grey === false && c.gap === "1 h — · 24 h 10 s", "D-S4 samples:0 window → no samples in this window (grey); max_gap null → —");
c = card(B["linkdown"]);
assert(c && c.stateKey === "ok-stale" && c.tone === "grey" && c.marker === "STALE · API broker link down 40 s" && c.api === "down 40 s" && row(c, "1 h °C")?.text.startsWith("min 22"), "D-S5 link down → stale, rows kept");
const c30 = card(B["age-30"]), c31 = card(B["age-31"]);
assert(c30 && c30.stateKey === "ok" && c30.marker === null && c31 && c31.stateKey === "ok-stale" && c31.tone === "grey" && c31.marker === "STALE · no live sample for 31 s" &&
  card(B["empty-1h"])?.marker === "STALE · no live sample for 1 h 50 min" && card(B["old"])?.marker === "STALE · no live sample for 2 min",
  "D-S6 age 30 → not stale; 31 → STALE · no live sample for 31 s; 130 → 2 min");
c = card(B["no-humidity"]);
assert(c && c.word === "22 °C · — %RH" && row(c, "1 h %RH")?.text === "no samples in this window", "D-S7 null humidity → —");
// D-S8 (C1): 503 after good data → waiting, no values anywhere
const nums = /\d+(\.\d)?\s*(°C|%RH|%)|\b(22|50|55|23\.5|25)\b|min |max |mean /;
const waitOnly = (x) => x && x.stateKey === "waiting" && x.greyed === false && x.empty === true && x.word === "" && x.sub === "" && x.rows.length === 0 &&
  x.heat === "" && x.gap === "" && x.resolution === "" && x.message === "waiting for the first live DHT sample · last update 00:16" && x.error === null &&
  !nums.test([x.word, x.sub, x.heat, x.gap, x.aria, x.resolution, x.message].join(" | ")) && x.tooltip === M.TOOLTIP && x.aria === x.title + ": " + x.message;
let s8 = step(step(null, okB(B["building"])), W503);
assert(s8 && s8.data === null && s8.fails === 0 && waitOnly(build(s8)), "D-S8a 503 after good data → waiting, data null, no values, data-greyed 0");
let s8b = step(step(step(null, okB(B["building"])), { ok: false, code: 0, error: "DHT stats timeout" }), W503);
let s8c = step(step(step(step(null, okB(B["building"])), { ok: false, code: 401, error: "x" }), { ok: false, code: 500, error: "DHT stats unavailable (HTTP 500)" }), W503);
assert(s8b?.data === null && waitOnly(build(s8b)) && s8c?.data === null && waitOnly(build(s8c)), "D-S8b kept (1 and 2 W6 failures) → 503 → waiting, no values");
let s8d = step(s8, { ok: false, code: 401, error: "x" }); const c8d = build(s8d);
assert(c8d && c8d.empty && c8d.stateKey === "error" && c8d.error === "unauthorized (check MAGNETO_API_TOKEN)" && c8d.word === "" && c8d.rows.length === 0 && !nums.test([c8d.word, c8d.sub, c8d.heat, c8d.gap, c8d.aria, c8d.resolution, c8d.error].join(" | ")) && c8d.tooltip === M.TOOLTIP, "D-S8c 503 then 401 → error alone, no values come back");
const s9 = step(null, W503); const c9 = build(s9);
assert(c9 && c9.stateKey === "waiting" && c9.message === "waiting for the first live DHT sample" && c9.error === null && c9.greyed === false, "D-S9 fresh 503 → waiting (grey, not error), no last update");
const s9b = step(step(s9, W503), okB(B["building"]));
assert(build(s9b)?.stateKey === "ok" && build(step(step(s8, W503), W503))?.message === "waiting for the first live DHT sample · last update 00:16", "D-S10 waiting → good body → ok; repeated 503 keeps only the time");

// ---- D-C3 heat hint (n1, n3) ----
const HEAT_RE = /^24 h max (\d+(\.\d)?|—) °C · display only$/;
const hot = card(B["hot"]), cold = card(B["cold"]);
assert(hot && cold && hot.heat === "24 h max 49 °C · display only" && cold.heat === "24 h max 20 °C · display only" && HEAT_RE.test(hot.heat) && HEAT_RE.test(cold.heat) &&
  hot.tone === cold.tone && hot.stateKey === cold.stateKey && hot.greyed === cold.greyed && hot.heat.replace("49", "N") === cold.heat.replace("20", "N"), "D-C3 heat hint 20 °C vs 49 °C: same tone / state, only the number differs");
assert(!/teca|benj|nadinho|grok|47|headroom|trip/i.test(hot.heat + cold.heat + text(hot)), "D-C3b heat hint: no other number, no agent name, no trip context");
const nullMax = clone(B["building"]); tryRun(() => { const t = nullMax.windows["24h"].temperature_c; Object.assign(t, { samples: 0, min: null, min_at: null, max: null, max_at: null, mean: null }); });
const cn = card(nullMax);
assert(cn && cn.heat === "24 h max — °C · display only" && HEAT_RE.test(cn.heat) && row(cn, "24 h °C")?.text === "no samples in this window" && cn.tone === hot.tone && cn.stateKey === "ok", "D-C3c (n3) 24 h max null → 24 h max — °C · display only");
const lib = read("lib/dht-stats.mjs");
const comp = read("app/sabretooth-dht-stats-card.tsx");
assert(lib.length > 0 && !/C_OFFLINE|C_ONLINE|#f0a8a8|#6ee7a8|#fbbf24|#f59e0b|#ef4444|\bred\b|amber/i.test(code(lib + comp)) && M.toneColor("num") === LH.C_NUM && M.toneColor("grey") === LH.C_GREY, "D-C1 no alarm colour; colours from link-health");

// ---- D-W wording ----
assert(has && M.TITLE === "Sabretooth DHT · 1 h / 24 h" && card(B["building"])?.resolution === "DHT11 · 1 °C / 1 % steps · panel air at the sensor, not room" &&
  M.TOOLTIP.includes("A mean shown to 1 decimal is an average of whole-number readings, not extra precision") && M.TOOLTIP.includes("A DHT11 reading is the air at the sensor inside the panel, not room ambient"), "D-W1 resolution note and panel-air text");
const frac = clone(B["building"]); tryRun(() => { frac.last.temperature_c = 22.25; frac.windows["1h"].temperature_c.min = 21.5; });
assert(card(frac)?.word === "22.3 °C · 50 %RH" && row(card(frac), "1 h °C")?.text.startsWith("min 21.5 (") && card(B["complete"])?.tooltip.includes("%RH 24 h min at"), "D-W2 Number.isInteger ? x : toFixed(1); %RH times in tooltip");

// ---- D-E errors ----
const err = (input) => build(step(null, input));
assert(err({ ok: false, code: 401, error: "whatever" })?.error === "unauthorized (check MAGNETO_API_TOKEN)", "D-E1 401 → exact UNAUTH text");
assert(err({ ok: false, code: 404, error: "DHT stats need magneto-api 0.112.0" })?.error === "DHT stats need magneto-api 0.112.0", "D-E2 404 → need magneto-api 0.112.0");
assert(err({ ok: false, code: 500, error: "DHT stats unavailable (HTTP 500)" })?.error === "DHT stats unavailable (HTTP 500)" && err({ ok: false, code: 502, error: "<b>" })?.error === "DHT stats unreachable", "D-E3 500 → unavailable (HTTP n); other text → unreachable");
assert(err({ ok: false, code: 200, error: E_BAD })?.error === E_BAD && err(okB("{not json"))?.error === E_BAD, "D-E4 bad JSON / bad payload");
assert(err({ ok: false, code: 200, error: "DHT stats: unsupported schema" })?.error === "DHT stats: unsupported schema", "D-E5 schema 2");
assert(err({ ok: false, code: 0, error: "DHT stats timeout" })?.error === "DHT stats timeout", "D-E6 timeout");
assert(err({ ok: false, code: 0, error: "DHT stats unreachable" })?.error === "DHT stats unreachable" && err(null)?.error === "DHT stats unreachable", "D-E7 unreachable / fetch threw");
for (const [id, input] of [["401", { ok: false, code: 401, error: "x" }], ["500", { ok: false, code: 500, error: "DHT stats unavailable (HTTP 500)" }],
  ["timeout", { ok: false, code: 0, error: "DHT stats timeout" }], ["unreachable", { ok: false, code: 0, error: "DHT stats unreachable" }],
  ["bad", { ok: false, code: 200, error: E_BAD }], ["schema", { ok: false, code: 200, error: "DHT stats: unsupported schema" }]]) {
  let st = step(null, okB(B["building"])); const seq = [];
  for (let i = 0; i < 4; i++) { st = step(st, input); seq.push(build(st)); }
  assert(seq[0] && seq[0].greyed && seq[0].stateKey === "kept" && seq[0].word === "22 °C · 50 %RH" && / · last update 00:16$/.test(seq[0].error || "") &&
    seq[2].greyed && !seq[2].empty && seq[3].empty && !seq[3].greyed && seq[3].stateKey === "error" && !/last update/.test(seq[3].error || ""),
    `D-E keep-last-good ${id}: dimmed for 3 polls, error alone at 4`);
}
let e8 = step(null, okB(B["building"])); e8 = step(e8, W503); const e8a = e8; e8 = step(e8, W503); e8 = step(e8, W503); e8 = step(e8, W503);
assert(e8a.data === null && e8a.fails === 0 && e8.fails === 0 && build(e8)?.stateKey === "waiting" && build(step(step(step(null, okB(B["building"])), { ok: false, code: 0, error: "DHT stats timeout" }), W503))?.greyed === false, "E8 a 503 never keeps (data cleared on the first 503; fails not counted)");
const planted = ["Bear" + "er", "PLANTED-FAKE-" + "0123456789"].join(" "); // fake, built so leak scans stay at 0
const e7 = err({ ok: false, code: 500, error: planted });
const e7b = build(step(step(null, okB(B["building"])), { ok: false, code: 0, error: "MAGNETO_API_TOKEN is not set " + planted }));
const e7c = build(step(step(null, okB(B["building"])), { ok: false, code: 503, error: planted }));
assert(e7 && e7.error === "DHT stats unreachable" && e7b && e7c && !/PLANTED|Bearer|MAGNETO_API_TOKEN is not set|no live dht/.test(text(e7) + text(e7b) + text(e7c)), "E9 planted token-looking error / 503 detail never shown");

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
  const ctrl = M.createDhtStatsController({ fetchFn: async () => { calls++; return okB(B["building"]); }, onCard: (x) => cards.push(x), doc, setTimeoutFn: clk.setTimeoutFn, clearTimeoutFn: clk.clearTimeoutFn });
  await ctrl.start();
  const c0 = calls;
  await clk.advance(29999); const c1 = calls;
  await clk.advance(1); const c2 = calls;
  await clk.advance(60000); const c3 = calls;
  assert(c0 === 1 && c1 === 1 && c2 === 2 && c3 === 4 && cards.length === 4 && cards[0].word === "22 °C · 50 %RH", "K1 1 fetch at start, then every 30 s");
  doc.hidden = true; doc.fire(); await clk.advance(120000); const h1 = calls;
  doc.hidden = false; doc.fire(); await new Promise((r) => setImmediate(r)); const h2 = calls;
  await clk.advance(30000); const h3 = calls;
  assert(h1 === 4 && h2 === 5 && h3 === 6, "K2 paused while hidden, 1 fetch on visible, then the 30 s chain again");
  ctrl.stop(); await clk.advance(120000);
  assert(calls === 6 && doc.count() === 0 && clk.pending() === 0, "K3 stop clears the timer and the listener");
  const clk3 = fakeClock(); let j = 0; const got3 = []; let rel3; const slow3 = new Promise((r) => { rel3 = r; });
  const doc3 = fakeDoc();
  const ctrl3 = M.createDhtStatsController({
    fetchFn: async () => { j++; if (j === 1) { await slow3; return okB(B["hot"]); } return okB(B["building"]); },
    onCard: (x) => got3.push(x.word), doc: doc3, setTimeoutFn: clk3.setTimeoutFn, clearTimeoutFn: clk3.clearTimeoutFn,
  });
  const s3 = ctrl3.start();
  await new Promise((r) => setImmediate(r));
  doc3.fire();
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  rel3(); await s3;
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  assert(got3.length === 1 && got3[0] === "22 °C · 50 %RH" && j === 2, "K4 out-of-order reply dropped (seq gate)");
  ctrl3.stop();
} else {
  for (const m of ["K1", "K2", "K3", "K4"]) assert(false, `${m} controller (module missing)`);
}

// ---- X1 hostile strings ----
const hx = clone(B["complete"]);
tryRun(() => { hx.as_of = "<script>alert(1)</script>"; hx.last.last_live_at = "<img src=x onerror=alert(1)>"; hx.windows["24h"].temperature_c.unit = "\u202e<b>"; });
const hy = clone(B["complete"]); tryRun(() => { hy.windows["1h"].temperature_c.max_at = "javascript:alert(1)"; });
const hxc = card(hx);
assert(hxc && !/[<>]|onerror|alert|script|javascript|\u202e/i.test(text(hxc)) && norm(hy)?.ok === false, "X1 hostile strings never reach the card model; non-ISO *_at → bad payload");

// ---- L1-L9 static ----
const route = read("app/api/dht-stats/route.ts");
const mag = read("lib/magneto.ts");
const page = read("app/page.tsx");
const exportsR = route.match(/export\s+(async\s+)?(function|const)\s+(\w+)/g) || [];
assert(route.length > 0 && /export async function GET\(\)/.test(route) && exportsR.length === 2 && exportsR.some((e) => /const dynamic/.test(e)) &&
  !/\b(POST|PUT|PATCH|DELETE)\b/.test(code(route)) && /fetchSabretoothDhtStats\(\)/.test(route), "L1 /api/dht-stats exports only GET (+ dynamic)");
assert(/export const dynamic = "force-dynamic";/.test(route) && /"Cache-Control": "no-store"/.test(route), "L2 force-dynamic + Cache-Control no-store");
assert(comp.startsWith('"use client";') && !/@\/lib\/magneto["']/.test(comp) && !/MAGNETO_API_TOKEN|NEXT_PUBLIC|process\.env/.test(comp) && !/NEXT_PUBLIC|process\.env/.test(lib) &&
  /fetch\("\/api\/dht-stats", \{ cache: "no-store" \}\)/.test(comp) && comp.includes('data-dht-stats="1"'), "L3 client card: use client, no @/lib/magneto, no token / NEXT_PUBLIC, fetches /api/dht-stats");
assert(comp.length > 0 && !/<button|<input|<select|<a\s|onClick|onKey|role="switch"|tabIndex|method:|cursor:\s*"pointer"|:hover/i.test(code(comp + lib + route)), "L4 no control affordance / write method");
assert(comp.length > 0 && !/AutoRefresh|magneto-refresh|AUTO_REFRESH_MS|router\.refresh|setInterval/.test(code(comp + lib)), "L5 no 12 s tick / magneto-refresh hook");
assert(comp.length > 0 && !/<style/i.test(comp) && !/\{\s*\.\.\./.test(code(comp)), "L6 no <style> and no JSX spread in the card (S1/J1)");
const appFiles = [];
(function walk(d) { const full = path.join(root, d); if (!fs.existsSync(full)) return; for (const e of fs.readdirSync(full, { withFileTypes: true })) {
  const rel = path.join(d, e.name); if (e.isDirectory()) walk(rel); else if (/\.(tsx?|mjs|js)$/.test(e.name)) appFiles.push(rel); } })("app");
const libFiles = fs.readdirSync(path.join(root, "lib")).filter((f) => /\.(tsx?|mjs|js)$/.test(f)).map((f) => "lib/" + f);
assert(lib.length > 0 && ![...appFiles, ...libFiles].some((f) => /["'`]qe\//.test(read(f))), "L7 no qe/ topic string in app/** or lib/*");
const iD = page.indexOf("<h2 style={label}>Sabretooth DHT</h2>"), iC = page.indexOf("<SabretoothDhtStatsCard />"), iR = page.indexOf("<RelayStateCard />");
const between = iD > 0 && iC > iD ? page.slice(iD, iC) : "";
assert(iD > 0 && iC > iD && iR > iC && (page.match(/<SabretoothDhtStatsCard \/>/g) || []).length === 1 && (between.match(/<section/g) || []).length === 0 &&
  /import SabretoothDhtStatsCard from "\.\/sabretooth-dht-stats-card";/.test(page), "L8 card placed after Sabretooth DHT, before RelayStateCard");
const fl = mag.indexOf("export async function fetchSabretoothDhtStats"); const fls = fl >= 0 ? mag.slice(fl, fl + 1200) : "";
const i503 = fls.indexOf("res.status === 503"), iGen = fls.indexOf("res.status !== 200");
assert(mag.includes('const DHT_STATS_PATH = "/telemetry/sabretooth/dht/stats";') && fls.includes("bearerFetch(DHT_STATS_PATH)") && i503 > 0 && iGen > i503 &&
  !/e\.message|String\(e\)|detail/.test(code(fls)), "L9 server fetch: read route only, 503 branch before the generic non-200 branch, fixed texts");

// ---- V1 titles, W CI ----
assert(page.includes('title: "Magneto — v0.19.0"') && /<h1[\s\S]*?Magneto — v0\.19\.0/.test(page) && page.includes("web v0.19.0)") &&
  JSON.parse(read("package.json") || "{}").version === "0.19.0", "V1 titles v1.55 ×3, package 0.12.0");
assert(/- run: node scripts\/check-leaves-age\.mjs\n\s+- run: node scripts\/check-dht-stats\.mjs\n\s+- run: node scripts\/check-no-raw-html\.mjs/.test(read(".github/workflows/ci.yml")), "W CI runs check-dht-stats before check-no-raw-html");

console.log(`check-dht-stats: ${n - fails.length}/${n} passed`);
process.exit(fails.length ? 1 : 0);
