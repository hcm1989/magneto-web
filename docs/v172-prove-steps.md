### 7. Test steps (Helder runs; one stage per message; STOP is fail-closed)

Windows (all Windows PowerShell 5.1 Desktop):
- W7: the gate window, for P0, P1, P2*, P3, P4, P6pre (r3), P5chk, P6 and P7, and (r2, MF-1) P5T at the live stage: P5T needs $V7cOk, $V7_SHA and $V7_STAGE that only P1..P4 set in W7.
- F: the fake (P5F, PR stage only).
- D: the dev server at the PR stage (P5D). Not used at the live stage.
- L: the listener check (P5L).

If W7 is lost, use P6 with the pasted stage and SHA, then P7n, both in a new window. (r3b, N-3: P6pre cannot run in a new window; it STOPs "P4 not OK in this window". On that recovery path P6's own reparse scan still STOPs on any reparse point or scan error before the remove.)

Rules for every block:
- Paste the block as is. Edit only `PASTE_*` literals.
- Any line that starts with `STOP` ends the stage. Send the full output to Benja and do not improvise.
- Helder's main clone (D:\JetBrains\RiderProjects\magneto-web) stays as-is: no clean, reset, stash, checkout, restore, pull, npm or lock writes, and autocrlf stays true. The only writes are fetch refs and .git/worktrees metadata.
- After every fake restart: one Ctrl+Shift+R in the browser before the shot (F-2).
- The title shot comes before Ctrl+C of the dev server (D, or W7 live) (r2a, N-C). Ctrl+C of the fake in M6 (down, keep-last-good) is not covered by this rule.
- Set-Location goes out of the worktree before it is removed (F-6; P6 does it as its first action).
- Every block that checks 3000/8765 STOPs first if `Get-NetTCPConnection` is missing (r2, MF-3), so the listener checks cannot fail open.
- P0 is write-once (r2, N-7). If P0 STOPs at "snapshot files not written" after a partial write, every rerun STOPs at "already exist". Recovery needs Helder's own words and a fresh evidence-dir decision; nobody deletes the evidence files on their own.
- P6 (r2, MF-4 and N-3) has its own edition gate and prints a reparse report (`root reparse=`, `reparse points inside=`, `scan errors=`, the V6e-b scan) before `git worktree remove`. Any junction, reparse point or scan error STOPs before the remove. A folder left behind is reported only: r2 has no delete block, and any delete needs its own reviewed block and Helder's words at that moment (G-9).
- P5T (r2, MF-2) asks for the base URL first and checks it (STOP without echoing the value, before any token prompt). r2a (N-A): both URL STOP texts add "If you typed the token here: cls, take no shot, and treat the token as exposed." The masked token prompt is the last read, and an empty token STOPs at once with nothing else read. Type only the URL (or Enter) at the first prompt; the token goes only into the second, masked one.

Message order:

| msg | stage | window | block | needs |
|---|---|---|---|---|
| M0 | PRE (gate G-4: answered "OK to run P0", 04:08 WET, relayed per Benje) | W7 (new) | P0 (blocks-r2a/P0.ps1 = blocks-r3/P0.ps1, sha256 698e4dc9...6ef6) | G-1 answered (r2a ACCEPT); nothing else open on 3000/8765 |
| -- | -- | -- | Benja sends the four `[P0] PIN` lines to Nadinho; the next paper revision (r3) pastes them into P1/P7n; Helder ACCEPTs it (G-5) | P0 OK |
| M1 | PR | W7 (new) | P1 with stage `pr` | G-5: ACCEPT of r3, which pastes the four P0 pins into P1 and P7n, after Teca's delta review of those pins. P1 and every later stage are not runnable until then. PR open |
| M2 | PR | W7 | P2pr (paste the PR head SHA) | P1 OK |
| M3 | PR | W7 | P3 | P2pr OK |
| M4 | PR | W7 | P4 | P3 OK |
| M4a | PR | W7 | P6pre (r3; read-only scan, no remove) | P4 OK |
| M5 | PR | W7 | P5chk (r3: integrity-card, ingest, bus, title, no-raw-html, typecheck; STOPs if app\api\ingest-card exists; r3b N-2: STOPs unless app\api\ingest\route.ts is byte-identical to 3f29d240 and, r3c, check-ingest.mjs and check-bus.mjs match the r3c-pinned PR head f71f35c2 hashes) | P6pre OK |
| M6 | PR | F + D + L | P5F (mode), P5D, P5L; shots per the fake table; Ctrl+C F, change the mode, rerun P5F, Ctrl+Shift+R; then down and keep-last-good | P5chk OK |
| M7 | PR | D, F | title shot -> Ctrl+C D -> wait 30 s -> web-offline shot -> Ctrl+C F (r2, MF-7) | all modes shot |
| M8 | PR | W7 | P6pre again (r3b, N-3), then P6 (gate G-6: Helder's OK at that moment; recursive worktree remove), one message each | M7 done; P6pre OK at M4a and again just before P6 (else no P6: the G-9 long-path block first) |
| M9 | PR | W7 | P7 (or P7n in a new window if W7 was lost) | P6 OK |
| M10 | LIVE (after Helder merges) | W7 (new) | P1 with stage `live` | merged |
| M11 | LIVE | W7 | P2live (paste merge, reviewed PR head and tree) | P1 OK |
| M12 | LIVE | W7 | P3, then P4 (one message each) | P2live OK |
| M12a | LIVE | W7 | P6pre (read-only scan) | P4 OK |
| M13 | LIVE | W7 (r2, MF-1), then L | P5T in W7 (URL prompt first, masked token last); P5L in L; card + title shot; then Ctrl+C in W7 | P6pre OK in W7 |
| M14 | LIVE | W7 | P6pre again (r3b, N-3), then P6 (gate G-8: Helder's OK at that moment), then P7 / P7n | P5T stopped; P6pre OK at M12a and again just before P6 (else no P6: the G-9 long-path block first) |

Shots, PR stage, in this order (r2, MF-7): one per fake mode (15 modes) -> down (after Ctrl+C F, Ctrl+Shift+R, wait 5 s; P5L shows 8765 listeners=0) -> keep-last-good (restart F in ok, Ctrl+Shift+R, then Ctrl+C F, no reload, 3 polls) -> restart F in ok, Ctrl+Shift+R -> the title shot (0.18.0) -> Ctrl+C D -> wait 30 s -> web-offline shot (card dimmed) -> Ctrl+C F. Live stage: card plus title, both before Ctrl+C.

Blocks (byte-identical copies of /workspace/v172/blocks-r3/*.ps1; parse-checked with pwsh 7.4.6, see section 9). r3 adds P6pre and changes P5chk; the other 14 are byte-identical to blocks-r2a (section 13):

#### P0 -- fresh V0 of the main clone (gate G-4; writes v0-* once, prints four PIN lines)

```powershell
. { $v7NoNet = $null -eq (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue); $V7preOk = $false; $v7Eap = $ErrorActionPreference; $Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v7Old = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v7Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; $v7D = @(); $v7H = @(); $v7B = @(); $v7Num = @(); $v7U = @(); $v7W = @(); $v7C = @(1, 1, 1, 1, 1, 1)
  $v7Wts = @('D:\JetBrains\RiderProjects\magneto-web-v171-live', 'D:\JetBrains\RiderProjects\magneto-web-v172-pr', 'D:\JetBrains\RiderProjects\magneto-web-v172-live')
  $v7Ps51 = ($PSVersionTable.PSVersion.Major -eq 5) -and ([string]$PSVersionTable.PSEdition -ceq 'Desktop'); echo ('[P0] PS ' + [string]$PSVersionTable.PSVersion + ' edition=' + [string]$PSVersionTable.PSEdition)
  echo ('[P0] token set=' + ($null -ne $env:MAGNETO_API_TOKEN) + ' base url set=' + ($null -ne $env:MAGNETO_API_BASE_URL) + ' (booleans only; both cleared now)')
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue
  $v7L = @(); if (-not $v7NoNet) { $v7L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 3000 -or $_.LocalPort -eq 8765 }) }
  $v7OldP = Test-Path -LiteralPath $v7Old; $v7GateP = Test-Path -LiteralPath $v7Gate
  echo ('[P0] report-only: magneto-web-v171-test folder present=' + $v7OldP + ' gate file present=' + $v7GateP + ' (never touched)')
  $v7EvFull = [System.IO.Path]::GetFullPath((Join-Path $env:TEMP 'magneto-v172-evidence')); $v7MainFull = [System.IO.Path]::GetFullPath($Main)
  if ($v7MainFull.Length -gt 3) { $v7MainFull = $v7MainFull.TrimEnd('\') }
  if ($v7EvFull.Length -gt 3) { $v7EvFull = $v7EvFull.TrimEnd('\') }
  $v7EvIn = $v7EvFull.Equals($v7MainFull, [System.StringComparison]::OrdinalIgnoreCase) -or $v7EvFull.StartsWith($v7MainFull + '\', [System.StringComparison]::OrdinalIgnoreCase)
  $v7V0s = Join-Path $v7EvFull 'v0-status.txt'; $v7V0d = Join-Path $v7EvFull 'v0-diff.bin'; $v7V0u = Join-Path $v7EvFull 'v0-untracked.txt'
  $v7Folders = @($v7Wts | Where-Object { Test-Path -LiteralPath $_ })
  if ($v7NoNet) { echo 'STOP [P0] Get-NetTCPConnection not found: the 3000/8765 listener checks would fail open' } elseif (-not $v7Ps51) { echo 'STOP [P0] not Windows PowerShell 5.x Desktop' } elseif ($v7L.Count -ne 0) { echo 'STOP [P0] a listener on 3000 or 8765' } elseif ($v7EvIn) { echo 'STOP [P0] evidence dir is inside the main clone' } elseif ((Test-Path -LiteralPath $v7V0s) -or (Test-Path -LiteralPath $v7V0d) -or (Test-Path -LiteralPath $v7V0u)) { echo 'STOP [P0] v1.72 V0 files already exist: never overwritten; report; recovery needs Helder own words and a fresh evidence-dir decision' } elseif ($v7Folders.Count -ne 0) { echo ('STOP [P0] worktree folder on disk: ' + ($v7Folders -join ', ')) } else {
    try { $ErrorActionPreference = 'Continue'
      $v7D = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main status --porcelain=v1 2>&1); $v7C[0] = $LASTEXITCODE
      $v7H = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse HEAD 2>&1); $v7C[1] = $LASTEXITCODE
      $v7B = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse --abbrev-ref HEAD 2>&1); $v7C[2] = $LASTEXITCODE
      $v7Num = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main diff --ignore-cr-at-eol --numstat 2>&1); $v7C[3] = $LASTEXITCODE
      $v7U = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main ls-files --others --exclude-standard 2>&1); $v7C[4] = $LASTEXITCODE
      $v7W = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree list --porcelain 2>&1); $v7C[5] = $LASTEXITCODE
    } finally { $ErrorActionPreference = $v7Eap }
    $v7Listed = @($v7W | Where-Object { $v7Line = [string]$_; $v7Line.StartsWith('worktree ', [System.StringComparison]::Ordinal) -and @($v7Wts | Where-Object { ($v7Line.Substring(9).Replace('/','\').TrimEnd('\')).Equals($_, [System.StringComparison]::OrdinalIgnoreCase) }).Count -ne 0 })
    $v7Hard = @($v7C[0], $v7C[1], $v7C[2], $v7C[4], $v7C[5] | Where-Object { $_ -ne 0 }); $v7NumExitOk = ($v7C[3] -eq 0 -or $v7C[3] -eq 1)
    echo ('[P0] HEAD=' + [string]$v7H[0] + ' branch=' + [string]$v7B[0]); echo ('[P0] status lines=' + $v7D.Count + ' untracked=' + $v7U.Count + ' ignore-cr numstat lines=' + $v7Num.Count + ' v171/v172 worktrees listed=' + $v7Listed.Count)
    $v7Num | ForEach-Object { echo ('[P0] ignore-cr numstat: ' + [string]$_) }
    if ($v7Hard.Count -ne 0 -or -not $v7NumExitOk) { echo ('STOP [P0] git exit ' + ($v7C -join ',')) } elseif ([string]$v7H[0] -cnotmatch '^[0-9a-f]{40}$') { echo 'STOP [P0] HEAD is not a 40-hex sha' } elseif ($v7Listed.Count -ne 0) { echo 'STOP [P0] a v171/v172 worktree is still registered: report' } else {
      $null = New-Item -ItemType Directory -Path $v7EvFull -Force; $v7Dc = 2
      Set-Content -LiteralPath $v7V0s -Value $v7D -Encoding ascii; Set-Content -LiteralPath $v7V0u -Value $v7U -Encoding ascii
      try { $ErrorActionPreference = 'Continue'; $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main diff --binary ('--output=' + $v7V0d) 2>&1); $v7Dc = $LASTEXITCODE } finally { $ErrorActionPreference = $v7Eap }
      if ($v7Dc -gt 1 -or -not (Test-Path -LiteralPath $v7V0s) -or -not (Test-Path -LiteralPath $v7V0d) -or -not (Test-Path -LiteralPath $v7V0u)) { echo 'STOP [P0] snapshot files not written: report; P0 is write-once, so recovery needs Helder own words and a fresh evidence-dir decision' } else {
        $v7Hs = [string](Get-FileHash -LiteralPath $v7V0s -Algorithm SHA256).Hash; $v7Hd = [string](Get-FileHash -LiteralPath $v7V0d -Algorithm SHA256).Hash; $v7Hu = [string](Get-FileHash -LiteralPath $v7V0u -Algorithm SHA256).Hash
        $v7EnvF = Join-Path $Main '.env.local'; echo ('[P0] main .env.local present=' + (Test-Path -LiteralPath $v7EnvF -PathType Leaf) + ' (metadata only; never read)')
        echo ('[P0] report-only: status sha equals v1.71 pin=' + ($v7Hs -ceq '956B0592EB251D934549818108BF47E17B9E2488095DE78926793FB9C5ADA65B') + ' diff sha equals v1.71 pin=' + ($v7Hd -ceq '2AA38DD699FF32247B9230BEDACA621678B40B62C283751DAF82096D6FDAEEC3'))
        echo ('[P0] PIN head=' + [string]$v7H[0]); echo ('[P0] PIN status=' + $v7Hs); echo ('[P0] PIN diff=' + $v7Hd); echo ('[P0] PIN untracked=' + $v7Hu)
        echo '[P0] OK fresh V0 written (no pin checked here). Send the [P0] lines to Benje; the next paper revision pins them; P1 refuses until then.'
      }
    }
  } }
```

#### P1 -- gate: main clone = P0 files = pins; sets the stage

```powershell
. { $v7NoNet = $null -eq (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue); $V7preOk = $false; $V7aOk = $false; $V7bOk = $false; $V7cOk = $false; $V7dStarted = $false; $V7eOk = $false; $V7fOk = $false; $V7_STAGE = $null; $V7_WT = $null; $V7_SHA = $null; $V7_PRE_HEAD = $null; $V7_PRE_STATUS_SHA = $null; $V7_PRE_DIFF_SHA = $null; $V7_PRE_UNTRACKED = $null; $V7_PRE_ENVLOCAL_TICKS = $null; $V7_PRE_OLDTEST = $null; $V7_PRE_GATE = $null
  $v7Eap = $ErrorActionPreference; $Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v7Old = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v7Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; $v7D = @(); $v7H = @(); $v7B = @(); $v7U = @(); $v7W = @(); $v7C = @(1, 1, 1, 1, 1)
  $v7Stage = 'PASTE_pr_OR_live'
  $v7PinH = '3f29d24001ade4f00f6fdf72bdb368649a7a00d1'
  $v7PinS = '689FDC87AEFD08160DAE8D9305B84AF65176DE99D0B8C4CE342662D92DCA6F14'
  $v7PinD = 'E85AFCC2E61C99A2C12959D01973401B7BFC22832DF2BCD089B39F0DBB87AEDF'
  $v7PinU = '347B98D8F5A01D1BD97BC76C76716A68445D328BA176330D2C902FF828A546B7'
  $v7Wts = @('D:\JetBrains\RiderProjects\magneto-web-v172-pr', 'D:\JetBrains\RiderProjects\magneto-web-v172-live')
  $v7Wt = $null; if ($v7Stage -ceq 'pr') { $v7Wt = $v7Wts[0] } elseif ($v7Stage -ceq 'live') { $v7Wt = $v7Wts[1] }
  $v7Ps51 = ($PSVersionTable.PSVersion.Major -eq 5) -and ([string]$PSVersionTable.PSEdition -ceq 'Desktop'); echo ('[P1] PS ' + [string]$PSVersionTable.PSVersion + ' edition=' + [string]$PSVersionTable.PSEdition + ' stage=' + $v7Stage)
  echo ('[P1] token set=' + ($null -ne $env:MAGNETO_API_TOKEN) + ' base url set=' + ($null -ne $env:MAGNETO_API_BASE_URL) + ' (booleans only; both cleared now)')
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue
  $v7L = @(); if (-not $v7NoNet) { $v7L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 3000 -or $_.LocalPort -eq 8765 }) }
  $v7OldP = Test-Path -LiteralPath $v7Old; $v7GateP = Test-Path -LiteralPath $v7Gate
  echo ('[P1] report-only: magneto-web-v171-test folder present=' + $v7OldP + ' gate file present=' + $v7GateP)
  $v7EvFull = [System.IO.Path]::GetFullPath((Join-Path $env:TEMP 'magneto-v172-evidence')); $v7MainFull = [System.IO.Path]::GetFullPath($Main)
  if ($v7MainFull.Length -gt 3) { $v7MainFull = $v7MainFull.TrimEnd('\') }
  if ($v7EvFull.Length -gt 3) { $v7EvFull = $v7EvFull.TrimEnd('\') }
  $v7EvIn = $v7EvFull.Equals($v7MainFull, [System.StringComparison]::OrdinalIgnoreCase) -or $v7EvFull.StartsWith($v7MainFull + '\', [System.StringComparison]::OrdinalIgnoreCase)
  $v7V0s = Join-Path $v7EvFull 'v0-status.txt'; $v7V0d = Join-Path $v7EvFull 'v0-diff.bin'; $v7V0u = Join-Path $v7EvFull 'v0-untracked.txt'
  $v7PinsOk = ($v7PinH -cmatch '^[0-9a-f]{40}$') -and ($v7PinS -cmatch '^[0-9A-F]{64}$') -and ($v7PinD -cmatch '^[0-9A-F]{64}$') -and ($v7PinU -cmatch '^[0-9A-F]{64}$')
  if ($v7NoNet) { echo 'STOP [P1] Get-NetTCPConnection not found: the 3000/8765 listener checks would fail open' } elseif (-not $v7Ps51) { echo 'STOP [P1] not Windows PowerShell 5.x Desktop' } elseif ($null -eq $v7Wt) { echo 'STOP [P1] stage must be pr or live' } elseif (-not $v7PinsOk) { echo 'STOP [P1] P0 pins not set: run P0, then use the next paper revision with the pins' } elseif ($v7L.Count -ne 0) { echo 'STOP [P1] a listener on 3000 or 8765' } elseif ($v7EvIn) { echo 'STOP [P1] evidence dir is inside the main clone' } elseif (-not (Test-Path -LiteralPath $v7V0s -PathType Leaf) -or -not (Test-Path -LiteralPath $v7V0d -PathType Leaf) -or -not (Test-Path -LiteralPath $v7V0u -PathType Leaf)) { echo 'STOP [P1] P0 evidence files missing' } elseif (@($v7Wts | Where-Object { Test-Path -LiteralPath $_ }).Count -ne 0) { echo 'STOP [P1] a v172 worktree folder already exists' } else {
    try { $ErrorActionPreference = 'Continue'
      $v7D = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main status --porcelain=v1 2>&1); $v7C[0] = $LASTEXITCODE
      $v7H = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse HEAD 2>&1); $v7C[1] = $LASTEXITCODE
      $v7B = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse --abbrev-ref HEAD 2>&1); $v7C[2] = $LASTEXITCODE
      $v7U = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main ls-files --others --exclude-standard 2>&1); $v7C[3] = $LASTEXITCODE
      $v7W = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree list --porcelain 2>&1); $v7C[4] = $LASTEXITCODE
    } finally { $ErrorActionPreference = $v7Eap }
    $v7Listed = @($v7W | Where-Object { $v7Line = [string]$_; $v7Line.StartsWith('worktree ', [System.StringComparison]::Ordinal) -and @($v7Wts | Where-Object { ($v7Line.Substring(9).Replace('/','\').TrimEnd('\')).Equals($_, [System.StringComparison]::OrdinalIgnoreCase) }).Count -ne 0 })
    echo ('[P1] HEAD=' + [string]$v7H[0] + ' branch=' + [string]$v7B[0] + ' status lines=' + $v7D.Count + ' untracked=' + $v7U.Count + ' v172 worktrees listed=' + $v7Listed.Count)
    if (@($v7C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P1] git exit ' + ($v7C -join ',')) } elseif ([string]$v7H[0] -cne $v7PinH) { echo 'STOP [P1] main HEAD is not the P0 pin' } elseif ([string]$v7B[0] -cne 'main') { echo 'STOP [P1] branch is not main' } elseif ($v7Listed.Count -ne 0) { echo 'STOP [P1] a v172 worktree is already registered' } else {
      $v7Ps = Join-Path $v7EvFull ('p1-' + $v7Stage + '-status.txt'); $v7Pd = Join-Path $v7EvFull ('p1-' + $v7Stage + '-diff.bin'); $v7Pu = Join-Path $v7EvFull ('p1-' + $v7Stage + '-untracked.txt'); $v7Dc = 2
      Set-Content -LiteralPath $v7Ps -Value $v7D -Encoding ascii; Set-Content -LiteralPath $v7Pu -Value $v7U -Encoding ascii
      try { $ErrorActionPreference = 'Continue'; $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main diff --binary ('--output=' + $v7Pd) 2>&1); $v7Dc = $LASTEXITCODE } finally { $ErrorActionPreference = $v7Eap }
      if ($v7Dc -gt 1 -or -not (Test-Path -LiteralPath $v7Ps) -or -not (Test-Path -LiteralPath $v7Pd) -or -not (Test-Path -LiteralPath $v7Pu)) { echo 'STOP [P1] snapshot' } else {
        $v7Hs = [string](Get-FileHash -LiteralPath $v7Ps -Algorithm SHA256).Hash; $v7Hd = [string](Get-FileHash -LiteralPath $v7Pd -Algorithm SHA256).Hash; $v7Hu = [string](Get-FileHash -LiteralPath $v7Pu -Algorithm SHA256).Hash
        $v7H0s = [string](Get-FileHash -LiteralPath $v7V0s -Algorithm SHA256).Hash; $v7H0d = [string](Get-FileHash -LiteralPath $v7V0d -Algorithm SHA256).Hash; $v7H0u = [string](Get-FileHash -LiteralPath $v7V0u -Algorithm SHA256).Hash
        echo ('[P1] status V0=' + $v7H0s + ' now=' + $v7Hs + ' pin=' + $v7PinS); echo ('[P1] diff V0=' + $v7H0d + ' now=' + $v7Hd + ' pin=' + $v7PinD); echo ('[P1] untracked V0=' + $v7H0u + ' now=' + $v7Hu + ' pin=' + $v7PinU)
        $v7EnvF = Join-Path $Main '.env.local'; $v7EnvT = $null; if (Test-Path -LiteralPath $v7EnvF -PathType Leaf) { $v7EnvT = (Get-Item -LiteralPath $v7EnvF -Force).LastWriteTimeUtc.Ticks }
        echo ('[P1] main .env.local present=' + ($null -ne $v7EnvT) + ' (metadata only; never read)')
        if ($v7Hs -cne $v7H0s -or $v7Hs -cne $v7PinS) { echo 'STOP [P1] status sha is not V0 and the pin' } elseif ($v7Hd -cne $v7H0d -or $v7Hd -cne $v7PinD) { echo 'STOP [P1] diff sha is not V0 and the pin' } elseif ($v7Hu -cne $v7H0u -or $v7Hu -cne $v7PinU) { echo 'STOP [P1] untracked list is not V0 and the pin' } else {
          $V7_STAGE = $v7Stage; $V7_WT = $v7Wt; $V7_PRE_HEAD = [string]$v7H[0]; $V7_PRE_STATUS_SHA = $v7Hs; $V7_PRE_DIFF_SHA = $v7Hd; $V7_PRE_UNTRACKED = @($v7U | ForEach-Object { [string]$_ }); $V7_PRE_ENVLOCAL_TICKS = $v7EnvT; $V7_PRE_OLDTEST = $v7OldP; $V7_PRE_GATE = $v7GateP; $V7preOk = $true
          echo ('[P1] OK main clone equals P0 and the three pins; stage=' + $V7_STAGE + ' worktree=' + $V7_WT) }
      }
    }
  } }
```

#### P2pr -- PR head is a descendant of 3f29d240; main HEAD unchanged

```powershell
. { $V7aOk = $false; $V7bOk = $false; $V7cOk = $false; $V7_SHA = $null; $v7Eap = $ErrorActionPreference; $Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v7Base = '3f29d24001ade4f00f6fdf72bdb368649a7a00d1'; $v7H = @(); $v7O = @(); $v7T = @(); $v7C = @(1, 1, 1, 1, 1); $v7Anc = 2
  $v7Head = 'PASTE_PR_HEAD_SHA_FROM_THE_PR_PAGE'
  if (-not $V7preOk -or $V7_STAGE -cne 'pr') { echo 'STOP [P2pr] P1 not OK for stage pr in this window' } elseif ($v7Head -cnotmatch '^[0-9a-f]{40}$') { echo 'STOP [P2pr] PR head sha is not 40 lowercase hex' } elseif (Test-Path -LiteralPath $V7_WT) { echo 'STOP [P2pr] PR worktree folder exists' } else {
    try { $ErrorActionPreference = 'Continue'; $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main fetch --no-auto-gc origin 2>&1); $v7C[0] = $LASTEXITCODE
      if ($v7C[0] -eq 0) { $v7H = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse HEAD 2>&1); $v7C[1] = $LASTEXITCODE; $v7O = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse refs/remotes/origin/main 2>&1); $v7C[2] = $LASTEXITCODE; $v7T = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main show -s '--format=%T' $v7Head 2>&1); $v7C[3] = $LASTEXITCODE
        $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main merge-base --is-ancestor $v7Base $v7Head 2>&1); $v7Anc = $LASTEXITCODE; $v7C[4] = 0 }
    } finally { $ErrorActionPreference = $v7Eap }
    echo ('[P2pr] origin/main=' + [string]$v7O[0] + ' (report-only)'); echo ('[P2pr] PR head=' + $v7Head + ' tree=' + [string]$v7T[0] + ' base 3f29d240 is ancestor exit=' + $v7Anc)
    if (@($v7C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P2pr] git exit ' + ($v7C -join ',')) } elseif ([string]$v7H[0] -cne $V7_PRE_HEAD) { echo 'STOP [P2pr] main HEAD moved' } elseif ($v7T.Count -ne 1 -or [string]$v7T[0] -cnotmatch '^[0-9a-f]{40}$') { echo 'STOP [P2pr] PR head commit not found after fetch' } elseif ($v7Anc -ne 0) { echo 'STOP [P2pr] PR head does not descend from main 3f29d240' } else { $V7_SHA = $v7Head; $V7aOk = $true; echo ('[P2pr] OK PR head=' + $V7_SHA + ' tree=' + [string]$v7T[0] + ' main HEAD unchanged') }
  } }
```

#### P2live -- merge parents and tree = the reviewed PR head

```powershell
. { $v7NoNet = $null -eq (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue); $V7aOk = $false; $V7bOk = $false; $V7cOk = $false; $V7_SHA = $null; $v7Eap = $ErrorActionPreference; $Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v7Base = '3f29d24001ade4f00f6fdf72bdb368649a7a00d1'; $v7H = @(); $v7O = @(); $v7T = @(); $v7P = @(); $v7C = @(1, 1, 1, 1, 1)
  $v7Tree = 'PASTE_REVIEWED_PR_HEAD_TREE_FROM_PAPER'
  $v7PrHead = 'PASTE_REVIEWED_PR_HEAD_SHA_FROM_PAPER'
  $v7Merge = 'PASTE_MERGE_SHA_FROM_THE_MERGED_PR_PAGE'
  $v7L = @(); if (-not $v7NoNet) { $v7L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 3000 }) }
  if ($v7NoNet) { echo 'STOP [P2live] Get-NetTCPConnection not found: the 3000/8765 listener checks would fail open' } elseif (-not $V7preOk -or $V7_STAGE -cne 'live') { echo 'STOP [P2live] P1 not OK for stage live in this window' } elseif ($v7Merge -cnotmatch '^[0-9a-f]{40}$' -or $v7Tree -cnotmatch '^[0-9a-f]{40}$' -or $v7PrHead -cnotmatch '^[0-9a-f]{40}$') { echo 'STOP [P2live] merge sha, tree pin or PR head pin is not 40 lowercase hex' } elseif (Test-Path -LiteralPath $V7_WT) { echo 'STOP [P2live] live worktree folder exists' } elseif ($v7L.Count -ne 0) { echo 'STOP [P2live] port 3000 in use' } else {
    try { $ErrorActionPreference = 'Continue'; $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main fetch --no-auto-gc origin 2>&1); $v7C[0] = $LASTEXITCODE
      if ($v7C[0] -eq 0) { $v7H = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse HEAD 2>&1); $v7C[1] = $LASTEXITCODE; $v7O = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse refs/remotes/origin/main 2>&1); $v7C[2] = $LASTEXITCODE; $v7T = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main show -s '--format=%T' $v7Merge 2>&1); $v7C[3] = $LASTEXITCODE
        $v7P = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main show -s '--format=%P' $v7Merge 2>&1)
        $v7C[4] = $LASTEXITCODE }
    } finally { $ErrorActionPreference = $v7Eap }
    $v7Par = @(([string]$v7P[0]) -split ' ' | Where-Object { $_ -ne '' })
    $v7ParOk = ($v7Par.Count -eq 1 -and $v7Par[0] -ceq $v7Base) -or ($v7Par.Count -eq 2 -and $v7Par[0] -ceq $v7Base -and $v7Par[1] -ceq $v7PrHead)
    echo ('[P2live] origin/main=' + [string]$v7O[0]); echo ('[P2live] merge tree=' + [string]$v7T[0] + ' want=' + $v7Tree); echo ('[P2live] merge parents=' + ($v7Par -join ' ') + ' count=' + $v7Par.Count)
    if (@($v7C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P2live] git exit ' + ($v7C -join ',')) } elseif ([string]$v7H[0] -cne $V7_PRE_HEAD) { echo 'STOP [P2live] main HEAD moved' } elseif ($v7O.Count -ne 1 -or [string]$v7O[0] -cne $v7Merge) { echo 'STOP [P2live] origin/main is not the merge sha' } elseif ($v7T.Count -ne 1 -or [string]$v7T[0] -cne $v7Tree) { echo 'STOP [P2live] merge tree is not the reviewed PR head tree' } elseif (-not $v7ParOk) { echo 'STOP [P2live] merge parents are not 3f29d240 (squash) or 3f29d240 + PR head (merge commit)' } else { $V7_SHA = $v7Merge; $V7aOk = $true; echo ('[P2live] OK merge=' + $V7_SHA + ' tree=' + $v7Tree + ' parents=' + $v7Par.Count + ' main HEAD unchanged') }
  } }
```

#### P3 -- worktree add --detach beside the main clone; clean, LF, no env file

```powershell
. { $V7bOk = $false; $V7cOk = $false; $v7Eap = $ErrorActionPreference; $Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v7H = @(); $v7S = @(); $v7E = @(); $v7Tk = @(); $v7C = @(1, 1, 1, 1, 1)
  $v7Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local')
  if (-not $V7aOk -or $null -eq $V7_SHA -or $null -eq $V7_WT) { echo 'STOP [P3] P2pr or P2live not OK in this window' } elseif (Test-Path -LiteralPath $V7_WT) { echo 'STOP [P3] worktree folder exists' } else {
    try { $ErrorActionPreference = 'Continue'; $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree add --detach $V7_WT $V7_SHA 2>&1); $v7C[0] = $LASTEXITCODE
      if ($v7C[0] -eq 0) { $v7H = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $V7_WT rev-parse HEAD 2>&1); $v7C[1] = $LASTEXITCODE; $v7S = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $V7_WT status --porcelain=v1 2>&1); $v7C[2] = $LASTEXITCODE; $v7E = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $V7_WT ls-files --eol 2>&1); $v7C[3] = $LASTEXITCODE; $v7Tk = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $V7_WT ls-files -- @v7Env 2>&1); $v7C[4] = $LASTEXITCODE }
    } finally { $ErrorActionPreference = $v7Eap }
    $v7Crlf = @($v7E | Where-Object { ([string]$_) -cmatch '(^|\s)w/crlf(\s|$)' }); $v7Present = @($v7Env | Where-Object { Test-Path -LiteralPath (Join-Path $V7_WT $_) })
    echo ('[P3] files=' + $v7E.Count + ' w/crlf=' + $v7Crlf.Count + ' status lines=' + $v7S.Count + ' env names present=' + $v7Present.Count)
    if (@($v7C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P3] git exit ' + ($v7C -join ',')) } elseif ($v7H.Count -ne 1 -or [string]$v7H[0] -cne $V7_SHA) { echo 'STOP [P3] worktree HEAD is not the pinned sha' } elseif ($v7S.Count -ne 0) { echo 'STOP [P3] new worktree is not clean' } elseif ($v7Crlf.Count -ne 0) { echo 'STOP [P3] CRLF in the new worktree' } elseif ($v7Tk.Count -ne 0) { echo 'STOP [P3] tracked env file' } elseif ($v7Present.Count -ne 0) { echo 'STOP [P3] env file present in the new worktree' } else { $V7bOk = $true; echo ('[P3] OK ' + $V7_WT + ' at ' + $V7_SHA + ' (LF, clean, no env file)') }
  } }
```

#### P4 -- npm ci in the worktree only

```powershell
. { $V7cOk = $false; $v7Eap = $ErrorActionPreference; $v7Parent = 'D:\JetBrains\RiderProjects'; $v7O = @(); $v7S = @(); $v7C = @(1, 1)
  if (-not $V7bOk -or $null -eq $V7_WT) { echo 'STOP [P4] P3 not OK' } elseif (-not (Test-Path -LiteralPath (Join-Path $V7_WT 'package-lock.json') -PathType Leaf)) { echo 'STOP [P4] no worktree' } else { Set-Location -LiteralPath $V7_WT
    try { $ErrorActionPreference = 'Continue'; $v7O = @(npm ci 2>&1); $v7C[0] = $LASTEXITCODE; $v7S = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $V7_WT status --porcelain=v1 2>&1); $v7C[1] = $LASTEXITCODE } finally { $ErrorActionPreference = $v7Eap; Set-Location -LiteralPath $v7Parent }
    $v7O | Select-Object -Last 4 | ForEach-Object { echo ([string]$_) }
    if ($v7C[0] -ne 0) { echo ('STOP [P4] npm ci exit ' + $v7C[0]) } elseif ($v7C[1] -ne 0 -or $v7S.Count -ne 0) { echo 'STOP [P4] worktree changed after npm ci' } else { $V7cOk = $true; echo ('[P4] OK npm ci, worktree status empty, cwd=' + (Get-Location).Path) }
  } }
```

#### P6pre -- W7 after P4 (M4a / M12a): read-only scan, no remove

```powershell
. { $v7NoNet = $null -eq (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue); $V7scanOk = $false; $v7Parent = 'D:\JetBrains\RiderProjects'; $Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v7Max = 248; $v7Eap = $ErrorActionPreference; $v7ItemN = 0; $v7RpErr = New-Object System.Collections.ArrayList; $v7Q = New-Object System.Collections.Queue; $v7Long = 0; $v7LongN = 0; $v7RpIn = 0; $v7RootRp = $false
  $v7Ps51 = ($PSVersionTable.PSVersion.Major -eq 5) -and ([string]$PSVersionTable.PSEdition -ceq 'Desktop'); echo ('[P6pre] PS ' + [string]$PSVersionTable.PSVersion + ' edition=' + [string]$PSVersionTable.PSEdition + ' stage=' + $V7_STAGE + ' (read-only: no remove, no write; walks folder by folder, never enters a reparse point)')
  $v7Lit = $null; if ($V7_STAGE -ceq 'pr') { $v7Lit = 'D:\JetBrains\RiderProjects\magneto-web-v172-pr' } elseif ($V7_STAGE -ceq 'live') { $v7Lit = 'D:\JetBrains\RiderProjects\magneto-web-v172-live' }
  if ($v7NoNet) { echo 'STOP [P6pre] Get-NetTCPConnection not found: the 3000/8765 listener checks would fail open' } elseif (-not $v7Ps51) { echo 'STOP [P6pre] not Windows PowerShell 5.x Desktop' } elseif (-not $V7cOk -or $null -eq $V7_WT -or $null -eq $v7Lit) { echo 'STOP [P6pre] P4 not OK in this window (P6pre runs in W7 right after P4)' } else {
    $v7WtFull = [System.IO.Path]::GetFullPath($v7Lit).TrimEnd('\'); $v7MainFull = [System.IO.Path]::GetFullPath($Main).TrimEnd('\')
    if ($v7WtFull -cne $v7Lit -or $V7_WT -cne $v7Lit -or (Split-Path -Parent $v7WtFull) -cne $v7Parent -or -not ([string](Split-Path -Leaf $v7WtFull)).StartsWith('magneto-web-v172-', [System.StringComparison]::Ordinal) -or $v7WtFull.Equals($v7MainFull, [System.StringComparison]::OrdinalIgnoreCase)) { echo 'STOP [P6pre] path guard' } elseif (-not (Test-Path -LiteralPath $v7WtFull -PathType Container)) { echo 'STOP [P6pre] worktree folder missing' } else {
      $v7RootRp = (([int](Get-Item -LiteralPath $v7WtFull -Force).Attributes) -band [int][System.IO.FileAttributes]::ReparsePoint) -ne 0
      if (-not $v7RootRp) { $v7Q.Enqueue($v7WtFull) }
      try { $ErrorActionPreference = 'Continue'
        while ($v7Q.Count -gt 0) { $v7Dir = [string]$v7Q.Dequeue()
          foreach ($v7I in @(Get-ChildItem -LiteralPath $v7Dir -Force -ErrorAction SilentlyContinue -ErrorVariable +v7RpErr)) { $v7ItemN++; $v7Len = ([string]$v7I.FullName).Length; if ($v7Len -gt $v7Long) { $v7Long = $v7Len }; if ($v7Len -ge $v7Max) { $v7LongN++ }
            if ((([int]$v7I.Attributes) -band [int][System.IO.FileAttributes]::ReparsePoint) -ne 0) { $v7RpIn++; if ($v7RpIn -le 5) { echo ('[P6pre] reparse point (recorded, not entered): ' + [string]$v7I.FullName) } } elseif ($v7I.PSIsContainer) { $v7Q.Enqueue([string]$v7I.FullName) }
          }
        }
      } finally { $ErrorActionPreference = $v7Eap }
      echo ('[P6pre] root reparse=' + $v7RootRp + ' reparse points inside=' + $v7RpIn + ' scan errors=' + @($v7RpErr).Count + ' items=' + $v7ItemN + ' longest path=' + $v7Long + ' paths at or over ' + $v7Max + '=' + $v7LongN)
      if ($v7RootRp -or $v7RpIn -ne 0) { echo 'STOP [P6pre] junction or reparse point in the worktree: report; do not run P6; a separate reviewed block and Helder own words are needed (G-9)' } elseif (@($v7RpErr).Count -ne 0) { echo 'STOP [P6pre] scan errors (long path or access): report; do not run P6; a separate reviewed long-path block and Helder own words are needed (G-9)' } elseif ($v7LongN -ne 0 -or $v7Long -ge $v7Max) { echo ('STOP [P6pre] a full path is at or over ' + $v7Max + ' characters: report; do not run P6; a separate reviewed long-path block and Helder own words are needed (G-9)') } elseif ($v7ItemN -eq 0) { echo 'STOP [P6pre] scan found no items (P4 should have made node_modules): report' } else { $V7scanOk = $true; echo ('[P6pre] OK read-only scan clean: no reparse point, no scan error, longest path ' + $v7Long + ' < ' + $v7Max) }
    }
  } }
```

#### P5chk -- check-integrity-card, check-ingest, check-bus, title, no-raw-html, typecheck; no ingest-card route

```powershell
. { $V7chkOk = $false; $v7Eap = $ErrorActionPreference; $v7Parent = 'D:\JetBrains\RiderProjects'; $v7S = @(); $v7Rc = @(1, 1, 1, 1, 1, 1); $v7Sc = 1
  $v7Need = @('scripts\check-integrity-card.mjs', 'scripts\check-ingest.mjs', 'scripts\check-bus.mjs', 'scripts\check-title-version.mjs', 'scripts\check-no-raw-html.mjs', 'scripts\fake-magneto-api-v172.mjs', 'app\api\ingest\route.ts')
  $v7Pin3 = @('scripts\check-ingest.mjs|14EE8DD797E3CAA4201018334DFC6E069684B2889F170D1911B6B85D621C22F9|head', 'scripts\check-bus.mjs|079757AE35E9660A557B33C349BD0F9069D4770E321F1BEB17D90F06824CAE29|head', 'app\api\ingest\route.ts|DA41AFD9C758C17F57E41EB93BAE38C8C539F3AD28D7F2CAFA847B30213E8702|base'); $v7HashBad = @()
  if (-not $V7cOk -or $V7_STAGE -cne 'pr') { echo 'STOP [P5chk] P4 not OK for stage pr' } elseif (@($v7Need | Where-Object { -not (Test-Path -LiteralPath (Join-Path $V7_WT $_) -PathType Leaf) }).Count -ne 0) { echo 'STOP [P5chk] a v1.72 script or app\api\ingest\route.ts is missing in the PR worktree' } elseif (Test-Path -LiteralPath (Join-Path $V7_WT 'app\api\ingest-card')) { echo 'STOP [P5chk] app\api\ingest-card exists: Q-2 is B (reuse /api/ingest), so there must be no ingest-card route' } elseif (($v7HashBad = @($v7Pin3 | Where-Object { $v7P = ([string]$_).Split('|'); ([string](Get-FileHash -LiteralPath (Join-Path $V7_WT $v7P[0]) -Algorithm SHA256).Hash) -cne $v7P[1] })).Count -ne 0) { echo ('STOP [P5chk] hash mismatch (Q-2 B, proof 4): ' + (@($v7HashBad | ForEach-Object { $v7P = ([string]$_).Split('|'); if ($v7P[2] -ceq 'base') { $v7P[0] + ' is not byte-identical to 3f29d240' } else { $v7P[0] + ' does not match the r3c-pinned PR head f71f35c2 hash (version-only edits vs 3f29d240 expected)' } }) -join '; ')) } else { echo '[P5chk] app\api\ingest\route.ts byte-identical to 3f29d240; check-ingest.mjs and check-bus.mjs match the r3c-pinned PR head f71f35c2 hashes (version-only edits vs 3f29d240)'; Set-Location -LiteralPath $V7_WT
    try { $ErrorActionPreference = 'Continue'
      node scripts/check-integrity-card.mjs 2>&1 | ForEach-Object { echo ('[P5chk] integrity-card: ' + [string]$_) }; $v7Rc[0] = $LASTEXITCODE
      node scripts/check-ingest.mjs 2>&1 | Select-Object -Last 2 | ForEach-Object { echo ('[P5chk] ingest line: ' + [string]$_) }; $v7Rc[1] = $LASTEXITCODE
      node scripts/check-bus.mjs 2>&1 | Select-Object -Last 2 | ForEach-Object { echo ('[P5chk] bus line: ' + [string]$_) }; $v7Rc[2] = $LASTEXITCODE
      node scripts/check-title-version.mjs 2>&1 | ForEach-Object { echo ('[P5chk] title: ' + [string]$_) }; $v7Rc[3] = $LASTEXITCODE
      node scripts/check-no-raw-html.mjs 2>&1 | Select-Object -Last 2 | ForEach-Object { echo ('[P5chk] no-raw-html: ' + [string]$_) }; $v7Rc[4] = $LASTEXITCODE
      npm run typecheck 2>&1 | Select-Object -Last 3 | ForEach-Object { echo ('[P5chk] typecheck: ' + [string]$_) }; $v7Rc[5] = $LASTEXITCODE
      $v7S = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $V7_WT status --porcelain=v1 2>&1); $v7Sc = $LASTEXITCODE
    } finally { $ErrorActionPreference = $v7Eap; Set-Location -LiteralPath $v7Parent }
    echo ('[P5chk] exits integrity-card,ingest,bus,title,no-raw-html,typecheck=' + ($v7Rc -join ',') + ' status lines=' + $v7S.Count)
    if (@($v7Rc | Where-Object { $_ -ne 0 }).Count -ne 0) { echo 'STOP [P5chk] a check failed' } elseif ($v7Sc -ne 0 -or $v7S.Count -ne 0) { echo 'STOP [P5chk] worktree changed by the checks' } else { $V7chkOk = $true; echo '[P5chk] OK checks pass, worktree status empty' }
  } }
```

#### P5F -- Window F: v172 fake on 127.0.0.1:8765

```powershell
. { $v7NoNet = $null -eq (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue); $v7Parent = 'D:\JetBrains\RiderProjects'; $v7Wt = 'D:\JetBrains\RiderProjects\magneto-web-v172-pr'
  $v7Mode = 'PASTE_MODE'
  $v7Modes = @('ok', 'fresh', 'events', 'partial', 'boundary', '401', '404', '503other', '503bare', '503html', '500', 'badjson', 'slow', 'drop', 'reset')
  $v7Ps51 = ($PSVersionTable.PSVersion.Major -eq 5) -and ([string]$PSVersionTable.PSEdition -ceq 'Desktop'); echo ('[P5F] PS ' + [string]$PSVersionTable.PSVersion + ' edition=' + [string]$PSVersionTable.PSEdition + ' mode=' + $v7Mode)
  echo ('[P5F] token set=' + ($null -ne $env:MAGNETO_API_TOKEN) + ' base url set=' + ($null -ne $env:MAGNETO_API_BASE_URL) + ' (booleans only; both cleared now)')
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue
  $v7L8 = @(); if (-not $v7NoNet) { $v7L8 = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 8765 }) }
  if ($v7NoNet) { echo 'STOP [P5F] Get-NetTCPConnection not found: the 3000/8765 listener checks would fail open' } elseif (-not $v7Ps51) { echo 'STOP [P5F] not Windows PowerShell 5.x Desktop' } elseif (-not ($v7Modes -ccontains $v7Mode)) { echo ('STOP [P5F] mode must be one of: ' + ($v7Modes -join ', ') + ' (down = Ctrl+C this fake and do not restart it)') } elseif (-not (Test-Path -LiteralPath (Join-Path $v7Wt 'scripts\fake-magneto-api-v172.mjs') -PathType Leaf)) { echo 'STOP [P5F] fake script missing in the PR worktree' } elseif ($v7L8.Count -ne 0) { echo 'STOP [P5F] something already listens on 8765: stop the old fake first' } else {
    Set-Location -LiteralPath $v7Wt; $env:FAKE_MODE = $v7Mode
    echo ('[P5F] fake on 127.0.0.1:8765 mode=' + $v7Mode + '. After it says listening: Ctrl+Shift+R once in the browser, wait for the card, then the shot. Ctrl+C here stops it (that is mode down).')
  try { node scripts/fake-magneto-api-v172.mjs } finally { Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue; Set-Location -LiteralPath 'D:\JetBrains\RiderProjects' }
  } }
```

#### P5D -- Window D: next dev on 127.0.0.1:3000 against the fake

```powershell
. { $v7NoNet = $null -eq (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue); $v7Eap = $ErrorActionPreference; $v7Parent = 'D:\JetBrains\RiderProjects'; $v7Wt = 'D:\JetBrains\RiderProjects\magneto-web-v172-pr'; $v7H = @(); $v7S = @(); $v7C = @(1, 1)
  $v7Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local')
  $v7Ps51 = ($PSVersionTable.PSVersion.Major -eq 5) -and ([string]$PSVersionTable.PSEdition -ceq 'Desktop'); echo ('[P5D] PS ' + [string]$PSVersionTable.PSVersion + ' edition=' + [string]$PSVersionTable.PSEdition)
  echo ('[P5D] token set=' + ($null -ne $env:MAGNETO_API_TOKEN) + ' base url set=' + ($null -ne $env:MAGNETO_API_BASE_URL) + ' (booleans only; both cleared now)')
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue
  $v7L = @(); if (-not $v7NoNet) { $v7L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 3000 }) }; $v7Ep = @($v7Env | Where-Object { Test-Path -LiteralPath (Join-Path $v7Wt $_) })
  if ($v7NoNet) { echo 'STOP [P5D] Get-NetTCPConnection not found: the 3000/8765 listener checks would fail open' } elseif (-not $v7Ps51) { echo 'STOP [P5D] not Windows PowerShell 5.x Desktop' } elseif (-not (Test-Path -LiteralPath (Join-Path $v7Wt 'node_modules') -PathType Container)) { echo 'STOP [P5D] PR worktree or node_modules missing (P3/P4 first)' } elseif ($v7L.Count -ne 0) { echo 'STOP [P5D] port 3000 in use' } elseif ($v7Ep.Count -ne 0) { echo ('STOP [P5D] env file in worktree: ' + ($v7Ep -join ',')) } else {
    try { $ErrorActionPreference = 'Continue'; $v7H = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $v7Wt rev-parse HEAD 2>&1); $v7C[0] = $LASTEXITCODE; $v7S = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $v7Wt status --porcelain=v1 2>&1); $v7C[1] = $LASTEXITCODE } finally { $ErrorActionPreference = $v7Eap }
    $v7Other = @($v7S | Where-Object { [string]$_ -cne ' M next-env.d.ts' })
    if (@($v7C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P5D] git exit ' + ($v7C -join ',')) } elseif ($v7Other.Count -ne 0) { echo 'STOP [P5D] worktree status: only next-env.d.ts may differ' } else {
      $env:MAGNETO_API_BASE_URL = 'http://127.0.0.1:8765'; $env:MAGNETO_API_TOKEN = 'dummy-v172-not-a-token'; Set-Location -LiteralPath $v7Wt
      echo ('[P5D] PR worktree HEAD=' + [string]$v7H[0] + ' (compare with the PR page); base url = loopback fake; token = the dummy from the fake script (not a secret)')
      echo '[P5D] next dev on 127.0.0.1:3000. Run [P5L] in Window L, then open http://127.0.0.1:3000 and press Ctrl+Shift+R after every fake restart. Ctrl+C clears both values and leaves the worktree.'
  try { npx --no-install next dev -H 127.0.0.1 -p 3000 } finally { Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Set-Location -LiteralPath 'D:\JetBrains\RiderProjects' }
    }
  } }
```

#### P5L -- Window L: loopback listeners on 3000/8765

```powershell
. { $v7NoNet = $null -eq (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue); $v7L = @(); if (-not $v7NoNet) { $v7L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 3000 -or $_.LocalPort -eq 8765 }) }
  $v7L | ForEach-Object { echo ('[P5L] listen ' + $_.LocalAddress + ':' + $_.LocalPort + ' pid=' + $_.OwningProcess) }
  $v7Bad = @($v7L | Where-Object { [string]$_.LocalAddress -cne '127.0.0.1' }); $v7L3 = @($v7L | Where-Object { $_.LocalPort -eq 3000 }); $v7L8 = @($v7L | Where-Object { $_.LocalPort -eq 8765 })
  if ($v7NoNet) { echo 'STOP [P5L] Get-NetTCPConnection not found: the 3000/8765 listener checks would fail open' } elseif ($v7L3.Count -eq 0) { echo 'STOP [P5L] nothing listens on 3000 yet' } elseif ($v7Bad.Count -ne 0) { echo 'STOP [P5L] non-loopback listener on 3000 or 8765: Ctrl+C both now' } else { echo ('[P5L] OK every listener is 127.0.0.1; 8765 listeners=' + $v7L8.Count + ' (0 is expected only in mode down, fake stopped)') } }
```

#### P5T -- W7, live: URL prompt first, masked token last; next dev on 127.0.0.1:3000

```powershell
. { $v7NoNet = $null -eq (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue); $V7dStarted = $false; $v7Eap = $ErrorActionPreference; $v7H = @(); $v7S = @(); $v7C = @(1, 1); $v7Sec = $null; $v7Url = ''; $v7Ptr = [IntPtr]::Zero
  $v7Env = @('.env', '.env.local', '.env.development', '.env.development.local', '.env.production', '.env.production.local', '.env.test', '.env.test.local')
  $v7Ps51 = ($PSVersionTable.PSVersion.Major -eq 5) -and ([string]$PSVersionTable.PSEdition -ceq 'Desktop'); echo ('[P5T] PS ' + [string]$PSVersionTable.PSVersion + ' edition=' + [string]$PSVersionTable.PSEdition + ' (run in W7, after P4)')
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue
  $v7L = @(); if (-not $v7NoNet) { $v7L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 3000 -or $_.LocalPort -eq 8765 }) }
  if ($v7NoNet) { echo 'STOP [P5T] Get-NetTCPConnection not found: the 3000/8765 listener checks would fail open' } elseif (-not $v7Ps51) { echo 'STOP [P5T] not Windows PowerShell 5.x Desktop' } elseif (-not $V7cOk -or $null -eq $V7_SHA -or $V7_STAGE -cne 'live') { echo 'STOP [P5T] P4 not OK for stage live in this window (P5T runs in W7)' } elseif ($v7L.Count -ne 0) { echo 'STOP [P5T] port 3000 or 8765 in use' } elseif (@($v7Env | Where-Object { Test-Path -LiteralPath (Join-Path $V7_WT $_) }).Count -ne 0) { echo 'STOP [P5T] env file in worktree' } else {
    try { $ErrorActionPreference = 'Continue'; $v7H = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $V7_WT rev-parse HEAD 2>&1); $v7C[0] = $LASTEXITCODE; $v7S = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $V7_WT status --porcelain=v1 2>&1); $v7C[1] = $LASTEXITCODE } finally { $ErrorActionPreference = $v7Eap }
    if (@($v7C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P5T] git exit ' + ($v7C -join ',')) } elseif ([string]$v7H[0] -cne $V7_SHA) { echo 'STOP [P5T] worktree HEAD is not the merge sha' } elseif ($v7S.Count -ne 0) { echo 'STOP [P5T] worktree status not empty' } else {
      $v7Url = [string](Read-Host -Prompt 'MAGNETO_API_BASE_URL (Enter = code default; never the token here)')
      if ($v7Url -cne '' -and -not $v7Url.StartsWith('http://', [System.StringComparison]::Ordinal)) { echo 'STOP [P5T] base url must start with http:// (value not shown): no token prompt was made. If you typed the token here: cls, take no shot, and treat the token as exposed.' } elseif ($v7Url -cne '' -and $v7Url -cnotmatch '^http://[A-Za-z0-9.-]+:[0-9]{1,5}$') { echo 'STOP [P5T] base url must look like http://host:port (no https, path or trailing slash; value not shown): no token prompt was made. If you typed the token here: cls, take no shot, and treat the token as exposed.' } else {
        $v7Sec = Read-Host -AsSecureString -Prompt 'MAGNETO_API_TOKEN (typed, not shown; last prompt)'
        if ($null -eq $v7Sec -or $v7Sec.Length -eq 0) { if ($null -ne $v7Sec) { $v7Sec.Dispose() }; echo 'STOP [P5T] empty token: nothing else is read' } else {
          try { $v7Ptr = [System.Runtime.InteropServices.Marshal]::SecureStringToBSTR($v7Sec); $env:MAGNETO_API_TOKEN = [System.Runtime.InteropServices.Marshal]::PtrToStringBSTR($v7Ptr) } finally { if ($v7Ptr -ne [IntPtr]::Zero) { [System.Runtime.InteropServices.Marshal]::ZeroFreeBSTR($v7Ptr) }; $v7Sec.Dispose() }
          if ($v7Url -cne '') { $env:MAGNETO_API_BASE_URL = $v7Url }
          Set-Location -LiteralPath $V7_WT; $V7dStarted = $true
          echo ('[P5T] token set in this window only (not shown); base url from ' + $(if ($v7Url -cne '') { 'typed value' } else { 'code default' }) + '; HEAD=' + $V7_SHA)
          echo '[P5T] next dev on 127.0.0.1:3000. Run [P5L] in Window L, open http://127.0.0.1:3000, Ctrl+Shift+R once, then the title shot and the card shot BEFORE Ctrl+C. Ctrl+C clears the token and leaves the worktree; then P6 in this window.'
  try { npx --no-install next dev -H 127.0.0.1 -p 3000 } finally { Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Set-Location -LiteralPath 'D:\JetBrains\RiderProjects' }
        }
      }
    }
  } }
```

#### P6 -- cleanup: Set-Location out, edition gate, reparse report, remove the worktree (gate G-6 / G-8)

```powershell
. { $v7NoNet = $null -eq (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue); echo ('[P6] before cleanup: token set=' + ($null -ne $env:MAGNETO_API_TOKEN) + ' base url set=' + ($null -ne $env:MAGNETO_API_BASE_URL) + ' cwd=' + (Get-Location).Path + ' pr copy present=' + (Test-Path -LiteralPath 'D:\JetBrains\RiderProjects\magneto-web-v172-pr\.env.local') + ' live copy present=' + (Test-Path -LiteralPath 'D:\JetBrains\RiderProjects\magneto-web-v172-live\.env.local'))
  $V7eOk = $false; $v7Eap = $ErrorActionPreference; $Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v7Parent = 'D:\JetBrains\RiderProjects'; $v7Wb = @(); $v7Wa = @(); $v7S = @(); $v7H = @(); $v7C = @(1, 1, 1); $v7Rc = 1; $v7Ac = 1
  $v7Ps51 = ($PSVersionTable.PSVersion.Major -eq 5) -and ([string]$PSVersionTable.PSEdition -ceq 'Desktop'); echo ('[P6] PS ' + [string]$PSVersionTable.PSVersion + ' edition=' + [string]$PSVersionTable.PSEdition)
  $v7StageN = 'PASTE_pr_OR_live_ONLY_IN_A_NEW_WINDOW'
  $v7ShaN = 'PASTE_SHA_ONLY_IN_A_NEW_WINDOW'
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue
  Set-Location -LiteralPath 'D:\JetBrains\RiderProjects'
  $v7Stage = $V7_STAGE; $v7Want = $V7_SHA; $v7From = 'window'; if ($null -eq $v7Stage) { $v7Stage = $v7StageN; $v7Want = $v7ShaN; $v7From = 'pasted' }
  $v7Lit = $null; if ($v7Stage -ceq 'pr') { $v7Lit = 'D:\JetBrains\RiderProjects\magneto-web-v172-pr' } elseif ($v7Stage -ceq 'live') { $v7Lit = 'D:\JetBrains\RiderProjects\magneto-web-v172-live' }
  $v7Pwd = [System.IO.Path]::GetFullPath((Get-Location).Path).TrimEnd('\'); $v7MainFull = [System.IO.Path]::GetFullPath($Main).TrimEnd('\')
  if ($v7NoNet) { echo 'STOP [P6] Get-NetTCPConnection not found: the 3000/8765 listener checks would fail open' } elseif (-not $v7Ps51) { echo 'STOP [P6] not Windows PowerShell 5.x Desktop' } elseif ($null -eq $v7Lit) { echo 'STOP [P6] stage unknown: in a new window paste pr or live into $v7StageN' } else {
    $v7WtFull = [System.IO.Path]::GetFullPath($v7Lit).TrimEnd('\')
    if ($v7WtFull -cne $v7Lit -or (Split-Path -Parent $v7WtFull) -cne $v7Parent -or -not ([string](Split-Path -Leaf $v7WtFull)).StartsWith('magneto-web-v172-', [System.StringComparison]::Ordinal)) { echo 'STOP [P6] path guard' } else {
      $v7CopyP = Test-Path -LiteralPath ($v7Lit + '\.env.local')
      echo ('[P6] stage=' + $v7Stage + ' cwd=' + $v7Pwd); echo ('[P6] worktree .env.local present=' + $v7CopyP)
      $v7L = @(); if (-not $v7NoNet) { $v7L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 3000 -or $_.LocalPort -eq 8765 }) }
      if ($v7CopyP) { echo 'STOP [P6] .env.local present in the worktree (it should never exist): report; do not delete it' } elseif ([string]$v7Want -cnotmatch '^[0-9a-f]{40}$') { echo 'STOP [P6] no sha: in a new window paste the PR head (pr) or merge sha (live) into $v7ShaN' } elseif ($null -ne $V7_SHA -and $v7ShaN -cne 'PASTE_SHA_ONLY_IN_A_NEW_WINDOW' -and $v7ShaN -cne $V7_SHA) { echo 'STOP [P6] pasted sha differs from this window' } elseif ($v7WtFull.Equals($v7MainFull, [System.StringComparison]::OrdinalIgnoreCase)) { echo 'STOP [P6] path is the main clone' } elseif ($v7Pwd.Equals($v7WtFull, [System.StringComparison]::OrdinalIgnoreCase) -or $v7Pwd.StartsWith($v7WtFull + '\', [System.StringComparison]::OrdinalIgnoreCase)) { echo 'STOP [P6] cwd is inside the worktree' } elseif ($v7L.Count -ne 0) { echo 'STOP [P6] a listener on 3000 or 8765 is still up: Ctrl+C the dev server and the fake first' } else {
        echo ('[P6] sha from ' + $v7From + ': ' + $v7Want)
        try { $ErrorActionPreference = 'Continue'; $v7Wb = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree list --porcelain 2>&1); $v7C[0] = $LASTEXITCODE } finally { $ErrorActionPreference = $v7Eap }
        $v7Has = @($v7Wb | Where-Object { ([string]$_).StartsWith('worktree ', [System.StringComparison]::Ordinal) -and (([string]$_).Substring(9).Replace('/','\').TrimEnd('\')).Equals($v7WtFull, [System.StringComparison]::OrdinalIgnoreCase) })
        if ($v7C[0] -ne 0) { echo ('STOP [P6] worktree list ' + $v7C[0]) } elseif ($v7Has.Count -eq 0 -and -not (Test-Path -LiteralPath $v7WtFull)) { $V7eOk = $true; echo '[P6] OK nothing to remove (not listed, no folder)' } elseif ($v7Has.Count -ne 1) { echo ('STOP [P6] worktree listed ' + $v7Has.Count + ' times, folder present=' + (Test-Path -LiteralPath $v7WtFull) + ': report; do not hand-delete') } else {
          try { $ErrorActionPreference = 'Continue'; $v7S = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $v7WtFull status --porcelain=v1 2>&1); $v7C[1] = $LASTEXITCODE; $v7H = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $v7WtFull rev-parse HEAD 2>&1); $v7C[2] = $LASTEXITCODE } finally { $ErrorActionPreference = $v7Eap }
          $v7Allow = @($v7S | Where-Object { [string]$_ -ceq ' M next-env.d.ts' }); $v7Other = @($v7S | Where-Object { [string]$_ -cne ' M next-env.d.ts' })
          $v7Allow | ForEach-Object { echo ('[P6] report-only worktree: ' + [string]$_) }
          $v7RootRp = (([int](Get-Item -LiteralPath $v7WtFull -Force).Attributes) -band [int][System.IO.FileAttributes]::ReparsePoint) -ne 0; $v7RpErr = @()
          $v7Rp = @(Get-ChildItem -LiteralPath $v7WtFull -Recurse -Force -Attributes ReparsePoint -ErrorAction SilentlyContinue -ErrorVariable v7RpErr)
          echo ('[P6] reparse report: root reparse=' + $v7RootRp + ' reparse points inside=' + $v7Rp.Count + ' scan errors=' + @($v7RpErr).Count)
          if ($v7RootRp -or $v7Rp.Count -ne 0) { echo 'STOP [P6] junction or reparse point in the worktree: report; do not remove or delete' } elseif (@($v7RpErr).Count -ne 0) { echo 'STOP [P6] worktree scan had errors (long path or access): report; do not remove or delete' } elseif ($v7C[1] -ne 0 -or $v7C[2] -ne 0) { echo ('STOP [P6] git exit ' + ($v7C -join ',')) } elseif ([string]$v7H[0] -cne $v7Want) { echo 'STOP [P6] worktree HEAD is not the pinned sha' } elseif ($v7Other.Count -ne 0 -or $v7Allow.Count -gt 1) { echo 'STOP [P6] worktree status: only next-env.d.ts may differ' } else {
            try { $ErrorActionPreference = 'Continue'
              if ($v7Allow.Count -eq 1) { $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree remove --force $v7WtFull 2>&1) } else { $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree remove $v7WtFull 2>&1) }
              $v7Rc = $LASTEXITCODE; $v7Wa = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree list --porcelain 2>&1); $v7Ac = $LASTEXITCODE
            } finally { $ErrorActionPreference = $v7Eap }
            $v7Still = @($v7Wa | Where-Object { ([string]$_).StartsWith('worktree ', [System.StringComparison]::Ordinal) -and (([string]$_).Substring(9).Replace('/','\').TrimEnd('\')).Equals($v7WtFull, [System.StringComparison]::OrdinalIgnoreCase) })
            $v7FolderP = Test-Path -LiteralPath $v7WtFull
            echo ('[P6] remove force=' + ($v7Allow.Count -eq 1) + ' exit=' + $v7Rc + ' listed after=' + $v7Still.Count + ' folder present=' + $v7FolderP)
            if ($v7Rc -ne 0) { echo 'STOP [P6] remove failed: report; do not hand-delete' } elseif ($v7Ac -ne 0) { echo ('STOP [P6] worktree list after ' + $v7Ac + ': report; do not hand-delete') } elseif ($v7Still.Count -ne 0) { echo 'STOP [P6] worktree still listed: report; do not hand-delete' } elseif ($v7FolderP) { echo 'STOP [P6] folder left behind (unregistered): report; do not hand-delete; any delete needs its own reviewed block and Helder own words at that moment' } else { $V7eOk = $true; echo ('[P6] OK ' + $v7Stage + ' worktree removed and unregistered') }
          }
        }
      }
    }
  } }
```

#### P7 -- W7 identity: main clone unchanged vs P1

```powershell
. { $v7NoNet = $null -eq (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue); $V7fOk = $false; $v7Eap = $ErrorActionPreference; $Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v7Old = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v7Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; $v7D = @(); $v7H = @(); $v7B = @(); $v7U = @(); $v7W = @(); $v7C = @(1, 1, 1, 1, 1)
  $v7EvFull = [System.IO.Path]::GetFullPath((Join-Path $env:TEMP 'magneto-v172-evidence')); $v7MainFull = [System.IO.Path]::GetFullPath($Main)
  if ($v7MainFull.Length -gt 3) { $v7MainFull = $v7MainFull.TrimEnd('\') }
  if ($v7EvFull.Length -gt 3) { $v7EvFull = $v7EvFull.TrimEnd('\') }
  $v7EvIn = $v7EvFull.Equals($v7MainFull, [System.StringComparison]::OrdinalIgnoreCase) -or $v7EvFull.StartsWith($v7MainFull + '\', [System.StringComparison]::OrdinalIgnoreCase)
  $v7OldP = Test-Path -LiteralPath $v7Old; $v7GateP = Test-Path -LiteralPath $v7Gate; $v7WtP = $false; if ($null -ne $V7_WT) { $v7WtP = Test-Path -LiteralPath $V7_WT }
  echo ('[P7] report-only: magneto-web-v171-test folder present=' + $v7OldP + ' gate file present=' + $v7GateP + ' stage=' + $V7_STAGE + ' worktree folder present=' + $v7WtP)
  if ($v7NoNet) { echo 'STOP [P7] Get-NetTCPConnection not found: the 3000/8765 listener checks would fail open' } elseif ($null -eq $V7_STAGE -or $null -eq $V7_WT -or $null -eq $V7_PRE_HEAD -or $null -eq $V7_PRE_STATUS_SHA -or $null -eq $V7_PRE_DIFF_SHA -or $null -eq $V7_PRE_UNTRACKED -or $null -eq $V7_PRE_OLDTEST -or $null -eq $V7_PRE_GATE) { echo 'STOP [P7] P1 never OK in this window (use P7n in a new window)' } elseif ($v7EvIn) { echo 'STOP [P7] evidence dir is inside the main clone' } elseif (-not (Test-Path -LiteralPath $v7EvFull -PathType Container)) { echo 'STOP [P7] evidence dir missing' } else {
    try { $ErrorActionPreference = 'Continue'
      $v7D = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main status --porcelain=v1 2>&1); $v7C[0] = $LASTEXITCODE
      $v7H = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse HEAD 2>&1); $v7C[1] = $LASTEXITCODE
      $v7B = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse --abbrev-ref HEAD 2>&1); $v7C[2] = $LASTEXITCODE
      $v7U = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main ls-files --others --exclude-standard 2>&1); $v7C[3] = $LASTEXITCODE
      $v7W = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree list --porcelain 2>&1); $v7C[4] = $LASTEXITCODE
    } finally { $ErrorActionPreference = $v7Eap }
    $v7Utext = [string](@($v7U | ForEach-Object { [string]$_ }) -join "`n"); $v7Ptext = [string](@($V7_PRE_UNTRACKED) -join "`n")
    $v7Listed = @($v7W | Where-Object { ([string]$_).StartsWith('worktree ', [System.StringComparison]::Ordinal) -and (([string]$_).Substring(9).Replace('/','\').TrimEnd('\')).Equals($V7_WT, [System.StringComparison]::OrdinalIgnoreCase) })
    $v7EnvF = Join-Path $Main '.env.local'; $v7EnvT = $null; if (Test-Path -LiteralPath $v7EnvF -PathType Leaf) { $v7EnvT = (Get-Item -LiteralPath $v7EnvF -Force).LastWriteTimeUtc.Ticks }
    $v7L = @(); if (-not $v7NoNet) { $v7L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 3000 -or $_.LocalPort -eq 8765 }) }
    echo ('[P7] untracked total=' + $v7U.Count + ' status lines=' + $v7D.Count + ' worktree listed=' + $v7Listed.Count + ' .env.local metadata same=' + ($v7EnvT -eq $V7_PRE_ENVLOCAL_TICKS))
    if (@($v7C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P7] git exit ' + ($v7C -join ',')) } elseif ([string]$v7H[0] -cne $V7_PRE_HEAD) { echo 'STOP [P7] main HEAD moved' } elseif ([string]$v7B[0] -cne 'main') { echo 'STOP [P7] branch' } elseif ($v7Utext -cne $v7Ptext) { echo 'STOP [P7] untracked list changed' } elseif ($v7Listed.Count -ne 0) { echo 'STOP [P7] worktree still registered' } elseif ($v7WtP) { echo 'STOP [P7] worktree folder still on disk' } elseif ($v7OldP -ne $V7_PRE_OLDTEST -or $v7GateP -ne $V7_PRE_GATE) { echo 'STOP [P7] v171-test folder or gate file presence changed since P1' } elseif ($v7EnvT -ne $V7_PRE_ENVLOCAL_TICKS) { echo 'STOP [P7] main .env.local metadata changed' } elseif ($v7L.Count -ne 0) { echo 'STOP [P7] a listener on 3000 or 8765 is still up' } else {
      $v7Fs = Join-Path $v7EvFull ('p7-' + $V7_STAGE + '-status.txt'); $v7Fd = Join-Path $v7EvFull ('p7-' + $V7_STAGE + '-diff.bin'); $v7Dc = 2
      Set-Content -LiteralPath $v7Fs -Value $v7D -Encoding ascii
      try { $ErrorActionPreference = 'Continue'; $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main diff --binary ('--output=' + $v7Fd) 2>&1); $v7Dc = $LASTEXITCODE } finally { $ErrorActionPreference = $v7Eap }
      if ($v7Dc -gt 1 -or -not (Test-Path -LiteralPath $v7Fs) -or -not (Test-Path -LiteralPath $v7Fd)) { echo 'STOP [P7] snapshot' } else {
        $v7Hs = [string](Get-FileHash -LiteralPath $v7Fs -Algorithm SHA256).Hash; $v7Hd = [string](Get-FileHash -LiteralPath $v7Fd -Algorithm SHA256).Hash
        echo ('[P7] status ' + $V7_PRE_STATUS_SHA + ' ' + $v7Hs); echo ('[P7] diff ' + $V7_PRE_DIFF_SHA + ' ' + $v7Hd)
        if ($v7Hs -cne $V7_PRE_STATUS_SHA -or $v7Hd -cne $V7_PRE_DIFF_SHA) { echo 'STOP [P7] snapshot hash' } else { $V7fOk = $true; echo ('V7 main snapshot unchanged (stage ' + $V7_STAGE + ')') }
      }
    }
  } }
```

#### P7n -- new-window identity vs the P0 files and pins

```powershell
. { $v7NoNet = $null -eq (Get-Command Get-NetTCPConnection -ErrorAction SilentlyContinue); $V7fnOk = $false; $v7Eap = $ErrorActionPreference; $Main = 'D:\JetBrains\RiderProjects\magneto-web'; $v7Old = 'D:\JetBrains\RiderProjects\magneto-web-v171-test'; $v7Gate = Join-Path $env:TEMP 'magneto-v171-gate.txt'; $v7D = @(); $v7H = @(); $v7B = @(); $v7U = @(); $v7W = @(); $v7C = @(1, 1, 1, 1, 1)
  $v7Stage = 'PASTE_pr_OR_live'
  $v7PinH = '3f29d24001ade4f00f6fdf72bdb368649a7a00d1'
  $v7PinS = '689FDC87AEFD08160DAE8D9305B84AF65176DE99D0B8C4CE342662D92DCA6F14'
  $v7PinD = 'E85AFCC2E61C99A2C12959D01973401B7BFC22832DF2BCD089B39F0DBB87AEDF'
  $v7PinU = '347B98D8F5A01D1BD97BC76C76716A68445D328BA176330D2C902FF828A546B7'
  $v7Wt = $null; if ($v7Stage -ceq 'pr') { $v7Wt = 'D:\JetBrains\RiderProjects\magneto-web-v172-pr' } elseif ($v7Stage -ceq 'live') { $v7Wt = 'D:\JetBrains\RiderProjects\magneto-web-v172-live' }
  $v7Ps51 = ($PSVersionTable.PSVersion.Major -eq 5) -and ([string]$PSVersionTable.PSEdition -ceq 'Desktop'); echo ('[P7n] PS ' + [string]$PSVersionTable.PSVersion + ' edition=' + [string]$PSVersionTable.PSEdition + ' stage=' + $v7Stage)
  $v7TokSet = $null -ne $env:MAGNETO_API_TOKEN; $v7UrlSet = $null -ne $env:MAGNETO_API_BASE_URL
  echo ('[P7n] token set=' + $v7TokSet + ' base url set=' + $v7UrlSet + ' (booleans only; both cleared now)')
  Remove-Item Env:MAGNETO_API_TOKEN -ErrorAction SilentlyContinue; Remove-Item Env:MAGNETO_API_BASE_URL -ErrorAction SilentlyContinue; Remove-Item Env:FAKE_MODE -ErrorAction SilentlyContinue
  $v7L = @(); if (-not $v7NoNet) { $v7L = @(Get-NetTCPConnection -State Listen -ErrorAction SilentlyContinue | Where-Object { $_.LocalPort -eq 3000 -or $_.LocalPort -eq 8765 }) }
  echo ('[P7n] report-only: magneto-web-v171-test folder present=' + (Test-Path -LiteralPath $v7Old) + ' gate file present=' + (Test-Path -LiteralPath $v7Gate) + ' main .env.local present=' + (Test-Path -LiteralPath (Join-Path $Main '.env.local') -PathType Leaf) + ' (window values lost; not compared)')
  $v7EvFull = [System.IO.Path]::GetFullPath((Join-Path $env:TEMP 'magneto-v172-evidence')); $v7MainFull = [System.IO.Path]::GetFullPath($Main)
  if ($v7MainFull.Length -gt 3) { $v7MainFull = $v7MainFull.TrimEnd('\') }
  if ($v7EvFull.Length -gt 3) { $v7EvFull = $v7EvFull.TrimEnd('\') }
  $v7EvIn = $v7EvFull.Equals($v7MainFull, [System.StringComparison]::OrdinalIgnoreCase) -or $v7EvFull.StartsWith($v7MainFull + '\', [System.StringComparison]::OrdinalIgnoreCase)
  $v7V0s = Join-Path $v7EvFull 'v0-status.txt'; $v7V0d = Join-Path $v7EvFull 'v0-diff.bin'; $v7V0u = Join-Path $v7EvFull 'v0-untracked.txt'
  $v7PinsOk = ($v7PinH -cmatch '^[0-9a-f]{40}$') -and ($v7PinS -cmatch '^[0-9A-F]{64}$') -and ($v7PinD -cmatch '^[0-9A-F]{64}$') -and ($v7PinU -cmatch '^[0-9A-F]{64}$')
  if ($v7NoNet) { echo 'STOP [P7n] Get-NetTCPConnection not found: the 3000/8765 listener checks would fail open' } elseif (-not $v7Ps51) { echo 'STOP [P7n] not Windows PowerShell 5.x Desktop' } elseif ($null -eq $v7Wt) { echo 'STOP [P7n] stage must be pr or live' } elseif (-not $v7PinsOk) { echo 'STOP [P7n] P0 pins not set' } elseif ($v7L.Count -ne 0) { echo 'STOP [P7n] a listener on 3000 or 8765' } elseif ($v7TokSet -or $v7UrlSet) { echo 'STOP [P7n] token or base url was set in this new window: report' } elseif ($v7EvIn) { echo 'STOP [P7n] evidence dir is inside the main clone' } elseif (-not (Test-Path -LiteralPath $v7V0s -PathType Leaf) -or -not (Test-Path -LiteralPath $v7V0d -PathType Leaf) -or -not (Test-Path -LiteralPath $v7V0u -PathType Leaf)) { echo 'STOP [P7n] P0 evidence files missing' } elseif (Test-Path -LiteralPath $v7Wt) { echo 'STOP [P7n] worktree folder still on disk' } else {
    try { $ErrorActionPreference = 'Continue'
      $v7D = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main status --porcelain=v1 2>&1); $v7C[0] = $LASTEXITCODE
      $v7H = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse HEAD 2>&1); $v7C[1] = $LASTEXITCODE
      $v7B = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main rev-parse --abbrev-ref HEAD 2>&1); $v7C[2] = $LASTEXITCODE
      $v7U = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main ls-files --others --exclude-standard 2>&1); $v7C[3] = $LASTEXITCODE
      $v7W = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main worktree list --porcelain 2>&1); $v7C[4] = $LASTEXITCODE
    } finally { $ErrorActionPreference = $v7Eap }
    $v7Listed = @($v7W | Where-Object { ([string]$_).StartsWith('worktree ', [System.StringComparison]::Ordinal) -and (([string]$_).Substring(9).Replace('/','\').TrimEnd('\')).Equals($v7Wt, [System.StringComparison]::OrdinalIgnoreCase) })
    echo ('[P7n] HEAD=' + [string]$v7H[0] + ' branch=' + [string]$v7B[0] + ' status lines=' + $v7D.Count + ' untracked=' + $v7U.Count + ' worktree listed=' + $v7Listed.Count)
    if (@($v7C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P7n] git exit ' + ($v7C -join ',')) } elseif ([string]$v7H[0] -cne $v7PinH) { echo 'STOP [P7n] main HEAD is not the P0 pin' } elseif ([string]$v7B[0] -cne 'main') { echo 'STOP [P7n] branch is not main' } elseif ($v7Listed.Count -ne 0) { echo 'STOP [P7n] worktree still registered' } else {
      $v7Ns = Join-Path $v7EvFull ('p7n-' + $v7Stage + '-status.txt'); $v7Nd = Join-Path $v7EvFull ('p7n-' + $v7Stage + '-diff.bin'); $v7Nu = Join-Path $v7EvFull ('p7n-' + $v7Stage + '-untracked.txt'); $v7Dc = 2
      Set-Content -LiteralPath $v7Ns -Value $v7D -Encoding ascii; Set-Content -LiteralPath $v7Nu -Value $v7U -Encoding ascii
      try { $ErrorActionPreference = 'Continue'; $null = @(git --no-optional-locks -c core.autocrlf=false -c core.eol=lf -c core.fsmonitor=false -C $Main diff --binary ('--output=' + $v7Nd) 2>&1); $v7Dc = $LASTEXITCODE } finally { $ErrorActionPreference = $v7Eap }
      if ($v7Dc -gt 1 -or -not (Test-Path -LiteralPath $v7Ns) -or -not (Test-Path -LiteralPath $v7Nd) -or -not (Test-Path -LiteralPath $v7Nu)) { echo 'STOP [P7n] snapshot' } else {
        $v7Hs = [string](Get-FileHash -LiteralPath $v7Ns -Algorithm SHA256).Hash; $v7Hd = [string](Get-FileHash -LiteralPath $v7Nd -Algorithm SHA256).Hash; $v7Hu = [string](Get-FileHash -LiteralPath $v7Nu -Algorithm SHA256).Hash
        $v7H0s = [string](Get-FileHash -LiteralPath $v7V0s -Algorithm SHA256).Hash; $v7H0d = [string](Get-FileHash -LiteralPath $v7V0d -Algorithm SHA256).Hash; $v7H0u = [string](Get-FileHash -LiteralPath $v7V0u -Algorithm SHA256).Hash
        echo ('[P7n] status V0=' + $v7H0s + ' now=' + $v7Hs + ' pin=' + $v7PinS); echo ('[P7n] diff V0=' + $v7H0d + ' now=' + $v7Hd + ' pin=' + $v7PinD); echo ('[P7n] untracked V0=' + $v7H0u + ' now=' + $v7Hu + ' pin=' + $v7PinU)
        if ($v7Hs -cne $v7H0s -or $v7Hs -cne $v7PinS) { echo 'STOP [P7n] status sha is not V0 and the pin' } elseif ($v7Hd -cne $v7H0d -or $v7Hd -cne $v7PinD) { echo 'STOP [P7n] diff sha is not V0 and the pin' } elseif ($v7Hu -cne $v7H0u -or $v7Hu -cne $v7PinU) { echo 'STOP [P7n] untracked list differs from P0' } else { $V7fnOk = $true; echo ('V7 main snapshot unchanged (new window, stage ' + $v7Stage + ')') }
      }
    }
  } }
```
