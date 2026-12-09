# Manager 交接（flutter_point_app-claude-manager）

更新：2026-12-01，W-23 完成後。

## 目前目標
升級、平板版面、UI 重構都已完成並推送；等使用者決定下一項（例：雲端多人共用實作）。

## 已完成並推送 origin/main
- 1d2b8a0 升級 Flutter 3.47／Dart 3、null-safety（W-6～W-10）
- 58f13b2 平板版面修正＋雲端計畫文件（W-12、W-11 計畫）
- e06e43e 換掉 hidden_drawer_menu（Drawer＋IndexedStack＋ScreenSync）、卡片改回 1×4（W-14、W-15）
- W-13 Android 平板截圖補拍（只產證據）
- e5f522a UI 重構：M3 淺深主題、手動切換保存、字級 24、標題「金德成客戶紅利系統」（W-16、W-17）
- f381c7a 查詢參數化修單引號、紅利頁手機 10 碼、市話查詢修正（W-19）
- f324e82 郵遞區號層級一（3 碼帶縣市區；W-21、W-22）；層級二使用者決定不做
- 8df4d7f 郵遞區號提示改「3 碼」（W-23），maxLength 維持 6
- W-18 Dependabot 調查：2 則 archive 警示已於 11-30 自動 fixed，不需處置（報告 W-18/report.md）

## 目前狀態
- 沒有進行中的工單，成員待命。
- 待使用者下令：雲端 Firestore 實作（docs/plans/cloud-firestore-multiuser.md，Q1～Q10）。
- 預覽頁：https://claude.ai/artifact/C7pbMjT6f5CLsrVsjGRC8R ；字級對比頁：https://claude.ai/artifact/Rutg84m1jRr6GemAKYVqGg

## 已知狀況
- reviewer 輸入框常被 Claude Code 建議文字卡住（draft_present），用 `herdr pane send-text w1:p5 " "` 清掉。
- 主機負載常 >8，模擬器截圖慢；iPad 橫向因 Xcode 27 無 Simulator.app 無法驗證。
- 閒置監控每 30 分鐘到期需重開：`python3 -u ~/.local/bin/herdr-idle-watch flutter_point_app`。
- task-wall 自動啟動外掛 ~/claude-mods/task-wall/herdr-plugin 已連結，尚未在 herdr 重開時實測。

## Resume Prompt
讀 /Users/chengchenchih/GIT/flutter_point_app/.herdr-synapse/flutter_point_app/artifacts/flutter_point_app-claude-manager-handoff.md 接手，先跑 herdr-synapse board --new／ack、work list、who。

---

# 交接摘要

## 目前目標
擔任 herdr 團隊 `flutter_point_app` 的 Manager（`flutter_point_app-claude-manager`）：規劃、派工、例行關心成員，一般技術決策自己決定。只有提交／推送、正式發布、新範圍實作、只有使用者能做的操作要問使用者。

目前**沒有進行中的工單**，三位成員（claude-dev、reviewer、codex-reviewer）都在待命。

使用者最近的重點是：把 herdr 團隊打包，讓另一台電腦 clone 後直接建團隊。不需要開發環境。

## 已完成
**flutter_point_app（全部已推送 origin/main，最新 `56ff3e7`）**
- `1d2b8a0`：升級 Flutter 3.47.9／Dart 3、改成 null-safety；歷程時間改記台灣時間，舊紀錄回溯修正；Android 13 以上和 iPad 的匯出／匯入。
- `58f13b2`：平板版面修正，加上雲端計畫文件。
- `e06e43e`：主選單換成內建 Drawer＋IndexedStack，加 ScreenSync；會員卡片 1×4。
- `e5f522a`：UI 重構：Material 3 淺色／深色主題、手動切換並保存、字級 24、標題「金德成客戶紅利系統」。
- `f381c7a`：查詢參數化（修正單引號問題）、紅利頁手機查詢改 10 碼、修正市話查詢。
- `f324e82`、`8df4d7f`：郵遞區號層級一（3 碼帶出縣市區）。層級二由使用者決定不做。
- `56ff3e7`：規格文件 `docs/specs/zipcode-field.md`。

**herdr-team-kit（私人庫 https://github.com/st7833232/herdr-team-kit ，本機 `~/GIT/herdr-team-kit`，最新 `68b9f47`）**
- `98a373b`：初版，含 install、restore、snapshot 三個腳本、README、claude-mods、範本、團隊快照。
- `03d4057`：README 把開發環境改成選配。
- `b361c7c`：`install.sh` 缺 git、python3、node（含版本低於 22.6）、codex 時，先問使用者，同意就用 brew 自動安裝。
- `68b9f47`：快照更新到 2026-12-08 14:49。

**任務牆自動啟動外掛**：`~/claude-mods/task-wall/herdr-plugin/`，已經用 `herdr plugin link` 連結。

## 未完成
- **Manager 交接檔過期**：`/Users/chengchenchih/GIT/flutter_point_app/.herdr-synapse/flutter_point_app/artifacts/flutter_point_app-claude-manager-handoff.md` 只寫到 W-23，缺 W-24 和 herdr-team-kit 的事，快照裡的也是這個舊版。已經建議使用者先補到最新、再跑一次 `snapshot-team.sh` 並推送，使用者還沒回覆。
- **等使用者決定（都已問過）**：
  1. 雲端多人共用要不要開始。計畫是 `docs/plans/cloud-firestore-multiuser.md`，有 Q1～Q10 要使用者回答。建議先做 C1（存取規則和測試，不需要 Firebase 專案）；估計純開發 11～20 小時。
  2. 舊版平板換憑證：
     - 選項 1（建議）：到 Windows 找 `C:/KeyStore/key1.jks`，用舊憑證直接覆蓋安裝。
     - 選項 2：寫「匯出、重裝、匯入」的換機步驟並演練。
     - 選項 3：兩個一起做。
- **herdr-team-kit 還沒在第二台電腦實際跑過。**

## 改過的檔案
- `/Users/chengchenchih/GIT/herdr-team-kit/install.sh`
  - 開頭約 L13～L60（`ask`、`works`、`node_ok`、`brew_or_die`、`need` 幾個函式，以及「== 0 檢查必要工具」）：缺工具時詢問後用 brew 安裝。
    - 用「能不能執行」判斷工具在不在，避開 macOS 沒裝開發者工具時的 git、python3 空殼。
    - 沒有終端機可問時，一律當作不同意並停下。
    - codex 先試 `brew install --cask codex`，失敗再改 `brew install codex`。
  - 後段：安裝 herdr-synapse 外掛（固定 ref `395b44c21a47a67a2303da3ae6b461ce7ffcb8f6`）、`install-cli`、`herdr integration install claude/codex`、`herdr-synapse hooks install claude`、claude-mods（既有的先備份）、指令捷徑、`herdr plugin link` 任務牆、`claude plugin install *@local-mods`、範本。
- `/Users/chengchenchih/GIT/herdr-team-kit/restore-team.sh`：herdr-team-up 建好團隊之後執行。
  - 帶入 artifacts、CLAUDE.local.md、AGENTS.override.md（舊檔會先備份）。
  - 舊看板、成員文件、state 放到 `artifacts/_previous-machine/`。
  - 寫入 `.git/info/exclude`。
  - 最後列出交接檔路徑。
- `/Users/chengchenchih/GIT/herdr-team-kit/snapshot-team.sh`：在這台電腦把 `~/claude-mods`、範本、專案的 `.herdr-synapse/<team>`、兩個 local md、state（board、work、schedules、rules、audit、instructions、work-list）同步進庫，並掃描機密。
- `/Users/chengchenchih/GIT/herdr-team-kit/README.md`：使用步驟（`install.sh` → clone 專案 → 在 herdr 外執行 `herdr-team-up flutter_point_app` → `restore-team.sh`）、開發環境為選配、brew 自動安裝說明、限制。
- `/Users/chengchenchih/claude-mods/task-wall/herdr-plugin/herdr-plugin.toml`、`bin/herdr-wall-restore`：herdr 啟動後 90 秒內，在停在 shell 提示字元的 task-wall 窗格執行 `node pane/wall-pane.ts --team <團隊>`。
- `/Users/chengchenchih/claude-mods/task-wall/docs/completed.md`：新增 `C-20261130-wall-auto-restore` 一列。
- `/Users/chengchenchih/GIT/flutter_point_app/.git/info/exclude`：排除 CLAUDE.local.md、AGENTS.override.md、.herdr-synapse/。
- `/Users/chengchenchih/.claude/projects/-Users-chengchenchih-GIT-flutter-point-app/memory/manager-unstick-members-myself.md`，以及同資料夾的 `MEMORY.md`：成員 draft_present 時由 Manager 自己解卡。

## 注意事項
- **開場**：
  - 執行 `herdr-synapse board --new`、`herdr-synapse ack`。
  - 用 Monitor 執行 `python3 -u ~/.local/bin/herdr-idle-watch flutter_point_app`，timeout 30 分鐘，到期重開。
  - 排程 s1 存在，每 10 分鐘例行關心。
- **看板系統常常變慢**（`who` 有時要 2～5 分鐘）：例行關心用 `run_in_background` 執行 `herdr-synapse who | grep -c draft_present`。
- **成員卡住時 Manager 自己處理**（使用者明確要求，不要叫使用者按）：
  - 輸入框是卡住的通知文字：`herdr pane send-keys <pane> Enter`。
  - 輸入框是 Claude Code 的建議文字：`herdr pane send-text <pane> " "`。
  - 先執行 `herdr pane list` 確認窗格編號。之前是 claude-dev w1:p2、codex-reviewer w1:p4、reviewer w1:p5、任務牆 w1:p6。
- **herdr 重開後版面跑掉**：在該 session 的 shell 窗格執行 `herdr-team-new --layout <團隊名>`。這段指令是固定的，只有團隊名稱會換。它只重排版面、需要時啟動任務牆，可以重複執行。
- **bash 腳本的陷阱**：`$var` 緊鄰中文字會被 bash 讀成變數名稱的一部分，造成 unbound variable；一律寫成 `${var}`。
- **已驗證**：
  - flutter_point_app 每次提交前 analyze 0 error、測試全部通過（最後是 88 個）。
  - restore-team.sh 在假專案上測過。
  - install.sh 的新函式用假 brew 模擬過回答 y 和 n。
  - 從 GitHub 重新 clone，確認內容完整、腳本可執行。
  - 機密掃描沒有發現 token 或密碼實際值。
- **未驗證**：
  - install.sh 實際用 brew 安裝，以及整個流程在第二台電腦上跑。
  - 任務牆在 herdr 重開後自動打開。
  - iPad 橫向（Xcode 27 無法旋轉模擬器）、實機、正式版簽章。
- **使用者已經做的決定**：
  - 新電腦只建團隊，不需要 Flutter、Android、Xcode。
  - herdr-team-kit 用私人庫、團隊狀態全部帶過去、只打包 herdr 需要的 hook。
  - 字級 24；刪除按鈕維持實心紅色；紅利頁手機 10 碼；郵遞區號不存、maxLength 6。
  - App 只裝在店內平板。
- **限制和風險**：
  - 對話不會搬到新電腦，靠交接檔接手；新電腦的看板從新的開始。
  - 兩台電腦不要同時跑同一個團隊；換過去後，舊電腦要停掉例行排程（只能在 Claude 外操作）。
  - `android/key.properties` 已經在版控裡，含簽章密碼，使用者還沒決定要不要處理。
- **成員規則**：一律用台灣繁體中文；Codex 只接 Claude 做不到的工作；成員只改工作區、不提交。

## 更新 2026-12-08 15:51（generation 4 接手後）
- W-25 審查 kit（報告 artifacts/W-review-team-kit.md）→ W-27 修 H1/H2/M1/M2/M3/M5、W-29 修 L1/L3/L4/L5（L2 不做）→ W-28 驗收通過（W-28-checklist.md 末節）。
- W-26：main 56ff3e7 analyze 0 error、test 88 通過。
- W-30：docs/analysis/signing-secrets.md（flutter_point_app 工作區，未提交），審查通過；建議 A（untrack＋範例檔）＋B（使用者在 Windows 用 keytool 換密碼），不做 C。
- 使用者新需求：herdr 建團隊要支援 Windows、鎖定 herdr CLI 版本。W-31 計畫 ~/GIT/herdr-team-kit/docs/plans/windows-and-herdr-pin.md 審查 PASS：原生 Windows 不可行（herdr-synapse 僅 macOS/Linux），建議 WSL2（P2，B1～B6 卡點已列）。
- W-32（P1 鎖版）完成並驗收通過（artifacts/flutter_point_app-reviewer-W32-review.md）：herdr.lock＝0.9.5＋4 平台 SHA-256、install.sh ensure_herdr、--herdr-only、README。
- kit 工作區全部未提交：install.sh、restore-team.sh、snapshot-team.sh、README.md、herdr.lock、docs/plans/、teams/ 4 個快照檔。提交前要重跑 snapshot-team.sh flutter_point_app /Users/chengchenchih/GIT/flutter_point_app。
- 等使用者回覆：A 推送 kit／B 雲端 C1／C 平板憑證／D 帶 ~/.claude/CLAUDE.md／E key.properties／F Windows 路線（WSL2 建議）／G 鎖版 0.9.5／H 有無 Windows 實測機／I 是否寫 update.version_check=false。F 回覆後派 P2（WSL2/Linux 分支，注意 reviewer 兩點：bash_profile 選檔、CR 自檢）。
