# v1.68 prove steps (Windows, PowerShell 5.1)

Frozen human prove for the Sabretooth link-health time rows. Paper r2 sha256 `8f9fd7d1899b1945c5895904926243c8232a74340fb266a504a61d80aa8aaf42`. Helder accepted v1.68 R2 at 18:43 WET on 12 Nov 2026 for a web-only draft, no merge. Q4 is confirmed: the two time rows come first in the row list, below the state word. One block per paste. On a failure the block prints STOP and does not continue. Do not put a real token in these blocks. The fake API listens on 127.0.0.1:8765 only and accepts only `dummy-v168-not-a-token`. Output in these blocks is `echo` only. No `.env` read.

The main clone is `D:\JetBrains\RiderProjects\magneto-web`. The test worktree is `D:\JetBrains\RiderProjects\magneto-web-v168-test`. Older test worktrees stay untouched.

The section below is paper r2 §7. Three nits from Teca's r2 delta are folded into it. N-G1 is not a prove step: the implementation pins 1h `window_s` to 3600 and 24h `window_s` to 86400, because all 12 recorded fixtures already use those values.

## Folded nits

- **N-G2.** `next-env.d.ts` is tracked, unchanged by this PR, and next build and next dev rewrite it locally. Paper §3 said it is not committed. That wording was wrong. The V6 paragraph below uses the corrected wording.
- **N-G3.** The V6 block says `STOP [V6] V0 never OK in this window (or wrong window)`. Paper §7 said `STOP [V6] run V6 in window W0 (V0_MAIN_HEAD not set here)`, which is misleading in W0 after a V0 STOP. The window-map sentence quotes the new line.
- **N-G4.** Windows A, B and C must be the same Windows account as W0, not elevated, not run as another user, because `%TEMP%` belongs to one account. The optional clean-status check is not in the gate. Adding it would put a git status read, another exit code and a `next-env.d.ts` filter into the three fail-closed V5 blocks.

## 7. Windows prove steps (Helder; PowerShell 5.1; ONE STAGE PER MESSAGE)

Precedent: docs/v165-prove-steps.md (one block per paste, STOP on failure :3; main clone untouched, detached worktree :5, :15, :39–53; dummy token, loopback fake :3; `[P2g]` style :59–61).

Rules for every block:
- the whole block is one `. { … }` script block, so a partial paste is a parse error and nothing runs (fails closed);
- native commands run with `2>&1` under `$ErrorActionPreference = 'Continue'`, restored in `finally`;
- `} elseif` stays on the closing-brace line;
- no `node -e`/`-p`;
- echo only;
- no stash, reset, clean, checkout, restore, add or lock overwrite in the main clone;
- loopback and the dummy token only; no `.env` read;
- every git call against the worktree carries `-c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false` (held in `$g` and splatted as `@g`);
- Helder stops only the processes he started (Ctrl+C in V5A and V5B).

**Window map (MF-5):**

| Window | Blocks | Why |
|---|---|---|
| **W0** (one PowerShell window, start to end) | V0, V1, V2, V3, V4, V6 | `$PR_HEAD`, `$V0Ok`–`$V4Ok` and `$V0_MAIN_HEAD` live only in W0 |
| A (new) | V5A fake | long-running; Ctrl+C to stop |
| B (new) | V5B dev server | long-running; Ctrl+C to stop |
| C (new) | V5C-1 listener check, V5C-2 probe | short |

- V6 fails closed when `$V0_MAIN_HEAD` is not set. That is a window other than W0, and it is also W0 after a V0 STOP (N-G3). V6 prints `STOP [V6] V0 never OK in this window (or wrong window)`.
- **Cross-window gate:** MF-1 asks V5B to require `$V4Ok`, but MF-5 puts V5B in a new window, where W0's variables do not exist. So V4, only on OK, writes `$env:TEMP\magneto-v168-gate.txt` containing `V4OK <PR_HEAD>`, outside the worktree and the main clone. V0 and V4 delete it first thing, and V6 deletes it. V5A, V5B and V5C-1 require the file to read exactly `V4OK <40 hex>` and the worktree HEAD to equal that SHA. A missing or wrong file is a STOP.
- **Same user (N-G4, N-I1):** windows A, B and C must be the same Windows account as W0, not elevated, not run as another user. The gate file is in `%TEMP%`, which belongs to one account. The optional clean-status check (worktree clean apart from `next-env.d.ts`) is not part of this gate.
- **V3 must run before V4:** measured on the box, `next build` rewrites next-env.d.ts (it adds `/// <reference path="./.next/types/routes.d.ts" />`), and check-ingest then fails with `next-env.d.ts must not include build rewrite routes.d.ts`. CI also runs the checks before the build (ci.yml:51–62). Do not re-run V3 after V4.

The worktree is `D:\JetBrains\RiderProjects\magneto-web-v168-test`. The older test worktrees stay untouched (docs/v165-prove-steps.md:5).

**[V0] Pin and preflight (W0)** (the only assignment of `$PR_HEAD`; resets every flag and the gate):
```powershell
. { $V0Ok = $false; $V1Ok = $false; $V2Ok = $false; $V3Ok = $false; $V4Ok = $false; $V0_MAIN_HEAD = $null; $v0Gate = Join-Path $env:TEMP 'magneto-v168-gate.txt'; Remove-Item -LiteralPath $v0Gate -ErrorAction SilentlyContinue
  $v0Eap = $ErrorActionPreference; $v0Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v0Test = 'D:\JetBrains\RiderProjects\magneto-web-v168-test'; $v0D = @(); $v0H = @(); $v0N = @(); $v0C = @(1, 1, 1)
  $PR_HEAD = 'PASTE_PR_HEAD_FULL_SHA_HERE'
  try { $ErrorActionPreference = 'Continue'; $v0D = @(git -C $v0Main -c core.fsmonitor=false status --porcelain=v1 2>&1); $v0C[0] = $LASTEXITCODE; $v0H = @(git -C $v0Main rev-parse HEAD 2>&1); $v0C[1] = $LASTEXITCODE; $v0N = @(node --version 2>&1); $v0C[2] = $LASTEXITCODE } finally { $ErrorActionPreference = $v0Eap }
  $v0L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
  if (Test-Path -LiteralPath $v0Gate) { echo 'STOP [V0] gate file could not be removed' } elseif ($PR_HEAD -notmatch '^[0-9a-f]{40}$') { echo 'STOP [V0] PR_HEAD' } elseif (@($v0C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [V0] exit ' + ($v0C -join ',')) } elseif ($v0D.Count -ne 0) { echo 'STOP [V0] main clone not clean' } elseif (Test-Path -LiteralPath $v0Test) { echo 'STOP [V0] test dir exists' } elseif ($v0L.Count -ne 0) { echo 'STOP [V0] port 8765 or 3001 in use' } else { $V0_MAIN_HEAD = [string]$v0H[0]; $V0Ok = $true; echo ('[V0] OK PR_HEAD=' + $PR_HEAD + ' mainHEAD=' + $V0_MAIN_HEAD + ' node=' + [string]$v0N[0]) } }
```
A V0 STOP leaves `$V0Ok = $false`, so V1 refuses to run even though `$PR_HEAD` is set.

**[V1] Detached worktree at the PR head; base, files, lock, env names (W0):**
```powershell
. { $V1Ok = $false; $v1Eap = $ErrorActionPreference; $v1Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v1Test = 'D:\JetBrains\RiderProjects\magneto-web-v168-test'; $v1Base = 'a10b4532b5b06e79678c6f342a27f154a1c5658a'; $v1Lock = 'c947e304be8d173f0e152adc05580450474998bf'; $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false')
  $v1Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local'); $v1H = @(); $v1MB = @(); $v1F = @(); $v1LB = @(); $v1T = @(); $v1X = @(); $v1C = @(1, 1, 1, 1, 1, 1, 1, 1)
  if (-not $V0Ok) { echo 'STOP [V1] V0 not OK' } elseif ($PR_HEAD -notmatch '^[0-9a-f]{40}$') { echo 'STOP [V1] PR_HEAD' } elseif (Test-Path -LiteralPath $v1Test) { echo 'STOP [V1] test dir exists' } else {
    try { $ErrorActionPreference = 'Continue'; $null = @(git -C $v1Main fetch origin 2>&1); $v1C[0] = $LASTEXITCODE
      if ($v1C[0] -eq 0) { $null = @(git -C $v1Main @g worktree add --detach $v1Test $PR_HEAD 2>&1); $v1C[1] = $LASTEXITCODE }
      if ($v1C[1] -eq 0) { $v1H = @(git -C $v1Test @g rev-parse HEAD 2>&1); $v1C[2] = $LASTEXITCODE; $v1MB = @(git -C $v1Test @g merge-base $v1Base HEAD 2>&1); $v1C[3] = $LASTEXITCODE; $v1F = @(git -C $v1Test @g diff --no-renames --name-only $v1Base HEAD 2>&1); $v1C[4] = $LASTEXITCODE; $v1LB = @(git -C $v1Test @g rev-parse 'HEAD:package-lock.json' 2>&1); $v1C[5] = $LASTEXITCODE; $v1T = @(git -C $v1Test @g ls-files -- @v1Env 2>&1); $v1C[6] = $LASTEXITCODE; $v1X = @(git -C $v1Test @g ls-files -- '.env.example' 2>&1); $v1C[7] = $LASTEXITCODE } } finally { $ErrorActionPreference = $v1Eap }
    $v1E = @($v1Env | Where-Object { Test-Path -LiteralPath (Join-Path $v1Test $_) })
    echo ('[V1] report: tracked .env.example=' + ($v1X.Count -eq 1) + ' (never loaded, never read)')
    if (@($v1C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [V1] git exit ' + ($v1C -join ',')) } elseif ($v1H.Count -ne 1 -or [string]$v1H[0] -cne $PR_HEAD) { echo 'STOP [V1] head' } elseif ([string]$v1MB[0] -cne $v1Base) { echo 'STOP [V1] base is not a10b4532' } elseif ($v1F.Count -ne 42) { echo ('STOP [V1] files ' + $v1F.Count) } elseif ([string]$v1LB[0] -cne $v1Lock) { echo 'STOP [V1] lock blob' } elseif ($v1T.Count -ne 0) { echo ('STOP [V1] tracked env file: ' + ($v1T -join ',')) } elseif ($v1E.Count -ne 0) { echo ('STOP [V1] env file present: ' + ($v1E -join ',')) } else { $V1Ok = $true; echo ('[V1] OK ' + $v1Test + ' at ' + $PR_HEAD + ' files=42 lock=' + $v1Lock + ' env names=0') }
  } }
```

**[V2] npm ci in the worktree (W0)** (fails if the lock or any tracked file would change):
```powershell
. { $V2Ok = $false; $v2Eap = $ErrorActionPreference; $v2Test = 'D:\JetBrains\RiderProjects\magneto-web-v168-test'; $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false'); $v2O = @(); $v2S = @(); $v2C = @(1, 1)
  if (-not $V1Ok) { echo 'STOP [V2] V1 not OK' } elseif (-not (Test-Path -LiteralPath (Join-Path $v2Test 'package-lock.json'))) { echo 'STOP [V2] no worktree' } else { Set-Location $v2Test
    try { $ErrorActionPreference = 'Continue'; $v2O = @(npm ci 2>&1); $v2C[0] = $LASTEXITCODE; $v2S = @(git -C $v2Test @g status --porcelain=v1 2>&1); $v2C[1] = $LASTEXITCODE } finally { $ErrorActionPreference = $v2Eap }
    $v2O | Select-Object -Last 4 | ForEach-Object { echo ([string]$_) }
    if ($v2C[0] -ne 0) { echo ('STOP [V2] npm ci exit ' + $v2C[0]) } elseif ($v2C[1] -ne 0 -or $v2S.Count -ne 0) { echo 'STOP [V2] worktree changed' } else { $V2Ok = $true; echo '[V2] OK' }
  } }
```

**[V3] All 39 non-p5a CI checks plus typecheck (W0; before V4):**
```powershell
. { $V3Ok = $false; $v3Eap = $ErrorActionPreference; $v3Test = 'D:\JetBrains\RiderProjects\magneto-web-v168-test'; $v3Bad = @(); $v3Last = @()
  if (-not $V2Ok) { echo 'STOP [V3] V2 not OK' } else { Set-Location $v3Test
    $v3Runs = @(Select-String -Path (Join-Path $v3Test '.github\workflows\ci.yml') -Pattern 'node (scripts/check-[a-z0-9-]+\.mjs)(?!\s*--)' -AllMatches | ForEach-Object { $_.Matches } | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)
    if ($v3Runs.Count -ne 39) { echo ('STOP [V3] ci list ' + $v3Runs.Count) } else {
      try { $ErrorActionPreference = 'Continue'
        foreach ($v3S in $v3Runs) { $v3O = @(node $v3S 2>&1); if ($LASTEXITCODE -ne 0) { $v3Bad += $v3S }; if ($v3S -ceq 'scripts/check-link-health.mjs' -or $v3S -ceq 'scripts/check-title-version.mjs') { $v3Last += [string]($v3O | Select-Object -Last 1) } }
        $null = @(npm run typecheck 2>&1); if ($LASTEXITCODE -ne 0) { $v3Bad += 'typecheck' } } finally { $ErrorActionPreference = $v3Eap }
      $v3Last | ForEach-Object { echo $_ }
      if ($v3Bad.Count -ne 0) { echo ('STOP [V3] ' + ($v3Bad -join ',')) } else { $V3Ok = $true; echo '[V3] OK 39 checks + typecheck' }
  } } }
```
Expected: `check-link-health: 100/100 passed` (99 measured on the candidate; B10 adds one run, so N is 100), then `check-title-version: 10/10 PASS` and `[V3] OK 39 checks + typecheck`.

**[V4] Dummy-env build (W0; env set in this process only; writes the gate only on OK):**
```powershell
. { $V4Ok = $false; $v4Gate = Join-Path $env:TEMP 'magneto-v168-gate.txt'; Remove-Item -LiteralPath $v4Gate -ErrorAction SilentlyContinue; $v4Eap = $ErrorActionPreference; $v4Test = 'D:\JetBrains\RiderProjects\magneto-web-v168-test'; $v4O = @(); $v4C = 1
  $v4Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local')
  if (-not $V3Ok) { echo 'STOP [V4] V3 not OK' } else { Set-Location $v4Test; $env:MAGNETO_API_BASE_URL = 'http://127.0.0.1:8765'; $env:MAGNETO_API_TOKEN = 'dummy-v168-not-a-token'
    $v4E = @($v4Env | Where-Object { Test-Path -LiteralPath (Join-Path $v4Test $_) })
    if (Test-Path -LiteralPath $v4Gate) { echo 'STOP [V4] gate file could not be removed' } elseif ($env:MAGNETO_API_BASE_URL -cne 'http://127.0.0.1:8765') { echo 'STOP [V4] base url' } elseif ($env:MAGNETO_API_TOKEN -cne 'dummy-v168-not-a-token') { echo 'STOP [V4] token' } elseif ($v4E.Count -ne 0) { echo ('STOP [V4] env file present: ' + ($v4E -join ',')) } else {
      try { $ErrorActionPreference = 'Continue'; $v4O = @(npm run build 2>&1); $v4C = $LASTEXITCODE } finally { $ErrorActionPreference = $v4Eap }
      $v4O | Select-Object -Last 6 | ForEach-Object { echo ([string]$_) }
      if ($v4C -ne 0) { echo ('STOP [V4] build exit ' + $v4C) } else { Set-Content -LiteralPath $v4Gate -Value ('V4OK ' + $PR_HEAD) -Encoding Ascii; $V4Ok = $true; echo ('[V4] OK gate=' + $v4Gate) }
  } } }
```

**[V5] Fake API, dev server, listener check, probe and screenshots.** Three new windows (A, B, C), one block per message.

**[V5A] Window A: the fake.** Restart it for each mode by editing `$v5Mode` (Ctrl+C, then paste again):
```powershell
. { $v5Test = 'D:\JetBrains\RiderProjects\magneto-web-v168-test'; $v5Gate = Join-Path $env:TEMP 'magneto-v168-gate.txt'; $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false'); $v5Eap = $ErrorActionPreference; $v5H = @(); $v5HC = 1; $v5G = ''
  $v5Modes = @('ok', 'building', 'boot', 'truncated', 'absent', 'negative', 'sum', '401', '404'); $v5Mode = 'ok'
  if (Test-Path -LiteralPath $v5Gate) { $v5G = [string](Get-Content -LiteralPath $v5Gate -TotalCount 1) }
  if (Test-Path -LiteralPath $v5Test) { try { $ErrorActionPreference = 'Continue'; $v5H = @(git -C $v5Test @g rev-parse HEAD 2>&1); $v5HC = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap } }
  if ($v5G -cnotmatch '^V4OK [0-9a-f]{40}$') { echo 'STOP [V5A] no V4 gate' } elseif ($v5HC -ne 0 -or ('V4OK ' + [string]$v5H[0]) -cne $v5G) { echo 'STOP [V5A] worktree HEAD is not the gated head' } elseif ($v5Modes -cnotcontains $v5Mode) { echo 'STOP [V5A] mode' } elseif (-not (Test-Path -LiteralPath (Join-Path $v5Test 'scripts\fake-magneto-api-v168.mjs'))) { echo 'STOP [V5A] no fake' } else { Set-Location $v5Test; $env:FAKE_MODE = $v5Mode; node scripts/fake-magneto-api-v168.mjs } }
```

**[V5B] Window B: the dev server, loopback only:**
```powershell
. { $v5Test = 'D:\JetBrains\RiderProjects\magneto-web-v168-test'; $v5Gate = Join-Path $env:TEMP 'magneto-v168-gate.txt'; $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false'); $v5Eap = $ErrorActionPreference; $v5H = @(); $v5HC = 1; $v5G = ''
  $v5Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local')
  if (Test-Path -LiteralPath $v5Gate) { $v5G = [string](Get-Content -LiteralPath $v5Gate -TotalCount 1) }
  if (Test-Path -LiteralPath $v5Test) { try { $ErrorActionPreference = 'Continue'; $v5H = @(git -C $v5Test @g rev-parse HEAD 2>&1); $v5HC = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap } }
  $v5E = @($v5Env | Where-Object { Test-Path -LiteralPath (Join-Path $v5Test $_) })
  if ($v5G -cnotmatch '^V4OK [0-9a-f]{40}$') { echo 'STOP [V5B] no V4 gate' } elseif ($v5HC -ne 0 -or ('V4OK ' + [string]$v5H[0]) -cne $v5G) { echo 'STOP [V5B] worktree HEAD is not the gated head' } elseif ($v5E.Count -ne 0) { echo ('STOP [V5B] env file present: ' + ($v5E -join ',')) } else { Set-Location $v5Test; $env:MAGNETO_API_BASE_URL = 'http://127.0.0.1:8765'; $env:MAGNETO_API_TOKEN = 'dummy-v168-not-a-token'
    if ($env:MAGNETO_API_BASE_URL -cne 'http://127.0.0.1:8765') { echo 'STOP [V5B] base url' } elseif ($env:MAGNETO_API_TOKEN -cne 'dummy-v168-not-a-token') { echo 'STOP [V5B] token' } else { npx --no-install next dev -H 127.0.0.1 -p 3001 } } }
```
`--no-install` makes npx fail instead of downloading when `next` is not in the worktree's node_modules.

**[V5C-1] Window C: listener addresses, before any browsing (MF-3a).** Run it once A and B are both up, and again after every fake restart:
```powershell
. { $V5LOk = $false; $v5Test = 'D:\JetBrains\RiderProjects\magneto-web-v168-test'; $v5Gate = Join-Path $env:TEMP 'magneto-v168-gate.txt'; $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false'); $v5Eap = $ErrorActionPreference; $v5H = @(); $v5HC = 1; $v5G = ''
  if (Test-Path -LiteralPath $v5Gate) { $v5G = [string](Get-Content -LiteralPath $v5Gate -TotalCount 1) }
  if (Test-Path -LiteralPath $v5Test) { try { $ErrorActionPreference = 'Continue'; $v5H = @(git -C $v5Test @g rev-parse HEAD 2>&1); $v5HC = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap } }
  $v5L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
  $v5L | ForEach-Object { echo ('[V5C-1] listen ' + $_.LocalAddress + ':' + $_.LocalPort + ' pid=' + $_.OwningProcess) }
  $v5P = @($v5L | ForEach-Object { $_.LocalPort } | Sort-Object -Unique); $v5Bad = @($v5L | Where-Object { [string]$_.LocalAddress -cne '127.0.0.1' })
  if ($v5G -cnotmatch '^V4OK [0-9a-f]{40}$') { echo 'STOP [V5C-1] no V4 gate' } elseif ($v5HC -ne 0 -or ('V4OK ' + [string]$v5H[0]) -cne $v5G) { echo 'STOP [V5C-1] worktree HEAD is not the gated head' } elseif ($v5P.Count -ne 2) { echo ('STOP [V5C-1] need listeners on both 8765 and 3001, got ' + ($v5P -join ',')) } elseif ($v5Bad.Count -ne 0) { echo ('STOP [V5C-1] non-loopback listener: ' + (@($v5Bad | ForEach-Object { [string]$_.LocalAddress + ':' + $_.LocalPort }) -join ',')) } else { $V5LOk = $true; echo '[V5C-1] OK every listener on 8765/3001 is 127.0.0.1' } }
```
Any `0.0.0.0`, `::`, `::1` or LAN address is a STOP: Ctrl+C in A and B, and report.

**[V5C-2] Window C: the proxy probe, mode `ok` only:**
```powershell
. { $r = $null; $v5St = 'none'
  if (-not $V5LOk) { echo 'STOP [V5C-2] V5C-1 not OK in this window' } else {
    try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 10 -Uri 'http://127.0.0.1:3001/api/link-health' } catch { $r = $null; if ($_.Exception.Response) { $v5St = [string][int]$_.Exception.Response.StatusCode } }
    if ($null -eq $r) { echo ('STOP [V5C-2] no 2xx response (PS 5.1 Invoke-WebRequest throws on 4xx/5xx, timeout and refused); HTTP status=' + $v5St) } elseif ($r.StatusCode -ne 200) { echo ('STOP [V5C-2] HTTP ' + $r.StatusCode) } elseif ($r.Content -match 'dummy-v168') { echo 'STOP [V5C-2] token in body' } elseif ($r.Content -match 'qe/asteroid-m') { echo 'STOP [V5C-2] topic in body' } elseif ($r.Content -notmatch '"api_link_down_s"' -or $r.Content -notmatch '"last_s"') { echo 'STOP [V5C-2] fields not passed' } else { echo '[V5C-2] proxy OK' } } }
```

**What the fake serves (N4).** The recorded modes (`ok`, `building`, `boot`, `truncated`) replay the fixture bytes **verbatim**, as v1.65's `recordedBytes` did (scripts/fake-magneto-api-v165.mjs header: "200 bodies are the recorded files, byte for byte"). No time field is rewritten. That is deterministic because the card has no clock:
- the link-health lib has no `Date.now` or `new Date` (rg on a10b4532 and on the candidate);
- HH:MM are cut from the ISO string itself (parseIso, lib :35, :44–52), and the fixtures carry `+00:00`, so `since 23:00` reads the same in WET or any other browser zone;
- STALE comes only from the body's `state` field, never from the age of the replay, so an old recording does not turn stale.

The synthetic modes are built in the fake from online-complete with one fixed edit each. `401` and `404` are fixed.

**Each mode must show** (texts measured with the candidate lib; the time rows are the first rows under the state word, Q4 = B):

| Mode | Source | State word / sub | Time 1 h | Time 24 h | Then | Sessions (24 h) |
|---|---|---|---|---|---|---|
| `ok` | recorded online-complete | ONLINE / since 23:12 | online 58m · offline 2m · unknown 0m · API link down 0m | online 23h 55m · offline 5m · unknown 0m · API link down 0m | `1 h` on→off 1 · off→on 1; `24 h` on→off 4 · off→on 4 | 3 complete · min 9m · median 14m · max 12h 44m · last 12h 44m |
| `building` | recorded online-building | ONLINE / since 23:26 | online 37m · offline 3m · unknown 19m · API link down under 1m | online 37m · offline 3m · unknown 23h 19m · API link down under 1m | `1 h` … · since 23:00, building 1 h; `24 h` … · since 23:00, building 24 h | 2 complete · min 8m · median 10m · max 12m · last 12m |
| `boot` | recorded boot-never-seen-down | UNKNOWN / no status seen since API start 23:40 | online 0m · offline 0m · unknown 1h 0m · API link down under 1m | online 0m · offline 0m · unknown 24h 0m · API link down under 1m | building notes, since 23:40 | none complete yet |
| `truncated` | recorded truncated | ONLINE / seen since 23:10 · start not known | online 57m · offline 1m · unknown 2m · API link down 1m | online 1h 3m · offline 22h 55m · unknown 2m · API link down 1m | `24 h` … · at least (memory cap reached) | 11 complete · min 3m · median 3m · max 3m · last 3m |
| `absent` | synthetic: online-complete minus the 6 keys | as `ok` | online — · offline — · unknown — · API link down — | the same | as `ok` | 3 complete · min — · median 14m · max 12h 44m · last — |
| `negative` | synthetic: 1h offline_s −1 | — | — | — | — | whole card `link health unavailable (bad payload)` after a fresh load (Ctrl+F5) or after more than 3 failed polls (about 90 s). Until then the last good card stays dimmed, with the error and · last update HH:MM as its footer (KEEP_FAILS, lib :10, :232-236) |
| `sum` | synthetic: 1h online_s 3481 | as `ok` | online 58m · offline 2m · unknown 0m · API link down 0m · sum check: online + offline + unknown differs from the window | as `ok` | as `ok` | as `ok` |
| `401` | fixed | — | — | — | — | `unauthorized (check MAGNETO_API_TOKEN)` after a fresh load (Ctrl+F5) or after more than 3 failed polls (about 90 s). Until then the last good card stays dimmed, with the error and · last update HH:MM as its footer (KEEP_FAILS, lib :10, :232-236) |
| `404` | fixed | — | — | — | — | `link health needs magneto-api 0.111.0` after a fresh load (Ctrl+F5) or after more than 3 failed polls (about 90 s). Until then the last good card stays dimmed, with the error and · last update HH:MM as its footer (KEEP_FAILS, lib :10, :232-236) |

The `sum` mode shows `58m` for 3481 s because of the floor; the note is the visible proof. Other cards show their 404 or error texts, as expected (the fake serves only link-health).

**Screenshots** of the whole card: `ok` at full width, `ok` at 640 px (DevTools device mode, zoom 100%, docs/v165-prove-steps.md:140–141), `building`, `boot`, `truncated`, `absent`, `negative` and `sum`. Each data mode (ok, building, boot, truncated, absent, sum) must show the two Time rows above the `1 h` / `24 h` rows. negative, 401 and 404 are shot after Ctrl+F5. The fake-stopped card is checked after Ctrl+F5. restart A, V5C-1, Ctrl+F5, then shoot. Then stop Window A and reload; the card must show `link health unreachable`.

**[V6] Cleanup (W0 only).** First Ctrl+C in Window B, then in Window A (the only processes started here), and close windows A, B and C (their env vars go with them). Then, in W0:
```powershell
. { $v6Eap = $ErrorActionPreference; $v6Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v6Test = 'D:\JetBrains\RiderProjects\magneto-web-v168-test'; $v6Gate = Join-Path $env:TEMP 'magneto-v168-gate.txt'; $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false'); $v6D = @(); $v6H = @(); $v6W = @(); $v6C = @(1, 1, 1)
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $v6Gate -ErrorAction SilentlyContinue
  if ($null -eq $V0_MAIN_HEAD) { echo 'STOP [V6] V0 never OK in this window (or wrong window)' } else {
    try { $ErrorActionPreference = 'Continue'; $v6D = @(git -C $v6Main -c core.fsmonitor=false status --porcelain=v1 2>&1); $v6C[0] = $LASTEXITCODE; $v6H = @(git -C $v6Main rev-parse HEAD 2>&1); $v6C[1] = $LASTEXITCODE; $v6W = @(git -C $v6Test @g status --porcelain=v1 2>&1); $v6C[2] = $LASTEXITCODE } finally { $ErrorActionPreference = $v6Eap }
    $v6W | ForEach-Object { echo ('[V6] report-only worktree: ' + [string]$_) }
    $v6L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
    if ($v6C[0] -ne 0 -or $v6C[1] -ne 0) { echo 'STOP [V6] git exit' } elseif ($v6D.Count -ne 0) { echo 'STOP [V6] main clone changed' } elseif ([string]$v6H[0] -cne $V0_MAIN_HEAD) { echo 'STOP [V6] main HEAD moved' } elseif ($v6L.Count -ne 0) { echo 'STOP [V6] a listener is still up' } elseif (Test-Path -LiteralPath $v6Gate) { echo 'STOP [V6] gate file still present' } else { echo '[V6] OK main clean, HEAD unchanged, ports free, gate removed; worktree kept' } } }
```
The worktree `git status` lines are **report-only**, never a STOP. Expected: ` M next-env.d.ts` (measured on the box: `next build` adds the `.next/types/routes.d.ts` reference line). `next-env.d.ts` is tracked, unchanged by this PR, and next build and next dev rewrite it locally (N-G2). The worktree stays until Helder says otherwise; removing it (`git -C D:\JetBrains\RiderProjects\magneto-web worktree remove D:\JetBrains\RiderProjects\magneto-web-v168-test`) needs his own OK, as in docs/v165-prove-steps.md:15.

There is no live step in this slice; the API already serves the fields. After an authorized merge, Helder's usual update shows the card on real data. That is a separate, post-merge authorization (docs/v165-prove-steps.md:331–421 precedent).

