# herdr-team-kit

把 herdr 多代理團隊（Manager、claude-dev、reviewer、codex-reviewer 加上任務牆）搬到另一台 Mac 用的工具包。

**這是私人庫**：裡面有團隊看板、交接檔、截圖與個人專案規則，不要改成公開。

## 內容

| 路徑 | 內容 |
| --- | --- |
| `herdr.lock` | 鎖定的 herdr 版本與各平台 SHA-256（見「herdr 版本」） |
| `install-mods.ps1` | Windows 原生（PowerShell）只裝 Claude mods：handoff、usage-band、prompt-highlight（見「Windows 原生：只裝 Claude mods」） |
| `install.sh` | 新電腦執行一次：依 `herdr.lock` 安裝或檢查 herdr，裝 herdr-synapse 外掛、Claude／Codex 整合與 hook、claude-mods、任務牆、團隊範本 |
| `restore-team.sh` | 新電腦建好團隊後執行：帶入舊電腦的交接檔、artifacts、專案規則檔與舊看板紀錄 |
| `snapshot-team.sh` | 舊電腦執行：把最新的工具與團隊狀態複製進本庫（之後 commit、push） |
| `claude-mods/` | 任務牆（task-wall）、交接按鈕（handoff）、用量列、提示高亮；含 `herdr-team-new`、`herdr-team-up`、`herdr-idle-watch` |
| `herdr-synapse/templates/` | 團隊範本 `skis-team`（四個成員的角色、職責、排程） |
| `teams/<團隊>/` | 團隊快照：`herdr-synapse/`（看板、規則、成員文件、artifacts）、`CLAUDE.local.md`、`AGENTS.override.md`、`state/`（看板、工單、排程原始紀錄） |

## 新電腦怎麼用

前提：macOS，已安裝 python3、node 22.6 以上、git、Claude Code（`claude`，已登入）；要用 codex-reviewer 的話再裝 Codex（`codex`，已登入）。以上就足以把團隊建起來。

缺 git、python3、node（或 node 低於 22.6）、codex 時，`install.sh` 會先問你，同意就用 Homebrew 自動安裝（需要已安裝 [Homebrew](https://brew.sh)）；不同意就停下並說明缺什麼。codex 可以略過，只是 codex-reviewer 那一格會開不起來。herdr 不用自己裝：`install.sh` 會依 `herdr.lock` 從 GitHub 下載鎖定的版本（見「herdr 版本」）。Claude Code 需要登入，請依官方說明自行安裝。

（選配）只有要讓成員在這台電腦實際編譯、測試或開模擬器時，才需要另外裝 Flutter、Android SDK、Xcode；不裝不影響團隊運作。

全新的 Mac 先做這兩件事，否則第 1 步的 `git clone` 會失敗：
- 裝開發者工具：`xcode-select --install`（裝 Homebrew 時也會順便裝）。沒裝的話，第一次執行 `git` 會跳出安裝視窗。
- 登入 GitHub：這兩個庫都是私人庫，GitHub 不接受用密碼 clone。執行 `brew install gh && gh auth login`，問到「Authenticate Git with your GitHub credentials?」時選 Yes，之後 `git clone https://…` 就能用。

```sh
# 1. 取得工具包並安裝（可重複執行）
git clone https://github.com/st7833232/herdr-team-kit.git ~/GIT/herdr-team-kit
~/GIT/herdr-team-kit/install.sh

# 2. 取得專案
git clone https://github.com/st7833232/flutter_point_app.git ~/GIT/flutter_point_app

# 3. 建團隊：在「herdr 以外」的終端機執行，會開 herdr、建四個成員、例行排程、版面與任務牆
cd ~/GIT/flutter_point_app && herdr-team-up flutter_point_app

# 4. 團隊建好後（另一個終端機或 herdr 的 shell 窗格都可以），帶入舊電腦的資料（只需要跑一次）
~/GIT/herdr-team-kit/restore-team.sh flutter_point_app ~/GIT/flutter_point_app

# 5. 每個成員窗格開新對話（Claude 輸入 /clear，Codex 輸入 /new），再開場說「讀 <交接檔路徑> 接手」
```

- `install.sh` 會檢查 `~/.local/bin` 在不在 PATH。不在時會問你要不要寫入 `~/.zprofile`；寫入或手動加好之後，**要開新的終端機視窗再做第 3 步**，否則會出現 `command not found: herdr-team-up`。
- 第 5 步不能省：第 3 步建團隊時成員就已經啟動，讀到的是空白的規則檔；第 4 步才把舊電腦的 `CLAUDE.local.md`、`AGENTS.override.md` 放回去，正在跑的對話不會重讀。
- 第 4 步結束會列出每位成員的交接檔路徑。
- `restore-team.sh` 只需要跑一次。萬一重跑，artifacts 裡會被快照覆蓋的檔（例如新電腦上已更新的交接檔）會先備份成 `<檔名>.bak-<時間>`，腳本會列出來，要保留新電腦的版本就把備份改回原檔名。

herdr 重開後版面跑掉：`herdr-team-new --layout flutter_point_app`（任務牆會由外掛自動打開）。

## Windows 原生：只裝 Claude mods

Windows 原生不能跑整個團隊：herdr-synapse 不支援原生 Windows，見 `docs/plans/windows-and-herdr-pin.md`。不過交接按鈕（handoff）、用量列（usage-band）、提示高亮（prompt-highlight）這 3 個 Claude Code 外掛可以單獨安裝。任務牆（task-wall）依賴 herdr，所以不裝。

前提：
- 已安裝 Git for Windows、Claude Code，而且已經登入，在 PowerShell 能執行 `claude --version`。
- 已安裝 GitHub CLI 並登入：`winget install GitHub.cli`，再執行 `gh auth login`，問到「Authenticate Git with your GitHub credentials?」時選 Yes。這個 kit 是私人庫，不登入就不能 clone。

```powershell
git clone https://github.com/st7833232/herdr-team-kit.git $HOME\GIT\herdr-team-kit
cd $HOME\GIT\herdr-team-kit
powershell -ExecutionPolicy Bypass -File install-mods.ps1
```

- 會把 kit 的 `claude-mods` 複製到 `%USERPROFILE%\claude-mods`，不含 `.DS_Store`、`node_modules`。原本就有而且內容不同時，先備份成 `claude-mods.bak-<時間>`。
- 接著加入 marketplace `local-mods`，安裝 3 個外掛。已加入或已安裝的會略過，所以可以重跑。
- 找不到 `claude` 會直接停下。任一步失敗會列出原因和手動指令，最後以非 0 結束。
- 完成後要**完全關閉 Claude Code（所有視窗）再開**，外掛才會載入。
- `install-mods.ps1` 存成 UTF-8 with BOM＋CRLF，`.gitattributes` 讓它簽出時保持 CRLF。Windows PowerShell 5.1 遇到沒有 BOM 的檔案會用系統字碼頁讀取，中文訊息會變亂碼。

## herdr 版本

herdr 鎖定在 `herdr.lock` 的版本（目前 0.9.5）。原因是 herdr-synapse 只支援 herdr 0.8.2～0.9.x，herdr 自己升級可能讓團隊起不來。

- `install.sh` 會檢查 `~/.local/bin/herdr`：
  - 沒裝：從 GitHub release（`herdrdev/herdr`）下載這台電腦平台的檔案，核對 `herdr.lock` 裡的 SHA-256 後才安裝。不符就停下，不會安裝。
  - 版本相同：略過。
  - 版本不同：問你要不要換。同意就把舊檔備份成 `herdr.bak-<時間>` 再換；不同意就停下。
  - herdr 裝在別的地方（例如用 Homebrew 裝的）：停下，請先移除它（`brew uninstall herdr`），避免同時有兩個版本。
- `herdr.lock` 只接受正式版（x.y.z），版本超出 0.8.2～0.9.x 時 `install.sh` 會停下。
- 只想檢查或修正 herdr 版本：`~/GIT/herdr-team-kit/install.sh --herdr-only`。
- 換版後，已開著的 herdr 要重開才會用新版；完整執行 `install.sh` 會順便重裝 herdr 整合。
- **不要執行 `herdr update`**：它只會更新到最新版，不看 `herdr.lock`。
- 只管 herdr CLI，`~/.local/bin` 裡的 `herdr-app`、`herdr-core`（Herdr 桌面 App）不受影響。

**升級流程**（手動）：
1. 先在一台電腦測過新版 herdr 和 herdr-synapse、任務牆都正常。
2. 改 `herdr.lock` 的 `version`，以及 4 個 `sha256-…`。值用 `gh api repos/herdrdev/herdr/releases/tags/v<版本> --jq '.assets[] | "\(.name) \(.digest | ltrimstr("sha256:"))"'` 取得。
3. 提交、推送，各電腦拉下來後重跑 `install.sh`，回答同意換版。

## 舊電腦更新快照

```sh
~/GIT/herdr-team-kit/snapshot-team.sh flutter_point_app ~/GIT/flutter_point_app
cd ~/GIT/herdr-team-kit && git add -A && git commit -m "更新 flutter_point_app 快照" && git push
```

## 限制（請先知道）

- **對話不會搬過去**：Claude／Codex 的對話存在各自電腦，新電腦的成員是新 session，靠交接檔接手。
- **看板從新的開始**：舊看板、工單、排程紀錄放在專案的 `.herdr-synapse/<團隊>/artifacts/_previous-machine/`，只供查閱，不會接進新看板。
- **兩台不要同時跑同一個團隊**：兩邊看板會分歧。換到新電腦後，舊電腦請停掉例行排程（在 Claude 以外的終端機：`herdr-synapse schedule list --team <團隊>` 找到編號後移除）。
- **簽章 keystore 不在這裡**：Android 正式版簽章檔在原 Windows 電腦，需要時另外取得。
- `install.sh` 與 `restore-team.sh` 尚未在第二台電腦實際跑過，遇到錯誤請照訊息手動補做對應步驟。
