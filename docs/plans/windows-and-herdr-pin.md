# 計畫：herdr-team-kit 支援 Windows，並鎖定 herdr 版本

- 工單：W-31（只做可行性調查和計畫，不實作）
- 日期：2026-12-08
- 依據：
  - kit 工作區（main `68b9f47`，加上 W-27、W-29 尚未提交的修改）。
  - 這台 Mac 實際安裝的 herdr 0.9.5（`~/.local/bin/herdr`），以及 herdr-synapse（外掛目錄 `herdr-synapse-d2a8b237b19c`）。
  - 公開資料：2026-12-08 讀取 herdr.dev、GitHub API（`herdrdev/herdr`、`vitalysim/herdr-synapse@395b44c`）、homebrew-core。
- **這台是 Mac，Windows 和 WSL2 都沒有實機驗證。** 下文的「可行」「不可行」都是根據文件和原始碼判斷。查不到依據的標「未驗證」。
- 沒有安裝或升級 herdr，也沒有改 `~/.config/herdr`、`~/.claude` 或任何 hook。

## 0. 結論

1. **原生 Windows 目前不可行**：herdr 本身可以在 Windows 上跑，但團隊核心 herdr-synapse 明確不支援 Windows，而且程式大量依賴 POSIX，不是 kit 這邊改得動的。
2. **WSL2 可行，建議走這條**：在 WSL2 的 Linux 裡，整套就是 Linux 版，herdr 和 herdr-synapse 都支援 Linux。kit 要補的主要是 `install.sh` 的 Linux 分支（不用 brew），以及 README。
3. **鎖定 herdr 版本可行**：
   - 官方的 `install.sh` 不能指定版本；`install.ps1` 只能用「本機安裝包」參數間接做到。
   - 建議 kit 自己從 GitHub release 下載指定版本的檔案，用 kit 內記錄的 SHA-256 驗證後再安裝。
   - 鎖版有實際必要：herdr-synapse 只支援 herdr 0.8.2～0.9.x。

## 1. 元件盤點：原生 Windows 與 WSL2

說明：「WSL2」指在 WSL2 的 Linux（例如 Ubuntu）裡安裝和執行所有東西，Windows 端只當終端機（Windows Terminal）。

| 元件 | 原生 Windows（PowerShell） | WSL2 | 證據 |
| --- | --- | --- | --- |
| herdr 本體 | **可以**。官方已標 Windows 支援為 generally available，用 ConPTY，有 `herdr-windows-x86_64.zip`。外掛只有 preview 等級。不支援 `herdr terminal attach`、live server handoff、Unix fd handoff。 | **可以**，用 `herdr-linux-x86_64`。官方文件沒有正式比較 WSL2，只提到有人用「Windows WezTerm 透過 WSL 執行 herdr」測過 Kitty graphics。 | https://herdr.dev/tui/docs/windows-beta/ ；GitHub release v0.9.5 的檔案清單 |
| herdr-synapse 外掛（`395b44c`，v0.20.0） | **不行**。理由見表後。 | **可以**（Linux 是官方支援平台）。WSL2 本身沒有在它的 CI 裡，**未驗證**。 | 同左 |
| `install-cli` | **不行**：用 `os.symlink` 建 `~/.local/bin/herdr-synapse`，指向 sh 啟動器。 | 可以 | `herdr_team/cmd_misc.py:641-670`；`bin/herdr-synapse:1-63` |
| `herdr integration install claude／codex` | **可以**：Windows 上寫的是 `herdr-agent-state.ps1`。 | 可以（寫 `.sh`） | https://herdr.dev/tui/docs/integrations/ ；herdr v0.9.5 `src/integration/registry.rs:64-87`、`src/integration/mod.rs:42-61` |
| herdr-synapse hooks（`~/.claude/hooks/herdr-synapse-hook.sh` 和 `settings.json` 的 3 筆 hook） | **不行**：shim 是 `#!/bin/sh`，`settings.json` 裡的指令是 `bash '<路徑>' <動作>`，而且它呼叫的 CLI 本身就不能在 Windows 跑。 | 可以 | `hooks/claude/herdr-synapse-hook.sh:1,24-27`；`claude_settings.py:33-37,120-123`；這台 Mac 的 `~/.claude/hooks/herdr-synapse-hook.sh:1` |
| `herdr-team-up` | **不行**：`#!/bin/sh`，用了背景子 shell、`sleep`，還要 `python3`。 | 可以 | `claude-mods/task-wall/bin/herdr-team-up:1,12-21` |
| `herdr-team-new` | 程式是 Python 標準函式庫，大致可移植；但每一步都呼叫 `herdr-synapse`，所以**不行**。另外 `at_prompt` 只認 `%`、`$` 結尾的提示字元，PowerShell 是 `>`，任務牆會判斷錯。 | 可以 | `herdr-team-new:13,29,151-166`；`at_prompt` 在 `herdr-team-new:80-83` |
| `herdr-idle-watch` | 程式可移植，但依賴 `herdr-synapse who`，所以**不行**。 | 可以 | `herdr-idle-watch:21-22` |
| `herdr-upgrade` | **不行**：用 `:` 切 PATH（Windows 是 `;`）、`start_new_session`（只有 POSIX）、用 `/versions/` 解析版本路徑，也依賴 `herdr-synapse`。 | 可以 | `herdr-upgrade:23,38,45-46` |
| 任務牆 `wall-pane.ts`（node） | node 可以跑，但它用 `execFile` 直接呼叫 `herdr-synapse`、`herdr-upgrade`，都是沒有副檔名的腳本，Windows 上不能直接執行，所以**不行**。 | 可以（需要 node 22.6 以上） | `task-wall/pane/wall-pane.ts:7,145,155,178,249` |
| 任務牆自動補跑外掛（herdr-plugin） | **不行**：`platforms = ["macos", "linux"]`，入口是 Python 腳本，靠 shebang 執行。 | 可以 | `task-wall/herdr-plugin/herdr-plugin.toml:6,9`；`herdr-plugin/bin/herdr-wall-restore:1,18-21` |
| Claude 外掛（task-wall、handoff、usage-band、prompt-highlight） | TS 模組，由 Claude Code 載入，本身沒看到平台限制；但 task-wall 的功能依賴 herdr-synapse。**未驗證**。 | 可以 | `*/hooks/hooks.json`（`modules` 形式） |
| `install.sh` | **不行**：bash、Homebrew、`/dev/tty`、`ln -sf`、rsync。 | **大部分可以**：bash、`/dev/tty`、rsync 都有。但有 4 個卡點要改，見 §3.1 的 B1～B4：<br>• PATH 寫死 `~/.zprofile`，WSL 的 bash 不讀<br>• apt 的 node 版本不夠<br>• codex 只走 brew<br>• Windows 端 clone 會變 CRLF | `install.sh:17-18,24-36,55-74,106-108` |
| `restore-team.sh`、`snapshot-team.sh` | **不行**：bash 加 rsync。Windows 沒有內建 rsync。 | 可以（`sudo apt install rsync`） | `restore-team.sh:34,45,47`；`snapshot-team.sh:14,18,23` |

herdr-synapse 在原生 Windows 不行的理由：
- 宣告不支援：
  - `herdr-plugin.toml:6` 寫 `platforms = ["macos", "linux"]`。
  - `README.md:334-336` 寫「Windows is not supported」。
  - CI 只有 macOS、Ubuntu（`.github/workflows/ci.yml:28`）。
- 程式依賴 POSIX：
  - `fcntl.flock`（`store.py:27`）
  - `socket.AF_UNIX`（`api.py:140`）：herdr 在 Windows 上用的是 named pipe
  - `os.fork`／`os.setsid`（`daemon.py:802-808`）
  - `SIGALRM`（`hooks.py:615`）
  - `os.killpg`（`schedules.py:771`）
  - `ps`（`daemon.py:422`）
  - curses
  - sh 啟動器

**卡點總結**：原生 Windows 的卡點在 herdr-synapse，屬於上游（第三方）。kit 的腳本就算全部改寫成 PowerShell，團隊看板、通知、hook 還是不會動。WSL2 的卡點都在 kit 自己（§3.1 的 B1～B4：shell 設定檔、node 來源、codex 安裝、CRLF），加上 README，以及一項要實測的 WSL 生命週期問題（B5）。

## 2. 鎖定 herdr CLI 版本

### 2.1 現況
- 這台 Mac：herdr 0.9.5，在 `~/.local/bin/herdr`。依安裝位置判斷是用官方 `install.sh` 裝的；不是 brew 裝的（`command -v herdr` 指向 `~/.local/bin`）。
- herdr-synapse 支援 herdr 0.8.2～0.9.x，其他版本要加 `daemon start --allow-version` 強制啟動，而且不受支援（herdr-synapse `README.md:334-336`）。**herdr 一旦升到 0.10，團隊就可能起不來**，這是鎖版的主要理由。
- 任務牆外掛要求 `min_herdr_version = "0.8.2"`（`herdr-plugin.toml:4`）。
- GitHub release 最近的 stable 是 v0.9.0～v0.9.5（v0.9.5 在 2026-10-14 發布，也是目前 `https://herdr.dev/latest.json` 指向的版本）。另外有 preview 版。

### 2.2 各安裝管道能不能指定版本

| 管道 | 能否指定版本 | 說明 | 證據 |
| --- | --- | --- | --- |
| 官方 `install.sh`（mac、Linux、WSL2） | **不能** | manifest 寫死成 `https://herdr.dev/latest.json`，沒有可以覆寫的環境變數。只能改安裝目錄 `HERDR_INSTALL_DIR`。有驗 SHA-256。 | `https://herdr.dev/install.sh:5-6,57-109` |
| 官方 `install.ps1`（Windows） | **間接可以** | 沒有 `-Version` 參數。有兩種間接方式：一是 `-LocalPackagePath`、`-LocalPackageFormat zip`、`-LocalPackageIdentity`、`-LocalPackageSha256` 四個參數一起給，安裝預先下載的 zip；二是 `HERDR_MANIFEST_URL` 指向自建的 manifest（官方說是給內部測試用）。有驗 SHA-256 和 `--version`。 | `https://herdr.dev/install.ps1:2-12,24-37,326-349,755-760,815` |
| GitHub release 檔案 | **可以** | 每一版都有 `herdr-macos-aarch64`、`herdr-macos-x86_64`、`herdr-linux-x86_64`、`herdr-linux-aarch64`、`herdr-windows-x86_64.zip`。Windows zip 必須連同 ConPTY runtime 一起保留。沒有單獨的 checksums 檔，但 GitHub API 每個檔案都有 `digest: sha256:…`。 | `gh api repos/herdrdev/herdr/releases`；https://herdr.dev/tui/docs/install/ |
| `herdr update` | **不能** | 依通道（stable、preview）更新到最新，沒有指定版本的參數。`update.version_check=false` 可以關掉背景版本檢查。背景檢查會不會自動安裝，**未驗證**。 | https://herdr.dev/tui/docs/cli-reference/ ；https://herdr.dev/tui/docs/config-reference/ |
| Homebrew | **實際上不能** | herdr 在 homebrew-core，從原始碼建置（需要 rust、zig@0.16）。Intel Mac 沒有 bottle，要在本機編譯。沒有版本化 formula，herdrdev 也沒有自己的 tap。`brew pin` 只能凍結目前已裝的版本，不能裝舊版。要裝舊版只能自建 tap 放歷史 formula，能不能建置成功**未驗證**。 | homebrew-core `Formula/h/herdr.rb` |
| Nix | 可以 | 可以用 `github:herdrdev/herdr/v0.x.y` 指定 tag。這個團隊沒有用 Nix，列出來只供參考。 | https://herdr.dev/tui/docs/install/ |
| mise | **未驗證** | herdr 文件沒有寫 `herdr@版本`。 | — |

### 2.3 建議做法：kit 自己鎖版

在 kit 新增一個小檔 `herdr.lock`（或寫在 `install.sh` 的變數裡），記錄：
- 版本，例如 `0.9.5`。**只接受 stable 版**：GitHub 上也有 `preview-…` 的 release，lock 不能指向它們（版本字串必須符合 `^[0-9]+\.[0-9]+\.[0-9]+$`，而且 release 的 `prerelease=false`）。
- 平台對應表：`uname -s`／`uname -m` 對到檔名。
  - Darwin＋arm64 → `herdr-macos-aarch64`；Darwin＋x86_64 → `herdr-macos-x86_64`。
  - Linux＋x86_64 → `herdr-linux-x86_64`；Linux＋aarch64 → `herdr-linux-aarch64`。
  - 注意 mac 的 `uname -m` 是 `arm64`，要對到 `aarch64`。對不到的平台就停下。
- 每個平台檔案的 SHA-256：先用 `gh api` 取得 digest 寫進 kit，**不要每次安裝時才信任線上的值**。

**mac 和 WSL2／Linux**（`install.sh`）：
1. 執行 `herdr --version`。
   - 已是鎖定的版本：略過。
   - 沒有裝：下載 `https://github.com/herdrdev/herdr/releases/download/v<版本>/herdr-<os>-<arch>`，用 `shasum -a 256`（Linux 用 `sha256sum`）比對 lock 裡的值，放到 `~/.local/bin/herdr`，再用 `--version` 自檢。
   - **版本不同**：先問使用者（沿用 `ask`）。
     - 同意：把現有的 herdr 備份成 `herdr.bak-<時間>`，再裝鎖定的版本。
     - 不同意：版本仍在 0.8.2～0.9.x 內就警告後繼續；超出範圍就停下，因為 herdr-synapse 會起不來。
   - herdr 正在執行時換掉執行檔的影響**未驗證**。計畫是只在沒有 herdr session 時換，有 session 時提示使用者先關閉。
2. 如果偵測到是 brew 裝的（`brew list herdr` 成功），不要直接蓋掉，改成提示使用者擇一：`brew uninstall herdr` 後改用 kit 安裝，或自行處理。避免 PATH 上出現兩個版本。
3. 寫入 herdr 設定 `update.version_check=false`，避免背景提示誘導升級。這會改 `~/.config/herdr`，**實作時要先經使用者同意**。
4. README 寫明：不要執行 `herdr update`。要升級時，先在一台電腦測過 herdr-synapse 和任務牆，再改 `herdr.lock` 並提交。

**原生 Windows**（只在將來 herdr-synapse 支援 Windows 時才需要）：用 `install.ps1 -LocalPackagePath <下載的 zip> -LocalPackageFormat zip -LocalPackageIdentity <版本> -LocalPackageSha256 <lock 的值>`。

### 2.4 和 `herdr-upgrade` 的衝突
- `herdr-upgrade` **不會升級 herdr 本體**。它做三件事：
  - 執行 `claude update`、`codex update`（`herdr-upgrade:161-167`）。
  - 呼叫 `herdr integration status`；整合過期時重跑 `herdr integration install`（`herdr-upgrade:177-183`）。
  - 把閒置成員換到新版的 claude、codex。
- 所以鎖定 herdr 和它沒有直接衝突。重裝整合用的是目前鎖定版本的 herdr，結果一致。
- 間接的問題：
  - 如果要連 Claude Code、Codex 的版本也一起鎖，就會和 `herdr-upgrade` 衝突，因為它的工作就是自動更新這兩個。要鎖的話，任務牆的「一鍵復工」要改成帶 `--no-update`（`herdr-upgrade:4`）。
  - herdr 換版時（改 lock），要重跑 `herdr integration install claude`、`herdr integration install codex`。0.9.5 的更新說明就要求重跑 codex 整合。`install.sh` 換版後要自動做這一步。

## 3. 兩條 Windows 路線的工作量、風險與建議

| | 原生 Windows | WSL2 |
| --- | --- | --- |
| kit 要做的事 | 把 install、restore、snapshot、herdr-team-up 改寫成 PowerShell；herdr-upgrade 改 PATH 分隔與版本解析；任務牆改用 `.cmd`／python 呼叫；`at_prompt` 認 PowerShell 提示字元；herdr-plugin 加 windows 平台 | `install.sh` 加 Linux 分支：缺工具用 apt，不用 brew；檢查 WSL 環境。README 加 WSL2 步驟：安裝 WSL2 和 Ubuntu、Windows Terminal、專案要放在 WSL 的 Linux 檔案系統（`~/GIT/…`），不要放 `/mnt/c` |
| 上游要做的事 | **herdr-synapse 要整個移植到 Windows**（檔案鎖、named pipe、背景程序、訊號、curses、sh 啟動器與 hook）。不在 kit 的控制範圍，也沒有看到上游的計畫 | 無 |
| 工作量（kit 部分，粗估） | 大：數天以上，而且做完仍然要等上游 | 小到中：`install.sh` 的 Linux 分支約半天到 1 天，README 半天，在真實 Windows 電腦上實測 1 天 |
| 風險 | 上游不移植就永遠跑不起來；herdr 的外掛在 Windows 只有 preview 等級 | §3.1 的 B1～B6；WSL2 不在 herdr-synapse 的 CI 裡（**未驗證**）；WSL 的網路、檔案系統效能；Claude Code、Codex 要裝在 WSL 裡並在 WSL 裡登入；**WSL2 裡不能開 Android 模擬器**，成員只能做程式、單元測試、Linux 建置，實機和模擬器測試要在 Windows 端另外做 |
| 建議 | **不做**。等 herdr-synapse 正式支援 Windows 再評估 | **建議做**，但要有一台真的 Windows 電腦實測後才算完成 |

### 3.1 WSL2 的具體卡點（reviewer W-31 plan-review B1～B6）

| # | 卡點 | 失敗情境 | P2 的做法 |
| --- | --- | --- | --- |
| B1 | PATH 寫死 `~/.zprofile`（`install.sh:55-74`，W-27 的 H2） | WSL 的 Ubuntu 預設 shell 是 bash，不讀 `~/.zprofile`。同意寫入後開新視窗，仍然 `herdr-team-up: command not found`。Ubuntu 預設的 `~/.profile` 會在登入時加入「已存在的」`~/.local/bin`，可能剛好救回來，但那是巧合 | 依 `basename "$SHELL"` 選檔：zsh → `~/.zprofile`；bash → 已有 `~/.bash_profile` 就寫它，否則寫 `~/.profile`（bash 登入時只讀 `~/.bash_profile`、`~/.bash_login`、`~/.profile` 三者中第一個存在的）；其他 shell 只列手動指令。提示文字裡的檔名跟著換。用假 HOME 測 `SHELL=/bin/zsh`、`/bin/bash`（沒有 `~/.bash_profile`），以及 `/bin/bash`（已有 `~/.bash_profile`） |
| B2 | apt 的 node 版本不夠 | install 要求 node 22.6 以上（`node_ok`）。依公開套件資訊，Ubuntu 22.04、24.04 的 apt `nodejs` 都比較舊（**本機未驗證**），裝完仍然不能用 | Linux 上不用 apt 的 `nodejs`。缺 node 或版本太舊時，詢問後用 NodeSource 的 22.x 套件庫安裝；不同意就列出手動步驟（NodeSource 或 nvm）。保留 `node_ok` 的版本檢查。用哪一種要在 P2 開工前查證官方安裝說明 |
| B3 | codex 只走 brew（`brew install --cask codex`） | Linux 沒有 brew cask，這條路不存在 | Linux 上詢問後改用 npm 全域安裝 Codex，或只提示手動安裝。官方 Linux 安裝方式要在 P2 開工前查證（**未驗證**）。codex 原本就可以略過，失敗只警告 |
| B4 | CRLF | kit 或專案如果在 Windows 端用 Git for Windows（`core.autocrlf=true`）clone，或放在 `/mnt/c`，腳本會變成 CRLF：`#!/usr/bin/env bash` 會變成 `bash\r: No such file or directory`。沒有副檔名的 `herdr-team-up`、`herdr-team-new` 也一樣，`*.sh` 規則蓋不到 | kit 加 `.gitattributes`（`* text=auto eol=lf`）。README 寫明「在 WSL 裡 clone，放在 WSL 的 `~/GIT/`」。主要靠這兩項預防。`install.sh` 自己檢查 CR 在 CRLF 時多半跑不到：直接執行時 shebang 的 `bash\r` 先失敗；`bash install.sh` 時 `set` 那行先報錯。要保留自檢，就得用 CRLF 複本實測這兩種執行方式，否則不做 |
| B5 | WSL2 的生命週期 | 關掉所有 Windows Terminal 視窗，或 Windows 睡眠時，WSL2 的 VM 可能停掉，herdr server、synapse daemon、每 10 分鐘的例行排程都會停（**未驗證**） | 列入 P4 實測：關掉終端機 15 分鐘後，排程有沒有觸發；Windows 睡眠喚醒後，團隊能不能接續。結果決定 README 要不要寫保持 WSL 執行的方法 |
| B6 | 交接檔裡的絕對路徑是 Mac 的 `/Users/<帳號>/…` | 搬到 WSL（`/home/<帳號>/…`），或帳號名稱不同的新 Mac，交接檔讀得到，但內文引用的路徑會失效 | README 提醒；`restore-team.sh` 結尾印出「舊路徑 → 新路徑」對照（舊路徑從快照的交接檔推得）。這一項是建議，不擋 |

建議的分段（等使用者核准後由 Manager 派工；每段都是只改工作區、不提交）：

| 段 | 內容 | 驗證 |
| --- | --- | --- |
| P1 | 鎖定 herdr 版本：新增 `herdr.lock`（只接受 stable，含平台對應表），`install.sh` 做版本檢查、下載、SHA-256 驗證、備份舊版、換版後重裝整合 | 假 HOME 加假 herdr 測各種情況；用真的 GitHub release 檔驗 SHA-256（只下載到 scratch，不裝到真的 HOME） |
| P2 | `install.sh` 的 Linux／WSL2 分支：§3.1 的 B1（依 shell 選設定檔）、B2（node 22.x 來源）、B3（Linux 的 codex）、B4（`.gitattributes`；CR 自檢依實測決定）；其他缺工具用 apt；B6 的路徑對照可以一起做 | 假 HOME 分別測 `SHELL=zsh`／`bash`；CR 檢查用含 CRLF 的複本測；這台 Mac 只能用假環境測分支邏輯，**真實 WSL2 要使用者或有 Windows 的人實測** |
| P3 | README：WSL2 安裝步驟、版本鎖定和升級流程 | Reviewer 核對 |
| P4 | 在真實 Windows 電腦的 WSL2 上跑完整流程：install → herdr-team-up → restore → 派一張工單；加上 B5：關掉終端機 15 分鐘後排程有沒有觸發、睡眠喚醒後能不能接續 | 只有使用者能做 |

## 4. 需要使用者決定的問題

1. Windows 要走哪條路？
   1. WSL2（建議）
   2. 原生 Windows，等上游支援，現在不做
   3. 暫時不支援 Windows
2. 有沒有一台可以實測的 Windows 電腦（要能裝 WSL2，Windows 10 21H2 以上或 Windows 11），由誰測？沒有的話，P2 只能做到「假環境測過」。
3. herdr 要鎖在哪一版？
   1. 0.9.5，也就是目前這台在用的、也是目前的 stable 最新版（建議）
   2. 其他版本
4. herdr 升級的方式？
   1. 手動：測過後改 `herdr.lock` 並提交（建議）
   2. 允許 `herdr update`
5. 要不要連 Claude Code、Codex 的版本也一起鎖？
   1. 不鎖，維持 `herdr-upgrade` 自動更新（建議，目前就是這樣）
   2. 鎖定，一鍵復工改成 `--no-update`
6. `install.sh` 可不可以寫入 herdr 設定 `update.version_check=false`？這會改 `~/.config/herdr`。
7. Windows 端的成員要不要做 Flutter 實機或模擬器測試？要的話，WSL2 之外還要在 Windows 端裝 Flutter 和 Android SDK，這不在 kit 範圍。

## 5. 未驗證清單

- 原生 Windows、WSL2 都沒有實機執行。
- herdr-synapse 在 WSL2 能不能完整運作：程式只依賴 Linux，理論上可行，但它的 CI 沒有涵蓋 WSL。
- 原生 Windows 上 `herdr plugin install` 遇到 `platforms` 不含 windows 時，是拒絕安裝還是只略過入口（文件只寫 skip 或 `platform_unsupported`）。
- herdr 背景版本檢查只是提示，還是會自動安裝。
- herdr 正在執行時換掉執行檔的影響。
- mise 能不能鎖 herdr 版本；自建 brew tap 放舊版 formula 能不能建置。
- `install.ps1` 線上版和 repo 裡 `distribution/install.ps1@v0.9.5` 是否一致。
- Claude 外掛（TS 模組）在原生 Windows 的 Claude Code 上能不能載入。
- `install.sh`、`install.ps1` 的行號是 2026-12-08 線上版的行號，之後可能會變。
- Ubuntu 22.04、24.04 的 apt `nodejs` 版本（B2），以及 Codex 在 Linux 的官方安裝方式（B3）。
- WSL2 的 VM 在終端機全部關掉或 Windows 睡眠後會不會停，以及停了之後 herdr、synapse、排程的行為（B5）。

## 6. 修訂紀錄

- 2026-12-08 第 1 輪 plan-review（reviewer #1376，`artifacts/flutter_point_app-reviewer-W31-plan-review.md`）：REVISE。
  - 新增 §3.1，補 WSL2 的卡點 B1～B5（B5 列入 P4 和 §5），以及建議 B6。
  - §1 的 `install.sh` 列和 §3 的表格同步更新，P2、P4 寫出具體做法。
  - §2.3：lock 只接受 stable，加上平台對應表（`arm64` 對到 `aarch64`）。
- 第 2 輪（reviewer #1382）：PASS。依附帶意見修正兩處：B1 的 bash 選檔順序改成「有 `~/.bash_profile` 就寫它，否則 `~/.profile`」，並加測試案例；B4 註明 CR 自檢在 CRLF 時跑不到，主要靠 `.gitattributes` 和 README。
