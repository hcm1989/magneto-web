#!/usr/bin/env node
/**
 * CI (v1.138): read-only load-shed dry-run active would-shed set
 * (GET /loadshed/dryrun/active via /api/loadshed-dryrun-active).
 * Rows LSA1-LSA20. --root=<absolute dir> runs LSA1-LSA19 against another tree.
 * --fail-on-main requires --root and runs only LSA1, LSA10, LSA12, LSA14.
 * --only=LSA5 runs one row. --post-build scans .next/ and the built server. --mutants kills M1..M31.
 * Built-ins plus the repo's own typescript/react only. Every server binds 127.0.0.1. Dummy token, never printed.
 * Fixtures are verbatim TestClient bodies of magneto-api c1515b57, pinned by SHA-256.
 */
import { spawn, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootHere = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const DUMMY = "dummy-v1138-not-a-token";
const POST_BUILD = process.argv.includes("--post-build");
const UPSTREAM = "/loadshed/dryrun/active";
const PROXY = "/api/loadshed-dryrun-active";
const FIXTURES_200 = [
  "01_idle_dryrun_boot", "02_mode_off_empty", "03_single_active_raised",
  "04_multiple_active_raised", "05_priority_min_on_skip", "06_restore_cooldown_blocked",
  "07_min_off_blocked", "08_gate_held_frozen_non_mutating",
];
const FIXTURES_401 = ["09_unauthorized_missing_header", "10_unauthorized_invalid_token"];
const FIXTURE_SHA = {
  "01_idle_dryrun_boot": "5ccd8a2523df007118c08f9647c6bdc7b6d4606d9367563d32f62a676112e806",
  "02_mode_off_empty": "8e787658653407102437ec5ec95ef6145ff7c859b8003f8aa8156cc33a778f69",
  "03_single_active_raised": "0fc2fa4e34bf3bf4a6dd9312b825ecce3cfe87de5de77ba879068597519bad8d",
  "04_multiple_active_raised": "72a6ae84e144d8f7db4aa59c37d340bc2ac62775a08384395a9c39714fe9a618",
  "05_priority_min_on_skip": "07d8fe183b4081deeba5ea1c786aa75d40c9ac423d5bb6b5bdd2531f7e3210f5",
  "06_restore_cooldown_blocked": "46a0e3d8d46051015b1d7f49fc8724779f38870168dfcd12ef2e314a92b19d66",
  "07_min_off_blocked": "5cde29d52653d861818df8360bb4e20cae5155e76ef6a737d17330b7fd931bcc",
  "08_gate_held_frozen_non_mutating": "c113579a3e9c98c5ea4744d4f34123a1e6d37ba6d63a78b0c81b9481b3b19bf6",
  "09_unauthorized_missing_header": "a10d58061396f366e40ef4525d28c11882b6fbaea2495b272fe1d47195dd75ef",
  "10_unauthorized_invalid_token": "947442391553f0f9e3112e6cf5ffe068350ca91d21705b4dd9b4c9b2d984061f",
};
const FIXTURE_BYTES = {
  "01_idle_dryrun_boot": 375,
  "02_mode_off_empty": 371,
  "03_single_active_raised": 581,
  "04_multiple_active_raised": 964,
  "05_priority_min_on_skip": 712,
  "06_restore_cooldown_blocked": 782,
  "07_min_off_blocked": 982,
  "08_gate_held_frozen_non_mutating": 785,
  "09_unauthorized_missing_header": 52,
  "10_unauthorized_invalid_token": 26,
};
const SUMMARIES = {
  "01_idle_dryrun_boot": "Load-shed active (dry run) \u00b7 0 active \u00b7 gate boot",
  "02_mode_off_empty": "Load-shed active (dry run) \u00b7 off \u00b7 0 active",
  "03_single_active_raised": "Load-shed active (dry run) \u00b7 1 active \u00b7 next restore k3 \u00b7 blocked: raised, settle",
  "04_multiple_active_raised": "Load-shed active (dry run) \u00b7 3 active \u00b7 next restore k7 \u00b7 blocked: raised",
  "05_priority_min_on_skip": "Load-shed active (dry run) \u00b7 1 active \u00b7 next restore k5 \u00b7 blocked: raised, restore_cooldown \u00b7 1 min-on blocked",
  "06_restore_cooldown_blocked": "Load-shed active (dry run) \u00b7 2 active \u00b7 next restore k5 \u00b7 blocked: restore_cooldown",
  "07_min_off_blocked": "Load-shed active (dry run) \u00b7 3 active \u00b7 next restore k7 \u00b7 blocked: min_off",
  "08_gate_held_frozen_non_mutating": "Load-shed active (dry run) \u00b7 2 active \u00b7 next restore k5 \u00b7 blocked: gate \u00b7 held: mode_manual",
};
const NO_TABLE_SHA = "3a2b24b37b9f974371445bd73fdc74b11401bada1250f84d3a6717a0767ad59c";
const NO_TABLE_SUMMARY = "Load-shed active (dry run) \u00b7 0 active \u00b7 gate no_table \u00b7 held: no_table";
const BASE_ROWS = ["LSA1", "LSA2", "LSA3", "LSA4", "LSA5", "LSA6", "LSA7", "LSA8", "LSA9", "LSA10", "LSA11", "LSA12", "LSA13", "LSA14", "LSA15", "LSA16", "LSA17", "LSA18", "LSA19"];
const FAIL_ON_MAIN_ROWS = ["LSA1", "LSA10", "LSA12", "LSA14"];
const HEAD_ROWS = BASE_ROWS.concat(["LSA20"]);
const RFC1918 = /\b(?:10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[0-1])(?:\.\d{1,3}){2})\b/;
const SHOTS_AGG = "a126fbb03c2681d57372757e9bdc52695e1c7f40087e45925c4832019b87f355";
const NEXT_ENV_SHA = "6363e6e9f553994c4cc027a1c17d2f9ad7816aca947838587b0fae8aaa38cd7e";
const LEGACY = "H" + "ome " + "M" + "ini";
const TOPIC_PREFIX = "q" + "e/";
const RED_AMBER = /#(?:ef4444|f87171|dc2626|b91c1c|f00|f0d78c|f59e0b|fbbf24|d97706|f97316)\b/i;
const DASH = "\u2014";
const SLOT_A_LINES = [
  "      <SentinelLoadshedTableDisclosure />",
  "      {/* v1.138: read-only load-shed DRY-RUN active would-shed disclosure \u2014 own 60 s chain; display only */}",
  "      <SentinelLoadshedActiveDisclosure />",
  "      {/* v1.144: read-only load-shed DRY-RUN trigger progress disclosure \u2014 own 10 s chain; display only */}",
  "      <SentinelLoadshedTriggerDisclosure />",
  '      <div className="mg-grid">',
];
const STRICT_SLOT = /<SentinelLoadshedTableDisclosure \/>\s*\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*<SentinelLoadshedActiveDisclosure \/>\s*\{\/\*(?:(?!\*\/)[\s\S])*?\*\/\}\s*<SentinelLoadshedTriggerDisclosure \/>\s*<div className="mg-grid">/;
const EXT_INPUTS = /<MgGroup label="Sentinel"[^>]*>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)?<SentinelInputsLine \/>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)?(?:<SentinelLoadshedLine \/>\s*)?(?:\{\/\*[\s\S]*?\*\/\}\s*)?(?:<SentinelLoadshedSummaryLine \/>\s*)?(?:\{\/\*[\s\S]*?\*\/\}\s*)?(?:<SentinelLoadshedTableDisclosure \/>\s*)?(?:\{\/\*[\s\S]*?\*\/\}\s*)?(?:<SentinelLoadshedActiveDisclosure \/>\s*)?(?:\{\/\*[\s\S]*?\*\/\}\s*)?(?:<SentinelLoadshedTriggerDisclosure \/>\s*)?(?:\{\/\*[\s\S]*?\*\/\}\s*)?<div className="mg-grid">/;
const EXT_LOADSHED = /<SentinelInputsLine \/>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)?<SentinelLoadshedLine \/>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)?(?:<SentinelLoadshedSummaryLine \/>\s*)?(?:\{\/\*[\s\S]*?\*\/\}\s*)?(?:<SentinelLoadshedTableDisclosure \/>\s*)?(?:\{\/\*[\s\S]*?\*\/\}\s*)?(?:<SentinelLoadshedActiveDisclosure \/>\s*)?(?:\{\/\*[\s\S]*?\*\/\}\s*)?(?:<SentinelLoadshedTriggerDisclosure \/>\s*)?(?:\{\/\*[\s\S]*?\*\/\}\s*)?<div className="mg-grid">/;
const EXT_SUMMARY = /<SentinelLoadshedLine \/>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)?<SentinelLoadshedSummaryLine \/>\s*(?:\{\/\*[\s\S]*?\*\/\}\s*)?(?:<SentinelLoadshedTableDisclosure \/>\s*)?(?:\{\/\*[\s\S]*?\*\/\}\s*)?(?:<SentinelLoadshedActiveDisclosure \/>\s*)?(?:\{\/\*[\s\S]*?\*\/\}\s*)?(?:<SentinelLoadshedTriggerDisclosure \/>\s*)?(?:\{\/\*[\s\S]*?\*\/\}\s*)?<div className="mg-grid">/;

const want = (got, exp, what) => { if (got !== exp) throw new Error(what + ": got " + JSON.stringify(got) + " want " + JSON.stringify(exp)); };
const ok = (c, what) => { if (!c) throw new Error(what); };
function readText(root, rel) {
  const p = path.join(root, rel);
  if (!fs.existsSync(p)) throw new Error(rel + " missing");
  return fs.readFileSync(p, "utf8");
}
const readFixRaw = (root, n) => fs.readFileSync(path.join(root, "scripts/fixtures/loadshed-dryrun-active-bodies/" + n + ".json"));
const readFix = (root, n) => JSON.parse(readFixRaw(root, n).toString("utf8"));
const clone = (v) => JSON.parse(JSON.stringify(v));
const codeOf = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
const sha256File = (root, rel) => crypto.createHash("sha256").update(fs.readFileSync(path.join(root, rel))).digest("hex");
async function loadMod(root) {
  const p = path.join(root, "lib/loadshed-dryrun-active.mjs");
  if (!fs.existsSync(p)) throw new Error("lib/loadshed-dryrun-active.mjs missing");
  return import(pathToFileURL(p).href + "?t=" + crypto.randomBytes(4).toString("hex"));
}
async function loadFake(root) {
  const p = path.join(root, "scripts/fake-magneto-api-v1138.mjs");
  if (!fs.existsSync(p)) throw new Error("scripts/fake-magneto-api-v1138.mjs missing");
  return import(pathToFileURL(p).href + "?t=" + crypto.randomBytes(4).toString("hex"));
}
function rewriteLibs(root, src) {
  return src.replace(/from "@\/lib\/([\w.-]+\.mjs)"/g, (_, f) => "from " + JSON.stringify(pathToFileURL(path.join(root, "lib", f)).href));
}
async function importTranspiled(root, rel, extra) {
  const req = createRequire(path.join(root, "package.json"));
  const ts = req("typescript");
  let src = rewriteLibs(root, readText(root, rel));
  if (typeof extra === "function") src = extra(src);
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX }, fileName: rel }).outputText;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lsa-" + process.pid + "-"));
  fs.symlinkSync(path.join(root, "node_modules"), path.join(dir, "node_modules"));
  const tmp = path.join(dir, path.basename(rel).replace(/\.tsx?$/, ".mjs"));
  fs.writeFileSync(tmp, js);
  try { return { mod: await import(pathToFileURL(tmp).href + "?t=" + crypto.randomBytes(4).toString("hex")), tmp, dir }; }
  catch (e) { fs.rmSync(dir, { recursive: true, force: true }); throw e; }
}
function rmTranspiled(loaded) {
  if (loaded && loaded.dir) fs.rmSync(loaded.dir, { recursive: true, force: true });
}
async function withEnv(port, token, fn) {
  const saved = { b: process.env.MAGNETO_API_BASE_URL, t: process.env.MAGNETO_API_TOKEN };
  process.env.MAGNETO_API_BASE_URL = "http://127.0.0.1:" + port;
  if (token === undefined) delete process.env.MAGNETO_API_TOKEN;
  else process.env.MAGNETO_API_TOKEN = token;
  try { return await fn(); } finally {
    if (saved.b === undefined) delete process.env.MAGNETO_API_BASE_URL; else process.env.MAGNETO_API_BASE_URL = saved.b;
    if (saved.t === undefined) delete process.env.MAGNETO_API_TOKEN; else process.env.MAGNETO_API_TOKEN = saved.t;
  }
}
function shown(m, raw) {
  const n = m.normalizeLoadshedDryrunActive(raw);
  const state = m.stepLoadshedDryrunActive(m.createLoadshedDryrunActiveState(), n.ok ? { ok: true, data: n.data } : { ok: false, kind: "bad_reply", detail: "bad reply from Magneto API" }, 1);
  return { state, view: m.buildLoadshedDryrunActiveView(state), data: n.data, ok: n.ok };
}
function rowValue(view, label) {
  const row = view.rows.find((r) => r.label === label);
  return row ? row.value : undefined;
}
function readyBody(root) {
  const b = clone(readFix(root, "03_single_active_raised"));
  b.restore_blockers = [];
  b.restore_ready = true;
  return b;
}
function configErrBody(root) {
  const b = clone(readFix(root, "01_idle_dryrun_boot"));
  b.config_error = "bad_table";
  return b;
}


const FROZEN = {
  ".env.example": "62f442a62e9213e8b2eedfb6456740d83f418e0e5e55166cf74fc27ca6b26a82",
  ".gitignore": "4bc26af0d0617a6ffad18c0fa9138f0b972208c62ce36d76ef9a4c80cf57544c",
  "app/api/bill-check/route.ts": "d41d166b2d59e986755d15c6ac9ffde179e3e57431949ab576cbc41c3c2de302",
  "app/api/continuity-gaps/route.ts": "219a9bf4cc8d0622814167a78bfe9c7e0dc4c535f905d24e4493acf4965bad31",
  "app/api/continuity/route.ts": "acb2da0b11a46a13dedf10f38127688b308caef7a000a9a6e470182fac8446e7",
  "app/api/daily-cost/route.ts": "2c25cb29687134608a35c7f4c7788ac88343345828ba55a8c6d6fe208c202eb9",
  "app/api/days/route.ts": "eefb1f68179eb9818f790297001d0c2856884253c498a4fb66c770d24262baf3",
  "app/api/dht-continuity/route.ts": "689682a8dd6655f409a6b22656450a64b4d627bf763486e10b51d42fcd4e6ec0",
  "app/api/dht-history/route.ts": "efc648cc2af53f587db138efb24ad0a3c299cc3a7ce13f8bc8e2e02c4cac91c3",
  "app/api/dht-stats/route.ts": "609c8da168b5f58a648efb7694efd5e06bb2bcffeb8d396604e8f49181bbc796",
  "app/api/energy-cost/route.ts": "77b4546fe580356324e1161de49b972bd74f63ec1cece6ce6f0f06a3007da4ba",
  "app/api/energy-daily/route.ts": "13af3bb2e8ef4ec9b8624770075f92999be850b0533b96c1314abc75907e538f",
  "app/api/energy-months/route.ts": "b0717372b05fe069ce8c6a7a651b422db801ba3f5f50cdebcfd829829d65be20",
  "app/api/energy-weeks/route.ts": "3a7215a7d62577b7765fde50e8a88342419d21fa53dbf30540bff6ef29f5bce5",
  "app/api/energy-window/route.ts": "e2f49944363f5c151587525719f9c6439dfbce6b4f904c4b52d051b6f4956017",
  "app/api/hours-cost/route.ts": "91b0dcc7256aac696b0bf05a4aa20e3443d97f3fd4b85e33b8d519ee1b8b5a15",
  "app/api/ingest/route.ts": "da41afd9c758c17f57e41eb93bae38c8c539f3ad28d7f2cafa847b30213e8702",
  "app/api/inputs/route.ts": "3640880f59f741657de87a426fc6d1018644e5721eecf80c9a17bd6746e18242",
  "app/api/leaves-age/route.ts": "cf560d7eda87e64644441b1bb2e7b90c1f83dee2c3294fa309ebdb60ed03c208",
  "app/api/led-mode/route.ts": "524fa19dc336e6f674661ef8662d0e70083c49d1c6c09effd5fdcc88e37f504e",
  "app/api/link-health-transitions/route.ts": "ad3960e6a69ded3cbc8870f09be3c199e10cef6d3ddacde47020bacc25242bbb",
  "app/api/link-health/route.ts": "7bae8de12d43969ec85f7d5b2fee059e36f7f0cf5f1ebde8fee90b460e6b3b16",
  "app/api/loadshed-dryrun-table/route.ts": "d484dbdc0f180798c14335c1966a4eb7cb7fcfcdc3a5fbb479c9c0cc66c3ddda",
  "app/api/loadshed-summary/route.ts": "3b2c9f733b916fb614343ddab4ccb127e4140a385c43693d69bdc89750da5613",
  "app/api/loadshed/route.ts": "67a8d936958c5583b7605c88269513cc3d734d12dfd7a488b248dd352d5a370a",
  "app/api/midnights/route.ts": "a0b7b6cf2a355ac20ed37328a456c62099616da6efb82659fda5a0b9efd18075",
  "app/api/months-cost/route.ts": "52a15d15e5059c253ebb23876f6be52430303ce578e4ce4b24911ea39ca7a084",
  "app/api/mystique-energy-pending/route.ts": "e1ac96539f5c260cc1f3a0e5f328d62e9a776ebf636cf61802b9fe10cb60028f",
  "app/api/near-limit/route.ts": "e96eb151a33631f1b5a4238ebdaed098e94411517c875bb8299e94b7ea4769c1",
  "app/api/offline/route.ts": "9036744114f74ccf5a330b2479ba7ef6f24a4071091ee59de9d7591328b3c2b3",
  "app/api/peak/route.ts": "e311d6f9cf0beb739a60a801dfe9780ed23f3c5b8ab486e572f9c00e5398edd2",
  "app/api/power-stats/route.ts": "79e3c8ee4bd16ebfa8a5e6da5b9588c169ea5e2754e998192c305e15289f98b9",
  "app/api/relays/route.ts": "25b482a8a54c249ee701ecf998bbdf0c412140973e3c8de89e54b11c758eed44",
  "app/api/state-persist/route.ts": "7e305801466f2d1089419f7e1890e85a7741559ffa2786512bcf99cde72c3a7e",
  "app/api/weeks-cost/route.ts": "646f0b000f5fa6cf0a04dee2a6a32b72e4982415730ee0af469072ffa704cf7d",
  "app/api/window-cost/route.ts": "fd4c4724d13f26c423aa9ff96f967f679c59adeeb19ce5bb1305899edc908719",
  "app/auto-refresh.tsx": "d0bd6da98fd68425edea5289218c74a1fcc92878513f3ac442bc769b059f7640",
  "app/bill-check-card.tsx": "81155d8e2d55925a4d6259de2b0b2f244c9e6957031cb156e6d8093b570f30de",
  "app/bus-health-line.tsx": "0bea09cdd96d58ad5711c744bd56b4fe828e6e59d0066760ae302ee85694987f",
  "app/daily-cost-card.tsx": "1573dbd21df1046bf7ee80ed20ec179e5e1b6920061a4e99d49422d1eeb26d84",
  "app/energy-cost-card.tsx": "6e504f174912b2a4019ec8201afdb17c31e1e0a593b8115a570f22171944c8c5",
  "app/energy-daily-card.tsx": "65fef8b54b7a10b870891d336c839a09422015f1bfdccc3d7ce57520bb70c619",
  "app/energy-days-strip.tsx": "711a7c23c3d635f192378858de2cc0935d1b5966bbd1678e8cba562a35f5f291",
  "app/energy-hours-strip.tsx": "85f07a268187ec4f48af399c27f5d2166036eaa3645b8d6240ae154c88f3c236",
  "app/energy-weeks-card.tsx": "3bb21ecd4fc38f3f507f146ba10ea2de038dbaddc94e5a797dff74fb910282b0",
  "app/energy-window-card.tsx": "fcd2f99749c273533e4d8c240f4b899b123f502e92290c7a20dbc141bd6f812d",
  "app/ingest-health-line.tsx": "11c03fbff5ef5e20065fca63f4954abab06c74c07987db95d29e6ddf5f5d8c3e",
  "app/layout.tsx": "26e97eef64f5a84c7a695bcdec195a3d92de2d865abf00251bc76e9908c50905",
  "app/leaves-age-card.tsx": "9c28454c5aeed5909d670acae54ba8a11f2897f2772da2dc63cc47a458ddccc0",
  "app/midnights-card.tsx": "fcc98114525193b2e09ee387314de1593aafe524e84727032ae7e1213327b346",
  "app/months-cost-card.tsx": "45b6d90ae4171695a3807c0841d1f5d26c03aa778a73d9b7caa1bf087ab20e2e",
  "app/mystique-continuity-card.tsx": "3149324a9865c341b55ec4ec8650824d950c7c5a2c8a8826eecbec7c9806d1c1",
  "app/mystique-energy-months-card.tsx": "34d8998f38ae849596d6532486c967dd9a1573e6c992c56e9c5fb87e70b57d3b",
  "app/mystique-energy-pending-disclosure.tsx": "02b47d74d03b21e24e6c615d2187eab27cb51e9623cb83635d33a33f1ab09402",
  "app/mystique-hours-cost-card.tsx": "ad2372186703bb844693cd5befdac084095c2a5b0dd2e52857ac20176834daf1",
  "app/mystique-integrity-card.tsx": "033843419512cacf9cf762542ae59190167b157f96dc704f2ba92eb47ede5cbf",
  "app/mystique-power-continuity-gaps-card.tsx": "3bed6ecbb92f53f1f1ed1f2c32a0ba32e47ac5099e6378e0f40397f3932887f2",
  "app/mystique-power-stats-card.tsx": "6facaff6cf1cd64cd65a9dd6efa66137a62904ed1077d6aea653784bc6f72f58",
  "app/near-limit-card-line.tsx": "3c6558367a147f16d981c96fc9f85b49a7064449a6369c935eca465fe2f87dde",
  "app/offline-banner.tsx": "2b91329843f4c3975845f5d7960bfcc5c04b8de8ffd6a75ad80d4404a1e7dbbe",
  "app/power-peak-line.tsx": "3d6005447f2a34217f6cfc249d70499a898ed94fad1c8c319a69cc7d145ac9f7",
  "app/relay-state-card.tsx": "5f211b58f6e704d3feba982037a832a33759473ff3de183d205adf2ed0f85a8e",
  "app/sabretooth-dht-continuity-card.tsx": "1065ee7ca2a887790ab786c6bbe503f67360b935649219febea8b4fc9d993524",
  "app/sabretooth-dht-history-card.tsx": "27698f8e1ee242bae2e3c18d158f57b29cd9a9c88067f04fbb4da86bf1b45786",
  "app/sabretooth-dht-stats-card.tsx": "5077de0780a437382ac9a3863fdc331f98120eac69d3b9f03a5bd9a47bf3cfeb",
  "app/sabretooth-led-mode-card.tsx": "e23676eca69167e47f65f436f71b24632f1fd2339f167dbbcdd9d1c39e87395b",
  "app/sabretooth-link-health-card.tsx": "f4f7e32eb62354ed62f5bd148d2a393bf860052063dcbddf2ed819ccc1d95e07",
  "app/sabretooth-link-health-transitions-card.tsx": "a0342b68f246232e7efccc5dd51b09e71c9f4aac044ce9fddf31d8671870ebe6",
  "app/sentinel-inputs-line.tsx": "e243cd39895ad65d4583a5c0a87318d01638033023958fabb8d903e9d55d0d10",
  "app/sentinel-loadshed-line.tsx": "2e839c080cbfa7e9560bdd8c553c38b648540f46c6255abc66ecd812a654cf1a",
  "app/sentinel-loadshed-summary-line.tsx": "238613dfec4b91d916b2daf6f6b3af5a4253124686075a466042737ccd001370",
  "app/sentinel-loadshed-table-disclosure.tsx": "7d2de4b2c9146f8550d0b610f73b7d2c399361c1ff42755c505356633a7cece6",
  "app/state-persist-card.tsx": "02159f4ebf5de521b0bbd84e25ca5c6353d334de859b53afa458c38139fc7846",
  "app/strip-nav.tsx": "8a7d6e36ccf9fc345c13049be6eff9bc13c1d528a1268ea37dfad8d87493d477",
  "app/weeks-cost-card.tsx": "11293e25c838528a901c25fe1de36050de8613a5cffa21eb26545ba94cd1b2a1",
  "app/window-cost-card.tsx": "f8f5fd7a6793415b509b2025e2ca63210a405236161057f75cfdbedabb6e20e0",
  "billcard-modules.d.ts": "b0b885d26ad7b681c0f2da2c02f3d1f6dece653194716fab0959e90750959b36",
  "continuity-modules.d.ts": "e9a8f21beef1fe8912fdefdfa0313e9b2930d52d62ab33c2f43f46c46ed4196f",
  "daily-cost-modules.d.ts": "aa75da487d8ac9b99ed73ca9d50f0c896d652e49643bfce628df392f7bbe8e24",
  "dht-continuity-modules.d.ts": "b65cd3f37de605f1334f83fca185759c3e7fe8148cabec0b4fe6bd4a98e936c8",
  "dht-history-modules.d.ts": "d7345538bb9ce8880779ef62041ea9f0b63b44978f3d11c316689d5ce97286e3",
  "docs/v155-prove-steps.md": "7c5612929e6d2131ed05ccc0d68557adb3ab54a8185361fbc0ea144e8706655c",
  "docs/v159-prove-steps.md": "a3f79f6ac5bd28aeb7261dc64df9e05aa29f2ce3e8dd60cd92fcc52cd55b168f",
  "docs/v162-prove-steps.md": "f9f3b295973b3c73971a1cd220bb9446414a6682a85157cfa51c9313bfd6194d",
  "docs/v165-prove-steps.md": "84094db6751dc7307233c408100d344f1b718a2cab8346d3f7428d422b57e8b0",
  "docs/v168-prove-steps.md": "87ab9a53cfcd48263f0eda5bea19d94ff4334b938a58df5496240d6170693f42",
  "docs/v171-prove-steps-addendum-v0.md": "5fbcb2299e468330a2ae51725c6ec5278d96b6864995302d14f2283e814500ea",
  "docs/v171-prove-steps.md": "39eb65515f695ce31b7392fde5444c825eaf1dec8409fd8cc5b783193026d440",
  "docs/v172-prove-steps.md": "d17d41f7c81b1f0bf4b7c28e91783040a3ead1f805c683ae2ec38a9c315c3ce4",
  "docs/v174-prove-steps.md": "a802ab5a91778c0ce6605d93e0c682a93b3cca58331889df7716fadf59ca4a4c",
  "docs/v177-prove-steps.md": "d47495e991783132e516d8474b8bfe51c7dd1c04e414c97b81dee314ba27a74e",
  "docs/v181-prove-steps.md": "ba6198adf65e014964d4840b2be9e185accd7845c44428fd1294c0a176e1f87a",
  "docs/v184-prove-steps.md": "7d13d62d205bf1a442040bab625a072cb74ca21327391c234ef5e5400f408077",
  "energy-cost-modules.d.ts": "079cc3aeaf2b34b6856161afb7600391ad6dbd091aa88db2460257f789a4305b",
  "energy-daily-modules.d.ts": "75fb93363fb4234b5f57b9f2ef794af8515f52705f30935a9ee17167780953fb",
  "energy-months-labels-modules.d.ts": "d9d1ddff375b1f0b6460d2c2826cbd4d556f659aa7441f2fc991e093c1195b61",
  "energy-months-modules.d.ts": "e6a9ce729a94b1da61b3cdb50b059a15a965a351fa6d2768036485470333aeef",
  "energy-weeks-modules.d.ts": "4f54282b9db59d1cfa995f441aca8685bc12ebd05131d9230c7ce960478c0ac2",
  "energy-window-modules.d.ts": "2c43f8db0b864501667e86316a3bf5820487dbad9294bcf712f25961d355da49",
  "eurh-modules.d.ts": "850031ce26c9ca7be47544723032b4f18e48de4ebf5381cd9bb7be1b4a27cd15",
  "hours-cost-modules.d.ts": "54e02c2cb64f2d25f60e44b14f52f7223e7fc27920c78a1cddededbbffe41b52",
  "hours-modules.d.ts": "d613686eb4c14a74323f36e0676ed180c3efb5e4bea6da90af4ba2f0f88a2aa3",
  "led-mode-modules.d.ts": "92ead4dc8eb02bcd9ed0bef87a5466d79679a8534b3aef5786ceaaa2f301ff44",
  "lib/billcard.mjs": "f6c4872a39ec7661bada1384f483dc5bd298d84e6d91e53df573d2522cd9445c",
  "lib/bus.mjs": "8d5faacd7033d2f26bafed100a8dbe749584db58b96c7e3eda85cf020d25d89c",
  "lib/continuity.mjs": "65edc9cea1594674e11f94f286c2fe2d975c50404f24fa627a75facbb0565f76",
  "lib/daily-cost.mjs": "edcd2064dc09642dbb1ef9e45fa71ff81498b4fb1d4235e8c6aa71c1cd1522d7",
  "lib/days.mjs": "4526c760d98e76c76854c7090b2956fdb59e5d37d5f262642821acd8504441fd",
  "lib/dht-continuity.mjs": "35007e1e50554504642b23adb0bc795e93830f063f5d7776314ab1b2abf4d1c0",
  "lib/dht-history.mjs": "ee6c7663d7846f56e742052df0fd34ce71dfc52973ef89cc318d821f0f806c56",
  "lib/dht-stats.mjs": "d3e6b25d5b4169cdef2ba6dc7cc4302b055eab89db2b789647cf593d53f59699",
  "lib/energy-cost.mjs": "4670430ad3cca48da386f37212017a0e2901fd90c384e02d2c548b6ea7ab97f9",
  "lib/energy-daily.mjs": "eff86bfd9f6a6297a47c0428724c481dd923aa3df3bd317e89873f10b99a8645",
  "lib/energy-months-labels.mjs": "9e7a726bd91a6495054806226ff89b7d0b5b22ad3c90cd5e79348938afcb78cd",
  "lib/energy-months.mjs": "04074bd8f239b09197c14a61976c3afc70b6078eeaf1e02dd3bc9202921db019",
  "lib/energy-snapshot.mjs": "e288260643b9a29fabdd7ed2d7cefabd02f1eb35274b2048b2332d016dc58cbd",
  "lib/energy-weeks.mjs": "6642875d01375c86c8133c18771c1e64e06d8a9a05434b1c119943deb997c7f7",
  "lib/energy-window.mjs": "61f2945a313c9b4284fd4b2ca4de3bad5eec24cefc37e7bbb5693750e32955d5",
  "lib/errtext.mjs": "008ee4932ae1a2b6f883db6bf87a2d2a096e4f6a3466a7bd2b7a10bc636d2fc0",
  "lib/eurh.mjs": "ae1651f7fb0f9fcab9e3db7d9c26cd0189885b10fe9479289cef8d674e9c269b",
  "lib/hours-cost.mjs": "d7e449b73f5959ce2f396338d9227202be3819eb451f0228bc7310aedcde0010",
  "lib/hours.mjs": "bed2fc90624dbbea00a72b2a005426fe31ca79fec9c5d46eba59e766c8d071ed",
  "lib/ingest-reason.mjs": "84531282159b9b97be22b59ac6c746ec03aaa94e998dc81ebfeb35462ea2a1de",
  "lib/ingest.mjs": "a0224163582e793f93313644144145c17c7f32b57f5117459e886e01f2d7b393",
  "lib/inputs.mjs": "2a25403e716d2fb4e48c9694a10b3caa8be46d8424a0b36ef2d61c828d2be54b",
  "lib/integrity-card.d.ts": "9f6bcbb5552f58daf305706b1a4dcad77b32a6d7d7994cb830acbe64cd52feb4",
  "lib/integrity-card.mjs": "2a1b00468c5ea3b238a62934ab101da22841bacca3e3c9e9105edc5b00768bde",
  "lib/leaves-age.mjs": "8268b5f81e6e52437bd6a387e8b74f2695a117771842bac28d8fe8fee3f07e61",
  "lib/led-mode.mjs": "6bd73cb29da2159ca4eada9fa903d275237e67892b49e59669b35b07e0387651",
  "lib/link-health-transitions.mjs": "57107a23ad135b388cc3094effa1b0eaf12c63044425c4f3efe4ee71b81637d5",
  "lib/link-health.mjs": "a6ec72fa4ccc39b300bfdceea7ec8d2ba356962f4265ae4b633051237bb25f98",
  "lib/loadshed-dryrun-table.mjs": "9e2f2c4f4a95c40dc2d0ee9ea8c1005db9377eec8c87bad358aff003f3892b70",
  "lib/loadshed-summary.mjs": "22e8253ca05a02dffa0f6879d64e8d9817026d91950fd09d34737a354e52d1f7",
  "lib/loadshed.mjs": "2770eea1c7968483327d87513110ae7c647e486e7165e811d25d976418d50efd",
  "lib/midnights.mjs": "dfc705d9ff3993cc664b0eaee7fa58ff96171dbff757ea72bc6eb016b9216c5e",
  "lib/months-cost.mjs": "057a5bb8fd31c7cdd74b639d4644d1d2e94bba7d44f5354684b021bc2e5b994b",
  "lib/mystique-energy-pending.mjs": "2b14b98be43b019f2b1d10a8bcca197ef0cf467e67a0a63344bfb8a4f6ab8f26",
  "lib/mystique-snapshot.mjs": "35d5b1c7d21fc1273d834ca2af4ccee2c781b1ce3c494997750473d3ec73fa51",
  "lib/near-bus.mjs": "70b54c4e7f686eac8b9c4049907afc4d0ba25b215dfc24f65985a89a29771d7f",
  "lib/nearlimit.mjs": "30f257ca8c7fff7580ac09ce98521c4ef83d2053719cc37cf2e2d8037ac19dca",
  "lib/offline.mjs": "4d57a9f5ddb4e042dcd42bfb19bcdcc8758e6b895a06f70a38feb871dba06df4",
  "lib/peak.mjs": "8dcea085c282d8851624c89db22a6c65bd9dbaa1d528bfbaf95cc824f4a8ccd9",
  "lib/power-continuity-gaps.mjs": "8e5304f0c2e3ca72260a7df13cff5dcdeab93a55da1a3e035522849811db810e",
  "lib/power-stats.mjs": "9a25f03d0e86939e9e5c7815c17933dc0e6269574f78cc7b9da67e1a179471ef",
  "lib/relays.mjs": "aafe95ae9145fcbc678e527f1bef816dae16e798c92c85f58a26d6bb00168479",
  "lib/snapshot.mjs": "d128904854840e8006bfb423b904546b6b34476eec5c8317061d56c05410914a",
  "lib/state-persist.mjs": "d0a138e38a5c95edc3224348364bb08ba9cc61e86e768492bd46a158a6bbf3bc",
  "lib/waiting.mjs": "44bcc3405b1dfca0745ba1f87819376293ad9504573a3d07667b4356a2069523",
  "lib/weeks-cost.mjs": "c65d91eebc6b60f1bcbdfec1b6ab40c63931ad576abb47347f0e444a1adc2f59",
  "lib/window-cost.mjs": "e51b6ce85ae1d70f61998e4d601c9d889e9131bc631dc242f56a84b7a9179f01",
  "link-health-transitions-modules.d.ts": "837a278508ab80f014a9ec01c5edf5f3402bbd8cd05e440ede4c271fcbb2655e",
  "loadshed-dryrun-table-modules.d.ts": "4c061ca5c319a4d89a1637fadcf2fa6af976ff38c4c1c7a397dc22a621904ab3",
  "midnights-modules.d.ts": "e6f0b4a5a3b9b5c6f28ee88c254bb132956cb19e749e835347870041e6399c98",
  "months-cost-modules.d.ts": "8ccdc150b4ce8443e658c4b291188cf3571c142b13b9535fa58669c65a66c53a",
  "mystique-energy-pending-modules.d.ts": "63907b1ad4de7afcc425829a3225a0520d0236936ed75074be0249e8694a0a71",
  "mystique-modules.d.ts": "76b16e664b6122112608919f743bb8a19bd6a614bbaceee84d2bc9ae26528be5",
  "next-env.d.ts": "6363e6e9f553994c4cc027a1c17d2f9ad7816aca947838587b0fae8aaa38cd7e",
  "next.config.ts": "2fb07abe0dc8a7b3cf9562686edefa14531fb6b1ae8ce5caeebb466361ad55ca",
  "offline-modules.d.ts": "bca4ea5f525b5ea860bf9482c471c9e12d4885e443599b0722580918f99e9e36",
  "power-continuity-gaps-modules.d.ts": "12f53bf7fdf1911beb0448fbc778764434f056c7ee34ba5af18d9d5f06023660",
  "power-stats-modules.d.ts": "3030da23332558be3c7c7e9bf2a09244280bb1b827e207e18dcf21f935321f60",
  "scripts/check-continuity-sessions.mjs": "30e66381e85652fc0fa74f2e4c287e7f3558efcaaf56cf90bfed2484498f0246",
  "scripts/check-eurh.mjs": "20b7a70ef576acf5efb37d86c7057cfb1ea7512d373f6ea1e21facf5eed61445",
  "scripts/check-friendly-errors.mjs": "7a1fd5f467030b47650ac1f1aa700adbdc8e8b83ebafa60b330d65a15ccfbc7d",
  "scripts/check-no-raw-html.mjs": "1a4bb061e296b8c10ac50b3a9ede0687746cb10ca7f084b7d2baf9a7b4ab4e69",
  "scripts/check-relays-golden.mjs": "ef4f23714cd5334a3184b2905aa442c247bfdb2b87739cfde8d85bc158700db2",
  "scripts/check-state-persist.mjs": "cd9caa107b32e45ad49b6218fa47ff6cd7098f516df683a52df7da290187b079",
  "scripts/check-title-version.mjs": "beed8485df39df3ef236ea7137fdf5034c184fa6414a0186feb8fdfab736116b",
  "scripts/continuity-render-check.mjs": "82bae3f41fb1dd9b9438f8b442a701459cf7cf3c7ba64f6cf4eba147d1423e4a",
  "scripts/continuity-ts-hook.mjs": "0ee87aad071b6059273a9bae39d6e974e73acfaff6bbb2d5476122aa3d39c55f",
  "scripts/fake-magneto-api-v1102.mjs": "8415aa09e5889fb00022e07edc8235568abcf82acde4d33cbf58f8895a4ffa9e",
  "scripts/fake-magneto-api-v1105.mjs": "aad9901db4dea6fc232d73b6d5645f2fc4d727e32361223dc0eeb9769fdf5a31",
  "scripts/fake-magneto-api-v1108.mjs": "7aae9a723f975aebee36ec51a38ee7a938e97f53f79677758a58bb3b654011c3",
  "scripts/fake-magneto-api-v1111.mjs": "43c96b660fdfe7b37e69a3ae402d16057fd1e1bef7b92bbb3f36cf9057eb664b",
  "scripts/fake-magneto-api-v1117.mjs": "5923a5782cd08a29acae58222f434b80f6fb0604d7c054d83acb371c8ccdaa12",
  "scripts/fake-magneto-api-v1120.mjs": "81df82b12c7e0b08936d6478fdff4f6528da5ad53edb4326dbaa4c61413d1574",
  "scripts/fake-magneto-api-v1123.mjs": "60c82ec3567939664966e4aafe082205d510e42843c3b3a874212c0a74bc2b31",
  "scripts/fake-magneto-api-v1126.mjs": "6b4a70a69cfb74d21da33397acbcf914bf73e043c62e29e9ea6948455d5dfa2f",
  "scripts/fake-magneto-api-v1129.mjs": "ac1d8be514c7260306695b199fec90ba1076c1cb90734608406ecd2662b9ca64",
  "scripts/fake-magneto-api-v1132.mjs": "edced80453dedec441a8024e720922679c311e42dc482901844d3ace899dd40c",
  "scripts/fake-magneto-api-v1135.mjs": "493938acd4a90d9eb6b18af03ecc479727f512970a95a136465b1c494a8801d0",
  "scripts/fake-magneto-api-v151.mjs": "b60a7563499145bf9bac4ab67c92fee3ce2ca1e5f4e9a06953fe790aec28b141",
  "scripts/fake-magneto-api-v154.mjs": "9100a629e2ee9f0f13b74475f7ba9cb1461481aaabd80a36617db4c97c44a2b2",
  "scripts/fake-magneto-api-v155.mjs": "cd022493881b1fd28735fdefb30cc04775231e505f61bc99030fa82195024bb2",
  "scripts/fake-magneto-api-v159.mjs": "5a698310ea06d9dbf3e392150e620c4801ef19bea82820de2451439714d45595",
  "scripts/fake-magneto-api-v162.mjs": "f5790b876c23aacc0db17a8ad138031187cb4a4f741ff7536b9a170373961bf4",
  "scripts/fake-magneto-api-v165.mjs": "ae7cdc54ad37ad710dc5a6d4c8488615a5d93130652fae2277824879de0e1bff",
  "scripts/fake-magneto-api-v168.mjs": "cb03349250db5350c6765f905ae67ae67a991fec5b63707cb547a6aff93b1ccb",
  "scripts/fake-magneto-api-v171.mjs": "73686f1f81ecc683ff31cdeb75d4938ba6dd06f5bde4d8841d6f78ee2faaca9a",
  "scripts/fake-magneto-api-v172.mjs": "5d518e4b3bacebb9afe850b6b4de3fd0e8e4091205807c41a918d4d19b486ff9",
  "scripts/fake-magneto-api-v174.mjs": "d3eaac4dc1f03d910490282bdbd49373e7b0c5e635dec90ee7945c48da5e1510",
  "scripts/fake-magneto-api-v177.mjs": "b08611a09444397708e224caa7ea01e1abd198c62f8ca9d436cc8e9a7ead9742",
  "scripts/fake-magneto-api-v181.mjs": "9560ca8c16fedb17a581cad1aa0a5fc3af584296e0203bc96d6e1bcd29e7db7e",
  "scripts/fake-magneto-api-v184.mjs": "b5a2ed999a4e2d890e5c1630c9e9db6d3e0940a186e54e5b01d744982cbffc0b",
  "scripts/fake-magneto-api-v187.mjs": "d89ea0cabe42022d020721715caa81d7ac04e1977ec112cc24c0c62432895044",
  "scripts/fake-magneto-api-v190.mjs": "ecc9ddea6e559120ba262fc2909b32d59f41f6291526e6f987830a4cf4b816c1",
  "scripts/fake-magneto-api-v196.mjs": "030bf5c287c23b30fff9ce18ad344f7a9c058db2ed0d4f7f7410ffbde14ad94d",
  "scripts/fake-magneto-api-v199.mjs": "a11ab4e93c27d2eecc6b4ae646e7e0b3b3090db2d393660d893ee6ea69fa2e08",
  "scripts/fixtures/bar-sr-golden.json": "732dd31bb137edd20fb733c289e4eb2f29c97301811211ef7cdc0bef24f8b275",
  "scripts/fixtures/bill-check-bodies/empty.json": "97d6f27f0ad126f2ba9df29bd60045efcf7d31c8577e9c4b6ed28f1d88fa792a",
  "scripts/fixtures/bill-check-bodies/many.json": "3b55ebf915b8f5e6c4e972998ff31c86fa68e62bd7f9a3c0dcaa21545850cdb9",
  "scripts/fixtures/bill-check-bodies/rows.json": "3e5106761ee558f9810290dda082ca3f2a171a1b6a746b57f8edebb552b2a2ad",
  "scripts/fixtures/bill-check-bodies/rows3.json": "923e6ae74b36c8e86fb28bd43e84b7741680249cc849eec541a10e97b710c1e9",
  "scripts/fixtures/bill-check-bodies/rows4.json": "97a1a5b8a39cc4661d9a0b8116622ff1f610d5a4d733ba69b34106a8b96324cb",
  "scripts/fixtures/continuity-bodies/ok.json": "d824d38c4ad6720a9a18502d4f03d6e0f7424e553bab667d1e9cedfdc47a3ca7",
  "scripts/fixtures/continuity-bodies/schema2.json": "2aec04960eae256890eab7304ba6c491588faa30962010260368a48190d2c792",
  "scripts/fixtures/continuity-bodies/stale_tail.json": "261db1f7bbfa15bc66214fb2c529ae16a9d992d181ed24dc85c8fae1902f09d0",
  "scripts/fixtures/continuity-bodies/truncated.json": "524c5271100d0e90f0f3fafea06ed526974d8986f5a701f1464146e6ce388625",
  "scripts/fixtures/continuity-sessions-bodies/missing.json": "b8cb9cf4a49769166161223a1fd7b83c4cb9831912ab631f3b7a3cec1feb46de",
  "scripts/fixtures/continuity-sessions-bodies/nullmix.json": "a64167cacc1c898dff3eafc85a82b632fb1dfc7230c387098d80d94dc7b4165d",
  "scripts/fixtures/continuity-sessions-bodies/ok.json": "d28f2a92dbd8be9e47a3540f629fcd9c70520a54166e901e5c2a5ce50dab60a6",
  "scripts/fixtures/continuity-sessions-bodies/one.json": "23c601961d1d994429f95b964808336e1cd8b3f79ec056084250a68f703d7289",
  "scripts/fixtures/continuity-sessions-bodies/order.json": "f3d4aca0473e42ff798ffdbf6a4afcfc20ecab8f4382c5325730f941ea1f2a87",
  "scripts/fixtures/continuity-sessions-bodies/stale.json": "0a7e56fe1a2a7d01f16164e28b27375637a3f8d4392995cfdf1792ee1cce577b",
  "scripts/fixtures/continuity-sessions-bodies/zero.json": "9695f2e371d631d3e70c59bbbb13c11cbea7447876b583d20c0ee23b80b367e8",
  "scripts/fixtures/daily-cost-bodies/PROVENANCE.tsv": "3ecec0fb0baa5b6ab42e84db02e753f5cf68659907593ac944737715a71919f1",
  "scripts/fixtures/daily-cost-bodies/days-1-today-pending.json": "c2d4e9d812878e0699323b13b10b8c76bbc1abf932e702ed1f6896dc7f762106",
  "scripts/fixtures/daily-cost-bodies/dst-fall-25h.json": "3d3260b8258aa8f2cea9cf4388775c61d16e3fc62ab0b5e24c0512216b42b449",
  "scripts/fixtures/daily-cost-bodies/dst-spring-23h.json": "446467468adc88c6ceed531e4113dcb8cef696a2211d2608a71822e409a23c1b",
  "scripts/fixtures/daily-cost-bodies/ok-31d.json": "b36c6849eca1fecb9c7da60fde80f13f46ecb0f2e101791f8183bf57c70842e3",
  "scripts/fixtures/daily-cost-bodies/ok-7d.json": "b5ea86f851e96612060a83f5f79de84ecb0778ab92e4a5f04df4b261032490a4",
  "scripts/fixtures/daily-cost-bodies/partial-late.json": "91253ad09e27df816ac558239e23fbef67461618ae1a6506e64d1e8217826d1b",
  "scripts/fixtures/daily-cost-bodies/unknown-decreased.json": "5a0c0ea38e0a1596fd8bd22e0029595bbbe7c724544d185dd5d3230ff99151fc",
  "scripts/fixtures/daily-cost-bodies/unknown-missing.json": "78cc23524dcce0f435d4818935ddecf9be01119d61cd3669efdaa07ca2b3e8d4",
  "scripts/fixtures/daily-cost-bodies/young-399d.json": "f47f10d207650208b962b3658e409096de4eed0367dce4341bff1c4ba22b5210",
  "scripts/fixtures/daily-cost-bodies/zero-kwh.json": "f28d3701a66e2e4efc3dd4d4c8fbfed10d0130166f3698c10111b50b121dce4e",
  "scripts/fixtures/dht-continuity-bodies/PROVENANCE.tsv": "388f5412ba0dc7bc161ff26989646bf48428d4e274d33d3eadee446b0b8e091e",
  "scripts/fixtures/dht-continuity-bodies/broker_down_tail_api_gap.json": "27776a3ffa7e4cd5eb4069eaa889f66f6ed5868147072b906a6038a0a0c14589",
  "scripts/fixtures/dht-continuity-bodies/cold_start_503.json": "365092a02590c3260e750df78cb737fae9fc9ab71f67c0cbec3feff4b25c7ad7",
  "scripts/fixtures/dht-continuity-bodies/continuous_no_gaps.json": "853c16c7d0a6b21bbe4e1cc30c17fc8c3d69fc9120a21ba37c537e5c2421b875",
  "scripts/fixtures/dht-continuity-bodies/field_divergence_humidity_gap.json": "8bdeed53f57e50fd4d44721e54eb902661df2ba6c26c42a16ece0f33b89de3de",
  "scripts/fixtures/dht-continuity-bodies/limit_truncated.json": "57f821cb590bbee9cf1b8db7eb53dcb7be3d7da6d27f638a588fee12fb8e8599",
  "scripts/fixtures/dht-continuity-bodies/mixed_kinds_newest_first.json": "cd3dc84ba1ea394943eab80fd97a4e7f9a2351f8f1bca5db62c80fc4e2a5ee74",
  "scripts/fixtures/dht-continuity-bodies/silent_tail_sensor_gap.json": "b3db8b11dce250f56c96504d74bf078b66686b2df688e75b2257991b54b525d7",
  "scripts/fixtures/dht-continuity-bodies/unauthenticated_401.json": "a10d58061396f366e40ef4525d28c11882b6fbaea2495b272fe1d47195dd75ef",
  "scripts/fixtures/dht-continuity-bodies/window_without_samples_200.json": "e36b77f76e8b5811473d08b52c59ae1fadfb184c7a36f0c19fc81159c8783ca9",
  "scripts/fixtures/dht-history-bodies/PROVENANCE.tsv": "78ca1c1fb20d0b521b4168d536483fd3050a6b8f083c01a572f36c0e4c7c3ad9",
  "scripts/fixtures/dht-history-bodies/building.json": "efbee0597f84c945896e52cc7b198bbab65478ac3e8c9905d32ef669415459b0",
  "scripts/fixtures/dht-history-bodies/dst-spring.json": "c89d2d0b1c60cae1fe3389bb241d5d95c7277470acd89b037dfb9c6d1b2e1680",
  "scripts/fixtures/dht-history-bodies/empty-ring-503.json": "3f94276ce70bd9d8b88f0c4baa101fd3548387a336a9e31bb2b328e8a47858f8",
  "scripts/fixtures/dht-history-bodies/expired-ring-503.json": "3f94276ce70bd9d8b88f0c4baa101fd3548387a336a9e31bb2b328e8a47858f8",
  "scripts/fixtures/dht-history-bodies/future-only-503.json": "3f94276ce70bd9d8b88f0c4baa101fd3548387a336a9e31bb2b328e8a47858f8",
  "scripts/fixtures/dht-history-bodies/link-down.json": "a3978f90314f4931c104b21533eefa9b0be685de57dd495c956d417b7f165997",
  "scripts/fixtures/dht-history-bodies/narrow-60s-empty-200.json": "f0a620dbbdcce467833bb40b5e12e16d1570ddb94bd681d93c4cd83f141dd4aa",
  "scripts/fixtures/dht-history-bodies/no-humidity.json": "e25996245f6aaf79a334f41f9d1fb4377cfa0d6a98ed3ae76941be636238eada",
  "scripts/fixtures/dht-history-bodies/ok-15m.json": "8d2395d20e05bf5a5955d0816836e656cae9510fe2b06edbfea277038d43e953",
  "scripts/fixtures/dht-history-bodies/ok-1h.json": "dbe998292ccb770439e1ca1e44dc8893dc8451841ae14c0cb07d8412e7a9ee25",
  "scripts/fixtures/dht-history-bodies/ok-24h.json": "66ed5a0a02a716dd188b973ba6a398c84c34f92ed04542b9572d276a6c8d61ad",
  "scripts/fixtures/dht-history-bodies/ok-6h.json": "06135db38265cdcfb3d0e040e4f9921f91a53eb0298f05b6709ea556b4334629",
  "scripts/fixtures/dht-history-bodies/single-sample.json": "98bbc675f8e8a67719c5921ad08024f03e2647eaf2280c9032f48c2f9487eb92",
  "scripts/fixtures/dht-history-bodies/truncated.json": "9f376233d8d6549b98d40f662a9ea6036d72c9f04133626161f85455b032f313",
  "scripts/fixtures/dht-history-bodies/wall-step-back.json": "9d0f3c01e4def044001b52375279e2766ad5a5eb2fb1dd291ba5f635fc43c565",
  "scripts/fixtures/dht-stats-bodies/age-30.json": "968e3dc6922242c7685bb71d372aede7490e04750a0d3bafaec7679299bee3a7",
  "scripts/fixtures/dht-stats-bodies/age-31.json": "260db0cf1471cb630ecb5c44969391ebba17ef4ed73709b166d4f71a45ae0d14",
  "scripts/fixtures/dht-stats-bodies/building.json": "92974bc0fbfa0ae14c787a16673379a59a854a72dbe51f1c9f4ec89857e94cfa",
  "scripts/fixtures/dht-stats-bodies/cold.json": "08e872ce0637ceea2b54b45a211a7086b91c4b713719ee57fba4ab574f0bad21",
  "scripts/fixtures/dht-stats-bodies/complete.json": "4054d82b9f2206deb29268b3f01a133842cfe39cbbd21a669416e15b46893c96",
  "scripts/fixtures/dht-stats-bodies/empty-1h.json": "e8bed1356d8c22ddb7c017335baa287c6f3dba542b0ef45f0f3fac79f84b8986",
  "scripts/fixtures/dht-stats-bodies/hot.json": "f5af9488cd3f2f164501c30358704879b6d33573651307d8721bd10bba740203",
  "scripts/fixtures/dht-stats-bodies/linkdown.json": "50a39332f3d836376b1c9eac02a3cf8d51a555349634424ecb2c23810cc77ab7",
  "scripts/fixtures/dht-stats-bodies/no-humidity.json": "4013bff765b54e89796435fd39e6494b75795d3b7279186068d4852206b4e365",
  "scripts/fixtures/dht-stats-bodies/old.json": "93f5fc557a9676053c340b7cd6c5f0d93ed12531f5ad239e4b88a25316988032",
  "scripts/fixtures/dht-stats-bodies/truncated.json": "cfe73f312ba5d1a5445edcab40c031ed7c83212e86b0256ecdad2ecf83f08cc6",
  "scripts/fixtures/dst-frames.json": "d11d9366da154682816f147a1963de3ebd54db320ec2125c9984aaa34c260dbb",
  "scripts/fixtures/energy-cost-bodies/happy-31.json": "58526cf93f90a0e80e62dd35de0fb41ca2433ce52b2f823b7fc9b12204eadf6e",
  "scripts/fixtures/energy-cost-bodies/happy-7.json": "8e7f9310c284a665f571e843e4a2c079f8445f8dd768de3ff3a00da102da0f59",
  "scripts/fixtures/energy-cost-bodies/missing.json": "cc4a734d549b65ddf07c20396a627329eb440fe07bb4e69ef61c337dfeead08a",
  "scripts/fixtures/energy-cost-bodies/mixed.json": "5addcb9604479f6125781c91aa992a0f11414185fb2d6685c7bdfb533bed844f",
  "scripts/fixtures/energy-cost-bodies/partial.json": "4d6cda9bcb12fea4b278230c4e69b194cf5f389991e848faa53a86febac47859",
  "scripts/fixtures/energy-daily-bodies/PROVENANCE.tsv": "fff0c1ee77181c543f98d33a8739687d43cbb739dbd53d393ead7cfe7f882ee0",
  "scripts/fixtures/energy-daily-bodies/days-1-today-pending.json": "6363fd923ec06c4aedaf589faeca490c5e6d0a1855296066e344c8764c6d0c1a",
  "scripts/fixtures/energy-daily-bodies/dst-fall-25h.json": "def887120caa1b99c09c5f7ebf3cbda590a3861bfe1ef2a6ef6ba195d3d9a90f",
  "scripts/fixtures/energy-daily-bodies/dst-spring-23h.json": "ae252a6ddce1f38fd3bca691eb9b61ff74307eb11fe651c0fd5aa7959808aa48",
  "scripts/fixtures/energy-daily-bodies/ok-31d.json": "efa323ee2821c278fe69060f63ab433ab2c6167abd1c1012940f6981e6e4d1b3",
  "scripts/fixtures/energy-daily-bodies/ok-7d.json": "c7bfd4be9eda2f84edb48ed1692b44911b94ce79734c71ddc9a9b6ae0dbdc218",
  "scripts/fixtures/energy-daily-bodies/partial-late.json": "641c66eadfd023e73fc621c3cd68d8357aa028ca1e49a53e4bda7c1fdd5e6632",
  "scripts/fixtures/energy-daily-bodies/unknown-decreased.json": "f5bd87139bfe9689106f290c1c767f3ef6999f9f42ac20e40e03d8d66a56ce90",
  "scripts/fixtures/energy-daily-bodies/unknown-missing.json": "36a79703685c5303fb73cddc7ea06e5623050e99411058ffdd63ddce21c08841",
  "scripts/fixtures/energy-daily-bodies/young-399d.json": "ec41ecd339294be09e7dd00bf54630d29cdd6d7c2de14916aaa5d5395d9a6ced",
  "scripts/fixtures/energy-daily-bodies/zero-kwh.json": "b2099c7ff1574985365cd52da1f6d0355636c1bd316932062d4add23cebcb277",
  "scripts/fixtures/energy-months-bodies/PROVENANCE.tsv": "97aa6f481f6bfe8d6e287049c3b75133aaa29e00ffdb0305f2c655bdaeaa892c",
  "scripts/fixtures/energy-months-bodies/cur-missing.json": "2969ba0751d14186868da284e7f4cd9c2df74b9d91ca9039d2ac79661d19d244",
  "scripts/fixtures/energy-months-bodies/decreased.json": "ec8ae68822f76d2753a7850485c4ef4789d1a1fd50438f684334df663e8004dc",
  "scripts/fixtures/energy-months-bodies/dst.json": "14c1afb53fd49805a56fe311790c6efc6529b7d2f5c5e6a8b64fd6bc07e5cdda",
  "scripts/fixtures/energy-months-bodies/first-after-snap.json": "75d58e47c1eac921dca475ade49d006054a927f97a41cba730a969705bb57627",
  "scripts/fixtures/energy-months-bodies/len13.json": "17f7346ec2e9a66d910f8edb6b73f3e48dca6eede44e03ae4fc5eda4324aff9e",
  "scripts/fixtures/energy-months-bodies/missing.json": "96185a11ffb1a9cf6e5c0a336b3956f1e54793cc8ca6218aef91daa9c2811027",
  "scripts/fixtures/energy-months-bodies/ok.json": "14c1afb53fd49805a56fe311790c6efc6529b7d2f5c5e6a8b64fd6bc07e5cdda",
  "scripts/fixtures/energy-months-bodies/partial.json": "306435aebfbaf1a3ffa81b134fd5f381a35efb27ef88e3525d11883af0b5c78e",
  "scripts/fixtures/energy-months-bodies/pending.json": "df8db1651863b47e4382e3314616ea5c7813ff86210e5df2a43a129de5a5159d",
  "scripts/fixtures/energy-months-bodies/today-missing.json": "5b1a388a7103d247d8992b56f3975873e12386016c8e508578d418d6913c5b57",
  "scripts/fixtures/energy-months-bodies/whole-kwh.json": "83ba9999769fbd1c067c1bd0e40fe4e53cd826697abf49a43611fbe7592fd9ab",
  "scripts/fixtures/energy-months-bodies/young.json": "1deefb33db1b6b8ca6f12ebd7ae4bbdb1fb1094df42f155a15564771490861c5",
  "scripts/fixtures/energy-singles.json": "d282d35059d95e6d84f82c349e682d1e9f529d0af1cadf8d23ae60d77973851a",
  "scripts/fixtures/energy-weeks-bodies/PROVENANCE.tsv": "1c876b7e87065751d0effa4e39e7763c802ae8fcef31c65a0f1f2cbc43c01348",
  "scripts/fixtures/energy-weeks-bodies/decreased.json": "399f0cc07dbc8ed8afb4f5e8d9362bdb26564f6cae3d2a039325a98d3b0b1d83",
  "scripts/fixtures/energy-weeks-bodies/dst-mar.json": "687f4b0a71af7b2320325253e37ed75fc8e44b3574cd658d33a87fab4dd85d78",
  "scripts/fixtures/energy-weeks-bodies/dst-oct.json": "375e569f8b004b614282f2bce262952115e59e3c68f2d7397daa5314786b5c8f",
  "scripts/fixtures/energy-weeks-bodies/full-57.json": "e710cc7fe3746bf7ec2bb765ec57bf7770cad0a555938b77fd1da2886dbee725",
  "scripts/fixtures/energy-weeks-bodies/http-statuses.json": "d1627de7b46a248c69863282692dc6a37f2ed8ac28d70e3e155cf97c5abddc23",
  "scripts/fixtures/energy-weeks-bodies/ok-13.json": "c93f286f9c217f16f3b169ccfec6e089f016d2dd8ead51bdc6327c76fac528f8",
  "scripts/fixtures/energy-weeks-bodies/ok-8.json": "b4f03e307c8345f5bad91030af74c5d2a8d1757ee6cb52670f246f00dccaef0c",
  "scripts/fixtures/energy-weeks-bodies/partial-late-monday.json": "867fb16fafac343aff7a16619c4b49e968e13502968b8d1184057bffa9b8a306",
  "scripts/fixtures/energy-weeks-bodies/pending-monday.json": "ba82ee320cd4277c4fa10b3e2bd07a76cab72b8ff3e42838bfeee6130d4851f3",
  "scripts/fixtures/energy-weeks-bodies/stale.json": "e99c1023b12ad12d7ce3ba3ffadd0602135af51e5b4881d30d59a11e41f5afe2",
  "scripts/fixtures/energy-weeks-bodies/vacuous-all-unknown.json": "469a3f9579d89f6b484717b0d86b2db1b7f5b6a3eed2e058aa0eb8b59407236c",
  "scripts/fixtures/energy-weeks-bodies/w53-year-edge.json": "d2a6ac3de979d1c038faf7c015372305a54f1271ae79e61aaa6a6ff8f436bda4",
  "scripts/fixtures/energy-weeks-bodies/weeks-1.json": "9203fe58999cbc4a6c724c0109644e42370f31c1396d271539b77c73481b2bf6",
  "scripts/fixtures/energy-weeks-bodies/young-26.json": "1b836477c45f301c1562ed4c45095fc37db3fe1146c7d9cf360093ea6e3d7109",
  "scripts/fixtures/energy-weeks-bodies/young-57-first-1006.json": "eb0b5fced5f01db659d8b869ca3f4d518baead845a5f48ae1e0a81db103ec5b8",
  "scripts/fixtures/energy-weeks-bodies/young-57-first-1012.json": "0d1148588d809d8316c57cef77871e095ddf1944dd9fc63ee4fef911e4dcd6b6",
  "scripts/fixtures/energy-weeks-bodies/zero-kwh.json": "102155bf438754a710a355204e107570a27e37a124e80e5cc955a8d0c7ff6992",
  "scripts/fixtures/energy-window-bodies/PROVENANCE.tsv": "7b1730b14a63e05357e74f57a81df6fa36f04cb14012a55ff87807630777dfa9",
  "scripts/fixtures/energy-window-bodies/ok-last-month.json": "45609f161d3f49376e16c89bf250f1508a2b2a5ae2508d403d9d536adcc65d26",
  "scripts/fixtures/energy-window-bodies/ok-tenths.json": "8a2f9d4373e8ea7e674fc29853a93fc203c51f5845ca11bf4b44de88847d65ae",
  "scripts/fixtures/energy-window-bodies/ok-zero.json": "b7489a2c2f349f67a8e7edd35e4c4dacb8de33b528fe61f8dc5b9ac2c963412e",
  "scripts/fixtures/energy-window-bodies/parse-window-matrix.json": "70521d76486472bd89d854294401c6f81349edf8ee35b552e760d1dd9f9ee9e7",
  "scripts/fixtures/energy-window-bodies/partial-late-both.json": "e551283f6bce0d82ac09890dca6dd774cbd8badd5273a76c2ed91418268115bb",
  "scripts/fixtures/energy-window-bodies/partial-late-end.json": "42183111428b511b7e2332cf6fa5feccde4bbccdd981a745eb4a438f2471dd03",
  "scripts/fixtures/energy-window-bodies/partial-late-start.json": "6c81d4cae18b7930930dc27ae72af07ed7ddb6cad468a3cd0e98396c8bffea8c",
  "scripts/fixtures/energy-window-bodies/pending-end-yesterday-no-today.json": "3803c9c2335037be1fdd6e61ed052e1c203c3a0fc29046462bfee6ffbe9a831a",
  "scripts/fixtures/energy-window-bodies/pending-future.json": "8c53744e0f3e6173635ed8487deefacb7add5868661fb752874bf42f91cf7329",
  "scripts/fixtures/energy-window-bodies/pending-this-month-open.json": "94295172b6557227e5ddb75e5e7c6504577372712fb731103e4c32b41deba1b1",
  "scripts/fixtures/energy-window-bodies/unknown-decreased.json": "cd2c599fd89e5ad7341becb289832a4778f061cc301f96cfb379b0c226f1a49b",
  "scripts/fixtures/energy-window-bodies/unknown-missing-start.json": "382b336a1221aa94959f14e9f5f07017dac7f7150e6a5465f845c049a17b7e41",
  "scripts/fixtures/hours-cost-bodies/PROVENANCE.tsv": "022be4995dd3eabc04fa9ddd2129938275abe35e12d7e28d64f69a31e475099f",
  "scripts/fixtures/hours-cost-bodies/cold_start_503.json": "8da953f5337ff4de6ef235cea966e76615a3455dbf9bd113932cb1573d29966a",
  "scripts/fixtures/hours-cost-bodies/dst_fall_back_25h_yesterday.json": "96447e2acd7877a488296cfdef75d5814e993e166486ef95fa8418c5e383d4da",
  "scripts/fixtures/hours-cost-bodies/measured_zero_hour_priced_zero.json": "15cc47c2a161b98e29908d57ab8b1bf3eacfdd9895eab45c841a5901327ae737",
  "scripts/fixtures/hours-cost-bodies/no_energy_hours_503.json": "2c6750a942ddc63d775973ec8cdff42d1f12d62d6e7cbbced7b30428a76c9138",
  "scripts/fixtures/hours-cost-bodies/past_empty_partial_null_totals.json": "3b98587ec73e96f3460a2dcf332d5b380e0a1e978f7d74db815a7d5d18383875",
  "scripts/fixtures/hours-cost-bodies/row_sum_differs_from_day_price.json": "8dcb8820e6006ec5ee9131ec3d1715226ddb9252061c7b6ddf49313841056f11",
  "scripts/fixtures/hours-cost-bodies/stale_retained_504.json": "694976308c7c3da92597bd075de8c88998e33639fa7631e4889f371544de93e6",
  "scripts/fixtures/hours-cost-bodies/unauthenticated_401.json": "a10d58061396f366e40ef4525d28c11882b6fbaea2495b272fe1d47195dd75ef",
  "scripts/fixtures/hours-cost-bodies/yesterday_and_today_priced.json": "18189da2b6d7258d67ed6888213a94c5cbb8986e9e4f5ca8399adf7464e48ab0",
  "scripts/fixtures/inputs-batch-golden.json": "e1e31b6599ed284a0ee7ed028cd44ffd256e4f112eace4ea9c6581714c613376",
  "scripts/fixtures/integrity-card-bodies/boundary.json": "5a052599b53e4b847ca5c1843b2979cedd5fe356a5cb4eda1cd0369474c15762",
  "scripts/fixtures/integrity-card-bodies/events.json": "16993aa1f8ce77946d217fcbe4fd066d8c9b46c2b15809671762536649f55174",
  "scripts/fixtures/integrity-card-bodies/fresh.json": "be6631116255b6db060862685f984ef12318e23a3a0fb7f312bf31c76ba0b604",
  "scripts/fixtures/integrity-card-bodies/ok.json": "a5729b45c1cfdaa9f682321f36caaeeb04438e7b27a7ddd96308be56c5555b5c",
  "scripts/fixtures/integrity-card-bodies/partial.json": "3ccd4c9bb157c28fa41921fa56f86c5b1f6f8a4ba0dd8e565d9c95d0499a6d02",
  "scripts/fixtures/leaves-age-bodies/apocalypse-heard.json": "d45451b0506da1ac86d81061f9bd812b28da6d22fe8cf960b564da9db186505a",
  "scripts/fixtures/leaves-age-bodies/linkdown.json": "1e5987b05f01ff1e6a95d09fc14e83f81d9b79708b2457a581d60db122aba5a1",
  "scripts/fixtures/leaves-age-bodies/normal.json": "dc0d41a62027d0c7d29071c4a423d9dfa853b7e524136f8c1e48ce60ad53bb95",
  "scripts/fixtures/leaves-age-bodies/quiet-day.json": "b9a91524e4af4544f60e14a5e83b2b56226295430491004d162afb282cce1a00",
  "scripts/fixtures/leaves-age-bodies/restart.json": "186e7b9d748fac057ab5745faf85218653719c3b876ad6a8a83efc6808114d88",
  "scripts/fixtures/led-mode-bodies/PROVENANCE.tsv": "c88e82a09070e828959f17a6b1e581113a2624343c1fd82c5e37e19c90309072",
  "scripts/fixtures/led-mode-bodies/after_invalid_payload.json": "23608ee75512d1e4119aa235a33b57e5a6f63623e8c3c66aba79c793ff9cec4c",
  "scripts/fixtures/led-mode-bodies/asteroid_christmas_outdoor_solid.json": "deb60403505594de0ed886c8b6109155bf143d2123dc68d2459db74830a609ed",
  "scripts/fixtures/led-mode-bodies/both_christmas_live.json": "38b576ec78aea2604b8690dca74731cfb3685c2fab0e5cf39a9199d382d4fc62",
  "scripts/fixtures/led-mode-bodies/both_solid_retained.json": "e3f9359e2e60ce245ab218b3a2ae7eb704dd64a99c40f7100a76520f44d6699f",
  "scripts/fixtures/led-mode-bodies/cold_start.json": "a14dcd4fe6e549a57f1b4459d3e03bd8b155700d6740ae609904f7cde88ad1ec",
  "scripts/fixtures/led-mode-bodies/link_down_past_grace.json": "222578893a7385296a8b055b3ec473aa18b571c6f52158639b66d1343bbdda2a",
  "scripts/fixtures/led-mode-bodies/partial_outdoor_missing.json": "7978e764eecbb6da91055d517f134d1242c56c189a8fd291da5726c3b4c47e1d",
  "scripts/fixtures/led-mode-bodies/status_offline_stale.json": "9a80188b95d41ff5789a8ca7e38513bc7baf7e0645441ba6661c005a505f354e",
  "scripts/fixtures/led-mode-bodies/unauthenticated_401.json": "a10d58061396f366e40ef4525d28c11882b6fbaea2495b272fe1d47195dd75ef",
  "scripts/fixtures/link-health-bodies/boot-never-seen-down.json": "d287412a7e3ee536868c7854a0d6a4d8b9c442f2aa8ac4ba61f82600d975cb53",
  "scripts/fixtures/link-health-bodies/gap-lower-bound.json": "f5692c21debf260936dbd2eae7c5695da44d459c622445985b379f5948fda54c",
  "scripts/fixtures/link-health-bodies/offline.json": "7d86ba2cf75ad3bd808caeaf9411ca534319ee7cbc816843a36f106d61e7da0c",
  "scripts/fixtures/link-health-bodies/online-baseline.json": "9d21d360577cfe5af1cdcc4747832ea514001407631d7cd8b5125d2c21c2b79d",
  "scripts/fixtures/link-health-bodies/online-building.json": "0b2dd27c21035e3a38366b46fd51e2b018d25c5084db590743addea4285d335f",
  "scripts/fixtures/link-health-bodies/online-complete.json": "c355c1241b17f5a1e22af00c55d0eb30000f44a7015ada0f0c79dafadd105451",
  "scripts/fixtures/link-health-bodies/online-grace-down.json": "7e37584ce9fbdccfbccdc726625ad16a7bf6063140253a71077fe757cfb3db62",
  "scripts/fixtures/link-health-bodies/stale-link-down.json": "1cb95fcb5dd083e3c7d8119e61fb8aee32a4bcbb60e39f7140f8fb783238fcd5",
  "scripts/fixtures/link-health-bodies/stale-not-seen.json": "7b15c11b5e235a8e88ede8f92d0f94d978779668fec8edb4214c488ff07dac30",
  "scripts/fixtures/link-health-bodies/truncated-building.json": "bdf4f0cddfdb452f9b5702b4907d7f28c173fc2fa0af5dbae43b42c915ce06d8",
  "scripts/fixtures/link-health-bodies/truncated.json": "bacc555098c847369f05fa96093e6905cbbd899b965378b019c1c182c2d92a7b",
  "scripts/fixtures/link-health-bodies/unknown-never-seen.json": "b7e9865e2df556f13f9217548ed0bbf56c8f0cb174a4fb0972856db5af28f29f",
  "scripts/fixtures/link-health-transitions-bodies/PROVENANCE.tsv": "a46a733eedecad65039649c8d63977abcd778047e804a561eb875145363390fa",
  "scripts/fixtures/link-health-transitions-bodies/api_gap_and_reconnect.json": "459bebb972ae2d922a6f9348f915cf1729433eca8cda888da268a9c07b4da4e3",
  "scripts/fixtures/link-health-transitions-bodies/baseline_online_only.json": "52ca40268683ccdf3c9d6e15365c79c49a72d3dc527a49e9791a40a117ef2f50",
  "scripts/fixtures/link-health-transitions-bodies/cold_start.json": "ca5c4d21804b03444278316a77018627839dac2baae31634bdd479abb3b9a4ad",
  "scripts/fixtures/link-health-transitions-bodies/limit_truncated.json": "e25b351cf87edd026b6c5bfebe84c4182920e823ae753a3d6b29c471aa6d2d5a",
  "scripts/fixtures/link-health-transitions-bodies/link_down_past_grace.json": "985ba55b36867a857ee059d93038a583b507f04eb41b8db5d1d32f38f68362a1",
  "scripts/fixtures/link-health-transitions-bodies/live_flips_online_offline.json": "7b554b60040ccfcda711c6d782b3e4f9a226c97defc59ac7cbaea542880e15ec",
  "scripts/fixtures/link-health-transitions-bodies/narrow_window_empty.json": "1cbdae04ffa3deef31742fbb08aff87346863e64a3e54f0326c412ab97692f51",
  "scripts/fixtures/link-health-transitions-bodies/ring_cap_truncated.json": "4ee1b1bfce329da008c75011bf06224719502b6843159582ebd96c455293949e",
  "scripts/fixtures/link-health-transitions-bodies/unauthenticated_401.json": "a10d58061396f366e40ef4525d28c11882b6fbaea2495b272fe1d47195dd75ef",
  "scripts/fixtures/loadshed-dryrun-table-bodies/PROVENANCE.tsv": "e997a20c74f1d1cae34bd9e83786d32cd14da82704209f91443b6f9b66e6105d",
  "scripts/fixtures/loadshed-dryrun-table-bodies/bad_mode_off_empty_200.json": "0b1cadf49ea46fcbf2d39a3f14c76c001f0193b9f9c5fc8be176fec0dafa3acf",
  "scripts/fixtures/loadshed-dryrun-table-bodies/dryrun_bad_table_200.json": "af37bd6ac5da8ca0629037c2c21e6ff9dc52c6ac0ad0f3bc7679fb423c313465",
  "scripts/fixtures/loadshed-dryrun-table-bodies/dryrun_default_table_200.json": "ac39244bbee216330914ada72a2ab166dc8f58bc26b76de3bf67a475b0dbefa6",
  "scripts/fixtures/loadshed-dryrun-table-bodies/dryrun_missing_table_held_no_table_200.json": "05df5918706175b3e6f7dbace51bd527dd8bcf8e93569bd2b415c69f64700e0c",
  "scripts/fixtures/loadshed-dryrun-table-bodies/dryrun_unsorted_never_shed_dropped_200.json": "ceb1b420513dd63deece324badc052ae6ef06ed8ece2bf821abd99cb3c7cfca5",
  "scripts/fixtures/loadshed-dryrun-table-bodies/held_mode_manual_200.json": "5bf2772c0610c06e170bf14c18950df50785a587530675959167c5c113c6dda8",
  "scripts/fixtures/loadshed-dryrun-table-bodies/invalid_token_401.json": "947442391553f0f9e3112e6cf5ffe068350ca91d21705b4dd9b4c9b2d984061f",
  "scripts/fixtures/loadshed-dryrun-table-bodies/labels_unicode_defaults_200.json": "a9fdd6e64d7486ce7bf352c47c6d9a8314bc0b757300702a932164e99d578d49",
  "scripts/fixtures/loadshed-dryrun-table-bodies/mode_off_empty_200.json": "89336c578ce1187923c90bddd4908f40d6f093ba20f730171fa0c9b5903c8cc9",
  "scripts/fixtures/loadshed-dryrun-table-bodies/unauthenticated_401.json": "a10d58061396f366e40ef4525d28c11882b6fbaea2495b272fe1d47195dd75ef",
  "scripts/fixtures/midnights-bodies/empty-window.json": "aa5719b13303520f0f2a2e5320a0b8441e8e239d772a714d976269dbf9b7a755",
  "scripts/fixtures/midnights-bodies/fresh.json": "a2e59d376689cd02149a70a126a7536288ef1c4800addfe4ac0c1bee856d1f2d",
  "scripts/fixtures/midnights-bodies/ok.json": "3a7d26d810e2fd18a9d35a649dd0cff5cc8c37a7dec382df3608239dabe42c12",
  "scripts/fixtures/months-cost-bodies/mid-month.json": "387c14f98f2f9fe5d5833b21d3a2658d98047e4408fce5b7456c352be1ad37ce",
  "scripts/fixtures/months-cost-bodies/mixed.json": "4a6e395b944992070353f42f199c2f4cab96922e1743f2f01cff4f29d1153dcd",
  "scripts/fixtures/months-cost-bodies/ok.json": "e11a1a56a9518790708ccef01f4ce663ffe4f5cfc8fb359eb23dd60951f4b2b1",
  "scripts/fixtures/months-cost-bodies/pending.json": "8861a7d3336abfa06123ace29a1f0e56bdfef643257838705e71b768913a1687",
  "scripts/fixtures/months-cost-bodies/priced-2.json": "bdb96d122b634026a82595dd706843c089f50f7a5cd13965690e1752ea8e99c1",
  "scripts/fixtures/months-cost-bodies/young.json": "090747e1e3ac233d5760763d07ddbc5da11af806c7b9bf003ff08a733e692168",
  "scripts/fixtures/mystique-energy-pending-bodies/01_idle_no_baseline.json": "f2e375d3285fc565db766a1178c845ebf60166e3c9ad1ff99b59d76bda630e95",
  "scripts/fixtures/mystique-energy-pending-bodies/02_idle_with_baseline.json": "332128aff643e82a9671d5bd6a0ef291746d99a502ec2a8a340475b1bf61ff02",
  "scripts/fixtures/mystique-energy-pending-bodies/03_pending_up_count1_fresh.json": "8381f1890128d2899fa1f4cbf9117860a6ba19e9c974218f9a3ba8be04829efc",
  "scripts/fixtures/mystique-energy-pending-bodies/04_pending_up_count2_climbed.json": "998feeb91390f32f876951dec52045898c40c40e7dd674f13c01d72184e028ab",
  "scripts/fixtures/mystique-energy-pending-bodies/05_pending_down_reset_count2_span_ready.json": "38f1ff36cf61d7be98b77de41872fb931434ea64b6a7af737f091d6b7a5c892c",
  "scripts/fixtures/mystique-energy-pending-bodies/06_pending_count3_waiting_span.json": "e3111b5a62dd5c01959c9ed16a43fa4c4f562c2ee013eeb3b1d11f0fcf072fa1",
  "scripts/fixtures/mystique-energy-pending-bodies/07_pending_expired_non_mutating.json": "8fee093e6c0d5f314053cecece6066021b108730e10772d767f59a7b07f97f99",
  "scripts/fixtures/mystique-energy-pending-bodies/08_pending_no_accepted_baseline.json": "d9e3ce38b3d12789f66d5eaba340b9f03199ad19a9d13ef0a096370e3aaeaf8f",
  "scripts/fixtures/mystique-energy-pending-bodies/09_unauthorized_missing_header.json": "a10d58061396f366e40ef4525d28c11882b6fbaea2495b272fe1d47195dd75ef",
  "scripts/fixtures/mystique-energy-pending-bodies/10_unauthorized_invalid_token.json": "947442391553f0f9e3112e6cf5ffe068350ca91d21705b4dd9b4c9b2d984061f",
  "scripts/fixtures/mystique-energy-pending-bodies/PROVENANCE.tsv": "d12e840d40e0737c39e5e06465515718ca4c859a94cb1e6c063e3db910657571",
  "scripts/fixtures/mystique-singles.json": "2f3ba545b484f55dd5feefcb3ec2ddf6992b904054ae4d0384e5e13047d698a9",
  "scripts/fixtures/nearlimit-card-golden.json": "88e4cf9b17738144214375b3d6c37f39a6657b36cfa7a4f354c916df79e88b3c",
  "scripts/fixtures/nearlimit-input.json": "c61da1d448d4841a01bb9c8e324f86034352bfb3a9cccc9ce51a3454f788e89c",
  "scripts/fixtures/nearlimit-recent-golden.json": "b3e80fddd4818db34be4a58aa5ea484d43e549d2481f01f07d93608a63b336f8",
  "scripts/fixtures/power-continuity-gaps-bodies/PROVENANCE.tsv": "0f89dcda5e0d08ede433ab97d1767000701fd89d0943362c71b348a7c8d11e9b",
  "scripts/fixtures/power-continuity-gaps-bodies/broker_down_tail_api_gap.json": "432500baf9fa168fb8676a3ab692b2382926483518b38d09ea7779db463b4866",
  "scripts/fixtures/power-continuity-gaps-bodies/cold_start_503.json": "4cba9917f92928fe43aaa842d016cb9b4297c0392e27f9e479d51de5c51503df",
  "scripts/fixtures/power-continuity-gaps-bodies/continuous_no_gaps.json": "c6e63c8edcfc895e4ec29269b1ac6aa400f9a7321ebda1b0adb28b805a9224b1",
  "scripts/fixtures/power-continuity-gaps-bodies/limit_truncated.json": "e2a7418859c6de0723e5a9feac1ed79fd31ac430d15ebcaab8dcb1a45566ed86",
  "scripts/fixtures/power-continuity-gaps-bodies/mixed_kinds_newest_first.json": "a239dcbf55c40a5b39113ac101096df06c64ecd62de85d27d3b9aa0e3e264490",
  "scripts/fixtures/power-continuity-gaps-bodies/narrow_window_no_gaps.json": "2ba00bac3a91b985f794efeffa84cf0d155c0044aa244029805c6077735bd4c6",
  "scripts/fixtures/power-continuity-gaps-bodies/ring_cap_truncated.json": "85e90d6999589fcc1f784dabcd86d4c681e3d12f60da19f24ddc1596b1eb3840",
  "scripts/fixtures/power-continuity-gaps-bodies/silent_tail_gap.json": "37936812f955089cfc8a22cc20aed02f13972284c3d7554791273a1d28a5505d",
  "scripts/fixtures/power-continuity-gaps-bodies/unauthenticated_401.json": "a10d58061396f366e40ef4525d28c11882b6fbaea2495b272fe1d47195dd75ef",
  "scripts/fixtures/relays-bodies/body-EDGE.json": "87286518d1586cac20f0dab94915c20cf840e3e837d7aefa617a25227127792b",
  "scripts/fixtures/relays-bodies/body-R1.json": "6cb5499d2dd1c7ca7048b455da0320ae6a7715226102a581131bb50c664e4f4b",
  "scripts/fixtures/relays-bodies/body-R2.json": "89799bea5194736a69a1c329a3e69123f1f8721218b5e2621195dbc4193a0d14",
  "scripts/fixtures/relays-bodies/body-R3.json": "4ec1ec7ccc4dcf20bc8823445cf00ec4414f3939386e7cd60e6721204800d11d",
  "scripts/fixtures/relays-bodies/body-R4.json": "200d3a5e8d72a572dd139e451b377ebfbda794af6ce24599ca5c9b377b5d34db",
  "scripts/fixtures/relays-bodies/body-R5.json": "490c2d1f1c15f35bea54214d6e1c3b05a684d444b581f9ed72109090d69b2142",
  "scripts/fixtures/relays-bodies/body-R8.json": "0c9816f7d6ff103c6c5d5ef116032fdc695039e42c2a1ce32d97b71648409536",
  "scripts/fixtures/relays-golden.json": "6d5d765de2829691c899793a0b5b0f8e065a4bd66eb3b84ec48b9618b04a3e0b",
  "scripts/fixtures/snapshot-golden.json": "eb824fc2f78721e919933e920474ffea4f93e55c3df08747fe0b58d8cbbdd178",
  "scripts/fixtures/sr-axis-golden.json": "76943f46cf6f527a7b845b0c76184ec1e7913ec5fbdd41ede4f65a7776e2a468",
  "scripts/fixtures/sr-week-golden.json": "dbfeabf1464001d874dceb8e76f8a3e757f780cf517f961e0f0bce9ff06a9d0b",
  "scripts/fixtures/state-persist-bodies/disabled.json": "76a2e216681abd1a03d7d8e428a201a94140a81f3e269d614615112e61d3279f",
  "scripts/fixtures/state-persist-bodies/failed.json": "2bf9b3684d5739cd3cdce072922f43add13cc903b8dfa021ba26ac45e9b9d6cc",
  "scripts/fixtures/state-persist-bodies/fresh.json": "c2884c247f7c4082d86c87833625a63ddf4443e54ef37fe4476bee1cb943675a",
  "scripts/fixtures/state-persist-bodies/hostile.json": "fd09bc1cbd3db18f7f9ef2d4bc3a4b50826333c38056dbeac34f49e73637ad8e",
  "scripts/fixtures/state-persist-bodies/ok.json": "e5476af8448f17b08059bcd3f95d99504bef17905f7652432750ecbb38503163",
  "scripts/fixtures/state-persist-bodies/recovered.json": "084f840beec9a54fe83c442985ac3f1cd3f82895057bb9edcc22b50d4fcfc50b",
  "scripts/fixtures/weeks-cost-bodies/PROVENANCE.tsv": "1837e6195991fef0b2072d35566a4a616c6dc1640a2020629673ba7d694cf737",
  "scripts/fixtures/weeks-cost-bodies/dst-mar.json": "2a1ce67ee73ec4fb01af27a338dd62a1f074a3b8025c0e08ce6df5681094ec9d",
  "scripts/fixtures/weeks-cost-bodies/dst-oct.json": "a6bbf4d8f878fb45e1cfdb52dc14375777d9615f93416a98ec39518597e87604",
  "scripts/fixtures/weeks-cost-bodies/http-statuses.json": "4cd0171c754080c8287a0e23452950a2a290eb6388ddf03340a9d6acae80080e",
  "scripts/fixtures/weeks-cost-bodies/monday-zero.json": "e943b0496a1ae6a3a54c7ca5a52f6f003b82a4332c9f82bd46c6bb34439ff62a",
  "scripts/fixtures/weeks-cost-bodies/ok-13.json": "6347eea1538c77be0b4e9ae4b311b3ee46209cec5cfd991e43b7b64f89b725b6",
  "scripts/fixtures/weeks-cost-bodies/ok-8.json": "b151cfa289c065d952bbb356b2d16aa663a7065345fc3429617d9de550906180",
  "scripts/fixtures/weeks-cost-bodies/partial.json": "babb104c989c0e80e74561c5f55c5a1e2e1469327785dbe1a6fe031c936847b3",
  "scripts/fixtures/weeks-cost-bodies/pending.json": "00fca52db6ae22be84fd271325661acf7e10f1e65ef7d9d14728364c8336960c",
  "scripts/fixtures/weeks-cost-bodies/stale.json": "2c98aeeaca46a984395ef8d7ba1db6bf94a7c67fd0607cf3eeabababe7873a46",
  "scripts/fixtures/weeks-cost-bodies/unknown-decreased.json": "cc412c9d499789f189b4662115149e11fe724d5dd421bf2d92a165caf2674bc0",
  "scripts/fixtures/weeks-cost-bodies/unknown-missing.json": "9c394821cf13c7dfb7354308832ac78446f48b2c116db718d5d1c351260239c3",
  "scripts/fixtures/weeks-cost-bodies/vacuous.json": "6cf5e24bbe571b37abda6b3e37e1178c28416b655bb5e313a47bd74097f8a56c",
  "scripts/fixtures/weeks-cost-bodies/young-26.json": "33add72ab3d414ebfcc6e6416412f90ff7da09b0b7c8a25dbff51cfa9fb390a4",
  "scripts/fixtures/weeks-cost-bodies/young-57.json": "91083cc4fc06de36cd5d9d264e0fb7eed03c3054e384537ae8133326cbcd8284",
  "scripts/fixtures/window-cost-bodies/PROVENANCE.tsv": "f7e6f46679acc972b3394c1e408a92b26d988f68734444bae3f912d11096918e",
  "scripts/fixtures/window-cost-bodies/dst-fall-25h.json": "6adc6ce1e99f2e25b6e8d9bdf71ca8272c0dd419203d4157592a578796fa4556",
  "scripts/fixtures/window-cost-bodies/dst-spring-23h.json": "15d83b51f8ccd7706e0ca050b13c576d2c84d5056170b917816fdf92d0213787",
  "scripts/fixtures/window-cost-bodies/half-cent-50d.json": "b1d4e3e6e8e56e42820e16f94fc80674b9f8b067fc23bb1b9b0650a5d669271e",
  "scripts/fixtures/window-cost-bodies/ok-7d.json": "4c905533ec8fc1d5875ea5b85241d33b6fe624d7d4b84491e6867817c0a17999",
  "scripts/fixtures/window-cost-bodies/ok-single-day.json": "e355cf07afe8903f62e982cdfc78eeb8a12079d85d6f4b2a763556b1aae72c78",
  "scripts/fixtures/window-cost-bodies/partial-late.json": "8781ef57ad401f0b2271757c0e379798d17f6b2f2d49cbac3c5155cc40e1b80d",
  "scripts/fixtures/window-cost-bodies/pending-open.json": "dfb197baa69cfa97d2b22a9ba2ca173eded26866ece12e43ef3b959f6860ce85",
  "scripts/fixtures/window-cost-bodies/unknown-decreased.json": "fb81cd578856c586037bb4c1e0bc10e5f390741f836e3bccf84c2a3582b91355",
  "scripts/fixtures/window-cost-bodies/unknown-missing.json": "21aa04cb15bfe1bdba0e469e5cc7934ae58309429cec31f5d410f9b748464e67",
  "scripts/gen-nearlimit-card-golden.mjs": "32a0925e21ecef5d96d5a44edc6c404b0846bad306a8df3c7bcc735fb73e1636",
  "scripts/gen-relays-golden.mjs": "d17835f011794e16e0a6f8d7351529ad20b86cf0b106bada7d1931c9a693d5b0",
  "state-persist-modules.d.ts": "bb366041b066ce92804bbb7cb581ef5b593be71f63b377174e15fb255a829420",
  "tsconfig.json": "f9231e4c2e6c7857d2d307424c1c1116c49347fd4d43887f7ce509df7dcc7704",
  "weeks-cost-modules.d.ts": "c2e24a5194a39f1e63226696e403266f44afb11c8835d05de6f623a61b35c787",
  "window-cost-modules.d.ts": "5f7a30bfc4362bb757d7d907fb6aa37f337018dc87ec4a253eb54100b8dc0867",
};


async function rowLSA1(root) {
  const m = await loadMod(root);
  want(m.LOADSHED_ACTIVE_POLL_MS, 60000, "poll 60s");
  want(m.OPACITY_KEPT, 0.65, "kept opacity");
  want(m.C_PRIMARY, "#e5e7eb", "primary grey");
  want(m.C_MUTED, "#9ca3af", "muted grey");
  want(m.C_SUBTLE, "#6b7280", "subtle grey");
  want(m.TOP_KEYS.length, 20, "TOP 20");
  want(m.ENTRY_KEYS.length, 12, "ENTRY 12");
  want(m.BLOCK_KEYS.length, 6, "BLOCK 6");
  for (const fn of ["exactKeys", "normalizeLoadshedDryrunActive", "mapLoadshedDryrunActiveHttp", "catchLoadshedDryrunActive", "stepLoadshedDryrunActive", "buildLoadshedDryrunActiveView", "createLoadshedDryrunActiveController"]) {
    ok(typeof m[fn] === "function", "export " + fn);
  }
  const src = readText(root, "lib/loadshed-dryrun-active.mjs");
  ok(!/from ["']react|from ["']react-dom|document\.|window\./.test(src), "zero React/DOM imports");
  ok(!src.includes('"' + TOPIC_PREFIX) && !src.includes("'" + TOPIC_PREFIX) && !src.includes("`" + TOPIC_PREFIX), "no topic prefix");
  ok(!RED_AMBER.test(src), "zero red/amber hexes");
  ok(!/0\.1638/.test(src) && !/0\.2833/.test(src) && !/EDP_/.test(src), "no tariff constants");
}

async function rowLSA2(root) {
  const dir = path.join(root, "scripts/fixtures/loadshed-dryrun-active-bodies");
  ok(fs.existsSync(dir), "fixture dir");
  const prov = readText(root, "scripts/fixtures/loadshed-dryrun-active-bodies/PROVENANCE.tsv");
  ok(prov.startsWith("file\tscenario\tstatus\tgenerator\tpin\tsha256\n"), "provenance header");
  ok(prov.includes("magneto-api@c1515b57122f6fb27a7d3e0ab79277a19c7f4da8"), "provenance pin");
  const names = FIXTURES_200.concat(FIXTURES_401);
  want(names.length, 10, "10 fixtures");
  const rows = prov.trim().split("\n").slice(1);
  want(rows.length, 10, "10 provenance rows");
  for (const n of names) {
    const raw = readFixRaw(root, n);
    want(raw.length, FIXTURE_BYTES[n], n + " bytes");
    want(crypto.createHash("sha256").update(raw).digest("hex"), FIXTURE_SHA[n], n + " sha");
    ok(raw[raw.length - 1] === 0x7d, n + " no trailing newline");
    ok(!raw.includes(0x0d), n + " CR=0");
    ok(!raw.includes(0x0a), n + " LF=0");
    ok(prov.includes(n + ".json") && prov.includes(FIXTURE_SHA[n]), n + " in provenance");
  }
  const fake = await loadFake(root);
  const ref = fake.LOADSHED_ACTIVE_NO_TABLE_REFERENCE;
  ok(Buffer.isBuffer(ref), "no_table is Buffer");
  want(ref.length, 385, "no_table bytes");
  ok(ref[ref.length - 1] === 0x7d, "no_table nl=false");
  ok(!ref.includes(0x0d), "no_table CR=0");
  want(crypto.createHash("sha256").update(ref).digest("hex"), NO_TABLE_SHA, "no_table sha");
  const literal = ref.toString("utf8");
  const added = [
    "lib/loadshed-dryrun-active.mjs", "loadshed-dryrun-active-modules.d.ts", "app/sentinel-loadshed-active-disclosure.tsx",
    "app/api/loadshed-dryrun-active/route.ts", "scripts/check-loadshed-dryrun-active.mjs",
    "scripts/fixtures/loadshed-dryrun-active-bodies/PROVENANCE.tsv",
  ];
  for (const n of names) added.push("scripts/fixtures/loadshed-dryrun-active-bodies/" + n + ".json");
  const modified = [
    ".github/workflows/ci.yml", "README.md", "app/page.tsx", "lib/magneto.ts", "package-lock.json", "package.json",
    "scripts/check-banner-top.mjs", "scripts/check-bar-sr.mjs", "scripts/check-billcard.mjs", "scripts/check-bus.mjs",
    "scripts/check-continuity-card.mjs", "scripts/check-daily-cost.mjs", "scripts/check-days-nits.mjs", "scripts/check-days-range.mjs",
    "scripts/check-days.mjs", "scripts/check-dht-continuity.mjs", "scripts/check-dht-history.mjs", "scripts/check-dht-stats.mjs",
    "scripts/check-dst-offset.mjs", "scripts/check-energy-cost.mjs", "scripts/check-energy-daily.mjs", "scripts/check-energy-months.mjs",
    "scripts/check-energy-polish.mjs", "scripts/check-energy-snapshot.mjs", "scripts/check-energy-weeks.mjs", "scripts/check-energy-window.mjs",
    "scripts/check-hours-cost.mjs", "scripts/check-hours.mjs", "scripts/check-ingest.mjs", "scripts/check-inputs-batch.mjs",
    "scripts/check-inputs.mjs", "scripts/check-integrity-card.mjs", "scripts/check-leaves-age.mjs", "scripts/check-led-mode.mjs",
    "scripts/check-link-health-transitions.mjs", "scripts/check-link-health.mjs", "scripts/check-link-rejected.mjs",
    "scripts/check-loadshed-dryrun-table.mjs", "scripts/check-loadshed-summary.mjs", "scripts/check-loadshed.mjs",
    "scripts/check-midnights.mjs", "scripts/check-months-cost.mjs", "scripts/check-mystique-energy-pending.mjs",
    "scripts/check-mystique-snapshot.mjs", "scripts/check-nearlimit-card.mjs", "scripts/check-nearlimit-recent.mjs",
    "scripts/check-nearlimit.mjs", "scripts/check-offline.mjs", "scripts/check-peak.mjs", "scripts/check-power-continuity-gaps.mjs",
    "scripts/check-power-stats.mjs", "scripts/check-relays.mjs", "scripts/check-snapshot.mjs", "scripts/check-sr-axis.mjs",
    "scripts/check-sr-dst.mjs", "scripts/check-sr-week.mjs", "scripts/check-weeks-cost.mjs", "scripts/check-window-cost.mjs",
  ];
  for (const rel of added.concat(modified)) {
    if (!fs.existsSync(path.join(root, rel))) continue;
    const t = fs.readFileSync(path.join(root, rel), "utf8");
    ok(!t.includes(literal), rel + " must not copy the no_table literal");
  }
}

async function rowLSA3(root) {
  const m = await loadMod(root);
  const fake = await loadFake(root);
  for (const n of FIXTURES_200) {
    const b = readFix(root, n);
    const r = m.normalizeLoadshedDryrunActive(b);
    ok(r.ok === true, n + " accepted");
    for (const k of m.TOP_KEYS) want(JSON.stringify(r.data[k]), JSON.stringify(b[k]), n + " " + k);
    const shuffled = {};
    for (const k of Object.keys(b).reverse()) shuffled[k] = b[k];
    ok(m.normalizeLoadshedDryrunActive(shuffled).ok === true, n + " order-free");
  }
  const nt = JSON.parse(fake.LOADSHED_ACTIVE_NO_TABLE_REFERENCE.toString("utf8"));
  const r = m.normalizeLoadshedDryrunActive(nt);
  ok(r.ok === true, "no_table accepted");
  for (const k of m.TOP_KEYS) want(JSON.stringify(r.data[k]), JSON.stringify(nt[k]), "no_table " + k);
}

async function rowLSA4(root) {
  const m = await loadMod(root);
  const live = readFix(root, "03_single_active_raised");
  const off = readFix(root, "02_mode_off_empty");
  const multi = readFix(root, "04_multiple_active_raised");
  const minoff = readFix(root, "07_min_off_blocked");
  const skip = readFix(root, "05_priority_min_on_skip");
  const reject = (name, base, mut) => {
    const b = clone(base);
    mut(b);
    ok(m.normalizeLoadshedDryrunActive(b).ok === false, "reject " + name);
  };
  reject("top extra", live, (b) => { b.extra = 1; });
  reject("top missing", live, (b) => { delete b.gate; });
  const extraKeysBody = clone(live); extraKeysBody.extra = 1;
  ok(m.exactKeys(live, m.TOP_KEYS) === true, "exactKeys live");
  ok(m.exactKeys(extraKeysBody, m.TOP_KEYS) === false, "exactKeys extra");
  const missingKeysBody = clone(live); delete missingKeysBody.gate;
  ok(m.exactKeys(missingKeysBody, m.TOP_KEYS) === false, "exactKeys missing");
  reject("entry extra", live, (b) => { b.active[0].extra = 1; });
  reject("entry missing", live, (b) => { delete b.active[0].dwell_s; });
  reject("block extra", skip, (b) => { b.min_on_blocked[0].extra = 1; });
  reject("block missing", skip, (b) => { delete b.min_on_blocked[0].min_on_s; });
  reject("schema 2", live, (b) => { b.schema_version = 2; });
  reject("dryrun false", live, (b) => { b.dryrun = false; });
  reject("mode sideways", live, (b) => { b.mode = "sideways"; });
  reject("config sideways", live, (b) => { b.config_error = "sideways"; });
  reject("blocker sideways", live, (b) => { b.restore_blockers = ["sideways"]; });
  reject("blockers order", live, (b) => { b.restore_blockers = ["settle", "raised"]; });
  reject("blockers dup", live, (b) => { b.restore_blockers = ["raised", "raised"]; });
  reject("gate and raised", live, (b) => { b.restore_blockers = ["gate", "raised"]; });
  reject("neg dwell", live, (b) => { b.active[0].dwell_s = -1; });
  reject("neg remaining", live, (b) => { b.active[0].min_off_remaining_s = -1; });
  reject("min_on remaining 0", skip, (b) => { b.min_on_blocked[0].min_on_remaining_s = 0; });
  reject("off with active", live, (b) => { b.mode = "off"; });
  reject("active_n mismatch", live, (b) => { b.active_n = 2; });
  reject("active_n > table_n", live, (b) => { b.table_n = 0; });
  reject("shed_seq gap", multi, (b) => { b.active[1].shed_seq = 3; });
  reject("next_restore non-tail", multi, (b) => { b.active[0].next_restore = true; });
  reject("next_restore_k not tail", multi, (b) => { b.next_restore_k = "k3"; });
  reject("restore_ready inconsistent", live, (b) => { b.restore_ready = true; });
  reject("empty with blockers", readFix(root, "01_idle_dryrun_boot"), (b) => { b.restore_blockers = ["raised"]; });
  reject("min_off inconsistent", live, (b) => { b.restore_blockers = ["min_off"]; });
  reject("min_off missing", minoff, (b) => { b.restore_blockers = []; });
  reject("min_on k in active", skip, (b) => { b.min_on_blocked[0].k = "k5"; });
  ok(m.normalizeLoadshedDryrunActive(readyBody(root)).ok === true, "accept restore_ready");
  ok(m.normalizeLoadshedDryrunActive(configErrBody(root)).ok === true, "accept config_error bad_table");
}

async function rowLSA5(root) {
  const m = await loadMod(root);
  const good = readFix(root, "01_idle_dryrun_boot");
  const ok200 = m.mapLoadshedDryrunActiveHttp(200, good);
  ok(ok200.ok === true && ok200.data.gate === "boot", "200 valid");
  want(m.mapLoadshedDryrunActiveHttp(200, { nope: true }).kind, "bad_reply", "200 bad shape");
  want(m.mapLoadshedDryrunActiveHttp(200, undefined).kind, "bad_reply", "200 bad json");
  const u = readFix(root, "09_unauthorized_missing_header");
  const i = readFix(root, "10_unauthorized_invalid_token");
  want(m.mapLoadshedDryrunActiveHttp(401, u).kind, "unauthorized", "unauth 401");
  want(m.mapLoadshedDryrunActiveHttp(401, u).detail, u.detail, "unauth detail");
  want(m.mapLoadshedDryrunActiveHttp(401, i).detail, i.detail, "invalid token detail");
  want(m.mapLoadshedDryrunActiveHttp(403, { detail: "no" }).kind, "unauthorized", "403");
  want(m.mapLoadshedDryrunActiveHttp(404, {}).kind, "notfound", "404");
  want(m.mapLoadshedDryrunActiveHttp(500, {}).kind, "token", "500");
  want(m.mapLoadshedDryrunActiveHttp(503, {}).kind, "waiting", "503");
  want(m.mapLoadshedDryrunActiveHttp(502, {}).kind, "offline", "502");
  want(m.catchLoadshedDryrunActive(new TypeError("fetch failed")).kind, "offline", "network");
}

async function rowLSA6(root) {
  const m = await loadMod(root);
  const cold = m.createLoadshedDryrunActiveState();
  ok(cold.data === null && cold.kept === false, "cold");
  const good = shown(m, readFix(root, "01_idle_dryrun_boot")).state;
  ok(good.data && good.data.gate === "boot" && good.kept === false, "200 stored");
  const kept = m.stepLoadshedDryrunActive(good, m.mapLoadshedDryrunActiveHttp(401, readFix(root, "09_unauthorized_missing_header")), 2);
  ok(kept.data && kept.kept === true && kept.err && kept.err.kind === "unauthorized", "transient keeps");
  const recovered = m.stepLoadshedDryrunActive(kept, { ok: true, data: good.data }, 3);
  ok(recovered.kept === false && recovered.err === null && recovered.data, "recovery clears kept");
  const coldErr = m.stepLoadshedDryrunActive(m.createLoadshedDryrunActiveState(), m.catchLoadshedDryrunActive(new Error("x")), 4);
  ok(coldErr.data === null && coldErr.kept === false && coldErr.err, "cold error");
}

async function rowLSA7(root) {
  const m = await loadMod(root);
  const fake = await loadFake(root);
  for (const [n, text] of Object.entries(SUMMARIES)) {
    want(shown(m, readFix(root, n)).view.summary, text, n + " summary");
  }
  const nt = JSON.parse(fake.LOADSHED_ACTIVE_NO_TABLE_REFERENCE.toString("utf8"));
  want(shown(m, nt).view.summary, NO_TABLE_SUMMARY, "no_table summary");
  want(shown(m, nt).view.emptyNote, "No priority table is loaded; the dry-run would-shed set is empty.", "no_table note");
  want(shown(m, readyBody(root)).view.summary, "Load-shed active (dry run) \u00b7 1 active \u00b7 next restore k3 \u00b7 restore ready", "restore ready summary");
  want(shown(m, configErrBody(root)).view.summary, "Load-shed active (dry run) \u00b7 0 active \u00b7 gate boot \u00b7 config error: bad_table", "config error summary");
  const idle = shown(m, readFix(root, "01_idle_dryrun_boot")).view;
  want(rowValue(idle, "Held"), DASH, "idle held dash");
  want(rowValue(idle, "Config error"), DASH, "idle config dash");
  want(rowValue(idle, "Next restore"), DASH, "idle next dash");
  want(rowValue(idle, "Restore blockers"), DASH, "idle blockers dash");
  want(rowValue(idle, "Last shed age"), DASH, "idle last shed dash");
  want(rowValue(idle, "Settle"), "15.0 s", "idle settle");
  const p03 = shown(m, readFix(root, "03_single_active_raised")).view;
  want(p03.table.length, 1, "p03 one row");
  want(p03.table[0].k, "k3", "p03 k");
  want(p03.table[0].dwell, "9.0 s", "p03 dwell");
  const p05 = shown(m, readFix(root, "05_priority_min_on_skip")).view;
  ok(p05.minOn.length === 1 && p05.minOn[0].includes("k3"), "p05 min-on line");
  const e401 = m.buildLoadshedDryrunActiveView(m.stepLoadshedDryrunActive(m.createLoadshedDryrunActiveState(), m.mapLoadshedDryrunActiveHttp(401, readFix(root, "10_unauthorized_invalid_token")), 1));
  ok(e401.summary.includes("unavailable (Invalid token)"), "401 summary");
  const e500 = m.buildLoadshedDryrunActiveView(m.stepLoadshedDryrunActive(m.createLoadshedDryrunActiveState(), m.mapLoadshedDryrunActiveHttp(500, {}), 1));
  ok(e500.summary.includes("unavailable (API token not configured)"), "500 summary");
  const e503 = m.buildLoadshedDryrunActiveView(m.stepLoadshedDryrunActive(m.createLoadshedDryrunActiveState(), m.mapLoadshedDryrunActiveHttp(503, {}), 1));
  want(e503.summary, "Load-shed active (dry run) \u00b7 waiting (API 503)", "503 summary");
  const eOff = m.buildLoadshedDryrunActiveView(m.stepLoadshedDryrunActive(m.createLoadshedDryrunActiveState(), m.catchLoadshedDryrunActive(new Error("x")), 1));
  ok(eOff.summary.includes("unavailable (Magneto API offline)"), "offline summary");
  const kept = m.buildLoadshedDryrunActiveView(m.stepLoadshedDryrunActive(shown(m, readFix(root, "01_idle_dryrun_boot")).state, m.catchLoadshedDryrunActive(new Error("x")), 2));
  ok(kept.kept === true && kept.summary.includes("kept (offline)") && kept.opacity === 0.65, "kept summary");
}

async function rowLSA8(root) {
  const m = await loadMod(root);
  const req = createRequire(path.join(root, "package.json"));
  const React = req("react");
  const { renderToStaticMarkup } = req("react-dom/server");
  const loaded = await importTranspiled(root, "app/sentinel-loadshed-active-disclosure.tsx");
  try {
    const View = loaded.mod.SentinelLoadshedActiveDisclosureView;
    const html = (view) => renderToStaticMarkup(React.createElement(View, { view }));
    const idle = html(shown(m, readFix(root, "01_idle_dryrun_boot")).view);
    ok(idle.includes("<details"), "details");
    ok(!/<details[^>]*\sopen[\s=>]/.test(idle), "collapsed by default");
    ok(idle.includes("Load-shed active (dry run)"), "summary prefix");
    ok(idle.includes("#e5e7eb") && idle.includes("#9ca3af") && idle.includes("#6b7280"), "greys");
    ok(!RED_AMBER.test(idle), "no red/amber in markup");
    ok(!/<button|<input|<form/i.test(idle), "no write controls");
    ok(!/dangerouslySetInnerHTML|innerHTML/.test(idle), "no raw HTML sinks");
    ok(/<dd[^>]*>\u2014<\/dd>/.test(idle), "null values render dash");
    const multi = html(shown(m, readFix(root, "04_multiple_active_raised")).view);
    const i3 = multi.indexOf(">k3</td>");
    const i5 = multi.indexOf(">k5</td>");
    const i7 = multi.indexOf(">k7</td>");
    ok(i3 >= 0 && i5 > i3 && i7 > i5, "active rows in shed order");
    const loading = html(m.buildLoadshedDryrunActiveView(m.createLoadshedDryrunActiveState()));
    ok(loading.includes("Load-shed active (dry run)"), "loading prefix");
  } finally {
    rmTranspiled(loaded);
  }
}

async function rowLSA9(root) {
  const m = await loadMod(root);
  const data = shown(m, readFix(root, "01_idle_dryrun_boot")).data;
  const views = [];
  const timers = [];
  const ctrl = m.createLoadshedDryrunActiveController({
    fetchFn: async () => ({ ok: true, data }),
    onView: (v) => views.push(v),
    setTimeoutFn: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    clearTimeoutFn: () => {},
  });
  await ctrl.start();
  ok(views.length >= 1 && views[views.length - 1].summary.includes("gate boot"), "mount fetch");
  want(timers[0].ms, 60000, "poll 60000");
  const hiddenDoc = { visibilityState: "hidden", hidden: true, addEventListener() {}, removeEventListener() {} };
  const hidTimers = [];
  const hid = m.createLoadshedDryrunActiveController({
    fetchFn: async () => ({ ok: true, data }),
    onView: () => {},
    doc: hiddenDoc,
    setTimeoutFn: (fn, ms) => { hidTimers.push({ fn, ms }); return hidTimers.length; },
    clearTimeoutFn: () => {},
  });
  await hid.start();
  want(hidTimers.length, 0, "no timer while hidden");

  let visHandler = null;
  const visDoc = {
    visibilityState: "hidden",
    hidden: true,
    addEventListener(t, fn) { if (t === "visibilitychange") visHandler = fn; },
    removeEventListener() {},
  };
  const visViews = [];
  const vis = m.createLoadshedDryrunActiveController({
    fetchFn: async () => ({ ok: true, data }),
    onView: (v) => visViews.push(v),
    doc: visDoc,
    setTimeoutFn: () => 1,
    clearTimeoutFn: () => {},
  });
  await vis.start();
  const before = visViews.length;
  visDoc.visibilityState = "visible";
  visDoc.hidden = false;
  visHandler();
  await new Promise((r) => setImmediate(r));
  ok(visViews.length > before, "immediate kick when visible");
  vis.stop();

  const slow = [];
  const seqViews = [];
  const seq = m.createLoadshedDryrunActiveController({
    fetchFn: () => new Promise((resolve) => { slow.push(resolve); }),
    onView: (v, s) => seqViews.push({ v, s }),
    setTimeoutFn: () => 1,
    clearTimeoutFn: () => {},
  });
  const first = seq.start();
  await new Promise((r) => setImmediate(r));
  seq.stop();
  const second = seq.start();
  await new Promise((r) => setImmediate(r));
  ok(slow.length >= 2, "restart starts second fetch");
  const other = shown(m, readFix(root, "03_single_active_raised")).data;
  slow[1]({ ok: true, data });
  await second;
  slow[0]({ ok: true, data: other });
  await first;
  const st = seq.getState();
  ok(st.data && st.data.gate === "boot" && st.data.active_n === 0, "stale success cannot replace newer data");
  seq.stop();
  ctrl.stop();
  hid.stop();
}

async function rowLSA10(root) {
  if (!fs.existsSync(path.join(root, "app/api/loadshed-dryrun-active/route.ts"))) throw new Error("app/api/loadshed-dryrun-active/route.ts missing");
  const src = readText(root, "app/api/loadshed-dryrun-active/route.ts");
  const code = codeOf(src);
  ok(/export const dynamic = "force-dynamic"/.test(src), "force-dynamic");
  ok(src.includes("Cache-Control") && src.includes("no-store"), "no-store");
  ok(/export async function GET\(/.test(code) && !/export (async )?function (POST|PUT|PATCH|DELETE)/.test(code), "GET only");
  ok(!/searchParams|req\.url|request\.url|\?/.test(codeOf(src).replace(/\/loadshed\/dryrun\/active/g, "")), "reads zero query params");
  ok(src.includes("fetchLoadshedDryrunActive()"), "calls fetcher");
}

async function rowLSA11(root) {
  const magSrc = readText(root, "lib/magneto.ts");
  ok(magSrc.includes('export const LOADSHED_DRYRUN_ACTIVE_PATH = "/loadshed/dryrun/active"'), "path constant");
  ok(magSrc.includes("export async function fetchLoadshedDryrunActive"), "fetcher present");
  const slice = magSrc.slice(magSrc.indexOf("export async function fetchLoadshedDryrunActive"));
  ok(slice.includes("bearerFetch(LOADSHED_DRYRUN_ACTIVE_PATH)"), "uses bearerFetch");
  ok(!slice.includes("LOADSHED_DRYRUN_ACTIVE_PATH +") && !slice.includes("?"), "no query on path");
  const fakeMod = await loadFake(root);
  const server = await fakeMod.listenFake("01_idle_dryrun_boot", 0, "127.0.0.1");
  const port = server.address().port;
  let mag = null, route = null;
  try {
    mag = await importTranspiled(root, "lib/magneto.ts");
    await withEnv(port, undefined, async () => {
      const before = server.hits;
      const r = await mag.mod.fetchLoadshedDryrunActive();
      want(r.kind, "token", "unset token kind");
      want(server.hits, before, "unset token no network");
    });
    await withEnv(port, DUMMY, async () => {
      for (const n of FIXTURES_200.concat(FIXTURES_401).concat(["no_table"])) {
        server.setMode(n);
        const r = await mag.mod.fetchLoadshedDryrunActive();
        if (n.startsWith("09_") || n.startsWith("10_")) {
          want(r.ok, false, n + " not ok");
          want(r.kind, "unauthorized", n + " unauthorized");
        } else {
          ok(r.ok === true, n + " ok");
          if (n === "no_table") want(r.data.gate, "no_table", "no_table gate");
          else want(r.data.active_n, readFix(root, n).active_n, n + " active_n");
        }
      }
      route = await importTranspiled(root, "app/api/loadshed-dryrun-active/route.ts", (s) => s.replace('from "@/lib/magneto"', "from " + JSON.stringify(pathToFileURL(mag.tmp).href)));
      server.setMode("01_idle_dryrun_boot");
      const stray = await route.mod.GET(new Request("http://localhost:3000/api/loadshed-dryrun-active?foo=bar"));
      want(stray.status, 200, "stray query 200");
      want(stray.headers.get("cache-control"), "no-store", "stray no-store");
    });
  } finally {
    rmTranspiled(route);
    rmTranspiled(mag);
    await new Promise((res) => server.close(res));
  }
}

function countWholeLines(page, line) {
  return page.split("\n").filter((l) => l === line).length;
}

function slotALiteral(page) {
  const lines = page.split("\n");
  let hits = 0;
  for (let i = 0; i <= lines.length - SLOT_A_LINES.length; i++) {
    let match = true;
    for (let j = 0; j < SLOT_A_LINES.length; j++) if (lines[i + j] !== SLOT_A_LINES[j]) match = false;
    if (match) hits += 1;
  }
  return hits;
}

async function rowLSA12(root) {
  const page = readText(root, "app/page.tsx");
  ok(page.split('import SentinelLoadshedActiveDisclosure from "./sentinel-loadshed-active-disclosure";').length === 2, "page imports the disclosure once");
  ok(page.split("<SentinelLoadshedActiveDisclosure />").length === 2, "mounted once");
  const group = page.indexOf('<MgGroup label="Sentinel"');
  const iMount = page.indexOf("<SentinelLoadshedActiveDisclosure />");
  const groupEnd = page.indexOf("</MgGroup>", group);
  ok(group >= 0 && iMount > group && iMount < groupEnd, "mount inside Sentinel group");
  want(slotALiteral(page), 1, "exact Slot A position (literal line comparison)");
  ok(STRICT_SLOT.test(page), "exact Slot A position (strict comment match)");
  ok(page.includes('title: "Magneto — v0.38.0"') && page.includes("Magneto — v0.38.0") && page.includes("web v0.38.0)"), "0.38.0 titles");
  ok(!page.includes("fetchLoadshedDryrunActive"), "page does not call the fetcher");
  const inputs = readText(root, "scripts/check-inputs.mjs");
  const loadshed = readText(root, "scripts/check-loadshed.mjs");
  const summary = readText(root, "scripts/check-loadshed-summary.mjs");
  ok(inputs.includes(EXT_INPUTS.source) || EXT_INPUTS.test(page), "extended inputs regex still matches");
  ok(EXT_INPUTS.test(page) && EXT_LOADSHED.test(page) && EXT_SUMMARY.test(page), "three extended Sentinel regexes still match");
  ok(inputs.includes("(?:<SentinelLoadshedActiveDisclosure \\/>\\s*)?"), "inputs regex extended");
  ok(loadshed.includes("(?:<SentinelLoadshedActiveDisclosure \\/>\\s*)?"), "loadshed regex extended");
  ok(summary.includes("(?:<SentinelLoadshedActiveDisclosure \\/>\\s*)?"), "summary regex extended");
}

async function rowLSA13(root) {
  want(sha256File(root, "app/auto-refresh.tsx"), "d0bd6da98fd68425edea5289218c74a1fcc92878513f3ac442bc769b059f7640", "auto-refresh frozen");
  want(sha256File(root, "app/sentinel-loadshed-table-disclosure.tsx"), "7d2de4b2c9146f8550d0b610f73b7d2c399361c1ff42755c505356633a7cece6", "table disclosure frozen");
  want(sha256File(root, "lib/loadshed-dryrun-table.mjs"), "9e2f2c4f4a95c40dc2d0ee9ea8c1005db9377eec8c87bad358aff003f3892b70", "table lib frozen");
  want(sha256File(root, "app/mystique-energy-pending-disclosure.tsx"), "02b47d74d03b21e24e6c615d2187eab27cb51e9623cb83635d33a33f1ab09402", "mystique disclosure frozen");
  want(sha256File(root, "lib/mystique-energy-pending.mjs"), "2b14b98be43b019f2b1d10a8bcca197ef0cf467e67a0a63344bfb8a4f6ab8f26", "mystique lib frozen");
  const comp = readText(root, "app/sentinel-loadshed-active-disclosure.tsx");
  const lib = readText(root, "lib/loadshed-dryrun-active.mjs");
  ok(!/AutoRefresh|auto-refresh|12_?000|magneto-refresh/.test(codeOf(comp) + codeOf(lib)), "no hook into 12s chain");
}

async function rowLSA14(root) {
  let pkg;
  try { pkg = JSON.parse(readText(root, "package.json")); }
  catch { throw new Error("package.json"); }
  if (pkg.version !== "0.38.0") throw new Error("package.json");
  const lock = JSON.parse(readText(root, "package-lock.json"));
  want(lock.version + "|" + lock.packages[""].version, "0.38.0|0.38.0", "lock");
  want(JSON.stringify(pkg.dependencies), JSON.stringify({ next: "^15.0.0", react: "^19.0.0", "react-dom": "^19.0.0" }), "deps");
  const readme = readText(root, "README.md");
  ok(readme.includes("## v1.138"), "readme v1.138");
  ok(readme.includes("Package **0.38.0**"), "Package 0.38.0");
  ok(readme.includes("Package **0.35.0**"), "historical Package 0.35.0 kept");
  ok(fs.existsSync(path.join(root, "loadshed-dryrun-active-modules.d.ts")), "loadshed-dryrun-active-modules.d.ts present");
}

async function rowLSA15(root) {
  const fake = readText(root, "scripts/fake-magneto-api-v1138.mjs");
  ok(fake.includes("127.0.0.1") && fake.includes("8765") && !RFC1918.test(fake), "fake binds loopback");
  ok(fake.includes(DUMMY), "dummy token");
  ok(fake.includes("LOADSHED_ACTIVE_NO_TABLE_REFERENCE"), "exports no_table constant");
  ok(fake.includes("no_table"), "serves no_table");
  for (const n of FIXTURES_200.concat(FIXTURES_401)) ok(fake.includes(n), "mode " + n);
  ok(!/MAGNETO_API_TOKEN\s*=\s*["'][^"']+["']/.test(fake), "no real token assignment");
}

async function rowLSA16(root) {
  const ci = readText(root, ".github/workflows/ci.yml");
  const lines = ci.split("\n").map((l) => l.trim());
  ok(lines.includes("- run: node scripts/check-loadshed-dryrun-active.mjs"), "plain step");
  ok(lines.includes("- run: TZ=America/Los_Angeles node scripts/check-loadshed-dryrun-active.mjs"), "TZ step");
  ok(ci.includes("- name: LSA1 LSA10 LSA12 LSA14 must fail on cc5f2d65 (fail-on-main)"), "fail-on-main step");
  ok(ci.includes("LSA_BASE: cc5f2d65320bcda0eccb70ec51586ae48bc7a228"), "fail-on-main pin");
  const iPost = lines.indexOf("- run: node scripts/check-loadshed-dryrun-active.mjs --post-build");
  ok(iPost > lines.indexOf("- run: npm run build"), "--post-build after the build");
}

async function rowLSA17(root) {
  const added = [
    "lib/loadshed-dryrun-active.mjs", "loadshed-dryrun-active-modules.d.ts", "app/sentinel-loadshed-active-disclosure.tsx",
    "app/api/loadshed-dryrun-active/route.ts", "scripts/check-loadshed-dryrun-active.mjs", "scripts/fake-magneto-api-v1138.mjs",
    "scripts/fixtures/loadshed-dryrun-active-bodies/PROVENANCE.tsv",
  ];
  for (const n of FIXTURES_200.concat(FIXTURES_401)) added.push("scripts/fixtures/loadshed-dryrun-active-bodies/" + n + ".json");
  const modified = ["app/page.tsx", "lib/magneto.ts", "package.json", "package-lock.json", "README.md", ".github/workflows/ci.yml"];
  for (const rel of added.concat(modified)) {
    const buf = fs.readFileSync(path.join(root, rel));
    ok(!buf.includes(0x0d), rel + " CR=0");
  }
  for (const rel of added) {
    const t = fs.readFileSync(path.join(root, rel), "utf8");
    ok(!RFC1918.test(t), rel + " RFC1918=0");
    ok(!t.includes(LEGACY), rel + " legacy-name=0");
    ok(!t.includes(DUMMY) || rel.includes("fake-magneto") || rel.includes("check-loadshed-dryrun-active"), rel + " no token strings");
  }
  const appFiles = [];
  (function walk(d) {
    const full = path.join(root, d);
    if (!fs.existsSync(full)) return;
    for (const e of fs.readdirSync(full, { withFileTypes: true })) {
      const rel = path.join(d, e.name);
      if (e.isDirectory()) walk(rel);
      else if (/\.(tsx?|mjs|js)$/.test(e.name)) appFiles.push(rel);
    }
  })("app");
  const libFiles = fs.readdirSync(path.join(root, "lib")).filter((f) => /\.(tsx?|mjs|js)$/.test(f)).map((f) => "lib/" + f);
  ok(![...appFiles, ...libFiles].some((f) => readText(root, f).includes('"' + TOPIC_PREFIX) || readText(root, f).includes("'" + TOPIC_PREFIX) || readText(root, f).includes("`" + TOPIC_PREFIX)), "L7 no topic prefix in app or lib");
}

async function rowLSA18(root) {
  const r = spawnSync(process.execPath, [path.join(root, "node_modules/typescript/bin/tsc"), "--noEmit"], { cwd: root, encoding: "utf8" });
  ok(r.status === 0, "tsc --noEmit: " + ((r.stdout || "") + (r.stderr || "")).slice(0, 180));
}

function sha256Committed(root, rel) {
  const r = spawnSync("git", ["-C", root, "show", "HEAD:" + rel], { encoding: "buffer" });
  if (r.status !== 0) throw new Error(rel + " git show failed");
  return crypto.createHash("sha256").update(r.stdout).digest("hex");
}

async function rowLSA19(root) {
  const names = Object.keys(FROZEN);
  want(names.length, 471, "471 frozen non-screenshot files");
  for (const [rel, pin] of Object.entries(FROZEN)) {
    if (POST_BUILD && rel === "next-env.d.ts") {
      want(sha256Committed(root, rel), pin, rel + " committed sha256");
      continue;
    }
    want(sha256File(root, rel), pin, rel + " sha256");
  }
  if (!POST_BUILD) want(sha256File(root, "next-env.d.ts"), NEXT_ENV_SHA, "next-env sha");
  const shots = [];
  const walk = (d, rel) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      const r = rel + "/" + e.name;
      if (e.isDirectory()) walk(p, r);
      else if (e.name.endsWith(".png")) shots.push(r);
    }
  };
  walk(path.join(root, "docs/shots"), "docs/shots");
  shots.sort();
  want(shots.length, 87, "87 screenshots");
  let listing = "";
  for (const rel of shots) listing += sha256File(root, rel) + "  " + rel + "\n";
  want(crypto.createHash("sha256").update(listing).digest("hex"), SHOTS_AGG, "screenshot aggregate");
}

async function smokeBuilt(root) {
  const fakeMod = await loadFake(root);
  const fake = await fakeMod.listenFake("01_idle_dryrun_boot", 0, "127.0.0.1");
  const port = 34638;
  const child = spawn(process.execPath, [path.join(root, "node_modules/next/dist/bin/next"), "start", "-H", "127.0.0.1", "-p", String(port)], {
    cwd: root,
    env: { ...process.env, MAGNETO_API_BASE_URL: "http://127.0.0.1:" + fake.address().port, MAGNETO_API_TOKEN: DUMMY },
    stdio: ["ignore", "pipe", "pipe"],
  });
  const waitUp = async () => {
    for (let i = 0; i < 50; i++) {
      try {
        const r = await fetch("http://127.0.0.1:" + port + PROXY);
        if (r.status === 200) return;
      } catch {}
      await new Promise((res) => setTimeout(res, 200));
    }
    throw new Error("built server did not start");
  };
  try {
    await waitUp();
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      const r = await fetch("http://127.0.0.1:" + port + PROXY, { method });
      want(r.status, 405, method + " 405");
    }
    for (const n of FIXTURES_200.concat(FIXTURES_401).concat(["no_table"])) {
      fake.setMode(n);
      const got = await fetch("http://127.0.0.1:" + port + PROXY);
      want(got.status, 200, n + " built GET");
      want(got.headers.get("cache-control"), "no-store", n + " built no-store");
      const body = await got.json();
      if (n.startsWith("09_") || n.startsWith("10_")) ok(body.ok === false && body.kind === "unauthorized", n + " envelope");
      else ok(body.ok === true && body.data && (n === "no_table" ? body.data.gate === "no_table" : body.data.active_n === readFix(root, n).active_n), n + " envelope");
    }
    fake.setMode("01_idle_dryrun_boot");
    const stray = await fetch("http://127.0.0.1:" + port + PROXY + "?foo=bar");
    want(stray.status, 200, "stray query 200");
    want(stray.headers.get("cache-control"), "no-store", "stray no-store");
  } finally {
    child.kill("SIGTERM");
    await new Promise((res) => setTimeout(res, 300));
    await new Promise((res) => fake.close(res));
  }
}

async function rowLSA20(root) {
  if (!POST_BUILD) return "skip";
  const st = path.join(root, ".next", "static");
  ok(fs.existsSync(st), "--post-build needs .next/static (run npm run build first)");
  const files = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else files.push(p); } };
  walk(st);
  let saw = false;
  for (const p of files) {
    const t = fs.readFileSync(p, "utf8");
    ok(!t.includes(DUMMY) && !t.includes("MAGNETO_API_TOKEN="), "leak in " + path.relative(root, p));
    ok(!t.includes(UPSTREAM), "upstream path leak in " + path.relative(root, p));
    if (t.includes("Load-shed active (dry run)")) saw = true;
  }
  ok(saw, "the disclosure is in the client bundle");
  want(sha256Committed(root, "next-env.d.ts"), NEXT_ENV_SHA, "HEAD next-env.d.ts sha256");
  const routes = fs.readFileSync(path.join(root, ".next", "app-path-routes-manifest.json"), "utf8");
  ok(routes.includes("/api/loadshed-dryrun-active"), "built route present");
  await smokeBuilt(root);
}

const ROWS = { LSA1: rowLSA1, LSA2: rowLSA2, LSA3: rowLSA3, LSA4: rowLSA4, LSA5: rowLSA5, LSA6: rowLSA6, LSA7: rowLSA7, LSA8: rowLSA8, LSA9: rowLSA9,
  LSA10: rowLSA10, LSA11: rowLSA11, LSA12: rowLSA12, LSA13: rowLSA13, LSA14: rowLSA14, LSA15: rowLSA15, LSA16: rowLSA16, LSA17: rowLSA17, LSA18: rowLSA18, LSA19: rowLSA19, LSA20: rowLSA20 };

async function run(root, ids) {
  let passed = 0, failed = 0, skipped = 0;
  for (const id of ids) {
    try {
      const r = await ROWS[id](root);
      if (r === "skip") { skipped += 1; console.log(id + " SKIP"); }
      else { passed += 1; console.log(id + " PASS"); }
    } catch (e) {
      failed += 1;
      const msg = String(e && e.message ? e.message : e).split(DUMMY).join("<dummy>").split("\n")[0].slice(0, 220);
      console.log(id + " FAIL " + msg);
    }
  }
  return { passed, failed, skipped };
}

async function runMutants(root) {
  const mutants = [
    ["M1", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("var LOADSHED_ACTIVE_POLL_MS = 60000;", "var LOADSHED_ACTIVE_POLL_MS = 5000;"), ["LSA1", "LSA9"]],
    ["M2", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("if (raw.schema_version !== 1) return fail();", "if (false && raw.schema_version !== 1) return fail();"), ["LSA4"]],
    ["M3", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("if (got.length !== keys.length) return false;", "if (got.length < keys.length) return false;"), ["LSA4"]],
    ["M4", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("if (got.length !== keys.length) return false;", "if (got.length > keys.length) return false;").replace("for (var i = 0; i < keys.length; i++) if (!(keys[i] in v)) return false;", "for (var i = 0; i < keys.length; i++) if (false && !(keys[i] in v)) return false;"), ["LSA4"]],
    ["M5", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("function normalizeEntry(row) {\n  if (!exactKeys(row, ENTRY_KEYS)) return null;", "function normalizeEntry(row) {\n  if (!obj(row)) return null;"), ["LSA4"]],
    ["M6", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("if (raw.dryrun !== true) return fail();", "if (false && raw.dryrun !== true) return fail();"), ["LSA4"]],
    ["M7", "lib/loadshed-dryrun-active.mjs", (s) => s.replace('var BLOCKER_ORDER = ["gate", "raised", "clear_run", "restore_cooldown", "settle", "min_off"];', 'var BLOCKER_ORDER = ["gate", "raised", "clear_run", "restore_cooldown", "settle", "min_off", "sideways"];'), ["LSA4"]],
    ["M8", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("if (!(at > prev)) return false;", "if (false && !(at > prev)) return false;"), ["LSA4"]],
    ["M9", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("if (exclusive > 1) return false;", "if (false && exclusive > 1) return false;"), ["LSA4"]],
    ["M10", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("if (raw.restore_ready !== wantReady) return fail();", "if (false && raw.restore_ready !== wantReady) return fail();"), ["LSA4"]],
    ["M11", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("} else if (raw.next_restore_k !== active[active.length - 1].k) {\n    return fail();\n  }", "} else if (false && raw.next_restore_k !== active[active.length - 1].k) {\n    return fail();\n  }"), ["LSA4"]],
    ["M12", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("if (hasMinOff !== tailMinOff) return fail();", "if (false && hasMinOff !== tailMinOff) return fail();"), ["LSA4"]],
    ["M13", "lib/loadshed-dryrun-active.mjs", (s) => s.replace('if (raw.mode !== "dryrun") {', 'if (false && raw.mode !== "dryrun") {'), ["LSA4"]],
    ["M14", "lib/loadshed-dryrun-active.mjs", (s) => s.replace('if (status === 401 || status === 403) {\n    return { ok: false, kind: "unauthorized", detail: detailOf(body) || UNAUTH_FALLBACK };\n  }', 'if (status === 401 || status === 403) {\n    return { ok: false, kind: "offline", detail: OFFLINE };\n  }'), ["LSA5"]],
    ["M15", "lib/loadshed-dryrun-active.mjs", (s) => s.replace('if (status === 500) return { ok: false, kind: "token", detail: TOKEN_UNSET };', 'if (status === 500) return { ok: false, kind: "offline", detail: OFFLINE };'), ["LSA5"]],
    ["M16", "lib/loadshed-dryrun-active.mjs", (s) => s.replace('if (status === 404) return { ok: false, kind: "notfound", detail: NOTFOUND };', 'if (status === 404) return { ok: false, kind: "offline", detail: OFFLINE };'), ["LSA5"]],
    ["M17", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("if (p.data !== null) {\n    return { data: p.data, err: { kind: kind, detail: detail }, kept: true, updatedAt: p.updatedAt, seen: true };\n  }", "if (false && p.data !== null) {\n    return { data: p.data, err: { kind: kind, detail: detail }, kept: true, updatedAt: p.updatedAt, seen: true };\n  }"), ["LSA6"]],
    ["M18", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("return { data: input.data, err: null, kept: false, updatedAt: t, seen: true };", "return { data: input.data, err: null, kept: true, updatedAt: t, seen: true };"), ["LSA6"]],
    ["M19", "lib/loadshed-dryrun-active.mjs", (s) => s.replace('if (d.restore_blockers.length) text += SEP + "blocked: " + d.restore_blockers.join(", ");', 'if (false && d.restore_blockers.length) text += SEP + "blocked: " + d.restore_blockers.join(", ");'), ["LSA7"]],
    ["M20", "lib/loadshed-dryrun-active.mjs", (s) => s.replace('if (d.held_reason !== null) text += SEP + "held: " + d.held_reason;', 'if (false && d.held_reason !== null) text += SEP + "held: " + d.held_reason;'), ["LSA7"]],
    ["M21", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("if (id !== seq || stopped) return;", "if (stopped) return;"), ["LSA9"]],
    ["M22", "lib/loadshed-dryrun-active.mjs", (s) => s.replace("if (stopped || hidden()) return;\n    timer = setT(async function () {\n      if (stopped || hidden()) return;", "if (stopped) return;\n    timer = setT(async function () {\n      if (stopped) return;"), ["LSA9"]],
    ["M23", "lib/loadshed-dryrun-active.mjs", (s) => s.replace('var C_PRIMARY = "#e5e7eb";', 'var C_PRIMARY = "#ef4444";'), ["LSA1", "LSA8"]],
    ["M24", "app/sentinel-loadshed-active-disclosure.tsx", (s) => s.replace('data-loadshed-dryrun-active="1"', 'data-loadshed-dryrun-active="1"\n      open={true}'), ["LSA8"]],
    ["M25", "app/sentinel-loadshed-active-disclosure.tsx", (s) => s.replace("<p style={footS}>{view.footer}</p>", "<button type=\"button\">x</button><p style={footS}>{view.footer}</p>"), ["LSA8"]],
    ["M26", "app/sentinel-loadshed-active-disclosure.tsx", (s) => s.replace('{row.value == null || row.value === "" || row.value === DASH ? DASH : row.value}', '{row.value == null || row.value === "" || row.value === DASH ? "" : row.value}'), ["LSA8"]],
    ["M27", "app/api/loadshed-dryrun-active/route.ts", (s) => s.replace('export const dynamic = "force-dynamic";\n', ""), ["LSA10"]],
    ["M28", "app/api/loadshed-dryrun-active/route.ts", (s) => s.replace('const NO_STORE = { "Cache-Control": "no-store" };', "const NO_STORE = {};"), ["LSA10"]],
    ["M29", "app/api/loadshed-dryrun-active/route.ts", (s) => s.replace("export async function GET() {", "export async function GET() {\n  return Response.json({ ok: false });\n}\nexport async function POST() {"), ["LSA10"]],
    ["M30", "lib/magneto.ts", (s) => s.replace('export const LOADSHED_DRYRUN_ACTIVE_PATH = "/loadshed/dryrun/active";', 'export const LOADSHED_DRYRUN_ACTIVE_PATH = "/loadshed/dryrun/active?x=1";'), ["LSA11"]],
    ["M31", "app/page.tsx", (s) => s.replace("      {/* v1.132: read-only load-shed DRY-RUN priority table disclosure \u2014 own 60 s chain; display only */}\n      <SentinelLoadshedTableDisclosure />\n      {/* v1.138: read-only load-shed DRY-RUN active would-shed disclosure \u2014 own 60 s chain; display only */}\n      <SentinelLoadshedActiveDisclosure />\n      {/* v1.144: read-only load-shed DRY-RUN trigger progress disclosure \u2014 own 10 s chain; display only */}\n      <SentinelLoadshedTriggerDisclosure />\n      <div className=\"mg-grid\">", "      {/* v1.138: read-only load-shed DRY-RUN active would-shed disclosure \u2014 own 60 s chain; display only */}\n      <SentinelLoadshedActiveDisclosure />\n      {/* v1.132: read-only load-shed DRY-RUN priority table disclosure \u2014 own 60 s chain; display only */}\n      <SentinelLoadshedTableDisclosure />\n      {/* v1.144: read-only load-shed DRY-RUN trigger progress disclosure \u2014 own 10 s chain; display only */}\n      <SentinelLoadshedTriggerDisclosure />\n      <div className=\"mg-grid\">"), ["LSA12"]],
  ];
  let killed = 0;
  const seen = new Set();
  for (const [id, rel, mut, killers] of mutants) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lsam-" + id + "-"));
    const copy = (from, to) => {
      fs.mkdirSync(to, { recursive: true });
      for (const e of fs.readdirSync(from, { withFileTypes: true })) {
        if (e.name === "node_modules" || e.name === ".next" || e.name === ".git") continue;
        const a = path.join(from, e.name), b = path.join(to, e.name);
        if (e.isDirectory()) copy(a, b);
        else fs.copyFileSync(a, b);
      }
    };
    copy(root, dir);
    fs.symlinkSync(path.join(root, "node_modules"), path.join(dir, "node_modules"));
    const src = fs.readFileSync(path.join(dir, rel), "utf8");
    const next = mut(src);
    const sig = rel + "\n" + next;
    if (next === src) {
      console.log(id + " SURVIVED mutation did not apply");
      fs.rmSync(dir, { recursive: true, force: true });
      continue;
    }
    if (seen.has(sig)) {
      console.log(id + " SURVIVED duplicate mutant");
      fs.rmSync(dir, { recursive: true, force: true });
      continue;
    }
    seen.add(sig);
    fs.writeFileSync(path.join(dir, rel), next);
    const r = spawnSync(process.execPath, [path.join(root, "scripts/check-loadshed-dryrun-active.mjs"), "--root=" + dir], { encoding: "utf8" });
    const out = (r.stdout || "") + (r.stderr || "");
    const failed = r.status !== 0;
    const lsa19 = spawnSync(process.execPath, [path.join(root, "scripts/check-loadshed-dryrun-active.mjs"), "--root=" + dir, "--only=LSA19"], { encoding: "utf8" });
    const killerFail = killers.some((k) => out.includes(k + " FAIL"));
    if (failed && killerFail && lsa19.status === 0) { killed += 1; console.log(id + " KILLED"); }
    else console.log(id + " SURVIVED" + (lsa19.status !== 0 ? " vacuous LSA19" : "") + (!killerFail ? " killer missed" : "") + " :: " + out.split("\n").filter((l) => /FAIL/.test(l)).slice(0, 4).join(" | "));
    fs.rmSync(dir, { recursive: true, force: true });
  }
  console.log("mutants: " + killed + "/31 killed");
  return killed === 31;
}

const rootArg = process.argv.find((a) => a.startsWith("--root="));
const only = process.argv.find((a) => a.startsWith("--only="));
const failOnMain = process.argv.includes("--fail-on-main");
const mutants = process.argv.includes("--mutants");
if (failOnMain && !rootArg) { console.log("FAIL-ON-MAIN STOP --fail-on-main requires --root=<absolute pre-slice tree>"); process.exit(1); }
const root = rootArg ? rootArg.slice("--root=".length) : rootHere;
if (!path.isAbsolute(root)) { console.log("STOP --root must be absolute"); process.exit(1); }
if (mutants) {
  const okm = await runMutants(root);
  process.exit(okm ? 0 : 1);
}
const ids = only ? [only.slice("--only=".length)] : failOnMain ? FAIL_ON_MAIN_ROWS : rootArg ? BASE_ROWS : HEAD_ROWS;
const res = await run(root, ids);
const total = res.passed + res.failed;
const tag = failOnMain ? "--fail-on-main" : rootArg ? "--root" : "";
console.log("check-loadshed-dryrun-active" + (tag ? " " + tag : "") + ": " + res.passed + "/" + total + " PASS" + (res.skipped ? ", LSA20 SKIP" : ""));
process.exit(res.failed ? 1 : 0);
