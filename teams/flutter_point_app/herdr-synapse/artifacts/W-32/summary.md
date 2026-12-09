# W-32 摘要：herdr-team-kit P1，鎖定 herdr CLI 版本（mac、Linux）

- 只改 `~/GIT/herdr-team-kit` 工作區，沒有提交：
  - 新增 `herdr.lock`。
  - 修改 `install.sh`、`README.md`（差異在 `diff-install-README.txt`）。
- W-27、W-29 的修改都保留，`teams/` 沒動。
- P2（WSL2、apt 分支）照工單不做，也沒寫 `~/.config/herdr`。
- 真實的 `~/.local/bin/herdr` 沒動：修改時間仍是 10/16，SHA-256 開頭仍是 `fb77c2232a05`。

## 改了什麼
- **`herdr.lock`**：
  - `version=0.9.5`。
  - 4 個平台的 SHA-256，取自 GitHub release 的 digest，v0.9.5 是 `prerelease=false`。
  - 註解寫了規則和取得 digest 的指令（已去掉 `sha256:` 前綴，並實測過）。
- **`install.sh` 的 `ensure_herdr`**（取代原本「找不到 herdr 就停下」）：
  - 驗證 lock：版本要是 `x.y.z`（preview 不行），要在 0.8.2～0.9.x 內，要有這台平台的 SHA。
  - 平台對應：Darwin／Linux 加上 arm64／aarch64／x86_64，對到 `herdr-<os>-<arch>`。
  - 已裝而且版本相同：略過。
  - 已裝但不在 `~/.local/bin`（例如 brew 裝的）：停下，請使用者先移除。
  - 版本不同：用 `ask` 詢問。同意就備份成 `herdr.bak-<時間>` 再換；不同意，或沒有終端機可問，就停下。
  - 下載流程：
    - 用 curl 下載到 `mktemp -d`，比對 SHA-256，不符就刪掉並停下。
    - 執行 `--version` 自檢。
    - 用 `mv` 原子替換，已在跑的 herdr 不受影響。
    - 把 BIN 加進這次執行的 PATH。
  - 新增 `--herdr-only`：只做 herdr 這一步。
  - 換版後提醒要重開 herdr、重裝整合。完整執行時，第 2 步本來就會重裝整合。
- **`README.md`**：
  - 前提不再要求先裝 herdr。
  - 新增「herdr 版本」一節：行為、`--herdr-only`、不要執行 `herdr update`、`herdr-app`／`herdr-core` 不受影響、手動升級流程（改 lock 後提交）。

## 驗證（假 HOME，`results.txt`，每種情況的輸出在 `1-*.txt`～`7b-*.txt`）
- 下載都是真的從 GitHub 下載 v0.9.5 的 `herdr-macos-aarch64`，放到 scratch 的假 HOME。
- 要回答詢問的情況，用 `drive-pty.py` 模擬終端機回答 y 或 n。

| # | 情況 | 結果 |
| --- | --- | --- |
| 1 | 沒裝 herdr | exit 0，裝好的檔案 SHA 等於 lock，`--version` 是 0.9.5 |
| 2 | 版本相同（重跑） | exit 0，沒有下載，顯示「符合 herdr.lock」 |
| 3 | 版本不同（假 0.9.4），回答同意 | exit 0，新檔 SHA 等於 lock，備份檔等於舊檔 |
| 4 | 版本不同，回答不同意 | exit 1，舊檔沒動，沒有備份 |
| 4b | 版本不同，沒有終端機可問 | exit 1 |
| 5 | herdr 在其他目錄（模擬 brew） | exit 1，`~/.local/bin` 沒有產生 herdr |
| 6 | lock 的 SHA 錯 | exit 1，有下載，但「SHA-256 不符…沒有安裝」 |
| 6 | lock 版本 0.10.0、0.8.1、preview 字串，或缺這台平台的 SHA | 都是 exit 1，**沒有下載** |
| 7 | 完整安裝（替身 herdr 回報 0.9.5） | exit 0，有印「安裝完成」 |
| 7b | 完整安裝，hook 安裝失敗（W-27 M1 回歸） | exit 1，沒有印「安裝完成」 |

- 下載用的暫存目錄沒有留下。
- `bash -n` 三支都通過，`/bin/bash` 3.2.57 和 brew 的 bash 都有檢查（`bash-n.txt`）。

## 未驗證
- Linux 的實際下載和安裝：這台是 Mac，只驗了 macOS arm64；Linux 的 SHA 只核對了 release digest。
- Intel Mac（x86_64）的實機。
- herdr 正在執行時換版，之後重開的實際行為。
