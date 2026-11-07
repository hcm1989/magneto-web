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

[V8b] must print `process.env/NEXT_PUBLIC/dummy hits: 0`. Then paste [V8].

## [V8] Token leak scan

Paste this after [V8b], once `magneto-web-v159-test\.next\static` exists. This block reads the token in-process from the clone's `.env.local` and matches it as a literal. It prints counts only: never the token and never a matching line. The token is not placed in argv, a temp file, or an environment variable, and this block does not contact a host. `.git`, `node_modules`, and the build caches `.next`, `out`, and `coverage` are skipped while walking the source tree and the test tree. The test worktree's built static output is scanned on its own. The tracked `.env.example` is expected, and so is the clone's token-source `.env.local`. Any other `.env` or `.env.*` file in the test tree or the source clone stops the block before file contents are read. An empty static file list stops the block, and PASS is not reachable in that case. A reparse point or an access error stops the block. PASS is printed only when both counts are 0.

```powershell
$nStatic = 0
$nTrees = 0
$ok = $false
$t = $null
$line = $null
try {
  $sourceRoot = 'D:\JetBrains\RiderProjects\magneto-web'
  $envLeaf = 'D:\JetBrains\RiderProjects\magneto-web\.env.local'
  $testRoot = 'D:\JetBrains\RiderProjects\magneto-web-v159-test'
  $staticRoot = 'D:\JetBrains\RiderProjects\magneto-web-v159-test\.next\static'
  Set-Location -LiteralPath $sourceRoot -ErrorAction Stop
  if (-not (Test-Path -LiteralPath $envLeaf -PathType Leaf)) {
    echo STOP
  } else {
    if (-not (Test-Path -LiteralPath $testRoot -PathType Container)) {
      echo STOP
    } else {
      if (-not (Test-Path -LiteralPath $staticRoot -PathType Container)) {
        echo STOP
      } else {
        $leafItem = Get-Item -LiteralPath $envLeaf -Force -ErrorAction Stop
        $testItem = Get-Item -LiteralPath $testRoot -Force -ErrorAction Stop
        $staticItem = Get-Item -LiteralPath $staticRoot -Force -ErrorAction Stop
        $rootReparse = (($leafItem.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) -or (($testItem.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) -or (($staticItem.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0)
        if ($rootReparse) {
          echo STOP
        } else {
          function Get-TreeFiles {
            param([string]$Root, [string[]]$Skip, [bool]$FlagEnv, [string]$AllowLeaf = '')
            $files = New-Object System.Collections.Generic.List[string]
            $reparse = $false
            $envBad = $false
            $stack = New-Object System.Collections.Generic.Stack[string]
            $stack.Push($Root)
            while (($stack.Count -gt 0) -and (-not $reparse) -and (-not $envBad)) {
              $dir = $stack.Pop()
              $children = @(Get-ChildItem -LiteralPath $dir -Force -ErrorAction Stop)
              foreach ($c in $children) {
                $isReparse = (($c.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0)
                if ($isReparse) {
                  $reparse = $true
                  break
                }
                $skipDir = $false
                if ($c.PSIsContainer) {
                  foreach ($s in $Skip) {
                    if ($c.Name -eq $s) { $skipDir = $true }
                  }
                }
                if ($skipDir) {
                  continue
                }
                $badEnv = $false
                if ($FlagEnv) {
                  $allowed = $false
                  if (-not [string]::IsNullOrEmpty($AllowLeaf)) {
                    $childFull = [System.IO.Path]::GetFullPath($c.FullName)
                    $allowFull = [System.IO.Path]::GetFullPath($AllowLeaf)
                    if ([string]::Equals($childFull, $allowFull, [System.StringComparison]::OrdinalIgnoreCase)) {
                      $allowed = $true
                    }
                  }
                  if (-not $allowed) {
                    if ($c.Name -eq '.env') { $badEnv = $true }
                    if (($c.Name -like '.env.*') -and ($c.Name -ne '.env.example')) { $badEnv = $true }
                  }
                }
                if ($badEnv) {
                  $envBad = $true
                  break
                }
                if ($c.PSIsContainer) {
                  $stack.Push($c.FullName)
                } else {
                  $files.Add($c.FullName)
                }
              }
            }
            return [pscustomobject]@{ Files = $files; Reparse = $reparse; EnvBad = $envBad }
          }
          $skip = @('.git', 'node_modules', '.next', 'out', 'coverage')
          $pre = Get-TreeFiles -Root $testRoot -Skip $skip -FlagEnv $true
          if ($pre.Reparse -or $pre.EnvBad) {
            echo STOP
          } else {
            $srcPre = Get-TreeFiles -Root $sourceRoot -Skip $skip -FlagEnv $true -AllowLeaf $envLeaf
            if ($srcPre.Reparse -or $srcPre.EnvBad) {
              echo STOP
            } else {
            $all = @(Get-Content -LiteralPath $envLeaf -ErrorAction Stop)
            $line = $null
            foreach ($one in $all) {
              if (($null -eq $line) -and ($one -match '^\s*MAGNETO_API_TOKEN\s*=')) {
                $line = [string]$one
              }
            }
            if ([string]::IsNullOrWhiteSpace([string]$line)) {
              echo STOP
            } else {
              $t = ([string]$line -replace '^\s*MAGNETO_API_TOKEN\s*=\s*', '').Trim()
              if ($t.Length -ge 2) {
                $q = $t.Substring(0, 1)
                if ((($q -eq '"') -or ($q -eq "'")) -and ($t.Substring($t.Length - 1, 1) -eq $q)) {
                  $t = $t.Substring(1, $t.Length - 2).Trim()
                }
              }
              if ([string]::IsNullOrWhiteSpace($t)) {
                echo STOP
              } else {
                $staticScan = Get-TreeFiles -Root $staticRoot -Skip @() -FlagEnv $false
                if ($staticScan.Reparse) {
                  echo STOP
                } else {
                  if ($staticScan.Files.Count -eq 0) {
                    echo STOP
                  } else {
                  $srcScan = Get-TreeFiles -Root $sourceRoot -Skip $skip -FlagEnv $false
                  if ($srcScan.Reparse) {
                    echo STOP
                  } else {
                    $testScan = Get-TreeFiles -Root $testRoot -Skip $skip -FlagEnv $false
                    if ($testScan.Reparse) {
                      echo STOP
                    } else {
                      $envFull = [System.IO.Path]::GetFullPath($envLeaf)
                      $staticPaths = New-Object System.Collections.Generic.List[string]
                      foreach ($p in $staticScan.Files) { $staticPaths.Add($p) }
                      $treePaths = New-Object System.Collections.Generic.List[string]
                      foreach ($p in $srcScan.Files) {
                        $full = [System.IO.Path]::GetFullPath($p)
                        if (-not [string]::Equals($full, $envFull, [System.StringComparison]::OrdinalIgnoreCase)) {
                          $treePaths.Add($p)
                        }
                      }
                      foreach ($p in $testScan.Files) { $treePaths.Add($p) }
                      $nStatic = @(Select-String -LiteralPath ([string[]]$staticPaths.ToArray()) -SimpleMatch -Pattern $t -List -ErrorAction Stop).Count
                      if ($treePaths.Count -gt 0) {
                        $nTrees = @(Select-String -LiteralPath ([string[]]$treePaths.ToArray()) -SimpleMatch -Pattern $t -List -ErrorAction Stop).Count
                      } else {
                        $nTrees = 0
                      }
                      Write-Host ('[V8] static=' + $nStatic + ' trees=' + $nTrees)
                      if (($nStatic -eq 0) -and ($nTrees -eq 0)) {
                        $ok = $true
                      } else {
                        echo STOP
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
      }
    }
  }
} catch {
  Write-Host '[V8] STOP'
  echo STOP
} finally {
  $t = $null
  $line = $null
  $all = $null
  $one = $null
  Remove-Variable -Name t, line, all, one -ErrorAction SilentlyContinue
}
if ($ok) {
  Write-Host ('[V8] PASS static=' + $nStatic + ' trees=' + $nTrees)
}
```

[V8] must print `[V8] PASS static=0 trees=0`.

## [V9] Rollback (only if needed)

In the clone, `git checkout --detach c9728f6b546a0276f5d2ea75ed631ca72818c13f`, then `npm ci`, then `npm run dev`. Or revert the pull request. Only Helder moves the worktree aside.
