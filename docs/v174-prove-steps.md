# v1.74 prove steps (Helder runs; one stage per message; STOP is fail-closed)

Web only. Nothing is deployed, applied or restarted on Magneto. No command touches 192.168.68.109. The live card on the Pi keeps the 2ee61c14 build until Helder deploys a merged release himself, in a later item.

Loopback only: 127.0.0.1:8765 (the v174 fake) and 127.0.0.1:3000 (next dev). Only the dummy token `dummy-v174-not-a-token`, typed into a SecureString and cleared in `finally`. No block reads `.env` or `.env.local`.

Shots folder: `%USERPROFILE%\Pictures\magneto-v174\`

Five shots, each present, non-empty, and five distinct SHA256 values. Attach them to the chat. They are not committed.

| file | card text |
|---|---|
| ok.png | `3 ended · min 41.2 s · median 10m 17s · max 30m 34s · last 10m 17s` |
| zero.png | `none ended in this window` |
| partial.png | `session stats unavailable (bad payload)`, with the other rows still filled |
| tokenunset.png | `MAGNETO_API_TOKEN is not set`, no Sessions row |
| down.png | `continuity unreachable`, no Sessions row |

## Windows rules

- One stage per message. Paste one block, send back its whole output, and wait for the next message. Every block is PS 5.1 Desktop, `. { ... }`, `} elseif`. STOP lines fail closed. A STOP is harmless: fix the cause it names and re-paste the same block. Never edit a block by hand.
- Git always runs as `git -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false --no-optional-locks`.
- Windows: W7 is the main PowerShell (P0-P4, P5chk, P6pre, P6, P7). F is the fake (P5F). D is next dev (P5D). L is the probe (P5L and P5P). P7n is a new window, only if W7 was closed.
- Worktree `D:\JetBrains\RiderProjects\magneto-web-v174-pr` (detached at the PR head). The main clone stays on main and must not change.
- The only tolerated worktree change is ` M next-env.d.ts`.
- Shots go in `%USERPROFILE%\Pictures\magneto-v174\`. P6 reads `ok.png`, `zero.png`, `partial.png`, `tokenunset.png` and `down.png` from that folder.

## Message order

| msg | window | what Helder does |
|---|---|---|
| M0 | W7 | P0: snapshot of the main clone. Send the `[P0]` lines to Benja. |
| M1 | W7 | P1: main clone equals P0 and the five pins. |
| M2 | W7 | P2pr: PR head and tree match the pins; parent chain reaches base 2ee61c14. |
| M3 | W7 | P3: detached worktree at the head. |
| M4 | W7 | P4: `npm ci`; node/npm/next versions (`Next.js v15.x`); status empty. |
| M4a | W7 | P6pre: read-only scan of the worktree (first run). |
| M5 | W7 | P5chk: base pins, head pins, 8 checks, `--base` with `CONT_SES_NO_FETCH=1`, typecheck. |
| M6 | F, D, L | P5F with mode ok, then P5D dummy, P5L, P5P. Save the shots in `%USERPROFILE%\Pictures\magneto-v174\`: `ok.png`. Ctrl+C F; P5F zero, Ctrl+Shift+R: `zero.png`. Ctrl+C F; P5F nullmix, Ctrl+Shift+R: `partial.png`. |
| M6t | D | Ctrl+C D; P5D with `unset`, Ctrl+Shift+R: `MAGNETO_API_TOKEN is not set`; save `tokenunset.png` in `%USERPROFILE%\Pictures\magneto-v174\`; Ctrl+C D. |
| M7 | F, D | P5F ok and P5D dummy again. Then Ctrl+C F (that is down), wait 30 s and press Ctrl+Shift+R: `continuity unreachable`; save `down.png` in `%USERPROFILE%\Pictures\magneto-v174\`. Ctrl+C D. |
| M8 | W7 | P6pre again, then P6: no listener on 3000/8765; the five shots present, non-empty, distinct; worktree removed. |
| M9 | W7 / new | P7 (or P7n in a new window): main snapshot unchanged, `V74 web main snapshot unchanged`. |

Between M6 runs a fake restart needs Ctrl+Shift+R in the browser: the card polls every 30 s and has no keep-last-good.

Paste each block from the accepted v1.74 paper as-is. Edit only a `PASTE_*` literal when that block says to.
