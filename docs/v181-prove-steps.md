# v1.81 prove steps (Helder runs; one stage per message; STOP is fail-closed)

Web only. Nothing is deployed, applied or restarted on Magneto. No command touches `192.168.68.109`. The live card on the Pi keeps whatever build Helder last deployed until he deploys a merged release himself, in a later item.

Loopback only: `127.0.0.1:8765` (the v1.81 fake) and `127.0.0.1:3001` (next dev). Only the dummy token `dummy-v181-not-a-token`, typed into a SecureString and cleared in `finally`. No block reads, creates or prints `.env` or `.env.local`. Blocks only test that env file names are absent.

The PowerShell 5.1 blocks live outside this repo, in `blocks-r1.1/` (only `P5.ps1` differs from `blocks-r1/`). They are not committed here. Each block is one paste, one `. { … }` scriptblock. A failure prints `STOP [Pn] …` and does not `exit`. This file is the operator list from paper r1.1 §7.3.

Shots folder: `%USERPROFILE%\Pictures\magneto-v181\`

Ten shots, each present, non-empty, and ten distinct SHA256 values. They are not committed.

Paper r1.1. Q1–Q10 keep the defaults: category only, drop on 401, Health group after the leaf-age card, 30 s poll, muted age note, version 0.19.0, disabled line does not name a variable, no desktop twin, the card does not feed the Health summary, fake API and fixtures are committed and are not in CI.

Base: magneto-web main `8230a63b748aaf56bf066505a2b48f5803f267f2`. Package `0.19.0`.

## Em dash allow-list (Teca, folded into the check)

Any scan that allow-lists the three fixed strings containing `MAGNETO_API_TOKEN` must accept the loadshed string `unavailable (unauthorized — check MAGNETO_API_TOKEN)` with the raw U+2014 em dash and with the escaped spellings `\u2014` and `\u{2014}`. `scripts/check-state-persist.mjs` SP12 does that. A minifier that escapes the character must not cause a false STOP. The other two strings are `unauthorized (check MAGNETO_API_TOKEN)` and `MAGNETO_API_TOKEN is not set`. Any other occurrence of the name is a stray.

## Blocks

| Block | Window | What it does | OK line |
|---|---|---|---|
| P0 | A | Read-only pins of `D:\JetBrains\RiderProjects\magneto-web`. Writes `%TEMP%\magneto-v181-evidence\p0.txt` once. | `[P0] OK written once …` |
| P1 | A | Re-checks P0, `git pull --ff-only origin main`, STOP unless main is `8230a63b`, fetches `PR_HEAD`, checks tree, merge-base and the file list. | `[P1] OK main=8230a63b after pull; …` |
| P2 | A | LF worktree `D:\JetBrains\RiderProjects\magneto-web-v181-pr` at `PR_HEAD`. No env file name. | `[P2] OK … LF only, clean, env names=0` |
| P3 | A | `npm ci` in the worktree. Worktree still clean. | `[P3] OK` |
| P4 | A | The CI checks, `check-state-persist.mjs --base` (`BASE-FAIL OK`), `npm run typecheck`. | `[P4] OK 43 checks + base + typecheck` |
| P5 | A | Dummy token via SecureString, base URL `127.0.0.1:8765`, `npm run build`, leak scan. Gate `V5OK <head>`. | `[P5] OK leak=0 gate=…` |
| P6F | B | Fake API. `$f6Mode` literal, default `ok`. | `fake-magneto-api-v181: mode=… on http://127.0.0.1:8765` |
| P6D | C | Dev server on `127.0.0.1:3001`. | Next "Ready" |
| P6L | A | Every listener on 8765 and 3001 is `127.0.0.1`. | `[P6L] OK …` |
| P6P | A | Proxy probe for `$p6Mode`. No token value, no variable name in the body, no path. | `[P6P] proxy OK mode=…` |
| P7 | A | Clears env vars and the gate. Main clone still `8230a63b`. 10 distinct shots. Worktree kept. | `[P7] OK …` |

P5 sets `MAGNETO_API_BASE_URL=http://127.0.0.1:8765` itself and removes it in `finally`. The leak scan is: dummy token value in `.next/static`, `.next/server` and the build log = 0; `192.168.68.109` and `/state/persist` in `.next/static` = 0; `MAGNETO_API_TOKEN` in `.next/static` only inside the three fixed strings above (all three em-dash spellings). `.next/server` is not scanned for the name or the LAN IP.

M1 is Helder's own loop after he merges. Bots never run it.

## What each shot must show

Browser `http://127.0.0.1:3001`, Health group open.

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

## Files this slice adds or changes

`lib/state-persist.mjs`, `state-persist-modules.d.ts`, `app/api/state-persist/route.ts`, `app/state-persist-card.tsx`, `scripts/check-state-persist.mjs`, `scripts/fake-magneto-api-v181.mjs`, six fixtures under `scripts/fixtures/state-persist-bodies/`, `docs/v181-prove-steps.md`, `lib/magneto.ts`, `app/page.tsx`, `package.json`, `package-lock.json`, `.github/workflows/ci.yml`, `README.md`.
