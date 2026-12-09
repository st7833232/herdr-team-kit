diff --git a/README.md b/README.md
index cbba2ff..e110e68 100644
--- a/README.md
+++ b/README.md
@@ -9,6 +9,7 @@
 | 路徑 | 內容 |
 | --- | --- |
 | `herdr.lock` | 鎖定的 herdr 版本與各平台 SHA-256（見「herdr 版本」） |
+| `install-mods.ps1` | Windows 原生（PowerShell）只裝 Claude mods：handoff、usage-band、prompt-highlight（見「Windows 原生：只裝 Claude mods」） |
 | `install.sh` | 新電腦執行一次：依 `herdr.lock` 安裝或檢查 herdr，裝 herdr-synapse 外掛、Claude／Codex 整合與 hook、claude-mods、任務牆、團隊範本 |
 | `restore-team.sh` | 新電腦建好團隊後執行：帶入舊電腦的交接檔、artifacts、專案規則檔與舊看板紀錄 |
 | `snapshot-team.sh` | 舊電腦執行：把最新的工具與團隊狀態複製進本庫（之後 commit、push） |
@@ -52,6 +53,26 @@ cd ~/GIT/flutter_point_app && herdr-team-up flutter_point_app
 
 herdr 重開後版面跑掉：`herdr-team-new --layout flutter_point_app`（任務牆會由外掛自動打開）。
 
+## Windows 原生：只裝 Claude mods
+
+Windows 原生不能跑整個團隊：herdr-synapse 不支援原生 Windows，見 `docs/plans/windows-and-herdr-pin.md`。不過交接按鈕（handoff）、用量列（usage-band）、提示高亮（prompt-highlight）這 3 個 Claude Code 外掛可以單獨安裝。任務牆（task-wall）依賴 herdr，所以不裝。
+
+前提：
+- 已安裝 Git for Windows、Claude Code，而且已經登入，在 PowerShell 能執行 `claude --version`。
+- 已安裝 GitHub CLI 並登入：`winget install GitHub.cli`，再執行 `gh auth login`，問到「Authenticate Git with your GitHub credentials?」時選 Yes。這個 kit 是私人庫，不登入就不能 clone。
+
+```powershell
+git clone https://github.com/st7833232/herdr-team-kit.git $HOME\GIT\herdr-team-kit
+cd $HOME\GIT\herdr-team-kit
+powershell -ExecutionPolicy Bypass -File install-mods.ps1
+```
+
+- 會把 kit 的 `claude-mods` 複製到 `%USERPROFILE%\claude-mods`，不含 `.DS_Store`、`node_modules`。原本就有而且內容不同時，先備份成 `claude-mods.bak-<時間>`。
+- 接著加入 marketplace `local-mods`，安裝 3 個外掛。已加入或已安裝的會略過，所以可以重跑。
+- 找不到 `claude` 會直接停下。任一步失敗會列出原因和手動指令，最後以非 0 結束。
+- 完成後要**完全關閉 Claude Code（所有視窗）再開**，外掛才會載入。
+- `install-mods.ps1` 存成 UTF-8 with BOM＋CRLF，`.gitattributes` 讓它簽出時保持 CRLF。Windows PowerShell 5.1 遇到沒有 BOM 的檔案會用系統字碼頁讀取，中文訊息會變亂碼。
+
 ## herdr 版本
 
 herdr 鎖定在 `herdr.lock` 的版本（目前 0.9.5）。原因是 herdr-synapse 只支援 herdr 0.8.2～0.9.x，herdr 自己升級可能讓團隊起不來。
