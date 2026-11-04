#!/usr/bin/env node
/**
 * CI (v1.54): friendly error text on every web card (desktop v1.48 parity, magneto-desktop cb9207c
 * src-tauri/src/lib.rs friendly_net / http_text, src/errtext.js). Paper v154 §7.1, tests T1–T7.
 * Each test loads what it needs with its own dynamic import inside its own try/catch and prints
 * "T<n> PASS" or "T<n> FAIL <reason>"; exit 1 if any test failed. No deps, no network, dummy values only.
 * Expected on main 9d76ccc: T1–T5 and T7 FAIL, T6 PASS (T6 is the C1 regression guard: it passes on main by design).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const lib = (p) => pathToFileURL(path.join(root, "lib", p)).href;
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const J = (x) => JSON.stringify(x);

const UNAUTH = "unauthorized (check MAGNETO_API_TOKEN)";
const TOKEN_UNSET = "MAGNETO_API_TOKEN is not set";
// = desk:src/errtext.js RAW_RE (cb9207c), plus the bare web raw shapes (paper R1)
const RAW_RE = /error sending request|error decoding|expected value|reqwest|serde|https?:\/\/| fetch failed:| JSON:| connect timeout$/i;
const WEB_RAW_RE = /fetch failed|Failed to fetch|Unexpected token|is not valid JSON/;
const raw = (s) => typeof s !== "string" || RAW_RE.test(s) || WEB_RAW_RE.test(s);

const named = (name, msg = "x") => { const e = new Error(msg); e.name = name; return e; };
const timeoutErr = () => (typeof DOMException === "function" ? new DOMException("The operation was aborted due to timeout", "TimeoutError") : named("TimeoutError"));
const abortErr = () => (typeof DOMException === "function" ? new DOMException("This operation was aborted", "AbortError") : named("AbortError"));
const netErr = () => new TypeError("fetch failed");
const jsonErr = () => new SyntaxError("Unexpected token '<', \"<html>not \"... is not valid JSON");
const tokenErr = () => new Error(TOKEN_UNSET);

/** One test: body throws an Error("<reason>") on the first failed expectation. */
async function test(id, body) {
  try {
    await body();
    console.log(`${id} PASS`);
    return true;
  } catch (e) {
    const why = e && e.code === "ERR_MODULE_NOT_FOUND" ? "module not found" : (e && e.message) || String(e);
    console.log(`${id} FAIL ${why}`);
    return false;
  }
}
const want = (got, exp, what) => { if (got !== exp) throw new Error(`${what}: got ${J(got)} want ${J(exp)}`); };
const ok = (c, what) => { if (!c) throw new Error(what); };
const notRaw = (s, what) => { if (raw(s)) throw new Error(`${what}: raw text ${J(s)}`); };

const results = [];

// T1 — lib/errtext.mjs failText mirrors friendly_net (lib.rs:102-110); never e.message except TOKEN_UNSET
results.push(await test("T1", async () => {
  const E = await import(lib("errtext.mjs"));
  ok(typeof E.failText === "function", "failText missing");
  want(E.failText("health", netErr()), "health unreachable", "network TypeError");
  want(E.failText("health", timeoutErr()), "health timeout", "DOMException TimeoutError");
  want(E.failText("health", abortErr()), "health timeout", "AbortError (body-read abort, F3)");
  want(E.failText("health", jsonErr()), "health unavailable (bad payload)", "SyntaxError from res.json()");
  want(E.failText("health", tokenErr()), TOKEN_UNSET, "missing token");
  want(E.failText("health", "x"), "health unreachable", "non-Error");
  want(E.failText("health", undefined), "health unreachable", "undefined");
  want(E.failText("health", new TypeError("x is not a function"), true), "health unavailable (bad payload)", "TypeError after a response (responded)");
  want(E.failText("health", new TypeError("x is not a function"), false), "health unreachable", "TypeError, no response");
  want(E.failText("health", timeoutErr(), true), "health timeout", "timeout during the body read stays timeout");
  want(E.failText("health", new Error(TOKEN_UNSET + " planted")), "health unreachable", "TOKEN_UNSET matched by equality only");
  want(E.TOKEN_UNSET, TOKEN_UNSET, "TOKEN_UNSET constant");
  want(E.UNAUTH, UNAUTH, "UNAUTH = desktop errtext.js");
  const planted = new Error("error sending request for url (http://192.0.2.1:8000/x): Bearer dummy-v154-not-a-token");
  for (const [e, r] of [[netErr(), false], [jsonErr(), false], [planted, false], [planted, true], [new Error("boom"), true], [{ message: "fetch failed" }, false], [null, false]]) {
    const t = E.failText("health", e, r);
    notRaw(t, "failText output");
    ok(!/192\.0\.2\.1|Bearer|dummy-v154/.test(t), `failText leaked ${J(t)}`);
  }
}));

// T2 — httpText mirrors http_text (lib.rs:113-119)
results.push(await test("T2", async () => {
  const E = await import(lib("errtext.mjs"));
  ok(typeof E.httpText === "function", "httpText missing");
  want(E.httpText("events", 401), UNAUTH, "401");
  want(E.httpText("events", 500), "events unavailable (HTTP 500)", "500");
  want(E.httpText("power history", 404), "power history unavailable (HTTP 404)", "404");
}));

// T3 — lib/snapshot.mjs (rows 13-14): thrown → errtext; non-504 → unavailable (HTTP n); 504 stays "<n> HTTP 504" (Q5)
results.push(await test("T3", async () => {
  const S = await import(lib("snapshot.mjs"));
  const m = (r) => S.mapSnapshot(r);
  want(m({ thrown: netErr() }).status.error, "status unreachable", "thrown network status");
  want(m({ thrown: netErr() }).leaves.door.error, "door unreachable", "thrown network leaf");
  want(m({ thrown: jsonErr() }).leaves.k1.error, "k1 unavailable (bad payload)", "bad JSON leaf");
  want(m({ thrown: new TypeError("x"), responded: true }).status.error, "status unavailable (bad payload)", "TypeError after response");
  want(m({ thrown: timeoutErr() }).status.error, "status timeout", "timeout");
  want(m({ thrown: tokenErr() }).status.error, TOKEN_UNSET, "missing token");
  want(m({ code: 500 }).status.error, "status unavailable (HTTP 500)", "500 status");
  want(m({ code: 500 }).leaves.d1.error, "d1 unavailable (HTTP 500)", "500 leaf");
  want(m({ code: 504 }).status.error, "status HTTP 504", "504 status (Q5 unchanged)");
  want(m({ code: 504 }).leaves.kb.error, "kb HTTP 504", "504 leaf (Q5 unchanged)");
  want(m({ code: 503 }).status.error, "no sabretooth status yet (FastAPI 503)", "503 unchanged");
  want(m({ code: 503 }).leaves.k2.error, "no sentinel k2 yet (FastAPI 503)", "503 leaf unchanged");
  want(m({ code: 401 }).status.error, UNAUTH, "401 unchanged");
  want(m({ code: 200, body: { status: null, status_link_down: true, leaves: {} } }).status.error, "status HTTP 504", "link-down status (Q5)");
  for (const r of [{ thrown: netErr() }, { thrown: jsonErr() }, { thrown: "x" }, { code: 418 }]) {
    const o = m(r);
    notRaw(o.status.error, `status ${J(r)}`);
    for (const v of Object.values(o.leaves)) notRaw(v.error, `leaf ${J(r)}`);
  }
}));

// T4 — lib/mystique-snapshot.mjs (rows 15-16) and lib/energy-snapshot.mjs (rows 17-18)
results.push(await test("T4", async () => {
  const M = await import(lib("mystique-snapshot.mjs"));
  const G = await import(lib("energy-snapshot.mjs"));
  want(M.mapMystiqueSnapshot({ code: 500 }).power.error, "power unavailable (HTTP 500)", "mystique 500 power");
  want(M.mapMystiqueSnapshot({ code: 500 }).voltage.error, "mystique voltage unavailable (HTTP 500)", "mystique 500 voltage");
  want(M.mapMystiqueSnapshot({ thrown: netErr() }).power.error, "power unreachable", "mystique thrown");
  want(M.mapMystiqueSnapshot({ thrown: jsonErr() }).energy.error, "mystique energy unavailable (bad payload)", "mystique bad JSON");
  want(M.mapMystiqueSnapshot({ thrown: new TypeError("x"), responded: true }).current.error, "mystique current unavailable (bad payload)", "mystique after response");
  want(M.mapMystiqueSnapshot({ code: 503 }).frequency.error, "no frequency_hz yet (FastAPI 503)", "mystique 503 unchanged");
  want(M.mapMystiqueSnapshot({ code: 401 }).power.error, UNAUTH, "mystique 401 unchanged");
  want(M.mapMystiqueSnapshot({ code: 504 }).energy.error, "energy_wh stale (HTTP 504)", "mystique 504 unchanged");
  want(G.mapEnergySnapshot({ code: 500 }).today.error, "mystique energy today unavailable (HTTP 500)", "energy 500");
  want(G.mapEnergySnapshot({ thrown: netErr() }).today.error, "mystique energy today unreachable", "energy thrown");
  want(G.mapEnergySnapshot({ thrown: jsonErr(), responded: true }).today.error, "mystique energy today unavailable (bad payload)", "energy bad JSON");
  want(G.mapEnergySnapshot({ thrown: tokenErr() }).today.error, TOKEN_UNSET, "energy missing token");
  want(G.mapEnergySnapshot({ code: 503 }).today.error, "no energy today yet (FastAPI 503)", "energy 503 unchanged");
  want(G.mapEnergySnapshot({ code: 504 }).today.error, "energy_wh stale (HTTP 504)", "energy 504 unchanged");
  for (const r of [{ thrown: netErr() }, { thrown: jsonErr() }, { thrown: "x" }, { code: 418 }]) {
    for (const v of Object.values(M.mapMystiqueSnapshot(r))) notRaw(v.error, `mystique ${J(r)}`);
    notRaw(G.mapEnergySnapshot(r).today.error, `energy ${J(r)}`);
  }
}));

// T5 — whitelists keep TOKEN_UNSET (rows 19-21, F2) + the server catch mappers of rows 9-12, order pinned
results.push(await test("T5", async () => {
  const LH = await import(lib("link-health.mjs"));
  const LA = await import(lib("leaves-age.mjs"));
  const DS = await import(lib("dht-stats.mjs"));
  const R = await import(lib("relays.mjs"));
  const tok = { ok: false, code: 0, error: TOKEN_UNSET };
  want(LH.stepLinkHealth(null, tok).error, TOKEN_UNSET, "link health step keeps TOKEN_UNSET");
  want(LA.stepLeavesAge(null, tok).error, TOKEN_UNSET, "leaf ages step keeps TOKEN_UNSET");
  want(DS.stepDhtStats(null, tok).error, TOKEN_UNSET, "DHT stats step keeps TOKEN_UNSET");
  want(R.stepRelays(null, tok).error, TOKEN_UNSET, "relay state step keeps TOKEN_UNSET");
  want(LH.stepLinkHealth(null, { ok: false, code: 0, error: TOKEN_UNSET + " x" }).error, "link health unreachable", "whitelist is exact");
  const cards = [
    ["relay state", R.catchRelays, "relay state unavailable (bad payload)", "relay state timeout", "relay state unreachable"],
    ["link health", LH.catchLinkHealth, LH.E_BAD, LH.E_TIMEOUT, LH.E_UNREACH],
    ["leaf ages", LA.catchLeavesAge, LA.E_BAD, LA.E_TIMEOUT, LA.E_UNREACH],
    ["DHT stats", DS.catchDhtStats, DS.E_BAD, DS.E_TIMEOUT, DS.E_UNREACH],
  ];
  for (const [label, f, bad, tmo, unr] of cards) {
    ok(typeof f === "function", `${label} catch mapper missing (no responded)`);
    want(bad, `${label} unavailable (bad payload)`, `${label} bad-payload constant`);
    // bad body: a code bug / bad body after the response arrived
    want(f(new TypeError("Cannot read properties of undefined"), true), bad, `${label} TypeError + responded → bad payload`);
    want(f(jsonErr(), true), bad, `${label} SyntaxError + responded → bad payload`);
    // order: 1 timeout, 2 bad payload (responded), 3 TOKEN_UNSET, 4 unreachable
    want(f(timeoutErr(), true), tmo, `${label} timeout first (even after a response)`);
    want(f(timeoutErr(), false), tmo, `${label} timeout`);
    want(f(tokenErr(), true), bad, `${label} responded before TOKEN_UNSET`);
    want(f(tokenErr(), false), TOKEN_UNSET, `${label} TOKEN_UNSET`);
    want(f(netErr(), false), unr, `${label} unreachable`);
    want(f("x", false), unr, `${label} non-Error → unreachable`);
  }
}));

// T6 — C1 regression guard (passes on main too, by design): a DHT 503 → waiting, no data, no keep-last-good
results.push(await test("T6", async () => {
  const DS = await import(lib("dht-stats.mjs"));
  const W503 = { ok: false, code: 503, error: DS.E_WAIT };
  const fresh = DS.stepDhtStats(null, W503);
  ok(fresh.waiting === true && fresh.data === null && fresh.fails === 0, `fresh 503 state ${J({ waiting: fresh.waiting, data: fresh.data, fails: fresh.fails })}`);
  const c0 = DS.buildDhtStatsCard(fresh);
  want(c0.message, DS.WAITING, "fresh 503 message");
  ok(!/last update/.test(J(c0)), "fresh 503 shows no last update");
  const body = JSON.parse(read("scripts/fixtures/dht-stats-bodies/complete.json") || "null");
  ok(body, "fixture dht-stats-bodies/complete.json");
  const good = DS.stepDhtStats(null, { ok: true, body });
  ok(good.data && good.data.ok === true, "good body accepted");
  const failed = DS.stepDhtStats(good, { ok: false, code: 0, error: DS.E_TIMEOUT });
  ok(failed.fails === 1, "one failed poll counted");
  const after = DS.stepDhtStats(failed, W503);
  ok(after.waiting === true && after.data === null && after.fails === 0, `503 after good: ${J({ waiting: after.waiting, data: !!after.data, fails: after.fails })}`);
  const c1 = DS.buildDhtStatsCard(after);
  ok(typeof c1.message === "string" && c1.message.startsWith(DS.WAITING + " \u00b7 last update ") && /\d{2}:\d{2}$/.test(c1.message), `503 after good message ${J(c1.message)}`);
  // server side: 503 → E_WAIT mapped before the generic non-200 branch (magneto.ts:1038)
  const mag = read("lib/magneto.ts");
  const i503 = mag.indexOf("if (res.status === 503) return { ok: false, code: 503, error: DS_E_WAIT };");
  const iGen = mag.indexOf("error: `DHT stats unavailable (HTTP ${res.status})`");
  ok(i503 > 0 && iGen > i503, "magneto.ts maps the DHT 503 before the generic branch");
}));

// T7 — static: no raw-message paths left; the TOKEN_UNSET throw is unique in lib/ (n2)
results.push(await test("T7", async () => {
  const files = ["lib/magneto.ts", "lib/snapshot.mjs", "lib/mystique-snapshot.mjs", "lib/energy-snapshot.mjs"];
  for (const f of files) {
    const s = read(f);
    ok(s.length > 0, `${f} missing`);
    ok(!/return e\.message/.test(s), `${f} has return e.message`);
    ok(!s.includes("`${label} fetch failed`"), `${f} has \`\${label} fetch failed\``);
    ok(!/ HTTP \$\{(res\.status|code)\}`/.test(s), `${f} has a bare "HTTP \${…}\`" outside httpText`);
  }
  ok(!/fetch failed/.test(read("app/bill-check-card.tsx")), "app/bill-check-card.tsx has fetch failed");
  const needle = 'throw new Error("MAGNETO_API_TOKEN is not set")';
  let count = 0;
  for (const f of fs.readdirSync(path.join(root, "lib"))) count += read(`lib/${f}`).split(needle).length - 1;
  want(count, 1, `${needle} count in lib/`);
  const et = read("lib/errtext.mjs");
  ok(et.length > 0, "lib/errtext.mjs missing");
  ok(!/innerHTML|dangerouslySetInnerHTML|\.message\b(?!\s*===)/.test(et.replace(/\/\*[\s\S]*?\*\//g, "")), "lib/errtext.mjs uses no message except the equality check, no HTML sink");
}));

const failed = results.filter((r) => !r).length;
console.log(`check-friendly-errors: ${results.length - failed}/${results.length} PASS`);
process.exit(failed ? 1 : 0);
