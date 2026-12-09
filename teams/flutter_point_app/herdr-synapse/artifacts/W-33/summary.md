# W-33 摘要：herdr-team-kit 新增 Windows 原生 `install-mods.ps1`（只裝 Claude mods）

- 只改 `~/GIT/herdr-team-kit` 工作區，沒有提交：
  - 新增 `install-mods.ps1`、`.gitattributes`。
  - 修改 `README.md`（`diff-README.txt`）。
- `teams/` 和其他腳本都沒動。真實的 HOME、`~/.claude` 設定和外掛也都沒動。
- **沒有實測**：這台沒有 pwsh。是否下載免安裝版 pwsh 來測，Manager 在 #1509 轉問使用者，使用者同意後再補實測。

## `install-mods.ps1` 的行為
0. 用 `Get-Command claude` 找 Claude Code。找不到就印出明確原因，exit 1。也會確認 kit 的 `claude-mods\.claude-plugin` 存在。
1. 複製 `claude-mods` 到 `$HOME\claude-mods`：
   - 用相對路徑加 SHA256 比對，排除 `.DS_Store`、`node_modules`，和 `install.sh` 一致。
   - 內容相同就略過。
   - 原本就有但內容不同：先 `Move-Item` 成 `claude-mods.bak-<yyyyMMddHHmmss>`，再複製。
   - 複製失敗就印出原因和手動做法，exit 1，因為後面的步驟都依賴它。
2. 外掛：
   - `claude plugin marketplace list` 裡已經有 `local-mods` 就略過，沒有才執行 `claude plugin marketplace add $HOME\claude-mods`。
   - 3 個外掛 `handoff`、`usage-band`、`prompt-highlight` 依序處理：`claude plugin list` 裡已經有就略過，否則執行 `claude plugin install <名稱>@local-mods`。
   - 每一步失敗都記下 exit code 和手動指令，然後繼續做下一步。
   - 「已存在就略過」是為了重跑時不被誤判成失敗。
   - task-wall 不裝，印出原因：它依賴 herdr 和 herdr-synapse，herdr-synapse 不支援原生 Windows。
3. 結尾：
   - 有任何步驟失敗：列出失敗清單，exit 1。
   - 全部成功：提醒完全關閉 Claude Code（所有視窗）再開。

## 編碼選擇：UTF-8 with BOM＋CRLF
- Windows PowerShell 5.1 讀沒有 BOM 的 `.ps1` 時，會用系統 ANSI 字碼頁（繁中是 950）解讀，UTF-8 的中文訊息會變亂碼。加了 BOM，5.1 和 7 都會用 UTF-8 讀。
- CRLF 是 Windows 的慣例，記事本等編輯器都能正常處理。
- `.gitattributes` 設 `*.ps1 text eol=crlf`：repo 內存 LF，簽出時一律是 CRLF，不受 `core.autocrlf` 影響。BOM 是檔案內容的一部分，git 會保留。

## README
新增「Windows 原生：只裝 Claude mods」一節：
- 前提：Git for Windows、Claude Code 已登入、`winget install GitHub.cli` 加 `gh auth login`（私人庫）。
- clone 和執行：`powershell -ExecutionPolicy Bypass -File install-mods.ps1`。
- 行為、重跑、重開 Claude Code、編碼說明。
- 「內容」表格也加上這個檔。

## 驗證（只到語法層級；`static-check.txt`，檢查器是 `ps1check.py`）
- BOM：有。CRLF：全部 104 行都是。
- 括號和字串配對：正常（會略過註解、`<# #>` 和字串）。
- PowerShell 7 才有的語法：沒有。檢查了 `??`、`?.`、`&&`／`||`、三元運算子、`-Parallel`、`$PSStyle`、3 個參數以上的 `Join-Path`（5.1 只收 2 個）。
- 變數緊鄰中文：沒有，需要的地方都寫成 `${var}`。
- 檢查器的反證：故意寫了含 `??`、`&&`、3 個參數 `Join-Path` 的檔案，3 項都抓到（`static-check-negative.txt`）。
- 人工確認 5.1 相容：用到的 cmdlet（`Get-FileHash`、`Get-ChildItem -File`、`Resolve-Path`、`Move-Item`、`Copy-Item -LiteralPath`）和 `$PSScriptRoot` 在 5.1 都有。原生指令沒有把 stderr 用 `2>&1` 導進 PowerShell，避開 5.1 會把 stderr 當成錯誤物件的問題。
- `git check-attr eol -- install-mods.ps1` 的結果是 `crlf`。

## 未驗證
- **沒有實際執行**：沒有 pwsh，也沒有 Windows。工單要求的 4 種情況（成功、找不到 claude、外掛失敗、重跑備份）都沒測。使用者同意下載免安裝 pwsh 後，用假 HOME 和假 claude 補測；即使如此仍驗不到 Windows PowerShell 5.1 本身。
- 用文字比對判斷 `claude plugin marketplace list` 和 `claude plugin list` 的結果，是依這台 Mac 上 Claude Code 的輸出格式寫的；Windows 版的輸出是否相同未驗證。
- 舊版 conhost 加 5.1 時，`✓ ⚠ ✗` 和中文在主控台上能不能正確顯示未驗證。檔案本身的編碼正確，主控台字型和字碼頁可能影響顯示。
