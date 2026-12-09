# W-31 plan-review：herdr-team-kit/docs/plans/windows-and-herdr-pin.md

- Review State: REVISE（只差 WSL2 卡點；P1 鎖版可以先派）
- Verdict: REVISE
- Review Basis: `~/GIT/herdr-team-kit/docs/plans/windows-and-herdr-pin.md`（157 行，LF，未提交）；本機 herdr-synapse 外掛目錄 `herdr-synapse-d2a8b237b19c`（git HEAD `395b44c2…`，與 kit 的 `SYNAPSE_REF` 相同）；GitHub `herdrdev/herdr` v0.9.5；herdr.dev 線上 `install.sh`、`install.ps1`、`latest.json` 與文件頁（2026-12-08 讀取）。
- 唯讀：沒有安裝、下載到 HOME 或改任何設定；只用 `gh api`、`curl`（公開資料）和本機讀檔。

## (1) 「herdr-synapse 不支援原生 Windows」：屬實（全部親自核對）
- `herdr-plugin.toml:6` 是 `platforms = ["macos", "linux"]`；`README.md:334-336` 寫「Requirements: Herdr 0.8.2 through 0.9.x … macOS or Linux … Windows is not supported.」；`.github/workflows/ci.yml:28` 的 matrix 是 `[macos-latest, ubuntu-latest]`。
- POSIX 依賴的行號都對：
  - `herdr_team/store.py:27`：`import fcntl`
  - `api.py:140`：`AF_UNIX`
  - `daemon.py:804`：`os.fork()`（在計畫寫的 :802-808 範圍內）
  - `hooks.py:615`：`SIGALRM`
  - `schedules.py:771`：`os.killpg`
  - `daemon.py:422`：`ps`
  - `cmd_misc.py:641`：`_run_install_cli`
  - `claude_settings.py:33-37`：hook 事件
- herdr 本體在 Windows 是 GA：官方 Windows 頁原文是「Native Windows support is generally available … uses ConPTY」。

## (2) 鎖版做法：可執行，資產名稱與連結正確
- v0.9.5 是 stable 版（`prerelease=false`，2026-10-14），5 個資產名稱和計畫完全一致，每個都有 `digest: sha256:…`。
- `https://github.com/herdrdev/herdr/releases/download/v0.9.5/herdr-macos-aarch64` 回 200。
- **關鍵佐證**：這台 Mac 的 `~/.local/bin/herdr` 的 SHA-256（`fb77c223…c3a7e2`）和 release 的 `herdr-macos-aarch64` digest 完全相同。所以「下載指定版本＋比對 kit 內記錄的 SHA-256」這個做法，對現有安裝是成立的。
- 官方安裝程式：
  - `install.sh:5` 把 manifest 寫死成 `https://herdr.dev/latest.json`；`:6` 只能用 `HERDR_INSTALL_DIR` 改安裝目錄。
  - `latest.json` 目前指向 0.9.5。
  - `install.ps1:4,8-11` 有 `ManifestUrl`（`$env:HERDR_MANIFEST_URL`）和四個 `LocalPackage*` 參數，沒有 `-Version`。
  - 以上和計畫寫的一致。
- 「synapse 支援 0.8.2–0.9.x」屬實（README:334）。
- 文件連結 `/tui/docs/windows-beta/`、`/docs/windows-beta/`、`install`、`cli-reference`、`config-reference`、`integrations` 都回 200。
- 抽查的 kit 行號都對：
  - `herdr-team-new:80-83`（`at_prompt` 只認 `%`、`$`）
  - `herdr-upgrade:4`（`--no-update`）、`:38`（用 `:` 切 PATH）、`:45-46`（`/versions/`）、`:161-167`（`update_clis`）、`:177-183`（重裝整合）
  - `task-wall/herdr-plugin/herdr-plugin.toml:4,6,9`
- 小提醒（不擋）：P1 要明寫 lock 的版本**只接受 stable**（GitHub 上也有 preview release），並在 lock 裡寫平台對應表（`macos-aarch64`／`macos-x86_64`／`linux-x86_64`／`linux-aarch64`），`uname -m` 的 `arm64` 要對到 `aarch64`。

## (3) WSL2 路線遺漏的卡點（要補進 §1、§3 和 P2，才算可執行）

**B1 PATH 寫到 `~/.zprofile`，WSL 的 Ubuntu 預設是 bash，不會讀它。**
- 位置：`install.sh:55-74`（W-27 的 H2，寫死 `~/.zprofile`）。
- 失敗情境：WSL2 上同意寫入後，開新視窗仍然 `herdr-team-up: command not found`。（Ubuntu 預設的 `~/.profile` 會在登入時把「已存在的」`~/.local/bin` 加進 PATH，可能剛好救回來，但這是巧合，不是設計。）
- P2 要依 `$SHELL`（或 `basename "$SHELL"`）決定寫 `~/.zprofile` 或 `~/.profile`／`~/.bashrc`。

**B2 apt 的 node 版本不夠。**
- install 要求 node ≥ 22.6（`install.sh` 的 `node_ok`）。Ubuntu 22.04、24.04 的 apt `nodejs` 都低於這個版本（依公開套件資訊，本機沒有驗證）。
- 「缺工具用 apt」對 node 不成立，P2 要指定 NodeSource、nvm 或官方 tarball 其中一種，並保留版本檢查。

**B3 codex 在 Linux 沒有 brew cask。**
- `install.sh` 的 codex 分支是 `brew install --cask codex || brew install codex`，Linux 上這條路不存在。
- P2 要寫明 Linux 的安裝方式（例如 npm 全域安裝或官方二進位檔，方法要查證），或改成只提示手動安裝。

**B4 CRLF。**
- 失敗情境：kit 或專案如果在 Windows 端（Git for Windows，`core.autocrlf=true`）clone，或放在 `/mnt/c`，腳本會變成 CRLF。`#!/usr/bin/env bash` 會出現 `bash\r: No such file or directory`；沒有副檔名的 `herdr-team-up`、`herdr-team-new` 也一樣。
- README 要寫「在 WSL 裡 clone」。kit 也可以加 `.gitattributes`（`* text=auto eol=lf`），因為沒有副檔名的檔案，用 `*.sh` 規則蓋不到。

**B5 WSL2 的生命週期。**
- 關掉所有 Windows Terminal 視窗，或 Windows 睡眠時，WSL2 的 VM 可能停掉。之後 herdr server、synapse daemon、每 10 分鐘的例行排程都會停。
- 這點**未驗證**，要列進 §5 和 P4 的實測項目：關掉終端機 15 分鐘後，排程還有沒有觸發。

**B6（建議）交接檔裡的絕對路徑是 Mac 的 `/Users/<帳號>/…`。**
- 搬到 WSL（`/home/<帳號>/…`），或帳號名稱不同的新 Mac，「讀 <交接檔> 接手」都讀得到交接檔本身，但交接檔內文引用的路徑會失效。
- 建議 README 提醒，或 restore 結尾印出路徑對照。

## Intent Alignment: Pass
四項要求（盤點、鎖版、工作量與建議、使用者問題清單）都有涵蓋。已驗證和未驗證分得清楚，Mac 無法實測 Windows 的限制也有標明。

## Execution Readiness: Fail（只有 P2）
- P1（鎖版）可以直接派。
- P2 的「`install.sh` 加 Linux 分支（apt）」少了 B1～B4，實作的人得自己發明做法。

## Key Decision Point
§4 的 Q1～Q7 由 Manager 轉問使用者。計畫的建議（WSL2、鎖 0.9.5、手動升級、不鎖 Claude／Codex）合理。

## Blocking Findings
B1～B5 要補進計畫（B5 只要列進未驗證清單和 P4）。

## Advisory Findings
- B6。
- P1 只接受 stable、加平台對應表。
- 計畫 §2.3 第 3 點寫入 `update.version_check=false` 會改 `~/.config/herdr`，已列為 Q6，可以接受。

## Blocking Decision
不涉及使用者決策。dev 補完 B1～B5 後送回 Reviewer 複核；P1 可以先派。

## Next Governed Action
Manager 把 Q1～Q7 轉問使用者，同時請 claude-dev 補 B1～B5。

## Invalidation Reason
N/A

---

# 第 2 輪（dev #1379 修訂後）

- Review State: PASS
- Verdict: PASS
- Review Basis: `docs/plans/windows-and-herdr-pin.md` 181 行（LF，未提交）；新增的 §3.1 B1～B6 表格；§1、§2.3（第 82-86 行）、§3、P1、P2、P4、§5、§6 都有同步修改。kit 的 teams 雜湊仍然是 `55d1351e…`。
- Intent Alignment: Pass。
- Execution Readiness: Pass。
  - B1～B5 都寫出了失敗情境、P2 的做法和測法。
  - B5 列進 P4 和 §5。
  - 鎖版加上「只接受 stable」（版本字串規則，並要求 `prerelease=false`），以及平台對應表（`arm64` 對到 `aarch64`，對不到的平台就停下）。
- Blocking Findings: 無。
- Advisory Findings（P2 實作時處理，審查 P2 時我會照這兩點驗）：
  1. **B1 bash 選檔的順序寫反了**（§3.1 第 127 行）。bash 登入時只讀 `~/.bash_profile`、`~/.bash_login`、`~/.profile` 三個檔中**第一個存在的**。如果 `~/.bash_profile` 存在，寫進 `~/.profile` 就不會生效。正確順序是：`~/.bash_profile` 存在就寫它，否則寫 `~/.profile`。P2 的測試要加「已有 `~/.bash_profile`」這個案例。
  2. **B4「install.sh 開頭檢查自己有沒有 CR」不可靠**（第 130 行）。檔案真的是 CRLF 時，用 `./install.sh` 執行，shebang 的 `bash\r` 就先失敗了，檢查根本不會跑到；用 `bash install.sh` 執行，`set -euo pipefail\r` 會先報錯。真正有效的是 `.gitattributes` 加上 README 的說明。如果要保留自我檢查，要用含 CRLF 的複本，分別測 `./install.sh` 和 `bash install.sh` 兩種執行方式，確認真的能印出說明。
- Blocking Decision: None。
- Next Governed Action: Manager 把 §4 的 Q1～Q7 轉問使用者；使用者確認後，依 P1→P2→P3 派工，P4 由使用者實測。
- Invalidation Reason: 第 1 輪的 REVISE 已經因為 B1～B5 補齊而解除。
