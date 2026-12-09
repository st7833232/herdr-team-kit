# W-29 摘要：修 herdr-team-kit 低嚴重度 L1、L3、L4、L5

- 對象：`~/GIT/herdr-team-kit` 工作區，沒有提交。
- 這次改了 `install.sh`、`restore-team.sh`、`snapshot-team.sh`。W-27 的修改都保留，`README.md` 這次沒動。
- `teams/` 底下 4 個原本就沒提交的快照檔沒有動。L2 依工單不做。
- `diff-all-W27-W29.txt` 是 W-27 加 W-29 的完整差異。

## 改了什麼
- **L1** `install.sh`：判斷 `~/claude-mods` 要不要備份時，`diff -rq` 加上 `-x .DS_Store -x node_modules`，和 `snapshot-team.sh` 的排除項一致。macOS 內建的 Apple diff 支援 `-x`，我實測過。
- **L3** `restore-team.sh`：專案已有 `AGENTS.md` 時，跳過 `AGENTS.override.md`，並印出「⚠ 略過 AGENTS.override.md：專案已有 AGENTS.md…；需要時手動參考 <快照路徑>」。`CLAUDE.local.md` 照常還原。
- **L4** `snapshot-team.sh`：
  - 機密掃描加上 `(store|key)Password[[:space:]]*=[[:space:]]*[^[:space:]]`。用 POSIX 字元類別而不用 `\s`，是因為 macOS 內建的 BSD grep 也要能跑。只列出檔名，不印出值。
  - 另外用 `find` 找 `*.jks`、`*.keystore`，找到就列出並警告。
  - 兩者都只警告，不中止。
- **L5** `snapshot-team.sh`：找不到 `TEAM_STATE` 時，印出「⚠ 找不到 <路徑>，state/ 沒有備份（herdr session 名稱可能和團隊名不同）」。

## 驗證（`results.txt`，各情況的輸出在 `*.txt`）
- `bash -n` 三支都通過，`/bin/bash` 3.2.57 和 brew 的 bash 都有檢查（`bash-n.txt`）。
- 真實 HOME 沒有執行 install 或 restore。`snapshot-team.sh` 是複製到 scratchpad 的假 kit 裡跑的，搭配假 HOME 和假專案，沒有寫到真的 kit 或專案。
- **L1**（假 HOME，用 W-27 的替身 herdr、claude、codex）：
  - 第 1 次安裝後，在 `~/claude-mods` 加 `.DS_Store` 和 `node_modules/`，再重跑：沒有產生 `claude-mods.bak-*`（0 個）。
  - 對照組：改一個一般檔再重跑，產生 1 個備份，行為正確。
- **L3**（假專案，用真的 `teams/flutter_point_app` 快照，只讀）：
  - 專案有 `AGENTS.md`：沒有建立 `AGENTS.override.md`，有印出略過提示，`CLAUDE.local.md` 照常還原。
  - 對照組，專案沒有 `AGENTS.md`：`AGENTS.override.md` 照常還原。
- **L4**（假專案放了假密碼檔）：
  - 抓到 `storePassword=FAKE…`、`keyPassword = FAKE…`。
  - `clean.md` 沒被列出。
  - `upload.jks`、`release.keystore` 都被列出並警告。
- **L5**：
  - 沒有 TEAM_STATE 時有警告。
  - 對照組：建好 TEAM_STATE 後沒有警告，`board.jsonl` 有備份。

## 注意
- L4 的規則照工單寫，會誤報 gradle 的寫法 `storePassword = keystoreProperties['storePassword']`，也就是值是變數參照、不是密碼的情況（`gradle-ref.txt`）。因為只警告，影響不大。
- 我用同一條規則唯讀掃了目前 kit 的 `claude-mods/`、`teams/`，0 個檔命中，所以現有快照不會多出警告。掃描時沒有印出任何值。

## 未驗證
- 沒有在真的第二台 Mac 上跑。
- 沒有對真實專案跑 `snapshot-team.sh`（工單禁止）。
