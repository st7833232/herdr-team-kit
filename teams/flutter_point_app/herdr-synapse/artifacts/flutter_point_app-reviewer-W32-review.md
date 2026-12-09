# W-32 驗收：herdr 版本鎖定（P1）

- 結論：**通過**。
- 範圍：herdr-team-kit 工作區新增 `herdr.lock`，改了 `install.sh`、`README.md`；沒有提交。

## 已驗證
- **herdr.lock**：4 個 SHA-256 和 `gh api repos/herdrdev/herdr/releases/tags/v0.9.5` 的 digest 逐一比對，全部相同。v0.9.5 是 `prerelease=false`。
- **和官方安裝程式等價**：官方 `install.sh` 下載後只做兩件事：比對 SHA-256，把檔案放到 `~/.local/bin`。kit 的 `ensure_herdr`（`install.sh:43-90`）做的事相同，只是改用 kit 內記錄的 SHA。
- **假 HOME 實測**：環境在 `/private/tmp/claude-501/s/616254801608/scratchpad/w32.xKXg`，腳本 `run-w32.sh`、`ptyans.py`。真的從 GitHub 下載 v0.9.5 的 `herdr-macos-aarch64`。

| 案例 | 結果 |
| --- | --- |
| a 未安裝 | exit 0；裝好的檔案 SHA 等於 lock；`--version` 是 0.9.5 |
| b 已安裝且版本相符 | exit 0；沒有下載；顯示「符合 herdr.lock」 |
| c 版本不符（0.9.4），回答同意 | exit 0；問 1 次；新檔 SHA 等於 lock；備份 1 份，而且等於舊檔 |
| d 版本不符，回答不同意 | exit 1；舊檔沒動；沒有備份；有「已停止」說明 |
| d2 版本不符，沒有終端機可問 | exit 1 |
| e lock 的 SHA 錯 | exit 1；沒有安裝；有「SHA-256 不符」訊息；暫存目錄沒有殘留 |
| f herdr 在其他目錄（模擬 brew，0.9.4） | exit 1；沒有下載；`~/.local/bin` 沒有產生 herdr；訊息指出路徑 |
| g herdr 在其他目錄但版本是 0.9.5 | exit 0；判定符合（可以接受） |

- **W-27／W-29 回歸**：用的 stub herdr 會回報 0.9.5，環境在 `w27.jycG`。M1、M2、H1、H2（同意和不同意）、L1、L3 的結果都和上一輪驗收一樣。上一輪已知的「同一秒內連跑兩次，第二次的備份會蓋掉第一次的」仍然存在，Manager 已決定不處理。
- **靜態檢查**：
  - `bash -n` 三支腳本用 `/bin/bash` 3.2 都通過。
  - CRLF 全部是 0。
  - 變數緊鄰中文的只有 `install.sh:110` 的註解，不會展開。
- **真實環境沒被動到**：
  - `~/.local/bin/herdr` 的修改時間仍是 Oct 16，SHA 開頭仍是 `fb77c2232a05`，沒有產生 `.bak`。
  - `~/.config/herdr` 只有 `herdr-server.log` 有更新，這是 herdr 執行時本來就會寫的，沒有設定檔被改。
  - `~/.zprofile`、`~/.claude/settings.json` 的修改時間沒變。
  - teams 快照的雜湊仍是 `55d1351e…`。

## 未驗證
- Linux 和 Intel Mac 的實際下載：只核對了 digest。
- herdr 正在執行時換版，之後重開的實際行為。
