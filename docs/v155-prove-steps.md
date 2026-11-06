# v1.55 prove steps (Windows, PowerShell)

One block per paste. Each block is tagged with a [V]. On a failure the block prints STOP and does not continue. Do not put a real token in these blocks. The fake API listens on 127.0.0.1:8765 only and accepts only dummy-v155-not-a-token.

The clone is D:\JetBrains\RiderProjects\magneto-web. The LF test worktree is D:\JetBrains\RiderProjects\magneto-web-v155-test.

[V2] refuses an empty $PR_HEAD and refuses the paste sentinel. Before pasting [V2], set that variable to the full head sha shown on the GitHub pull request.

## [V1] Update the clone

```powershell
Set-Location D:\JetBrains\RiderProjects
if (Test-Path .\magneto-web\.git) {
  git -C magneto-web pull --ff-only
  Write-Host "[V1] head:"
  git -C magneto-web log --oneline -1
} else {
  echo STOP
}
```

## [V2] Pin the PR head and add an LF worktree

```powershell
$PR_HEAD = "PASTE_PR_HEAD_FULL_SHA_HERE"
if ([string]::IsNullOrWhiteSpace($PR_HEAD) -or $PR_HEAD -eq "PASTE_PR_HEAD_FULL_SHA_HERE") {
  echo STOP
} elseif (Test-Path D:\JetBrains\RiderProjects\magneto-web-v155-test) {
  echo STOP
} else {
  git -C D:\JetBrains\RiderProjects\magneto-web -c core.autocrlf=false -c core.eol=lf worktree add --detach D:\JetBrains\RiderProjects\magneto-web-v155-test $PR_HEAD
  if ($LASTEXITCODE -ne 0) {
    echo STOP
  } elseif (Test-Path D:\JetBrains\RiderProjects\magneto-web-v155-test\.env.local) {
    echo STOP
  } else {
    Write-Host "[V2] OK worktree at $PR_HEAD, no .env.local"
  }
}
```

## [V3] Install and run the new check

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v155-test
npm ci
if ($LASTEXITCODE -ne 0) {
  echo STOP
} else {
  node scripts/check-energy-cost.mjs
  if ($LASTEXITCODE -ne 0) { echo STOP } else { Write-Host "[V3] OK" }
}
```

## [V4] Window A — fake API on 127.0.0.1 only

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v155-test
$env:FAKE_MODE = "ok"
node scripts/fake-magneto-api-v155.mjs
```

## [V5] Window B — base-URL guard, then the dev server

The dummy token must never reach the live Pi. This block stops unless MAGNETO_API_BASE_URL is http://127.0.0.1:8765.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v155-test
$env:MAGNETO_API_BASE_URL = "http://127.0.0.1:8765"
$env:MAGNETO_API_TOKEN = "dummy-v155-not-a-token"
Write-Host "[V5] MAGNETO_API_BASE_URL=$env:MAGNETO_API_BASE_URL"
if ($env:MAGNETO_API_BASE_URL -ne "http://127.0.0.1:8765") {
  echo STOP
} else {
  npm run dev -- -p 3001
}
```

Open http://localhost:3001. The title reads v1.55. The Energy cost card shows the fixture totals. Unit prices render as 0.1638 / 0.2833. kWh matches the fixture string.

## [V6] P-scenes

Restart window A for each mode. Keep window B on 127.0.0.1:8765.

- P1 `ok`: totals match the fixture; the prices line shows `0.1638 €/kWh · 0.2833 €/day`; the caption includes `incl. today so far`.
- P2 `partial` / `missing`: muted note with M / P as in F9; the total equals the API `totals.total_eur`.
- P3 `schema2`: `energy cost: unsupported schema`.
- P4 `504`: red `energy cost unavailable (HTTP 504)`.
- P5 `401`: `unauthorized (check MAGNETO_API_TOKEN)`.
- P6 `slow` then stop the fake: `energy cost timeout` then `energy cost unreachable`.

## [V7] Window C — token cleared, still base-URL guarded

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v155-test
if (Test-Path .\.env.local) {
  echo STOP
} else {
  $env:MAGNETO_API_TOKEN = $null
  $env:MAGNETO_API_BASE_URL = "http://127.0.0.1:8765"
  Write-Host "[V7] MAGNETO_API_BASE_URL=$env:MAGNETO_API_BASE_URL"
  if ($env:MAGNETO_API_TOKEN) {
    echo STOP
  } elseif ($env:MAGNETO_API_BASE_URL -ne "http://127.0.0.1:8765") {
    echo STOP
  } else {
    Write-Host "[V7] token cleared, no .env.local"
    npm run dev -- -p 3001
  }
}
```

The card shows `MAGNETO_API_TOKEN is not set`. The fake logs no Bearer cost request (health may still appear if the page also fetches it).

## [V8] Leak check on the clone (real token)

Run this from the clone after `npm run build` there (port 3000 free), so `.next\static` exists. This block is the real-token regression scan. It keeps the empty-PREV guard. A STOP does not fall through into the token scan. `docs\shots` is scanned only when that directory exists. `$t` is never echoed and never placed in argv.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web
$PREV = (Get-Content "$env:TEMP\v155-prev.txt" -ErrorAction SilentlyContinue | Select-Object -First 1)
if ([string]::IsNullOrEmpty($PREV)) {
  $PREV = (git rev-parse HEAD).Trim()
  if ([string]::IsNullOrEmpty($PREV)) {
    echo STOP
  } else {
    Set-Content -Path "$env:TEMP\v155-prev.txt" -Value $PREV
    Write-Host "[V8] PREV saved"
  }
}
if (-not [string]::IsNullOrEmpty($PREV)) {
  $line = (Get-Content .env.local -ErrorAction SilentlyContinue | Where-Object { $_ -match '^\s*MAGNETO_API_TOKEN=' } | Select-Object -First 1)
  $t = "$(($line) -replace '^\s*MAGNETO_API_TOKEN=','' )".Trim('"',' ')
  if (-not $t -or $t -eq 'dummy-v155-not-a-token') {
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
    if (Test-Path D:\JetBrains\RiderProjects\magneto-web-v155-test) {
      $n2 = (Get-ChildItem D:\JetBrains\RiderProjects\magneto-web-v155-test -Recurse -File -ErrorAction SilentlyContinue | Where-Object { $_.FullName -notmatch '\\node_modules\\|\\\.next\\' } | Select-String -SimpleMatch -Pattern $t -List | Measure-Object).Count
      Remove-Variable t -ErrorAction SilentlyContinue
      Write-Host "[V8] files with token: static+shots=$n1 test-worktree=$n2"
    } else {
      Remove-Variable t -ErrorAction SilentlyContinue
      echo STOP
    }
  }
}
```

[V8] must print `static+shots=0 test-worktree=0`.

## [V8b] Dummy-env build of the test worktree

This builds the LF worktree at the PR head with the dummy token and the loopback base URL, then scans `magneto-web-v155-test\.next\static`. It does not read the clone's real token.

```powershell
Set-Location D:\JetBrains\RiderProjects\magneto-web-v155-test
$env:MAGNETO_API_BASE_URL = "http://127.0.0.1:8765"
$env:MAGNETO_API_TOKEN = "dummy-v155-not-a-token"
Write-Host "[V8b] MAGNETO_API_BASE_URL=$env:MAGNETO_API_BASE_URL"
if ($env:MAGNETO_API_BASE_URL -ne "http://127.0.0.1:8765") {
  echo STOP
} elseif ($env:MAGNETO_API_TOKEN -ne "dummy-v155-not-a-token") {
  echo STOP
} else {
  npm run build
  if ($LASTEXITCODE -ne 0) {
    echo STOP
  } else {
    $static = "D:\JetBrains\RiderProjects\magneto-web-v155-test\.next\static"
    if (-not (Test-Path $static)) {
      echo STOP
    } else {
      $nEnv = (Get-ChildItem $static -Recurse -File -ErrorAction SilentlyContinue | Select-String -Pattern 'process\.env\.MAGNETO|NEXT_PUBLIC' -List | Measure-Object).Count
      Write-Host "[V8b] process.env/NEXT_PUBLIC hits: $nEnv"
      if ($nEnv -ne 0) { echo STOP } else { Write-Host "[V8b] OK" }
    }
  }
}
```

[V8b] must print `process.env/NEXT_PUBLIC hits: 0`.

## [V9] Rollback (only if needed)

In the clone, `git checkout --detach 52828935`, then `npm ci`, then `npm run dev`. Or revert the pull request. Only Helder moves the worktree aside. If $PREV was saved in [V8], `git switch --detach $PREV` is the alternative restore.
