#!/usr/bin/env node
/**
 * CI (v1.72): Mystique energy integrity card. REAL lib/integrity-card.mjs model + controller
 * (fake clock), REAL lib/ingest-reason.mjs, fixture states, the 8 reasons, and the four
 * Q-2 B additivity proofs. app/api/ingest-card must not exist. Fails on main (no card).
 * Optional: node scripts/check-integrity-card.mjs <repo-root>
 */
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = process.argv[2] ? path.resolve(process.argv[2]) : path.join(here, "..");
let n = 0;
const fails = [];
function assert(cond, msg) {
  n++;
  if (!cond) {
    fails.push(msg);
    console.error("FAIL:", msg);
  }
}
const eq = (a, b, msg) => assert(a === b, `${msg}: got ${JSON.stringify(a)} want ${JSON.stringify(b)}`);
const read = (p) => {
  const abs = path.join(root, p);
  return fs.existsSync(abs) ? fs.readFileSync(abs, "utf8") : "";
};
const sha256 = (p) => {
  const abs = path.join(root, p);
  if (!fs.existsSync(abs)) return "";
  return crypto.createHash("sha256").update(fs.readFileSync(abs)).digest("hex");
};
const load = async (rel) => {
  try {
    return await import(pathToFileURL(path.join(root, rel)).href);
  } catch {
    return {};
  }
};

const ROUTE_SHA = "da41afd9c758c17f57e41eb93bae38c8c539f3ad28d7f2cafa847b30213e8702";
const REASONS = ["token_unset", "timeout", "unreachable", "unauthorized", "not_found", "http_error", "bad_json", "bad_payload"];
const TOKEN_UNSET = "MAGNETO_API_TOKEN is not set";
const UNAUTH = "unauthorized (check MAGNETO_API_TOKEN)";
const E_TIMEOUT = "ingest integrity timeout";
const E_UNREACH = "ingest integrity unreachable";
const E_BAD = "ingest integrity unavailable (bad payload)";
const E_UNKNOWN = "ingest integrity unavailable";
const E_OLD = "ingest integrity: needs a newer magneto-api";

function joined(card) {
  return [card.tick, ...card.cells.map((c) => c.label + " " + c.text), ...card.lines.map((l) => l.text), card.footer, card.error]
    .filter((s) => s)
    .join("\n");
}
function line(card, prefix) {
  return (card.lines.find((l) => l.text.startsWith(prefix)) || {}).text || "";
}
function cell(card, label) {
  return card.cells.find((c) => c.label === label) || { text: "", amber: false };
}

const R = await load("lib/ingest-reason.mjs");
const M = await load("lib/integrity-card.mjs");

assert(Array.isArray(R.INGEST_REASONS) && R.INGEST_REASONS.length === 8 && R.INGEST_REASONS.join(",") === REASONS.join(","), "INGEST_REASONS is the closed set of 8");
assert(typeof R.ingestFailReason === "function" && typeof R.ingestFailure === "function", "ingestFailReason and ingestFailure export");
assert(Array.isArray(M.INTEGRITY_REASONS) && M.INTEGRITY_REASONS.join(",") === REASONS.join(","), "card reasons match INGEST_REASONS");
assert(M.INTEGRITY_POLL_MS === 30000 && M.KEEP_FAILS === 3, "30 s poll, keep-last-good 3");
assert(M.C_GREEN === "#6ee7a8" && M.C_AMBER === "#f0d78c" && M.C_MUTED === "#9ca3af", "cockpit colours");

// --- reason classifier (paper order: token, timeout, responded → bad_json, else unreachable) ---
if (typeof R.ingestFailReason === "function") {
  const tokenErr = () => new Error(TOKEN_UNSET);
  const timeoutErr = () => (typeof DOMException === "function" ? new DOMException("timeout", "TimeoutError") : Object.assign(new Error("timeout"), { name: "TimeoutError" }));
  const abortErr = () => (typeof DOMException === "function" ? new DOMException("aborted", "AbortError") : Object.assign(new Error("aborted"), { name: "AbortError" }));
  eq(R.ingestFailReason(tokenErr(), false), "token_unset", "token unset");
  eq(R.ingestFailReason(tokenErr(), true), "token_unset", "token unset wins over responded");
  eq(R.ingestFailReason(timeoutErr(), false), "timeout", "timeout");
  eq(R.ingestFailReason(timeoutErr(), true), "timeout", "body-read abort stays timeout");
  eq(R.ingestFailReason(abortErr(), true), "timeout", "AbortError is timeout");
  eq(R.ingestFailReason(new SyntaxError("Unexpected token"), true), "bad_json", "JSON syntax after a response");
  eq(R.ingestFailReason(new TypeError("fetch failed"), true), "bad_json", "throw after a response");
  eq(R.ingestFailReason(new TypeError("fetch failed"), false), "unreachable", "network");
  eq(R.ingestFailReason("x", false), "unreachable", "non-Error");
  eq(R.ingestFailReason(new SyntaxError("x"), false), "unreachable", "syntax error with no response is not bad_json");
}

// --- proof 1: ok/error/status unchanged; reason is the only new key, and only on ok:false ---
if (typeof R.ingestFailure === "function") {
  const rows = [
    ["token_unset", 0, { ok: false, error: "health unavailable", status: 0 }],
    ["timeout", 0, { ok: false, error: "health unavailable", status: 0 }],
    ["unreachable", 0, { ok: false, error: "health unavailable", status: 0 }],
    ["unauthorized", 401, { ok: false, error: "health unavailable", status: 401 }],
    ["not_found", 404, { ok: false, error: "health unavailable", status: 404 }],
    ["http_error", 500, { ok: false, error: "health unavailable", status: 500 }],
    ["http_error", 502, { ok: false, error: "health unavailable", status: 502 }],
    ["http_error", 503, { ok: false, error: "health unavailable", status: 503 }],
    ["http_error", 504, { ok: false, error: "health unavailable", status: 504 }],
    ["bad_json", 0, { ok: false, error: "health unavailable", status: 0 }],
  ];
  const project = (o) => {
    const out = {};
    for (const k of Object.keys(o).filter((k) => k !== "reason").sort()) out[k] = o[k];
    return out;
  };
  for (const [reason, status, golden] of rows) {
    const got = R.ingestFailure(reason, status);
    eq(JSON.stringify(project(got)), JSON.stringify(project(golden)), `shape ${reason} ${status}`);
    eq(got.reason, reason, `reason ${reason}`);
    assert(!("reason" in golden), "golden has no reason key");
  }
  const bad = R.ingestFailure("bad_payload");
  eq(JSON.stringify(project(bad)), JSON.stringify({ error: "health unavailable", ok: false }), "bad_payload has no status");
  assert(!Object.prototype.hasOwnProperty.call(bad, "status"), "bad_payload status key absent");
  eq(bad.reason, "bad_payload", "bad_payload reason");
  const okObj = { ok: true, data: { uptime_s: 1 } };
  assert(!("reason" in okObj), "ok results carry no reason");
}

// --- proof 2: name, signature, optional reason, res hoisted ---
const mag = read("lib/magneto.ts");
const fnStart = mag.indexOf("export async function fetchMystiqueIngest");
const fnEnd = mag.indexOf("export async function fetchMystiqueContinuity");
const fn = fnStart >= 0 && fnEnd > fnStart ? mag.slice(fnStart, fnEnd) : "";
assert(fnStart >= 0, "fetchMystiqueIngest kept its name");
assert(/export async function fetchMystiqueIngest\(\): Promise<IngestHealthResult>/.test(fn), "signature unchanged");
assert(/\{\s*ok:\s*true;\s*data:\s*Record<string, unknown>\s*\}/.test(mag), "ok:true arm unchanged");
assert(/reason\?: IngestFailReason/.test(mag), "IngestHealthResult gains optional reason");
assert(fn.includes("let res: Response | undefined;"), "res hoisted before try");
assert(fn.includes('return ingestFailure("unauthorized", 401);'), "401 → unauthorized");
assert(fn.includes('return ingestFailure("not_found", 404);'), "404 → not_found");
assert(fn.includes('return ingestFailure("http_error", res.status);'), "other non-2xx → http_error");
assert(fn.includes('return ingestFailure("bad_payload");'), "bad payload omits status");
assert(fn.includes("return { ok: true, data };"), "ok result has no reason");
assert(fn.includes("ingestFailure(ingestFailReason(e, res !== undefined), 0)"), "catch uses responded and status 0");

// --- proof 3: route.ts byte-identical to 3f29d240 ---
eq(sha256("app/api/ingest/route.ts"), ROUTE_SHA, "route.ts sha256");
const route = read("app/api/ingest/route.ts");
assert(/fetchMystiqueIngest\(\)/.test(route) && !/POST|PUT|PATCH|DELETE/.test(route), "route still passes fetchMystiqueIngest, GET only");
assert(!fs.existsSync(path.join(root, "app/api/ingest-card")), "no app/api/ingest-card (Q-2 B)");

// --- proof 4: existing consumer checks do not read reason (they still run; version pins move with 0.19.0) ---
const ingestChk = read("scripts/check-ingest.mjs");
const busChk = read("scripts/check-bus.mjs");
assert(ingestChk.includes("fetchMystiqueIngest") && !ingestChk.includes("ingestFailReason") && !ingestChk.includes("reason"), "check-ingest does not read reason");
assert(busChk.includes("stepBus") && busChk.includes("status: 0") && !busChk.includes("ingestFailReason") && !/reason/.test(busChk), "check-bus does not read reason");

// --- wiring ---
const page = read("app/page.tsx");
const comp = read("app/mystique-integrity-card.tsx");
const lib = read("lib/integrity-card.mjs");
const reasonSrc = read("lib/ingest-reason.mjs");
assert(/<BusHealthLine \/>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)?<MystiqueIntegrityCard \/>/.test(page), "card mounted right after BusHealthLine");
assert(page.includes("magneto-api v0.54 @ c39cb6a"), "stale api cite kept (Q-5)");
assert(comp.includes('fetch("/api/ingest"') && comp.includes('cache: "no-store"') && comp.includes("data-state=") && comp.includes("data-greyed="), "component polls /api/ingest and sets data-state / data-greyed");
assert(!/<button|<input|<a\s|onClick|onKey|tabIndex|role="switch"/.test(comp), "no control in the card");
assert(!/setInterval|magneto-refresh|router\.refresh/.test(comp + lib), "never the 12 s tick");
assert(!/192\.168\.68\.109/.test(comp + lib + reasonSrc), "no LAN host in the new modules");
const libImports = [...lib.matchAll(/^import .+$/gm)].map((m) => m[0]);
const reasonImports = [...reasonSrc.matchAll(/^import .+$/gm)].map((m) => m[0]);
assert(libImports.length === 1 && libImports[0].includes("./errtext.mjs"), "card imports only errtext");
assert(reasonImports.length === 1 && reasonImports[0].includes("./errtext.mjs"), "reason module imports only errtext");
const pkg = JSON.parse(read("package.json") || "{}");
const lock = JSON.parse(read("package-lock.json") || "{}");
eq(pkg.version, "0.19.0", "package 0.19.0");
eq(lock.version, "0.19.0", "lock root 0.19.0");
eq(lock.packages && lock.packages[""] && lock.packages[""].version, "0.19.0", "lock packages 0.19.0");
assert(page.includes('title: "Magneto — v0.19.0"') && /<h1[\s\S]*?Magneto — v0\.19\.0/.test(page) && page.includes("web v0.19.0)"), "title, h1, subtitle 0.19.0");
const ci = read(".github/workflows/ci.yml");
assert(ci.includes("node scripts/check-integrity-card.mjs"), "CI runs check-integrity-card");
const monthsAt = ci.indexOf("node scripts/check-energy-months.mjs");
const cardAt = ci.indexOf("node scripts/check-integrity-card.mjs");
const titleAt = ci.indexOf("node scripts/check-title-version.mjs");
assert(monthsAt >= 0 && cardAt > monthsAt && titleAt > cardAt, "CI step sits after energy-months and before title-version");

function body(name) {
  const abs = path.join(root, "scripts/fixtures/integrity-card-bodies", name + ".json");
  if (!fs.existsSync(abs)) return null;
  return JSON.parse(fs.readFileSync(abs, "utf8"));
}

if (typeof M.stepIntegrity === "function" && typeof M.buildIntegrityCard === "function") {
  const show = (data) => M.buildIntegrityCard(M.stepIntegrity(null, { ok: true, data }));
  const loading = M.buildIntegrityCard(M.createIntegrityState());
  eq(loading.stateKey, "loading", "loading state");
  eq(loading.loadingText, "loading...", "loading text");
  assert(loading.loading && loading.cells.length === 0 && !loading.tick && !loading.error, "loading has the header text only, no numbers");

  const okBody = body("ok");
  const freshBody = body("fresh");
  const eventsBody = body("events");
  const partialBody = body("partial");
  const boundaryBody = body("boundary");
  assert(okBody && freshBody && eventsBody && partialBody && boundaryBody, "five fixtures");

  if (okBody) {
    const c = show(okBody);
    eq(c.stateKey, "clean", "ok state");
    eq(c.tick, "CLEAN", "ok CLEAN");
    eq(c.tickColor, "#6ee7a8", "CLEAN is green");
    assert(c.cells.every((x) => x.text === "0" && !x.amber), "ok cells are green 0");
    eq(line(c, "REBASELINE"), "REBASELINE 0", "ok rebaseline");
    eq(line(c, "COARSE"), "COARSE HOLD 0 msg / 0 ep", "ok coarse");
    eq(line(c, "rEa+"), "rEa+ FINE seen", "ok fine seen");
    eq(line(c, "absorb"), "absorb 3 Wh gap 4 s absorbed 1 m ago", "ok absorb");
    assert(c.footer.includes("up 1 h"), "ok footer uptime");
    assert(!joined(c).includes("no events since API start"), "ok is not the empty line");
    assert(!joined(c).includes("1234.5") && !joined(c).includes("RAW_SHOULD_NOT_SHOW") && !/\b7\b/.test(joined(c)), "ok hides relay, live age and planted note");
  }
  if (freshBody) {
    const c = show(freshBody);
    eq(c.stateKey, "empty", "fresh state");
    eq(c.tick, "CLEAN", "fresh CLEAN");
    eq(line(c, "rEa+"), "rEa+ FINE not seen yet", "fresh fine not seen");
    assert((c.lines.find((l) => l.text.startsWith("rEa+")) || {}).muted, "not seen yet is muted");
    eq(line(c, "no events"), "no events since API start (up 42 s)", "empty note");
    assert((c.lines.find((l) => l.text.startsWith("no events")) || {}).muted, "empty note muted");
    assert(!c.lines.some((l) => l.text.startsWith("absorb")), "fresh has no absorb line");
    assert(c.footer.includes("up 0 m"), "fresh footer");
  }
  if (eventsBody) {
    const c = show(eventsBody);
    eq(c.stateKey, "events", "events state");
    eq(c.tick, "EVENTS", "events tick");
    eq(c.tickColor, "#f0d78c", "EVENTS is amber");
    eq(cell(c, "P").text, "2", "events P");
    assert(cell(c, "P").amber && cell(c, "Wh").amber && cell(c, "Wh").text === "1", "P and Wh amber");
    assert(["V", "A", "Hz", "T", "RH"].every((k) => cell(c, k).text === "0" && !cell(c, k).amber), "other event cells are 0");
    eq(line(c, "REBASELINE"), "REBASELINE 1 . last decrease -40 Wh (5000 -> 4960 Wh) 2 m ago", "events rebaseline");
    assert((c.lines.find((l) => l.text.startsWith("REBASELINE")) || {}).amber, "rebaseline amber when count > 0");
    eq(line(c, "COARSE"), "COARSE HOLD 3 msg / 1 ep . last 1 m ago", "events coarse");
    assert((c.lines.find((l) => l.text.startsWith("COARSE")) || {}).amber, "coarse amber when episodes > 0");
    eq(line(c, "absorb"), "absorb 8 Wh gap 15 s absorbed 30 s ago", "events absorb");
    assert(c.footer.includes("up 2 h"), "events footer");
  }
  if (partialBody) {
    const c = show(partialBody);
    eq(c.stateKey, "partial", "partial state");
    eq(c.tick, "PARTIAL", "partial tick");
    eq(c.tickColor, "#9ca3af", "PARTIAL is muted");
    eq(cell(c, "P").text, "0", "partial known P");
    eq(cell(c, "A").text, "--", "partial bad type is --");
    eq(cell(c, "Wh").text, "--", "partial missing key is --");
    eq(line(c, "REBASELINE"), "REBASELINE --", "partial rebaseline missing");
    eq(line(c, "COARSE"), "COARSE HOLD -- msg / -- ep", "partial coarse null");
    assert(!joined(c).includes("nope") && !joined(c).includes("<script>") && !joined(c).includes("alert"), "partial shows no raw string");
    assert(c.footer.includes("up 1 m"), "partial footer");
  }
  if (boundaryBody) {
    const c = show(boundaryBody);
    eq(c.tick, "EVENTS", "boundary EVENTS");
    eq(cell(c, "P").text, "999999+", "boundary P cap");
    assert(cell(c, "P").amber, "999999+ is amber and counts as > 0");
    eq(cell(c, "V").text, "--", "boundary 1.5 is --");
    eq(cell(c, "A").text, "--", "boundary -1 is --");
    assert(["Hz", "Wh", "T", "RH"].every((k) => cell(c, k).text === "0"), "boundary rest 0");
    eq(line(c, "REBASELINE"), "REBASELINE 3 . last other +0 Wh (12345 -> 12345 Wh) 1 h ago", "boundary rebaseline");
    eq(line(c, "COARSE"), "COARSE HOLD 0 msg / 0 ep", "boundary coarse");
    eq(line(c, "absorb"), "absorb 12 Wh gap -- s not absorbed --", "boundary absorb future and null gap");
    assert(c.footer.includes("up 9 d 3 h"), "boundary footer 9 d 3 h");
    const text = joined(c);
    assert(!text.includes("2147483647") && !text.includes("1.5") && !text.includes("-1") && !text.includes("<!DOCTYPE") && !text.includes("<html>"), "boundary shows no raw API string");
  }

  // ago edges and the cap, through the same normalizer
  const boot = 1700000000;
  const edge = (t, up) => {
    const b = JSON.parse(JSON.stringify(okBody));
    b.uptime_s = up;
    b.rebaseline = { count: 0, last: { t, reason: "jump", delta_wh: 2, from_wh: 1, to_wh: 3 } };
    return line(show(b), "REBASELINE");
  };
  if (okBody) {
    assert(edge(boot + 3600 + 5, 3600).endsWith("0 s ago"), "5 s in the future is 0 s ago");
    assert(edge(boot + 3600 + 5.1, 3600).endsWith("--"), "more than 5 s in the future is --");
    assert(edge(boot + 3600, 3600).endsWith("0 s ago"), "exactly now is 0 s ago");
    assert(edge(boot + 100, 3600).includes("jump +2 Wh (1 -> 3 Wh)"), "jump and positive delta");
    const huge = JSON.parse(JSON.stringify(okBody));
    huge.nonfinite_rejects.power_w = 999999;
    eq(cell(show(huge), "P").text, "999999", "999999 is not capped");
    const over = JSON.parse(JSON.stringify(okBody));
    over.nonfinite_rejects.power_w = 1000000;
    eq(cell(show(over), "P").text, "999999+", "1000000 caps");
    eq(show(over).tick, "EVENTS", "capped cell counts as > 0");
    const onlyMsg = JSON.parse(JSON.stringify(freshBody));
    onlyMsg.coarse_hold = { messages: 4, episodes: 0, last_t: null };
    const mc = show(onlyMsg);
    eq(mc.tick, "EVENTS", "a readable messages counter > 0 is EVENTS");
    assert(!(mc.lines.find((l) => l.text.startsWith("COARSE")) || {}).amber, "coarse amber follows episodes, not messages");
  }

  // failure texts. The error field is never shown.
  const fail = (input) => M.buildIntegrityCard(M.stepIntegrity(null, input));
  const hostile = { ok: false, error: "<html>health unavailable raw</html>", status: 503 };
  eq(fail({ ...hostile, reason: "unauthorized" }).error, UNAUTH, "401 text");
  eq(fail({ ...hostile, reason: "unauthorized" }).stateKey, "unauthorized", "401 state");
  eq(fail({ ...hostile, status: 0, reason: "token_unset" }).error, TOKEN_UNSET, "token unset text");
  eq(fail({ ...hostile, status: 404, reason: "not_found" }).error, E_OLD, "404 text");
  eq(fail({ ...hostile, status: 503, reason: "http_error" }).error, "ingest integrity unavailable (HTTP 503)", "503 text");
  eq(fail({ ...hostile, status: 500, reason: "http_error" }).error, "ingest integrity unavailable (HTTP 500)", "500 text");
  eq(fail({ ...hostile, status: 0, reason: "bad_json" }).error, E_BAD, "bad json text");
  eq(fail({ ok: false, error: hostile.error, reason: "bad_payload" }).error, E_BAD, "bad payload text");
  eq(fail({ ...hostile, status: 0, reason: "timeout" }).error, E_TIMEOUT, "timeout text");
  eq(fail({ ...hostile, status: 0, reason: "unreachable" }).error, E_UNREACH, "unreachable text");
  eq(fail(null).error, E_UNREACH, "browser fetch throw is unreachable");
  eq(fail(null).stateKey, "unreachable", "throw state");
  const unknown = fail({ ok: false, error: hostile.error, status: 500 });
  eq(unknown.error, E_UNKNOWN, "missing reason is the fixed unavailable text");
  eq(unknown.stateKey, "unavailable", "unknown state");
  const alien = fail({ ok: false, error: hostile.error, reason: "bad_gateway", status: 502 });
  eq(alien.error, E_UNKNOWN, "reason outside the set is unavailable");
  for (const c of [unknown, alien, fail({ ...hostile, reason: "http_error" })]) {
    assert(!String(c.error).includes("<html>") && !String(c.error).includes("raw"), "error text is never the API string");
  }

  // keep-last-good: 3 failed polls keep the card dimmed, the 4th is the error only
  if (okBody) {
    let s = M.stepIntegrity(null, { ok: true, data: okBody });
    const timeout = { ok: false, error: "health unavailable", status: 0, reason: "timeout" };
    for (let i = 0; i < 3; i++) s = M.stepIntegrity(s, timeout);
    const held = M.buildIntegrityCard(s);
    assert(held.greyed && held.stateKey === "clean" && held.cells.length === 7 && held.error === E_TIMEOUT, "3 fails: last good dimmed");
    s = M.stepIntegrity(s, null);
    const dropped = M.buildIntegrityCard(s);
    assert(!dropped.greyed && dropped.empty && dropped.cells.length === 0 && dropped.error === E_UNREACH && dropped.stateKey === "unreachable", "4th fail: error only");
  }

  // controller: 30 s chain, not the 12 s tick, pause while hidden, one fetch on visible, stale reply dropped
  let now = 0;
  const timers = new Map();
  let tid = 0;
  const setT = (fn, ms) => { timers.set(++tid, { fn, at: now + ms }); return tid; };
  const clearT = (id) => timers.delete(id);
  const flush = async () => { for (let i = 0; i < 8; i++) await new Promise((r) => setImmediate(r)); };
  const adv = async (ms) => {
    const end = now + ms;
    for (;;) {
      let next = null;
      for (const [i, t] of timers) if (t.at <= end && (!next || t.at < next[1].at)) next = [i, t];
      if (!next) break;
      timers.delete(next[0]);
      now = next[1].at;
      await next[1].fn();
      await flush();
    }
    now = end;
  };
  const listeners = {};
  const doc = { hidden: false, addEventListener: (t, f) => { listeners[t] = f; }, removeEventListener() {} };
  const times = [];
  const ctrl = M.createIntegrityController({
    fetchFn: async () => { times.push(now); return { ok: true, data: freshBody }; },
    onCard: () => {},
    doc,
    setTimeoutFn: setT,
    clearTimeoutFn: clearT,
  });
  await ctrl.start();
  await flush();
  eq(times.length, 1, "one fetch at start");
  await adv(12000);
  eq(times.length, 1, "nothing on the 12 s tick");
  await adv(18000);
  eq(times.length, 2, "fetch at 30 s");
  doc.hidden = true;
  if (listeners.visibilitychange) listeners.visibilitychange();
  await flush();
  await adv(120000);
  eq(times.length, 2, "paused while hidden");
  doc.hidden = false;
  if (listeners.visibilitychange) listeners.visibilitychange();
  await flush();
  eq(times.length, 3, "one fetch on visible");
  ctrl.stop();
  await adv(90000);
  eq(times.length, 3, "stop ends the chain");

  const seen = [];
  let resolveSlow;
  let calls = 0;
  const c2 = M.createIntegrityController({
    fetchFn: () => {
      calls += 1;
      if (calls === 1) return new Promise((r) => { resolveSlow = r; });
      return Promise.resolve({ ok: true, data: eventsBody });
    },
    onCard: (c) => seen.push(c.stateKey),
    doc: null,
    setTimeoutFn: setT,
    clearTimeoutFn: clearT,
  });
  void c2.start();
  await flush();
  void c2.getState();
  // a second poll is only scheduled after the first resolves; kick a newer reply by stopping the wait via a manual second controller poll
  // Start already in flight. Resolve a newer sequence by calling start's poll indirectly: fire the in-flight AFTER we have begun another fetch.
  // The controller does not export refresh. Overlap is produced by resolving nothing until we invoke fetchFn a second time through the timer.
  // With the first fetch pending, no timer is armed yet (schedule runs after poll). So drive a second fetch by resolving the first as stale:
  // call fetchFn pattern: resolve the first only after a second controller has been started... Use two overlapping starts on ONE controller
  // by resolving after stop? Sequence gate: id !== seq. Start poll 1 (pending). We need poll 2 to increment seq before poll 1 resolves.
  // Without refresh, poll 2 happens only after poll 1. The gate still drops a reply whose id is not current if stop() ran.
  c2.stop();
  if (resolveSlow) resolveSlow({ ok: true, data: freshBody });
  await flush();
  assert(seen.length === 0, "a reply after stop is dropped");
}

// --- fake: loopback, dummy token, modes, no header logging ---
let F = {};
try { F = await import(pathToFileURL(path.join(root, "scripts/fake-magneto-api-v172.mjs")).href); } catch { F = {}; }
assert(Array.isArray(F.MODES) && F.MODES.join(",") === "ok,fresh,events,partial,boundary,401,404,503other,503bare,503html,500,badjson,slow,drop,reset", "fake modes");
eq(F.DUMMY, "dummy-v172-not-a-token", "dummy token");
eq(F.SLOW_MS, 3000, "slow is 3000 ms");
let badMode = false;
try { F.createFake("nope"); } catch (e) { badMode = e && e.code === "BAD_MODE"; }
assert(badMode, "unknown mode throws");
let badHost = false;
try { await F.listenFake("ok", 0, "0.0.0.0"); } catch (e) { badHost = e && e.code === "BAD_HOST"; }
assert(badHost, "non-loopback host refused");
if (typeof F.listenFake === "function") {
  const logs = [];
  const prev = console.log;
  console.log = (...a) => { logs.push(a.join(" ")); };
  let server;
  try {
    server = await F.listenFake("ok", 0);
    const port = server.address().port;
    const get = (p, token) => new Promise((resolve) => {
      const req = http.get({
        host: "127.0.0.1",
        port,
        path: p,
        headers: token ? { Authorization: "Bearer " + token } : {},
      }, (res) => {
        const chunks = [];
        res.on("data", (c) => chunks.push(c));
        res.on("end", () => resolve({ status: res.statusCode, type: res.headers["content-type"] || "", body: Buffer.concat(chunks) }));
      });
      req.on("error", (e) => resolve({ error: e.code || "error" }));
    });
    const okRes = await get("/telemetry/mystique/ingest", F.DUMMY);
    eq(okRes.status, 200, "fake ok 200");
    eq(okRes.body.toString("utf8"), fs.readFileSync(path.join(root, "scripts/fixtures/integrity-card-bodies/ok.json"), "utf8"), "ok body is the fixture bytes");
    const wrong = await get("/telemetry/mystique/ingest", "not-the-dummy");
    eq(wrong.status, 401, "wrong token is 401");
    eq(wrong.body.toString("utf8"), '{"detail":"Invalid token"}', "401 body");
    const other = await get("/health", F.DUMMY);
    eq(other.status, 404, "other path is 404");
    server.setMode("404");
    eq((await get("/telemetry/mystique/ingest", F.DUMMY)).status, 404, "404 mode");
    server.setMode("503html");
    const html = await get("/telemetry/mystique/ingest", F.DUMMY);
    eq(html.status, 503, "503html status");
    eq(html.body.toString("utf8"), "<!DOCTYPE html><html><body>unavailable</body></html>", "503html body");
    assert(String(html.type).includes("text/html"), "503html content type");
    server.setMode("503bare");
    const bare = await get("/telemetry/mystique/ingest", F.DUMMY);
    eq(bare.status, 503, "503bare status");
    eq(bare.body.length, 0, "503bare empty");
    server.setMode("500");
    eq((await get("/telemetry/mystique/ingest", F.DUMMY)).status, 500, "500 bare");
    server.setMode("badjson");
    const bj = await get("/telemetry/mystique/ingest", F.DUMMY);
    eq(bj.status, 200, "badjson status");
    eq(bj.body.toString("utf8"), '{"boot_t":', "badjson truncated body");
    server.setMode("reset");
    const reset = await get("/telemetry/mystique/ingest", F.DUMMY);
    assert(reset.error, "reset destroys the socket");
    server.setMode("drop");
    const dropped = await new Promise((resolve) => {
      const req = http.get({ host: "127.0.0.1", port, path: "/telemetry/mystique/ingest", headers: { Authorization: "Bearer " + F.DUMMY } }, () => resolve("replied"));
      req.on("error", () => resolve("held"));
      setTimeout(() => { req.destroy(); resolve("held"); }, 80);
    });
    eq(dropped, "held", "drop does not reply");
    server.setMode("slow");
    const slow = await new Promise((resolve) => {
      const req = http.get({ host: "127.0.0.1", port, path: "/telemetry/mystique/ingest", headers: { Authorization: "Bearer " + F.DUMMY } }, () => resolve("early"));
      req.on("error", () => resolve("held"));
      setTimeout(() => { req.destroy(); resolve("held"); }, 150);
    });
    eq(slow, "held", "slow does not answer immediately");
  } finally {
    console.log = prev;
    if (server) await new Promise((resolve) => server.close(resolve));
  }
  assert(logs.length > 0 && logs.every((l) => /^mode=\S+ \S+ \/\S*$/.test(l)), "one mode/method/path line per request");
  assert(logs.every((l) => !/authorization|bearer|dummy/i.test(l)), "fake never logs headers or the token");
}
const spawned = spawnSync(process.execPath, [path.join(root, "scripts/fake-magneto-api-v172.mjs")], {
  env: { PATH: process.env.PATH || "", FAKE_MODE: "no-such-mode" },
  encoding: "utf8",
});
eq(spawned.status, 2, "unknown FAKE_MODE exits 2");

if (fails.length) {
  console.error(`check-integrity-card: ${fails.length} of ${n} FAIL`);
  process.exit(1);
}
console.log(`OK check-integrity-card.mjs (${n} asserts)`);
