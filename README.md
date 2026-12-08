# herdr-team-kit

把 herdr 多代理團隊（Manager、claude-dev、reviewer、codex-reviewer 加上任務牆）搬到另一台 Mac 用的工具包。

**這是私人庫**：裡面有團隊看板、交接檔、截圖與個人專案規則，不要改成公開。

## 內容

| 路徑 | 內容 |
| --- | --- |
| `install.sh` | 新電腦執行一次：裝 herdr-synapse 外掛、Claude／Codex 整合與 hook、claude-mods、任務牆、團隊範本 |
| `restore-team.sh` | 新電腦建好團隊後執行：帶入舊電腦的交接檔、artifacts、專案規則檔與舊看板紀錄 |
| `snapshot-team.sh` | 舊電腦執行：把最新的工具與團隊狀態複製進本庫（之後 commit、push） |
| `claude-mods/` | 任務牆（task-wall）、交接按鈕（handoff）、用量列、提示高亮；含 `herdr-team-new`、`herdr-team-up`、`herdr-idle-watch` |
| `herdr-synapse/templates/` | 團隊範本 `skis-team`（四個成員的角色、職責、排程） |
| `teams/<團隊>/` | 團隊快照：`herdr-synapse/`（看板、規則、成員文件、artifacts）、`CLAUDE.local.md`、`AGENTS.override.md`、`state/`（看板、工單、排程原始紀錄） |

## 新電腦怎麼用

前提：macOS，已安裝 [herdr](https://herdr.dev)、python3、node 22.6 以上、git、Claude Code（`claude`，已登入）；要用 codex-reviewer 的話再裝 Codex（`codex`，已登入）。以上就足以把團隊建起來。

缺 git、python3、node（或 node 低於 22.6）、codex 時，`install.sh` 會先問你，同意就用 Homebrew 自動安裝（需要已安裝 [Homebrew](https://brew.sh)）；不同意就停下並說明缺什麼。codex 可以略過，只是 codex-reviewer 那一格會開不起來。herdr 與 Claude Code 需要登入，請依官方說明自行安裝。

（選配）只有要讓成員在這台電腦實際編譯、測試或開模擬器時，才需要另外裝 Flutter、Android SDK、Xcode；不裝不影響團隊運作。

```sh
# 1. 取得工具包並安裝（可重複執行）
git clone https://github.com/st7833232/herdr-team-kit.git ~/GIT/herdr-team-kit
~/GIT/herdr-team-kit/install.sh

# 2. 取得專案
git clone https://github.com/st7833232/flutter_point_app.git ~/GIT/flutter_point_app

# 3. 建團隊：在「herdr 以外」的終端機執行，會開 herdr、建四個成員、例行排程、版面與任務牆
cd ~/GIT/flutter_point_app && herdr-team-up flutter_point_app

# 4. 團隊建好後（另一個終端機或 herdr 的 shell 窗格都可以），帶入舊電腦的資料
~/GIT/herdr-team-kit/restore-team.sh flutter_point_app ~/GIT/flutter_point_app
```

第 4 步結束會列出每位成員的交接檔，在各成員窗格開場說「讀 <交接檔路徑> 接手」即可接續。

herdr 重開後版面跑掉：`herdr-team-new --layout flutter_point_app`（任務牆會由外掛自動打開）。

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
