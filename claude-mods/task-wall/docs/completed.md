# Completed

> 狀態：Active
> Owner：Claude Code（主 agent）
> 參考：`docs/todo.md`、`docs/plans/`、`docs/decisions/`、`docs/specs/`

---

## 已完成項目

| ID | 日期 | 完成事項 | 來源 / 追溯 |
|---|---|---|---|
| C-20261012-task-wall | 2026-10-12 | herdr 任務牆 mod，以使用者範圍安裝（`task-wall@local-mods`）。<br>**功能：**<br>• 團隊成員的 Claude 會自動把牆開在 CLI 右邊。<br>• manager 看全隊牆，可以指派工作，也有一鍵停工和復工。<br>• 一般成員看「我的工作」和待排工作，可以用數字鍵認領。<br>**驗證：**<br>• 單元測試 44/44 通過。<br>• 在測試團隊實測 AC-001～012、014、015；AC-013 只有單元測試。<br>• 使用者已在 webhtv-dev 完成驗收。<br>**主要修正：**<br>• 「正在做」改成取最近一次認領的項目。<br>• 停工順序改為先通知、等停下、再靜音。<br>• 插話冷卻時改發 urgent。<br>• 只有互動式 session 會自動開牆。<br>• 拿掉 autoFocus，避免誤按 Enter 就執行動作。<br>• 指派前先重新確認。<br>• 停工途中離線的成員會移出等待名單。<br>**收尾：** 測試團隊已解散，w4 已關閉，`~/claude-mods-test` 已刪除。 | `docs/plans/task-wall-plan.md`、`docs/specs/features/task-wall.md`、`docs/decisions/0001-stop-resume-sequence.md` |
| C-20261012-task-wall-clear-fix | 2026-10-12 | 驗收後修正：`/clear` 之後牆一直顯示「載入中…」。<br>**根因：** `/clear` 會清空 `$.state`，但計時器還在跑，輪詢每次都把空的 gate 寫回去。<br>**修正：** gate 和停工的等停下名單都在模組裡另外存一份。<br>另外修正一個時間差問題：復工會先等正在靜音的那一輪輪詢做完，避免成員復工後仍被靜音。<br>**驗證：** 回歸測試 3 個，全部 47/47 通過；使用者已在 webhtv-dev 執行 `/reload-plugins` 再 `/clear`，牆在 5 秒內恢復（驗證通過）。 | `docs/plans/task-wall-plan.md`（驗收後修正）、`docs/specs/features/task-wall.md` BR-7 |
| C-20261012-hide-left-members | 2026-10-12 | 離線成員（`status=left`，herdr 移除後保留的墓碑紀錄）不再顯示在牆上；只有名下還有未完成工作時才顯示「✕ 離線 N 天」，方便改派。`hooks/wall.ts` 成員篩選；測試 54/54 通過（`claude plugin test`）。tsc 未安裝，未做型別檢查。 | `docs/specs/features/task-wall.md` Edge Case 1（使用者 2026-10-12 決定） |
| C-20261012-task-wall-titles | 2026-10-12 | S-05 標題顯示：牆上看得出每個人在做什麼。<br>**功能：**<br>• manager 牆改成直排。<br>• 「正在做」依顯示寬度切成最多 2 行，`+N` 保留在結尾。<br>• 去掉「大寫代碼＋分隔符號＋冒號」的前綴（`API：`、`10:30` 不算代碼）。<br>• 「…還有 N 項 ▸」可以展開和收回。<br>• 離線但名下還有工作的成員，也顯示他的工作。<br>**驗證：** 單元測試 57/57、validate、tsc 通過；使用者已在 webhtv-dev 執行 `/reload-plugins` 檢視通過。<br>**已知限制：** 直排後列變高，成員多時待排區會被擠出面板（D-13）。 | `docs/plans/task-wall-plan.md` S-05、`docs/specs/features/task-wall.md` BR-11 |
| C-20261013-background-mark | 2026-10-13 | S-06 背景執行標記：成員把 task 設成 `[背景] …` 或 `[5/9][背景] …`，牆上「▶ 正在做」的結尾就會顯示「 · 背景執行」。標記跟著同一個項目沿用，daemon 改寫 headline 也不會消失。<br>**驗證：** 單元測試 60/60、validate、tsc 通過；2026-10-13 在 webhtv-dev 實測，claude-dev 設了 `[背景]` 之後，使用者在它視窗的牆上看到「▶ W-87 … · 背景執行」（AC-016）。<br>**推廣：** 用法已寫進 webhtv-dev charter #2，並發 urgent 通知 #1551，3/3 位在線成員已讀。<br>**實環境未測（只有單元測試）：** 和 `[n/m]`、+N 一起出現，headline 被改寫後是否沿用，取消後是否消失。 | `docs/plans/task-wall-plan.md` S-06、`docs/specs/features/task-wall.md` BR-12 |

| C-20261015-full-headline | 2026-10-15 | S-09 閒置成員的完整 headline：成員沒有進行中的項目時，牆上那一行原本是 herdr-synapse 截成 24 欄的 headline（例如「等使用者：團隊規則 know…」），現在改成完整的 task 文字。<br>**做法：** 唯讀 herdr-synapse 的 `tasks/<成員>.json`。路徑在牆打開時用 `doctor --no-probe --no-fix --json` 查一次；只有截斷的 headline 是完整文字的開頭才替換，其他情況照舊顯示（D-14：唯一不透過 CLI 的地方）。<br>**驗證：** 單元測試 64/64、validate、tsc 通過；用 webhtv-dev 真實資料核對過比對規則；2026-10-15 使用者在 manager 視窗執行 `/reload-plugins` 後，看到自己那一列顯示完整文字。<br>**實環境未測（只有單元測試）：** 讀不到檔案或格式不對時退回原樣；超過 30 分鐘、headline 改用貼文時維持原樣。 | `docs/plans/task-wall-plan.md` S-09、`docs/specs/features/task-wall.md` BR-14 |

---

## 維護規則

- 每筆完成事項應可追溯到對應 plan、decision 或 spec
- 已移出 `todo` 的工作，在本檔保留最小摘要
- ID 格式 `C-YYYYMMDD-<kebab-slug>`
| C-20261020-ctx-color | 2026-10-20 | manager 牆上成員名字旁的 ctx % 依數值上色：<50% 綠（success）、50–79% 黃（warning）、≥80% 紅（error），以顯示的整數判斷；停工進度、離線、靜音維持原樣。使用者 2026-10-20 選定三段門檻。<br>**驗證：** 單元測試 68/68（新增門檻測試）、validate、tsc 通過。<br>**實環境未測：** 待使用者 `/reload-plugins` 後在 manager 視窗檢視。 | `hooks/register.tsx` `ctxColor` |
| C-20261130-wall-auto-restore | 2026-11-30 | herdr 重開只恢復 agent 窗格（session.json 存 agent_session），task-wall 窗格只存 cwd＋label，所以任務牆不會自動跑。新增 herdr 本機外掛 `herdr-plugin/`（`herdr plugin link`），startup 執行 `bin/herdr-wall-restore`：90 秒內輪詢，找標籤 task-wall 且停在 shell 提示字元的窗格，依同 tab 成員的 tokens.team 判斷團隊，執行 `node pane/wall-pane.ts --team <團隊>`。使用者 2026-11-30 選定此方案（選項 2），所有團隊適用。<br>**驗證：** at_prompt／team_of 自我檢查通過；對正在跑的任務牆執行一次不會重複啟動。<br>**實環境未測：** 需 herdr 重開一次確認自動啟動；記錄可用 `herdr plugin log list` 查。 | `herdr-plugin/bin/herdr-wall-restore`、`herdr-plugin/herdr-plugin.toml` |
