# v1.71 prove addendum r2 — V0', V1', and V5' for a CR-only main clone

This file is a deviation from the frozen prove doc `docs/v171-prove-steps.md`, sha256 `39eb65515f695ce31b7392fde5444c825eaf1dec8409fd8cc5b783193026d440`. Do not edit that file. Paste **V0'** below instead of its V0 block, paste **V1'** below instead of its V1 block, and paste the **V5 cleanup** block below instead of its V5 cleanup block. V2, V3, V4, V5A, V5B, and V5C stay the frozen blocks.

Why: Case A. Helder's main clone `D:\JetBrains\RiderProjects\magneto-web` was checked out under Git for Windows' system `core.autocrlf=true` in `C:/Program Files/Git/etc/gitconfig`. This repo has no `.gitattributes`. With the forced `-c core.autocrlf=false`, `git status` shows tracked files as ` M` that are CR-only. With `--ignore-cr-at-eol`, only `next-env.d.ts` differs (numstat `3 1`). Untracked names are under `.next-broken/` plus `package-lock.json.bak`. The frozen V0 N-5 status gate STOPs on that tree. Specified by QA (per Benje); reviewed in `REVIEW-teca-v171-addendum-v0-14eabf8e.md`.

No CRLF remedy. Do not renormalize, do not add attributes, and do not checkout, restore, reset, stash, or clean the main clone.

V6 is untouched and stays blocked. Do not paste V6a, V6b, V6c, or V6d from the frozen doc. Its redesign is a separate later paper.

Run order: V0', V1', V2, V3, V4, V5A/B/C, V5'. V0', V1', and V5' run in W0. Windows A, B, and C stay as in the frozen window map.

The addendum cannot pin its own blob or the commit that contains it. That is a self-reference. Integrity of the addendum comes from `$PR_HEAD`: Helder pastes the full head sha that Teca reviewed, from the review or the PR page in his own browser, and that sha covers the addendum's bytes.

Rules for every block, same as the frozen doc: one `. { }` per paste (never `& { }`); native calls run `2>&1` under `$ErrorActionPreference = 'Continue'`, restored in `finally`; `} elseif` stays on the closing-brace line; echo only; no `node -e` or `node -p`; files are written with `Set-Content -Encoding ascii`; no path ending in `\` is passed as a native argument; fail closed. Never read or print any `.env` file. No `add`, `restore`, `stash`, `reset`, `clean`, `checkout`, or `npm` in the main clone. No writes to the main clone's working tree. Writes inside `$Main\.git` are only V1 fetch refs/objects and the worktree add/remove metadata under `.git/worktrees`.

Every git call in V0' and V5' is `git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main`. `--no-optional-locks` keeps git from writing an index lock in the main clone. V1' keeps the frozen `$g` triple.

Plain `git diff` exits 0 even when files differ, because it is not run with `--exit-code`. Exit 0 is expected; exit 1 is tolerated; any higher exit STOPs. `status`, `rev-parse`, `ls-files`, `worktree remove`, `worktree list`, and `node` must exit 0.

The v0-status line count is expected to be 45 at the time of writing. The block echoes that count and does not print `V0 snapshot OK` unless it is 45.

V5' SUPERSEDES the old V5 strict N-5 status re-check (which would otherwise STOP on the 42 CR-only lines). The replacement block below does not contain that strict check.

`v0-diff.bin` and `v5-diff.bin` hold tracked-file content only. `.env.local` is gitignored and untracked, so it is never included. Keep the files local, and share only the hashes and the line count unless asked.

**[V0'] Pin and preflight (W0).** Replaces only the main-clone status gate. Flag reset, gate removal, `$PR_HEAD` 40-hex (case-sensitive), test dir absent, ports 8765 and 3001 free, and the node version stay. Sets `$V0Ok` and `$V0_MAIN_HEAD` only on full success, and also `$V0_STATUS_SHA`, `$V0_DIFF_SHA`, and `$V0_UNTRACKED` for V5'.
```powershell
. { $V0Ok = $false; $V1Ok = $false; $V2Ok = $false; $V3Ok = $false; $V4Ok = $false; $V0_MAIN_HEAD = $null; $V0_STATUS_SHA = $null; $V0_DIFF_SHA = $null; $V0_UNTRACKED = $null; $v0Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; Remove-Item -LiteralPath $v0Gate -ErrorAction SilentlyContinue
  $v0Eap = $ErrorActionPreference; $Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v0Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v0D = @(); $v0H = @(); $v0B = @(); $v0N = @(); $v0Num = @(); $v0U = @(); $v0C = @(1, 1, 1, 1, 1, 1)
  $PR_HEAD = 'PASTE_PR_HEAD_FULL_SHA_HERE'
  $v0EvFull = [System.IO.Path]::GetFullPath((Join-Path $env:TEMP 'magneto-v171-evidence')); $v0MainFull = [System.IO.Path]::GetFullPath($Main)
  if ($v0MainFull.Length -gt 3) { $v0MainFull = $v0MainFull.TrimEnd('\') }
  if ($v0EvFull.Length -gt 3) { $v0EvFull = $v0EvFull.TrimEnd('\') }
  $v0EvIn = $v0EvFull.Equals($v0MainFull, [System.StringComparison]::OrdinalIgnoreCase) -or $v0EvFull.StartsWith($v0MainFull + '\', [System.StringComparison]::OrdinalIgnoreCase)
  if (-not $v0EvIn -and -not (Test-Path -LiteralPath $v0EvFull)) { New-Item -ItemType Directory -Path $v0EvFull | Out-Null }
  if ($v0EvIn) { echo 'STOP [V0] evidence dir is inside the main clone' } elseif (-not (Test-Path -LiteralPath $v0EvFull -PathType Container)) { echo 'STOP [V0] evidence dir' } else {
    try { $ErrorActionPreference = 'Continue'
      $v0D = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main status --porcelain=v1 2>&1); $v0C[0] = $LASTEXITCODE
      $v0H = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse HEAD 2>&1); $v0C[1] = $LASTEXITCODE
      $v0B = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse --abbrev-ref HEAD 2>&1); $v0C[2] = $LASTEXITCODE
      $v0Num = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main diff --ignore-cr-at-eol --numstat 2>&1); $v0C[3] = $LASTEXITCODE
      $v0U = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main ls-files --others --exclude-standard 2>&1); $v0C[4] = $LASTEXITCODE
      $v0N = @(node --version 2>&1); $v0C[5] = $LASTEXITCODE
    } finally { $ErrorActionPreference = $v0Eap }
    $v0L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
    $v0Bak = @($v0U | Where-Object { [string]$_ -ceq 'package-lock.json.bak' }); $v0Nb = @($v0U | Where-Object { ([string]$_).StartsWith('.next-broken/', [System.StringComparison]::Ordinal) }); $v0Else = @($v0U | Where-Object { ([string]$_ -cne 'package-lock.json.bak') -and -not ([string]$_).StartsWith('.next-broken/', [System.StringComparison]::Ordinal) })
    $v0Hard = @($v0C[0], $v0C[1], $v0C[2], $v0C[4], $v0C[5] | Where-Object { $_ -ne 0 }); $v0NumExitOk = ($v0C[3] -eq 0 -or $v0C[3] -eq 1); $v0NumOk = ($v0Num.Count -eq 1) -and ([string]$v0Num[0] -cmatch '^\d+\s+\d+\s+next-env\.d\.ts$')
    echo ('[V0] untracked .next-broken=' + $v0Nb.Count + ' bak=' + $v0Bak.Count); echo ('[V0] untracked total=' + $v0U.Count); echo ('[V0] numstat lines=' + $v0Num.Count); if ($v0Num.Count -eq 1) { echo ('[V0] numstat ' + [string]$v0Num[0]) }
    if (Test-Path -LiteralPath $v0Gate) { echo 'STOP [V0] gate file could not be removed' } elseif ($PR_HEAD -cnotmatch '^[0-9a-f]{40}$') { echo 'STOP [V0] PR_HEAD' } elseif ($v0Hard.Count -ne 0 -or -not $v0NumExitOk) { echo ('STOP [V0] exit ' + ($v0C -join ',')) } elseif (Test-Path -LiteralPath $v0Test) { echo 'STOP [V0] test dir exists' } elseif ($v0L.Count -ne 0) { echo 'STOP [V0] port 8765 or 3001 in use' } elseif ([string]$v0H[0] -cne '80244f7f34a1985bb2715e3117127f63de956398') { echo 'STOP [V0] HEAD' } elseif ([string]$v0B[0] -cne 'main') { echo 'STOP [V0] branch' } elseif (-not $v0NumOk) { echo 'STOP [V0] numstat' } elseif ($v0Bak.Count -ne 1 -or $v0Nb.Count -lt 1 -or $v0Else.Count -ne 0) { echo 'STOP [V0] untracked' } else {
      $v0Status = Join-Path $v0EvFull 'v0-status.txt'; $v0Bin = Join-Path $v0EvFull 'v0-diff.bin'; Set-Content -LiteralPath $v0Status -Value $v0D -Encoding ascii; $v0Dc = 2
      try { $ErrorActionPreference = 'Continue'; $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main diff --binary ('--output=' + $v0Bin) 2>&1); $v0Dc = $LASTEXITCODE } finally { $ErrorActionPreference = $v0Eap }
      if ($v0Dc -gt 1 -or -not (Test-Path -LiteralPath $v0Status) -or -not (Test-Path -LiteralPath $v0Bin)) { echo 'STOP [V0] snapshot' } else {
        $v0Hs = [string](Get-FileHash -LiteralPath $v0Status -Algorithm SHA256).Hash; $v0Hd = [string](Get-FileHash -LiteralPath $v0Bin -Algorithm SHA256).Hash; $v0Lines = @(Get-Content -LiteralPath $v0Status).Count
        echo ('[V0] status sha=' + $v0Hs + ' lines=' + $v0Lines); echo ('[V0] diff sha=' + $v0Hd)
        if ($v0Lines -ne 45) { echo 'STOP [V0] status lines' } else { $V0_STATUS_SHA = $v0Hs; $V0_DIFF_SHA = $v0Hd; $V0_UNTRACKED = @($v0U | ForEach-Object { [string]$_ }); $V0_MAIN_HEAD = [string]$v0H[0]; $V0Ok = $true; echo 'V0 snapshot OK'; echo ('[V0] OK PR_HEAD=' + $PR_HEAD + ' mainHEAD=' + $V0_MAIN_HEAD + ' node=' + [string]$v0N[0]) }
      }
    }
  } }
```
STOP unless HEAD is `80244f7f34a1985bb2715e3117127f63de956398` and the branch is `main`; the ignore-cr numstat is exactly one line matching `^\d+\s+\d+\s+next-env\.d\.ts$`; `ls-files --others --exclude-standard` is only lines that start with `.next-broken/` (at least one) plus exactly one line `package-lock.json.bak`; and the evidence directory resolves outside `$Main`. The block echoes the untracked counts and the untracked total, not the names under `.next-broken/`. The snapshot is `status --porcelain=v1` in `v0-status.txt` and `diff --binary` in `v0-diff.bin`, both under `Join-Path $env:TEMP 'magneto-v171-evidence'`.

**[V1'] Detached worktree at the PR head (W0).** Replaces only the frozen file-count check. It keeps `fetch origin`, `worktree add --detach`, the head check, the merge-base, the lock blob `f3a62b793183f8259afb1b46e6ca76cc5ff289e2`, tracked and present env names, and the `$g` triple. It compares the sorted case-sensitive path set to the pinned 50 names (the frozen 49 plus `docs/v171-prove-steps-addendum-v0.md`), checks that `HEAD:docs/v171-prove-steps.md` is blob `cf42200147c6ee9770bce0744739afb474465beb`, and uses `-cnotmatch` for `$PR_HEAD`.
```powershell
. { $V1Ok = $false; $v1Eap = $ErrorActionPreference; $v1Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v1Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v1Base = '80244f7f34a1985bb2715e3117127f63de956398'; $v1Lock = 'f3a62b793183f8259afb1b46e6ca76cc5ff289e2'; $v1Doc = 'cf42200147c6ee9770bce0744739afb474465beb'; $g = @('-c','core.autocrlf=false','-c','core.eol=lf','-c','core.fsmonitor=false')
  $v1Want = @('README.md', 'app/bill-check-card.tsx', 'app/page.tsx', 'billcard-modules.d.ts', 'docs/v171-prove-steps-addendum-v0.md', 'docs/v171-prove-steps.md', 'lib/billcard.mjs', 'lib/magneto.ts', 'package-lock.json', 'package.json', 'scripts/check-banner-top.mjs', 'scripts/check-bar-sr.mjs', 'scripts/check-billcard.mjs', 'scripts/check-bus.mjs', 'scripts/check-continuity-card.mjs', 'scripts/check-days-nits.mjs', 'scripts/check-days-range.mjs', 'scripts/check-days.mjs', 'scripts/check-dht-stats.mjs', 'scripts/check-dst-offset.mjs', 'scripts/check-energy-cost.mjs', 'scripts/check-energy-months.mjs', 'scripts/check-energy-polish.mjs', 'scripts/check-energy-snapshot.mjs', 'scripts/check-hours.mjs', 'scripts/check-ingest.mjs', 'scripts/check-inputs-batch.mjs', 'scripts/check-inputs.mjs', 'scripts/check-leaves-age.mjs', 'scripts/check-link-health.mjs', 'scripts/check-loadshed-summary.mjs', 'scripts/check-loadshed.mjs', 'scripts/check-mystique-snapshot.mjs', 'scripts/check-nearlimit-card.mjs', 'scripts/check-nearlimit-recent.mjs', 'scripts/check-nearlimit.mjs', 'scripts/check-offline.mjs', 'scripts/check-peak.mjs', 'scripts/check-power-stats.mjs', 'scripts/check-relays.mjs', 'scripts/check-snapshot.mjs', 'scripts/check-sr-axis.mjs', 'scripts/check-sr-dst.mjs', 'scripts/check-sr-week.mjs', 'scripts/fake-magneto-api-v171.mjs', 'scripts/fixtures/bill-check-bodies/empty.json', 'scripts/fixtures/bill-check-bodies/many.json', 'scripts/fixtures/bill-check-bodies/rows.json', 'scripts/fixtures/bill-check-bodies/rows3.json', 'scripts/fixtures/bill-check-bodies/rows4.json')
  $v1Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local'); $v1H = @(); $v1MB = @(); $v1F = @(); $v1LB = @(); $v1DB = @(); $v1T = @(); $v1C = @(1, 1, 1, 1, 1, 1, 1, 1)
  if (-not $V0Ok) { echo 'STOP [V1] V0 not OK' } elseif ($PR_HEAD -cnotmatch '^[0-9a-f]{40}$') { echo 'STOP [V1] PR_HEAD' } elseif (Test-Path -LiteralPath $v1Test) { echo 'STOP [V1] test dir exists' } else {
    try { $ErrorActionPreference = 'Continue'; $null = @(git -C $v1Main @g fetch origin 2>&1); $v1C[0] = $LASTEXITCODE
      if ($v1C[0] -eq 0) { $null = @(git -C $v1Main @g worktree add --detach $v1Test $PR_HEAD 2>&1); $v1C[1] = $LASTEXITCODE }
      if ($v1C[1] -eq 0) { $v1H = @(git -C $v1Test @g rev-parse HEAD 2>&1); $v1C[2] = $LASTEXITCODE; $v1MB = @(git -C $v1Test @g merge-base $v1Base HEAD 2>&1); $v1C[3] = $LASTEXITCODE; $v1F = @(git -C $v1Test @g diff --no-renames --name-only $v1Base HEAD 2>&1); $v1C[4] = $LASTEXITCODE; $v1LB = @(git -C $v1Test @g rev-parse 'HEAD:package-lock.json' 2>&1); $v1C[5] = $LASTEXITCODE; $v1DB = @(git -C $v1Test @g rev-parse 'HEAD:docs/v171-prove-steps.md' 2>&1); $v1C[6] = $LASTEXITCODE; $v1T = @(git -C $v1Test @g ls-files -- @v1Env 2>&1); $v1C[7] = $LASTEXITCODE } } finally { $ErrorActionPreference = $v1Eap }
    $v1E = @($v1Env | Where-Object { Test-Path -LiteralPath (Join-Path $v1Test $_) })
    $v1Got = [string](@($v1F | ForEach-Object { [string]$_ } | Sort-Object -CaseSensitive) -join "`n"); $v1Exp = [string](@($v1Want | Sort-Object -CaseSensitive) -join "`n")
    if (@($v1C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [V1] git exit ' + ($v1C -join ',')) } elseif ($v1H.Count -ne 1 -or [string]$v1H[0] -cne $PR_HEAD) { echo 'STOP [V1] head' } elseif ([string]$v1MB[0] -cne $v1Base) { echo 'STOP [V1] base is not 80244f7f' } elseif ($v1F.Count -ne 50 -or $v1Got -cne $v1Exp) { echo ('STOP [V1] files ' + $v1F.Count) } elseif ([string]$v1LB[0] -cne $v1Lock) { echo 'STOP [V1] lock blob' } elseif ([string]$v1DB[0] -cne $v1Doc) { echo 'STOP [V1] frozen doc blob' } elseif ($v1T.Count -ne 0) { echo ('STOP [V1] tracked env file: ' + ($v1T -join ',')) } elseif ($v1E.Count -ne 0) { echo ('STOP [V1] env file present: ' + ($v1E -join ',')) } else { $V1Ok = $true; echo ('[V1] OK ' + $v1Test + ' at ' + $PR_HEAD + ' files=50 (frozen 49 + addendum) lock=' + $v1Lock + ' doc=' + $v1Doc + ' env names=0') }
  } }
```
**[V5 cleanup] (W0).** First Ctrl+C in Window B, then in Window A. Close A, B, and C. Then paste this block instead of the frozen V5 cleanup. `worktree remove --force` is unchanged in purpose: V4 rewrites `next-env.d.ts` in the worktree, and checkout or restore is banned. The block STOPs if `$v5Test` is the main clone, lists worktrees before the remove and again after it, then recomputes HEAD, branch, the untracked list, and the snapshot. It does not apply the frozen N-5 status allow-list.
```powershell
. { $v5Eap = $ErrorActionPreference; $Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v5Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v5Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; $v5R = @(); $v5H = @(); $v5B = @(); $v5U = @(); $v5D = @(); $v5Before = @(); $v5After = @(); $v5Rc = 1; $v5Wb = 1; $v5Wa = 1
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue
  if ($null -eq $V0_MAIN_HEAD -or $null -eq $V0_STATUS_SHA -or $null -eq $V0_DIFF_SHA -or $null -eq $V0_UNTRACKED) { echo 'STOP [V5cleanup] V0 never OK in this window' } elseif ($v5Test -ceq $Main) { echo 'STOP [V5cleanup] test path is the main clone' } else {
    $v5L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
    if ($v5L.Count -ne 0) { echo 'STOP [V5cleanup] a listener is still up' } else {
      try { $ErrorActionPreference = 'Continue'; $v5Before = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree list --porcelain 2>&1); $v5Wb = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap }
      $v5Has = @($v5Before | Where-Object { ([string]$_).StartsWith('worktree ') -and (([string]$_).Substring(9).Replace('/','\').TrimEnd('\')) -ceq $v5Test.Replace('/','\').TrimEnd('\') })
      if ($v5Wb -ne 0) { echo ('STOP [V5cleanup] worktree list ' + $v5Wb) } elseif ($v5Has.Count -ne 1) { echo ('STOP [V5cleanup] test worktree not listed ' + $v5Has.Count) } else {
        try { $ErrorActionPreference = 'Continue'; $v5R = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree remove --force $v5Test 2>&1); $v5Rc = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap }
        if ($v5Rc -ne 0) { echo ('STOP [V5cleanup] worktree remove ' + $v5Rc) } else { Remove-Item -LiteralPath $v5Gate -ErrorAction SilentlyContinue
          if (Test-Path -LiteralPath $v5Test) { echo 'STOP [V5cleanup] worktree still present' } elseif (Test-Path -LiteralPath $v5Gate) { echo 'STOP [V5cleanup] gate file still present' } else {
            try { $ErrorActionPreference = 'Continue'; $v5After = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree list --porcelain 2>&1); $v5Wa = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap }
            $v5Still = @($v5After | Where-Object { ([string]$_).StartsWith('worktree ') -and (([string]$_).Substring(9).Replace('/','\').TrimEnd('\')) -ceq $v5Test.Replace('/','\').TrimEnd('\') })
            echo ('[V5] worktree before=' + $v5Has.Count + ' after=' + $v5Still.Count)
            if ($v5Wa -ne 0) { echo ('STOP [V5cleanup] worktree list after ' + $v5Wa) } elseif ($v5Still.Count -ne 0) { echo 'STOP [V5cleanup] test worktree still listed' } else {
              $v5EvFull = [System.IO.Path]::GetFullPath((Join-Path $env:TEMP 'magneto-v171-evidence')); $v5MainFull = [System.IO.Path]::GetFullPath($Main)
              if ($v5MainFull.Length -gt 3) { $v5MainFull = $v5MainFull.TrimEnd('\') }
              if ($v5EvFull.Length -gt 3) { $v5EvFull = $v5EvFull.TrimEnd('\') }
              $v5EvIn = $v5EvFull.Equals($v5MainFull, [System.StringComparison]::OrdinalIgnoreCase) -or $v5EvFull.StartsWith($v5MainFull + '\', [System.StringComparison]::OrdinalIgnoreCase)
              $v5c2 = @(1, 1, 1, 1)
              if ($v5EvIn) { echo 'STOP [V5cleanup] evidence dir is inside the main clone' } elseif (-not (Test-Path -LiteralPath $v5EvFull -PathType Container)) { echo 'STOP [V5cleanup] evidence dir missing' } else {
                try { $ErrorActionPreference = 'Continue'
                  $v5H = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse HEAD 2>&1); $v5c2[0] = $LASTEXITCODE
                  $v5B = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse --abbrev-ref HEAD 2>&1); $v5c2[1] = $LASTEXITCODE
                  $v5U = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main ls-files --others --exclude-standard 2>&1); $v5c2[2] = $LASTEXITCODE
                  $v5D = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main status --porcelain=v1 2>&1); $v5c2[3] = $LASTEXITCODE
                } finally { $ErrorActionPreference = $v5Eap }
    $v5Bak = @($v5U | Where-Object { [string]$_ -ceq 'package-lock.json.bak' }); $v5Nb = @($v5U | Where-Object { ([string]$_).StartsWith('.next-broken/', [System.StringComparison]::Ordinal) }); $v5Else = @($v5U | Where-Object { ([string]$_ -cne 'package-lock.json.bak') -and -not ([string]$_).StartsWith('.next-broken/', [System.StringComparison]::Ordinal) })
                $v5Utext = [string](@($v5U | ForEach-Object { [string]$_ }) -join "`n"); $v0Utext = [string](@($V0_UNTRACKED) -join "`n")
                echo ('[V5] untracked .next-broken=' + $v5Nb.Count + ' bak=' + $v5Bak.Count); echo ('[V5] untracked total=' + $v5U.Count)
                if (@($v5c2 | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [V5cleanup] git exit ' + ($v5c2 -join ',')) } elseif ([string]$v5H[0] -cne '80244f7f34a1985bb2715e3117127f63de956398' -or [string]$v5H[0] -cne $V0_MAIN_HEAD) { echo 'STOP [V5cleanup] HEAD' } elseif ([string]$v5B[0] -cne 'main') { echo 'STOP [V5cleanup] branch' } elseif ($v5Bak.Count -ne 1 -or $v5Nb.Count -lt 1 -or $v5Else.Count -ne 0) { echo 'STOP [V5cleanup] untracked' } elseif ($v5Utext -cne $v0Utext) { echo 'STOP [V5cleanup] untracked list changed' } else {
                  $v5Status = Join-Path $v5EvFull 'v5-status.txt'; $v5Bin = Join-Path $v5EvFull 'v5-diff.bin'; Set-Content -LiteralPath $v5Status -Value $v5D -Encoding ascii; $v5Dc = 2
                  try { $ErrorActionPreference = 'Continue'; $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main diff --binary ('--output=' + $v5Bin) 2>&1); $v5Dc = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap }
                  if ($v5Dc -gt 1 -or -not (Test-Path -LiteralPath $v5Status) -or -not (Test-Path -LiteralPath $v5Bin)) { echo 'STOP [V5cleanup] snapshot' } else {
                    $v5Hs = [string](Get-FileHash -LiteralPath $v5Status -Algorithm SHA256).Hash; $v5Hd = [string](Get-FileHash -LiteralPath $v5Bin -Algorithm SHA256).Hash
                    echo ('[V5] status ' + $V0_STATUS_SHA + ' ' + $v5Hs); echo ('[V5] diff ' + $V0_DIFF_SHA + ' ' + $v5Hd)
                    if ($v5Hs -cne $V0_STATUS_SHA -or $v5Hd -cne $V0_DIFF_SHA) { echo 'STOP [V5cleanup] snapshot hash' } else { echo 'V5 main snapshot unchanged' }
                  }
                }
              }
            }
          }
        }
      }
    }
  } }
```
STOP unless HEAD is still `$V0_MAIN_HEAD` and still `80244f7f34a1985bb2715e3117127f63de956398`, the branch is still `main`, the untracked list is identical to V0's, and both snapshot SHA256 values equal V0's. The block prints the V0 hash and the V5 hash for the status file, then the same pair for the diff file, then `V5 main snapshot unchanged`.
