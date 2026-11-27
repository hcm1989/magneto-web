# v1.77 prove steps (Helder runs; one stage per message; STOP is fail-closed)

Web only. Nothing is deployed, applied or restarted on Magneto. No command touches 192.168.68.109. The live card on the Pi keeps whatever build Helder last deployed until he deploys a merged release himself, in a later item.

Loopback only: 127.0.0.1:8765 (the v177 fake) and 127.0.0.1:3001 (next dev). Only the dummy token `dummy-v177-not-a-token`, typed into a SecureString and cleared in `finally`. No block reads or prints `.env` or `.env.local`. Blocks only test that env file names are absent.

Shots folder: `%USERPROFILE%\Pictures\magneto-v177\`

Six shots, each present, non-empty, and six distinct SHA256 values. Attach them to the chat. They are not committed.

Paper r2 sha256 `c77fd260a960579a0984fb01479ee8cb62444059ff0b8d18afd4295b687dbeb8`. Teca r2 review sha256 `ad2c450d55b4b17d882362fa43e7d8305431d99e9243087315404ad4399af46a`. Q1 = B: package stays 0.18.0. This file is paper r2 §7.3, plus the shot table from §7.4.

## Folded nits (Teca r2; these override the paper where they differ)

Paper r2 §9.2 pins the block bytes. Teca's r2 nits n-1, n-2 and n-3 change three of those blocks, so the shipped P0, P1 and P2 are not byte-identical to the paper. The paper hashes are the pre-nit pins. Follow the blocks in this file.

| block | paper r2 sha256 (pre-nit) | what changed |
|---|---|---|
| P0 | `d84f230832a5cae86a2a17545662924617d620ff5f3bc1d17bdf220ed6ed2ceb` | **n-1.** Write-once names are `$P77Ok` and `$P77_HEAD`, not `$P0Ok` and `$P0_HEAD`. The already-ran STOP names `%TEMP%\magneto-v177-evidence\p0.txt`. |
| P1 | `28e7cc7658d36da68eda1e5439cc77999124b1f83df685e8ae7b3701438871ee` | **n-2.** A HEAD/branch mismatch STOP and a status/diff/untracked mismatch STOP each print pin and now. Nothing is fetched on those STOPs. |
| P2 | `b3ea20c49089cb852cc912a7d2c04365a9d3c4669ee772d6eff905a2e8ac44c8` | **n-3.** The EOL screen is `(^|\s)(i|w)/(crlf|mixed)`. Paper N-9 had dropped the `(^|\s)` anchor. |

P3, P4, P5, P6F, P6D, P6L, P6P, P7 and P7n are the paper r2 fences, unchanged. Their §9.2 hashes still apply: P3 `ea157ea29cd1a02c21a4181d7666937007252872eb441afabb15616485709362`, P4 `d05adf3e563fccfbd8c55a4b4c8670c93d60e245cb41635b3025af31d76ca495`, P5 `bf303d6f9c3da15f7d554e3927eb3b1ee6697219b8d2a82d06df441547a8b03b`, P6F `88140e7653fbe550ad40548c697a478d937813a4af2309a3ee8299d87e12a498`, P6D `c72af9719c9d812df5e8efea0f3bcd30a6402975783e2e25e2fe8049dba23fd8`, P6L `31528b97a5d9e7a79cad2cb0c5fe87faaf99f44f00d7b893fdd2214c7950810a`, P6P `beda94f96391c546f8fce513829a14317ae18aa24601df4b7ebaa0f57b91c2fc`, P7 `f2429e7c3d664f05d4138c0e8487c31e24dda2d51308e627521796acd5bc287b`, P7n `72b21f1f4500b92521269e44cde68b7105bc416887bc07e55581d9ccca0e0278`.

**Operating note (not a defect).** `%TEMP%\magneto-v177-evidence\p0.txt` must not exist before the first P0. If it does, or if P0's output is lost, recovery needs Helder's own words and a new paper revision.

## 7.4 What each mode must show

Fixture `as_of` is `2026-10-26T23:41:00+00:00`.

| shot | fake mode | card |
|---|---|---|
| `ok.png` | `ok`: recorded online-complete, byte for byte (`rejected_payloads` 0) | as on main: ONLINE / since 23:12, and no rejected line |
| `rejected.png` | `rejected`: synthetic, online-complete with `totals.rejected_payloads = 2` | as `ok` plus `bad status payloads ignored: 2 since API start` |
| `absent.png` | `absent`: synthetic, the key deleted | as `ok`, no line |
| `bad.png` | `bad`: synthetic, `rejected_payloads = -1` (after Ctrl+F5) | `link health unavailable (bad payload)` |
| `keep.png` | start in `rejected`, load, then Ctrl+C F and re-paste P6F with `401`; wait one poll (at most 30 s) | dimmed card with the line, footer `unauthorized (check MAGNETO_API_TOKEN) · last update 23:41` |
| `down.png` | Ctrl+C F, wait more than 3 polls (more than 90 s) or Ctrl+F5 | `link health unreachable` |

## Windows rules

Rules for every block:

- the whole block is one `. { … }`, so a partial paste is a parse error and nothing runs (fails closed);
- `} elseif` stays on the closing-brace line;
- native commands run with `2>&1` under `$ErrorActionPreference = 'Continue'`, restored in `finally`;
- echo only;
- git always runs as `git -C <dir> @g …` with `$g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false','--no-optional-locks')`;
- hashes are upper-case SHA-256 compared with `-cne`;
- the gate file is written with `Set-Content -Encoding Ascii`;
- every STOP fails closed: it sets no OK flag and the next block refuses to run. A STOP is harmless: fix the cause it names and re-paste the same block (except P0, which is write-once);
- no `&` call operator and no `.Invoke(`: the hash helper is an in-block function `function H77 { param($x) … }`, called as `H77 $p0S`;
- every `git fetch` carries `--no-tags`. The only fetch in the blocks is P1's `git -C $p1Main @g -c gc.auto=0 -c maintenance.auto=false fetch --no-tags origin $PR_HEAD`. The only fetch in the checks is `--base`'s `git fetch --depth=1 --no-tags`, which P4 disables with `LINK_REJ_NO_FETCH=1`;
- `NEXT_TELEMETRY_DISABLED=1` is set in-process for `next build` (P5) and `next dev` (P6D), and removed in `finally`.

**Write-once P0 and pinned literals.** P0 STOPs without touching anything when `$P77Ok` is already set, when `$P77_HEAD` exists in this window, or when its output file `%TEMP%\magneto-v177-evidence\p0.txt` already exists (`never overwritten`). On OK it writes that file once (`Set-Content -Encoding Ascii`) and prints the five `[P0]` lines. Helder sends them to Benje. Nadinho returns P1, P7 and P7n with the five values filled into `PASTE_P0_HEAD`, `PASTE_P0_BRANCH`, `PASTE_P0_STATUS`, `PASTE_P0_DIFF` and `PASTE_P0_UNTRACKED`. P1, P7 and P7n compare the main clone against those literals only. They use the file only as the marker that P0 ran. P1 checks the main clone against the pins before it fetches, so a mismatch STOPs with nothing fetched. If W7 is closed, P7n works in any new window. Recovery after a lost P0 needs Helder's own words and a new paper revision.

Main clone `D:\JetBrains\RiderProjects\magneto-web`: read-only. No clean, reset, stash, checkout, restore, add, pull, npm or lock overwrite, and no gitconfig, `.gitattributes` or autocrlf change. The only writes that touch its `.git` are P1's `fetch --no-tags origin <PR_HEAD>` with `-c gc.auto=0 -c maintenance.auto=false` (objects + FETCH_HEAD; no ref update; no auto-gc or maintenance) and P2's `worktree add` (`.git/worktrees/…`). Separate LF worktree `D:\JetBrains\RiderProjects\magneto-web-v177-pr` (detached at the PR head). Ports 8765 (fake) and 3001 (next dev), loopback only. Dummy token `dummy-v177-not-a-token` is typed into `Read-Host -AsSecureString` and checked by hash only (`29DF987C422CFAE3037A30863CB0BB6445A1B2A072C84D0DCF7731496C10E08B`). It is never echoed. Helder stops only what he started: Ctrl+C in F and D, whose PIDs P6L prints. No block kills any process.

Windows: **W7** is the main PowerShell (P0–P5, P7). **New window** (any, same account): P7n. **F** runs the fake (P6F). **D** runs next dev (P6D). **L** runs the listener check and probe (P6L, P6P). F, D and L must be the same Windows account as W7, not elevated (`%TEMP%` gate).

Pins only the PR can give are filled into `PASTE_PR_HEAD` and `PASTE_PR_TREE` before P1. The 9-file list (Q1 = B) is pre-filled in P1. The P0 values are `PASTE_P0_*` until Helder's P0 lines come back. Edit only a `PASTE_*` literal, or `$f6Mode` / `$n7Stage` where a block says so.

**[P0] Main-clone snapshot and preflight (W7). Write-once.** Send the five `[P0]` lines to Benje. A second paste never overwrites anything. n-1: `$P77Ok` / `$P77_HEAD`, and the already-ran STOP names the evidence file.

```powershell
. { $p0Ev = Join-Path $env:TEMP 'magneto-v177-evidence'; $p0Out = Join-Path $p0Ev 'p0.txt'
  if ($P77Ok -or ($null -ne (Get-Variable -Name P77_HEAD -Scope Global -ErrorAction SilentlyContinue))) { echo ('STOP [P0] P0 already ran in this window: never overwritten; send the earlier [P0] lines to Benje from ' + $p0Out) } elseif (Test-Path -LiteralPath $p0Out) { echo ('STOP [P0] P0 output already exists: never overwritten; send its five lines to Benje: ' + $p0Out) } else {
    $p0Eap = $ErrorActionPreference; $p0Main = 'D:\JetBrains\RiderProjects\magneto-web'; $p0Wt = 'D:\JetBrains\RiderProjects\magneto-web-v177-pr'; $p0Gate = Join-Path $env:TEMP 'magneto-v177-gate.txt'
    $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false', '--no-optional-locks')
    function H77 { param($x) $s = [string]::Join("`n", @($x | ForEach-Object { [string]$_ })); $a = [System.Security.Cryptography.SHA256]::Create(); try { -join ($a.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($s)) | ForEach-Object { $_.ToString('X2') }) } finally { $a.Dispose() } }
    $p0C = @(1, 1, 1, 1, 1); $p0H = @(); $p0B = @(); $p0S = @(); $p0D = @(); $p0U = @()
    Remove-Item -LiteralPath $p0Gate -ErrorAction SilentlyContinue
    try { $ErrorActionPreference = 'Continue'
      $p0H = @(git -C $p0Main @g rev-parse HEAD 2>&1); $p0C[0] = $LASTEXITCODE
      $p0B = @(git -C $p0Main @g rev-parse --abbrev-ref HEAD 2>&1); $p0C[1] = $LASTEXITCODE
      $p0S = @(git -C $p0Main @g status --porcelain=v1 --untracked-files=all 2>&1); $p0C[2] = $LASTEXITCODE
      $p0D = @(git -C $p0Main @g diff --no-ext-diff --no-color 2>&1); $p0C[3] = $LASTEXITCODE
      $p0U = @(git -C $p0Main @g ls-files --others --exclude-standard 2>&1); $p0C[4] = $LASTEXITCODE
    } finally { $ErrorActionPreference = $p0Eap }
    $p0L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
    if (@($p0C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P0] git exit ' + ($p0C -join ',')) } elseif ([string]$p0H[0] -cnotmatch '^[0-9a-f]{40}$') { echo 'STOP [P0] head' } elseif ([string]$p0B[0] -cnotmatch '^[A-Za-z0-9._/-]{1,100}$') { echo 'STOP [P0] branch' } elseif (Test-Path -LiteralPath $p0Gate) { echo 'STOP [P0] gate file could not be removed' } elseif (Test-Path -LiteralPath $p0Wt) { echo 'STOP [P0] worktree dir exists' } elseif ($p0L.Count -ne 0) { echo 'STOP [P0] port 8765 or 3001 in use' } else {
      $p0Lines = @(('[P0] head=' + [string]$p0H[0]), ('[P0] branch=' + [string]$p0B[0]), ('[P0] status=' + (H77 $p0S)), ('[P0] diff=' + (H77 $p0D)), ('[P0] untracked=' + (H77 $p0U)))
      $null = New-Item -ItemType Directory -Path $p0Ev -Force -ErrorAction SilentlyContinue
      if (Test-Path -LiteralPath $p0Out) { echo 'STOP [P0] P0 output appeared during this run: never overwritten' } else { Set-Content -LiteralPath $p0Out -Value $p0Lines -Encoding Ascii
        if (-not (Test-Path -LiteralPath $p0Out -PathType Leaf)) { echo 'STOP [P0] P0 output not written' } else { $global:P77_HEAD = [string]$p0H[0]; $global:P77Ok = $true; $p0Lines | ForEach-Object { echo $_ }; echo ('[P0] OK written once to ' + $p0Out + ' (send the five lines to Benje)') } }
  } } }
```

**[P1] Main equals the P0 literals, then fetch the PR head (`--no-tags`, no gc) and pin head, tree, base and files (W7).** Paste the five `PASTE_P0_*` and the two `PASTE_PR_*` literals. n-2: the two mismatch STOPs print current against pin, and they run before the fetch.

```powershell
. { $P1Ok = $false; $p1Eap = $ErrorActionPreference; $p1Main = 'D:\JetBrains\RiderProjects\magneto-web'; $p1Base = '559ea1e04e32bbc374d6645e8c39f1ca6df0c77b'; $p1P0Out = Join-Path (Join-Path $env:TEMP 'magneto-v177-evidence') 'p0.txt'
  $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false', '--no-optional-locks')
  function H77 { param($x) $s = [string]::Join("`n", @($x | ForEach-Object { [string]$_ })); $a = [System.Security.Cryptography.SHA256]::Create(); try { -join ($a.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($s)) | ForEach-Object { $_.ToString('X2') }) } finally { $a.Dispose() } }
  $p1PinH = 'PASTE_P0_HEAD'; $p1PinB = 'PASTE_P0_BRANCH'; $p1PinS = 'PASTE_P0_STATUS'; $p1PinD = 'PASTE_P0_DIFF'; $p1PinU = 'PASTE_P0_UNTRACKED'
  $PR_HEAD = 'PASTE_PR_HEAD'; $p1Tree = 'PASTE_PR_TREE'
  $p1Files = @('.github/workflows/ci.yml', 'README.md', 'app/sabretooth-link-health-card.tsx', 'docs/v177-prove-steps.md', 'lib/link-health.mjs', 'offline-modules.d.ts', 'scripts/check-link-health.mjs', 'scripts/check-link-rejected.mjs', 'scripts/fake-magneto-api-v177.mjs')
  $p1PinsOk = ($p1PinH -cmatch '^[0-9a-f]{40}$') -and ($p1PinB -cmatch '^[A-Za-z0-9._/-]{1,100}$') -and -not ($p1PinB.StartsWith('PASTE_', [System.StringComparison]::Ordinal)) -and ($p1PinS -cmatch '^[0-9A-F]{64}$') -and ($p1PinD -cmatch '^[0-9A-F]{64}$') -and ($p1PinU -cmatch '^[0-9A-F]{64}$')
  $p1C = @(1, 1, 1, 1, 1, 1, 1, 1, 1, 1); $p1T = @(); $p1R = @(); $p1MB = @(); $p1F = @(); $p1H = @(); $p1B = @(); $p1S = @(); $p1D = @(); $p1U = @()
  if (-not (Test-Path -LiteralPath $p1P0Out -PathType Leaf)) { echo 'STOP [P1] P0 output missing: P0 never OK' } elseif (-not $p1PinsOk) { echo 'STOP [P1] PASTE_P0_* literals not pasted or damaged' } elseif ($PR_HEAD -cnotmatch '^[0-9a-f]{40}$') { echo 'STOP [P1] PR_HEAD' } elseif ($p1Tree -cnotmatch '^[0-9a-f]{40}$') { echo 'STOP [P1] PR_TREE' } else {
    try { $ErrorActionPreference = 'Continue'
      $p1H = @(git -C $p1Main @g rev-parse HEAD 2>&1); $p1C[0] = $LASTEXITCODE
      $p1B = @(git -C $p1Main @g rev-parse --abbrev-ref HEAD 2>&1); $p1C[1] = $LASTEXITCODE
      $p1S = @(git -C $p1Main @g status --porcelain=v1 --untracked-files=all 2>&1); $p1C[2] = $LASTEXITCODE
      $p1D = @(git -C $p1Main @g diff --no-ext-diff --no-color 2>&1); $p1C[3] = $LASTEXITCODE
      $p1U = @(git -C $p1Main @g ls-files --others --exclude-standard 2>&1); $p1C[4] = $LASTEXITCODE
      if ([string]$p1H[0] -ceq $p1PinH -and [string]$p1B[0] -ceq $p1PinB -and (H77 $p1S) -ceq $p1PinS -and (H77 $p1D) -ceq $p1PinD -and (H77 $p1U) -ceq $p1PinU) {
        $null = @(git -C $p1Main @g -c gc.auto=0 -c maintenance.auto=false fetch --no-tags origin $PR_HEAD 2>&1); $p1C[5] = $LASTEXITCODE
        $p1T = @(git -C $p1Main @g cat-file -t $PR_HEAD 2>&1); $p1C[6] = $LASTEXITCODE
        $p1R = @(git -C $p1Main @g rev-parse ($PR_HEAD + '^{tree}') 2>&1); $p1C[7] = $LASTEXITCODE
        $p1MB = @(git -C $p1Main @g merge-base $p1Base $PR_HEAD 2>&1); $p1C[8] = $LASTEXITCODE
        $p1F = @(git -C $p1Main @g diff --no-renames --name-only $p1Base $PR_HEAD 2>&1); $p1C[9] = $LASTEXITCODE }
    } finally { $ErrorActionPreference = $p1Eap }
    $p1X = @(Compare-Object -CaseSensitive -ReferenceObject $p1Files -DifferenceObject @($p1F | ForEach-Object { [string]$_ }))
    if (@($p1C[0..4] | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P1] git exit ' + ($p1C -join ',')) } elseif ([string]$p1H[0] -cne $p1PinH -or [string]$p1B[0] -cne $p1PinB) { echo ('STOP [P1] main HEAD or branch is not the P0 pin (nothing fetched) head pin=' + $p1PinH + ' now=' + [string]$p1H[0] + ' branch pin=' + $p1PinB + ' now=' + [string]$p1B[0]) } elseif ((H77 $p1S) -cne $p1PinS -or (H77 $p1D) -cne $p1PinD -or (H77 $p1U) -cne $p1PinU) { echo ('STOP [P1] main clone is not the P0 pin (nothing fetched) status pin=' + $p1PinS + ' now=' + (H77 $p1S) + ' diff pin=' + $p1PinD + ' now=' + (H77 $p1D) + ' untracked pin=' + $p1PinU + ' now=' + (H77 $p1U)) } elseif (@($p1C[5..9] | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P1] git exit ' + ($p1C -join ',')) } elseif ([string]$p1T[0] -cne 'commit') { echo 'STOP [P1] not a commit' } elseif ([string]$p1R[0] -cne $p1Tree) { echo 'STOP [P1] tree' } elseif ([string]$p1MB[0] -cne $p1Base) { echo 'STOP [P1] base is not 559ea1e0' } elseif ($p1F.Count -ne $p1Files.Count -or $p1X.Count -ne 0) { echo ('STOP [P1] files ' + $p1F.Count) } else { $P1Ok = $true; echo ('[P1] OK head=' + $PR_HEAD + ' tree=' + $p1Tree + ' base=559ea1e0 files=' + $p1F.Count + '; main equals the P0 pins') }
  } }
```

**[P2] Separate LF worktree at the PR head (W7).** n-3: the EOL screen keeps the `(^|\s)` anchor.

```powershell
. { $P2Ok = $false; $p2Eap = $ErrorActionPreference; $p2Main = 'D:\JetBrains\RiderProjects\magneto-web'; $p2Wt = 'D:\JetBrains\RiderProjects\magneto-web-v177-pr'
  $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false', '--no-optional-locks')
  $p2Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local')
  $p2C = @(1, 1, 1, 1, 1); $p2H = @(); $p2E = @(); $p2S = @(); $p2T = @()
  if (-not $P1Ok) { echo 'STOP [P2] P1 not OK in this window' } elseif (Test-Path -LiteralPath $p2Wt) { echo 'STOP [P2] worktree dir exists' } else {
    try { $ErrorActionPreference = 'Continue'
      $null = @(git -C $p2Main @g worktree add --detach $p2Wt $PR_HEAD 2>&1); $p2C[0] = $LASTEXITCODE
      if ($p2C[0] -eq 0) { $p2H = @(git -C $p2Wt @g rev-parse HEAD 2>&1); $p2C[1] = $LASTEXITCODE; $p2E = @(git -C $p2Wt @g ls-files --eol 2>&1); $p2C[2] = $LASTEXITCODE; $p2S = @(git -C $p2Wt @g status --porcelain=v1 2>&1); $p2C[3] = $LASTEXITCODE; $p2T = @(git -C $p2Wt @g ls-files -- @p2Env 2>&1); $p2C[4] = $LASTEXITCODE }
    } finally { $ErrorActionPreference = $p2Eap }
    $p2Crlf = @($p2E | Where-Object { [string]$_ -cmatch '(^|\s)(i|w)/(crlf|mixed)' }); $p2N = @($p2Env | Where-Object { Test-Path -LiteralPath (Join-Path $p2Wt $_) })
    if (@($p2C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P2] git exit ' + ($p2C -join ',')) } elseif ([string]$p2H[0] -cne $PR_HEAD) { echo 'STOP [P2] worktree HEAD' } elseif ($p2Crlf.Count -ne 0) { echo ('STOP [P2] CRLF or mixed files: ' + $p2Crlf.Count) } elseif ($p2S.Count -ne 0) { echo 'STOP [P2] worktree not clean' } elseif ($p2T.Count -ne 0) { echo 'STOP [P2] tracked env file name' } elseif ($p2N.Count -ne 0) { echo ('STOP [P2] env file name present: ' + ($p2N -join ',')) } else { $P2Ok = $true; echo ('[P2] OK ' + $p2Wt + ' at ' + $PR_HEAD + ' LF only, clean, env names=0') }
  } }
```

Env files are only tested by name with `Test-Path`. They are never opened. The EOL screen matches `(^|\s)(i|w)/(crlf|mixed)` (Teca r2 n-3). A path that merely contains the letters `i/crlf` or `w/mixed` does not stop.

**[P3] npm ci in the worktree only (W7):**

```powershell
. { $P3Ok = $false; $p3Eap = $ErrorActionPreference; $p3Wt = 'D:\JetBrains\RiderProjects\magneto-web-v177-pr'; $p3Here = Get-Location
  $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false', '--no-optional-locks'); $p3O = @(); $p3S = @(); $p3C = @(1, 1)
  if (-not $P2Ok) { echo 'STOP [P3] P2 not OK in this window' } else {
    try { $ErrorActionPreference = 'Continue'; Set-Location -LiteralPath $p3Wt; $p3O = @(npm ci 2>&1); $p3C[0] = $LASTEXITCODE; $p3S = @(git -C $p3Wt @g status --porcelain=v1 2>&1); $p3C[1] = $LASTEXITCODE } finally { $ErrorActionPreference = $p3Eap; Set-Location -LiteralPath $p3Here }
    $p3O | Select-Object -Last 4 | ForEach-Object { echo ([string]$_) }
    if ($p3C[0] -ne 0) { echo ('STOP [P3] npm ci exit ' + $p3C[0]) } elseif ($p3C[1] -ne 0 -or $p3S.Count -ne 0) { echo 'STOP [P3] worktree changed' } else { $P3Ok = $true; echo '[P3] OK' }
  } }
```

**[P4] Every plain CI check, fail-on-main and typecheck (W7; before P5, because `next build` rewrites next-env.d.ts):**

```powershell
. { $P4Ok = $false; $p4Eap = $ErrorActionPreference; $p4Wt = 'D:\JetBrains\RiderProjects\magneto-web-v177-pr'; $p4Here = Get-Location; $p4N = 42; $p4Bad = @(); $p4Last = @(); $p4B = @(); $p4BC = 1
  if (-not $P3Ok) { echo 'STOP [P4] P3 not OK in this window' } else {
    $p4Runs = @(Select-String -LiteralPath (Join-Path $p4Wt '.github\workflows\ci.yml') -Pattern 'node (scripts/check-[a-z0-9-]+\.mjs)(?!\s*--)' -AllMatches | ForEach-Object { $_.Matches } | ForEach-Object { $_.Groups[1].Value } | Sort-Object -Unique)
    if ($p4Runs.Count -ne $p4N) { echo ('STOP [P4] ci list ' + $p4Runs.Count) } else {
      try { $ErrorActionPreference = 'Continue'; Set-Location -LiteralPath $p4Wt
        foreach ($p4S in $p4Runs) { $p4O = @(node $p4S 2>&1); if ($LASTEXITCODE -ne 0) { $p4Bad += $p4S }; if ($p4S -ceq 'scripts/check-link-rejected.mjs' -or $p4S -ceq 'scripts/check-link-health.mjs' -or $p4S -ceq 'scripts/check-title-version.mjs') { $p4Last += [string]($p4O | Select-Object -Last 1) } }
        $env:LINK_REJ_BASE = '559ea1e04e32bbc374d6645e8c39f1ca6df0c77b'; $env:LINK_REJ_NO_FETCH = '1'; $p4B = @(node scripts/check-link-rejected.mjs --base 2>&1); $p4BC = $LASTEXITCODE
        $null = @(npm run typecheck 2>&1); if ($LASTEXITCODE -ne 0) { $p4Bad += 'typecheck' }
      } finally { $ErrorActionPreference = $p4Eap; Remove-Item Env:LINK_REJ_BASE -ErrorAction SilentlyContinue; Remove-Item Env:LINK_REJ_NO_FETCH -ErrorAction SilentlyContinue; Set-Location -LiteralPath $p4Here }
      $p4Last | ForEach-Object { echo ([string]$_) }; echo ('[P4] base: ' + [string]($p4B | Select-Object -Last 1))
      if ($p4Bad.Count -ne 0) { echo ('STOP [P4] ' + ($p4Bad -join ',')) } elseif ($p4BC -ne 0 -or [string]($p4B | Select-Object -Last 1) -cne 'BASE-FAIL OK') { echo 'STOP [P4] fail-on-main' } else { $P4Ok = $true; echo ('[P4] OK ' + $p4N + ' checks + base + typecheck') }
  } } }
```

Expected last lines: `check-link-rejected: 9/9 PASS`, `check-link-health: 100/100 passed`, `check-title-version: 10/10 PASS`, `[P4] base: BASE-FAIL OK`. The base commit is already in the object store after P1, because it is an ancestor of the PR head, so `LINK_REJ_NO_FETCH=1` is safe.

**[P5] Dummy-env build (W7; env set in this process only; writes the gate only on OK):**

```powershell
. { $P5Ok = $false; $p5Eap = $ErrorActionPreference; $p5Wt = 'D:\JetBrains\RiderProjects\magneto-web-v177-pr'; $p5Here = Get-Location; $p5Gate = Join-Path $env:TEMP 'magneto-v177-gate.txt'; $p5Want = '29DF987C422CFAE3037A30863CB0BB6445A1B2A072C84D0DCF7731496C10E08B'; $p5O = @(); $p5C = 1; $p5Got = ''
  $p5Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local')
  Remove-Item -LiteralPath $p5Gate -ErrorAction SilentlyContinue
  if (-not $P4Ok) { echo 'STOP [P5] P4 not OK in this window' } elseif (@($p5Env | Where-Object { Test-Path -LiteralPath (Join-Path $p5Wt $_) }).Count -ne 0) { echo 'STOP [P5] env file name present' } elseif (Test-Path -LiteralPath $p5Gate) { echo 'STOP [P5] gate file could not be removed' } else {
    $p5Ss = Read-Host -AsSecureString 'type the dummy token (not shown)'; $p5Bs = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($p5Ss)
    try { $p5P = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p5Bs); $p5A = [System.Security.Cryptography.SHA256]::Create(); try { $p5Got = -join ($p5A.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($p5P)) | ForEach-Object { $_.ToString('X2') }) } finally { $p5A.Dispose() }
      if ($p5Got -cne $p5Want) { echo 'STOP [P5] not the dummy token' } else { $env:MAGNETO_API_BASE_URL = 'http://127.0.0.1:8765'; $env:MAGNETO_API_TOKEN = $p5P; $env:NEXT_TELEMETRY_DISABLED = '1'
        try { $ErrorActionPreference = 'Continue'; Set-Location -LiteralPath $p5Wt; $p5O = @(npm run build 2>&1); $p5C = $LASTEXITCODE } finally { $ErrorActionPreference = $p5Eap; Set-Location -LiteralPath $p5Here }
        $p5O | Select-Object -Last 6 | ForEach-Object { echo ([string]$_) }
        if ($p5C -ne 0) { echo ('STOP [P5] build exit ' + $p5C) } else { Set-Content -LiteralPath $p5Gate -Value ('V5OK ' + $PR_HEAD) -Encoding Ascii; $P5Ok = $true; echo ('[P5] OK gate=' + $p5Gate) } }
    } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p5Bs); $p5P = $null; Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:NEXT_TELEMETRY_DISABLED -ErrorAction SilentlyContinue }
  } }
```

**[P6F] Window F: the fake API (loopback, dummy only).** Edit only `$f6Mode`. Restart with Ctrl+C and a re-paste.

```powershell
. { $f6Eap = $ErrorActionPreference; $f6Wt = 'D:\JetBrains\RiderProjects\magneto-web-v177-pr'; $f6Gate = Join-Path $env:TEMP 'magneto-v177-gate.txt'; $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false', '--no-optional-locks'); $f6H = @(); $f6HC = 1; $f6G = ''
  $f6Modes = @('ok', 'rejected', 'absent', 'bad', '401', '404'); $f6Mode = 'rejected'
  if (Test-Path -LiteralPath $f6Gate) { $f6G = [string](Get-Content -LiteralPath $f6Gate -TotalCount 1) }
  if (Test-Path -LiteralPath $f6Wt) { try { $ErrorActionPreference = 'Continue'; $f6H = @(git -C $f6Wt @g rev-parse HEAD 2>&1); $f6HC = $LASTEXITCODE } finally { $ErrorActionPreference = $f6Eap } }
  if ($f6G -cnotmatch '^V5OK [0-9a-f]{40}$') { echo 'STOP [P6F] no P5 gate' } elseif ($f6HC -ne 0 -or ('V5OK ' + [string]$f6H[0]) -cne $f6G) { echo 'STOP [P6F] worktree HEAD is not the gated head' } elseif ($f6Modes -cnotcontains $f6Mode) { echo 'STOP [P6F] mode' } elseif (-not (Test-Path -LiteralPath (Join-Path $f6Wt 'scripts\fake-magneto-api-v177.mjs'))) { echo 'STOP [P6F] no fake' } else {
    try { Set-Location -LiteralPath $f6Wt; $env:FAKE_MODE = $f6Mode; echo ('[P6F] shell pid=' + $PID); node scripts/fake-magneto-api-v177.mjs } finally { Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue } } }
```

**[P6D] Window D: next dev on 127.0.0.1:3001 (dummy token via SecureString):**

```powershell
. { $d6Eap = $ErrorActionPreference; $d6Wt = 'D:\JetBrains\RiderProjects\magneto-web-v177-pr'; $d6Gate = Join-Path $env:TEMP 'magneto-v177-gate.txt'; $d6Want = '29DF987C422CFAE3037A30863CB0BB6445A1B2A072C84D0DCF7731496C10E08B'; $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false', '--no-optional-locks'); $d6H = @(); $d6HC = 1; $d6G = ''; $d6Got = ''
  $d6Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local')
  if (Test-Path -LiteralPath $d6Gate) { $d6G = [string](Get-Content -LiteralPath $d6Gate -TotalCount 1) }
  if (Test-Path -LiteralPath $d6Wt) { try { $ErrorActionPreference = 'Continue'; $d6H = @(git -C $d6Wt @g rev-parse HEAD 2>&1); $d6HC = $LASTEXITCODE } finally { $ErrorActionPreference = $d6Eap } }
  if ($d6G -cnotmatch '^V5OK [0-9a-f]{40}$') { echo 'STOP [P6D] no P5 gate' } elseif ($d6HC -ne 0 -or ('V5OK ' + [string]$d6H[0]) -cne $d6G) { echo 'STOP [P6D] worktree HEAD is not the gated head' } elseif (@($d6Env | Where-Object { Test-Path -LiteralPath (Join-Path $d6Wt $_) }).Count -ne 0) { echo 'STOP [P6D] env file name present' } else {
    $d6Ss = Read-Host -AsSecureString 'type the dummy token (not shown)'; $d6Bs = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($d6Ss)
    try { $d6P = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($d6Bs); $d6A = [System.Security.Cryptography.SHA256]::Create(); try { $d6Got = -join ($d6A.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($d6P)) | ForEach-Object { $_.ToString('X2') }) } finally { $d6A.Dispose() }
      if ($d6Got -cne $d6Want) { echo 'STOP [P6D] not the dummy token' } else { $env:MAGNETO_API_BASE_URL = 'http://127.0.0.1:8765'; $env:MAGNETO_API_TOKEN = $d6P; $env:NEXT_TELEMETRY_DISABLED = '1'; $d6P = $null; Set-Location -LiteralPath $d6Wt; echo ('[P6D] shell pid=' + $PID); npx --no-install next dev -H 127.0.0.1 -p 3001 }
    } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($d6Bs); $d6P = $null; Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:NEXT_TELEMETRY_DISABLED -ErrorAction SilentlyContinue }
  } }
```

`--no-install` makes npx fail instead of downloading.

**[P6L] Window L: listeners (after F and D are up, and after every fake restart):**

```powershell
. { $L6Ok = $false; $l6L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
  $l6L | ForEach-Object { echo ('[P6L] listen ' + $_.LocalAddress + ':' + $_.LocalPort + ' pid=' + $_.OwningProcess) }
  $l6P = @($l6L | ForEach-Object { $_.LocalPort } | Sort-Object -Unique); $l6Bad = @($l6L | Where-Object { [string]$_.LocalAddress -cne '127.0.0.1' })
  if ($l6P.Count -ne 2) { echo ('STOP [P6L] need 8765 and 3001, got ' + ($l6P -join ',')) } elseif ($l6Bad.Count -ne 0) { echo 'STOP [P6L] non-loopback listener' } else { $L6Ok = $true; echo '[P6L] OK every listener on 8765/3001 is 127.0.0.1 (these are the only PIDs started here)' } }
```

Any `0.0.0.0`, `::`, `::1` or LAN address is a STOP. Then Ctrl+C in D and F, and report.

**[P6P] Window L: proxy probe (fake mode `rejected` only; the body is never printed):**

```powershell
. { $r = $null; $p6St = 'none'
  if (-not $L6Ok) { echo 'STOP [P6P] P6L not OK in this window' } else {
    try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 10 -Uri 'http://127.0.0.1:3001/api/link-health' } catch { $r = $null; if ($_.Exception.Response) { $p6St = [string][int]$_.Exception.Response.StatusCode } }
    if ($null -eq $r) { echo ('STOP [P6P] no 2xx response; HTTP status=' + $p6St) } elseif ($r.StatusCode -ne 200) { echo ('STOP [P6P] HTTP ' + $r.StatusCode) } elseif ($r.Content -match 'dummy-v177' -or $r.Content -match 'Bearer') { echo 'STOP [P6P] token text in body' } elseif ($r.Content -match 'qe/asteroid-m') { echo 'STOP [P6P] topic in body' } elseif ($r.Content -cnotmatch '"rejected_payloads":2\b') { echo 'STOP [P6P] field not passed' } else { echo '[P6P] proxy OK (rejected_payloads passed, no token, no topic)' } } }
```

**[P7] Cleanup (W7; paste the five `PASTE_P0_*` literals; compares against them, not session vars).** First Ctrl+C in D, then in F (the only processes started here, PIDs as printed by P6L), and close F, D and L. Then, in W7:

```powershell
. { $p7Eap = $ErrorActionPreference; $p7Main = 'D:\JetBrains\RiderProjects\magneto-web'; $p7Wt = 'D:\JetBrains\RiderProjects\magneto-web-v177-pr'; $p7Gate = Join-Path $env:TEMP 'magneto-v177-gate.txt'; $p7Shots = Join-Path $env:USERPROFILE 'Pictures\magneto-v177'; $p7P0Out = Join-Path (Join-Path $env:TEMP 'magneto-v177-evidence') 'p0.txt'
  $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false', '--no-optional-locks')
  function H77 { param($x) $s = [string]::Join("`n", @($x | ForEach-Object { [string]$_ })); $a = [System.Security.Cryptography.SHA256]::Create(); try { -join ($a.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($s)) | ForEach-Object { $_.ToString('X2') }) } finally { $a.Dispose() } }
  $p7PinH = 'PASTE_P0_HEAD'; $p7PinB = 'PASTE_P0_BRANCH'; $p7PinS = 'PASTE_P0_STATUS'; $p7PinD = 'PASTE_P0_DIFF'; $p7PinU = 'PASTE_P0_UNTRACKED'
  $p7PinsOk = ($p7PinH -cmatch '^[0-9a-f]{40}$') -and ($p7PinB -cmatch '^[A-Za-z0-9._/-]{1,100}$') -and -not ($p7PinB.StartsWith('PASTE_', [System.StringComparison]::Ordinal)) -and ($p7PinS -cmatch '^[0-9A-F]{64}$') -and ($p7PinD -cmatch '^[0-9A-F]{64}$') -and ($p7PinU -cmatch '^[0-9A-F]{64}$')
  $p7C = @(1, 1, 1, 1, 1, 1); $p7H = @(); $p7B = @(); $p7S = @(); $p7D = @(); $p7U = @(); $p7W = @()
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue; Remove-Item Env:NEXT_TELEMETRY_DISABLED -ErrorAction SilentlyContinue; Remove-Item -LiteralPath $p7Gate -ErrorAction SilentlyContinue
  if (-not (Test-Path -LiteralPath $p7P0Out -PathType Leaf)) { echo 'STOP [P7] P0 output missing: P0 never OK' } elseif (-not $p7PinsOk) { echo 'STOP [P7] PASTE_P0_* literals not pasted or damaged' } else {
    try { $ErrorActionPreference = 'Continue'
      $p7H = @(git -C $p7Main @g rev-parse HEAD 2>&1); $p7C[0] = $LASTEXITCODE; $p7B = @(git -C $p7Main @g rev-parse --abbrev-ref HEAD 2>&1); $p7C[1] = $LASTEXITCODE
      $p7S = @(git -C $p7Main @g status --porcelain=v1 --untracked-files=all 2>&1); $p7C[2] = $LASTEXITCODE; $p7D = @(git -C $p7Main @g diff --no-ext-diff --no-color 2>&1); $p7C[3] = $LASTEXITCODE
      $p7U = @(git -C $p7Main @g ls-files --others --exclude-standard 2>&1); $p7C[4] = $LASTEXITCODE; $p7W = @(git -C $p7Wt @g status --porcelain=v1 2>&1); $p7C[5] = $LASTEXITCODE
    } finally { $ErrorActionPreference = $p7Eap }
    $p7W | ForEach-Object { echo ('[P7] report-only worktree: ' + [string]$_) }
    $p7L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
    $p7F = @('ok.png', 'rejected.png', 'absent.png', 'bad.png', 'keep.png', 'down.png'); $p7Have = @($p7F | Where-Object { $q = Join-Path $p7Shots $_; (Test-Path -LiteralPath $q) -and ((Get-Item -LiteralPath $q).Length -gt 0) })
    $p7Hs = @($p7Have | ForEach-Object { (Get-FileHash -Algorithm SHA256 -LiteralPath (Join-Path $p7Shots $_)).Hash } | Sort-Object -Unique)
    $p7NowS = H77 $p7S; $p7NowD = H77 $p7D; $p7NowU = H77 $p7U
    echo ('[P7] status pin=' + $p7PinS + ' now=' + $p7NowS); echo ('[P7] diff pin=' + $p7PinD + ' now=' + $p7NowD); echo ('[P7] untracked pin=' + $p7PinU + ' now=' + $p7NowU)
    if (@($p7C[0..4] | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P7] git exit ' + ($p7C -join ',')) } elseif ([string]$p7H[0] -cne $p7PinH -or [string]$p7B[0] -cne $p7PinB) { echo 'STOP [P7] main HEAD or branch is not the P0 pin' } elseif ($p7NowS -cne $p7PinS -or $p7NowD -cne $p7PinD -or $p7NowU -cne $p7PinU) { echo 'STOP [P7] main clone is not the P0 pin' } elseif ($p7L.Count -ne 0) { echo 'STOP [P7] a listener is still up (Ctrl+C in D and F; no kill from here)' } elseif (Test-Path -LiteralPath $p7Gate) { echo 'STOP [P7] gate file still present' } elseif ($p7Have.Count -ne 6 -or $p7Hs.Count -ne 6) { echo ('STOP [P7] shots present=' + $p7Have.Count + ' distinct=' + $p7Hs.Count) } else { echo ('[P7] OK main equals the P0 pins (head=' + $p7PinH + '), ports free, gate removed, 6 distinct shots; worktree kept') } } }
```

The worktree `git status` lines are report-only. The expected line is ` M next-env.d.ts`: `next build` and `next dev` rewrite it. The worktree stays until Helder says otherwise. Removing it needs his own OK in a reviewed block.

**[P7n] New window: main snapshot against the P0 literals (`$n7Stage` `pr`, or `post-merge` after an authorized merge).** Use it if W7 was closed before P7, and once more after Helder merges. No bot pulls Helder's main clone. P7n starts nothing and kills nothing.

```powershell
. { $W77fnOk = $false; $n7Eap = $ErrorActionPreference; $n7Main = 'D:\JetBrains\RiderProjects\magneto-web'; $n7Wt = 'D:\JetBrains\RiderProjects\magneto-web-v177-pr'; $n7Gate = Join-Path $env:TEMP 'magneto-v177-gate.txt'; $n7P0Out = Join-Path (Join-Path $env:TEMP 'magneto-v177-evidence') 'p0.txt'
  $g = @('-c', 'core.autocrlf=false', '-c', 'core.eol=lf', '-c', 'core.fsmonitor=false', '--no-optional-locks')
  function H77 { param($x) $s = [string]::Join("`n", @($x | ForEach-Object { [string]$_ })); $a = [System.Security.Cryptography.SHA256]::Create(); try { -join ($a.ComputeHash([System.Text.Encoding]::UTF8.GetBytes($s)) | ForEach-Object { $_.ToString('X2') }) } finally { $a.Dispose() } }
  $n7PinH = 'PASTE_P0_HEAD'; $n7PinB = 'PASTE_P0_BRANCH'; $n7PinS = 'PASTE_P0_STATUS'; $n7PinD = 'PASTE_P0_DIFF'; $n7PinU = 'PASTE_P0_UNTRACKED'
  $n7Stages = @('pr', 'post-merge'); $n7Stage = 'pr'
  $n7PinsOk = ($n7PinH -cmatch '^[0-9a-f]{40}$') -and ($n7PinB -cmatch '^[A-Za-z0-9._/-]{1,100}$') -and -not ($n7PinB.StartsWith('PASTE_', [System.StringComparison]::Ordinal)) -and ($n7PinS -cmatch '^[0-9A-F]{64}$') -and ($n7PinD -cmatch '^[0-9A-F]{64}$') -and ($n7PinU -cmatch '^[0-9A-F]{64}$')
  $n7TokSet = $null -ne $env:MAGNETO_API_TOKEN; $n7UrlSet = $null -ne $env:MAGNETO_API_BASE_URL
  echo ('[P7n] stage=' + $n7Stage + ' token set=' + $n7TokSet + ' base url set=' + $n7UrlSet + ' (booleans only; both cleared now)')
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue; Remove-Item Env:NEXT_TELEMETRY_DISABLED -ErrorAction SilentlyContinue
  echo ('[P7n] report-only: worktree folder present=' + (Test-Path -LiteralPath $n7Wt) + ' gate present=' + (Test-Path -LiteralPath $n7Gate) + ' (removal needs Helder own OK)')
  $n7L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
  $n7C = @(1, 1, 1, 1, 1); $n7H = @(); $n7B = @(); $n7S = @(); $n7D = @(); $n7U = @()
  if ($n7Stages -cnotcontains $n7Stage) { echo 'STOP [P7n] stage' } elseif (-not $n7PinsOk) { echo 'STOP [P7n] PASTE_P0_* literals not pasted or damaged' } elseif (-not (Test-Path -LiteralPath $n7P0Out -PathType Leaf)) { echo 'STOP [P7n] P0 output missing: P0 never OK' } elseif ($n7TokSet -or $n7UrlSet) { echo 'STOP [P7n] token or base url was set in this new window: report' } elseif ($n7L.Count -ne 0) { echo 'STOP [P7n] a listener on 8765 or 3001' } else {
    try { $ErrorActionPreference = 'Continue'
      $n7H = @(git -C $n7Main @g rev-parse HEAD 2>&1); $n7C[0] = $LASTEXITCODE; $n7B = @(git -C $n7Main @g rev-parse --abbrev-ref HEAD 2>&1); $n7C[1] = $LASTEXITCODE
      $n7S = @(git -C $n7Main @g status --porcelain=v1 --untracked-files=all 2>&1); $n7C[2] = $LASTEXITCODE; $n7D = @(git -C $n7Main @g diff --no-ext-diff --no-color 2>&1); $n7C[3] = $LASTEXITCODE
      $n7U = @(git -C $n7Main @g ls-files --others --exclude-standard 2>&1); $n7C[4] = $LASTEXITCODE
    } finally { $ErrorActionPreference = $n7Eap }
    $n7NowS = H77 $n7S; $n7NowD = H77 $n7D; $n7NowU = H77 $n7U
    echo ('[P7n] HEAD=' + [string]$n7H[0] + ' branch=' + [string]$n7B[0]); echo ('[P7n] status pin=' + $n7PinS + ' now=' + $n7NowS); echo ('[P7n] diff pin=' + $n7PinD + ' now=' + $n7NowD); echo ('[P7n] untracked pin=' + $n7PinU + ' now=' + $n7NowU)
    if (@($n7C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P7n] git exit ' + ($n7C -join ',')) } elseif ([string]$n7H[0] -cne $n7PinH) { echo 'STOP [P7n] main HEAD is not the P0 pin (after a merge this is expected only if Helder pulled himself: report, a new pin needs a new paper)' } elseif ([string]$n7B[0] -cne $n7PinB) { echo 'STOP [P7n] branch is not the P0 pin' } elseif ($n7NowS -cne $n7PinS -or $n7NowD -cne $n7PinD -or $n7NowU -cne $n7PinU) { echo 'STOP [P7n] main clone is not the P0 pin' } else { $W77fnOk = $true; echo ('V77 web main snapshot unchanged (new window, stage ' + $n7Stage + ')') } } }
```

OK line: `V77 web main snapshot unchanged (new window, stage pr)` (or `stage post-merge`).

There is no live step in this slice. After an authorized merge, a deploy to Magneto is a separate item with its own authorization.
