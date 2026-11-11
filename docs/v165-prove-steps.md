# v1.65 prove steps (Windows, PowerShell)

Frozen human prove for the Mystique monthly energy card. Paper r2 sha256 `916cd04bda4318da3804c841082516a9247004ee68d62a1f5d13d5af8cabdfed`. Paper r3.2 sha256 `8edd0776d41ae5781f8168c36e106daba69a05a318a53cf1677e18e42da07b61`. Paper r3.3 sha256 `ffc0d9ff73c10bfec852c945aeaa4b2e583320841a0348e9e49978950a52b9e9` (the r3.4 delta pins this document by blob, so its own sha is not repeated here). One block per paste. On a failure the block prints STOP and does not continue. Do not put a real token in these blocks. The fake API listens on 127.0.0.1:8765 only and accepts only `dummy-v165-not-a-token`. Blocks [P0] through [P5b] never write `.env` or `.env.local`, never print a token, and never contact 192.168.68.109. Output in these blocks is `echo` only. Agents do not run [P5b], and they do not run [L0] through [L3].

The main clone is `D:\JetBrains\RiderProjects\magneto-web`. The pre-merge test worktree is `D:\JetBrains\RiderProjects\magneto-web-v165r33-test`. The older `magneto-web-v165-test` (bc976f77) and `magneto-web-v165r3-test` (401edc22) worktrees stay where they are: not removed, not pruned, not reused, no cleanup without Helder's own OK.

[P0] is the only assignment of `$PR_HEAD`. Paste it once, as 40 hex, and do not assign it again. [L0] is the only assignment of `$PRE_MERGE_BASE` and `$MERGED_SHA`. A placeholder or a value that is not 40 hex characters is STOP. [P1] through [P5b] are the pre-merge proof and must pass on that exact sha before merge. [L0] through [L3] are a separate post-merge authorization, and [L0b] must pass before [L1].

The checksums at the bottom are sha256 of this document's bytes. They are not a git commit id.

<!-- SHA256_6A_BEGIN -->

## 6A. PRE-MERGE candidate proof

Required before merge. On the exact PR head, in a clean isolated worktree. Merge only after [P1] through [P5b] PASS on that sha. Afterwards Helder may delete the test worktree with `git worktree remove`. The main clone's HEAD and files stay untouched.

### [P0] Set the candidate pin once

This is the only block that assigns `$PR_HEAD`.

```powershell
$PR_HEAD = "PASTE_PR_HEAD_FULL_SHA_HERE"
if ($PR_HEAD -notmatch '^[0-9a-fA-F]{40}$') { echo STOP } else {
  $PR_HEAD = $PR_HEAD.ToLower()
  echo "[P0] PR_HEAD=$PR_HEAD"
}
```

### [P1] Main clone is clean, or STOP

`git status --porcelain` must be empty. If it is not, STOP and change nothing: no stash, no reset, no clean, no checkout, and no package-lock overwrite.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web
$dirty = git status --porcelain
if ($LASTEXITCODE -ne 0 -or -not [string]::IsNullOrEmpty($dirty)) { echo STOP } else { echo "[P1] clean" }
```

### [P2] Fetch and add a detached worktree at the PR head

```powershell
$test = "D:\JetBrains\RiderProjects\magneto-web-v165r33-test"
if ($PR_HEAD -notmatch '^[0-9a-fA-F]{40}$') { echo STOP } elseif (Test-Path $test) { echo STOP } else {
  git -C D:\JetBrains\RiderProjects\magneto-web fetch
  if ($LASTEXITCODE -ne 0) { echo STOP } else {
    git -C D:\JetBrains\RiderProjects\magneto-web -c core.autocrlf=false -c core.eol=lf worktree add --detach $test $PR_HEAD
    if ($LASTEXITCODE -ne 0) { echo STOP } elseif (Test-Path "$test\.env.local") { echo STOP } elseif (Test-Path "$test\.env") { echo STOP } else {
      $head = git -C $test rev-parse HEAD
      if ($head -ne $PR_HEAD.ToLower()) { echo STOP } else { echo "[P2] OK worktree at $head" }
    }
  }
}
```

### [P2g] Carry-forward gate (r3.4 exception; read-only)

Paste alone, only after `[P2] OK`, in the same window. It checks that the new head is exactly one commit on top of `401edc22858f325e2ff62d08b3123b108b9115a6`, that it changes exactly `docs/v165-prove-steps.md` and `scripts/check-energy-months.mjs`, and that the checker is the reviewed blob. It writes nothing.

```powershell
. { $g2Eap = $ErrorActionPreference; $g2Test = 'D:\JetBrains\RiderProjects\magneto-web-v165r33-test'; $g2Src = '401edc22858f325e2ff62d08b3123b108b9115a6'; $g2Blob = 'e54bc736c9dd53e8506c227dc362e3c0d1e8411b'; $g2Want = 'docs/v165-prove-steps.md,scripts/check-energy-months.mjs'; $g2Head = @(); $g2Par = @(); $g2Names = @(); $g2B = @(); $g2C = @(1, 1, 1, 1); try { $ErrorActionPreference = 'Continue'; $g2Head = @(git -C $g2Test rev-parse HEAD 2>&1); $g2C[0] = $LASTEXITCODE; $g2Par = @(git -C $g2Test rev-parse 'HEAD^' 2>&1); $g2C[1] = $LASTEXITCODE; $g2Names = @(git -C $g2Test diff --no-renames --name-only $g2Src HEAD 2>&1); $g2C[2] = $LASTEXITCODE; $g2B = @(git -C $g2Test rev-parse 'HEAD:scripts/check-energy-months.mjs' 2>&1); $g2C[3] = $LASTEXITCODE } finally { $ErrorActionPreference = $g2Eap }; $g2Files = (@($g2Names | ForEach-Object { [string]$_ } | Sort-Object) -join ','); if ($PR_HEAD -notmatch '^[0-9a-f]{40}$') { echo 'STOP [P2g] PR_HEAD' } elseif (@($g2C | Where-Object { $_ -ne 0 }).Count -ne 0) { echo ('STOP [P2g] git exit ' + ($g2C -join ',')) } elseif ($g2Head.Count -ne 1 -or [string]$g2Head[0] -cne $PR_HEAD) { echo 'STOP [P2g] head is not PR_HEAD' } elseif ($g2Par.Count -ne 1 -or [string]$g2Par[0] -cne $g2Src) { echo ('STOP [P2g] parent ' + ($g2Par -join ' ')) } elseif ($g2Files -cne $g2Want) { echo ('STOP [P2g] files ' + $g2Files) } elseif ($g2B.Count -ne 1 -or [string]$g2B[0] -cne $g2Blob) { echo ('STOP [P2g] checker blob ' + ($g2B -join ' ')) } else { echo ('[P2g] OK head=' + $PR_HEAD + ' parent=' + $g2Src + ' files=2 checkerBlob=' + $g2Blob) } }
```

`[P2g] OK` plus Helder's own-words acceptance of the r3.4 exception means [P4] and [P4w] are not rerun: their 401edc22 evidence stands. Any `STOP [P2g] ...` voids the exception: report it, and [P4] and [P4w] then run in full at this head (19 modes, unreachable, proxy, 10 runs, 2 screenshots).

Before [P3], Helder stops his own Window A and Window B if they still run from `magneto-web-v165r3-test` (Ctrl+C in those windows only). Nothing is deleted.

### [P3] Install, typecheck, behaviour check, dummy-env build

The dummy token is set in this process only. The base URL is loopback only.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v165r33-test
npm ci
if ($LASTEXITCODE -ne 0) { echo STOP } else {
  npm run typecheck
  if ($LASTEXITCODE -ne 0) { echo STOP } else {
    node scripts/check-energy-months.mjs
    if ($LASTEXITCODE -ne 0) { echo STOP } else {
      $env:MAGNETO_API_BASE_URL = "http://127.0.0.1:8765"
      $env:MAGNETO_API_TOKEN = "dummy-v165-not-a-token"
      if ($env:MAGNETO_API_BASE_URL -ne "http://127.0.0.1:8765") { echo STOP } elseif ($env:MAGNETO_API_TOKEN -ne "dummy-v165-not-a-token") { echo STOP } else {
        npm run build
        if ($LASTEXITCODE -ne 0) { echo STOP } else { echo "[P3] OK" }
      }
    }
  }
}
```

[P3] must print `check-energy-months: 28/28 PASS` before the build, then `[P3] OK`.

### [P4] Fake API on 127.0.0.1:8765, then the dev server

Window A. Restart it for each mode: `ok`, `partial`, `missing`, `decreased`, `pending`, `cur-missing`, `young`, `first-after-snap`, `whole-kwh`, `today-missing`, `503`, `503tz`, `500`, `401`, `422`, `404`, `schema2`, `bad`, `slow`.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v165r33-test
$env:FAKE_MODE = "ok"
node scripts/fake-magneto-api-v165.mjs
```

Window B.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v165r33-test
$env:MAGNETO_API_BASE_URL = "http://127.0.0.1:8765"
$env:MAGNETO_API_TOKEN = "dummy-v165-not-a-token"
if ($env:MAGNETO_API_BASE_URL -ne "http://127.0.0.1:8765") { echo STOP } elseif ($env:MAGNETO_API_TOKEN -ne "dummy-v165-not-a-token") { echo STOP } else { npm run dev -- -p 3001 }
```

Open `http://127.0.0.1:3001`. Each mode must show its text, on the card or in the bar's hover tooltip:

- `ok`: current month `62.2 kWh so far · 8 of 30 days`
- `partial`: Sep and Oct `partial (late snapshot)`
- `missing`: May and Jun `unknown · missing snapshot`
- `decreased`: Feb `unknown · counter decreased`
- `pending`: Oct and Nov `pending · waiting for the 1 Nov reading`
- `cur-missing`: Oct and Nov `unknown · missing snapshot` (10 ok · 2 unknown)
- `young`: 11 empty slots and `history starts 15 Oct 2026`
- `first-after-snap`: `0.0 kWh so far · 0 of 30 days`
- `whole-kwh`: October `253.0`
- `today-missing`: `46.4 kWh so far · 6 of 30 days`
- `503`: grey `no energy snapshots yet (FastAPI 503)`
- `503tz`: red `energy months unavailable (HTTP 503)`
- `500`: red `energy months unavailable (HTTP 500)`
- `401`: red `unauthorized (check MAGNETO_API_TOKEN)`
- `422`: red `energy months unavailable (HTTP 422)`
- `404`: red plain `energy months unavailable (HTTP 404)`
- `schema2`: `energy months: unsupported schema`
- `bad`: `energy months unavailable (bad payload)`
- `slow`: `energy months timeout`

Stop Window A and reload. The card shows `energy months unreachable`.


### [P4w] Label widths (browser DevTools console, not PowerShell)

Run during [P4] (Window A fake with the given `FAKE_MODE`, Window B dev on 3001, both from the new worktree). Read-only. It only reads the page: no token, no network.

1. In Chrome or Edge, open `http://127.0.0.1:3001`. **Set zoom 100% (Ctrl+0) before device mode.** Open the Mystique group.
2. Open DevTools (F12) and the device toolbar (Ctrl+Shift+M). Pick Responsive and type the width.
3. Paste the block below into the **Console** tab. The first paste may need typing `allow pasting`.

The probe waits for `document.fonts.ready` and two animation frames before measuring. If it is pasted into PowerShell by mistake, `(() =>` is a parse error and nothing runs.

```js
(() => { const P = '[P4w] '; let late = false; const timer = setTimeout(() => { late = true; console.log(P + 'STOP timeout: no fonts/frames in 5 s (tab hidden?)'); }, 5000); (async () => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (late) return; clearTimeout(timer); const lists = document.querySelectorAll('[data-energy-months-bars]'); if (lists.length !== 1) { console.log(P + 'STOP lists=' + lists.length); return; } const list = lists[0]; const plan = list.getAttribute('data-plan') || ''; const m = /^(row|stagger|hidden)\/(all|odd|quarter|hidden)$/.exec(plan); if (!m) { console.log(P + 'STOP data-plan=[' + plan + ']'); return; } if (m[1] === 'hidden' || m[2] === 'hidden') { console.log(P + 'STOP tier-hidden plan=' + plan); return; } const expected = 12 + { all: 12, odd: 6, quarter: 4 }[m[2]]; const els = [...list.querySelectorAll('[data-energy-months-value],[data-energy-months-tick]')].filter((e) => getComputedStyle(e).visibility !== 'hidden'); const b = els.map((e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }); const info = 'vw=' + innerWidth + ' dpr=' + devicePixelRatio + ' fonts=' + document.fonts.status + ' listW=' + list.getBoundingClientRect().width.toFixed(2) + ' plan=' + plan + ' visible=' + els.length + '/' + expected; if (els.length !== expected) { console.log(P + 'STOP count ' + info); return; } const z = b.findIndex((r) => !(r.width > 0 && r.height > 0)); if (z >= 0) { console.log(P + 'STOP zero-size #' + z + ' ' + info); return; } const pairs = []; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) { const x = Math.min(b[i].right, b[j].right) - Math.max(b[i].left, b[j].left); const y = Math.min(b[i].bottom, b[j].bottom) - Math.max(b[i].top, b[j].top); if (x > 0.5 && y > 0.5) pairs.push(i + ':' + els[i].textContent + '/' + j + ':' + els[j].textContent + ' x=' + x.toFixed(2) + ' y=' + y.toFixed(2)); } if (pairs.length > 0) { console.log(P + 'STOP overlaps=' + pairs.length + ' ' + info); for (const p of pairs) console.log(P + 'pair ' + p); return; } console.log(P + 'PASS ' + info + ' overlaps=0'); })(); })()
```

A run passes only if its result line is `[P4w] PASS ...`, and its `plan=` equals the table below. Recompute `labelPlan(listW, marks, months)` from the printed `listW` with the shipped `lib/energy-months-labels.mjs` at the new head. Any `[P4w] STOP ...` line is STOP, including `STOP tier-hidden`. Run 5 may be either tier: it passes when `plan=` equals `labelPlan` of the printed `listW` (`>= 341.408` gives row/odd) and overlaps=0.

| # | FAKE_MODE | width | predicted plan, S = 0 (list) | S = 17 (list) | expected visible |
|---|---|---|---|---|---|
| 1 | ok | 639 | row/all (523.00) | row/all (506.00) | 24 |
| 2 | ok | 640 | stagger/odd (231.40) | stagger/odd (222.90) | 18 |
| 3 | ok | 1366 | row/odd (375.87) | row/odd (370.20) | 18 |
| 4 | ok | 1628 | stagger/odd (332.10) | stagger/odd (327.85) | 18 |
| 5 | ok | 1666 | row/odd (341.60; only 0.19 px above the 341.408 switch) | stagger/odd (337.35) | 18 |
| 6 | ok | 1920 | stagger/odd (229.67) | stagger/odd (229.67) | 18 |
| 7 | young | 640 | row/odd (231.40) | row/odd (222.90) | 18 |
| 8 | young | 1628 | row/odd (332.10) | row/odd (327.85) | 18 |
| 9 | whole-kwh | 640 | stagger/odd (231.40) | stagger/odd (222.90) | 18 |
| 10 | whole-kwh | 1628 | stagger/odd (332.10) | stagger/odd (327.85) | 18 |

Screenshots: ok at 640 and ok at 1628 only. Each shows the card and its `[P4w] PASS` line.


Probe, Window C. `$r = $null` first, so a thrown non-2xx cannot keep an older response.

```powershell
$r = $null
$r = Invoke-WebRequest -UseBasicParsing -Uri "http://127.0.0.1:3001/api/energy-months?months=12"
if ($r.StatusCode -ne 200) { echo STOP } elseif ($r.Content -match "dummy-v165") { echo STOP } else { echo "[P4] proxy OK" }
```

### [P5a] Dummy-token leak scan

Option B. The script builds temp worktrees under `%TEMP%`. It does not read `.env` or `.env.local`. This block does not assign `$PR_HEAD`.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v165r33-test
$env:P5A_BASE = "fce392b91a2354cc4cc65bb3ea207f5d4d55542d"
if ($env:P5A_BASE -ne "fce392b91a2354cc4cc65bb3ea207f5d4d55542d") { echo STOP } else {
  node scripts/check-energy-months.mjs --p5a
  if ($LASTEXITCODE -ne 0) { echo STOP } else { echo "[P5a] OK" }
}
```

### [P5b] Real-token scan (Helder only)

Agents do not run this block. It does not assign `$PR_HEAD`. The script reads the token in-process from `D:\JetBrains\RiderProjects\magneto-web\.env.local` only. It never copies that file, never puts the token in argv, an environment variable, a temp file, or output, and it contacts no host. It scans the isolated worktree's tracked source at `$PR_HEAD` and that worktree's [P3] build output `.next\static` and `.next\server`. It prints counts only.

```powershell
& {
$sourceRoot = "D:\JetBrains\RiderProjects\magneto-web"
$envLeaf = "D:\JetBrains\RiderProjects\magneto-web\.env.local"
$test = "D:\JetBrains\RiderProjects\magneto-web-v165r33-test"
$ok = $false
$t = $null
$line = $null
$all = $null
$stage = "start"
try {
  if ($PR_HEAD -notmatch '^[0-9a-fA-F]{40}$') { echo "STOP [P5b] pr-head" } elseif (-not (Test-Path -LiteralPath $envLeaf -PathType Leaf)) { echo "STOP [P5b] env-leaf-missing" } elseif (-not (Test-Path -LiteralPath $test -PathType Container)) { echo "STOP [P5b] test-missing" } else {
    $stage = "rev-parse"
    $head = git -C $test rev-parse HEAD
    if ($LASTEXITCODE -ne 0 -or $head -ne $PR_HEAD.ToLower()) { echo "STOP [P5b] head-mismatch" } else {
      $stage = "ls-files"
      $tracked = @(git -C $test ls-files)
      if ($LASTEXITCODE -ne 0) { echo "STOP [P5b] ls-files" } else {
        $trackedSet = @{}
        foreach ($rel in $tracked) { $trackedSet[$rel] = $true }
        if (-not $trackedSet.ContainsKey(".env.example")) { echo "STOP [P5b] env-example-untracked" } else {
          $stage = "env-walk"
          $rootFull = [System.IO.Path]::GetFullPath($test)
          $stack = New-Object System.Collections.Generic.Stack[string]
          $stack.Push($test)
          $badEnv = $false
          while (($stack.Count -gt 0) -and (-not $badEnv)) {
            foreach ($c in @(Get-ChildItem -LiteralPath $stack.Pop() -Force -ErrorAction Stop)) {
              if (($c.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { throw "reparse" }
              if ($c.PSIsContainer) {
                if ($c.Name -eq ".git" -or $c.Name -eq "node_modules") { continue }
                $stack.Push($c.FullName)
                continue
              }
              $isEnv = ($c.Name -eq ".env") -or ($c.Name -like ".env.*")
              if (-not $isEnv) { continue }
              $full = [System.IO.Path]::GetFullPath($c.FullName)
              $rel = $full.Substring($rootFull.Length).TrimStart('\','/') -replace '\\','/'
              if ($c.Name -ne ".env.example" -or -not $trackedSet.ContainsKey($rel)) { $badEnv = $true }
            }
          }
          if ($badEnv) { echo "STOP [P5b] bad-env-file" } else {
            $stage = "env-leaf"
            $leafItem = Get-Item -LiteralPath $envLeaf -Force -ErrorAction Stop
            if (($leafItem.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { echo "STOP [P5b] env-leaf-reparse" } else {
              $stage = "token-read"
              $all = @(Get-Content -LiteralPath $envLeaf -ErrorAction Stop)
              foreach ($one in $all) {
                if (($null -eq $line) -and ($one -match '^\s*MAGNETO_API_TOKEN\s*=')) { $line = [string]$one }
              }
              if ([string]::IsNullOrWhiteSpace([string]$line)) { echo "STOP [P5b] no-token-line" } else {
                $t = ([string]$line -replace '^\s*MAGNETO_API_TOKEN\s*=\s*', '').Trim()
                if ($t.Length -ge 2) {
                  $q = $t.Substring(0, 1)
                  if ((($q -eq '"') -or ($q -eq "'")) -and ($t.Substring($t.Length - 1, 1) -eq $q)) { $t = $t.Substring(1, $t.Length - 2).Trim() }
                }
                if ([string]::IsNullOrWhiteSpace($t)) { echo "STOP [P5b] empty-token" } else {
                  $stage = "source-list"
                  $src = New-Object System.Collections.Generic.List[string]
                  $missing = $false
                  foreach ($rel in $tracked) {
                    if ($rel -like "node_modules/*" -or $rel -like ".next/*") { continue }
                    $full = Join-Path $test ($rel -replace '/','\')
                    if (-not (Test-Path -LiteralPath $full -PathType Leaf)) { $missing = $true; break }
                    $item = Get-Item -LiteralPath $full -Force -ErrorAction Stop
                    if (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { throw "reparse" }
                    $stream = $null
                    try {
                      $stream = [System.IO.File]::Open($full, [System.IO.FileMode]::Open, [System.IO.FileAccess]::Read, [System.IO.FileShare]::Read)
                    } catch {
                      $missing = $true
                      break
                    } finally {
                      if ($null -ne $stream) { $stream.Dispose() }
                    }
                    $src.Add($full)
                  }
                  $example = Join-Path $test ".env.example"
                  $hasExample = $false
                  foreach ($onePath in $src) { if ($onePath -eq $example) { $hasExample = $true } }
                  if ($missing) { echo "STOP [P5b] source-missing-or-unreadable" } elseif (-not $hasExample) { echo "STOP [P5b] env-example-not-in-source" } else {
                    function Get-Tree([string]$Root) {
                      $files = New-Object System.Collections.Generic.List[string]
                      if (-not (Test-Path -LiteralPath $Root -PathType Container)) { return $files }
                      $walk = New-Object System.Collections.Generic.Stack[string]
                      $walk.Push($Root)
                      while ($walk.Count -gt 0) {
                        foreach ($c in @(Get-ChildItem -LiteralPath $walk.Pop() -Force -ErrorAction Stop)) {
                          if (($c.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { throw "reparse" }
                          if ($c.PSIsContainer) { $walk.Push($c.FullName) } else { $files.Add($c.FullName) }
                        }
                      }
                      return $files
                    }
                    $stage = "build-trees"
                    $srcFiles = [string[]]$src.ToArray()
                    $staticFiles = [string[]]@(Get-Tree (Join-Path $test ".next\static"))
                    $serverFiles = [string[]]@(Get-Tree (Join-Path $test ".next\server"))
                    if ($srcFiles.Length -eq 0) { echo "STOP [P5b] empty-source" } elseif ($staticFiles.Length -eq 0) { echo "STOP [P5b] empty-static" } elseif ($serverFiles.Length -eq 0) { echo "STOP [P5b] empty-server" } else {
                      $stage = "scan-source"
                      $nSrc = @(Select-String -LiteralPath $srcFiles -SimpleMatch -Pattern $t -List -ErrorAction Stop).Count
                      $stage = "scan-static"
                      $nStatic = @(Select-String -LiteralPath $staticFiles -SimpleMatch -Pattern $t -List -ErrorAction Stop).Count
                      $stage = "scan-server"
                      $nServer = @(Select-String -LiteralPath $serverFiles -SimpleMatch -Pattern $t -List -ErrorAction Stop).Count
                      $stage = "report"
                      echo "[P5b] source files=$($srcFiles.Length) head=$head filesWithToken=$nSrc"
                      echo "[P5b] static files=$($staticFiles.Length) head=$head filesWithToken=$nStatic"
                      echo "[P5b] server files=$($serverFiles.Length) head=$head filesWithToken=$nServer"
                      if (($nSrc -eq 0) -and ($nStatic -eq 0) -and ($nServer -eq 0)) { $ok = $true } else { echo "STOP [P5b] token-found" }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
  }
} catch {
  echo ("STOP [P5b] catch stage=" + $stage + " type=" + $_.Exception.GetType().FullName + " line=" + $_.InvocationInfo.ScriptLineNumber)
} finally {
  $t = $null
  $line = $null
  $all = $null
  Remove-Variable -Name t, line, all -ErrorAction SilentlyContinue
}
if ($ok) { echo "[P5b] PASS source=0 static=0 server=0 head=$PR_HEAD" }
}
```

[P5b] must print `[P5b] PASS source=0 static=0 server=0`. Every other outcome prints one `STOP [P5b] <label>` line; the catch prints only `stage=`, the exception type and the line number, never the exception text.

<!-- SHA256_6A_END -->

<!-- SHA256_6B_BEGIN -->

## 6B. POST-MERGE live update

Separate authorization. Do not start [L0] until [P1] through [P5b] have passed on the merged sha's pre-merge head, and do not start [L1] until [L0b] prints `[L0b] PASS`. There is no API or Pi rollback in this document, because this change does not touch the API. The v1.64 deploy on the Pi is Helder's, by scp, and is a precondition.

### [L0] Freeze the shas

`$PRE_MERGE_BASE` is `fce392b91a2354cc4cc65bb3ea207f5d4d55542d` unless main has moved. `$MERGED_SHA` is the merged commit.

```powershell
$PRE_MERGE_BASE = "PASTE_PRE_MERGE_BASE_FULL_SHA_HERE"
$MERGED_SHA = "PASTE_MERGED_SHA_FULL_SHA_HERE"
if ($PRE_MERGE_BASE -notmatch '^[0-9a-fA-F]{40}$' -or $MERGED_SHA -notmatch '^[0-9a-fA-F]{40}$') { echo STOP } else {
  $PRE_MERGE_BASE = $PRE_MERGE_BASE.ToLower()
  $MERGED_SHA = $MERGED_SHA.ToLower()
  echo "[L0] PRE_MERGE_BASE=$PRE_MERGE_BASE MERGED_SHA=$MERGED_SHA"
}
```

### Deploy proof

Check A is route-present only. A 401 without a bearer means `main.py` registers the route. It does not prove `energy_months.py` is on disk, because that module is imported inside the handler, after auth. A 404 means the route is absent. `/health` carries no version.

```powershell
$c = curl.exe --noproxy "*" -s -o NUL -w "%{http_code}" --max-time 5 "http://192.168.68.109:8000/telemetry/mystique/energy/months?months=3"
if ($c -eq "401") { echo "[A] ROUTE-PRESENT HTTP $c (not a deploy proof)" } elseif ($c -eq "404") { echo "STOP [A] route absent HTTP $c" } else { echo "STOP [A] unexpected HTTP $c" }
```

Check B, on the Pi, read-only. Both blob ids must match API `a7446950`. This block prints blob ids only.

```bash
( set -Eeuo pipefail; trap 'echo "STOP line $LINENO"' ERR
  gid(){ sudo cat -- "$1" | tr -d '\r' | git hash-object --stdin; }
  m=$(gid /opt/magneto-api/app/main.py); e=$(gid /opt/magneto-api/app/energy_months.py)
  [ "$m" = e3feb10ca391399de9ccfad85108a00af025dec5 ] || { echo "STOP main.py $m"; false; }
  [ "$e" = 54b5e98a29f19820fe87010b7b1129d8b77b93dc ] || { echo "STOP energy_months.py $e"; false; }
  echo "PASS CHECKB" )
```

Helder's recorded v1.64 `PASS LIVE` is the other proof. It is the `[LIVE]` block of `docs/v164-prove-steps.md`.

### [L0b] Deploy gate

Helder types which proof he holds. The only network call is the tokenless Check A request. STOP unless this prints `[L0b] PASS`.

```powershell
$V164_PROOF = "PASTE_CHECKB_OR_PASSLIVE"
if ($V164_PROOF -ne "CHECKB" -and $V164_PROOF -ne "PASSLIVE") { echo "STOP [L0b] no deploy proof" } else {
  $c = curl.exe --noproxy "*" -s -o NUL -w "%{http_code}" --max-time 5 "http://192.168.68.109:8000/telemetry/mystique/energy/months?months=3"
  if ($c -ne "401") { echo "STOP [L0b] route HTTP $c" } else { echo "[L0b] PASS proof=$V164_PROOF route HTTP $c" }
}
```

### [L1] Stop the dev server, then require a clean tree

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web
$dirty = git status --porcelain
if ($LASTEXITCODE -ne 0 -or -not [string]::IsNullOrEmpty($dirty)) { echo STOP } else { echo "[L1] clean" }
```

If porcelain is not empty, STOP and preserve everything. No stash, no reset, no clean, no checkout.

### [L2] Fast-forward to the merged sha

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web
if ($MERGED_SHA -notmatch '^[0-9a-fA-F]{40}$') { echo STOP } else {
  $branch = git rev-parse --abbrev-ref HEAD
  if ($LASTEXITCODE -ne 0 -or $branch -ne "main") { echo STOP } else {
    $dirty = git status --porcelain
    if ($LASTEXITCODE -ne 0 -or -not [string]::IsNullOrEmpty($dirty)) { echo STOP } else {
      git pull --ff-only
      if ($LASTEXITCODE -ne 0) { echo STOP } else {
        $head = git rev-parse HEAD
        if ($head -ne $MERGED_SHA.ToLower()) { echo STOP } else {
          npm ci
          if ($LASTEXITCODE -ne 0) { echo STOP } else { npm run dev }
        }
      }
    }
  }
}
```

### [L3] Card on localhost

Open `http://localhost:3000`. PASS only if the card shows the data view: 12 bars, and the last labelled the current month with status `in_progress`, `pending`, or `unknown`. Any mix of past statuses is fine. A young-like look is expected, because the Pi's snapshot history depth is unknown.

Any red state is STOP. That includes `unauthorized (check MAGNETO_API_TOKEN)`, `MAGNETO_API_TOKEN is not set`, any `energy months unavailable (HTTP n)` including 500, 503, 404 and 422, `bad payload`, `unsupported schema`, `timeout`, and `unreachable`.

The grey `no energy snapshots yet (FastAPI 503)` is also STOP, on both deploy-proof paths (CHECKB and PASS LIVE). Report it. Do not restart anything.

### Rollback

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web
if ($PRE_MERGE_BASE -notmatch '^[0-9a-fA-F]{40}$') { echo STOP } else {
  $dirty = git status --porcelain
  if ($LASTEXITCODE -ne 0 -or -not [string]::IsNullOrEmpty($dirty)) { echo STOP } else {
    git checkout --detach $PRE_MERGE_BASE.ToLower()
    if ($LASTEXITCODE -ne 0) { echo STOP } else {
      npm ci
      if ($LASTEXITCODE -ne 0) { echo STOP } else { npm run dev }
    }
  }
}
```

Dirty means STOP and preserve. Do not stash, reset, or clean.

<!-- SHA256_6B_END -->

## Handoff

The frozen candidate pin is `$PR_HEAD` from [P0] and nothing else. [L0] likewise freezes `$PRE_MERGE_BASE` and `$MERGED_SHA` once. Those three values are git commit ids the operator types. They are not the checksums below.

## Checksums

Paper r2 sha256 (given, not recomputed here): `916cd04bda4318da3804c841082516a9247004ee68d62a1f5d13d5af8cabdfed`

Paper r3.2 sha256 (given, not recomputed here): `8edd0776d41ae5781f8168c36e106daba69a05a318a53cf1677e18e42da07b61`

Paper r3.3 sha256 (given, not recomputed here): `ffc0d9ff73c10bfec852c945aeaa4b2e583320841a0348e9e49978950a52b9e9`

These are sha256 digests of this document's UTF-8 bytes. They are not git commit ids.

- `SHA256_6A` is the bytes between `<!-- SHA256_6A_BEGIN -->` and `<!-- SHA256_6A_END -->`, not including those marker lines.
- `SHA256_6B` is the bytes between `<!-- SHA256_6B_BEGIN -->` and `<!-- SHA256_6B_END -->`, not including those marker lines.
- `SHA256_FILE` is every byte from the start of the file up to but not including the line `## Checksums`.

SHA256_6A: 566aeb254eb49e464177f76149c49dc6ecea5a7b3a39f3f0fd9ad50346e6a92c
SHA256_6B: 3b2ebd13cd890f5b7006df22532ce3b10c40bd705c39864d4414bb777e94a9aa
SHA256_FILE: 12ffe10c0bdd8e33e812a4e8e769f68fa55b903e26f7a637b4fb201849c6e2f5
