#Requires -Version 5.1
<#
  Windows 原生（PowerShell）只安裝 Claude mods：handoff、usage-band、prompt-highlight。
  不裝 herdr、herdr-synapse 與任務牆（task-wall 依賴 herdr-synapse，它不支援原生 Windows）。
  執行：powershell -ExecutionPolicy Bypass -File install-mods.ps1
  可重複執行：既有且內容不同的 ~\claude-mods 會先備份成 claude-mods.bak-<時間>。
  編碼：UTF-8 with BOM＋CRLF；Windows PowerShell 5.1 沒有 BOM 時會用系統字碼頁讀檔，中文會變亂碼。
#>
$Kit = $PSScriptRoot
$Src = Join-Path $Kit 'claude-mods'
$Dst = Join-Path $HOME 'claude-mods'
$Exclude = @('.DS_Store', 'node_modules')
$Plugins = @('handoff', 'usage-band', 'prompt-highlight')
$Failed = New-Object System.Collections.Generic.List[string]

function Write-Ok([string]$m)   { Write-Host "  ✓ $m" }
function Write-Warn([string]$m) { Write-Host "  ⚠ $m" -ForegroundColor Yellow }
function Write-Fail([string]$m) { Write-Host "  ✗ $m" -ForegroundColor Red; $script:Failed.Add($m) }

# 相對路徑 → SHA256；排除 .DS_Store 與 node_modules（和 install.sh、snapshot-team.sh 一致）
function Get-ModFiles([string]$Root) {
  $map = @{}
  if (-not (Test-Path -LiteralPath $Root)) { return $map }
  $full = (Resolve-Path -LiteralPath $Root).Path.TrimEnd('\', '/')
  foreach ($f in Get-ChildItem -LiteralPath $Root -Recurse -Force -File) {
    $rel = $f.FullName.Substring($full.Length + 1)
    $skip = $false
    foreach ($part in ($rel -split '[\\/]')) { if ($Exclude -contains $part) { $skip = $true } }
    if (-not $skip) { $map[$rel] = (Get-FileHash -LiteralPath $f.FullName -Algorithm SHA256).Hash }
  }
  return $map
}

function Test-SameFiles($a, $b) {
  if ($a.Count -ne $b.Count) { return $false }
  foreach ($k in $a.Keys) { if (-not $b.ContainsKey($k) -or $b[$k] -ne $a[$k]) { return $false } }
  return $true
}

Write-Host '== 0 檢查 Claude Code'
$claude = Get-Command claude -ErrorAction SilentlyContinue
if (-not $claude) {
  Write-Host '  ✗ 找不到 claude 指令（Claude Code）。請先依官方說明安裝並登入，開新的 PowerShell 視窗確認 claude --version 可以執行後再重跑。' -ForegroundColor Red
  exit 1
}
Write-Ok "claude：$($claude.Source)"
if (-not (Test-Path -LiteralPath (Join-Path $Src '.claude-plugin'))) {
  Write-Host "  ✗ 找不到 ${Src}\.claude-plugin，請在 herdr-team-kit 資料夾裡執行這支腳本" -ForegroundColor Red
  exit 1
}

Write-Host '== 1 複製 claude-mods'
try {
  $srcFiles = Get-ModFiles $Src
  if (Test-Path -LiteralPath $Dst) {
    if (Test-SameFiles $srcFiles (Get-ModFiles $Dst)) {
      Write-Ok "$Dst 已和 kit 相同，略過複製"
      $srcFiles = @{}
    } else {
      $bak = "$Dst.bak-$(Get-Date -Format yyyyMMddHHmmss)"
      Move-Item -LiteralPath $Dst -Destination $bak -ErrorAction Stop
      Write-Warn "既有的 $Dst 和 kit 不同，已備份到 $bak"
    }
  }
  foreach ($rel in $srcFiles.Keys) {
    $to = Join-Path $Dst $rel
    New-Item -ItemType Directory -Force -Path (Split-Path -Parent $to) -ErrorAction Stop | Out-Null
    Copy-Item -LiteralPath (Join-Path $Src $rel) -Destination $to -Force -ErrorAction Stop
  }
  if ($srcFiles.Count -gt 0) { Write-Ok "已複製 $($srcFiles.Count) 個檔案到 $Dst" }
} catch {
  Write-Host "  ✗ 複製 claude-mods 失敗：$($_.Exception.Message)" -ForegroundColor Red
  Write-Host "    請手動把 ${Src} 複製到 ${Dst}（不含 node_modules），再重跑本腳本"
  exit 1
}

Write-Host '== 2 Claude 外掛'
# 已加入或已安裝就略過，重跑時不會因為「已存在」被當成失敗
$market = (& claude plugin marketplace list | Out-String)
if ($market -match '(?m)^\s*\S*\s*local-mods\s*$') {
  Write-Ok 'marketplace local-mods 已加入，略過'
} else {
  & claude plugin marketplace add $Dst | Out-Host
  if ($LASTEXITCODE -eq 0) { Write-Ok "marketplace local-mods → $Dst" }
  else { Write-Fail "加入 marketplace 失敗（exit ${LASTEXITCODE}），請手動：claude plugin marketplace add `"$Dst`"" }
}
$installed = (& claude plugin list | Out-String)
foreach ($p in $Plugins) {
  $id = "$p@local-mods"
  if ($installed.Contains($id)) { Write-Ok "$id 已安裝，略過"; continue }
  & claude plugin install $id | Out-Host
  if ($LASTEXITCODE -eq 0) { Write-Ok "Claude 外掛 $id" }
  else { Write-Fail "Claude 外掛 $id 安裝失敗（exit ${LASTEXITCODE}），請手動：claude plugin install $id" }
}
Write-Warn '略過 task-wall：它依賴 herdr 與 herdr-synapse，herdr-synapse 不支援原生 Windows（見 docs/plans/windows-and-herdr-pin.md）'

Write-Host ''
if ($Failed.Count -gt 0) {
  Write-Host "有 $($Failed.Count) 個步驟失敗，請照上面的手動指令補做後重跑：" -ForegroundColor Red
  foreach ($m in $Failed) { Write-Host "  - $m" }
  exit 1
}
Write-Host '完成。請完全關閉 Claude Code（所有視窗）再重新開啟，外掛才會載入。'
exit 0
