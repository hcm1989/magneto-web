#!/usr/bin/env node
/**
 * CI (v1.81): state-saving card. Rows SP1–SP14. --base is fail-on-main against
 * STATE_PERSIST_BASE (8230a63b). It expects SP1–SP13 FAIL, then prints BASE-FAIL OK.
 * A load problem prints BASE-LOAD STOP and exits 1. It never prints BASE-FAIL OK on a load problem.
 * Built-ins only at the import level. No live host. No token is sent anywhere.
 * Git is spawned with an argument array and shell: false.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootHere = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const BASE_SHA = "8230a63b748aaf56bf066505a2b48f5803f267f2";
const HTTP503 = "state saving unavailable (HTTP 503)";
const KEYS = ["enabled", "interval_s", "writes_ok", "writes_failed", "skipped_unchanged", "bytes_last", "bytes_total", "last_write_t", "last_write_age_s", "last_error", "last_error_t"];
const FIXTURES = ["ok", "fresh", "disabled", "failed", "recovered"];
const NAME = "MAGNETO_API_TOKEN";
const EM = "\u2014";
const LOAD_RAW = "unavailable (unauthorized " + EM + " check " + NAME + ")";
const LOAD_U = "unavailable (unauthorized \\u2014 check " + NAME + ")";
const LOAD_BRACE = "unavailable (unauthorized \\u{2014} check " + NAME + ")";
const ALLOW = [
  "unauthorized (check " + NAME + ")",
  NAME + " is not set",
  LOAD_RAW,
  LOAD_U,
  LOAD_BRACE,
];
const CLIENT_LIBS = [
  "lib/errtext.mjs",
  "lib/link-health.mjs",
  "lib/loadshed.mjs",
  "lib/loadshed-summary.mjs",
  "lib/energy-snapshot.mjs",
  "lib/mystique-snapshot.mjs",
  "lib/relays.mjs",
  "lib/snapshot.mjs",
];
const NEW_FILES = [
  "lib/state-persist.mjs",
  "app/state-persist-card.tsx",
  "app/api/state-persist/route.ts",
  "state-persist-modules.d.ts",
];
const BASE_ROWS = ["SP1", "SP2", "SP3", "SP4", "SP5", "SP6", "SP7", "SP8", "SP9", "SP10", "SP11", "SP12", "SP13"];
const HEAD_ROWS = BASE_ROWS.concat(["SP14"]);
const DUMMY = "dummy-v181-not-a-token";
const CLASS_NAMES = ["PermissionError", "FileNotFoundError", "NotADirectoryError", "IsADirectoryError", "OSError"];

class LoadStop extends Error {}

const want = (got, exp, what) => { if (got !== exp) throw new Error(what + ": got " + JSON.stringify(got) + " want " + JSON.stringify(exp)); };
const ok = (c, what) => { if (!c) throw new Error(what); };

function readText(root, rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error(rel + " missing");
  return fs.readFileSync(p, "utf8");
}
function readFix(root, name) {
  return JSON.parse(readText(root, "scripts/fixtures/state-persist-bodies/" + name + ".json"));
}
function clone(v) { return JSON.parse(JSON.stringify(v)); }

async function loadMod(root) {
  const rel = "lib/state-persist.mjs";
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error(rel + " missing");
  return import(pathToFileURL(p).href);
}

function visible(card) {
  const bits = [card.title, card.pill, card.message, card.footer, card.lastGood, card.aria, card.tooltip];
  for (const ln of card.lines || []) bits.push(ln.text, ln.title);
  return bits.filter((x) => typeof x === "string").join("\n");
}
function show(mod, body, now) {
  const clock = now || { mono: 0, wall: Date.UTC(2026, 0, 1, 12, 0, 0) };
  const picked = mod.pickStatePersist(body);
  const state = mod.stepStatePersist(null, { ok: true, body: picked }, clock);
  return { picked, state, card: mod.buildStatePersistCard(state, clock.mono) };
}

function nameScan(text, allow) {
  const list = allow || ALLOW;
  let count = 0;
  let stray = 0;
  let i = 0;
  while (i < text.length) {
    const at = text.indexOf(NAME, i);
    if (at < 0) break;
    count += 1;
    let hit = false;
    for (const lit of list) {
      const rel = lit.indexOf(NAME);
      const start = at - rel;
      if (rel >= 0 && start >= 0 && text.slice(start, start + lit.length) === lit) { hit = true; break; }
    }
    if (!hit) stray += 1;
    i = at + NAME.length;
  }
  return { count, stray };
}

function walkFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  const stack = [dir];
  while (stack.length) {
    const cur = stack.pop();
    for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
      const p = path.join(cur, ent.name);
      if (ent.isDirectory()) stack.push(p);
      else if (ent.isFile()) out.push(p);
    }
  }
  return out;
}

function scanTree(dir, token) {
  const files = walkFiles(dir);
  let withToken = 0;
  let withName = 0;
  let withStrayName = 0;
  let withLanIp = 0;
  let withUpstreamPath = 0;
  let withClass = 0;
  for (const file of files) {
    let text = "";
    try { text = fs.readFileSync(file); } catch { continue; }
    const s = text.toString("utf8");
    if (token && s.includes(token)) withToken += 1;
    if (s.includes("192.168.68.109")) withLanIp += 1;
    if (s.includes("/state/persist")) withUpstreamPath += 1;
    const scan = nameScan(s);
    if (scan.count > 0) withName += 1;
    if (scan.stray > 0) withStrayName += 1;
    if (CLASS_NAMES.some((n) => s.includes(n))) withClass += 1;
  }
  return { files: files.length, withToken, withName, withStrayName, withLanIp, withUpstreamPath, withClass };
}

async function rowSP1(root) {
  const mod = await loadMod(root);
  ok(typeof mod.normalizeStatePersist === "function", "normalizeStatePersist missing");
  ok(mod.STATE_PERSIST_POLL_MS === 30000 && mod.KEEP_FAILS === 3, "poll / keep constants");
  ok(mod.TITLE === "State saving \u00b7 read-only", "title");
  for (const name of FIXTURES) {
    const body = readFix(root, name);
    const n = mod.normalizeStatePersist(body);
    ok(n && n.ok === true, name + " accepted");
    ok(KEYS.every((k) => k in body), name + " has 11 keys");
  }
}

async function rowSP2(root) {
  const mod = await loadMod(root);
  const base = readFix(root, "ok");
  for (const key of KEYS) {
    const body = clone(base);
    delete body[key];
    const n = mod.normalizeStatePersist(body);
    ok(n && n.ok === false && n.error === mod.E_BAD, "missing " + key);
  }
  const bad = (edit, what) => {
    const body = clone(base);
    edit(body);
    const n = mod.normalizeStatePersist(body);
    ok(n && n.ok === false && n.error === mod.E_BAD, what);
  };
  bad((b) => { b.enabled = "true"; }, "enabled kind");
  bad((b) => { b.interval_s = 0; }, "interval 0");
  bad((b) => { b.interval_s = -1; }, "interval negative");
  bad((b) => { b.interval_s = "60"; }, "interval string");
  bad((b) => { b.writes_ok = 1.5; }, "writes_ok kind");
  bad((b) => { b.writes_ok = -1; }, "writes_ok negative");
  bad((b) => { b.writes_failed = -1; }, "writes_failed");
  bad((b) => { b.skipped_unchanged = -1; }, "skipped");
  bad((b) => { b.bytes_total = -1; }, "bytes_total");
  bad((b) => { b.bytes_last = -1; }, "bytes_last negative");
  bad((b) => { b.bytes_last = 1.5; }, "bytes_last kind");
  bad((b) => { b.last_write_t = 0; }, "last_write_t 0");
  bad((b) => { b.last_write_t = -1; }, "last_write_t negative");
  bad((b) => { b.last_write_age_s = -1; }, "age negative");
  bad((b) => { b.last_error = 1; }, "last_error kind");
  bad((b) => { b.last_error_t = 0; }, "last_error_t 0");
  bad((b) => { b.last_error = "PermissionError"; b.last_error_t = null; }, "I1 error without time");
  bad((b) => { b.last_error = null; b.last_error_t = 10; }, "I1 time without error");
  const extra = clone(base);
  extra.path = "/tmp/state.json";
  ok(mod.normalizeStatePersist(extra).ok === true, "extra key ignored");
}

async function rowSP3(root) {
  const mod = await loadMod(root);
  const body = clone(readFix(root, "ok"));
  body.path = "/var/lib/magneto-api/state.json";
  const picked = mod.pickStatePersist(body);
  const keys = Object.keys(picked);
  want(keys.length, 11, "pick key count");
  ok(KEYS.every((k) => keys.includes(k)), "pick has the 11 keys");
  ok(!("path" in picked), "path dropped");
  want(picked.last_error, null, "ok last_error id");
  ok(!JSON.stringify(picked).includes("state.json"), "pick body has no path text");
}

async function rowSP4(root) {
  const mod = await loadMod(root);
  const shown = show(mod, readFix(root, "ok"));
  const text = visible(shown.card);
  want(shown.card.stateKey, "ok", "ok state");
  want(shown.card.pill, "on", "on pill");
  want(shown.card.tone, "green", "green tone");
  ok(text.includes("every 60 s"), "every 60 s");
  ok(text.includes("Writes 1 ok"), "writes");
  ok(text.includes("\u00b7 0 failed") && !text.includes("failed since API start"), "zero failed");
  ok(text.includes("Last size 56 B"), "bytes last");
  ok(text.includes("Written since API start 56 B"), "bytes total");
  ok(/\d{2}:\d{2}:\d{2}/.test(text), "HH:MM:SS");
  ok(text.includes("Last error: none"), "no error");
  ok(text.includes(mod.SKIP_TIP), "skip tooltip");
  const big = clone(readFix(root, "ok"));
  big.writes_ok = 1234;
  big.bytes_last = 12300;
  big.bytes_total = 4100000;
  big.last_write_age_s = 42;
  big.interval_s = 60.5;
  const bigText = visible(show(mod, big).card);
  ok(bigText.includes("Writes 1,234 ok"), "grouped count");
  ok(bigText.includes("Last size 12.3 kB"), "kB");
  ok(bigText.includes("Written since API start 4.1 MB"), "MB");
  ok(bigText.includes("every 60.5 s"), "one decimal interval");
  ok(bigText.includes("(42 s ago at fetch)"), "age at fetch");
  const old = clone(readFix(root, "ok"));
  old.last_write_age_s = 151;
  ok(visible(show(mod, old).card).includes(mod.OLD_WRITE), "over 2 min note");
  const edge = clone(readFix(root, "ok"));
  edge.last_write_age_s = 150;
  ok(!visible(show(mod, edge).card).includes(mod.OLD_WRITE), "150 s has no note");
  want(show(mod, old).card.tone, "green", "age note stays green");
}

async function rowSP5(root) {
  const mod = await loadMod(root);
  const shown = show(mod, readFix(root, "disabled"));
  const card = shown.card;
  want(card.stateKey, "disabled", "disabled state");
  want(card.pill, "off", "off pill");
  want(card.tone, "grey", "grey tone");
  want(card.message, mod.OFF_LINE, "information line");
  want(card.lines.length, 0, "no counter lines");
  const text = visible(card);
  ok(!/Writes|Skipped|Last size|Last write|Last error|failed since/.test(text), "no counter text");
  ok(!/#ef4444|#f0a8a8|#dc2626|#f87171/.test(text + mod.toneColor(card.tone)), "no red");
  want(mod.toneColor(card.tone), mod.C_GREY, "off colour");
}

async function rowSP6(root) {
  const mod = await loadMod(root);
  const failed = show(mod, readFix(root, "failed"));
  want(failed.picked.last_error, "permission", "permission id");
  want(failed.card.tone, "amber", "amber");
  want(failed.card.pill, "last write failed", "amber pill");
  const failedText = visible(failed.card);
  ok(failedText.includes("Last error: permission denied"), "permission denied");
  ok(/at \d{2}:\d{2}:\d{2}/.test(failedText), "at HH:MM:SS");
  ok(failedText.includes("1 failed since API start"), "one failed");
  ok(!failedText.includes(mod.RECOVERED), "not recovered while error is set");
  const recovered = show(mod, readFix(root, "recovered"));
  const recoveredText = visible(recovered.card);
  want(recovered.card.tone, "green", "recovered green");
  ok(recoveredText.includes("Last error: none"), "recovered none");
  ok(recoveredText.includes(mod.RECOVERED), "recovered note");
  ok(recoveredText.includes("1 failed since API start"), "cumulative 1 still shown");
  const three = clone(readFix(root, "recovered"));
  three.writes_failed = 3;
  ok(visible(show(mod, three).card).includes("3 failed since API start"), "3 failed since API start");
  const cat = (name, id, phrase) => {
    const body = clone(readFix(root, "failed"));
    body.last_error = name;
    const got = show(mod, body);
    want(got.picked.last_error, id, name);
    ok(visible(got.card).includes("Last error: " + phrase), phrase);
  };
  cat("FileNotFoundError", "missing", "folder missing");
  cat("NotADirectoryError", "notdir", "not a folder");
  cat("IsADirectoryError", "notdir", "not a folder");
  cat("OSError", "os", "disk or system error");
  cat("TimeoutError", "other", "other error");
}

async function rowSP7(root) {
  const mod = await loadMod(root);
  const raw = readFix(root, "hostile");
  const shown = show(mod, raw);
  want(shown.picked.last_error, "other", "hostile id");
  ok(!("path" in shown.picked), "hostile path dropped");
  want(shown.card.stateKey, "ok", "hostile still ok");
  want(shown.card.tone, "amber", "hostile amber");
  const text = visible(shown.card);
  ok(text.includes("Last error: other error"), "other error");
  ok(!text.includes("/") && !text.includes("\\") && !text.includes("Errno") && !text.includes("state.json"), "no path text");
  const planted = clone(raw);
  planted.last_error = "<img src=x onerror=alert(1)>";
  const plantedText = visible(show(mod, planted).card);
  ok(!plantedText.includes("onerror") && !plantedText.includes("<img") && !plantedText.includes("alert"), "planted value not shown");
  ok(plantedText.includes("Last error: other error"), "planted is other");
}

async function rowSP8(root) {
  const mod = await loadMod(root);
  const shown = show(mod, readFix(root, "fresh"));
  want(shown.card.stateKey, "ok", "fresh is ok");
  want(shown.card.tone, "green", "fresh green");
  const text = visible(shown.card);
  ok(text.includes("Last size none"), "size none");
  ok(text.includes("Last write none"), "write none");
  ok(text.includes("Last error: none"), "error none");
  ok(text.includes(mod.FRESH_LINE), "no write yet");
  ok(!text.includes("ago at fetch"), "age omitted");
  ok(!text.includes(mod.E_BAD) && shown.card.message === null, "not an error");
}

async function rowSP9(root) {
  const mod = await loadMod(root);
  const picked = mod.pickStatePersist(readFix(root, "ok"));
  const okIn = { ok: true, body: picked };
  const fail = { ok: false, code: 503, error: HTTP503 };
  const wall = Date.UTC(2026, 10, 29, 20, 41, 7);
  let state = mod.stepStatePersist(null, okIn, { mono: 1000, wall: wall });
  want(mod.buildStatePersistCard(state, 1000).stateKey, "ok", "start ok");
  for (let i = 1; i <= 3; i++) {
    const now = { mono: 1000 + i * 30000, wall: wall + i * 30000 };
    state = mod.stepStatePersist(state, fail, now);
    const card = mod.buildStatePersistCard(state, now.mono);
    want(card.stateKey, "kept", "kept " + i);
    ok(card.greyed === true, "greyed " + i);
    ok(card.footer && card.footer.includes("last good ") && card.footer.includes(i * 30 + " s ago"), "age " + i);
    ok(card.footer.startsWith(HTTP503), "footer error " + i);
    ok(visible(card).includes("Writes 1 ok"), "data kept " + i);
  }
  state = mod.stepStatePersist(state, fail, { mono: 1000 + 120000, wall: wall + 120000 });
  const down = mod.buildStatePersistCard(state, 1000 + 120000);
  want(down.stateKey, "error", "4th is error");
  want(down.lines.length, 0, "4th drops data");
  want(down.message, HTTP503, "4th message");
  ok(down.lastGood && down.lastGood.startsWith("last good "), "4th remembers last good");
  state = mod.stepStatePersist(state, okIn, { mono: 200000, wall: wall + 200000 });
  const back = mod.buildStatePersistCard(state, 200000);
  want(back.stateKey, "ok", "ok clears");
  want(state.fails, 0, "fail count cleared");
  want(state.error, null, "error cleared");
  const keepOnce = (input, what) => {
    let s = mod.stepStatePersist(null, okIn, { mono: 1, wall: wall });
    s = mod.stepStatePersist(s, input, { mono: 2, wall: wall });
    want(mod.buildStatePersistCard(s, 2).stateKey, "kept", what);
  };
  keepOnce({ ok: false, code: 502, error: "state saving unavailable (HTTP 502)" }, "502 kept");
  keepOnce({ ok: false, code: 504, error: "state saving unavailable (HTTP 504)" }, "504 kept");
  keepOnce({ ok: false, code: 0, error: mod.E_TIMEOUT }, "timeout kept");
  keepOnce(null, "unreachable kept");
  let seen = null;
  const ctrl = mod.createStatePersistController({
    fetchFn: async () => okIn,
    onCard: (c) => { seen = c; },
    nowFn: () => ({ mono: 10, wall: wall }),
    setTimeoutFn: () => 1,
    clearTimeoutFn: () => {},
    doc: { hidden: false, addEventListener() {}, removeEventListener() {} },
  });
  await ctrl.start();
  ctrl.stop();
  ok(seen && seen.stateKey === "ok", "controller publishes ok");
}

async function rowSP10(root) {
  const mod = await loadMod(root);
  const picked = mod.pickStatePersist(readFix(root, "ok"));
  const clock = { mono: 5, wall: Date.UTC(2026, 0, 2, 8, 0, 0) };
  const good = () => mod.stepStatePersist(null, { ok: true, body: picked }, clock);
  const unauth = mod.buildStatePersistCard(mod.stepStatePersist(good(), { ok: false, code: 401 }, clock), clock.mono);
  want(unauth.stateKey, "unauth", "401 state");
  want(unauth.message, mod.UNAUTH, "401 text");
  want(unauth.lines.length, 0, "401 drops data");
  want(unauth.lastGood, null, "401 drops last good");
  ok(!visible(unauth).includes("Writes"), "401 shows no counters");
  const noKeep = (input, message, what) => {
    const card = mod.buildStatePersistCard(mod.stepStatePersist(good(), input, clock), clock.mono);
    want(card.stateKey, "error", what + " state");
    want(card.message, message, what + " text");
    want(card.lines.length, 0, what + " no keep");
  };
  noKeep({ ok: false, code: 404, error: mod.E_OLD_API }, mod.E_OLD_API, "404");
  noKeep({ ok: false, code: 500, error: "state saving unavailable (HTTP 500)" }, "state saving unavailable (HTTP 500)", "500");
  noKeep({ ok: false, code: 200, error: mod.E_BAD }, mod.E_BAD, "bad");
  const planted = { ok: false, code: 0, kind: "token_unset", error: "PLANTED /var/lib/state.json" };
  const tokenCard = mod.buildStatePersistCard(mod.stepStatePersist(good(), planted, clock), clock.mono);
  want(tokenCard.stateKey, "error", "token state");
  want(tokenCard.message, "MAGNETO_API_TOKEN is not set", "token text");
  want(tokenCard.lines.length, 0, "token no keep");
  ok(!visible(tokenCard).includes("PLANTED") && !visible(tokenCard).includes("state.json"), "token text is fixed");
  const broken = clone(readFix(root, "ok"));
  delete broken.bytes_total;
  const badCard = mod.buildStatePersistCard(mod.stepStatePersist(good(), { ok: true, body: broken }, clock), clock.mono);
  want(badCard.stateKey, "error", "bad body state");
  want(badCard.lines.length, 0, "bad body no keep");
}

async function rowSP11(root) {
  const mod = await loadMod(root);
  const timeout = new Error("x");
  timeout.name = "TimeoutError";
  const abort = new Error(mod.TOKEN_UNSET || "MAGNETO_API_TOKEN is not set");
  abort.name = "AbortError";
  const token = new Error("MAGNETO_API_TOKEN is not set");
  want(mod.catchStatePersist(timeout, true), mod.E_TIMEOUT, "timeout before responded");
  want(mod.catchStatePersist(abort, false), mod.E_TIMEOUT, "abort is timeout");
  want(mod.catchStatePersist(new SyntaxError("nope"), true), mod.E_BAD, "responded is bad");
  want(mod.catchStatePersist(token, true), mod.E_BAD, "responded before token");
  want(mod.catchStatePersist(token, false), "MAGNETO_API_TOKEN is not set", "token");
  want(mod.catchStatePersist(new Error("down"), false), mod.E_UNREACH, "unreachable");
  const hostile = "OSError: [Errno 28] No space left on device: '/var/lib/magneto-api/state.json'";
  want(mod.safeError({ ok: false, error: hostile }), mod.E_UNREACH, "safeError rejects raw text");
  want(mod.safeError({ ok: false, code: 401, error: hostile }), mod.UNAUTH, "401 ignores body text");
  want(mod.safeError({ ok: false, code: 0, kind: "token_unset", error: hostile }), "MAGNETO_API_TOKEN is not set", "kind token_unset");
  want(mod.safeError({ ok: false, error: mod.E_BAD }), mod.E_BAD, "bad allowed");
  want(mod.safeError({ ok: false, error: mod.E_OLD_API }), mod.E_OLD_API, "old api allowed");
  want(mod.safeError({ ok: false, error: HTTP503 }), HTTP503, "http allowed");
  want(mod.safeError({ ok: false, error: "state saving unavailable (HTTP 500)" }), "state saving unavailable (HTTP 500)", "http 500 allowed");
  want(mod.safeError({ ok: false, error: "state saving unavailable (HTTP 99)" }), mod.E_UNREACH, "short http rejected");
  ok(!mod.safeError({ error: hostile }).includes("Errno"), "safeError output has no Errno");
}

function forbid(src, needle, what) {
  ok(!src.includes(needle), what + " contains " + needle);
}

async function renderCard(root, card) {
  const req = createRequire(path.join(root, "package.json"));
  const ts = req("typescript");
  const React = req("react");
  const { renderToStaticMarkup } = req("react-dom/server");
  let src = readText(root, "app/state-persist-card.tsx");
  src = src.replace(/^"use client";\s*/, "");
  src = src.replace('from "@/lib/state-persist.mjs"', 'from "../lib/state-persist.mjs"');
  const js = ts.transpileModule(src, {
    compilerOptions: {
      jsx: ts.JsxEmit.ReactJSX,
      module: ts.ModuleKind.ES2022,
      target: ts.ScriptTarget.ES2022,
    },
    fileName: "state-persist-card.tsx",
  }).outputText;
  const tmp = path.join(root, "scripts", "_sp_ssr_view_" + crypto.randomBytes(4).toString("hex") + ".mjs");
  fs.writeFileSync(tmp, js);
  try {
    const mod = await import(pathToFileURL(tmp).href);
    const html = renderToStaticMarkup(React.createElement(mod.StatePersistCardView, { card }));
    const loading = renderToStaticMarkup(React.createElement(mod.default));
    return { html, loading };
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}

async function rowSP12(root) {
  const lib = readText(root, "lib/state-persist.mjs");
  const card = readText(root, "app/state-persist-card.tsx");
  const route = readText(root, "app/api/state-persist/route.ts");
  readText(root, "state-persist-modules.d.ts");
  for (const src of [lib, card, route]) {
    forbid(src, "innerHTML", "new file");
    forbid(src, "dangerouslySetInnerHTML", "new file");
    forbid(src, "NEXT_PUBLIC", "new file");
    forbid(src, DUMMY, "new file");
  }
  forbid(lib, "process.env", "lib");
  forbid(card, "process.env", "card");
  forbid(lib, NAME, "lib");
  forbid(card, NAME, "card");
  ok(/export async function GET\(/.test(route), "proxy is GET");
  ok(!/export async function (POST|PUT|PATCH|DELETE)\(/.test(route), "proxy has no other method");
  ok(route.includes('dynamic = "force-dynamic"'), "force-dynamic");
  ok(route.includes('"Cache-Control": "no-store"') || route.includes("no-store"), "no-store");
  ok(!card.includes("dangerouslySetInnerHTML") && !card.includes("innerHTML"), "card has no raw html sink");
  const self = [
    "unauthorized (check " + NAME + ")",
    NAME + " is not set",
    LOAD_RAW,
    LOAD_U,
    LOAD_BRACE,
  ].join("\n");
  const selfScan = nameScan(self);
  want(selfScan.stray, 0, "allow-list accepts raw em dash and both escapes");
  want(selfScan.count, 5, "allow-list saw five literals");
  ok(nameScan("const t = process.env." + NAME).stray === 1, "stray env read is caught");
  ok(nameScan("unavailable (unauthorized - check " + NAME + ")").stray === 1, "hyphen is not the em dash");
  const withoutLoad = ALLOW.filter((lit) => lit !== LOAD_RAW && lit !== LOAD_U && lit !== LOAD_BRACE);
  ok(nameScan(LOAD_U, withoutLoad).stray === 1, "negative control without the em-dash string");
  ok(nameScan(LOAD_RAW, withoutLoad).stray === 1, "negative control raw em dash");
  ok(nameScan(LOAD_BRACE, withoutLoad).stray === 1, "negative control brace escape");
  for (const rel of CLIENT_LIBS) {
    const scan = nameScan(readText(root, rel));
    ok(scan.stray === 0, rel + " stray name " + scan.stray);
  }
  const loadshed = readText(root, "lib/loadshed.mjs");
  ok(loadshed.includes("\\u2014") && nameScan(loadshed).stray === 0, "loadshed \\u2014 spelling is allow-listed");
  const mod = await loadMod(root);
  const hostile = show(mod, readFix(root, "hostile"));
  const plantedBody = clone(readFix(root, "hostile"));
  plantedBody.last_error = "<img src=x onerror=alert(1)>";
  const planted = show(mod, plantedBody);
  const rendered = await renderCard(root, planted.card);
  ok(rendered.loading.includes('data-state="loading"'), "SSR loading");
  const html = rendered.html + renderToNothing(await renderCard(root, hostile.card));
  ok(!/<img|onerror/i.test(html), "SSR has no img/onerror");
  ok(!html.includes("Errno") && !html.includes("state.json") && !html.includes("/var/"), "SSR has no path");
  const nextStatic = path.join(root, ".next", "static");
  if (fs.existsSync(nextStatic)) {
    const stat = scanTree(nextStatic, DUMMY);
    console.log("static: files=" + stat.files + " withToken=" + stat.withToken + " withName=" + stat.withName + " withStrayName=" + stat.withStrayName + " withLanIp=" + stat.withLanIp + " withUpstreamPath=" + stat.withUpstreamPath + " withClass=" + stat.withClass);
    ok(stat.withToken === 0 && stat.withStrayName === 0 && stat.withLanIp === 0 && stat.withUpstreamPath === 0 && stat.withClass === 0, "static leak");
    const server = scanTree(path.join(root, ".next", "server"), DUMMY);
    ok(server.withToken === 0, "server bundle has the dummy token");
  }
}

function renderToNothing(rendered) {
  return rendered && rendered.html ? rendered.html : "";
}

async function rowSP13(root) {
  const page = readText(root, "app/page.tsx");
  const mounts = page.split("<StatePersistCard />").length - 1;
  want(mounts, 1, "mount count");
  ok(page.includes('import StatePersistCard from "./state-persist-card"'), "import");
  const health = page.indexOf('label="Health"');
  const leaves = page.indexOf("<LeavesAgeCard />");
  const card = page.indexOf("<StatePersistCard />");
  const next = page.indexOf('label="Mystique"');
  ok(health >= 0 && leaves > health && card > leaves && next > card, "mounted after leaf-age inside Health");
}

async function rowSP14(root) {
  const ci = readText(root, ".github/workflows/ci.yml");
  const lines = ci.split("\n");
  const plain = lines.filter((l) => l.trim() === "- run: node scripts/check-state-persist.mjs");
  const base = lines.filter((l) => l.includes("node scripts/check-state-persist.mjs --base"));
  const pin = lines.filter((l) => l.includes("STATE_PERSIST_BASE: " + BASE_SHA));
  want(plain.length, 1, "one plain check");
  want(base.length, 1, "one --base step");
  want(pin.length, 1, "base pin");
}

const ROWS = {
  SP1: rowSP1, SP2: rowSP2, SP3: rowSP3, SP4: rowSP4, SP5: rowSP5, SP6: rowSP6, SP7: rowSP7,
  SP8: rowSP8, SP9: rowSP9, SP10: rowSP10, SP11: rowSP11, SP12: rowSP12, SP13: rowSP13, SP14: rowSP14,
};

function git(args) {
  return spawnSync("git", [
    "-c", "core.autocrlf=false",
    "-c", "core.eol=lf",
    "-c", "core.fsmonitor=false",
    "--no-optional-locks",
    "-C", rootHere,
    ...args,
  ], { shell: false, encoding: "utf8" });
}
function gitExit(r) { return typeof r.status === "number" ? r.status : 1; }

async function runRows(root, ids) {
  const failed = [];
  const passed = [];
  for (const id of ids) {
    try {
      await ROWS[id](root);
      console.log(id + " PASS");
      passed.push(id);
    } catch (e) {
      const why = (e && e.message) ? e.message.split("\n")[0] : String(e);
      console.log(id + " FAIL " + why);
      failed.push(id);
    }
  }
  return { failed, passed };
}

async function runBase() {
  const base = process.env.STATE_PERSIST_BASE ?? "";
  if (!/^[0-9a-f]{40}$/.test(base)) {
    console.log("BASE-LOAD STOP STATE_PERSIST_BASE is not 40 lowercase hex");
    return 1;
  }
  const base8 = base.slice(0, 8);
  let dir = null;
  try {
    const have = git(["cat-file", "-e", base + "^{commit}"]);
    if (gitExit(have) !== 0) {
      if (process.env.STATE_PERSIST_NO_FETCH === "1") {
        throw new LoadStop("base " + base8 + " absent and STATE_PERSIST_NO_FETCH=1 (no fetch)");
      }
      const fetched = git(["fetch", "--depth=1", "--no-tags", "origin", base]);
      if (gitExit(fetched) !== 0) throw new LoadStop("git fetch " + base8 + " exit " + gitExit(fetched));
      const again = git(["cat-file", "-e", base + "^{commit}"]);
      if (gitExit(again) !== 0) throw new LoadStop("base " + base8 + " absent after fetch");
    }
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "state-persist-base-"));
    const added = git(["worktree", "add", "--force", "--detach", dir, base]);
    if (gitExit(added) !== 0) throw new LoadStop("git worktree add " + base8 + " exit " + gitExit(added));
    const { failed, passed } = await runRows(dir, BASE_ROWS);
    const same = failed.join(",") === BASE_ROWS.join(",") && passed.length === 0;
    if (!same) {
      console.log("BASE-FAIL STOP fail=[" + failed.join(" ") + "] pass=[" + passed.join(" ") + "]");
      return 1;
    }
    console.log("BASE-FAIL OK");
    return 0;
  } catch (e) {
    const why = e instanceof LoadStop ? e.message : ((e && e.name) || "Error");
    console.log("BASE-LOAD STOP " + why);
    return 1;
  } finally {
    if (dir) {
      git(["worktree", "remove", "--force", dir]);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
}

if (process.argv.includes("--base")) {
  const code = await runBase();
  process.exit(code);
}

const { failed, passed } = await runRows(rootHere, HEAD_ROWS);
console.log("check-state-persist: " + passed.length + "/" + HEAD_ROWS.length + " PASS");
process.exit(failed.length === 0 ? 0 : 1);
