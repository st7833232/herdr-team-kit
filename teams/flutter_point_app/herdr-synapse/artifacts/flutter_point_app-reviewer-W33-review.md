# W-33 驗收：install-mods.ps1、.gitattributes、README 的 Windows 段落（只做靜態審查）

- 結論：**靜態審查通過**。沒有實際執行：本機沒有 pwsh，使用者也不同意下載，所以只做靜態審查。
- 範圍：herdr-team-kit 工作區只有 3 處變動：`M README.md`、`?? .gitattributes`、`?? install-mods.ps1`。
  - `git diff teams` 是空的，因為 teams 已在 `1fa5717` 提交過。
  - 其他腳本都沒動，也沒有提交。

## 編碼（實際檢查位元組）
- 檔頭是 `EF BB BF`（有 UTF-8 BOM）。
- 104 行全部以 CRLF 結尾，沒有只用 LF 的行。
- `.gitattributes` 只有一條規則：`*.ps1 text eol=crlf`（另一行是註解）。
  - `git check-attr -a` 對 `install.sh`、`README.md`、`herdr.lock`、`herdr-team-up` 都沒有屬性，所以不影響其他檔案。
  - repo 裡原本沒有任何 `.ps1`。
  - 加了 `.gitattributes` 之後，`git status` 沒有讓既有檔案變成已修改。
- 選擇理由正確：Windows PowerShell 5.1 讀沒有 BOM 的檔案時，會用 ANSI 字碼頁解讀。

## 邏輯（逐行看，`install-mods.ps1`）

| 項目 | 結果 | 位置 |
| --- | --- | --- |
| 找不到 claude | `Get-Command claude -ErrorAction SilentlyContinue`；找不到就印明確原因並 `exit 1` | :41-45 |
| 不在 kit 裡執行 | 檢查 `claude-mods\.claude-plugin`，找不到就 `exit 1` | :47-50 |
| SHA256 比對與備份 | 用「相對路徑→雜湊」比對，排除 `.DS_Store`、`node_modules`。相同就略過；不同就 `Move-Item` 成 `.bak-<時間>` 再複製；複製失敗印手動做法並 `exit 1` | :21-38、:53-75 |
| `"$Dst.bak-…"` 的展開 | PowerShell 在雙引號字串裡只展開 `$Dst`，`.bak` 照字面保留，結果正確 | :60 |
| 已存在就略過 | marketplace 用 regex `(?m)^\s*\S*\s*local-mods\s*$` 判斷；外掛用 `Contains("<名稱>@local-mods")` 判斷 | :79-90 |
| 失敗 | 記下失敗後繼續做下一步，最後列出清單並 `exit 1` | :18、:85、:93、:98-102 |
| task-wall | 不裝，印出原因 | :95 |
| 結尾 | 提醒完全關閉 Claude Code 再開 | :103 |

- **輸出格式核對**：我在這台 Mac 實際跑了唯讀的 `claude plugin marketplace list`，`local-mods` 那一行是 `  ❯ local-mods`，上面的 regex 用 Python 驗證命中的就是這一行。`claude plugin list` 的格式是 `❯ handoff@local-mods`，`Contains` 能命中。
- 在 Windows 上，`Out-String` 產生的換行是 CRLF。regex 的 `\s*` 會吃掉 `\r`，所以 `$` 仍然能比對到。
- 5.1 在解碼原生程式的輸出時，`❯` 可能變成亂碼，但亂碼一樣是非空白字元，`\S*` 仍然吃得下；而 `local-mods` 是純 ASCII，比對不受影響。

## PowerShell 5.1 相容性
- 沒有 PowerShell 7 才有的語法：`??`、`?.`、`&&`、`||`、三元運算子、`-Parallel` 都沒用到，`Join-Path` 都只用 2 個參數。
- 用到的 cmdlet 在 5.1 都有：`Get-ChildItem -File`（3.0 起就有）、`Get-FileHash`、`Resolve-Path`、`Move-Item`、`Copy-Item -LiteralPath`，以及 `$PSScriptRoot`、`#Requires -Version 5.1`。
- **變數名稱緊鄰中文**：PowerShell 的變數名稱可以包含中文字，所以 `"$x中文"` 會被當成一個叫 `x中文` 的變數，會出錯。我逐一看過，每處都用空白、`${}`、`$()` 或引號隔開。
- 原生程式的 stderr 沒有用 `2>&1` 導進 PowerShell，避開了 5.1 會把 stderr 當成錯誤記錄的問題。

## README
- `winget install GitHub.cli` 的套件 ID 正確。
- `gh auth login` 後選擇「Authenticate Git」，clone 私人庫就能用。
- `git clone … $HOME\GIT\herdr-team-kit` 會自動建立中間的資料夾。
- `cd` 之後執行 `powershell -ExecutionPolicy Bypass -File install-mods.ps1`：腳本用 `$PSScriptRoot` 定位，不依賴目前所在的資料夾。
- 「內容」表格和段落描述都和腳本行為一致。

## 未驗證
- 沒有在任何 PowerShell（5.1 或 7）實際執行過。dev 的 W-33 summary 列的 4 種情況（成功、找不到 claude、外掛失敗、重跑備份）都沒測。
- Windows 版 Claude Code 的 `plugin list` 和 `marketplace list` 輸出格式是否和 Mac 相同。
- 公司電腦如果用群組原則強制 `AllSigned`，`-ExecutionPolicy Bypass` 會無效。
- npm 版 Claude 在 Windows 會以 `claude.ps1` 或 `claude.cmd` 的形式存在，這時 `$LASTEXITCODE` 的行為沒測。原生安裝版是 `claude.exe`，沒有這個問題。
- 舊版 conhost 顯示 `✓ ⚠ ✗` 符號的情形。
