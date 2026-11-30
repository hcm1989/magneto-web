#!/usr/bin/env node
/**
 * CI (v1.77): Sabretooth link card shows totals.rejected_payloads.
 * Rows LR1-LR9. --base is fail-on-main against LINK_REJ_BASE (559ea1e0).
 * It expects LR1-LR7 FAIL and LR8 PASS, then prints BASE-FAIL OK.
 * A load problem prints BASE-LOAD STOP and exits 1. It never prints BASE-FAIL OK.
 * No live host. No token. Git is spawned with an argument array and shell: false.
 * Synthetic bodies are one edit of the sha-pinned online-complete.json. Not recorded.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DOT = " \u00b7 ";
const E_BAD = "link health unavailable (bad payload)";
const LINE2 = "bad status payloads ignored: 2 since API start";
const ARIA2 = "; bad status payloads ignored: 2 since API start";
const UNAUTH_LAST = "unauthorized (check MAGNETO_API_TOKEN)" + DOT + "last update 23:41";
const GAP2 = "changed across an API gap: at least 2";
const ONLINE_COMPLETE_SHA = "c355c1241b17f5a1e22af00c55d0eb30000f44a7015ada0f0c79dafadd105451";
const FIXTURES = [
  "online-complete",
  "online-building",
  "online-baseline",
  "offline",
  "stale-link-down",
  "online-grace-down",
  "stale-not-seen",
  "unknown-never-seen",
  "boot-never-seen-down",
  "truncated",
  "truncated-building",
  "gap-lower-bound",
];
const GUARDS = {
  "app/api/link-health/route.ts": "7bae8de12d43969ec85f7d5b2fee059e36f7f0cf5f1ebde8fee90b460e6b3b16",
  "lib/magneto.ts": "f98fd75a3ff81fba2eeb7a4ba0d4fff93dc1674bc17ec628e922c64aa7ea8c86",
  "lib/errtext.mjs": "008ee4932ae1a2b6f883db6bf87a2d2a096e4f6a3466a7bd2b7a10bc636d2fc0",
};
const BASE_PINS = {
  "lib/link-health.mjs": "a1170ffb094f3a861a51921a61cd0b6e463a7682b5c3b5de69646258b9f9912e",
  "lib/errtext.mjs": "008ee4932ae1a2b6f883db6bf87a2d2a096e4f6a3466a7bd2b7a10bc636d2fc0",
  "app/sabretooth-link-health-card.tsx": "2e1545b9f083448585b3aa0408fea5d7adc225c034954260963871893df5fba8",
};
const BASE_FAIL = ["LR1", "LR2", "LR3", "LR4", "LR5", "LR6", "LR7"];
const BASE_PASS = ["LR8"];

class LoadStop extends Error {}

const J = (x) => JSON.stringify(x);
const want = (got, exp, what) => { if (got !== exp) throw new Error(what + ": got " + J(got) + " want " + J(exp)); };
const ok = (c, what) => { if (!c) throw new Error(what); };

function readFix(name) {
  return JSON.parse(fs.readFileSync(path.join(root, "scripts/fixtures/link-health-bodies", name + ".json"), "utf8"));
}
function clone(v) {
  return JSON.parse(JSON.stringify(v));
}
/** Synthetic: one edit of the sha-pinned online-complete body. Not a recorded fixture. */
function synthetic(edit) {
  const body = clone(readFix("online-complete"));
  edit(body);
  return body;
}
function sha256File(rel) {
  return crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex");
}
function cardOf(mod, body) {
  return mod.buildLinkHealthCard(mod.stepLinkHealth(null, { ok: true, body: body }));
}

function rowLR1(mod) {
  ok(FIXTURES.length === 12, "12 recorded fixtures");
  const raw = fs.readFileSync(path.join(root, "scripts/fixtures/link-health-bodies/online-complete.json"), "utf8").replace(/\r\n/g, "\n");
  want(crypto.createHash("sha256").update(raw).digest("hex"), ONLINE_COMPLETE_SHA, "online-complete sha256");
  for (const name of FIXTURES) {
    const picked = mod.pickLinkHealth(readFix(name));
    ok(picked && picked.totals && "rejected_payloads" in picked.totals, name + " totals.rejected_payloads present");
    want(picked.totals.rejected_payloads, 0, name + " rejected_payloads");
  }
  const two = synthetic((b) => { b.totals.rejected_payloads = 2; });
  want(mod.pickLinkHealth(two).totals.rejected_payloads, 2, "synthetic 2");
  const absent = synthetic((b) => { delete b.totals.rejected_payloads; });
  const pickedAbsent = mod.pickLinkHealth(absent);
  ok(pickedAbsent && pickedAbsent.totals && !("rejected_payloads" in pickedAbsent.totals), "synthetic absent stays absent");
}

function rowLR2(mod) {
  const two = mod.normalizeLinkHealth(synthetic((b) => { b.totals.rejected_payloads = 2; }));
  ok(two && two.ok === true, "synthetic 2 normalizes");
  want(two.rejected, 2, "synthetic 2 rejected");
  const zero = mod.normalizeLinkHealth(readFix("online-complete"));
  ok(zero && zero.ok === true, "recorded 0 normalizes");
  want(zero.rejected, 0, "recorded 0 rejected");
  const absent = mod.normalizeLinkHealth(synthetic((b) => { delete b.totals.rejected_payloads; }));
  ok(absent && absent.ok === true, "synthetic absent normalizes");
  want(absent.rejected, null, "synthetic absent rejected");
}

function rowLR3(mod) {
  for (const bad of [-1, 1.5, "2", null, true]) {
    const n = mod.normalizeLinkHealth(synthetic((b) => { b.totals.rejected_payloads = bad; }));
    ok(n && n.ok === false, "synthetic " + J(bad) + " is not ok");
    want(n.error, E_BAD, "synthetic " + J(bad) + " E_BAD");
  }
}

function rowLR4(mod) {
  want(cardOf(mod, synthetic((b) => { b.totals.rejected_payloads = 2; })).rejected, LINE2, "synthetic 2 line");
  want(cardOf(mod, readFix("online-complete")).rejected, null, "recorded 0 line");
  want(cardOf(mod, synthetic((b) => { delete b.totals.rejected_payloads; })).rejected, null, "synthetic absent line");
}

function rowLR5(mod) {
  let st = mod.stepLinkHealth(null, { ok: true, body: syntheticFrom("gap-lower-bound", (b) => { b.totals.rejected_payloads = 2; }) });
  st = mod.stepLinkHealth(st, { ok: false, code: 401, error: "nope" });
  const card = mod.buildLinkHealthCard(st);
  ok(card && typeof card.aria === "string" && card.aria.includes(ARIA2), "aria contains the rejected phrase");
  const gapAt = card.aria.indexOf(GAP2);
  const rejAt = card.aria.indexOf(ARIA2);
  const errAt = card.aria.indexOf("unauthorized (check MAGNETO_API_TOKEN)");
  ok(gapAt >= 0 && rejAt > gapAt && errAt > rejAt, "aria order is gap, then rejected, then error");
}

function syntheticFrom(name, edit) {
  const body = clone(readFix(name));
  edit(body);
  return body;
}

function rowLR6(mod) {
  let st = mod.stepLinkHealth(null, { ok: true, body: synthetic((b) => { b.totals.rejected_payloads = 2; }) });
  st = mod.stepLinkHealth(st, { ok: false, code: 401, error: "nope" });
  const kept = mod.buildLinkHealthCard(st);
  ok(kept && kept.greyed === true && kept.empty === false, "keep-last-good is greyed and not empty");
  want(kept.rejected, LINE2, "line kept");
  want(kept.error, UNAUTH_LAST, "401 footer");
  for (let i = 0; i < 3; i++) st = mod.stepLinkHealth(st, { ok: false, code: 401, error: "nope" });
  const dropped = mod.buildLinkHealthCard(st);
  ok(dropped && dropped.empty === true, "empty after 4 failures");
  want(dropped.rejected, null, "no line after 4 failures");
  ok(!String(dropped.aria).includes("bad status payloads ignored"), "aria has no line after 4 failures");
}

function rowLR7(cardSrc) {
  const hits = cardSrc.match(/data-link-rejected="1"/g) || [];
  ok(hits.length === 1, "one data-link-rejected");
  const paras = cardSrc.match(/<p\b[^>]*>\s*\{card\.rejected\}\s*<\/p>/g) || [];
  ok(paras.length === 1, "{card.rejected} is the text node of one p");
  ok(paras[0].includes('data-link-rejected="1"'), "that p carries data-link-rejected");
  ok(!cardSrc.includes("dangerouslySetInnerHTML") && !cardSrc.includes("innerHTML"), "no dangerouslySetInnerHTML / innerHTML");
  ok(!/<style/i.test(cardSrc), "no style element");
  const code = cardSrc.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
  ok(!/\{\s*\.\.\./.test(code), "no JSX spread");
}

function rowLR8(mod) {
  for (const [rel, pin] of Object.entries(GUARDS)) {
    want(sha256File(rel), pin, rel + " sha256");
  }
  want(mod.LINK_HEALTH_POLL_MS, 30000, "LINK_HEALTH_POLL_MS");
  want(mod.KEEP_FAILS, 3, "KEEP_FAILS");
}

function rowLR9() {
  const ci = fs.readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8");
  ok(/- run: node scripts\/check-continuity-sessions\.mjs\n\s+- run: node scripts\/check-link-rejected\.mjs\n/.test(ci), "check-link-rejected.mjs comes right after check-continuity-sessions.mjs");
  ok(ci.includes("node scripts/check-link-rejected.mjs --base"), "--base step");
  ok(ci.includes("LINK_REJ_BASE: 559ea1e04e32bbc374d6645e8c39f1ca6df0c77b"), "LINK_REJ_BASE pin");
  ok(/- run: node scripts\/check-link-health\.mjs\n\s+- run: node scripts\/check-leaves-age\.mjs\n/.test(ci), "check-leaves-age stays adjacent to check-link-health");
}

const HEAD_ROWS = [
  ["LR1", (mod, cardSrc) => rowLR1(mod)],
  ["LR2", (mod, cardSrc) => rowLR2(mod)],
  ["LR3", (mod, cardSrc) => rowLR3(mod)],
  ["LR4", (mod, cardSrc) => rowLR4(mod)],
  ["LR5", (mod, cardSrc) => rowLR5(mod)],
  ["LR6", (mod, cardSrc) => rowLR6(mod)],
  ["LR7", (mod, cardSrc) => rowLR7(cardSrc)],
  ["LR8", (mod, cardSrc) => rowLR8(mod)],
  ["LR9", () => rowLR9()],
];

function git(args) {
  return spawnSync("git", [
    "-c", "core.autocrlf=false",
    "-c", "core.eol=lf",
    "-c", "core.fsmonitor=false",
    "--no-optional-locks",
    "-C", root,
    ...args,
  ], { shell: false, encoding: "buffer" });
}

function gitExit(r) {
  return typeof r.status === "number" ? r.status : 1;
}

async function runBase() {
  const base = process.env.LINK_REJ_BASE ?? "";
  if (!/^[0-9a-f]{40}$/.test(base)) {
    console.log("BASE-LOAD STOP LINK_REJ_BASE is not 40 lowercase hex");
    return 1;
  }
  const base8 = base.slice(0, 8);
  let dir = null;
  try {
    const have = git(["cat-file", "-e", base + "^{commit}"]);
    if (gitExit(have) !== 0) {
      if (process.env.LINK_REJ_NO_FETCH === "1") {
        throw new LoadStop("base " + base8 + " absent and LINK_REJ_NO_FETCH=1 (no fetch)");
      }
      const fetched = git(["fetch", "--depth=1", "--no-tags", "origin", base]);
      if (gitExit(fetched) !== 0) throw new LoadStop("git fetch " + base8 + " exit " + gitExit(fetched));
      const again = git(["cat-file", "-e", base + "^{commit}"]);
      if (gitExit(again) !== 0) throw new LoadStop("base " + base8 + " absent after fetch");
    }
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "link-rej-base-"));
    fs.mkdirSync(path.join(dir, "lib"), { recursive: true });
    fs.mkdirSync(path.join(dir, "app"), { recursive: true });
    for (const rel of Object.keys(BASE_PINS)) {
      const shownGit = git(["show", base + ":" + rel]);
      if (gitExit(shownGit) !== 0) throw new LoadStop("git show " + base8 + ":" + rel + " exit " + gitExit(shownGit));
      const buf = shownGit.stdout;
      if (!buf || buf.length === 0) throw new LoadStop(rel + " empty at " + base8);
      const got = crypto.createHash("sha256").update(buf).digest("hex");
      const pin = BASE_PINS[rel];
      if (got !== pin) throw new LoadStop(rel + " sha256 " + got.slice(0, 8) + " != pinned " + pin.slice(0, 8));
      fs.writeFileSync(path.join(dir, rel), buf);
    }
    let mod;
    try {
      mod = await import(pathToFileURL(path.join(dir, "lib", "link-health.mjs")).href);
    } catch (e) {
      throw new LoadStop("import lib/link-health.mjs: " + (e && e.name ? e.name : "Error"));
    }
    if (typeof mod.pickLinkHealth !== "function" || typeof mod.normalizeLinkHealth !== "function" ||
      typeof mod.stepLinkHealth !== "function" || typeof mod.buildLinkHealthCard !== "function") {
      throw new LoadStop("base lib is missing pick/normalize/step/build");
    }
    const cardSrc = fs.readFileSync(path.join(dir, "app", "sabretooth-link-health-card.tsx"), "utf8");
    const ran = HEAD_ROWS.filter(([id]) => BASE_FAIL.includes(id) || BASE_PASS.includes(id));
    const failed = [];
    const passed = [];
    for (const [id, fn] of ran) {
      try {
        fn(mod, cardSrc);
        console.log(id + " PASS");
        passed.push(id);
      } catch (e) {
        const why = (e && e.message) || String(e);
        console.log(id + " FAIL " + why);
        failed.push(id);
      }
    }
    const same = failed.join(",") === BASE_FAIL.join(",") && passed.join(",") === BASE_PASS.join(",");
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
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
}

async function test(id, fn) {
  try {
    await fn();
    console.log(id + " PASS");
    return true;
  } catch (e) {
    const why = (e && e.message) || String(e);
    console.log(id + " FAIL " + why);
    return false;
  }
}

if (process.argv.includes("--base")) {
  const code = await runBase();
  process.exit(code);
}

const mod = await import(pathToFileURL(path.join(root, "lib", "link-health.mjs")).href);
const cardSrc = fs.readFileSync(path.join(root, "app", "sabretooth-link-health-card.tsx"), "utf8");
const results = [];
for (const [id, fn] of HEAD_ROWS) results.push(await test(id, async () => fn(mod, cardSrc)));
const passed = results.filter(Boolean).length;
console.log("check-link-rejected: " + passed + "/9 PASS");
process.exit(passed === 9 ? 0 : 1);
