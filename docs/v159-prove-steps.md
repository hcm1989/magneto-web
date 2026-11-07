# v1.59 prove steps (Windows, PowerShell)

One block per paste. Each block is tagged with a [V]. On a failure the block prints STOP and does not continue. Do not put a real token in these blocks. The fake API listens on 127.0.0.1:8765 only and accepts only dummy-v159-not-a-token. These blocks never write .env or .env.local and never print their contents.

The clone is D:\JetBrains\RiderProjects\magneto-web. The LF test worktree is D:\JetBrains\RiderProjects\magneto-web-v159-test.

Before pasting [V2], set that variable to the full head sha shown on the GitHub pull request. The paste sentinel is refused.

A populated 200 and an empty-history 503 are both valid card outcomes. Do not require disconnects above zero.

## [V1] Update the clone

```powershell
Set-Location D:\JetBrains\RiderProjects
if (Test-Path .\magneto-web\.git) {
  git -C magneto-web pull --ff-only
  if ($LASTEXITCODE -ne 0) {
    echo STOP
  } else {
    Write-Host "[V1] head:"
    git -C magneto-web log --oneline -1
  }
} else {
  echo STOP
}
```

## [V2] Pin the PR head and add an LF worktree

```powershell
$PR_HEAD = "PASTE_PR_HEAD_FULL_SHA_HERE"
if ([string]::IsNullOrWhiteSpace($PR_HEAD) -or $PR_HEAD -eq "PASTE_PR_HEAD_FULL_SHA_HERE") {
  echo STOP
} elseif (Test-Path D:\JetBrains\RiderProjects\magneto-web-v159-test) {
  echo STOP
} else {
  git -C D:\JetBrains\RiderProjects\magneto-web -c core.autocrlf=false -c core.eol=lf worktree add --detach D:\JetBrains\RiderProjects\magneto-web-v159-test $PR_HEAD
  if ($LASTEXITCODE -ne 0) {
    echo STOP
  } elseif (Test-Path D:\JetBrains\RiderProjects\magneto-web-v159-test\.env.local) {
    echo STOP
  } elseif (Test-Path D:\JetBrains\RiderProjects\magneto-web-v159-test\.env) {
    echo STOP
  } else {
    Write-Host "[V2] OK worktree at $PR_HEAD, no .env.local"
  }
}
```

## [V3] Install in the test worktree

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v159-test
npm ci
if ($LASTEXITCODE -ne 0) {
  echo STOP
} else {
  Write-Host "[V3] OK"
}
```

## [V4] Behaviour check, 8/8

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v159-test
node scripts/check-continuity-card.mjs
if ($LASTEXITCODE -ne 0) {
  echo STOP
} else {
  Write-Host "[V4] OK"
}
```

[V4] must print `check-continuity-card: 8/8 PASS`.

## [V5] Window A — fake API on 127.0.0.1 only

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v159-test
$env:FAKE_MODE = "ok"
node scripts/fake-magneto-api-v159.mjs
```

Leave this window running. For the empty-history card, stop it and start again with `$env:FAKE_MODE = "503"`.

## [V5] Window B — base-URL guard, then the dev server

The dummy token must never reach the live Pi. This block stops unless MAGNETO_API_BASE_URL is http://127.0.0.1:8765.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v159-test
$env:MAGNETO_API_BASE_URL = "http://127.0.0.1:8765"
$env:MAGNETO_API_TOKEN = "dummy-v159-not-a-token"
Write-Host "[V5] MAGNETO_API_BASE_URL=$env:MAGNETO_API_BASE_URL"
if ($env:MAGNETO_API_BASE_URL -ne "http://127.0.0.1:8765") {
  echo STOP
} elseif ($env:MAGNETO_API_BASE_URL -match "192\.168\.68\.109") {
  echo STOP
} elseif ($env:MAGNETO_API_TOKEN -ne "dummy-v159-not-a-token") {
  echo STOP
} else {
  npm run dev -- -p 3001
}
```

## [V6] Card outcomes

Open http://127.0.0.1:3001. With FAKE_MODE ok, the Mystique continuity card shows coverage, disconnects, the API-side label, and the source line `magneto-api live receive of power_w`. The caption says receive continuity, not Mystique uptime. With FAKE_MODE 503, the card shows `no power_w history yet (FastAPI 503)` in grey. Either outcome is valid. Do not require disconnects above zero.

This block talks only to the fake on 127.0.0.1. A 200 with the source line, or a 503, both pass.

```powershell
if ($env:MAGNETO_API_BASE_URL -ne "http://127.0.0.1:8765") {
  echo STOP
} else {
  try {
    $resp = Invoke-WebRequest -Uri "http://127.0.0.1:8765/telemetry/mystique/power/continuity?window_s=3600" -Headers @{ Authorization = "Bearer dummy-v159-not-a-token" } -UseBasicParsing
    if ($resp.StatusCode -eq 200 -and $resp.Content -match "magneto-api live receive of power_w") {
      Write-Host "[V6] fake 200, source present"
    } else {
      echo STOP
    }
  } catch {
    $code = 0
    if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode }
    if ($code -eq 503) {
      Write-Host "[V6] fake 503 is a valid empty-history outcome"
    } else {
      echo STOP
    }
  }
}
```

## [V7] Title

```powershell
try {
  $page = Invoke-WebRequest -Uri "http://127.0.0.1:3001" -UseBasicParsing
  if ($page.Content -match "Magneto — v1.59") {
    Write-Host "[V7] title v1.59"
  } else {
    echo STOP
  }
} catch {
  echo STOP
}
```

## [V8] Token leak scan

Run this from the clone. It does not write .env or .env.local. It does not print their contents. `$t` is never echoed and never placed in argv. A missing real token stops this block without scanning. The test worktree scan skips node_modules and .next.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web
if (Test-Path .\.env.local) {
  $line = (Get-Content .env.local -ErrorAction SilentlyContinue | Where-Object { $_ -match '^\s*MAGNETO_API_TOKEN=' } | Select-Object -First 1)
  $t = "$(($line) -replace '^\s*MAGNETO_API_TOKEN=','' )".Trim('"',' ')
  if (-not $t -or $t -eq "dummy-v159-not-a-token") {
    Remove-Variable t -ErrorAction SilentlyContinue
    Write-Host "[V8] STOP: real token not found in .env.local, scan not run"
    echo STOP
  } else {
    $shotFiles = @()
    if (Test-Path .next\static) {
      $shotFiles += @(Get-ChildItem .next\static -Recurse -File -ErrorAction SilentlyContinue)
    }
    if (Test-Path docs\shots) {
      $shotFiles += @(Get-ChildItem docs\shots -Recurse -File -ErrorAction SilentlyContinue)
    }
    if ($shotFiles.Count -gt 0) {
      $n1 = ($shotFiles | Select-String -SimpleMatch -Pattern $t -List | Measure-Object).Count
    } else {
      $n1 = 0
    }
    if (Test-Path D:\JetBrains\RiderProjects\magneto-web-v159-test) {
      $n2 = (Get-ChildItem D:\JetBrains\RiderProjects\magneto-web-v159-test -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.FullName -notmatch '\\node_modules\\|\\\.next\\' } | Select-String -SimpleMatch -Pattern $t -List | Measure-Object).Count
      Remove-Variable t -ErrorAction SilentlyContinue
      Write-Host "[V8] files with token: static+shots=$n1 test-worktree=$n2"
    } else {
      Remove-Variable t -ErrorAction SilentlyContinue
      echo STOP
    }
  }
} else {
  echo STOP
}
```

[V8] must print `static+shots=0 test-worktree=0`.

## [V8b] Dummy-env build of the test worktree

This builds the LF worktree with the dummy token and the loopback base URL, then scans magneto-web-v159-test\.next\static. It does not read the clone's real token.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v159-test
$env:MAGNETO_API_BASE_URL = "http://127.0.0.1:8765"
$env:MAGNETO_API_TOKEN = "dummy-v159-not-a-token"
Write-Host "[V8b] MAGNETO_API_BASE_URL=$env:MAGNETO_API_BASE_URL"
if ($env:MAGNETO_API_BASE_URL -ne "http://127.0.0.1:8765") {
  echo STOP
} elseif ($env:MAGNETO_API_TOKEN -ne "dummy-v159-not-a-token") {
  echo STOP
} else {
  npm run build
  if ($LASTEXITCODE -ne 0) {
    echo STOP
  } else {
    $static = "D:\JetBrains\RiderProjects\magneto-web-v159-test\.next\static"
    if (-not (Test-Path $static)) {
      echo STOP
    } else {
      $nEnv = (Get-ChildItem $static -Recurse -File -ErrorAction SilentlyContinue | Select-String -Pattern 'process\.env\.MAGNETO|NEXT_PUBLIC|dummy-v159-not-a-token' -List | Measure-Object).Count
      Write-Host "[V8b] process.env/NEXT_PUBLIC/dummy hits: $nEnv"
      if ($nEnv -ne 0) { echo STOP } else { Write-Host "[V8b] OK" }
    }
  }
}
```

[V8b] must print `process.env/NEXT_PUBLIC/dummy hits: 0`.

## [V9] Rollback (only if needed)

In the clone, `git checkout --detach c9728f6b546a0276f5d2ea75ed631ca72818c13f`, then `npm ci`, then `npm run dev`. Or revert the pull request. Only Helder moves the worktree aside.
