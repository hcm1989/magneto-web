# v1.84 prove steps (Helder runs, after the merge, with his own OK; STOP is fail-closed)

Web only. Nothing is deployed, applied or restarted on Magneto. No block touches the Pi or the broker. The live cockpit keeps whatever build Helder last deployed until he deploys a merged release himself, in a later item.

Loopback only: the fake API on `127.0.0.1:8765` and `next dev` on `127.0.0.1:3001`. Only the dummy token `dummy-v184-not-a-token`. No block reads, creates or prints `.env` or `.env.local`.

Base: magneto-web main `d7161d9320f8cd946e011d21e35061a39a542e44`. Package `0.20.0`. Paper r2 (sha256 `db8c33042afb31ec8a98c0048c65921c2b5381b85cf37fbcaae8d2899e87e8f5`) with all defaults. Teca's r1 review (sha256 `6d1a8f607c3c905607c83181620a73a75d90d6bb3df027c3b0b4d2c62ba5bd6a`) and r2 delta review (sha256 `7d1f87604c5a50025ac48e40ff37d7687020015152668138919fc75bb344817b`, nits N-10 to N-13) are folded into this file.

## The blocks (not in this repo)

The PowerShell 5.1 blocks live outside the repo, in the reviewed folder `blocks/` of the v1.84 paper work. They are not committed here and they are NOT changed by this PR. Helder pastes only those verbatim, reviewed block files, after the PR is merged and with his own OK. Nobody pastes an edited block.

`blocks/SHA256SUMS` sha256: `f4044d7969c5f688771e6b719e5b9e483a118e7b1af7ea00271a6e9f3e3ccfb5` (11 lines; `sha256sum -c` gives 11 OK). Per-file sums (the lines of that file):

| File | sha256 |
|---|---|
| W0.ps1 | `b2a1cd36b704116aff14360a7839274c7d1adfc8e19e6b8b51972b6324787713` |
| W1.ps1 | `dfde4cee0008c766552870f89f8584983158f9bbb15afa66e70686dab5315f55` |
| W2.ps1 | `1e489b3e13c739ebe08673d982e8992f2e3528b0f1eb02fbdab80cb636862b4a` |
| W3.ps1 | `3bc12aa9c81ec4f19452470ff948d076a25fc7368437058ad1b4e2bc6b7a158d` |
| W4.ps1 | `70d81805794c594e9b8d57e21252658393422e3c37013c56935fad0df36c33d1` |
| W5.ps1 | `c48f3475dcda1510b82b78a1f6f25267edeac9153fe2089c19dc3f9041fd42fd` |
| W6.ps1 | `8a3c1756dcd5f52ffd38ce3df0b8d3ac00831c5cc72c2cf0d4f2ddc038c3be0c` |
| W7.ps1 | `0ed4abafe24d54c99eafa61c99e83feca012df6de34ff9ca3d5221585ced1e11` |
| W8.ps1 | `f395251efcbd4fd0b8f969dd7d474308762bb777bfea7e34b0176f629cbefece` |
| parse.ps1 | `8a569082d0b0bcd63becf5ed01ab138e075c8c2f60ffa1f4560983e6468265a4` |
| parse.out | `94dd905dc6692084335f0eba7af825c8689ef6b1d1f2245cbfd4aae494beb4c3` |

Each block is one paste, one `. { ... }` scriptblock. A STOP starts with `STOP [Wn]` and stops that block only. Nothing is reset, checked out, stashed or deleted by any block. On a STOP, send the line to Benje and run nothing after it.

Clone: `D:\JetBrains\RiderProjects\magneto-web`. Three PowerShell windows: A (the fake), B (git, npm, dev server), C (probes). Shots folder: `%USERPROFILE%\Pictures\magneto-v184\` (ten shots: `ok`, `fresh`, `empty`, `wait`, `tz`, `unauth`, `down`, `bad`, `hostile`, `kept`; hashed by W8, never committed).

## Blocks W0-W8

| Block | Window | What it does | Changes anything? | OK line | STOPs on |
|---|---|---|---|---|---|
| W0 | B | Read-only snapshot: HEAD, branch, status and diff with autocrlf off, CR-only count, normal-view status, untracked, node and npm versions, ports. Writes `%TEMP%\magneto-v184-evidence\w0.txt` once, never overwritten. | only that one text file | `[W0] OK written once ...` | a git exit; branch not `main`; any untracked file; a real (non CR-only) content change other than `next-env.d.ts`; normal git status not clean (other than `next-env.d.ts`); port 8765, 3001 or 3000 in use; node below 20 or no npm |
| W1 | B | After Helder pastes the merged main sha in place of `PASTE_MERGED_MAIN_SHA`: `git fetch origin main`, gates, then `git pull --ff-only origin main` with his own autocrlf; checks HEAD equals the sha and version equals 0.20.0. | only the fast-forward pull | `[W1] OK head=... files_in_range=N version=0.20.0` | W0 not done in this window; sha not 40 hex; HEAD moved since W0; `origin/main` differs from the pasted sha; not a fast-forward; the range touches a file outside the allowed set (README.md, package.json, package-lock.json, .github/workflows/ci.yml, app/, lib/, scripts/, docs/, `*-modules.d.ts`; so next.config, tsconfig and any `.env*` STOP); the range touches a file he changed; fetch or pull failure; version mismatch; clone not clean after the pull |
| W2 | B | `npm ci --no-audit --no-fund`, then writes the gate file `w2.txt` (below). | node_modules; the gate file | `[W2] OK npm ci exit 0, package-lock.json unchanged ...`, then `[W2] gate file for window A written: ...` | W1 not OK; npm exit not 0; lock hash changed; node_modules\next missing; HEAD is not the head W1 pulled; package.json version not 0.20.0 |
| W3 | B | Four read-only checks: `check-midnights.mjs`, `check-title-version.mjs`, `check-no-raw-html.mjs`, `npm run typecheck`. Run before any dev server (a build or dev server rewrites `next-env.d.ts`, and `check-ingest.mjs` then fails until it is restored). Do not press Ctrl+C in W3: MD12 writes a temporary `scripts\_md_ssr_view_*.mjs`, and a Ctrl+C mid-run can leave it as an untracked file. W7 then STOPs and names the file (fail-safe); tell Benje, delete nothing yourself. | no (one temporary file, removed by the check itself on a normal finish) | `[W3] OK 4 of 4 ...` | W2 not OK; any exit not 0 |
| W4 | A | Checks the W2 gate file on its own (below), then starts the fake on 127.0.0.1:8765 in the mode in `$V184_MODE` (default `ok`). Foreground. Ctrl+C stops it and removes `FAKE_MODE`. | no | `[W4] gate ok ...` then the start line | no gate file, or it is not `state=ok`; HEAD, version or lock differ from what W2 recorded; node_modules\next missing; unknown mode; port 8765 in use |
| W5 | B | Points this window at the fake: `MAGNETO_API_BASE_URL=http://127.0.0.1:8765` and the dummy token; prints the line to type. | two env vars in this window | `[W5] OK ...` | W2 not OK; fake not listening; fake listening on an address other than 127.0.0.1; port 3000 or 3001 in use |
| (typed) | B | Helder types exactly: `npm run dev -- -H 127.0.0.1 -p 3001`. Never plain `npm run dev` (it binds every interface on port 3000). | dev server | - | - |
| W6 | C | With `$V184_EXPECT = 'MODE'` (the mode running in A, or `down`): GET `/api/midnights?days=1&x=2` (proxy GET, timeout 20 s) and `/` (page GET, timeout 60 s). Compares code and text to the expected state, checks no token, no planted text, exactly one card. | no | `[W6] OK mode=...` | wrong http code (`http -1` means no answer in time; see the W6 note); body not json; code or text differs; token or planted text in the body; page without exactly one `data-midnights="1"` |
| W7 | B | After Ctrl+C of the dev server: removes `MAGNETO_API_BASE_URL`, `MAGNETO_API_TOKEN`, `FAKE_MODE`; final snapshot; writes `w7.txt` once. | env vars of this window; one text file | `[W7] OK written once ...` | any of those variables still set; port 8765, 3001 or 3000 in use; branch not main; HEAD not the head W1 pulled; untracked files (the STOP names up to 5 of them); a real content change other than `next-env.d.ts`; normal status not clean |
| W8 | any | Hashes the ten PNGs in the shots folder. | no | `[W8] OK ten shots ...` | a shot missing, empty, or sharing bytes with another |

### W2 gate file, and W4 in window A

Window A is a separate PowerShell process, so it cannot see `$V184_W2_OK` from window B. W2 therefore writes `%TEMP%\magneto-v184-evidence\w2.txt`: it writes `state=running` first, and only after every W2 check passes it writes `state=ok`, `head=` (40 hex), `lock=` (sha256 of `package-lock.json`) and `version=0.20.0`. W4 checks that file itself: `state=ok`; `git rev-parse HEAD` equals `head`; `package.json` version equals `version` and is 0.20.0; `package-lock.json` hash equals `lock`; `node_modules\next\package.json` exists. It is a gate, not evidence: every W2 run rewrites it (W0 and W7 outputs stay write-once).

The file stays in `%TEMP%` across sessions. A later `state=ok` gate is still honoured while HEAD, version, lock hash and node_modules all match, which is intended. Therefore: if the clone is re-pulled or `npm ci` is run again, run W2 again before W4 (W2 first rewrites the gate to `state=running`, then to `state=ok` for the new state). After a re-pull that moves HEAD, W4 STOPs with `HEAD is not the head W2 recorded`; if the lock file changed it STOPs with `package-lock.json changed since W2`. After an `npm ci` alone the old gate would still be honoured, but W2 is the step that proves the install, so run it. W1 and W2 need W0 and W1 OK in the same window B; a new window B has no such globals. If `w0.txt` already exists, a new window B stops at W0: tell Benje, delete nothing.

### W6 timeouts (N-10)

W6 has two GETs with two timeouts: the proxy GET `/api/midnights?days=1&x=2` has a timeout of 20 s, and the page GET `/` has a timeout of 60 s. The first request after `npm run dev` compiles the route and the page, and on Windows the proxy GET can need more than 20 s. A slow first compile then ends in a safe STOP such as `STOP [W6] mode ok: proxy http -1 ...`. The text of that STOP says "no answer within 60 s"; for the proxy GET that figure is wrong (it timed out at 20 s; only the page GET waits 60 s). It changes nothing: if this is the first W6 paste after starting `npm run dev`, paste W6 once more before telling Benje. The blocks are not changed by this PR.

## Order of the prove

One mode at a time. Each mode: W4 in A, W6 in C, reload the browser, take the shot by hand (no block saves shots).

1. B: W0, then W1 (after the merge), W2, W3. W3 must finish by itself. W4 in window A needs only that W2 printed `[W2] gate file for window A written`.
2. For `$V184_MODE` = ok, fresh, empty, wait, tz, 401, badshape, hostile: in A `$V184_MODE = 'MODE'` then W4; in B (first time only) W5, then type the dev command; in C `$V184_EXPECT = 'MODE'` then W6; open http://127.0.0.1:3001/ and reload; shot named ok / fresh / empty / wait / tz / unauth (mode 401) / bad (mode badshape) / hostile. Between modes: Ctrl+C in A, then W4 with the next mode. The dev server can stay up.
3. `down`: Ctrl+C in A (no fake), in C `$V184_EXPECT = 'down'`, W6; reload; shot `down`.
4. `kept`: start W4 with `ok`; reload so the card shows rows; Ctrl+C in A; keep the tab visible and wait up to 300 s (the next poll). The card turns grey and shows "midnights unreachable (middle dot) last good HH:MM:SS (middle dot) N s ago". A hidden tab pauses the poll. The "last good" clock is this browser's local time; the footer "as of" is the API's Lisbon time.
5. Ctrl+C the dev server, then B: W7. Then W8. Send all `[Wn]` lines and the W8 table to Benje. Shots stay in the Pictures folder (hashed, never committed).

A failed prove means a fix-forward PR; nothing is reverted by an agent.

## What the checks do and do not cover

- Build leak scan (CI step `node scripts/check-midnights.mjs --post-build`, after `npm run build`): it flags the dummy token values (this slice's `dummy-v184-not-a-token` and the dummy token the CI build step carries), the upstream route path, the LAN needle (built at run time, never typed), and any occurrence of the name `MAGNETO_API_TOKEN` outside the fixed UI texts that other cards already contain (so an env read of it is caught). It does NOT claim that no variable name appears in the build: other names, for example `MAGNETO_API_BASE_URL`, are not scanned for, and the fixed UI texts that contain the name `MAGNETO_API_TOKEN` are allowed. With `--post-build` the scan fails, never skips, when the build is missing.
- `scripts/check-power-stats.mjs --p5a` and `scripts/check-energy-months.mjs --p5a` (and `check-midnights.mjs --base`) are CI-only: they need git history (a fetch of the pinned base commits) and cannot run from a tarball or a clone without that history. W3 does not run them, and W3 is not a replacement for CI.
- PowerShell 5.1: the blocks avoid every 7-only syntax, but nothing was run on real 5.1. Two behaviours are unverified and both fail safe: after Ctrl+C, W4's `finally` may not print `[W4] fake stopped ...` (not a STOP); W6's key check sorts the JSON key names before comparing (no key-order assumption), but is itself unrun on 5.1.
- Not covered: browser rendering, a screen reader, and live Pi data. The ten shots are the first real look at the card.
