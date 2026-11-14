# v1.71 prove addendum — V0' for a CR-only main clone

This file is a deviation from the frozen prove doc `docs/v171-prove-steps.md`, sha256 `39eb65515f695ce31b7392fde5444c825eaf1dec8409fd8cc5b783193026d440`. Do not edit that file. Paste **V0'** below instead of its V0 block, and paste the **V5 cleanup** block below instead of its V5 cleanup block. V1, V2, V3, V4, V5A, V5B, and V5C stay the frozen blocks.

Why: Case A. Helder's main clone `D:\JetBrains\RiderProjects\magneto-web` was checked out under Git for Windows' system `core.autocrlf=true` in `C:/Program Files/Git/etc/gitconfig`. This repo has no `.gitattributes`. With the forced `-c core.autocrlf=false`, `git status` shows tracked files as ` M` that are CR-only. With `--ignore-cr-at-eol`, only `next-env.d.ts` differs (numstat `3 1`). Untracked names are under `.next-broken/` plus `package-lock.json.bak`. The frozen V0 N-5 status gate STOPs on that tree. QA (Teca) confirmed this deviation.

No CRLF remedy. Do not renormalize, do not add attributes, and do not checkout, restore, reset, stash, or clean the main clone.

V6 is untouched and stays blocked. Do not paste V6a, V6b, V6c, or V6d from the frozen doc. Its redesign is a separate later paper.

V0' and V5' run in W0, the same window as the blocks they replace.

The frozen V1 block is not replaced. It still requires 49 paths from `80244f7f34a1985bb2715e3117127f63de956398` to the PR head. This addendum is one more path, so that count is 50 and the frozen V1 check STOPs. Do not edit the frozen doc to change it. A later paper has to move that count.

Rules for every block, same as the frozen doc: one `. { }` per paste (never `& { }`); native calls run `2>&1` under `$ErrorActionPreference = 'Continue'`, restored in `finally`; `} elseif` stays on the closing-brace line; echo only; no `node -e` or `node -p`; files are written with `Set-Content -Encoding ascii`; no path ending in `\` is passed as a native argument; fail closed. Never read or print any `.env` file. No `add`, `restore`, `stash`, `reset`, `clean`, `checkout`, or `npm` in the main clone. The only git write still allowed against the main clone is the frozen V1 `git fetch origin` of refs. These blocks do not fetch.

Every git call in these two blocks is `git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main`. `--no-optional-locks` keeps git from writing an index lock in the main clone.

`git diff` exits 1 when a difference is present. That exit is expected for the numstat check and for the binary snapshot. The blocks allow diff exit 0 or 1 and STOP on any higher diff exit. `status`, `rev-parse`, `ls-files`, `worktree remove`, and `node` must exit 0.

The v0-status line count is expected to be 45 at the time of writing. The block echoes that count and does not print `V0 snapshot OK` unless it is 45.

V5' SUPERSEDES the old V5 strict N-5 status re-check (which would otherwise STOP on the 42 CR-only lines). The replacement block below does not contain that strict check.

**[V0'] Pin and preflight (W0).** Replaces only the main-clone status gate. Flag reset, gate removal, `$PR_HEAD` 40-hex, test dir absent, ports 8765 and 3001 free, and the node version stay. Sets `$V0Ok` and `$V0_MAIN_HEAD` only on full success, and also `$V0_STATUS_SHA`, `$V0_DIFF_SHA`, and `$V0_UNTRACKED` for V5'.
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
    $v0Bak = @($v0U | Where-Object { [string]$_ -ceq 'package-lock.json.bak' }); $v0Nb = @($v0U | Where-Object { [string]$_.StartsWith('.next-broken/') }); $v0Else = @($v0U | Where-Object { ([string]$_ -cne 'package-lock.json.bak') -and (-not [string]$_.StartsWith('.next-broken/')) })
    $v0Hard = @($v0C[0], $v0C[1], $v0C[2], $v0C[4], $v0C[5] | Where-Object { $_ -ne 0 }); $v0NumExitOk = ($v0C[3] -eq 0 -or $v0C[3] -eq 1); $v0NumOk = ($v0Num.Count -eq 1) -and ([string]$v0Num[0] -cmatch '^\d+\s+\d+\s+next-env\.d\.ts$')
    echo ('[V0] untracked .next-broken=' + $v0Nb.Count + ' bak=' + $v0Bak.Count); echo ('[V0] numstat lines=' + $v0Num.Count); if ($v0Num.Count -eq 1) { echo ('[V0] numstat ' + [string]$v0Num[0]) }
    if (Test-Path -LiteralPath $v0Gate) { echo 'STOP [V0] gate file could not be removed' } elseif ($PR_HEAD -notmatch '^[0-9a-f]{40}$') { echo 'STOP [V0] PR_HEAD' } elseif ($v0Hard.Count -ne 0 -or -not $v0NumExitOk) { echo ('STOP [V0] exit ' + ($v0C -join ',')) } elseif (Test-Path -LiteralPath $v0Test) { echo 'STOP [V0] test dir exists' } elseif ($v0L.Count -ne 0) { echo 'STOP [V0] port 8765 or 3001 in use' } elseif ([string]$v0H[0] -cne '80244f7f34a1985bb2715e3117127f63de956398') { echo 'STOP [V0] HEAD' } elseif ([string]$v0B[0] -cne 'main') { echo 'STOP [V0] branch' } elseif (-not $v0NumOk) { echo 'STOP [V0] numstat' } elseif ($v0Bak.Count -ne 1 -or $v0Nb.Count -lt 1 -or $v0Else.Count -ne 0) { echo 'STOP [V0] untracked' } else {
      $v0Status = Join-Path $v0EvFull 'v0-status.txt'; $v0Bin = Join-Path $v0EvFull 'v0-diff.bin'; Set-Content -LiteralPath $v0Status -Value $v0D -Encoding ascii; $v0Dc = 2
      try { $ErrorActionPreference = 'Continue'; $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main diff --binary --output=$v0Bin 2>&1); $v0Dc = $LASTEXITCODE } finally { $ErrorActionPreference = $v0Eap }
      if ($v0Dc -gt 1 -or -not (Test-Path -LiteralPath $v0Status) -or -not (Test-Path -LiteralPath $v0Bin)) { echo 'STOP [V0] snapshot' } else {
        $v0Hs = [string](Get-FileHash -LiteralPath $v0Status -Algorithm SHA256).Hash; $v0Hd = [string](Get-FileHash -LiteralPath $v0Bin -Algorithm SHA256).Hash; $v0Lines = @(Get-Content -LiteralPath $v0Status).Count
        echo ('[V0] status sha=' + $v0Hs + ' lines=' + $v0Lines); echo ('[V0] diff sha=' + $v0Hd)
        if ($v0Lines -ne 45) { echo 'STOP [V0] status lines' } else { $V0_STATUS_SHA = $v0Hs; $V0_DIFF_SHA = $v0Hd; $V0_UNTRACKED = @($v0U | ForEach-Object { [string]$_ }); $V0_MAIN_HEAD = [string]$v0H[0]; $V0Ok = $true; echo 'V0 snapshot OK'; echo ('[V0] OK PR_HEAD=' + $PR_HEAD + ' mainHEAD=' + $V0_MAIN_HEAD + ' node=' + [string]$v0N[0]) }
      }
    }
  } }
```
STOP unless HEAD is `80244f7f34a1985bb2715e3117127f63de956398` and the branch is `main`; the ignore-cr numstat is exactly one line matching `^\d+\s+\d+\s+next-env\.d\.ts$`; `ls-files --others --exclude-standard` is only lines that start with `.next-broken/` (at least one) plus exactly one line `package-lock.json.bak`; and the evidence directory resolves outside `$Main`. The block echoes the untracked counts, not the names under `.next-broken/`. The snapshot is `status --porcelain=v1` in `v0-status.txt` and `diff --binary` in `v0-diff.bin`, both under `Join-Path $env:TEMP 'magneto-v171-evidence'`.

**[V5 cleanup] (W0).** First Ctrl+C in Window B, then in Window A. Close A, B, and C. Then paste this block instead of the frozen V5 cleanup. `worktree remove --force` is unchanged in purpose: V4 rewrites `next-env.d.ts` in the worktree, and checkout or restore is banned. After the remove and the gate deletion, V5' recomputes HEAD, branch, the untracked list, and the snapshot. It does not apply the frozen N-5 status allow-list.
```powershell
. { $v5Eap = $ErrorActionPreference; $Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v5Test = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v5Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; $v5R = @(); $v5H = @(); $v5B = @(); $v5U = @(); $v5D = @(); $v5Rc = 1
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue
  if ($null -eq $V0_MAIN_HEAD -or $null -eq $V0_STATUS_SHA -or $null -eq $V0_DIFF_SHA -or $null -eq $V0_UNTRACKED) { echo 'STOP [V5cleanup] V0 never OK in this window' } else {
    $v5L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 -or $_.LocalPort -eq 3001 })
    if ($v5L.Count -ne 0) { echo 'STOP [V5cleanup] a listener is still up' } else {
      try { $ErrorActionPreference = 'Continue'; $v5R = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree remove --force $v5Test 2>&1); $v5Rc = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap }
      if ($v5Rc -ne 0) { echo ('STOP [V5cleanup] worktree remove ' + $v5Rc) } else { Remove-Item -LiteralPath $v5Gate -ErrorAction SilentlyContinue
        if (Test-Path -LiteralPath $v5Test) { echo 'STOP [V5cleanup] worktree still present' } elseif (Test-Path -LiteralPath $v5Gate) { echo 'STOP [V5cleanup] gate file still present' } else {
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
            $v5Bak = @($v5U | Where-Object { [string]$_ -ceq 'package-lock.json.bak' }); $v5Nb = @($v5U | Where-Object { [string]$_.StartsWith('.next-broken/') }); $v5Else = @($v5U | Where-Object { ([string]$_ -cne 'package-lock.json.bak') -and (-not [string]$_.StartsWith('.next-broken/')) })
            $v5Utext = [string](@($v5U | ForEach-Object { [string]$_ }) -join "`n"); $v0Utext = [string](@($V0_UNTRACKED) -join "`n")
            echo ('[V5] untracked .next-broken=' + $v5Nb.Count + ' bak=' + $v5Bak.Count)
            if (@($v5c2 | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [V5cleanup] git exit ' + ($v5c2 -join ',')) } elseif ([string]$v5H[0] -cne '80244f7f34a1985bb2715e3117127f63de956398' -or [string]$v5H[0] -cne $V0_MAIN_HEAD) { echo 'STOP [V5cleanup] HEAD' } elseif ([string]$v5B[0] -cne 'main') { echo 'STOP [V5cleanup] branch' } elseif ($v5Bak.Count -ne 1 -or $v5Nb.Count -lt 1 -or $v5Else.Count -ne 0) { echo 'STOP [V5cleanup] untracked' } elseif ($v5Utext -cne $v0Utext) { echo 'STOP [V5cleanup] untracked list changed' } else {
              $v5Status = Join-Path $v5EvFull 'v5-status.txt'; $v5Bin = Join-Path $v5EvFull 'v5-diff.bin'; Set-Content -LiteralPath $v5Status -Value $v5D -Encoding ascii; $v5Dc = 2
              try { $ErrorActionPreference = 'Continue'; $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main diff --binary --output=$v5Bin 2>&1); $v5Dc = $LASTEXITCODE } finally { $ErrorActionPreference = $v5Eap }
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
  } }
```
STOP unless HEAD is still `$V0_MAIN_HEAD` and still `80244f7f34a1985bb2715e3117127f63de956398`, the branch is still `main`, the untracked list is identical to V0's, and both snapshot SHA256 values equal V0's. The block prints the V0 hash and the V5 hash for the status file, then the same pair for the diff file, then `V5 main snapshot unchanged`.
