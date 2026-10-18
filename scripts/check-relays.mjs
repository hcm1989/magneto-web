#!/usr/bin/env node
/**
 * CI (v1.28 draft): read-only Relays card. REAL lib/relays.mjs model + controller with a fake clock,
 * static no-control / no-command-path / no-tick-hook guards. Failures are collected (FAIL lines), never a crash.
 */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0; const fails = [];
function assert(c, m) { n++; if (!c) { fails.push(m); console.error("FAIL:", m); } }
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const sha = (p) => crypto.createHash("sha256").update(read(p)).digest("hex");
let M = {};
try { M = await import(pathToFileURL(path.join(root, "lib/relays.mjs")).href); } catch { M = {}; }
const has = typeof M.buildRelayCard === "function" && typeof M.normalizeRelays === "function" && typeof M.createRelaysController === "function";
assert(has, "T0 lib/relays.mjs exports normalizeRelays / stepRelays / buildRelayCard / createRelaysController");

const IDS = Array.from({ length: 16 }, (_, i) => String(i).padStart(2, "0"));
const NAMES = ["KB", ...Array.from({ length: 9 }, (_, i) => `K${i + 1}`), ...Array.from({ length: 6 }, (_, i) => `Reserva ${i + 1}`)];
const NOW = 1792310000;
function body(o = {}) {
  return { status: "online", status_link_down: false, echo_only_arming_unconfirmed: true,
    relays: IDS.map((id, i) => ({ id, name: NAMES[i], state: i < 4 ? "ON" : i < 12 ? "OFF" : "unknown", last_seen_t: i < 12 ? NOW - 5 : null,
      from_retained: i >= 4 && i < 8, stale: i >= 12, ...(o.each ? o.each(i) : {}) })), ...(o.top || {}) };
}
const card = (b, prev = null) => M.buildRelayCard(M.stepRelays(prev, M.normalizeRelays(b)), NOW);
const text = (c) => [c.title, c.honest, c.banner ? c.banner.text : "", c.summary, ...c.cells.flatMap((x) => [x.name, x.word, x.src || "", x.aria])].join(" | ");

if (has) {
  // T1 shape: 16 names in order, ON/OFF/unknown, strict payload
  const c1 = card(body());
  assert(c1.cells.length === 16 && c1.cells.map((x) => x.name).join() === NAMES.join(), "T1 16 names in id order");
  assert(c1.cells[0].word === "ON" && c1.cells[5].word === "OFF" && c1.cells[13].word === "\u2014" && c1.cells[13].state === "unknown", "T1 ON / OFF / unknown (—)");
  assert(M.normalizeRelays({ ...body(), relays: body().relays.slice(0, 15) }).ok === false, "T1 15 entries → bad payload");
  assert(M.normalizeRelays({ ...body(), relays: [...body().relays].reverse() }).ok === false, "T1 out-of-order ids → bad payload");
  assert(M.normalizeRelays(body({ each: () => ({ state: "on" }) })).relays.every((r) => r.state === "unknown"), "T1 non-exact state → unknown");
  // T2 honesty: board report wording, never confirmed
  assert(c1.honest === "Reported by board \u00b7 coil not verified", "T2 honest line");
  assert(!/confirm/i.test(text(c1)) && !/(?<!not )verified/i.test(text(c1)), "T2 never 'confirmed' / positive 'verified'");
  assert(c1.cells[0].aria.includes("reported by board"), "T2 aria says reported by board");
  // T3 from_retained: retained vs live, flips on a later live report
  assert(c1.cells[5].src === "last known (retained)" && c1.cells[0].src === "live" && c1.cells[13].src === null, "T3 retained / live / none");
  const c3 = card(body({ each: () => ({ from_retained: false }) }), M.stepRelays(null, M.normalizeRelays(body())));
  assert(c3.cells[5].src === "live", "T3 live after retained flips the label");
  // T4 Sabretooth offline / link down → all stale, values kept, banner
  const c4 = card(body({ top: { status: "offline" } }));
  assert(c4.cells.every((x) => x.stale) && c4.cells[0].word === "ON" && c4.banner && /Sabretooth offline/.test(c4.banner.text), "T4 offline → all stale, last known kept");
  const c4b = card(body({ top: { status: null, status_link_down: true } }));
  assert(c4b.cells.every((x) => x.stale) && c4b.banner && /link/i.test(c4b.banner.text) && c4b.greyed, "T4 link down → all stale + banner");
  // T5 per-relay stale (unverified after reconnect) only on those cells
  const c5 = card(body({ each: (i) => ({ stale: i >= 8 }) }));
  assert(c5.cells.filter((x) => x.stale).length === 8 && !c5.cells[0].stale && c5.banner && /4 not re-reported/.test(c5.banner.text), "T5 partial: 8 stale, 4 unverified named");
  // T6 errors: cold, last known, 401, empty
  const cold = M.buildRelayCard(M.stepRelays(null, { ok: false, code: 500, error: "relay state unavailable (HTTP 500)" }), NOW);
  assert(cold.empty && cold.banner && cold.banner.text === "relay state unavailable (HTTP 500)", "T6 cold error → message, no cells");
  const lk = M.buildRelayCard(M.stepRelays(M.stepRelays(null, M.normalizeRelays(body())), null), NOW);
  assert(!lk.empty && lk.cells.every((x) => x.stale) && /showing last known/.test(lk.banner.text), "T6 error after data → last known, all stale");
  const u = M.buildRelayCard(M.stepRelays(null, { ok: false, code: 401, error: "x" }), NOW);
  assert(u.banner && u.banner.text === "unauthorized (check MAGNETO_API_TOKEN)", "T6 401 → token hint");
  const e = card(body({ each: () => ({ state: "unknown", last_seen_t: null, stale: true }) }));
  assert(e.banner && e.banner.text === "no relay state reported yet" && e.cells.every((x) => x.src === null), "T6 all unknown → empty state");
  // T7 controller: own 10 s chain, hidden pause, out-of-order drop
  assert(M.RELAYS_POLL_MS === 10000, "T7 cadence 10 s");
  let t = []; const doc = { hidden: false, addEventListener() {}, removeEventListener() {} }; let calls = 0; const got = [];
  const ctrl = M.createRelaysController({ fetchFn: async () => { calls++; return M.normalizeRelays(body()); }, onCard: (c) => got.push(c), doc,
    setTimeoutFn: (f, ms) => { t.push([f, ms]); return t.length; }, clearTimeoutFn: () => {}, nowFn: () => NOW });
  await ctrl.start();
  assert(calls === 1 && got.length === 1 && t.length === 1 && t[0][1] === 10000, "T7 fetch at start, then one 10 s timer");
  doc.hidden = true; await t[0][0]();
  assert(calls === 1, "T7 no fetch while hidden"); ctrl.stop();
}
if (!has) for (const tn of ["T1 shape", "T2 honesty", "T3 from_retained", "T4 offline / link down", "T5 per-relay stale", "T6 error / 401 / empty", "T7 own 10 s chain"]) assert(false, `${tn}: model missing on this tree`);
// T8 static: nothing clickable, no command path, no tick hook
const comp = read("app/relay-state-card.tsx"); const lib = read("lib/relays.mjs"); const route = read("app/api/relays/route.ts");
const page = read("app/page.tsx"); const mag = read("lib/magneto.ts");
const code = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
assert(comp.length > 0 && !/<button|<input|<a\s|<select|role="(switch|button|checkbox)"|tabIndex|onClick|onKey|cursor:\s*"?pointer|:hover|aria-pressed|aria-checked/i.test(code(comp)), "T8 no control affordance in the card");
assert(/<MgGroup label="Sabretooth"[\s\S]*?<RelayStateCard \/>[\s\S]*?<\/MgGroup>\s*<MgGroup label="Sentinel"/.test(page), "T8 card mounted in the Sabretooth group");
assert(sha("app/auto-refresh.tsx") === "d0bd6da98fd68425edea5289218c74a1fcc92878513f3ac442bc769b059f7640", "T8 12 s tick file untouched");
assert(comp.length > 0 && !/magneto-refresh|AUTO_REFRESH_MS|router\.refresh|setInterval/.test(code(comp + lib)), "T8 no tick / magneto-refresh hook, no setInterval");
assert(/export async function GET\(\)/.test(route) && !/POST|PUT|PATCH|DELETE/.test(route) && /fetchSabretoothRelays\(\)/.test(route), "T8 /api/relays GET-only proxy");
const fr = mag.slice(mag.indexOf("export async function fetchSabretoothRelays"), mag.indexOf("export async function fetchSabretoothRelays") + 900);
assert(mag.includes('const RELAYS_PATH = "/telemetry/sabretooth/relays";') && fr.includes("bearerFetch(RELAYS_PATH)"), "T8 server fetch uses the read route only");
assert(lib.length > 0 && !/relay\/|\/set\b|publish\(|ENABLE_RELAYS|method:\s*["'](POST|PUT|PATCH|DELETE)/i.test(code(comp + lib + route) + fr), "T8 no command path / topic / write");
// T9 package unchanged
assert(JSON.parse(read("package.json") || "{}").version === "0.12.0" && sha("package-lock.json") === "b63f41d328ca8bfaa251c89bb1cc338d30bbb97e7e7dc08e90e4642814e6684a", "T9 web 0.12.0, no new deps");
console.log(`check-relays: ${n - fails.length}/${n} passed`);
process.exit(fails.length ? 1 : 0);
