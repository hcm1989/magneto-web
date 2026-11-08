# v1.62 prove steps (Windows, PowerShell)

Frozen human prove for the Mystique power-stats card. Paper r7 sha256 `153081d6155de01ee77b4b26f3a45d8b0858fddc4fdbdce325cb897ddf1b4d32`. One block per paste. On a failure the block prints STOP and does not continue. Do not put a real token in these blocks. The fake API listens on 127.0.0.1:8765 only and accepts only `dummy-v162-not-a-token`. These blocks never write `.env` or `.env.local`, never print a token, and never contact 192.168.68.109.

The main clone is `D:\JetBrains\RiderProjects\magneto-web`. The pre-merge test worktree is `D:\JetBrains\RiderProjects\magneto-web-v162-test`. The baseline worktree for the static pattern compare is `D:\JetBrains\RiderProjects\magneto-web-v162-base`.

Before pasting [P2], set `$PR_HEAD` to the full head sha shown on the GitHub pull request. The paste sentinel is refused. [P1] through [P5b] are the pre-merge proof and must pass on that exact sha before merge. [L0] through [L3] are a separate post-merge authorization. Agents do not run [P5b] and do not revert.

<!-- SHA256_6A_BEGIN -->

## 6A. PRE-MERGE candidate proof

Required before merge. On the exact PR head, in a clean isolated worktree. Merge only after [P1] through [P5b] PASS on that sha. Afterwards Helder may delete the test worktree with `git worktree remove`. The main clone's HEAD and files stay untouched.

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
$PR_HEAD = "PASTE_PR_HEAD_FULL_SHA_HERE"
$test = "D:\JetBrains\RiderProjects\magneto-web-v162-test"
if ([string]::IsNullOrWhiteSpace($PR_HEAD) -or $PR_HEAD -eq "PASTE_PR_HEAD_FULL_SHA_HERE") {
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
      if ($head -ne $PR_HEAD) {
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

(a) Client exposure, `magneto-web-v162-test\.next\static` only. Patterns are the v1.59 [V8b]/[V8] set with this paper's dummy token: the literal `dummy-v162-not-a-token`, plus `process.env.MAGNETO` and `NEXT_PUBLIC`. Token hits must be 0. Prohibited hits (`process.env.MAGNETO` or `NEXT_PUBLIC`) are baseline-aware: build the frozen pre-merge base `8e495f6f7a490c9e0cf2c606ee8a14ae11b8766b` in `magneto-web-v162-base` with the same dummy env, run the same patterns on that build's `.next\static`, and PASS only when the candidate has no new prohibited hits versus that baseline.

(b) Server, `magneto-web-v162-test\.next\server`. Dummy token literal only. `process.env` and `NEXT_PUBLIC` in server output are expected and are not counted. This scan does not claim that server output lacks `process.env`.

Each output line names its scanned root, file count, and `git -C <worktree> rev-parse HEAD`, which must equal `$PR_HEAD` for the candidate and the base pin for the baseline. Each scan PASSes only with a non-empty file list and 0 token hits, and for (a) also no new prohibited hits versus the base. An empty list, a reparse point, or an access error is STOP.

```powershell
$PR_HEAD = "PASTE_PR_HEAD_FULL_SHA_HERE"
$test = "D:\JetBrains\RiderProjects\magneto-web-v162-test"
$baseWt = "D:\JetBrains\RiderProjects\magneto-web-v162-base"
$pin = "8e495f6f7a490c9e0cf2c606ee8a14ae11b8766b"
$token = "dummy-v162-not-a-token"
$stop = $false
if ([string]::IsNullOrWhiteSpace($PR_HEAD) -or $PR_HEAD -eq "PASTE_PR_HEAD_FULL_SHA_HERE") { echo STOP; $stop = $true }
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
    if ($head -ne $PR_HEAD) { echo STOP; $stop = $true }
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
      Write-Host "[P5a] static root=$staticRoot files=$($staticFiles.Count) head=$head tokenHits=$staticToken prohibitedHits=$staticProh"
      Write-Host "[P5a] server root=$serverRoot files=$($serverFiles.Count) head=$head tokenHits=$serverToken"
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
        Write-Host "[P5a] baseline-static root=$baseRoot files=$($baseFiles.Count) head=$baseHead prohibitedHits=$baseProh"
        if ($staticProh -gt $baseProh) { echo STOP } else { Write-Host "[P5a] PASS staticToken=0 serverToken=0 prohibited=$staticProh baselineProhibited=$baseProh head=$head" }
      }
    }
  } catch {
    Write-Host "[P5a] STOP"
    echo STOP
  }
}
```

### [P5b] Real-token scan (Helder only)

Agents do not run this block. The main clone is not checked out, switched, or modified. The script reads the token in-process from `D:\JetBrains\RiderProjects\magneto-web\.env.local` only. It never copies that file, never puts the token in argv, an environment variable, a temp file, or output, and it contacts no host. It scans exactly (i) the isolated worktree's tracked source at `$PR_HEAD` (`git ls-files`, skipping `node_modules` and `.next`) and (ii) that worktree's [P3] build output `.next\static` and `.next\server`. It prints counts only, plus the scanned roots, file counts, and `$PR_HEAD`. It STOPs on an empty file list, a reparse point, an access error, or any `.env` / `.env.*` file inside the worktree. The tracked `.env.example` is the one v1.59 allowlist exception; a literal stop on every `.env*` name would reject that tracked file and the proof could not pass. The [P3] build used the dummy token, so (ii) shows the real token is absent from those files, not that a real-token build is clean. No real-token build is made. No artifacts move between trees.

Limitation: each scan shows only that the token literal was not found in the named files at `$PR_HEAD`. It does not certify the build or any other file.

```powershell
$PR_HEAD = "PASTE_PR_HEAD_FULL_SHA_HERE"
$sourceRoot = "D:\JetBrains\RiderProjects\magneto-web"
$envLeaf = "D:\JetBrains\RiderProjects\magneto-web\.env.local"
$test = "D:\JetBrains\RiderProjects\magneto-web-v162-test"
$ok = $false
$t = $null
$line = $null
try {
  if ([string]::IsNullOrWhiteSpace($PR_HEAD) -or $PR_HEAD -eq "PASTE_PR_HEAD_FULL_SHA_HERE") { echo STOP }
  elseif (-not (Test-Path -LiteralPath $envLeaf -PathType Leaf)) { echo STOP }
  elseif (-not (Test-Path -LiteralPath $test -PathType Container)) { echo STOP }
  else {
    $head = git -C $test rev-parse HEAD
    if ($head -ne $PR_HEAD) { echo STOP }
    else {
      $envItems = @(Get-ChildItem -LiteralPath $test -Force -ErrorAction Stop | Where-Object { $_.Name -eq ".env" -or ($_.Name -like ".env.*" -and $_.Name -ne ".env.example") })
      if ($envItems.Count -gt 0) { echo STOP }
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
              $tracked = @(git -C $test ls-files)
              $src = New-Object System.Collections.Generic.List[string]
              foreach ($rel in $tracked) {
                if ($rel -like "node_modules/*" -or $rel -like ".next/*") { continue }
                $full = Join-Path $test ($rel -replace '/', '\')
                if (Test-Path -LiteralPath $full -PathType Leaf) { $src.Add($full) }
              }
              function Get-Tree([string]$Root) {
                $files = New-Object System.Collections.Generic.List[string]
                if (-not (Test-Path -LiteralPath $Root -PathType Container)) { return $files }
                $stack = New-Object System.Collections.Generic.Stack[string]
                $stack.Push($Root)
                while ($stack.Count -gt 0) {
                  foreach ($c in @(Get-ChildItem -LiteralPath $stack.Pop() -Force -ErrorAction Stop)) {
                    if (($c.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) { throw "reparse" }
                    if ($c.PSIsContainer) { $stack.Push($c.FullName) } else { $files.Add($c.FullName) }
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
                Write-Host "[P5b] source root=$test files=$($src.Count) head=$head hits=$nSrc"
                Write-Host "[P5b] static root=$(Join-Path $test '.next\static') files=$($staticFiles.Count) head=$head hits=$nStatic"
                Write-Host "[P5b] server root=$(Join-Path $test '.next\server') files=$($serverFiles.Count) head=$head hits=$nServer"
                if (($nSrc -eq 0) -and ($nStatic -eq 0) -and ($nServer -eq 0)) { $ok = $true } else { echo STOP }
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

```powershell
$PRE_MERGE_BASE = "PASTE_PRE_MERGE_BASE_FULL_SHA_HERE"
$MERGED_SHA = "PASTE_MERGED_SHA_FULL_SHA_HERE"
if ($PRE_MERGE_BASE -eq "PASTE_PRE_MERGE_BASE_FULL_SHA_HERE" -or $MERGED_SHA -eq "PASTE_MERGED_SHA_FULL_SHA_HERE") { echo STOP }
else { Write-Host "[L0] PRE_MERGE_BASE=$PRE_MERGE_BASE MERGED_SHA=$MERGED_SHA" }
```

Record both shas here before [L1]:

- PRE_MERGE_BASE = `PASTE_PRE_MERGE_BASE_FULL_SHA_HERE`
- MERGED_SHA = `PASTE_MERGED_SHA_FULL_SHA_HERE`

### [L1] Stop the dev server, then require a clean tree

Stop the running web dev process for the main clone. Then:

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web
$dirty = git status --porcelain
if ($LASTEXITCODE -ne 0 -or -not [string]::IsNullOrEmpty($dirty)) { echo STOP } else { Write-Host "[L1] clean" }
```

If porcelain is not empty, STOP and preserve everything. No stash, no reset, no clean, no checkout.

### [L2] Fast-forward to the merged sha

```powershell
$MERGED_SHA = "PASTE_MERGED_SHA_FULL_SHA_HERE"
Set-Location D:\JetBrains\RiderProjects\magneto-web
git pull --ff-only
if ($LASTEXITCODE -ne 0) { echo STOP } else {
  $head = git rev-parse HEAD
  if ($head -ne $MERGED_SHA) { echo STOP } else {
    npm ci
    if ($LASTEXITCODE -ne 0) { echo STOP } else { npm run dev }
  }
}
```

### [L3] Card on localhost

Open `http://localhost:3000`. The card renders numbers. The TOPIC row may be fresh or not fresh. `15 min` and `1 h` show `refreshing…` and then refill. Grey `no power_w history yet (FastAPI 503)` is acceptable only when history is empty.

### Rollback

In a designated clean checkout (the main clone after its web process is stopped, or a fresh worktree):

```powershell
$PRE_MERGE_BASE = "PASTE_PRE_MERGE_BASE_FULL_SHA_HERE"
Set-Location D:\JetBrains\RiderProjects\magneto-web
$dirty = git status --porcelain
if ($LASTEXITCODE -ne 0 -or -not [string]::IsNullOrEmpty($dirty)) { echo STOP }
elseif ($PRE_MERGE_BASE -eq "PASTE_PRE_MERGE_BASE_FULL_SHA_HERE") { echo STOP }
else {
  git checkout --detach $PRE_MERGE_BASE
  if ($LASTEXITCODE -ne 0) { echo STOP } else {
    npm ci
    if ($LASTEXITCODE -ne 0) { echo STOP } else { npm run dev }
  }
}
```

Dirty means STOP and preserve. Do not stash, reset, or clean. A PR revert is Helder's decision only.

<!-- SHA256_6B_END -->

## Checksums

Paper r7 sha256 (given, not recomputed here): `153081d6155de01ee77b4b26f3a45d8b0858fddc4fdbdce325cb897ddf1b4d32`

The three checksums below are sha256 over UTF-8 bytes of this file. `6A` is the bytes between `<!-- SHA256_6A_BEGIN -->` and `<!-- SHA256_6A_END -->`, not including those marker lines. `6B` is the same for `SHA256_6B`. `FILE` is every byte from the start of the file up to but not including the line `## Checksums`.

SHA256_6A: 911031741756c8cfd42a1347104141cdc5a4852742f0f7b9bb6fbbb6fcb2a9e4
SHA256_6B: b017343789eb9bd0bc1846d95ea474c47d263749289d0ed31035de5658600e3c
SHA256_FILE: 2fe71929bd741d1eeb5454f65305f6469a4b98d8299cf760f6f97d04f452b4c9
