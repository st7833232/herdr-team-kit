# 交接摘要（task-wall）

> 更新：2026-10-16，S-10 完成單元測試。以下 §1～§12 是 2026-10-12 的內容，S-06～S-09b 見 plan §9 與 `docs/todo.md`。

## 最新（2026-11-13）S-17 開新團隊腳本
- 改動：新增 `bin/herdr-team-new`（symlink `~/.local/bin/herdr-team-new`）；spec BR-18、plan S-17、todo `T-20261113-team-new`；skis `.herdr-synapse/skis-dev/artifacts/team-template-steps.md`「新專案使用」改成用腳本。
- 已驗證：`--self-test`；`--dry-run`；版面搬移在 skis 用 4 個 shell pane 的暫時分頁實測（2x2 各 90x30＋牆 54x60），測完已關掉暫時分頁並把焦點還給 `team:skis-dev`。
- 未驗證：真的建團隊（會開 3 個 Claude＋1 個 codex）與 `schedule add` 由人執行；成員 Claude 在牆 pane 建好前啟動，可能各自自動開 mod 牆（pane 寬度 <144 欄時不會）。

## 最新（2026-11-13）S-16 復工時換版
- 改動：新增 `bin/herdr-upgrade`（symlink `~/.local/bin/herdr-upgrade`）；`pane/wall-pane.ts` 復工前先換版（`acting: 'upgrade'`，狀態顯示「⏳ 換版中…」）；`pane/wall-pane.check.ts` 新增換版狀態斷言；spec BR-17、plan S-16、todo `T-20261113-resume-upgrade`。
- 設定：`~/.claude/settings.json` env 加 `DISABLE_AUTOUPDATER=1`；`~/.codex/config.toml` 加 `check_for_update_on_startup = false`（備份在本次 session 的 scratchpad）。
- 已驗證：`herdr-upgrade --self-test`、`node --test pane/wall-pane.check.ts` 9/9、`claude plugin test` 81/81；skis 實際停工→復工：codex-dev 從 0.167.1 換到 0.168.0（pid 56909），resume 後是原本的對話，manager 收到 #395，全員收到 #396。
- 踩到的問題：第一次在牆 pane 裡直接跑 `codex update`，herdr 把牆 pane 認成 codex agent，`who` 和 `unmute --all` 都回 `not_a_member`，全隊停在靜音，由 agent 從外面 `unmute` 補救。已改成在獨立 session 裡更新（`start_new_session`，拿掉 `HERDR_*`），重測通過。
- 未驗證：Claude 成員的實際換版（目前沒有新版 claude）；`DISABLE_AUTOUPDATER=1` 下 `claude update` 能不能裝新版（這次只回 up to date）；codex `check_for_update_on_startup = false` 是否真的停掉自動更新；webhtv-dev 的實際換版（auto mode 擋下，未授權）。
- 牆 pane（skis w1:p8）已在 13:3x 重開，跑的是新程式。

## 最新（2026-11-13）S-13 修正：清空被吃掉時重送
- 現象：skis-dev 按 codex-dev 交接，codex 寫完交接檔回 #257，牆送 clear #260，但 codex 視窗被選中（focused）使 `/new` 排隊；01:52 operator 在 asks 視窗看過 #257，herdr 自動回 #261「Seen by the operator.」，`_add_pending` 用 nudge 取代排著的 clear → 沒有 `context_cleared` → 牆不送接手。
- 修正：`hooks/flows.ts` `followHandoffs` clearing 階段數輪詢，72 次（約 6 分）沒清空就重送 clear，最多 2 次，之後放棄並 toast；`hooks/register.test.ts` 新增 2 個測試。
- 已驗證（第一個修正時）：`claude plugin test` 79/79、變異檢查（RECLEAR_POLLS 改大 → 2 個新測試失敗）、`node --test pane/wall-pane.check.ts` 9/9、validate 通過。
- 補救：02:01Z 重送 clear #265，又被 manager 的提問 #268 取代；02:17Z 再送 #288 → `/new` #289 → 停在 worktree 選單 → 手動按 Enter → `context_cleared` #290 → 牆送接手 #291 → codex 回 #293 已接手（新 session …9f0a2e77）。
- 第二個修正：選單出現在 `context_cleared` 之前，舊流程互等。`currentWorktree` 改成在 clearing 階段每次輪詢都檢查並自動按 Enter（回傳是否需要人選、toast 只一次）；新增 2 個測試，共 81/81，變異檢查（移除輪詢中的檢查 → 1 個失敗）。
- 第三個修正（2026-11-13 使用者要求）：牆 pane 交接、一鍵停工按下立刻執行（復工仍要 y）（`pane/wall-pane.ts` `press`）；停工文字改成「急件・停工：馬上收尾手上這一步（存好進度、記下做到哪），然後停下…」（`hooks/flows.ts` STOP_TEXT，`--interrupt` 已是 urgent）。81/81、check 9/9。
- 02:23Z 使用者又按一次交接，舊牆仍停在 worktree 選單（因為沒重開），由 agent 手動按 Enter → #306 清空 → #307 接手 → #309 codex 已接手。
- 待辦：使用者在牆 pane（w1:p8）Ctrl-C 後重跑 `node ~/claude-mods/task-wall/pane/wall-pane.ts --team skis-dev`，新程式才生效（auto mode 擋下由 agent 重開）。
- 未驗證：執行中的牆 pane（pid 92449，11-12 15:00 啟動）還是舊程式，要等 codex 這次接手完後重開才會有重送功能；已安裝的 mod cache 0.1.0 也還是舊版。

## 最新（2026-11-12）S-13 codex 交接後自動換新並接續
- 改動：`hooks/register.tsx`（HANDOFF_TEXT 加「用 --kind handoff 回覆」、`awaiting`、`followHandoffs`、`currentWorktree`、`pickUp`）、`hooks/wall.ts`／`types/index.d.ts`（Row.kind）、`hooks/register.test.ts`（4 個新測試）、`hooks/stop.test.ts`（row 補 kind）；plan S-13、spec BR-15、todo `T-20261112-codex-handoff-renew`、`T-20261112-herdr-locale-patch`。
- 已驗證：75/75、變異檢查 7 項、validate、tsc。實環境（手動代跑各步）：clear → `/new` → `context_cleared` #8510 → 選 worktree 選單 → 接手 request #8512 → codex 回 #8517 已照交接檔接手。
- 未驗證：task-wall 自己跑完整段（manager 要先 `/reload-plugins`）。
- 本機暫時修補（待換）：`~/.config/herdr/plugins/github/herdr-synapse-d2a8b237b19c/herdr_team/daemon.py` `process_start_time` 加 `LC_ALL=C`，`herdr-synapse update` 會蓋掉。

## 最新（2026-10-20）S-11 成員交接按鈕
- 改動：`hooks/register.tsx`（`HANDOFF_TEXT`、`handoff()`、名字行 `handoff-<成員>` 按鈕）、`hooks/register.test.ts`（新測試）；`~/claude-mods/handoff/hooks/register.tsx`（`herdr()`、`handoffAsked()`、`prompt.submit` hook）、`~/claude-mods/handoff/hooks/handoff.test.ts`（engine 加 `cli`、3 個新測試）；plan S-11、spec BR-15、todo `T-20261020-handoff-button`。
- 追加防連按：`asking` 模組變數，送出中按鈕換灰字「正在請 X 交接…」。
- 已驗證：task-wall 71/71（含防連按 2 個測試）、handoff 10/10、變異檢查、兩邊 validate、tsc。
- 未驗證：實環境整段流程（待使用者在 manager 與成員視窗 `/reload-plugins` 後按交接）。
- 兩個 mod 共用「交接請求：」開頭字串，改一邊要改另一邊。

## 最新（2026-10-20）ctx 上色
- 改動：`hooks/register.tsx`（`ctxColor`，名字行的 note Text 加 color）、`hooks/register.test.ts`（`world` 加 `whoData`、新門檻測試）、`docs/completed.md` C-20261020-ctx-color。
- 已驗證：單元 68/68、validate、tsc。
- 未驗證：manager 視窗實際顏色（待使用者 `/reload-plugins`）。

## 最新（2026-10-16）S-10 停工／復工即時回饋
- 改動：`hooks/register.tsx`（`acting`、`setActing()`、標題與按鈕繪製）、`hooks/register.test.ts`（`slowPost`、新測試）、plan S-10、todo `T-20261016-stop-feedback`。
- 已驗證：單元 67/67、變異檢查、validate、tsc。
- 未驗證：manager 視窗實際按 s／r（待使用者 `/reload-plugins` 後檢視）。
- Resume Prompt：讀 `docs/plans/task-wall-plan.md` S-10 段落與 `docs/todo.md`，依使用者實測結果結案或修正。

## 1. Original Goal
**task-wall**：讓 herdr 團隊在每個 Claude agent 的 CLI 右側看到任務牆的 Claude Code mod。
- 位置：`~/claude-mods/task-wall`，已用 user 範圍安裝為 `task-wall@local-mods`。

## 2. Current Scope
- S-01a～S-05 全部 Done，plan 狀態和 Stage 都是 Done。
- `docs/todo.md` 的 Active Items 是空的。
- 下一步只會在使用者提出新需求時才開始。

## 3. Non-Negotiable Constraints
- **不要碰 webhtv-dev 的視窗**：不送按鍵、不送 prompt、不執行 `/reload-plugins`。驗收都由使用者自己做。
- **鍵盤操作**：一定要先確認牆的標題列出現「⌨ 鍵盤在牆上」，才可以按 Enter 或數字。
- 曾有另一個 session 同時改這個資料夾。發現檔案被別人改了，先問使用者，不要覆蓋。
- 回覆用台灣繁體中文；下一步用編號選項，建議的放第一個並標「（建議）」；要決定的事用選項問；動手前先列計畫，經確認才改；已驗證和未驗證要分開講。
- 文件都是 LF 換行。

## 4. Important Decisions
- S-05 的版面：使用者選「直排＋換行＋去掉代碼前綴」，並追加「…還有 N 項」的展開和收回（plan D-10～D-13，spec BR-11）。
- 離線成員：名下還有未完成工作才顯示，而且會顯示他的工作（spec Edge Case 1）。
- 停工和復工的順序照 ADR `docs/decisions/0001-stop-resume-sequence.md`。

## 5. Files Read
- `docs/plans/task-wall-plan.md`（標頭、§5 R-006、S-05 列、§9 S-05 段落、驗收確認）
- `docs/todo.md`、`docs/completed.md`、`docs/specs/features/task-wall.md` BR-11

## 6. Files Modified（本 session，只動文件）
- `docs/plans/task-wall-plan.md`
  - 標頭：狀態 Done、Stage Done、測試狀態改成單元 57/57，並註明 S-05 已檢視。
  - L84 R-006 → Verified；L139 S-05 → Done。
  - §9 S-05 段落標題改成 Done；「還沒驗證」那一行改成使用者檢視通過。
  - 驗收確認加一行「S-05：Passed」。
- `docs/todo.md`：移除 `T-20261012-task-wall-titles`。
- `docs/completed.md`：新增 `C-20261012-task-wall-titles`。
- `docs/current-task-state.md`：本檔。

程式碼（`hooks/wall.ts`、`hooks/register.tsx` 等）在本 session 沒有改動，最後修改時間是 16:58～16:59。

## 7. Current Diff Summary
- `~/claude-mods` 不是 git repo，沒有 diff 可看；改動內容見 §6。

## 8. Completed Work
- S-01a～S-04：任務牆、角色視角、自動開牆、認領、指派、停工和復工、本機市集安裝（C-20261012-task-wall）。
- 驗收後修正：`/clear` 卡在載入中、復工和靜音的時間差（C-20261012-task-wall-clear-fix）。
- 離線成員過濾（C-20261012-hide-left-members）。
- S-05 標題顯示和展開收回（C-20261012-task-wall-titles）。

## 9. Remaining Work
- 沒有進行中的工作。
- 可能的後續，只有使用者提出才做：
  - 直排之後列變高，成員多時待排區會被擠出面板，例如可以讓成員列自動折疊（D-13）。
  - `tests/fixtures` 匿名化，公開推送 `~/claude-mods` 之前一定要做。

## 10. Open Questions / Blockers
- 沒有。

## 11. Build / Test / Verification Status
- **已驗證**
  - 本 session 重跑 `claude plugin test ~/claude-mods/task-wall`：57 pass、0 fail。
  - 使用者在 webhtv-dev 執行 `/reload-plugins`，檢視 S-05 的直排、換行、去前綴、展開收回，回報「沒問題，結案」。
  - 其他 AC 之前已在測試團隊或 webhtv-dev 實測過。
- **未驗證**
  - AC-013（notifier 沒在跑）只有單元測試；實測要停掉 notifier，會影響 webhtv-dev。
  - 本 session 沒有重跑 validate 和 tsc，因為程式沒改。上一個 session 兩者都通過。
- **檢查指令**
  - 單元測試：`claude plugin test ~/claude-mods/task-wall`
  - validate：`claude plugin validate ~/claude-mods/task-wall`
  - tsc：用上一個 session 的 scratchpad tsconfig `/private/tmp/claude-501/-Users-chengchenchih/80ce59fc-d3b4-4284-9733-0d6c4ec85fc0/scratchpad/tsc-task-wall`，再執行 `npx -y -p typescript@5.6.3 tsc -p .`。這個路徑在 /tmp 底下，可能已經被清掉；不見了就照原樣重建，因為 mod 的 `.claude-plugin/types` 只在互動式載入時才會產生。
- 改完程式後，在各 agent 執行 `/reload-plugins` 就會生效，不用重新安裝。

## 12. Risks
- 復工用的是 `unmute --all`，human 自己設的靜音也會被解除。
- 停工靠 agent 自己配合，不是強制中斷。
- codex 這類 agent 看不到牆。
- 已經載入 mod、後來才加入團隊的 Claude，要手動 `/task-wall` 或重新啟動 Claude。
- 直排之後列變高，成員多時待排區會被擠出面板。
- `tests/fixtures` 含 webhtv-dev 的真實 agent 名稱和工作標題。

## 13. Next Recommended Step
- 等使用者提出新需求。如果要公開推送 `~/claude-mods`，先把 `tests/fixtures` 匿名化。

## 14. Resume Prompt
```
讀 ~/claude-mods/task-wall/docs/current-task-state.md 接手。
task-wall mod（herdr 任務牆，task-wall@local-mods，user 範圍）S-01a～S-05 已全部 Done，
todo 是空的，單元測試 57/57。沒有進行中的工作。
限制：不要碰 webhtv-dev 視窗；檔案被別人改過先問使用者；動手前先列計畫經確認；
回覆用台灣繁體中文，下一步用編號選項並標（建議）。
先問使用者這次要做什麼（例如：待排區被擠出面板的折疊、fixtures 匿名化）。
```
