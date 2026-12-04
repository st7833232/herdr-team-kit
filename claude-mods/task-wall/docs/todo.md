# Todo

> 狀態：Active
> Owner：Claude Code（主 agent）
> 參考：`docs/plans/`

## Active Items

| ID | Item | Stage | Priority | Plan | Owner | Next Step |
|---|---|---|---|---|---|---|
| T-20261113-team-new | S-17 開新團隊腳本的第一次實跑 | 單元、dry-run、版面實測 Done | 中 | `docs/plans/task-wall-plan.md` S-17 | 使用者 | `cd <專案>` → `herdr --session <名>` → shell pane 執行 `herdr-team-new <團隊>`；確認 4 位成員在 2x2、右側牆有畫面、`herdr-synapse schedule list --team <團隊>` 有排程、兩個規則檔已建立；再補上規則檔的（待填） |
| T-20261113-resume-upgrade | S-16 復工時換版的後續觀察 | 單元 Done、skis 實測 codex 換版 Done | 中 | `docs/plans/task-wall-plan.md` S-16 | 使用者 | 下次 claude 出新版時停工→復工，確認 Claude 成員換版後 session 不變；觀察 codex 在 `check_for_update_on_startup = false` 下是否仍自己更新（看 `~/.codex/packages/standalone/current` 的時間）；webhtv-dev 要用時，在它的 tab 建牆 pane，或手動跑 `herdr-upgrade --team webhtv-dev` |
| T-20261112-wall-pane-actions | S-15 獨立牆的停工／復工／交接、滑鼠、ctx 顏色實環境檢視 | 單元 Done、s→n 取消實測 Done | 高 | `docs/plans/task-wall-plan.md` S-15 | 使用者 | 在 skis 牆上：用滑鼠點「s ⏸ 一鍵停工」那行→看到確認→按 y，確認成員收到停工並陸續顯示「⏸ 已靜音」；再按 r→y 復工；對一位成員按數字→y 交接（codex 會自動換新 session 接續）；看 ctx 顏色 |
| T-20261112-tab-wall-pane | S-14 一個 tab 一面牆的實環境檢視 | 單元 Done、skis 切換實測 Done | 高 | `docs/plans/task-wall-plan.md` S-14 | 使用者 | 在 skis 用滑鼠點四個 agent pane，確認右側牆跟著切換；在一位成員 Claude 執行 `/reload-plugins` 或重開，確認它自己的牆不再自動開；其他專案要用時照 spec BR-16「版面」排好再執行 `node ~/claude-mods/task-wall/pane/wall-pane.ts --team <team>` |
| T-20261112-codex-handoff-renew | S-13 codex 交接後自動換新並接續的實環境檢視 | 單元測試 Done，待看 | 高 | `docs/plans/task-wall-plan.md` S-13 | 使用者 | manager 視窗 `/reload-plugins` → 對 codex-dev 按「交接」→ 確認依序出現 toast「已交接，正在換新 session」「已換新 session，已請它照交接檔接續」，worktree 選單被自動選掉（不用手按），codex 新 session 讀了交接檔並繼續 |
| T-20261112-herdr-locale-patch | 本機 herdr-synapse `daemon.py` 的 LC_ALL=C 暫時修補 | 本機已修 | 中 | `docs/plans/task-wall-plan.md` S-13 連帶處理 | 使用者 | 上游修好前，`herdr-synapse update` 後要重新修補並重啟 daemon；上游修好後移除 |
| T-20261020-handoff-button | S-11 成員交接按鈕的實環境檢視 | 單元測試 Done，待看 | 中 | `docs/plans/task-wall-plan.md` S-11 | 使用者 | manager 與一位 Claude 成員都 `/reload-plugins` → manager 按該成員的「交接」，確認按下瞬間變成灰字「正在請 X 交接…」、回來後恢復按鈕 → 成員這一輪結束後，確認自動寫摘要、`artifacts/<名字>-handoff.md` 有內容、對話被清空並以摘要接手 |
| T-20261016-stop-feedback | S-10 停工／復工按下立刻有回饋的實環境檢視 | 單元測試 Done，待看 | 中 | `docs/plans/task-wall-plan.md` S-10 | 使用者 | manager 視窗 `/reload-plugins` → 按 s，確認標題立刻變「⏳ 停工中…」、按鈕換成灰字；跑完出現復工按鈕後按 r，確認「⏳ 復工中…」 |
| T-20261015-post-headline | S-09b 閒置 headline 來自貼文時顯示全文的實環境檢視 | 單元測試 Done，待看 | 中 | `docs/plans/task-wall-plan.md` S-09b | 使用者 | manager 視窗 `/reload-plugins`，等某成員 task 超過 30 分鐘、headline 變成貼文時，看那一列是否顯示全文（不再是「Manager：W-119 現在 rea…」這種） |
| T-20261015-full-titles | S-08 標題完整顯示的實環境檢視 | 單元測試 Done，待看 | 中 | `docs/plans/task-wall-plan.md` S-08 | 使用者 | `/reload-plugins` 後看長標題有沒有完整換行、待排的按鈕版面是否正常 |
| T-20261015-settle-toast | S-07 settle 提示的實環境驗收（AC-017） | 單元測試 Done，待實測 | 中 | `docs/plans/task-wall-plan.md` S-07 | 使用者 | manager 視窗執行 `/reload-plugins` → 讓成員執行一次 `work done` → 確認 5 秒內跳出 toast |
