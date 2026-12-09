# W-27 摘要：修 herdr-team-kit 審查問題 H1、H2、M1、M2、M3、M5

- 對象：`~/GIT/herdr-team-kit`（main `68b9f47`）。只改了工作區的 `install.sh`、`restore-team.sh`、`README.md`，沒有提交。
- `snapshot-team.sh` 不用改。`teams/` 底下 4 個原本就沒提交的快照檔沒有動。
- M4 依工單先不做。

## 改了什麼（`diff.txt`）

### H1：`restore-team.sh` 重跑不再靜默蓋掉交接檔
- 同步 artifacts 時改成 `rsync -a --backup --suffix=".bak-${ts}"`：會被快照覆蓋的檔，先保留一份成 `<檔名>.bak-<時間>`。
- 同步完會列出這次備份了哪些檔，並說明「新電腦的版本較新時，請把備份改回原檔名」。
- 檔頭註明這支腳本只需要跑一次。
- macOS 內建的 openrsync 支援 `--backup` 和 `--suffix`，我實測過。

### H2：`install.sh` 處理 `~/.local/bin` 不在 PATH 的情況
- 先看 `~/.zprofile` 有沒有這一行設定。
  - 已有：不再詢問，只提醒開新的終端機視窗。
  - 沒有：用原本的 `ask` 詢問要不要寫入 `export PATH="$HOME/.local/bin:$PATH"`。
- 同意就寫入，並提醒開新的終端機視窗。
- 不同意，或沒有終端機可以問：清楚說明 `herdr-team-up` 會找不到，並列出手動指令。
- 結尾「安裝完成」之後，再提醒一次同樣的內容。
- 腳本本身會把 BIN 加進自己的 PATH，不影響後面的步驟。

### M1：必要步驟失敗時報錯並以非 0 結束
- 新增 `die()`：印出 `✗ <說明>`，附上手動補做的指令，以 exit 1 結束，不會印「安裝完成」。
- 套用在以下 4 步：
  - `herdr plugin install`
  - `install-cli`
  - `herdr integration install claude`
  - `hooks install claude`
- codex 整合、任務牆外掛、Claude 外掛維持原本的「警告後繼續」，因為它們不影響看板通知。

### M2：找不到外掛目錄時明確報錯
- `PLUG=` 那一行加上 `|| true`。這樣 `ls` 沒比對到時不會在 `set -e` 下直接結束，會改由 `die` 印出找的路徑，並建議用 `herdr plugin list` 確認。

### M3、M5：README
- M5：第 1 步前加上全新 Mac 要先做的事：
  - `xcode-select --install`
  - `brew install gh && gh auth login`，問到「Authenticate Git」時選 Yes。
- M3：新增第 5 步「每個成員窗格開新對話（Claude 用 `/clear`，Codex 用 `/new`），再說『讀 <交接檔> 接手』」，並說明為什麼不能省。`restore-team.sh` 的結尾提示也同步改了。
- 另外補兩點：
  - 寫入 PATH 後要開新的終端機視窗才能做第 3 步。
  - restore 只需要跑一次，萬一重跑會產生 `.bak-<時間>` 備份。

## 驗證（全部在 scratchpad 的假 HOME、假專案進行）
- 真實的 HOME 沒有執行 `install.sh` 或 `restore-team.sh`。真實 `~/.zprofile` 的修改時間仍是 6/18，沒有被動到。
- 測試替身：`herdr`、外掛裡的 `herdr-synapse`、`claude`、`codex` 都是假的（`stub-herdr.sh`、`stub-herdr-synapse.sh`）。git、python3、node 用真的。PATH 只有替身目錄加上 `/usr/bin:/bin`。
- `bash -n`：三支腳本用 `/bin/bash` 3.2.57 和 brew 的 bash 檢查都通過（`bash-n.txt`）。

`install.sh` 的結果（`install-results.txt`，以及各情況的 `install-*.txt`）：

| 情況 | 結束碼 | 「安裝完成」 | 結果 |
| --- | --- | --- | --- |
| 正常、PATH 不含 BIN、沒有終端機（視同不同意） | 0 | 有 | 沒寫 `~/.zprofile`；中間和結尾都列出手動指令 |
| 用 Python pty 模擬終端機、回答 y | 0 | 有 | `~/.zprofile` 多了一行。新開 `zsh -l` 找得到 `herdr-synapse`、`herdr-team-up` |
| 同上重跑 | 0 | 有 | 偵測到已有設定，不再詢問，仍只有 1 行 |
| PATH 已含 BIN | 0 | 有 | 沒有任何 PATH 提示 |
| `install-cli` 失敗（M1） | 1 | 無 | `✗ herdr-synapse 指令安裝失敗，請手動：…` |
| `hooks install` 失敗（M1） | 1 | 無 | `✗ herdr-synapse 的 Claude hook 安裝失敗…` |
| `integration install claude` 失敗（M1） | 1 | 無 | `✗ herdr 的 Claude 整合安裝失敗…` |
| `plugin install` 失敗 | 1 | 無 | `✗ herdr-synapse 外掛安裝失敗…` |
| 外掛裝完卻沒有目錄（M2） | 1 | 無 | `✗ 找不到 herdr-synapse 外掛目錄（<路徑>）…` |

`restore-team.sh` 的結果（`restore-run1.txt`、`restore-run2.txt`，用真的 `teams/flutter_point_app` 快照、假專案）：
- 第 1 次：交接檔是快照版，沒有產生任何 `.bak`。
- 在假專案裡改 manager 交接檔，再重跑：
  - 產生 `flutter_point_app-claude-manager-handoff.md.bak-<時間>`，內容等於新電腦改過的版本，`cmp` 相同，沒有遺失。
  - 原檔名是快照版。
  - 腳本有列出這個備份檔。
- 結尾提示有 `/clear`、`/new` 的說明。

## 未驗證
- 沒有在真的第二台 Mac 上跑。真的 `herdr plugin install`、`integration install`、`hooks install` 在新機上的行為，仍和審查時一樣未知。
- Claude 的 `/clear`、Codex 的 `/new` 會重讀 `CLAUDE.local.md`、`AGENTS.override.md`，是依兩邊「新對話會重新載入規則檔」的行為判斷，沒有實測。如果不確定，關掉成員再重開最保險。
- `.zprofile` 只有 zsh login shell 會讀。macOS 的終端機預設開的就是 login shell；herdr 窗格是不是 login shell 沒有確認。
- README 的 `gh auth login` 流程沒有實跑。
