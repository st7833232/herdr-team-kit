# W-25：herdr-team-kit 唯讀審查

- 對象：`~/GIT/herdr-team-kit`（origin/main `68b9f47`）的 `install.sh`（102 行）、`restore-team.sh`（52 行）、`snapshot-team.sh`（42 行）、`README.md`（58 行）。
- 方法：逐行讀；另外讀了 `claude-mods/task-wall/bin/herdr-team-up`、`herdr-team-new` 的建團隊步驟，以及這台電腦的 `herdr plugin list` 輸出、`~/.claude/hooks/herdr-synapse-hook.sh`。
- **沒有執行** `install.sh`、`restore-team.sh`、`snapshot-team.sh`，也沒有改任何檔案。

## 已驗證
- 三支腳本用系統內建的 `/bin/bash` 3.2.57 做語法檢查（`bash -n`）都通過；沒看到 bash 4 才有的語法。
- `install.sh:56` 的 `grep '^- herdr-synapse '` 和目前 `herdr plugin list` 的輸出格式相符。
- `install.sh:61` 遇到找不到外掛目錄時會直接結束、不印訊息：我在 scratch 用同樣的 `set -euo pipefail` 寫法實測過（exit=1，下一行沒執行）。
- `herdr-team-new:151` 在步驟 1 就用 `herdr-synapse create ... --new` 建好成員窗格並啟動成員，比 `restore-team.sh` 早。
- 快照裡沒有密碼值：`storePassword`／`keyPassword` 只出現鍵名（W-9 diff、board.md），我用遮罩方式確認，沒有讀出值。快照裡沒有 `.jks`／`.keystore`／`.p12`／`.properties` 檔。
- 這台電腦 `macOS` 的 rsync 是 `openrsync`（protocol 29）；腳本用的 `-a`、`--delete`、`--exclude` 它都支援。

## 未驗證
- 沒有在全新 Mac 上實跑；brew 安裝 git／python／node／codex 的實際結果、`herdr plugin install`、`herdr integration install`、`claude plugin install` 在新機的行為都沒測。
- W-21 的 `logcat-app.txt` 有 8 處 `token=`，我沒讀值，不確定是不是系統元件的 token。

## 發現（依嚴重度）

### 高

**H1 重跑 `restore-team.sh` 會用舊快照蓋掉新電腦上較新的交接檔（資料遺失）**
- 位置：`restore-team.sh:26`（`rsync -a "$src/herdr-synapse/artifacts/" "$live/artifacts/"`）、`:28`、`:31-34`。
- 情境：新電腦上成員已經工作一段時間，交接檔（例如 `flutter_point_app-claude-manager-handoff.md`）已更新；使用者因為第一次有錯又重跑一次 restore。`rsync -a` 只要大小或時間不同就覆寫，不管哪邊比較新，新電腦的交接檔和審查紀錄被舊版蓋掉，沒有備份。README 說 `install.sh` 可以重複執行，但沒說 restore 不行，使用者容易照同樣的習慣重跑。
- 建議：`:26` 改成 `rsync -a --ignore-existing`（只補缺的檔），或 `rsync -a --backup --suffix=".bak-$(date +%Y%m%d%H%M%S)"`；README 註明 restore 只跑一次。

**H2 全新 Mac 的 `~/.local/bin` 通常不在 PATH，README 第 3 步會找不到指令**
- 位置：`install.sh:53`（只印警告）、`install.sh:63`、`:81`（指令裝到 `~/.local/bin`）；`README.md:35`；`herdr-team-up:19`；`herdr-team-new:151` 以後（用 `herdr-synapse` 這個名字呼叫）。
- 情境：zsh 預設沒有 `~/.local/bin`。警告夾在安裝輸出中間，最後一段「安裝完成」又叫使用者直接跑 `herdr-team-up`，結果是 `command not found: herdr-team-up`。就算手動用完整路徑跑，`herdr-team-up` 在新窗格裡打的 `herdr-team-new`、以及它呼叫的 `herdr-synapse` 也一樣找不到。（如果 Claude Code 是用官方原生安裝程式裝的，它可能已經把 `~/.local/bin` 加進 PATH，那就不會發生。）
- 建議：`:53` 改成詢問後寫入 `~/.zprofile`（`export PATH="$HOME/.local/bin:$PATH"`），或在結尾的「安裝完成」訊息裡再提醒一次，並要求開新終端機後再做第 3 步。

### 中

**M1 herdr-synapse 指令或 hook 安裝失敗時，腳本照樣印「安裝完成」**
- 位置：`install.sh:63`、`:67`、`:68`（都是 `指令 && ok "…"` 的寫法）。
- 情境：在 `set -e` 底下，`&&` 左邊失敗不會中止腳本，只是不印 ✓。`install-cli` 失敗時，`:68` 的 `$BIN/herdr-synapse` 不存在，hook 也沒裝，但腳本繼續跑到「安裝完成」。結果是看板通知、nudge、stop hook 都不會出現，成員收不到派工，而且不容易看出原因。
- 建議：改成 `指令 || { echo "…失敗，請手動…"; exit 1; }`，至少在 `:63`、`:68` 失敗時停下。

**M2 找不到外掛目錄時，腳本沒印訊息就結束**（已實測）
- 位置：`install.sh:61-62`。
- 情境：`ls` 沒比對到時回傳非 0，`pipefail` 讓整條管線失敗，`set -e` 在 `PLUG=` 那一行就結束，`:62` 準備好的「找不到 herdr-synapse 外掛目錄」訊息永遠不會印出。會發生在 herdr 改了外掛存放路徑，或安裝成功但目錄名稱不同時。
- 建議：`PLUG="$(ls -d … 2>/dev/null | head -1 || true)"`。

**M3 成員比規則檔先啟動，還原的 CLAUDE.local.md／AGENTS.override.md 不會生效**
- 位置：`restore-team.sh:17-23`；`README.md:35-41`；`herdr-team-new:151`（步驟 1 就啟動成員）。
- 情境：照 README 的順序，成員在第 3 步已經開始工作，載入的是 `herdr-team-new` 產生的空白骨架；第 4 步才把舊電腦的專案範圍限制（例如不提交、不推送的範圍規則）蓋上去。正在跑的 Claude／Codex session 不會重讀，所以會在沒有專案限制的狀態下接手交接檔。
- 建議：README 第 4 步後加「restore 完成後重開各成員（或各成員 `/clear`）再說『讀 <交接檔> 接手』」，restore 結尾的提示也一起改。

**M4 全域 Claude／Codex 設定沒有帶過去，新電腦的成員行為會不一樣**
- 位置：四個檔都沒提到 `~/.claude/CLAUDE.md`、`~/.claude/skills/`、`~/.claude/projects/<專案>/memory/`、`~/.codex/`。
- 情境：目前團隊依賴的規則有一部分只寫在 `~/.claude/CLAUDE.md`（例如一律用台灣繁體中文、交接檔寫在 `artifacts/<成員>-handoff.md`、Manager 自主派工、context 快滿時先寫交接檔），以及 `~/.claude/skills/` 底下的 `plan-review`、`execute-from-plan`、`context-compact-prep` 等。新電腦沒有這些，成員不會報錯，只是規則和流程不見了，`/plan-review` 之類的 skill 也找不到。Manager 的 memory（例如「成員卡住時自己解」）同樣不會帶過去。
- 建議：在 kit 加一個 `global/` 目錄由 `snapshot-team.sh` 複製（`CLAUDE.md`、`skills/`），`install.sh` 詢問後還原；至少在 README「限制」列出要手動搬的檔案。

**M5 全新 Mac 沒有 GitHub 憑證，clone 私人庫會失敗**
- 位置：`README.md:28`、`:32`。
- 情境：README 自己說這個 kit 是私人庫；全新 Mac 沒有 SSH key、沒有 `gh` 登入，`git clone https://…` 會要求帳號密碼，而 GitHub 不接受密碼登入。另外，在沒裝開發者工具的 Mac 上，第一次跑 `git` 會先跳出安裝 Command Line Tools 的視窗，這時 `install.sh` 還沒機會幫忙裝。
- 建議：README 第 1 步前加「先 `xcode-select --install`（或裝 Homebrew，會順便裝），再 `brew install gh && gh auth login`」。

### 低

**L1 每次重跑 install.sh 都可能把 `~/claude-mods` 搬去備份**
- 位置：`install.sh:75`。
- 情境：`snapshot-team.sh:14` 排除了 `.DS_Store`，但 `diff -rq` 沒排除；只要用 Finder 打開過 `~/claude-mods`，每次重跑都判定為不同，又搬一份 `~/claude-mods.bak-*`。不會掉資料，只是備份越積越多。
- 建議：`diff -rq -x .DS_Store -x node_modules`。

**L2 有多個外掛目錄時可能拿到舊版**
- 位置：`install.sh:61`（`head -1`）。
- 情境：herdr 升級外掛後舊目錄還留著，`ls` 照字母排，第一個不一定是 `:8` 指定的版本。全新 Mac 只有一個，影響小。
- 建議：從 `herdr plugin list` 的路徑或 config 取得實際使用的目錄。

**L3 restore 一律還原 AGENTS.override.md，略過 herdr-team-new 的保護**
- 位置：`restore-team.sh:18-21`；對照 `herdr-team-new:36-52`。
- 情境：`herdr-team-new` 在專案有 `AGENTS.md` 時刻意不建 `AGENTS.override.md`（否則 codex 會看不到 `AGENTS.md`），restore 卻照樣複製過去。flutter_point_app 目前沒有 `AGENTS.md`，所以現在不會發生。
- 建議：`[ -f "$project/AGENTS.md" ]` 時跳過 `AGENTS.override.md` 並印提示。

**L4 機密掃描範圍窄**
- 位置：`snapshot-team.sh:39`。
- 情境：只抓 GitHub token、Anthropic key、Google API key、私鑰檔頭；`storePassword=…`、一般 `password=`、logcat 裡的 token 都抓不到。目前我遮罩檢查過，沒有簽章密碼值。
- 建議：加上 `(store|key)Password\s*=\s*\S` 和 `\.jks|\.keystore` 檔名檢查。

**L5 假設 herdr session 名稱等於團隊名稱**
- 位置：`snapshot-team.sh:11`。
- 情境：用 `herdr-team-up` 建的團隊兩者相同；手動在別的 session 建的團隊，`state/` 會是空的，而腳本不會提醒。
- 建議：`[ -d "$TEAM_STATE" ] || echo "⚠ 找不到 $TEAM_STATE，state/ 沒有備份"`。

## 附帶資訊
- 審查當下 kit 有 4 個快照檔還沒提交（`SNAPSHOT_AT`、manager 交接檔、`board.md`、`state/board.jsonl`）。現在在新電腦 clone，拿到的是 14:49 的快照，沒有最新的 manager 交接檔。

## 結論
在全新 Mac 上最可能卡住的是 H2（PATH）和 M5（clone 私人庫）。真正會掉資料的只有 H1（重跑 restore）。M1、M3、M4 不會報錯，但團隊會「看起來正常、實際上少了通知、規則或專案範圍限制」，建議在第二台電腦實跑前先修 H1、H2、M1、M3，並把 M4 列進 README。
