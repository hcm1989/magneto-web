# v1.81 prove steps (Helder runs; one stage per message; STOP is fail-closed)

Web only. Nothing is deployed, applied or restarted on Magneto. No command touches `192.168.68.109`. The live card on the Pi keeps whatever build Helder last deployed until he deploys a merged release himself, in a later item.

Loopback only: `127.0.0.1:8765` (the v1.81 fake) and `127.0.0.1:3001` (next dev). Only the dummy token `dummy-v181-not-a-token`, typed into a SecureString and cleared in `finally`. No block reads, creates or prints `.env` or `.env.local`. Blocks only test that env file names are absent.

The PowerShell 5.1 blocks live outside this repo, in `blocks-r1.4/` (`SHA256SUMS` sha256 `6ceb5a8c122bc94e3ce63c52a009aa9c9fc33e44c91bb8382e651c37340a3304`; only P6F, P6P, P6L and P7 differ from `blocks-r1.3/`). They are not committed here. Each block is one paste, one `. { … }` scriptblock. A failure prints `STOP [Pn] …` and does not `exit`. This file is the operator list from paper r1.1 §7.3, updated for blocks r1.4.

Shots folder: `%USERPROFILE%\Pictures\magneto-v181\`

Ten shots, each present, non-empty, and ten distinct SHA256 values: `ok.png`, `fresh.png`, `disabled.png`, `failed.png`, `recovered.png`, `hostile.png`, `unauth.png`, `kept.png`, `down.png`, `bad.png`. They are not committed.

Paper r1.1. Q1–Q10 keep the defaults: category only, drop on 401, Health group after the leaf-age card, 30 s poll, muted age note, version 0.19.0, disabled line does not name a variable, no desktop twin, the card does not feed the Health summary, fake API and fixtures are committed and are not in CI.

Base: magneto-web main `8230a63b748aaf56bf066505a2b48f5803f267f2`. Proved head `PR_HEAD` `52403708a407d648a5fa568d8876a89caefad69c`, tree `fb1acdd25522495bb05cbd1bb84a01a089addf82` (pinned in P1). Package `0.19.0`.

## Em dash allow-list (Teca, folded into the check)

Any scan that allow-lists the three fixed strings containing `MAGNETO_API_TOKEN` must accept the loadshed string `unavailable (unauthorized — check MAGNETO_API_TOKEN)` with the raw U+2014 em dash and with the escaped spellings `\u2014` and `\u{2014}`. `scripts/check-state-persist.mjs` SP12 does that. A minifier that escapes the character must not cause a false STOP. The other two strings are `unauthorized (check MAGNETO_API_TOKEN)` and `MAGNETO_API_TOKEN is not set`. Any other occurrence of the name is a stray.

## Blocks

| Block | Window | What it does | OK line |
|---|---|---|---|
| P0 | A | Read-only pins of `D:\JetBrains\RiderProjects\magneto-web`. Writes `%TEMP%\magneto-v181-evidence\p0.txt` once. | `[P0] OK written once …` |
| P0R | A | Read-only re-arm. Goes first in any new window; P0 is never pasted twice. Re-reads `p0.txt`, checks it against the live main clone and sets the window's pins. P1 STOPs without it: `STOP [P1] P0/P0R not OK in this window (paste P0R first)` (blocks-r1.4/P1.ps1:20). | `[P0R] OK p0.txt matches the live main clone ...` |
| P1 | A | Re-checks P0, `git pull --ff-only origin main`, STOP unless main is `8230a63b`, fetches `PR_HEAD`, checks tree, merge-base and the 55-entry file list below. | `[P1] OK main=8230a63b after pull; …` |
| P2 | A | LF worktree `D:\JetBrains\RiderProjects\magneto-web-v181-pr` at `PR_HEAD`. No env file name. | `[P2] OK … LF only, clean, env names=0` |
| P3 | A | `npm ci` in the worktree. Worktree still clean. | `[P3] OK` |
| P4 | A | The CI checks, `check-state-persist.mjs --base` (`BASE-FAIL OK`), `npm run typecheck`. | `[P4] OK 43 checks + base + typecheck` |
| P5 | A | Dummy token via SecureString, base URL `127.0.0.1:8765`, `npm run build`, leak scan. Gate `V5OK <head>`. | `[P5] OK leak=0 gate=…` |
| P6F | B | Fake API. STOP if `%TEMP%\magneto-v181-mode.txt` is left over or 8765 already listens. Asks for the mode with `Read-Host` (exactly one of the 14 modes, case-sensitive), writes `MODE <mode>` to the mode file (UTF-8, no BOM, no newline), removes it in `finally`. To switch modes: Ctrl+C, paste P6F again. | `[P6F] shell pid=... mode=... mode file written ...` |
| P6D | C | Dev server on `127.0.0.1:3001`. | Next "Ready" |
| P6L | A | Every listener on 8765 and 3001 is `127.0.0.1`. The PIDs it prints are the node listeners, not the shell PIDs P6F and P6D print. | `[P6L] OK …` |
| P6P | A | Reads the mode from the mode file (STOP if missing or malformed), needs a `127.0.0.1:8765` listener and the P5 gate, probes the proxy and checks the per-mode marker. No token value, no variable name in the body, no path. | `[P6P] proxy OK mode=…` |
| P7 | A | Before P7, Helder saves the 10 shots by hand into the shots folder; no block saves them. Clears env vars, the gate and the mode file. Main clone still `8230a63b` and equal to the P0 pins. 8765 and 3001 free (STOP, never kills). 10 distinct shots. Worktree kept. | `[P7] OK …` |

P5 sets `MAGNETO_API_BASE_URL=http://127.0.0.1:8765` itself and removes it in `finally`. The leak scan is: dummy token value in `.next/static`, `.next/server` and the build log = 0; `192.168.68.109` and `/state/persist` in `.next/static` = 0; `MAGNETO_API_TOKEN` in `.next/static` only inside the three fixed strings above (all three em-dash spellings). `.next/server` is not scanned for the name or the LAN IP.

P5 pins (`blocks-r1.4/P5.ps1`, sha256 `5a4ed1bbe9fa528f0b1164b885c8016b8851f9bc219c7eacf817d135446ba857`): the typed token must hash to `5AF7FCAC71F8CFBE094C49C0E262D74DB60292CC65EC676E57ADF55959234973` (SHA256 of `dummy-v181-not-a-token`; pin P5.ps1:1, compared P5.ps1:9), else STOP and nothing is built; worktree `D:\JetBrains\RiderProjects\magneto-web-v181-pr` (P5.ps1:1); base URL `http://127.0.0.1:8765` (P5.ps1:9); P4 OK in the same window and no env file name in the worktree (P5.ps1:4, P5.ps1:6); gate `%TEMP%\magneto-v181-gate.txt` (P5.ps1:1) removed first (P5.ps1:5) and written as `V5OK <PR_HEAD>` only on OK (P5.ps1:23).

M1 is Helder's own loop after he merges. Bots never run it.

## What each shot must show

Browser `http://127.0.0.1:3001`, Health group open. For each shot, type the mode into P6F in window B, then paste P6P in window A before the shot.

| Shot | Fake mode | Card |
|---|---|---|
| `ok` | `ok` | green `on`, counts, `kB` / `MB`, `Last error: none` |
| `fresh` | `fresh` | `ok`, `none` rows, "no write yet this run" |
| `disabled` | `disabled` | grey `off`, the information line, no counters |
| `failed` | `failed` | amber "last write failed", `Last error: permission denied` |
| `recovered` | `recovered` | green, `Last error: none`, "recovered: last write ok", `3 failed since API start` |
| `hostile` | `hostile` | amber, `Last error: other error`, no path |
| `unauth` | `401` after `ok` | unauthorized text at once, previous numbers gone |
| `kept` | from `ok`, Ctrl+C the fake, wait at most 30 s | dimmed card, footer with last good and an age |
| `down` | wait more than 90 s more | error only |
| `bad` | `badkind` | "state saving unavailable (bad payload)" |

`slow` is accepted by P6F but is not run and has no shot. At `52403708` it would only hit the 404 marker (see F9 below).

`missing`, `404`, `500`, `503` and `badjson` were probe-only (box sims), had no shot, and were not run on Windows.

## F9 (5 s timeout): NOT PROVEN end-to-end at 52403708

The proxy's 5 s timeout (`TOTAL_TIMEOUT_MS = 5000`, lib/magneto.ts:210) is unit-tested only (scripts/check-state-persist.mjs:365, :416-422). The fake cannot exercise it at `52403708`: `bodyFor` in `scripts/fake-magneto-api-v181.mjs` (blob `ac0d13587ed80bd920062041fef6148524ac077d`) has no `slow` case (:65-75) and returns `null`, so the 404 at :122 is sent before the 6 s delay at :123-126 is reached. The proxy maps that 404 to `state saving needs magneto-api 0.119.0` (lib/magneto.ts:1205, lib/state-persist.mjs:22), which is the marker P6P expects for `slow`. Fixing the fake is a separate item.

## Run record, 30 Nov 2026: relayed per Benje (agent-reported; not verified from Helder's machine)

No screenshots are in the repo.

- Blocks r1.3: P0R through P5, then P6F, P6D, P6L and P6P in mode `ok`, plus the `ok` shot.
- Blocks r1.4, in this order: `fresh`, `disabled`, `failed`, `recovered`, `hostile`, `401`, `badkind`, `ok` again, `kept`, `down`. For the 8 fake modes (`ok`, `fresh`, `disabled`, `failed`, `recovered`, `hostile`, `401`, `badkind`) the evidence was the P6F mode line, P6L OK, and P6P's `mode read from file` plus `proxy OK`. `kept` (Ctrl+C in window B from `ok`) and `down` (wait more than 90 s) are shot states, not P6F modes, and have only their shots.
- P7: the first run STOPped with `shots present=0 distinct=0`. Helder then saved the 10 shots by hand into `%USERPROFILE%\Pictures\magneto-v181\`, and the unchanged P7 (sha256 `2739ae4e6ff7cd23f0ee3d9580425845796f4adfa98c713bedca9cc016749e23`) then printed OK at 17:52 WET.

## Files this slice adds or changes

The 55 entries P1 compares, `git diff --no-renames --name-status 8230a63b <PR_HEAD>` (13 A, 42 M):

- `M` `.github/workflows/ci.yml`
- `M` `README.md`
- `A` `app/api/state-persist/route.ts`
- `M` `app/page.tsx`
- `A` `app/state-persist-card.tsx`
- `A` `docs/v181-prove-steps.md`
- `M` `lib/magneto.ts`
- `A` `lib/state-persist.mjs`
- `M` `package-lock.json`
- `M` `package.json`
- `M` `scripts/check-banner-top.mjs`
- `M` `scripts/check-bar-sr.mjs`
- `M` `scripts/check-billcard.mjs`
- `M` `scripts/check-bus.mjs`
- `M` `scripts/check-continuity-card.mjs`
- `M` `scripts/check-days-nits.mjs`
- `M` `scripts/check-days-range.mjs`
- `M` `scripts/check-days.mjs`
- `M` `scripts/check-dht-stats.mjs`
- `M` `scripts/check-dst-offset.mjs`
- `M` `scripts/check-energy-cost.mjs`
- `M` `scripts/check-energy-months.mjs`
- `M` `scripts/check-energy-polish.mjs`
- `M` `scripts/check-energy-snapshot.mjs`
- `M` `scripts/check-hours.mjs`
- `M` `scripts/check-ingest.mjs`
- `M` `scripts/check-inputs-batch.mjs`
- `M` `scripts/check-inputs.mjs`
- `M` `scripts/check-integrity-card.mjs`
- `M` `scripts/check-leaves-age.mjs`
- `M` `scripts/check-link-health.mjs`
- `M` `scripts/check-link-rejected.mjs`
- `M` `scripts/check-loadshed-summary.mjs`
- `M` `scripts/check-loadshed.mjs`
- `M` `scripts/check-mystique-snapshot.mjs`
- `M` `scripts/check-nearlimit-card.mjs`
- `M` `scripts/check-nearlimit-recent.mjs`
- `M` `scripts/check-nearlimit.mjs`
- `M` `scripts/check-offline.mjs`
- `M` `scripts/check-peak.mjs`
- `M` `scripts/check-power-stats.mjs`
- `M` `scripts/check-relays.mjs`
- `M` `scripts/check-snapshot.mjs`
- `M` `scripts/check-sr-axis.mjs`
- `M` `scripts/check-sr-dst.mjs`
- `M` `scripts/check-sr-week.mjs`
- `A` `scripts/check-state-persist.mjs`
- `A` `scripts/fake-magneto-api-v181.mjs`
- `A` `scripts/fixtures/state-persist-bodies/disabled.json`
- `A` `scripts/fixtures/state-persist-bodies/failed.json`
- `A` `scripts/fixtures/state-persist-bodies/fresh.json`
- `A` `scripts/fixtures/state-persist-bodies/hostile.json`
- `A` `scripts/fixtures/state-persist-bodies/ok.json`
- `A` `scripts/fixtures/state-persist-bodies/recovered.json`
- `A` `state-persist-modules.d.ts`
