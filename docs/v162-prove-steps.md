# v1.62 prove steps (Windows, PowerShell)

Frozen human prove for the Mystique power-stats card. Paper r7 sha256 `153081d6155de01ee77b4b26f3a45d8b0858fddc4fdbdce325cb897ddf1b4d32`. One block per paste. On a failure the block prints STOP and does not continue. Do not put a real token in these blocks. The fake API listens on 127.0.0.1:8765 only and accepts only `dummy-v162-not-a-token`. These blocks never write `.env` or `.env.local`, never print a token, and never contact 192.168.68.109.

The main clone is `D:\JetBrains\RiderProjects\magneto-web`. The pre-merge test worktree is `D:\JetBrains\RiderProjects\magneto-web-v162-test`. The baseline worktree for the static pattern compare is `D:\JetBrains\RiderProjects\magneto-web-v162-base`.

[P0] is the only assignment of `$PR_HEAD`. Paste it once, as 40 hex, and do not assign it again. [P2], [P5a], and [P5b] only validate that variable. [L0] is the only assignment of `$PRE_MERGE_BASE` and `$MERGED_SHA`. [L2] and Rollback only validate them. A placeholder or a value that is not 40 hex characters is STOP. [P1] through [P5b] are the pre-merge proof and must pass on that exact sha before merge. [L0] through [L3] are a separate post-merge authorization. Agents do not run [P5b] and do not revert.

The checksums at the bottom are sha256 of this document's bytes. They are not a git commit id. They are not the candidate pin, and they are not claimed to equal this file's commit or any later commit.

<!-- SHA256_6A_BEGIN -->

## 6A. PRE-MERGE candidate proof

Required before merge. On the exact PR head, in a clean isolated worktree. Merge only after [P1] through [P5b] PASS on that sha. Afterwards Helder may delete the test worktree with `git worktree remove`. The main clone's HEAD and files stay untouched.

### [P0] Set the candidate pin once

This is the only block that assigns `$PR_HEAD`. The frozen candidate pin is this value: the PR head, 40 hex characters, not a checksum from this file.

```powershell
$PR_HEAD = "PASTE_PR_HEAD_FULL_SHA_HERE"
if ($PR_HEAD -notmatch '^[0-9a-fA-F]{40}$') {
  echo STOP
} else {
  $PR_HEAD = $PR_HEAD.ToLower()
  Write-Host "[P0] PR_HEAD=$PR_HEAD"
}
```

### [P1] Main clone is clean, or STOP

`git status --porcelain` must be empty. If it is not, STOP and change nothing: no stash, no reset, no clean, no checkout, and no package-lock overwrite. Preserve the dirty tree.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web
$dirty = git status --porcelain
if ($LASTEXITCODE -ne 0 -or -not [string]::IsNullOrEmpty($dirty)) {
  echo STOP
} else {
  Write-Host "[P1] clean"
}
```

### [P2] Fetch and add a detached LF worktree at the PR head

```powershell
$test = "D:\JetBrains\RiderProjects\magneto-web-v162-test"
if ($PR_HEAD -notmatch '^[0-9a-fA-F]{40}$') {
  echo STOP
} elseif (Test-Path $test) {
  echo STOP
} else {
  git -C D:\JetBrains\RiderProjects\magneto-web fetch
  if ($LASTEXITCODE -ne 0) {
    echo STOP
  } else {
    git -C D:\JetBrains\RiderProjects\magneto-web -c core.autocrlf=false -c core.eol=lf worktree add --detach $test $PR_HEAD
    if ($LASTEXITCODE -ne 0) {
      echo STOP
    } elseif (Test-Path "$test\.env.local") {
      echo STOP
    } elseif (Test-Path "$test\.env") {
      echo STOP
    } else {
      $head = git -C $test rev-parse HEAD
      if ($head -ne $PR_HEAD.ToLower()) {
        echo STOP
      } else {
        Write-Host "[P2] OK worktree at $head, no .env"
      }
    }
  }
}
```

### [P3] Install, typecheck, behaviour check, dummy-env build

The dummy token is set in this process only. The base URL is loopback only.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v162-test
npm ci
if ($LASTEXITCODE -ne 0) { echo STOP } else {
  npm run typecheck
  if ($LASTEXITCODE -ne 0) { echo STOP } else {
    node scripts/check-power-stats.mjs
    if ($LASTEXITCODE -ne 0) { echo STOP } else {
      $env:MAGNETO_API_BASE_URL = "http://127.0.0.1:8765"
      $env:MAGNETO_API_TOKEN = "dummy-v162-not-a-token"
      if ($env:MAGNETO_API_BASE_URL -ne "http://127.0.0.1:8765") { echo STOP }
      elseif ($env:MAGNETO_API_BASE_URL -match "192\.168\.68\.109") { echo STOP }
      elseif ($env:MAGNETO_API_TOKEN -ne "dummy-v162-not-a-token") { echo STOP }
      else {
        npm run build
        if ($LASTEXITCODE -ne 0) { echo STOP } else { Write-Host "[P3] OK" }
      }
    }
  }
}
```

[P3] must print `check-power-stats: 17/17 PASS` before the build, then `[P3] OK`.

### [P4] Fake API on 127.0.0.1:8765, then the dev server

Window A. Restart it for each `FAKE_MODE`: `ok`, `restored-live`, `restored-notlive`, `single`, `down`, `503`, `401`, `422`, `schema2`, `bad`, `extreme`. `restored-live` and `restored-notlive` are both acceptable. `503` is grey and acceptable when history is empty.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v162-test
$env:FAKE_MODE = "ok"
node scripts/fake-magneto-api-v162.mjs
```

Window B. This block stops unless the base URL is `http://127.0.0.1:8765`.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v162-test
$env:MAGNETO_API_BASE_URL = "http://127.0.0.1:8765"
$env:MAGNETO_API_TOKEN = "dummy-v162-not-a-token"
Write-Host "[P4] MAGNETO_API_BASE_URL=$env:MAGNETO_API_BASE_URL"
if ($env:MAGNETO_API_BASE_URL -ne "http://127.0.0.1:8765") { echo STOP }
elseif ($env:MAGNETO_API_BASE_URL -match "192\.168\.68\.109") { echo STOP }
elseif ($env:MAGNETO_API_TOKEN -ne "dummy-v162-not-a-token") { echo STOP }
else { npm run dev -- -p 3001 }
```

Open `http://127.0.0.1:3001`. With `FAKE_MODE=ok` the card shows watts, a TOPIC row, range, typical, coverage, and the fixed caption. TOPIC fresh or not fresh are both acceptable. `15 min` and `1 h` show `refreshing…` and then refill. With `FAKE_MODE=503` the card shows `no power_w history yet (FastAPI 503)` in grey. This block talks only to the fake on 127.0.0.1.

```powershell
if ($env:MAGNETO_API_BASE_URL -ne "http://127.0.0.1:8765") { echo STOP } else {
  try {
    $resp = Invoke-WebRequest -Uri "http://127.0.0.1:8765/telemetry/mystique/power/stats?window_s=3600" -Headers @{ Authorization = "Bearer dummy-v162-not-a-token" } -UseBasicParsing
    if ($resp.StatusCode -eq 200 -and $resp.Content -match "schema_version") { Write-Host "[P4] fake 200" } else { echo STOP }
  } catch {
    $code = 0
    if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
    if ($code -eq 503) { Write-Host "[P4] fake 503 is a valid empty-history outcome" } else { echo STOP }
  }
}
```

### [P5a] Dummy-token scans

Run this in the isolated worktree after [P3]'s dummy-env build. No `.env` files. Two separate scans.

(a) Client exposure, `magneto-web-v162-test\.next\static` only. Patterns are the v1.59 [V8b]/[V8] set with this paper's dummy token: the literal `dummy-v162-not-a-token`, plus `process.env.MAGNETO` and `NEXT_PUBLIC`. Files containing the token must be 0. The count is files that contain the pattern (`Select-String -List`), not the number of matches inside a file. Prohibited patterns (`process.env.MAGNETO` or `NEXT_PUBLIC`) are baseline-aware: build the frozen pre-merge base `8e495f6f7a490c9e0cf2c606ee8a14ae11b8766b` in `magneto-web-v162-base` with the same dummy env, run the same patterns on that build's `.next\static`, and PASS only when the candidate has no new prohibited files versus that baseline.

(b) Server, `magneto-web-v162-test\.next\server`. Dummy token literal only. `process.env` and `NEXT_PUBLIC` in server output are expected and are not counted. This scan does not claim that server output lacks `process.env`.

Each output line names its scanned root, file count, and `git -C <worktree> rev-parse HEAD`, which must equal `$PR_HEAD` for the candidate and the base pin for the baseline. Each scan PASSes only with a non-empty file list and 0 files containing the token, and for (a) also no new prohibited files versus the base. An empty list, a reparse point, or an access error is STOP. This block does not assign `$PR_HEAD`.

```powershell
$test = "D:\JetBrains\RiderProjects\magneto-web-v162-test"
$baseWt = "D:\JetBrains\RiderProjects\magneto-web-v162-base"
$pin = "8e495f6f7a490c9e0cf2c606ee8a14ae11b8766b"
$token = "dummy-v162-not-a-token"
$stop = $false
if ($PR_HEAD -notmatch '^[0-9a-fA-F]{40}$' -or $pin -notmatch '^[0-9a-f]{40}$') { echo STOP; $stop = $true }
if (-not $stop -and ((Test-Path "$test\.env") -or (Test-Path "$test\.env.local"))) { echo STOP; $stop = $true }
function Get-ScanFiles([string]$Root) {
  $files = New-Object System.Collections.Generic.List[string]
  $stack = New-Object System.Collections.Generic.Stack[string]
  $stack.Push($Root)
  while ($stack.Count -gt 0) {
    $dir = $stack.Pop()
    foreach ($c in @(Get-ChildItem -LiteralPath $dir -Force -ErrorAction Stop)) {
      if (($c.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { throw "reparse" }
      if ($c.PSIsContainer) { $stack.Push($c.FullName) } else { $files.Add($c.FullName) }
    }
  }
  return $files
}
function Get-Hits([System.Collections.Generic.List[string]]$Files, [string]$Pattern, [bool]$Simple) {
  if ($Files.Count -eq 0) { return -1 }
  if ($Simple) { return @(Select-String -LiteralPath ([string[]]$Files.ToArray()) -SimpleMatch -Pattern $Pattern -List -ErrorAction Stop).Count }
  return @(Select-String -LiteralPath ([string[]]$Files.ToArray()) -Pattern $Pattern -List -ErrorAction Stop).Count
}
if (-not $stop) {
  try {
    $head = git -C $test rev-parse HEAD
    if ($head -ne $PR_HEAD.ToLower()) { echo STOP; $stop = $true }
    $staticRoot = Join-Path $test ".next\static"
    $serverRoot = Join-Path $test ".next\server"
    if (-not $stop) {
      $staticFiles = Get-ScanFiles $staticRoot
      $serverFiles = Get-ScanFiles $serverRoot
      if ($staticFiles.Count -eq 0 -or $serverFiles.Count -eq 0) { echo STOP; $stop = $true }
    }
    if (-not $stop) {
      $staticToken = Get-Hits $staticFiles $token $true
      $staticProh = Get-Hits $staticFiles "process\.env\.MAGNETO|NEXT_PUBLIC" $false
      $serverToken = Get-Hits $serverFiles $token $true
      Write-Host "[P5a] static root=$staticRoot files=$($staticFiles.Count) head=$head filesWithToken=$staticToken filesWithProhibited=$staticProh"
      Write-Host "[P5a] server root=$serverRoot files=$($serverFiles.Count) head=$head filesWithToken=$serverToken"
      if ($staticToken -ne 0 -or $serverToken -ne 0) { echo STOP; $stop = $true }
    }
    if (-not $stop) {
      if (Test-Path $baseWt) { echo STOP; $stop = $true }
      else {
        git -C D:\JetBrains\RiderProjects\magneto-web -c core.autocrlf=false -c core.eol=lf worktree add --detach $baseWt $pin
        if ($LASTEXITCODE -ne 0) { echo STOP; $stop = $true }
      }
    }
    if (-not $stop) {
      if ((Test-Path "$baseWt\.env") -or (Test-Path "$baseWt\.env.local")) { echo STOP; $stop = $true }
      $baseHead = git -C $baseWt rev-parse HEAD
      if ($baseHead -ne $pin) { echo STOP; $stop = $true }
    }
    if (-not $stop) {
      Push-Location $baseWt
      npm ci
      if ($LASTEXITCODE -ne 0) { echo STOP; $stop = $true }
      else {
        $env:MAGNETO_API_BASE_URL = "http://127.0.0.1:8765"
        $env:MAGNETO_API_TOKEN = "dummy-v162-not-a-token"
        npm run build
        if ($LASTEXITCODE -ne 0) { echo STOP; $stop = $true }
      }
      Pop-Location
    }
    if (-not $stop) {
      $baseRoot = Join-Path $baseWt ".next\static"
      $baseFiles = Get-ScanFiles $baseRoot
      if ($baseFiles.Count -eq 0) { echo STOP; $stop = $true }
      else {
        $baseProh = Get-Hits $baseFiles "process\.env\.MAGNETO|NEXT_PUBLIC" $false
        Write-Host "[P5a] baseline-static root=$baseRoot files=$($baseFiles.Count) head=$baseHead filesWithProhibited=$baseProh"
        if ($staticProh -gt $baseProh) { echo STOP } else { Write-Host "[P5a] PASS staticTokenFiles=0 serverTokenFiles=0 prohibitedFiles=$staticProh baselineProhibitedFiles=$baseProh head=$head" }
      }
    }
  } catch {
    Write-Host "[P5a] STOP"
    echo STOP
  }
}
```

### [P5b] Real-token scan (Helder only)

Agents do not run this block. It does not assign `$PR_HEAD`; [P0] already did. The main clone is not checked out, switched, or modified. The script reads the token in-process from `D:\JetBrains\RiderProjects\magneto-web\.env.local` only. It never copies that file, never puts the token in argv, an environment variable, a temp file, or output, and it contacts no host. It scans exactly (i) the isolated worktree's tracked source at `$PR_HEAD` (`git ls-files`, skipping paths under `node_modules` and `.next`) and (ii) that worktree's [P3] build output `.next\static` and `.next\server`. `.env.example` is part of (i) when it is tracked. Counts are files that contain the token (`Select-String -List`), not match occurrences. It prints counts only, plus the scanned roots, file counts, and `$PR_HEAD`.

It walks the worktree recursively and STOPs on a reparse point, an access error, an empty file list, or any `.env` or `.env.*` file other than a tracked `.env.example`. Directories named `.git` and `node_modules` are not entered. `.env.example` is allowed only when that path is in `git ls-files`, and that tracked file is included in the source scan. If `git ls-files` does not list `.env.example`, STOP. If any tracked file in the scan set is missing or cannot be opened, STOP. Do not skip it.

The [P3] build used the dummy token, so (ii) shows the real token is absent from those files, not that a real-token build is clean. No real-token build is made. No artifacts move between trees.

Limitation: each scan shows only that the token literal was not found in the named files at `$PR_HEAD`. It does not certify the build or any other file.

```powershell
$sourceRoot = "D:\JetBrains\RiderProjects\magneto-web"
$envLeaf = "D:\JetBrains\RiderProjects\magneto-web\.env.local"
$test = "D:\JetBrains\RiderProjects\magneto-web-v162-test"
$ok = $false
$t = $null
$line = $null
try {
  if ($PR_HEAD -notmatch '^[0-9a-fA-F]{40}$') { echo STOP }
  elseif (-not (Test-Path -LiteralPath $envLeaf -PathType Leaf)) { echo STOP }
  elseif (-not (Test-Path -LiteralPath $test -PathType Container)) { echo STOP }
  else {
    $head = git -C $test rev-parse HEAD
    if ($LASTEXITCODE -ne 0 -or $head -ne $PR_HEAD.ToLower()) { echo STOP }
    else {
      $tracked = @(git -C $test ls-files)
      if ($LASTEXITCODE -ne 0) { echo STOP }
      else {
        $trackedSet = @{}
        foreach ($rel in $tracked) { $trackedSet[$rel] = $true }
        if (-not $trackedSet.ContainsKey(".env.example")) { echo STOP }
        else {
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
          if ($badEnv) { echo STOP }
          else {
            $leafItem = Get-Item -LiteralPath $envLeaf -Force -ErrorAction Stop
            if (($leafItem.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { echo STOP }
            else {
              $all = @(Get-Content -LiteralPath $envLeaf -ErrorAction Stop)
              foreach ($one in $all) {
                if (($null -eq $line) -and ($one -match '^\s*MAGNETO_API_TOKEN\s*=')) { $line = [string]$one }
              }
              if ([string]::IsNullOrWhiteSpace([string]$line)) { echo STOP }
              else {
                $t = ([string]$line -replace '^\s*MAGNETO_API_TOKEN\s*=\s*', '').Trim()
                if ($t.Length -ge 2) {
                  $q = $t.Substring(0, 1)
                  if ((($q -eq '"') -or ($q -eq "'")) -and ($t.Substring($t.Length - 1, 1) -eq $q)) { $t = $t.Substring(1, $t.Length - 2).Trim() }
                }
                if ([string]::IsNullOrWhiteSpace($t)) { echo STOP }
                else {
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
                  if ($missing -or -not $hasExample) { echo STOP }
                  else {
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
                    $staticFiles = Get-Tree (Join-Path $test ".next\static")
                    $serverFiles = Get-Tree (Join-Path $test ".next\server")
                    if ($src.Count -eq 0 -or $staticFiles.Count -eq 0 -or $serverFiles.Count -eq 0) { echo STOP }
                    else {
                      $nSrc = @(Select-String -LiteralPath ([string[]]$src.ToArray()) -SimpleMatch -Pattern $t -List -ErrorAction Stop).Count
                      $nStatic = @(Select-String -LiteralPath ([string[]]$staticFiles.ToArray()) -SimpleMatch -Pattern $t -List -ErrorAction Stop).Count
                      $nServer = @(Select-String -LiteralPath ([string[]]$serverFiles.ToArray()) -SimpleMatch -Pattern $t -List -ErrorAction Stop).Count
                      Write-Host "[P5b] source root=$test files=$($src.Count) head=$head filesWithToken=$nSrc"
                      Write-Host "[P5b] static root=$(Join-Path $test '.next\static') files=$($staticFiles.Count) head=$head filesWithToken=$nStatic"
                      Write-Host "[P5b] server root=$(Join-Path $test '.next\server') files=$($serverFiles.Count) head=$head filesWithToken=$nServer"
                      if (($nSrc -eq 0) -and ($nStatic -eq 0) -and ($nServer -eq 0)) { $ok = $true } else { echo STOP }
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
  Write-Host "[P5b] STOP"
  echo STOP
} finally {
  $t = $null
  $line = $null
  $all = $null
  Remove-Variable -Name t, line, all -ErrorAction SilentlyContinue
}
if ($ok) { Write-Host "[P5b] PASS source=0 static=0 server=0 head=$PR_HEAD" }
```

[P5b] must print `[P5b] PASS source=0 static=0 server=0`.

<!-- SHA256_6A_END -->

<!-- SHA256_6B_BEGIN -->

## 6B. POST-MERGE live update

Separate authorization. Do not start [L0] until [P1] through [P5b] have passed on the merged sha's pre-merge head. A PR revert is Helder's decision only. Agents do not revert. There is no API or Pi rollback, because this change does not touch the API.

### [L0] Freeze the shas

This is the only block that assigns `$PRE_MERGE_BASE` and `$MERGED_SHA`. Both must be 40 hex characters. They are git shas recorded in the shell, not checksums of this file.

```powershell
$PRE_MERGE_BASE = "PASTE_PRE_MERGE_BASE_FULL_SHA_HERE"
$MERGED_SHA = "PASTE_MERGED_SHA_FULL_SHA_HERE"
if ($PRE_MERGE_BASE -notmatch '^[0-9a-fA-F]{40}$' -or $MERGED_SHA -notmatch '^[0-9a-fA-F]{40}$') {
  echo STOP
} else {
  $PRE_MERGE_BASE = $PRE_MERGE_BASE.ToLower()
  $MERGED_SHA = $MERGED_SHA.ToLower()
  Write-Host "[L0] PRE_MERGE_BASE=$PRE_MERGE_BASE MERGED_SHA=$MERGED_SHA"
}
```

The operator keeps those two values from [L0]. Do not write them over the document checksums.

### [L1] Stop the dev server, then require a clean tree

Stop the running web dev process for the main clone. Then:

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web
$dirty = git status --porcelain
if ($LASTEXITCODE -ne 0 -or -not [string]::IsNullOrEmpty($dirty)) { echo STOP } else { Write-Host "[L1] clean" }
```

If porcelain is not empty, STOP and preserve everything. No stash, no reset, no clean, no checkout.

### [L2] Fast-forward to the merged sha

Validate `$MERGED_SHA` before any `git pull`. It must already be the value from [L0]: 40 hex characters, not a placeholder. The current branch must be `main`. If the tree is dirty, STOP and preserve every local file: no stash, no reset, no clean, no checkout, and no pull.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web
if ($MERGED_SHA -notmatch '^[0-9a-fA-F]{40}$') {
  echo STOP
} else {
  $branch = git rev-parse --abbrev-ref HEAD
  if ($LASTEXITCODE -ne 0 -or $branch -ne "main") {
    echo STOP
  } else {
    $dirty = git status --porcelain
    if ($LASTEXITCODE -ne 0 -or -not [string]::IsNullOrEmpty($dirty)) {
      echo STOP
    } else {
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

Open `http://localhost:3000`. The card renders numbers. The TOPIC row may be fresh or not fresh. `15 min` and `1 h` show `refreshing…` and then refill. Grey `no power_w history yet (FastAPI 503)` is acceptable only when history is empty.

### Rollback

In a designated clean checkout (the main clone after its web process is stopped, or a fresh worktree):

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web
if ($PRE_MERGE_BASE -notmatch '^[0-9a-fA-F]{40}$') { echo STOP }
else {
  $dirty = git status --porcelain
  if ($LASTEXITCODE -ne 0 -or -not [string]::IsNullOrEmpty($dirty)) { echo STOP }
  else {
    git checkout --detach $PRE_MERGE_BASE.ToLower()
    if ($LASTEXITCODE -ne 0) { echo STOP } else {
      npm ci
      if ($LASTEXITCODE -ne 0) { echo STOP } else { npm run dev }
    }
  }
}
```

Dirty means STOP and preserve. Do not stash, reset, or clean. A PR revert is Helder's decision only.

<!-- SHA256_6B_END -->

## Handoff

The frozen candidate pin is `$PR_HEAD` from [P0] and nothing else. Do not assign that variable again in a later block. [L0] likewise freezes `$PRE_MERGE_BASE` and `$MERGED_SHA` once. Those three values are git commit ids the operator types. They are not the checksums below, and the checksums are not those pins.

## Checksums

Paper r7 sha256 (given, not recomputed here): `153081d6155de01ee77b4b26f3a45d8b0858fddc4fdbdce325cb897ddf1b4d32`

These are sha256 digests of this document's UTF-8 bytes. They are not git commit ids. Embedding one of them does not make it equal a future commit, and none of them is the candidate pin.

- `SHA256_6A` is the bytes between `<!-- SHA256_6A_BEGIN -->` and `<!-- SHA256_6A_END -->`, not including those marker lines.
- `SHA256_6B` is the bytes between `<!-- SHA256_6B_BEGIN -->` and `<!-- SHA256_6B_END -->`, not including those marker lines.
- `SHA256_FILE` is every byte from the start of the file up to but not including the line `## Checksums`. It is a partial document checksum, not the whole file.

The whole-file sha256 is a fourth value. It is computed over the finished file, including this section. It is not written on a line here, because storing it would change the bytes it describes. Report it separately from `SHA256_6A`, `SHA256_6B`, and `SHA256_FILE`.

SHA256_6A: 2a75f4c2914f4fe57139b89bd2b82944e8341d94905c4c4439782f5f6d663adb
SHA256_6B: 381fac77e572cae1fb753d0474af9efa774b9956b82b25d34647e6c62f172d89
SHA256_FILE: e25f1ab4ef218dbdd50c7e9d125b7a168ff240062912e80759f317d528a29c03
