#!/usr/bin/env node
/**
 * v1.25: generate the shared near-limit golden from the REAL web lib/nearlimit.mjs (unchanged since
 * e64db7f). Each sequence is a list of polls (stepNear inputs); expected = state + banner/card text
 * after every poll. The same JSON is committed to magneto-desktop and checked against src/nearlimit.js.
 * Usage: node scripts/gen-nearlimit-card-golden.mjs > scripts/fixtures/nearlimit-card-golden.json
 */
import fs from "node:fs";
import crypto from "node:crypto";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "lib/nearlimit.mjs");
const M = await import(pathToFileURL(src).href);
const T0 = 1_760_000_000;
const run = (t0, dur, w, dt = 2) => { const o = []; for (let t = 0; t <= dur + 1e-9; t += dt) o.push([Math.round((t0 + t) * 10) / 10, w]); return o; };
const ser = (t0, ts, w) => ts.map((t) => [t0 + t, w]);
const poll = (samples, extra = {}) => ({ power_ok: true, now_w: samples.length ? samples[samples.length - 1][1] : null, samples, v_ok: false, voltage_v: null, i_ok: false, current_a: null, ...extra });
const up = run(T0, 12, 3300);
const SEQ = {
  raise_at_10s: [poll(ser(T0, [0, 2, 4, 6, 8, 10], 3200))],
  no_raise_at_9_9s: [poll(ser(T0, [0, 2, 4, 6, 8, 9.9], 3200))],
  exact_3105_raises: [poll(run(T0, 10, 3105))],
  w_3104_never_raises: [poll(run(T0, 30, 3104))],
  gap_7s_no_raise: [poll(ser(T0, [0, 2, 9, 11, 13, 15, 17], 3300))],
  latched_at_2900: [poll([...up, ...run(T0 + 14, 40, 2900)])],
  latched_past_window: [poll([...up, ...run(T0 + 14, 20, 2900)]), poll(run(T0 + 40, 90, 2900)), poll(run(T0 + 50, 90, 2900))],
  exact_2760_stays_latched: [poll([...up, ...run(T0 + 14, 80, 2760)])],
  below_2760_58s_still_raised: [poll([...up, ...run(T0 + 14, 58, 2700)])],
  below_2760_60s_clears: [poll([...up, ...run(T0 + 14, 60, 2700)])],
  held_min_text: [poll(run(T0, 80, 3260))],
  va_two_polls: [0, 1].map(() => poll(run(T0, 14, 2500), { v_ok: true, voltage_v: 230, i_ok: true, current_a: 13.6 })),
  stale_clears: [poll(run(T0, 14, 3260)), poll(run(T0, 14, 3260), { power_ok: false })],
};
const out = {
  _source: "magneto-web e64db7f lib/nearlimit.mjs (real stepNear + buildNearTokens; GEN v1.25)",
  nearlimit_mjs_sha256: crypto.createHash("sha256").update(fs.readFileSync(src)).digest("hex"),
  constants: { CONTRACTED_VA: M.CONTRACTED_VA, WARN_W: M.WARN_W, CLEAR_W: M.CLEAR_W, HOLD_S: M.HOLD_S, CLEAR_HOLD_S: M.CLEAR_HOLD_S, MAX_GAP_S: M.MAX_GAP_S, S_RAISE_POLLS: M.S_RAISE_POLLS },
  sequences: Object.entries(SEQ).map(([name, polls]) => {
    let st = null;
    return { name, polls: polls.map((input) => { st = M.stepNear(st, input); return { input, expect: { raised: st.raised, by: st.by, text: M.buildNearTokens(st).map((t) => t.text).join("") } }; }) };
  }),
};
process.stdout.write(JSON.stringify(out, null, 1) + "\n");
