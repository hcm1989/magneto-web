#!/usr/bin/env node
/**
 * CI (v1.59): Mystique receive-continuity card. Behaviour rows B1–B8.
 * B3 renders the real card from fetchMystiqueContinuity's 503 path (127.0.0.1 only).
 * No live Pi. Dummy token only, and only inside the render child.
 */
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const lib = (p) => pathToFileURL(path.join(root, "lib", p)).href;
const read = (p) => (fs.existsSync(path.join(root, p)) ? fs.readFileSync(path.join(root, p), "utf8") : "");
const J = (x) => JSON.stringify(x);
const fixture = (name) => {
  const p = path.join(root, "scripts", "fixtures", "continuity-bodies", name + ".json");
  if (!fs.existsSync(p)) throw new Error(`fixture ${name} missing`);
  return JSON.parse(fs.readFileSync(p, "utf8"));
};

const UNAUTH = "unauthorized (check MAGNETO_API_TOKEN)";
const TOKEN_UNSET = "MAGNETO_API_TOKEN is not set";
const WAITING = "no power_w history yet (FastAPI 503)";
const SOURCE = "magneto-api live receive of power_w";

const named = (name, msg = "x") => { const e = new Error(msg); e.name = name; return e; };
const timeoutErr = () => (typeof DOMException === "function" ? new DOMException("The operation was aborted due to timeout", "TimeoutError") : named("TimeoutError"));
const netErr = () => new TypeError("fetch failed");
const jsonErr = () => new SyntaxError("Unexpected token '<'");
const tokenErr = () => new Error(TOKEN_UNSET);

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

function errorEl(html) {
  const m = String(html).match(/<p\b[^>]*data-continuity-error="1"[^>]*>[\s\S]*?<\/p>/);
  if (!m) throw new Error("rendered card has no continuity error element");
  return m[0];
}

let renderCache;
function rendered() {
  if (renderCache) return renderCache;
  const child = spawnSync(process.execPath, [path.join(root, "scripts/continuity-render-check.mjs")], {
    cwd: root,
    encoding: "utf8",
    timeout: 30000,
    env: { ...process.env, MAGNETO_API_TOKEN: "", MAGNETO_API_BASE_URL: "http://127.0.0.1:9" },
  });
  if (child.status !== 0) {
    const why = (child.stderr || child.stdout || "render check failed").slice(0, 900);
    throw new Error(why);
  }
  const line = (child.stdout || "").split("\n").find((l) => l.startsWith("RESULT "));
  if (!line) throw new Error("render check printed no RESULT");
  renderCache = JSON.parse(line.slice("RESULT ".length));
  return renderCache;
}

const results = [];

results.push(await test("B1", async () => {
  const E = await import(lib("continuity.mjs"));
  const LH = await import(lib("link-health.mjs"));
  ok(typeof E.normalizeContinuity === "function", "normalizeContinuity missing");
  want(E.CONTINUITY_POLL_MS, 30000, "poll is 30 s");
  want(E.CONTINUITY_POLL_MS, LH.LINK_HEALTH_POLL_MS, "poll matches link-health");
  const view = E.normalizeContinuity(fixture("ok"));
  ok(view.ok === true, "happy fixture normalises");
  want(view.source, SOURCE, "source");
  want(view.window.covered_s, 3600, "covered_s");
  want(view.window.window_s, 3600, "window_s");
  want(view.window.disconnects, 2, "disconnects");
  want(view.window.open, 1, "sessions.open");
  want(view.sumNote, null, "exact sum has no note");
  want(view.truncated, false, "happy ring is not truncated");
  const tail = E.normalizeContinuity(fixture("stale_tail"));
  ok(tail.ok === true, "stale tail normalises");
  want(tail.window.open, 0, "stale tail open stays 0");
  want(tail.window.disconnects, fixture("stale_tail").window.disconnects, "stale tail does not invent a disconnect");
  want(tail.window.gap_s, 40, "stale tail gap_s is the API value");
  const shown = E.continuityDisplay(tail);
  ok(shown && shown.footer.endsWith("open 0"), "footer shows open 0");
}));

results.push(await test("B2", async () => {
  const E = await import(lib("continuity.mjs"));
  const view = E.normalizeContinuity(fixture("ok"));
  const d = E.continuityDisplay(view);
  ok(d, "happy display");
  ok(d.coverage.includes("3600 / 3600 s") && d.coverage.includes("complete yes") && !d.coverage.includes("truncated"), "coverage line");
  ok(d.disconnects.includes("2") && d.disconnects.includes("100") && d.disconnects.includes("receive holes"), "disconnects line");
  ok(d.apiSide.includes("1") && d.apiSide.includes("20") && d.apiSide.includes(E.API_SIDE_LABEL), "api-side label");
  want(d.source, SOURCE, "source verbatim");
  ok(E.CAPTION.startsWith("Receive continuity, not Mystique uptime."), "receive-continuity caption");
  ok(E.CAPTION.includes("15 s grace") && d.n1.includes("15 s grace"), "N1 grace note");
  ok(d.footer.includes("2026-11-06T15:41:00+00:00") && d.footer.includes("12") && d.footer.endsWith("open 1"), "footer as_of, threshold, open");
  ok(!d.footer.includes("121") && !d.footer.includes("417") && !d.footer.includes("419") && !d.footer.includes("421"), "footer has no other sessions fields");
  const r = rendered();
  ok(r.happyHtml.includes(E.API_SIDE_LABEL), "card renders the api-side label");
  ok(r.happyHtml.includes("Receive continuity, not Mystique uptime."), "card renders the caption");
  ok(r.happyHtml.includes(SOURCE), "card renders source");
  ok(r.happyHtml.includes("data-continuity-footer=\"1\"") && r.happyHtml.includes("open 1"), "card footer shows open");
  ok(!r.happyHtml.includes("121") && !r.happyHtml.includes("3660"), "card does not render unused session or counter numbers");
  ok(r.happyHtml.includes("Mystique continuity"), "card title");
}));

results.push(await test("B3", async () => {
  const W = await import(lib("waiting.mjs"));
  const card = read("app/mystique-continuity-card.tsx");
  const page = read("app/page.tsx");
  ok(card.includes("isWaiting(") && card.includes("cardErrColor("), "card calls isWaiting and cardErrColor");
  ok(page.includes('from "@/lib/waiting.mjs"') && page.includes("isWaiting") && page.includes("cardErrColor"), "page uses the same isWaiting / cardErrColor");
  const r = rendered();
  want(r.waiting.error, WAITING, "503 mapped string");
  want(r.waiting.ok, false, "503 is not ok");
  ok(!Object.prototype.hasOwnProperty.call(r.waiting, "stale"), "503 result has no stale key");
  ok(r.waitingFlag === true && W.WAITING_RE.test(WAITING) && W.isWaiting(r.waiting.error), "mapped string matches WAITING_RE / isWaiting");
  want(r.waitingColor, W.C_GREY, "cardErrColor of the 503 result is grey");
  want(r.waitingColor, "#6b7280", "grey is the cockpit waiting colour");
  const el = errorEl(r.waitingHtml);
  ok(el.includes(WAITING), "card text is the mapped 503 string");
  ok(el.includes('class="waiting"'), "card sets the waiting class from isWaiting");
  ok(el.includes("#6b7280"), "card paints #6b7280 from cardErrColor");
  ok(!el.includes("#f0a8a8"), "503 error element is not red");
  want(r.red.error, "continuity unavailable (HTTP 504)", "504 text");
  ok(!Object.prototype.hasOwnProperty.call(r.red, "stale"), "504 result has no stale key");
  want(r.redColor, "#f0a8a8", "504 cardErrColor is red");
  const el504 = errorEl(r.redHtml);
  ok(el504.includes("#f0a8a8") && !el504.includes('class="waiting"'), "504 renders red, not waiting");
  want(r.other.error, "continuity unavailable (HTTP 503)", "other 503 detail stays httpText");
  const elOther = errorEl(r.otherHtml);
  ok(elOther.includes("#f0a8a8") && !elOther.includes('class="waiting"'), "unmapped 503 renders red");
}));

results.push(await test("B4", async () => {
  const E = await import(lib("continuity.mjs"));
  want(E.catchContinuity(timeoutErr(), false), E.E_TIMEOUT, "timeout");
  want(E.catchContinuity(timeoutErr(), true), E.E_TIMEOUT, "timeout wins over responded");
  want(E.catchContinuity(new TypeError("Cannot read properties of undefined"), true), E.E_BAD, "responded TypeError → bad payload");
  want(E.catchContinuity(jsonErr(), true), E.E_BAD, "responded SyntaxError → bad payload");
  want(E.catchContinuity(tokenErr(), true), E.E_BAD, "responded before TOKEN_UNSET");
  want(E.catchContinuity(tokenErr(), false), TOKEN_UNSET, "TOKEN_UNSET");
  want(E.catchContinuity(new Error(TOKEN_UNSET + " planted"), false), E.E_UNREACH, "TOKEN_UNSET is equality only");
  want(E.catchContinuity(netErr(), false), E.E_UNREACH, "unreachable");
  want(E.catchContinuity("x", false), E.E_UNREACH, "non-Error → unreachable");
  want(E.catchContinuity(jsonErr(), false), E.E_UNREACH, "SyntaxError without a response → unreachable");
  want(E.mapContinuityHttp(401).error, UNAUTH, "401");
  want(E.mapContinuityHttp(504).error, "continuity unavailable (HTTP 504)", "504 httpText");
  ok(!Object.prototype.hasOwnProperty.call(E.mapContinuityHttp(504), "stale"), "504 map has no stale key");
  want(E.mapContinuityHttp(503, "no power_w history yet").error, WAITING, "503 empty history");
  want(E.mapContinuityHttp(503, "something else").error, "continuity unavailable (HTTP 503)", "503 other detail");
  want(E.mapContinuityHttp(400).error, "continuity unavailable (HTTP 400)", "proxy/HTTP 400");
  want(E.mapContinuityHttp(422).error, "continuity unavailable (HTTP 422)", "API 422");
  const planted = new Error("error sending request for url (http://192.0.2.1:8000/x): Bearer dummy-v159-not-a-token");
  const t = E.catchContinuity(planted, false);
  ok(!/192\.0\.2\.1|Bearer|dummy-v159/.test(t), "catchContinuity leaked");
}));

results.push(await test("B5", async () => {
  const E = await import(lib("continuity.mjs"));
  ok(E.sumExceeds(0.1, 0, 0, 0) === false, "diff 0.1 is inside tolerance");
  ok(E.sumExceeds(0.1000000002, 0, 0, 0) === false, "diff 0.1000000002 stays inside 0.1 + 1e-9");
  ok(E.sumExceeds(0.1 + 1e-9, 0, 0, 0) === false, "diff equal to 0.1 + 1e-9 is not a note");
  ok(E.sumExceeds(0.100000002, 0, 0, 0) === true, "diff just over tolerance notes");
  ok(E.sumExceeds(0.2, 0, 0, 0) === true, "diff 0.2 notes");
  const inside = E.normalizeContinuity(fixture("ok"));
  ok(inside.ok === true && inside.sumNote === null, "happy sum does not note");
  const body = fixture("ok");
  body.window.api_gap_s = 19.8;
  const drift = E.normalizeContinuity(body);
  ok(drift.ok === true, "drift is not a hard fail");
  want(drift.sumNote, E.SUM_NOTE, "drift soft note");
  const shown = E.continuityDisplay(drift);
  ok(shown && shown.coverage.includes("3600") && shown.sumNote === E.SUM_NOTE, "soft note keeps the numbers");
  const r = rendered();
  ok(r.drift.ok === true && r.drift.sumNote === E.SUM_NOTE, "rendered drift stays ok");
  ok(r.driftHtml.includes(E.SUM_NOTE) && r.driftHtml.includes("data-continuity-sum=\"1\""), "card shows the soft note");
  ok(!r.driftHtml.includes("data-continuity-error"), "soft note is not an error");
  ok(r.driftHtml.includes("3600"), "card still shows coverage when the sum drifts");
}));

results.push(await test("B6", async () => {
  const page = read("app/page.tsx");
  const card = read("app/mystique-continuity-card.tsx");
  const route = read("app/api/continuity/route.ts");
  const mag = read("lib/magneto.ts");
  const src = read("lib/continuity.mjs");
  ok(page.includes('title: "Magneto — v0.19.0"') && /<h1[\s\S]*?Magneto — v0\.19\.0/.test(page) && page.includes("web v0.19.0)"), "title v0.19.0");
  ok(JSON.parse(read("package.json") || "{}").version === "0.19.0", "package version stays 0.12.0");
  for (const [name, text] of [["card", card], ["route", route], ["lib", src]]) {
    ok(text.length > 0, `${name} missing`);
    ok(!/innerHTML|dangerouslySetInnerHTML/.test(text), `${name} has an HTML sink`);
    ok(!/dummy-v159-not-a-token|Bearer /.test(text), `${name} has a token literal`);
    ok(!/return e\.message/.test(text), `${name} returns e.message`);
  }
  ok(card.includes('fetch("/api/continuity"') && card.includes("CONTINUITY_POLL_MS") && card.includes("setTimeout"), "card polls /api/continuity on its own timer");
  ok(!/setInterval|AutoRefresh|magneto-refresh/.test(card), "card does not use the 12 s tick");
  ok(!/@\/lib\/magneto/.test(card), "client card does not import magneto");
  const iFn = mag.indexOf("export async function fetchMystiqueContinuity");
  const jFn = mag.indexOf("\nexport ", iFn + 10);
  const fn = iFn < 0 ? "" : mag.slice(iFn, jFn < 0 ? mag.length : jFn);
  ok(fn.includes("/telemetry/mystique/power/continuity?window_s="), "proxy upstream path");
  ok(fn.includes("mapContinuityHttp") && fn.includes("catchContinuity") && fn.includes("normalizeContinuity"), "fetch uses the continuity mappers");
  ok(!/return e\.message|dummy-v159/.test(fn), "fetch function has no raw message or token literal");
  ok(!/\bstale\s*:/.test(fn), "fetch does not set stale");
  const i400 = route.indexOf("status: 400");
  const iFetch = route.indexOf("fetchMystiqueContinuity(");
  ok(i400 > 0 && iFetch > i400, "proxy 400 returns before Magneto");
  ok(route.includes('getAll("window_s")') && route.includes('httpText("continuity", 400)') && route.includes("no-store"), "F10 400 body and no-store");
  const E = await import(lib("continuity.mjs"));
  want(E.parseWindowS([]), 3600, "missing window_s defaults to 3600");
  want(E.parseWindowS(["3600"]), 3600, "3600");
  want(E.parseWindowS(["60"]), 60, "60");
  want(E.parseWindowS(["59"]), null, "59 rejected");
  want(E.parseWindowS(["3601"]), null, "3601 rejected");
  want(E.parseWindowS(["60.5"]), null, "non-integer rejected");
  want(E.parseWindowS(["abc"]), null, "bad query rejected");
  want(E.parseWindowS(["7", "3600"]), null, "repeated query rejected");
  const iTrend = page.indexOf('aria-label="Mystique power trend"');
  const iCard = page.indexOf("<MystiqueContinuityCard />");
  const iVolt = page.indexOf("<h2 style={label}>Mystique voltage</h2>");
  ok(iTrend > 0 && iCard > iTrend && iVolt > iCard, "card is after the power trend and before voltage");
  ok(page.indexOf('<MgGroup label="Mystique"') < iCard && page.indexOf('<MgGroup label="Sabretooth"') > iCard, "card stays in the Mystique group");
  ok(page.includes("<EnergyCostCard />"), "energy-cost card stays mounted");
  ok(/- run: node scripts\/check-energy-cost\.mjs\n\s+- run: node scripts\/check-continuity-card\.mjs\n/.test(read(".github/workflows/ci.yml")), "CI runs the continuity check after energy-cost");
}));

results.push(await test("B7", async () => {
  const E = await import(lib("continuity.mjs"));
  const body = fixture("schema2");
  ok(body.schema_version === 2 && body.window.covered_s === 4242.5 && body.window.disconnects === 77, "schema2 fixture carries numbers");
  const view = E.normalizeContinuity(body);
  want(view.ok, false, "schema 2 is not ok");
  want(view.error, E.E_SCHEMA, "fixed schema error");
  ok(!("window" in view) && !("source" in view) && !("sumNote" in view), "schema error result has no data fields");
  want(E.continuityDisplay(view), null, "schema error display has no numbers");
  ok(!JSON.stringify(view).includes("4242.5") && !JSON.stringify(view).includes("77"), "schema error JSON has no fixture numbers");
  const r = rendered();
  want(r.schema.error, E.E_SCHEMA, "rendered schema error");
  ok(!r.schemaHtml.includes("4242.5") && !r.schemaHtml.includes("data-continuity-coverage"), "card renders no coverage numbers for schema 2");
  ok(!r.schemaHtml.includes(">77<") && !r.schemaHtml.includes("disconnects"), "card does not render schema2 disconnects");
  ok(errorEl(r.schemaHtml).includes(E.E_SCHEMA), "card shows the fixed schema error");
}));

results.push(await test("B8", async () => {
  const E = await import(lib("continuity.mjs"));
  const body = fixture("truncated");
  const view = E.normalizeContinuity(body);
  ok(view.ok === true && view.truncated === true && view.window.complete === false, "truncated fixture normalises");
  const d = E.continuityDisplay(view);
  ok(d && d.coverage.includes("truncated") && d.coverage.includes("complete no"), "display shows truncated and complete no");
  ok(d.coverage.includes("coverage_start") && d.coverage.includes("2026-11-06T15:11:00+00:00"), "coverage versus coverage_start");
  const r = rendered();
  ok(r.truncatedHtml.includes('data-continuity-truncated="1"'), "card truncated badge");
  ok(r.truncatedHtml.includes("truncated") && r.truncatedHtml.includes("complete no"), "card shows truncated and complete=false");
  ok(r.truncatedHtml.includes("2026-11-06T15:11:00+00:00"), "card shows coverage_start");
}));

const failed = results.filter((r) => !r).length;
console.log(`check-continuity-card: ${results.length - failed}/8 PASS`);
process.exit(failed ? 1 : 0);
