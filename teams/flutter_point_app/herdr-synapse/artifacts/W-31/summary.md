# W-31 摘要：herdr-team-kit 支援 Windows，並鎖定 herdr 版本（可行性與計畫）

- 只新增 `~/GIT/herdr-team-kit/docs/plans/windows-and-herdr-pin.md`（副本 `windows-and-herdr-pin.md`），沒有提交。
- kit 其他檔案、`teams/`、`~/.config/herdr`、`~/.claude` 都沒有動，也沒有安裝或升級 herdr。

## 結論
- **原生 Windows 不可行**：herdr 本身支援 Windows，但 herdr-synapse 明確不支援 Windows。
  - 宣告：`platforms = ["macos","linux"]`、README「Windows is not supported」、CI 只有 macOS 和 Ubuntu。
  - 程式依賴 POSIX：fcntl、AF_UNIX、fork／setsid、SIGALRM、killpg、curses、sh 啟動器與 hook。
  - 這屬於上游，kit 改不了。
- **建議走 WSL2**：在 WSL2 裡整套都是 Linux 版。kit 只要補 `install.sh` 的 Linux（apt）分支和 README；另外要真實的 Windows 電腦實測。
- **鎖定 herdr 版本**：
  - 官方 `install.sh` 不能指定版本，`install.ps1` 只能用 LocalPackage 參數間接做到，brew 實際上不能裝舊版，`herdr update` 也不能指定版本。
  - 建議 kit 自己記錄版本和各平台 SHA-256（`herdr.lock`），從 GitHub release 下載驗證後安裝；版本不同時詢問、備份，超出 0.8.2～0.9.x 就停下。
  - 鎖版的必要性：herdr-synapse 只支援 herdr 0.8.2～0.9.x。
- **和 `herdr-upgrade` 的關係**：它不升級 herdr 本體，只更新 claude 和 codex，並在整合過期時重裝整合，所以和鎖 herdr 沒有直接衝突。只有要連 claude、codex 一起鎖時才衝突，到時改帶 `--no-update`。
- **需要使用者決定的 7 個問題**：見計畫 §4。

## 證據
- 本機程式的行號：計畫 §1、§2.4 的表格都有列。
- 公開資料：`sources/` 保存了 2026-12-08 抓下來的 herdr `install.sh`、`install.ps1` 文字，herdr.dev 文件的純文字（`cli`、`cfg`、`integ`、`plug`、`sock`、`tr`），以及 herdr-synapse 的 `herdr-plugin.toml`、README 第 330-340 行。
- 公開資料是由一個子 agent 查的（只讀公開網站和 GitHub API，沒有送出專案或使用者資訊）。我親自對過的關鍵內容：
  - synapse 的 `platforms` 和 README 的「Windows is not supported」。
  - `install.sh:5-6` 寫死 manifest 網址。
  - `install.ps1:2-11` 的參數沒有 Version。

## 未驗證
- Windows 和 WSL2 都沒有實機（這台是 Mac）。其他未驗證項目見計畫 §5。
