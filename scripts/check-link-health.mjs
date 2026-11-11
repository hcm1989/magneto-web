#!/usr/bin/env node
/**
 * CI (v1.45): read-only Sabretooth link-health card. REAL lib/link-health.mjs model + controller with a fake clock,
 * fixture bodies recorded from the REAL magneto-api 0.111.0 tracker (app/sabretooth_link.py @ 006c67dc, snapshot()
 * with fake clocks, Europe/Lisbon), sha-pinned. Static guards: GET-only proxy, token server-side, no controls, no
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
try { M = await import(pathToFileURL(path.join(root, "lib/link-health.mjs")).href); } catch { M = {}; }
const has = typeof M.normalizeLinkHealth === "function" && typeof M.stepLinkHealth === "function" &&
  typeof M.buildLinkHealthCard === "function" && typeof M.createLinkHealthController === "function";
assert(has && M.LINK_HEALTH_POLL_MS === 30000, "T0 lib/link-health.mjs exports normalize/step/build/controller, LINK_HEALTH_POLL_MS 30000");

// ---- fixtures (api 0.111.0 @ 006c67dc), sha-pinned ----
const FIX = {
  "online-complete": "c355c1241b17f5a1e22af00c55d0eb30000f44a7015ada0f0c79dafadd105451",
  "online-building": "0b2dd27c21035e3a38366b46fd51e2b018d25c5084db590743addea4285d335f",
  "online-baseline": "9d21d360577cfe5af1cdcc4747832ea514001407631d7cd8b5125d2c21c2b79d",
  "offline": "7d86ba2cf75ad3bd808caeaf9411ca534319ee7cbc816843a36f106d61e7da0c",
  "stale-link-down": "1cb95fcb5dd083e3c7d8119e61fb8aee32a4bcbb60e39f7140f8fb783238fcd5",
  "online-grace-down": "7e37584ce9fbdccfbccdc726625ad16a7bf6063140253a71077fe757cfb3db62",
  "stale-not-seen": "7b15c11b5e235a8e88ede8f92d0f94d978779668fec8edb4214c488ff07dac30",
  "unknown-never-seen": "b7e9865e2df556f13f9217548ed0bbf56c8f0cb174a4fb0972856db5af28f29f",
  "boot-never-seen-down": "d287412a7e3ee536868c7854a0d6a4d8b9c442f2aa8ac4ba61f82600d975cb53",
  "truncated": "bacc555098c847369f05fa96093e6905cbbd899b965378b019c1c182c2d92a7b",
  "truncated-building": "bdf4f0cddfdb452f9b5702b4907d7f28c173fc2fa0af5dbae43b42c915ce06d8",
  "gap-lower-bound": "f5692c21debf260936dbd2eae7c5695da44d459c622445985b379f5948fda54c",
};
const B = {};
for (const [k, h] of Object.entries(FIX)) {
  const raw = read(`scripts/fixtures/link-health-bodies/${k}.json`);
  assert(raw.length > 0 && sha(raw) === h, `F0 fixture ${k}.json sha-pinned`);
  B[k] = tryRun(() => JSON.parse(raw)) || {};
}
const clone = (o) => JSON.parse(JSON.stringify(o));
const norm = (b) => (has ? M.normalizeLinkHealth(b) : { ok: false });
const okB = (b) => ({ ok: true, body: b }); // the /api/link-health ok shape (n4)
const step = (prev, input) => (has ? M.stepLinkHealth(prev, input) : null);
const card = (b) => { // n1: a body that does not normalize (e.g. a missing fixture) gives null, so `c && …` asserts fail instead of throwing
  const x = has ? tryRun(() => M.buildLinkHealthCard(M.stepLinkHealth(null, okB(b)))) : null;
  return x && !x.empty ? x : null;
};
const text = (c) => (c ? [c.title, c.word, c.sub, ...c.rows.flatMap((r) => [r.label, r.text, r.note || ""]), c.sessions, c.api, c.gap || "",
  c.footer, c.error || "", c.tooltip, c.aria].join(" | ") : "");
const T = (b) => text(card(b));

// ---- N1-N6 normalize ----
const good = norm(B["online-complete"]);
assert(good.ok === true && good.state === "online" && good.w24 && good.w24.complete === true, "N1 good body → ok");
assert(norm({ ...clone(B["online-complete"]), schema_version: 2 })?.error === "link health: unsupported schema", "N2 schema_version 2 → unsupported schema");
const noW = clone(B["online-complete"]); tryRun(() => delete noW.windows["24h"]); // n1: a missing fixture reports failures, never a TypeError
assert(norm(noW)?.error === "link health unavailable (bad payload)", "N3 missing windows[\"24h\"] → bad payload");
const strC = clone(B["online-complete"]); tryRun(() => { strC.windows["1h"].online_to_offline = "2"; });
assert(norm(strC)?.error === "link health unavailable (bad payload)", "N4 string count → bad payload");
const nanC = clone(B["online-complete"]); tryRun(() => { nanC.windows["24h"].covered_s = "Infinity"; });
const nanC2 = clone(B["online-complete"]); tryRun(() => { nanC2.windows["24h"].covered_s = null; });
assert(norm(nanC)?.ok === false && norm(nanC2)?.ok === false && norm(null)?.ok === false && norm([])?.ok === false, "N5 non-finite covered_s / null / array → bad payload");
const extra = clone(B["online-complete"]); extra.future_key = { x: 1 }; tryRun(() => { extra.windows["24h"].new_field = 3; });
assert(norm(extra)?.ok === true && T(extra) === T(B["online-complete"]), "N6 extra unknown keys ignored");

// ---- N7-N9 review nits (Teca n2-n4) ----
const noT = clone(B["online-complete"]); delete noT.as_of_t; const strT = clone(B["online-complete"]); strT.as_of_t = "x";
assert(norm(noT)?.ok === true && norm(strT)?.ok === true && T(noT) === T(B["online-complete"]), "N7 as_of_t not required (unused): missing / non-number still ok");
const pI = (x) => (has ? M.parseIso(x) : undefined);
const fT = (x) => (has ? M.fmtTime(x, "2026-10-26T23:41:00+00:00") : "");
const badHm = clone(B["online-complete"]); badHm.since = "2026-10-26T24:00:00+00:00";
assert(has && pI("2026-10-26T24:00:00+00:00") === null && pI("2026-10-26T23:60:00+00:00") === null && pI("2026-10-26T99:99Z") === null &&
  pI("2026-10-26T23:59:59+00:00")?.hm === "23:59" && pI("2026-10-26T00:00:00+00:00")?.hm === "00:00" &&
  fT("2026-10-26T24:00:00+00:00") === "—" && card(badHm)?.sub === "since —", "N8 parseIso: hour 0-23 and minute 0-59, else —");
const mag0 = read("lib/magneto.ts");
const picked = has && typeof M.pickLinkHealth === "function" ? Object.keys(B).map((k) => tryRun(() => M.pickLinkHealth(B[k]))) : [];
assert(has && picked.length === Object.keys(B).length && picked.every((p, i) => p && T(p) === T(B[Object.keys(B)[i]]) && !("topic" in p) && !("as_of_t" in p) && !("last_live_message_at" in p)) &&
  step(null, okB({ schema_version: 1 }))?.error === "link health unavailable (bad payload)" && step(null, okB(null))?.data === null &&
  step(null, { ok: true, ...norm(B["online-complete"]) })?.error === "link health unavailable (bad payload)" &&
  step(null, okB({ ...clone(B["online-complete"]), schema_version: 2 }))?.error === "link health: unsupported schema" &&
  /const n = normalizeLinkHealth\(body\);\s*return n\.ok \? \{ ok: true, body: pickLinkHealth\(body\) \} : n;/.test(mag0),
  "N9 client re-validates the ok body with normalizeLinkHealth; server sends only the consumed fields (pickLinkHealth)");

// ---- S1-S9 states ----
let c = card(B["online-building"]);
assert(c && c.word === "ONLINE" && c.tone === "online" && c.sub === "since 23:26" && c.stateKey === "online", "S1 online with since → ONLINE since HH:MM");
c = card(B["online-baseline"]);
assert(c && c.word === "ONLINE" && c.sub === "seen since 23:00 · start not known", "S2 since null + observed_since → seen since … · start not known");
c = card(B["offline"]);
assert(c && c.word === "OFFLINE" && c.tone === "offline" && c.sub === "since 23:30", "S3 offline since HH:MM");
c = card(B["stale-link-down"]);
assert(c && c.word === "STALE" && c.tone === "grey" && c.sub === "API broker link down 40 s · last known online", "S4 stale api_mqtt_link_down → STALE · API broker link down 40 s · last known online");
c = card(B["stale-not-seen"]);
assert(c && c.word === "STALE" && c.sub === "waiting for first status after API reconnect · last known online", "S5 stale not_seen_since_reconnect");
c = card(B["unknown-never-seen"]);
assert(c && c.word === "UNKNOWN" && c.tone === "grey" && c.sub === "no status seen since API start 23:00", "S6 unknown never_seen → no status seen since API start HH:MM");
const odd = clone(B["stale-link-down"]); odd.stale_reason = "solar_flare"; const odd2 = clone(B["online-building"]); odd2.state = "flapping";
const co = card(odd), co2 = card(odd2);
assert(co && co.word === "STALE" && co.sub === "stale · last known online" && co2 && co2.word === "UNKNOWN" && co2.sub === "state not recognised" &&
  !/solar_flare|flapping/.test(text(co) + text(co2)), "S7 unknown state / stale_reason → fixed text");
c = card(B["online-grace-down"]);
assert(c && c.word === "ONLINE" && c.sub === "since 23:12" && c.apiDown === true && c.api.startsWith("down 8 s"), "S8 link down 8 s < grace → ONLINE + API broker link down 8 s");
c = card(B["boot-never-seen-down"]);
assert(c && c.word === "UNKNOWN" && c.sub === "no status seen since API start 23:40" && c.apiDown && c.api.startsWith("down 40 s") && !/STALE/.test(text(c)), "S9 boot never_seen + link down 40 s → UNKNOWN, never STALE");

// ---- W1-W6 windows ----
c = card(B["online-complete"]);
assert(c && c.rows[0].text === "on→off 1 · off→on 1" && c.rows[0].note === null && c.rows[1].text === "on→off 4 · off→on 4" && c.rows[1].note === null, "W1 complete windows: counts, no note");
c = card(B["online-building"]);
assert(c && c.rows[1].label === "24 h" && c.rows[1].text === "on→off 3 · off→on 3" && c.rows[1].note === "since 23:00, building 24 h", "W2 24 h building since HH:MM (counter.start)");
c = card(B["truncated"]);
assert(c && c.rows[1].note === "at least (memory cap reached)" && c.rows[0].note === null, "W3 truncated → at least (memory cap reached)");
c = card(B["online-building"]);
assert(c && c.rows[0].label === "1 h" && c.rows[0].note === "since 23:00, building 1 h", "W4 1 h building");
c = card(B["online-complete"]); const cb = card(B["online-building"]); const cn = card(B["offline"]);
assert(c && c.sessions === "3 complete · median 14 min · max 12 h 44 min" && cb.sessions === "2 complete · median 10 min · max 12 min" &&
  cn.sessions === "none complete yet", "W5 sessions none / N complete · median · max");
c = card(B["truncated-building"]);
const tb = B["truncated-building"];
assert(tb.windows && tb.windows["24h"].covered_s < tb.windows["24h"].window_s && tb.ring.truncated_24h === true && c &&
  c.rows[1].note === "at least (memory cap reached)" && !/building 24 h/.test(text(c)), "W6 truncated AND younger than 24 h → at least, never building");

// ---- C1-C3 caveats ----
c = card(B["truncated"]);
assert(c && c.api === "up · at least 3 disconnects in 24 h (memory cap reached) · 3 since API start" && card(B["stale-link-down"])?.api === "down 40 s · 1 disconnect in 24 h · 1 since API start", "C1 truncated → at least N disconnects in 24 h (memory cap reached) + N since API start");
const lv = B["online-complete"].last_live_message_at;
assert(typeof lv === "string" && !T(B["online-complete"]).includes(lv.slice(11, 16)) && !/last live|sent at/i.test(T(B["online-complete"])), "C2 last_live_message_at never shown");
assert(card(B["online-building"])?.gap === null && card(B["gap-lower-bound"])?.gap === "changed across an API gap: at least 2", "C3 changed_across_api_gap 0 hidden, 2 → at least 2");

// ---- E1-E7 errors ----
const err = (input) => (has ? M.buildLinkHealthCard(M.stepLinkHealth(null, input)) : null);
assert(err({ ok: false, code: 401, error: "whatever" })?.error === "unauthorized (check MAGNETO_API_TOKEN)", "E1 401 → exact UNAUTH text");
assert(err({ ok: false, code: 404, error: "link health needs magneto-api 0.111.0" })?.error === "link health needs magneto-api 0.111.0", "E2 404 → needs magneto-api 0.111.0");
assert(err({ ok: false, code: 500, error: "link health unavailable (HTTP 500)" })?.error === "link health unavailable (HTTP 500)" &&
  err({ ok: false, code: 503, error: "link health unavailable (HTTP 503)" })?.error === "link health unavailable (HTTP 503)", "E3 500/503 → unavailable (HTTP n)");
assert(err({ ok: false, code: 0, error: "link health timeout" })?.error === "link health timeout", "E4 timeout");
assert(err({ ok: false, code: 0, error: "link health unreachable" })?.error === "link health unreachable" && err(null)?.error === "link health unreachable", "E5 unreachable / fetch threw");
let st = step(null, okB(B["online-building"]));
const seq = [];
for (let i = 0; i < 4; i++) { st = step(st, { ok: false, code: 0, error: "link health timeout" }); seq.push(has ? M.buildLinkHealthCard(st) : null); }
assert(seq[0] && seq[0].greyed && !seq[0].empty && seq[0].word === "ONLINE" && seq[0].error === "link health timeout · last update 23:41" &&
  seq[2].greyed && !seq[2].empty && seq[3].empty && seq[3].error === "link health timeout" && !seq[3].greyed, "E6 keep last good dimmed for 3 failed polls, then the error only");
const planted = ["Bear" + "er", "PLANTED-FAKE-" + "0123456789"].join(" "); // fake, built so leak scans stay at 0
const e7 = err({ ok: false, code: 500, error: planted });
const e7b = has ? M.buildLinkHealthCard(M.stepLinkHealth(step(null, okB(B["online-building"])), { ok: false, code: 0, error: "MAGNETO_API_TOKEN is not set " + planted })) : null;
assert(e7 && e7.error === "link health unreachable" && e7b && !/PLANTED|Bearer|MAGNETO_API_TOKEN is not set/.test(text(e7) + text(e7b)), "E7 planted token-looking error never shown");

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
  const ctrl = M.createLinkHealthController({ fetchFn: async () => { calls++; return okB(B["online-building"]); }, onCard: (x) => cards.push(x), doc, setTimeoutFn: clk.setTimeoutFn, clearTimeoutFn: clk.clearTimeoutFn });
  await ctrl.start();
  const c0 = calls;
  await clk.advance(29999); const c1 = calls;
  await clk.advance(1); const c2 = calls;
  await clk.advance(60000); const c3 = calls;
  assert(c0 === 1 && c1 === 1 && c2 === 2 && c3 === 4 && cards.length === 4 && cards[0].word === "ONLINE", "K1 1 fetch at start, then every 30 s");
  doc.hidden = true; doc.fire(); await clk.advance(120000); const h1 = calls;
  doc.hidden = false; doc.fire(); await new Promise((r) => setImmediate(r)); const h2 = calls;
  await clk.advance(30000); const h3 = calls;
  assert(h1 === 4 && h2 === 5 && h3 === 6, "K2 paused while hidden, 1 fetch on visible, then the 30 s chain again");
  ctrl.stop(); await clk.advance(120000);
  assert(calls === 6 && doc.count() === 0 && clk.pending() === 0, "K3 stop clears the timer and the listener");
  const clk3 = fakeClock(); let j = 0; const got3 = []; let rel3; const slow3 = new Promise((r) => { rel3 = r; });
  const doc3 = fakeDoc();
  const ctrl3 = M.createLinkHealthController({
    fetchFn: async () => { j++; if (j === 1) { await slow3; return okB(B["offline"]); } return okB(B["online-building"]); },
    onCard: (x) => got3.push(x.word), doc: doc3, setTimeoutFn: clk3.setTimeoutFn, clearTimeoutFn: clk3.clearTimeoutFn,
  });
  const s3 = ctrl3.start();
  await new Promise((r) => setImmediate(r));
  doc3.fire(); // visible kick → poll #2 answers first
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  rel3(); await s3;
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  assert(got3.length === 1 && got3[0] === "ONLINE" && j === 2, "K4 out-of-order reply dropped (seq gate)");
  ctrl3.stop();
} else {
  for (const m of ["K1", "K2", "K3", "K4"]) assert(false, `${m} controller (module missing)`);
}

// ---- X1 hostile strings ----
const hx = clone(B["stale-link-down"]); hx.stale_reason = "<img src=x onerror=alert(1)>"; hx.since = "<b>"; hx.observed_since = "javascript:alert(1)";
tryRun(() => { hx.counter.start = "<script>x</script>"; }); hx.last_known_state = "<i>";
const hxc = card(hx); const hxs = text(hxc);
const hy = clone(B["online-building"]); hy.since = "<b>"; const hyc = card(hy);
assert(hxc && hxc.word === "STALE" && !/[<>]|onerror|alert|script|javascript/i.test(hxs) && hyc && hyc.sub === "since —" && !/<b>/.test(text(hyc)), "X1 hostile strings → fixed texts / —, never in the card model");

// ---- L1-L9 static ----
const route = read("app/api/link-health/route.ts");
const comp = read("app/sabretooth-link-health-card.tsx");
const lib = read("lib/link-health.mjs");
const mag = read("lib/magneto.ts");
const page = read("app/page.tsx");
const exportsR = route.match(/export\s+(async\s+)?(function|const)\s+(\w+)/g) || [];
assert(route.length > 0 && /export async function GET\(\)/.test(route) && exportsR.length === 2 && exportsR.some((e) => /const dynamic/.test(e)) &&
  !/\b(POST|PUT|PATCH|DELETE)\b/.test(code(route)) && /fetchSabretoothLinkHealth\(\)/.test(route), "L1 /api/link-health exports only GET (+ dynamic)");
assert(/export const dynamic = "force-dynamic";/.test(route) && /"Cache-Control": "no-store"/.test(route), "L2 force-dynamic + Cache-Control no-store");
assert(comp.startsWith('"use client";') && !/@\/lib\/magneto["']/.test(comp) && !/MAGNETO_API_TOKEN|NEXT_PUBLIC|process\.env/.test(comp) && !/NEXT_PUBLIC|process\.env/.test(lib) &&
  /fetch\("\/api\/link-health", \{ cache: "no-store" \}\)/.test(comp), "L3 client card: use client, no @/lib/magneto, no token / NEXT_PUBLIC, fetches /api/link-health");
assert(comp.length > 0 && !/<button|<input|<select|<a\s|onClick|onKey|role="switch"|tabIndex|method:|cursor:\s*"pointer"|:hover/i.test(code(comp + lib + route)), "L4 no control affordance / write method");
assert(comp.length > 0 && !/AutoRefresh|magneto-refresh|AUTO_REFRESH_MS|router\.refresh|setInterval/.test(code(comp + lib)), "L5 no 12 s tick / magneto-refresh hook");
assert(comp.length > 0 && !/<style/i.test(comp) && !/\{\s*\.\.\./.test(code(comp)), "L6 no <style> and no JSX spread in the card (S1/J1)");
const appFiles = [];
(function walk(d) { const full = path.join(root, d); if (!fs.existsSync(full)) return; for (const e of fs.readdirSync(full, { withFileTypes: true })) {
  const rel = path.join(d, e.name); if (e.isDirectory()) walk(rel); else if (/\.(tsx?|mjs|js)$/.test(e.name)) appFiles.push(rel); } })("app");
const libFiles = fs.readdirSync(path.join(root, "lib")).filter((f) => /\.(tsx?|mjs|js)$/.test(f)).map((f) => "lib/" + f);
assert(lib.length > 0 && ![...appFiles, ...libFiles].some((f) => /["'`]qe\//.test(read(f))), "L7 no qe/ topic string in app/** or lib/*");
const iS = page.indexOf("<h2 style={label}>Sabretooth status</h2>"), iC = page.indexOf("<SabretoothLinkHealthCard />"), iD = page.indexOf("<h2 style={label}>Sabretooth DHT</h2>");
const between = iS > 0 && iD > iS ? page.slice(iS, iD) : "";
assert(iS > 0 && iC > iS && iD > iC && (page.match(/<SabretoothLinkHealthCard \/>/g) || []).length === 1 &&
  (between.match(/<section/g) || []).length === 1 && /<MgGroup label="Sabretooth"[\s\S]*?<SabretoothLinkHealthCard \/>[\s\S]*?<RelayStateCard \/>[\s\S]*?<\/MgGroup>/.test(page) && /import SabretoothLinkHealthCard from "\.\/sabretooth-link-health-card";/.test(page), "L8 card placed between Sabretooth status and Sabretooth DHT");
const fl = mag.indexOf("export async function fetchSabretoothLinkHealth"); const fls = fl >= 0 ? mag.slice(fl, fl + 1200) : "";
assert(mag.includes('const LINK_HEALTH_PATH = "/telemetry/sabretooth/link-health";') && fls.includes("bearerFetch(LINK_HEALTH_PATH)") &&
  !/e\.message|String\(e\)|detail/.test(code(fls)), "L9 server fetch: read route only, fixed error texts (no thrown message / API detail)");

// ---- V1 titles ----
assert(page.includes('title: "Magneto — v0.15.0"') && /<h1[\s\S]*?Magneto — v0\.15\.0/.test(page) && page.includes("web v0.15.0)") &&
  JSON.parse(read("package.json") || "{}").version === "0.15.0", "V1 titles v1.55 ×3, package 0.12.0");

console.log(`check-link-health: ${n - fails.length}/${n} passed`);
process.exit(fails.length ? 1 : 0);
