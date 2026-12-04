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
