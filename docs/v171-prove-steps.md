# v1.71 prove steps (Windows, PowerShell 5.1)

Frozen human prove for the Mystique bill-check card polish. Paper r4 sha256 `f90a8bb5bf837a358da620bc6443cba7ab2af46358af31d2208b9886f5ae0f8d`. Helder accepted r4 with the defaults (Q-4 yes, Q-6 version 0.17.0 / title `Magneto — v0.17.0`, Q-7 no, Q-8 no, Q-9 no). One block per paste. On a failure the block prints STOP and does not continue. Do not put a real token in these blocks. The fake API listens on 127.0.0.1:8765 only and accepts only `dummy-v171-not-a-token`. Output in these blocks is `echo` only. No `.env` read. Never read, print, `cat` or `Get-Content` `.env.local` or any `.env` file.

The main clone is `D:\JetBrains\RiderProjects\magneto-web`. The test worktree is `D:\JetBrains\RiderProjects\magneto-web-v171-test`. Older test worktrees stay untouched. V0–V5 run only in that worktree, on the loopback fake and the dummy token. They do not touch the main clone's tracked files. V6 is a later run, only after Helder's own merge, and only in the main clone.

## Folded nits

- **N-1 / N-2.** The sweep gate is run on the box and its output is in the PR body. It must print exactly one line, and that line's text is the v1.68 README paragraph, byte-identical to README.md line 962 at `80244f7f34a1985bb2715e3117127f63de956398`. This doc does not repeat the old pin.
- **N-3.** `billcard-modules.d.ts` declares `shownCountLine(total: number): string | null` (null when n ≤ MAX_BILLS), `dueLine(amount_due_eur, other_charges_eur): string | null`, and the three constants `ROUTE_TOLERANCE_KWH`, `BILLS_INVALID_ERROR`, `BILLS_INVALID_HINT`.
- **N-4.** One dummy token name, `dummy-v171-not-a-token`. V5B checks the base URL and the token and STOPs before `npx --no-install next dev -H 127.0.0.1 -p 3001`.
- **N-5.** V0, V6a and V6c use one status rule. Exactly one status line, ` M next-env.d.ts`, is echoed as report-only. Any other line STOPs. Zero lines is clean and is OK. Two copies of that line STOP. Never fix that file with checkout or restore. V2 stays strict-empty: the worktree was just created, and `npm ci` does not rewrite `next-env.d.ts`. A dirty worktree at V2 means a tracked file changed.
- **N-6.** Helder copies the 40-hex merge SHA from the merged PR page in his own browser. The block checks `^[0-9a-f]{40}$` before comparing. An agent-relayed SHA is only a cross-check, never the value pasted into `$MERGE`. V6a requires `git @g rev-parse --abbrev-ref HEAD` = `main`. If main has moved past the merge, HEAD is not the merge SHA and V6b STOPs. That fails closed.
- **N-7.** Evidence item: V6 live shot from the main clone, with the V6b `rev-parse HEAD` line equal to the merge sha and the V6a/V6c status lines.

## 7. Windows prove steps (Helder; PowerShell 5.1; ONE STAGE PER MESSAGE)

Precedent: docs/v168-prove-steps.md.

Rules for every block:
- the whole block is one `. { … }` script block, so a partial paste is a parse error and nothing runs (fails closed);
- never `& { }`;
- native commands run with `2>&1` under `$ErrorActionPreference = 'Continue'`, restored in `finally`;
- `} elseif` stays on the closing-brace line;
- no `node -e` / `node -p`;
- echo only;
- no stash, reset, clean, checkout, restore, add or lock overwrite in the main clone;
- loopback and the dummy token only in V0–V5; no `.env` read;
- every git call is `git @g` with `$g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false')`;
- write the gate file with `Set-Content -Encoding ascii`, not `>`;
- do not pass a path ending in `\` as a native argument;
- Helder stops only the processes he started (Ctrl+C).

**Window map:**

| Window | Blocks | Why |
|---|---|---|
| **W0** (one PowerShell window, start to end) | V0, V1, V2, V3, V4, V5 cleanup | `$PR_HEAD` and `$V0Ok`–`$V4Ok` live only in W0 |
| A (new, same Windows account, not elevated) | V5A fake | long-running; Ctrl+C to stop |
| B (new, same account) | V5B dev server | long-running; Ctrl+C to stop |
| C (new, same account) | V5C listener check | short; run once A and B are up, and again after every fake restart |

V6 is not in this window map. It is a new PowerShell window in the main clone, after the merge and after V5 cleanup.

**[V0] Pin and preflight (W0).** Resets every flag and removes the gate. Main-clone status uses N-5.
```powershell
. { $V0Ok = $false; $V1Ok = $false; $V2Ok = $false; $V3Ok = $false; $V4Ok = $false; $V0_MAIN_HEAD = $null; $v0Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; Remove-Item -LiteralPath $v0Gate -ErrorAction SilentlyContinue
  $v0Eap = $ErrorActionPreference; $v0Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v0Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false'); $v0D = @(); $v0H = @(); $v0N = @(); $v0C = @(1, 1, 1)
  $PR_HEAD = 'PASTE_PR_HEAD_FULL_SHA_HERE'
  try { $ErrorActionPreference = 'Continue'; $v0D = @(git -C $v0Main @g status --porcelain=v1 2>&1); $v0C[0] = $LASTEXITCODE; $v0H = @(git -C $v0Main @g rev-parse HEAD 2>&1); $v0C[1] = $LASTEXITCODE; $v0N = @(node --version 2>&1); $v0C[2] = $LASTEXITCODE } finally { $ErrorActionPreference = $v0Eap }
  $v0L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
  $v0Allow = @($v0D | Where-Object { [string]$_ -ceq ' M next-env.d.ts' }); $v0Other = @($v0D | Where-Object { [string]$_ -cne ' M next-env.d.ts' })
  $v0Allow | ForEach-Object { echo ('[V0] report-only main: ' + [string]$_) }
  if (Test-Path -LiteralPath $v0Gate) { echo 'STOP [V0] gate file could not be removed' } elseif ($PR_HEAD -notmatch '^[0-9a-f]{40}$') { echo 'STOP [V0] PR_HEAD' } elseif (@($v0C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [V0] exit ' + ($v0C -join ',')) } elseif ($v0Other.Count -ne 0 -or $v0Allow.Count -gt 1) { echo 'STOP [V0] main clone status' } elseif (Test-Path -LiteralPath $v0Test) { echo 'STOP [V0] test dir exists' } elseif ($v0L.Count -ne 0) { echo 'STOP [V0] port 8765 or 3001 in use' } else { $V0_MAIN_HEAD = [string]$v0H[0]; $V0Ok = $true; echo ('[V0] OK PR_HEAD=' + $PR_HEAD + ' mainHEAD=' + $V0_MAIN_HEAD + ' node=' + [string]$v0N[0]) } }
```

**[V1] Detached worktree at the PR head; base, files, lock, env names (W0).**
```powershell
. { $V1Ok = $false; $v1Eap = $ErrorActionPreference; $v1Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v1Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v1Base = '80244f7f34a1985bb2715e3117127f63de956398'; $v1Lock = 'f3a62b793183f8259afb1b46e6ca76cc5ff289e2'; $g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false')
  $v1Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local'); $v1H = @(); $v1MB = @(); $v1F = @(); $v1LB = @(); $v1T = @(); $v1X = @(); $v1C = @(1, 1, 1, 1, 1, 1, 1, 1)
  if (-not $V0Ok) { echo 'STOP [V1] V0 not OK' } elseif ($PR_HEAD -notmatch '^[0-9a-f]{40}$') { echo 'STOP [V1] PR_HEAD' } elseif (Test-Path -LiteralPath $v1Test) { echo 'STOP [V1] test dir exists' } else {
    try { $ErrorActionPreference = 'Continue'; $null = @(git -C $v1Main @g fetch origin 2>&1); $v1C[0] = $LASTEXITCODE
      if ($v1C[0] -eq 0) { $null = @(git -C $v1Main @g worktree add --detach $v1Test $PR_HEAD 2>&1); $v1C[1] = $LASTEXITCODE }
      if ($v1C[1] -eq 0) { $v1H = @(git -C $v1Test @g rev-parse HEAD 2>&1); $v1C[2] = $LASTEXITCODE; $v1MB = @(git -C $v1Test @g merge-base $v1Base HEAD 2>&1); $v1C[3] = $LASTEXITCODE; $v1F = @(git -C $v1Test @g diff --no-renames --name-only $v1Base HEAD 2>&1); $v1C[4] = $LASTEXITCODE; $v1LB = @(git -C $v1Test @g rev-parse 'HEAD:package-lock.json' 2>&1); $v1C[5] = $LASTEXITCODE; $v1T = @(git -C $v1Test @g ls-files -- @v1Env 2>&1); $v1C[6] = $LASTEXITCODE; $v1X = @(git -C $v1Test @g ls-files -- '.env.example' 2>&1); $v1C[7] = $LASTEXITCODE } } finally { $ErrorActionPreference = $v1Eap }
    $v1E = @($v1Env | Where-Object { Test-Path -LiteralPath (Join-Path $v1Test $_) })
    echo ('[V1] report: tracked .env.example=' + ($v1X.Count -eq 1) + ' (never loaded, never read)')
    if (@($v1C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [V1] git exit ' + ($v1C -join ',')) } elseif ($v1H.Count -ne 1 -or [string]$v1H[0] -cne $PR_HEAD) { echo 'STOP [V1] head' } elseif ([string]$v1MB[0] -cne $v1Base) { echo 'STOP [V1] base is not 80244f7f' } elseif ($v1F.Count -ne 49) { echo ('STOP [V1] files ' + $v1F.Count) } elseif ([string]$v1LB[0] -cne $v1Lock) { echo 'STOP [V1] lock blob' } elseif ($v1T.Count -ne 0) { echo ('STOP [V1] tracked env file: ' + ($v1T -join ',')) } elseif ($v1E.Count -ne 0) { echo ('STOP [V1] env file present: ' + ($v1E -join ',')) } else { $V1Ok = $true; echo ('[V1] OK ' + $v1Test + ' at ' + $PR_HEAD + ' files=49 lock=' + $v1Lock + ' env names=0') }
  } }
```
The 49 files are the card, `lib/billcard.mjs`, `billcard-modules.d.ts`, `lib/magneto.ts` (inside `fetchMystiqueBillCheck` only), `app/page.tsx`, `package.json`, `package-lock.json`, `README.md`, the 34 check scripts named below, `scripts/fake-magneto-api-v171.mjs`, the five fixture bodies, and this doc. No `app/api/**` file.

**[V2] npm ci in the worktree (W0).** Strict empty after `npm ci` (N-5: this is the new worktree, not the main clone).
```powershell
. { $V2Ok = $false; $v2Eap = $ErrorActionPreference; $v2Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false'); $v2O = @(); $v2S = @(); $v2C = @(1, 1)
  if (-not $V1Ok) { echo 'STOP [V2] V1 not OK' } elseif (-not (Test-Path -LiteralPath (Join-Path $v2Test 'package-lock.json'))) { echo 'STOP [V2] no worktree' } else { Set-Location $v2Test
    try { $ErrorActionPreference = 'Continue'; $v2O = @(npm ci 2>&1); $v2C[0] = $LASTEXITCODE; $v2S = @(git -C $v2Test @g status --porcelain=v1 2>&1); $v2C[1] = $LASTEXITCODE } finally { $ErrorActionPreference = $v2Eap }
    $v2O | Select-Object -Last 4 | ForEach-Object { echo ([string]$_) }
    if ($v2C[0] -ne 0) { echo ('STOP [V2] npm ci exit ' + $v2C[0]) } elseif ($v2C[1] -ne 0 -or $v2S.Count -ne 0) { echo 'STOP [V2] worktree changed' } else { $V2Ok = $true; echo '[V2] OK' }
  } }
```

**[V3] The 39 CI checks plus typecheck (W0; before V4).** Includes `scripts/check-billcard.mjs`, `scripts/check-title-version.mjs` and `scripts/check-no-raw-html.mjs`.
```powershell
. { $V3Ok = $false; $v3Eap = $ErrorActionPreference; $v3Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v3Bad = @(); $v3Last = @()
  if (-not $V2Ok) { echo 'STOP [V3] V2 not OK' } else { Set-Location $v3Test
    $v3Runs = @(Select-String -Path (Join-Path $v3Test '.github\workflows\ci.yml') -Pattern 'node (scripts/check-[a-z0-9-]+\.mjs)(?!\s*--)' -AllMatches | ForEach-Object { $_.Matches } | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)
    if ($v3Runs.Count -ne 39) { echo ('STOP [V3] ci list ' + $v3Runs.Count) } else {
      try { $ErrorActionPreference = 'Continue'
        foreach ($v3S in $v3Runs) { $v3O = @(node $v3S 2>&1); if ($LASTEXITCODE -ne 0) { $v3Bad += $v3S }; if ($v3S -ceq 'scripts/check-billcard.mjs' -or $v3S -ceq 'scripts/check-title-version.mjs' -or $v3S -ceq 'scripts/check-no-raw-html.mjs') { $v3Last += [string]($v3O | Select-Object -Last 1) } }
        $null = @(npm run typecheck 2>&1); if ($LASTEXITCODE -ne 0) { $v3Bad += 'typecheck' } } finally { $ErrorActionPreference = $v3Eap }
      $v3Last | ForEach-Object { echo $_ }
      if ($v3Bad.Count -ne 0) { echo ('STOP [V3] ' + ($v3Bad -join ',')) } else { $V3Ok = $true; echo '[V3] OK 39 checks + typecheck' }
  } } }
```
Expected: `check-billcard: ok (95 asserts)`, `check-title-version: 10/10 PASS`, `check-no-raw-html: 130/130`, then `[V3] OK 39 checks + typecheck`. Tripwires: the card keeps the single JSX spread (`app/bill-check-card.tsx:{...(expr)}` and the J3 token string) and keeps `data-bill-alert`.

**[V4] Build (W0; env set in this process only; writes the gate only on OK).**
```powershell
. { $V4Ok = $false; $v4Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; Remove-Item -LiteralPath $v4Gate -ErrorAction SilentlyContinue; $v4Eap = $ErrorActionPreference; $v4Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v4O = @(); $v4C = 1
  $v4Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local')
  if (-not $V3Ok) { echo 'STOP [V4] V3 not OK' } else { Set-Location $v4Test; $env:MAGNETO_API_BASE_URL = 'http://127.0.0.1:8765'; $env:MAGNETO_API_TOKEN = 'dummy-v171-not-a-token'
    $v4E = @($v4Env | Where-Object { Test-Path -LiteralPath (Join-Path $v4Test $_) })
    if (Test-Path -LiteralPath $v4Gate) { echo 'STOP [V4] gate file could not be removed' } elseif ($env:MAGNETO_API_BASE_URL -cne 'http://127.0.0.1:8765') { echo 'STOP [V4] base url' } elseif ($env:MAGNETO_API_TOKEN -cne 'dummy-v171-not-a-token') { echo 'STOP [V4] token' } elseif ($v4E.Count -ne 0) { echo ('STOP [V4] env file present: ' + ($v4E -join ',')) } else {
      try { $ErrorActionPreference = 'Continue'; $v4O = @(npm run build 2>&1); $v4C = $LASTEXITCODE } finally { $ErrorActionPreference = $v4Eap }
      $v4O | Select-Object -Last 6 | ForEach-Object { echo ([string]$_) }
      if ($v4C -ne 0) { echo ('STOP [V4] build exit ' + $v4C) } else { Set-Content -LiteralPath $v4Gate -Value ('V4OK ' + $PR_HEAD) -Encoding ascii; $V4Ok = $true; echo ('[V4] OK gate=' + $v4Gate) }
  } } }
```
`next build` rewrites `next-env.d.ts` in the worktree. That is expected. Do not checkout or restore it. Do not re-run V3 after V4.

**[V5] Fake API and dev server.** Windows A, B and C, one block per message. Loopback only.

**[V5A] Window A: the fake.** Restart it for each mode by editing `$v5Mode` (Ctrl+C, then paste again):
```powershell
. { $v5Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v5Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; $g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false'); $v5Eap = $ErrorActionPreference; $v5H = @(); $v5HC = 1; $v5G = ''
  $v5Modes = @('401','nobills','invalid','503bare','503other','503html','empty','rows','rows3','rows4','many','slow','down'); $v5Mode = 'rows3'
  if (Test-Path -LiteralPath $v5Gate) { $v5G = [string](Get-Content -LiteralPath $v5Gate -TotalCount 1) }
  if (Test-Path -LiteralPath $v5Test) { try { $ErrorActionPreference = 'Continue'; $v5H = @(git -C $v5Test @g rev-parse HEAD 2>&1); $v5HC = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap } }
  if ($v5G -cnotmatch '^V4OK [0-9a-f]{40}$') { echo 'STOP [V5A] no V4 gate' } elseif ($v5HC -ne 0 -or ('V4OK ' + [string]$v5H[0]) -cne $v5G) { echo 'STOP [V5A] worktree HEAD is not the gated head' } elseif ($v5Modes -cnotcontains $v5Mode) { echo 'STOP [V5A] mode' } elseif (-not (Test-Path -LiteralPath (Join-Path $v5Test 'scripts\fake-magneto-api-v171.mjs'))) { echo 'STOP [V5A] no fake' } else { Set-Location $v5Test; $env:FAKE_MODE = $v5Mode; node scripts/fake-magneto-api-v171.mjs } }
```

**[V5B] Window B: the dev server, loopback only.** Base URL and token are checked before `npx` (N-4).
```powershell
. { $v5Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v5Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; $g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false'); $v5Eap = $ErrorActionPreference; $v5H = @(); $v5HC = 1; $v5G = ''
  $v5Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local')
  if (Test-Path -LiteralPath $v5Gate) { $v5G = [string](Get-Content -LiteralPath $v5Gate -TotalCount 1) }
  if (Test-Path -LiteralPath $v5Test) { try { $ErrorActionPreference = 'Continue'; $v5H = @(git -C $v5Test @g rev-parse HEAD 2>&1); $v5HC = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap } }
  $v5E = @($v5Env | Where-Object { Test-Path -LiteralPath (Join-Path $v5Test $_) })
  if ($v5G -cnotmatch '^V4OK [0-9a-f]{40}$') { echo 'STOP [V5B] no V4 gate' } elseif ($v5HC -ne 0 -or ('V4OK ' + [string]$v5H[0]) -cne $v5G) { echo 'STOP [V5B] worktree HEAD is not the gated head' } elseif ($v5E.Count -ne 0) { echo ('STOP [V5B] env file present: ' + ($v5E -join ',')) } else { Set-Location $v5Test; $env:MAGNETO_API_BASE_URL = 'http://127.0.0.1:8765'; $env:MAGNETO_API_TOKEN = 'dummy-v171-not-a-token'
    if ($env:MAGNETO_API_BASE_URL -cne 'http://127.0.0.1:8765') { echo 'STOP [V5B] base url' } elseif ($env:MAGNETO_API_TOKEN -cne 'dummy-v171-not-a-token') { echo 'STOP [V5B] token' } else { npx --no-install next dev -H 127.0.0.1 -p 3001 } } }
```

**[V5C] Window C: listener addresses, before any browsing.** Run it once A and B are both up, and again after every fake restart.
```powershell
. { $v5Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v5Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; $g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false'); $v5Eap = $ErrorActionPreference; $v5H = @(); $v5HC = 1; $v5G = ''
  if (Test-Path -LiteralPath $v5Gate) { $v5G = [string](Get-Content -LiteralPath $v5Gate -TotalCount 1) }
  if (Test-Path -LiteralPath $v5Test) { try { $ErrorActionPreference = 'Continue'; $v5H = @(git -C $v5Test @g rev-parse HEAD 2>&1); $v5HC = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap } }
  $v5L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
  $v5L | ForEach-Object { echo ('[V5C] listen ' + $_.LocalAddress + ':' + $_.LocalPort + ' pid=' + $_.OwningProcess) }
  $v5P = @($v5L | ForEach-Object { $_.LocalPort } | Sort-Object -Unique); $v5Bad = @($v5L | Where-Object { [string]$_.LocalAddress -cne '127.0.0.1' })
  if ($v5G -cnotmatch '^V4OK [0-9a-f]{40}$') { echo 'STOP [V5C] no V4 gate' } elseif ($v5HC -ne 0 -or ('V4OK ' + [string]$v5H[0]) -cne $v5G) { echo 'STOP [V5C] worktree HEAD is not the gated head' } elseif ($v5P.Count -ne 2) { echo ('STOP [V5C] need listeners on both 8765 and 3001, got ' + ($v5P -join ',')) } elseif ($v5Bad.Count -ne 0) { echo 'STOP [V5C] non-loopback listener' } else { echo '[V5C] OK every listener on 8765/3001 is 127.0.0.1' } }
```
Any `0.0.0.0`, `::` or LAN address is a STOP: Ctrl+C in A and B, and report.

**What each mode shows.** The 200 bodies are the fixture files, byte for byte, generated by running magneto-api `app/bill_check.py` at `4c8303bc` (file sha256 `2818a248dc86f573ed441ba30e171c6233f754e17d90886f7ee815dc5cfb787a`) with an empty environment, sockets blocked, today fixed at 2026-11-14, and synthetic snapshots. `json.dumps` indent 2, LF, trailing newline. Other cards show their own errors: the fake answers only bill-check.

| Mode | Card text | Tone |
|---|---|---|
| `401` | `unauthorized (check MAGNETO_API_TOKEN)` | red |
| `nobills` | `no bills yet (FastAPI 503)` | grey |
| `invalid` | `bills invalid (FastAPI 503)` plus the hint `bills.json must be {"bills":[…]}, UTF-8 without BOM, at most 256 KiB, a readable file` | amber, hint muted |
| `503bare` | `bill-check unavailable (HTTP 503)` | red |
| `503other` | `bill-check unavailable (HTTP 503)` | red |
| `503html` | `bill-check unavailable (HTTP 503)` | red |
| `empty` | `no bills in file` and no count line | grey |
| `rows3` | three rows, no count line. Newest: EDP 2026-11 `ok` / `within tolerance (route ±2 kWh)` / `route est. ours €65.62 · billed €65.62` / `due €77.55 · route est. other €11.93`. Then EDP 2026-10 `ok` / `check (route ±2 kWh)` / `route est. Δ +€1.64 (ours − billed)`. Then EDP 2026-09 `partial (late snapshot)` / `within tolerance (route ±2 kWh)`. Footer `route estimate at 0.1638 €/kWh · 0.2833 €/day (not the v1.70 bill pack)` | green, amber, green |
| `rows4` | the `rows3` rows plus `showing 3 of 4 bills (newest first)` above the footer | same, count muted |
| `many` | the `rows3` rows plus `showing 3 of 5 bills (newest first)`. The hidden rows are one invalid row with an end (`bad billed_kwh`) and one row with no end (`row not an object`) | same, count muted |
| `rows` | `showing 3 of 10 bills (newest first)`. Visible: pending `pending · waiting for the 14 Nov reading` and `route est. billed €25.16`; then the EDP 2026-11 within row; then the EDP 2026-10 check row. The body also has partial, unknown `counter decreased`, unknown `missing snapshot`, unknown `timezone unavailable`, and three invalid rows | pending plain, green, amber |
| `slow` | `bill-check timeout` after the 5 s proxy cap (the fake waits 6 s) | red |
| `down` | `bill-check unreachable` (the fake drops the socket) | red |

`rows3` carries `data-bill-alert` because the check row's raw verdict is `check`. The verdict line is `verdictText`; the tone still comes from the raw verdict.

Shots of the bill-check card: `v171-401.png`, `v171-nobills.png`, `v171-invalid.png`, `v171-503bare.png`, `v171-503other.png`, `v171-503html.png`, `v171-empty.png`, `v171-rows.png`, `v171-rows3.png`, `v171-rows4.png`, `v171-many.png`, `v171-slow.png`, `v171-down.png`. For `slow` and `down`, reload once so the card leaves `loading…`.

**Fixture sha256** (committed LF bytes):

| File | sha256 |
|---|---|
| `scripts/fixtures/bill-check-bodies/empty.json` | `97d6f27f0ad126f2ba9df29bd60045efcf7d31c8577e9c4b6ed28f1d88fa792a` |
| `scripts/fixtures/bill-check-bodies/rows3.json` | `923e6ae74b36c8e86fb28bd43e84b7741680249cc849eec541a10e97b710c1e9` |
| `scripts/fixtures/bill-check-bodies/rows4.json` | `97a1a5b8a39cc4661d9a0b8116622ff1f610d5a4d733ba69b34106a8b96324cb` |
| `scripts/fixtures/bill-check-bodies/many.json` | `3b55ebf915b8f5e6c4e972998ff31c86fa68e62bd7f9a3c0dcaa21545850cdb9` |
| `scripts/fixtures/bill-check-bodies/rows.json` | `3e5106761ee558f9810290dda082ca3f2a171a1b6a746b57f8edebb552b2a2ad` |

**The 34 check scripts** whose version pins move with package 0.17.0, each `scripts/<name>.mjs`: check-banner-top, check-bar-sr, check-billcard, check-bus, check-continuity-card, check-days-nits, check-days-range, check-days, check-dht-stats, check-dst-offset, check-energy-cost, check-energy-months, check-energy-polish, check-energy-snapshot, check-hours, check-ingest, check-inputs-batch, check-inputs, check-leaves-age, check-link-health, check-loadshed-summary, check-loadshed, check-mystique-snapshot, check-nearlimit-card, check-nearlimit-recent, check-nearlimit, check-offline, check-peak, check-power-stats, check-relays, check-snapshot, check-sr-axis, check-sr-dst, check-sr-week.

`ROUTE_TOLERANCE_KWH` is 2 and must change with magneto-api `app/bill_check.py:33` at `4c8303bc`. The bill-check 503 allow-list is local to this card. Other cards keep their own bare-503 text.

**[V5 cleanup] (W0).** First Ctrl+C in Window B, then in Window A. Close A, B and C. Then:
```powershell
. { $v5Eap = $ErrorActionPreference; $v5Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v5Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v5Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; $g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false'); $v5D = @(); $v5H = @(); $v5R = @(); $v5C = @(1, 1, 1)
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue
  if ($null -eq $V0_MAIN_HEAD) { echo 'STOP [V5cleanup] V0 never OK in this window' } else {
    $v5L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
    if ($v5L.Count -ne 0) { echo 'STOP [V5cleanup] a listener is still up' } else {
      try { $ErrorActionPreference = 'Continue'; $v5R = @(git -C $v5Main @g worktree remove --force $v5Test 2>&1); $v5C[0] = $LASTEXITCODE; $v5D = @(git -C $v5Main @g status --porcelain=v1 2>&1); $v5C[1] = $LASTEXITCODE; $v5H = @(git -C $v5Main @g rev-parse HEAD 2>&1); $v5C[2] = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap }
      Remove-Item -LiteralPath $v5Gate -ErrorAction SilentlyContinue
      $v5Allow = @($v5D | Where-Object { [string]$_ -ceq ' M next-env.d.ts' }); $v5Other = @($v5D | Where-Object { [string]$_ -cne ' M next-env.d.ts' })
      $v5Allow | ForEach-Object { echo ('[V5cleanup] report-only main: ' + [string]$_) }
      if (@($v5C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [V5cleanup] git exit ' + ($v5C -join ',')) } elseif ($v5Other.Count -ne 0 -or $v5Allow.Count -gt 1) { echo 'STOP [V5cleanup] main clone status' } elseif ([string]$v5H[0] -cne $V0_MAIN_HEAD) { echo 'STOP [V5cleanup] main HEAD moved' } elseif (Test-Path -LiteralPath $v5Test) { echo 'STOP [V5cleanup] worktree still present' } elseif (Test-Path -LiteralPath $v5Gate) { echo 'STOP [V5cleanup] gate file still present' } else { echo '[V5cleanup] OK worktree removed, gate removed, main HEAD unchanged' } } } }
```
`worktree remove` uses `--force` because V4 rewrites `next-env.d.ts` in the worktree and checkout/restore are banned. The remove drops that worktree only. It does not change the main clone's files.

## V6 Live (main clone, after Helder's own merge)

Only after Helder's merge OK, the merge, and the V5 cleanup. One PowerShell window in `D:\JetBrains\RiderProjects\magneto-web`. This is the only live call. One shot of the card as it is live: `bills invalid` plus the hint, or the EDP 2026-11 row. Next loads the existing `.env.local` itself. No token handling in the shell. Never read `.env.local`.

**[V6a] Preflight.** Branch `main`, N-5 status, port 3000 free.
```powershell
. { $V6aOk = $false; $V6bOk = $false; $V6cOk = $false; $v6Eap = $ErrorActionPreference; $v6Main = 'D:\JetBrains\RiderProjects\magneto-web'; $g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false'); $v6D = @(); $v6B = @(); $v6C = @(1, 1)
  try { $ErrorActionPreference = 'Continue'; $v6D = @(git -C $v6Main @g status --porcelain=v1 2>&1); $v6C[0] = $LASTEXITCODE; $v6B = @(git -C $v6Main @g rev-parse --abbrev-ref HEAD 2>&1); $v6C[1] = $LASTEXITCODE } finally { $ErrorActionPreference = $v6Eap }
  $v6L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 3000 })
  $v6Allow = @($v6D | Where-Object { [string]$_ -ceq ' M next-env.d.ts' }); $v6Other = @($v6D | Where-Object { [string]$_ -cne ' M next-env.d.ts' })
  $v6Allow | ForEach-Object { echo ('[V6a] report-only: ' + [string]$_) }
  if (@($v6C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [V6a] exit ' + ($v6C -join ',')) } elseif ([string]$v6B[0] -cne 'main') { echo 'STOP [V6a] branch is not main' } elseif ($v6Other.Count -ne 0 -or $v6Allow.Count -gt 1) { echo 'STOP [V6a] status' } elseif ($v6L.Count -ne 0) { echo 'STOP [V6a] port 3000 in use' } else { $V6aOk = $true; echo '[V6a] OK branch=main port 3000 free' } }
```

**[V6b] Fast-forward and merge SHA.** Paste into `$MERGE` the 40-hex SHA Helder copied from the merged PR page ("merged commit"). An agent-relayed SHA is only a cross-check, never this value. If main has moved past the merge, HEAD will not equal `$MERGE` and this block STOPs (fail closed).
```powershell
. { $V6bOk = $false; $v6Eap = $ErrorActionPreference; $v6Main = 'D:\JetBrains\RiderProjects\magneto-web'; $g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false'); $v6P = @(); $v6H = @(); $v6C = @(1, 1)
  $MERGE = 'PASTE_MERGE_SHA_FROM_THE_MERGED_PR_PAGE'
  if (-not $V6aOk) { echo 'STOP [V6b] V6a not OK' } elseif ($MERGE -notmatch '^[0-9a-f]{40}$') { echo 'STOP [V6b] merge sha' } else {
    try { $ErrorActionPreference = 'Continue'; $v6P = @(git -C $v6Main @g pull --ff-only 2>&1); $v6C[0] = $LASTEXITCODE
      if ($v6C[0] -eq 0) { $v6H = @(git -C $v6Main @g rev-parse HEAD 2>&1); $v6C[1] = $LASTEXITCODE } } finally { $ErrorActionPreference = $v6Eap }
    $v6P | Select-Object -Last 4 | ForEach-Object { echo ([string]$_) }
    if ($v6C[0] -ne 0) { echo 'STOP [V6b] pull not fast-forward' } elseif ($v6C[1] -ne 0) { echo 'STOP [V6b] rev-parse' } elseif ([string]$v6H[0] -cne $MERGE) { echo 'STOP [V6b] HEAD is not the merge sha' } else { $V6bOk = $true; echo ('[V6b] OK HEAD=' + [string]$v6H[0]) } } }
```

**[V6c] npm ci, then status (N-5).** A lock change shows up as another status line and STOPs.
```powershell
. { $V6cOk = $false; $v6Eap = $ErrorActionPreference; $v6Main = 'D:\JetBrains\RiderProjects\magneto-web'; $g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false'); $v6O = @(); $v6D = @(); $v6C = @(1, 1)
  if (-not $V6bOk) { echo 'STOP [V6c] V6b not OK' } else { Set-Location $v6Main
    try { $ErrorActionPreference = 'Continue'; $v6O = @(npm ci 2>&1); $v6C[0] = $LASTEXITCODE; $v6D = @(git -C $v6Main @g status --porcelain=v1 2>&1); $v6C[1] = $LASTEXITCODE } finally { $ErrorActionPreference = $v6Eap }
    $v6O | Select-Object -Last 4 | ForEach-Object { echo ([string]$_) }
    $v6Allow = @($v6D | Where-Object { [string]$_ -ceq ' M next-env.d.ts' }); $v6Other = @($v6D | Where-Object { [string]$_ -cne ' M next-env.d.ts' })
    $v6Allow | ForEach-Object { echo ('[V6c] report-only: ' + [string]$_) }
    if ($v6C[0] -ne 0) { echo ('STOP [V6c] npm ci exit ' + $v6C[0]) } elseif ($v6C[1] -ne 0 -or $v6Other.Count -ne 0 -or $v6Allow.Count -gt 1) { echo 'STOP [V6c] status' } else { $V6cOk = $true; echo '[V6c] OK' } } }
```

**[V6d] Dev server on port 3000.** `npm run dev` is `next dev -H 0.0.0.0 -p 3000`. Shot of the bill-check card, then Ctrl+C. Nothing else to remove.
```powershell
. { if (-not $V6cOk) { echo 'STOP [V6d] V6c not OK' } else { Set-Location 'D:\JetBrains\RiderProjects\magneto-web'; npm run dev } }
```

## Evidence

PR head 40-hex; merge tree equal to the head tree; CI run and job IDs with the check-billcard and check-title-version lines; the per-assert fail log on `80244f7f34a1985bb2715e3117127f63de956398` and the pass on the head; diff stat against the file list; lock blob before and after; the fixture sha256 list; one shot per mode above (including `503other`, `503html`, `rows3`, `many`); V6 live shot from the main clone, with the V6b `rev-parse HEAD` line equal to the merge sha and the V6a/V6c status lines. Helder's ACCEPT, OK to run, and merge OK are each in his own words.
