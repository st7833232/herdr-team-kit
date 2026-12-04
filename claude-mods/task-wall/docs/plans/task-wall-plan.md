# task-wall-plan

> 狀態：Done（S-05 已於 2026-10-12 經使用者檢視結案）
> 建立日期：2026-10-12
> Owner：Claude Code（主 agent）；驗收：使用者
> Stage：Done
> 測試狀態：Passed（單元 75/75，2026-11-12 S-13；handoff 11/11，2026-10-27 S-12；S-05 使用者已在 webhtv-dev 檢視；實環境 AC-001、002、005～008、010～012、014、015 通過；AC-013 只有單元測試）
> 專案型態：新建置
> Plan Review：PASS
> Active Agents：Claude Code（主 agent），architect-reviewer（設計審查已完成，見 §6.1）
> 相關文件：`docs/specs/features/task-wall.md`、`docs/decisions/0001-stop-resume-sequence.md`

---

## 1. 問題與目標

- 問題：herdr-synapse 團隊的狀態要用好幾個 CLI 指令才拼得出來；停工和復工目前都靠手動。
- 目標：做一個 Claude Code mod，用面板顯示任務牆，可以認領或指派待排工作，也能一鍵停工與復工。
- 成功標準：`docs/specs/features/task-wall.md` §5 的 AC-001～AC-015 全部 Passed。

---

## 2. 範圍

### In Scope

1. `/task-wall` 指令開出面板：manager 看全隊牆（成員列＋待排區），成員看「我的工作＋待排」（D-12）
5. 團隊成員的 Claude 自動把牆開在 CLI 右邊（D-10）
2. 依角色出現認領或指派按鈕
3. manager 專用的一鍵停工與復工（照 ADR 0001）
4. 打包到 `~/claude-mods/task-wall`，用 `local-mods` 安裝在使用者層級

### Out of Scope

見 spec §3。重點：牆上不提供新增工作的功能（D-11）；codex 等非 Claude Code agent 看不到牆。

### Assumptions / Constraints

1. 只透過 `herdr-synapse` CLI 讀寫資料，不直接讀寫團隊目錄裡的 JSON 檔案，以免 CLI 升級後格式改變就壞掉。例外：BR-14 唯讀 `tasks/<成員>.json`，讀不到就退回 CLI 給的資料（D-14，2026-10-15 使用者選定）。
2. 進度回報格式 `[n/m]` 要由使用者自己加進團隊規則或 instructions，mod 不會去改。
3. mod 會在每個 Claude session 載入。只有 herdr 團隊成員會自動開牆（D-10），輪詢只在面板顯示時進行。
4. 已經在跑的 agent，要等 S-04 以使用者範圍安裝後，在各自的視窗執行 `/reload-plugins` 才看得到牆。所以「每個 agent 都能看」要到 S-04 才算完成。
5. manager 用 `work add` 發佈工作，這個習慣靠團隊規則或 instructions 維持，只有使用者能修改（D-11）。

---

## 3. 現況分析依賴

- 現況分析文件：N/A（新建置）
- 其他 repo 證據：herdr-synapse 原始碼 `~/.config/herdr/plugins/github/herdr-synapse-d2a8b237b19c/herdr_team/`（`gate.py:794`、`cmd_board.py:1143`、`cmd_misc.py` 的 `_run_mute`）；`who --json` 和 `work list --json` 的實際欄位（2026-10-12 從 `webhtv-dev` 唯讀取得）；mod API 型別檔（build 2.1.296 的 `claude-code.d.ts`：`$.process.run`、`$.clock.every`、`$.ui.open`）
- 既有 mod 慣例：`~/claude-mods/usage-band/`（結構、測試檔）

---

## 4. 需求基線與設計輸出

### Requirement Baseline

- `docs/specs/features/task-wall.md`
- 驗收條件摘要：唯讀牆的資料要正確；進度條照「回報優先，沒有就看階段」；按鈕依角色出現；停工與復工照 ADR 0001 的順序；面板關掉就停止輪詢。

### Specs To Create / Update

- `docs/specs/features/task-wall.md`（已建立，Active）

### Decisions To Create / Update

- `docs/decisions/0001-stop-resume-sequence.md`（已建立，Accepted）

### Diagrams To Create / Update（視覺輔助）

N/A：停工流程已在 ADR 0001 用編號步驟寫清楚，畫面示意圖在對話裡已經確認過。

---

## 5. 需求與 Traceability

| Requirement ID | 摘要 | 對應分析 | 對應規格 | 對應實作 | 對應驗證 | 狀態 |
|---|---|---|---|---|---|---|
| R-001 | 唯讀牆＋進度條＋待排區 | §3 證據 | spec BR-1～5、7；AC-001～004、010、011 | S-01a、S-01b、S-01c | spec §7 | Verified |
| R-002 | 認領與指派 | §3 證據 | spec BR-5；AC-005、006、009 | S-02 | S-02 驗證 | Planned |
| R-003 | 一鍵停工與復工 | `gate.py:794`、`cmd_board.py:1143, 1163` | ADR 0001；AC-007、008、012、013 | S-03 | S-03 驗證 | Verified |
| R-005 | 角色視角＋自動開在右邊 | spec §6 Constraints 6（dock 實測） | spec BR-8、BR-9；AC-014、015 | S-01c | spec §7 | Verified |
| R-006 | 標題看得懂、準備做可展開 | 使用者回報 2026-10-12 | spec BR-11；Edge Case 1 | S-05 | 單元測試＋使用者檢視 | Verified |
| R-004 | 安裝到所有 session | memory `mods-local-marketplace` | — | S-04 | S-04 驗證 | Verified |

---

## 6. 決策與 Trade-offs

| Decision | 狀態 | 建議／選擇 | 主要 Trade-off | Blocking Impact | Record |
|---|---|---|---|---|---|
| D-1 進度來源 | Decided | 標題開頭的 `[n/m]` 優先，沒有就畫 4 格階段 | 要成員配合格式才會有精確進度 | None | spec BR-4 |
| D-2 停工語意 | Decided | 點名插話請成員停下，停下後才靜音 | 無法強制中斷 | None | ADR 0001 |
| D-3 視角 | Decided | 依 `me --json` 自動判斷 manager 或成員；非成員只顯示提示 | 非成員看不到牆（CLI 不允許，見 §6.1 B1） | None | spec BR-5 |
| D-4 停工權限 | Decided | 只給 manager（原始碼已查證 manager 有權限） | human 無法從 Claude Code 牆上停工 | None | spec §6 |
| D-5 判斷「已停下」 | Decided（2026-10-12 使用者確認） | `agent_status` 不是 `working` 也不是 `blocked`，而且 `pending_nudges=0`；不用標題判斷 | 停工貼文送不出去時就不會靜音，牆上顯示「等投遞」 | None | ADR 0001 步驟 5 |
| D-6 實環境驗收的環境 | Decided（2026-10-12 使用者選定；plan-review 後擴大到 S-01b；使用者要求由 Claude 建立） | 2 人的拋棄式測試團隊 `task-wall-test`，放在 herdr workspace w4。tw-boss 和 tw-dev 都用 `claude --plugin-dir` 啟動，由 Claude 建立。S-04 之後解散團隊、關閉 w4，並刪除 `~/claude-mods-test` | 要多花兩個 agent 的費用 | None | 本表 |
| D-7 輪詢間隔 | Decided（預設值） | 5 秒，每次執行 2 個 CLI | 每次啟動 Python 約 0.3 秒；再快就太吵 | None | spec BR-7 |
| D-8 插話冷卻中的處理 | Decided（2026-10-12 使用者確認） | 每人各發一則插話；被拒絕時改發 `--urgent`，牆上顯示剩餘秒數 | 停得比較慢；看板貼文變多 | None | ADR 0001 步驟 2～3 |
| D-10 自動開啟 | Decided（2026-10-12 使用者選定） | 團隊成員的 Claude 在 `session.start` 時自動 `ui.open`，引擎決定放在右邊（dock）或輸入框上方 | 視窗太窄時不會顯示（未經要求的面板 ≥144 欄才會顯示，手動開過後 ≥110 欄）；中途才用 `--member` 加入的 Claude 要手動開一次；手動關掉的牆在下次重新載入時會再打開，沒有關閉自動開啟的選項 | None | spec BR-8 |
| D-11 發佈工作 | Decided（2026-10-12 使用者選定） | 由 manager agent 用 `herdr-synapse work add` 發佈，牆不加輸入框 | human 不能在牆上直接發佈 | None | spec §2、§3 |
| D-12 成員視角 | Decided（2026-10-12 使用者選定） | 一般成員只看「我的工作」（正在做＋其他進行中＋準備做）和待排區，不列隊友；manager 看全隊牆 | 成員看不到隊友在做什麼 | None | spec BR-9 |
| D-13 標題顯示 | Decided（2026-10-12 使用者選定，選項附示意） | 直排＋「正在做」最多換 2 行＋去掉「代碼：」前綴。**2026-10-15 使用者改定：標題一律完整換行，不截斷（S-08）** | 看不到代碼前綴；manager 牆變長，成員多時要捲動 | None | spec BR-11 |
| D-14 閒置 headline 的完整文字 | Decided（2026-10-15 使用者選定「直接讀 task 檔」） | 唯讀 herdr-synapse 狀態目錄的 `tasks/<成員>.json`；路徑由 `doctor --no-probe --no-fix --json` 取得；開頭對得上才採用 | 打破「只透過 CLI」；herdr-synapse 改檔案格式或路徑時會退回 24 欄（不會壞）。替代方案「向上游 vitalysim/herdr-synapse 提議 `who` 帶完整文字」未採用 | None | spec BR-14 |
| D-9 進度沿用 | Decided（審查後補上） | 最後一次解析到的 `[n/m]` 記在 `$.state`，同一個 W 編號就沿用 | 回報可能過時，所以標示「N 分鐘前」 | None | spec BR-4 |

### 6.1 設計審查紀錄（2026-10-12）

- 審查者：architect-reviewer（唯讀）。依據是 herdr-synapse 0.20.0 原始碼，以及對 `webhtv-dev` 執行的唯讀 `me`、`who`、`work list` 指令。
- Blocking findings，均已修正：
  - **B1**：非成員執行任何指令都會得到 `not_a_member`，不可能「只能看」。已改成只顯示提示（spec BR-5、AC-010）。
  - **B2**：插話在冷卻中會被拒絕，而且只要有一位收件人在冷卻中，整則都會被拒絕。已改成每人各發一則，失敗時改用 `--urgent`（D-8、ADR 步驟 2～3、AC-012）。
  - **B3**：`blocked` 的成員之後還會繼續跑，不能直接靜音。已把它算成忙碌（ADR 步驟 2）。
- Advisory findings：
  - **A1**：靜音前要等 `pending_nudges=0`；已採納（D-5、ADR 步驟 5）。
  - **A2**：notifier 沒在跑時，`muted_until` 會失真；已採納（AC-013）。
  - **A3**：`last_headline` 的截短長度和會變動的時機寫錯了；已採納（BR-4、D-9）。
  - **A4**：`failed`、`partial` 的項目在牆上看不到，`done` 階段也不會出現；已採納（BR-1、BR-4）。
  - **A5**：插話只對特定種類的 agent 有效；已記入 spec §6。
  - **A6**：CLI 允許的操作比按鈕多（requester 也能指派，manager 也能認領）；**不採納**，維持 D-3 的窄範圍。
- 審查時沒有驗證的部分：沒有實際插話、靜音或認領；`"indefinite"` 這個值沒有在現役團隊看到過；目前沒有 `open` 的項目，BR-3 沒有真實資料可以對照。這些都留到 S-01～S-03 驗證。

---

## 7. Tracer Slices

程式碼從頭就放在 `~/claude-mods/task-wall/`，和 docs 放在一起。這裡不用 dev-mods：dev-mods 只會在撰寫的這個 session 熱重載，而這個 session 不在 herdr 團隊裡。

**實環境載入方式**（D-6）：由使用者開兩個 herdr 視窗，各自執行 `claude --plugin-dir ~/claude-mods/task-wall`，這樣會熱重載。再用 `herdr-synapse create task-wall-test --member <視窗1>:manager --member <視窗2>:dev --manager <名稱> --brief …` 把這兩個視窗組成測試團隊。webhtv-dev 完全不受影響。

| Slice | 可驗證成果 | Blocked By | 觸及文件／模組 | 驗證 | 狀態 |
|---|---|---|---|---|---|
| S-01a | 純函式模組：把 `who --json`、`work list --json` 的輸出組成牆上的每一列（BR-1～4），解析 `[n/m]`，對應階段，判斷角色（BR-5）；外掛骨架可以通過驗證 | None | `.claude-plugin/plugin.json`、`hooks/hooks.json`、`tsconfig.json`、`types/index.d.ts`、`hooks/wall.ts`、`hooks/wall.test.ts`、`tests/fixtures/*.ts`（webhtv-dev 的真實 JSON，只保留牆會讀的欄位，存成 `.ts`：mod 不能 import JSON，引擎的 tsconfig 只包含 `tests/`；open、failed、notifier 沒在跑等情境在測試裡手做） | `claude plugin validate`、`tsc -p`、`claude plugin test`：BR-1～5 每條規則至少一個案例 | Done |
| S-01b | `/task-wall` 開出面板，每 5 秒輪詢；面板收到 `ui.close`，或 `isPlaced=false` 時取消 `$.clock.every`；`[n/m]` 的沿用快取在輪詢回呼裡寫入 `$.state`（繪製時不能寫入）；非 herdr 環境和非成員顯示提示 | S-01a | `hooks/register.tsx`、`hooks/register.test.ts` | `claude plugin test`：用 `process.run` hook 模擬 CLI 並計算呼叫次數，`mock.clock.advance` 證明會輪詢 → 觸發 close → 再 advance，斷言沒有新的呼叫（AC-011）；`mock.env` 模擬 `HERDR_ENV≠1`，`me` 回傳結束碼 3（AC-010）。實環境：在測試團隊的成員視窗執行 `/task-wall`，和 `who`、`work list` 逐列比對 | Done（真人點 ✕ 關閉的實測移到 S-01c） |
| S-01c | 角色視角＋自動開在右邊：manager 維持全隊牆；成員改畫「我的工作」（正在做和進度條、其他進行中項目和狀態、準備做）加待排區（BR-9）；`session.start` 時，herdr 團隊成員自動 `ui.open`，非成員和 herdr 外面不開（BR-8）；`Row` 多帶一個 `others`（其他進行中項目），`nowMore` 保留；`session.start` 的「重載時接手」和「自動開」合併成同一條路徑：是成員就 `ui.open`，然後 `start` | S-01b | `hooks/wall.ts`（Row 帶其他進行中項目）、`hooks/register.tsx`（依角色繪製、自動開啟）、`types/index.d.ts`、兩個 test 檔、spec | 單元測試：成員視角的內容和沒有隊友列（AC-014）；`session.start` 時是成員就開、非成員和 outside 不開（AC-015）。實環境（測試團隊）：tw-dev 放大到整個 herdr 寬度後執行 `/reload-plugins`，牆自動開在右邊並顯示成員視角；tw-boss 仍是全隊牆；確認 `me` 的 name 和 `who` 的成員名稱格式一致；確認 `session.start` 在重載以外的情況（resume、clear）會不會觸發；請使用者點 ✕，再用行程抽樣確認輪詢停止（AC-011）。單元測試要確保 `me` 不會因為 `session.start` 和 `start` 各叫一次而重複呼叫，也要同步修正 AC-011 測試的呼叫次數 | Done |
| S-02 | 依 S-01a 的角色判斷顯示按鈕；成員看到 `[認領]`（Button `onPress` → `work claim`），manager 看到 `[指派給… ▾]`（Select `onSelect` → `work assign`，選了就送出）；指令失敗時用 toast 顯示錯誤碼 | S-01c | `hooks/register.tsx`、`hooks/wall.ts`（角色判斷、按鈕列）、`hooks/wall.test.ts` | 單元測試：兩種角色各自的按鈕集合，以及 `work claim`、`work assign` 的 argv；實環境在測試團隊（D-6）建一筆 open 項目，成員認領一筆、manager 指派一筆 | Done |
| S-03 | manager 的一鍵停工與復工照 ADR 0001 執行；牆上逐一顯示「已通知 → 已停下 → 已靜音」（含「冷卻中改 urgent」「等投遞」）；靜音中狀態從 `muted_until` 推出；notifier 沒在跑時停用按鈕 | S-02 | `hooks/register.tsx`、`hooks/stop.ts`（停工狀態機：對象 → 動作清單 → 輪詢時推進）、`hooks/stop.test.ts`、ADR 0001、spec §8 | 單元測試：working、blocked、idle 混合時的動作；`interrupt_cooldown` 改發 urgent；「等停下」名單要等不忙碌而且 `pending_nudges=0` 才推進；復工時先 unmute 再發貼文；daemon 沒在跑時停用按鈕。實環境在測試團隊（D-6）：讓成員跑一個長任務，按停工、復工，再於 10 分鐘內第二次停工，觀察冷卻時的處理 | Done |
| S-04 | 加入本機市集 `local-mods`，以使用者範圍安裝；確認其他 mod（usage-band、handoff）照常運作；請使用者解散測試團隊 | S-03 | `~/claude-mods/.claude-plugin/marketplace.json` | `claude plugin validate`；`claude plugin marketplace update local-mods`；`claude plugin install task-wall@local-mods --scope user` 成功；新開一般 session 時可以看到 `/task-wall`，執行後顯示「不在 herdr 團隊內」；在測試團隊的 tw-dev 執行 `/reload-plugins` 後，牆自動出現（不用 `--plugin-dir`） | Done |
| S-05 | 標題顯示（BR-11）：純函式 `plainTitle`（去掉代碼前綴）和 `clip`（依顯示寬度截斷）；manager 牆改成直排；「正在做」可換行最多 2 行；其他項目一行截斷；「…還有 N 項」可以展開和收回（使用者追加） | S-04 | `hooks/wall.ts`、`hooks/register.tsx`、兩個 test 檔、spec BR-11 | 單元測試：`plainTitle`、`clip` 的案例；直排版面和換行的繪製測試；原有測試的標題斷言改成新顯示。實環境：使用者在 webhtv-dev 執行 `/reload-plugins` 看 | Done |
| S-10 | 停工／復工按下立刻有回饋：進行中標題顯示「⏳ 停工中…／復工中…」，按鈕換成灰字「正在通知成員停工…（完成前無法再按）」（2026-10-16 使用者：「沒有即時刷新，會讓人感覺沒有按到按鈕」） | S-09 | `hooks/register.tsx`（`acting` 改記停工／復工、`setActing` 呼叫 `$.ui.invalidate`）、`hooks/register.test.ts` | 單元測試＋變異檢查；實環境：manager `/reload-plugins` 後按 s | Done（單元）；實環境待看 |
| S-11 | manager 牆每位在線成員（自己除外）名字後加「交接」按鈕，觸發該成員的 handoff 流程（2026-10-20 使用者選「全自動」「等這一輪做完」） | S-10 | `hooks/register.tsx`（`HANDOFF_TEXT`、`handoff()`、名字行按鈕）、`hooks/register.test.ts`；`~/claude-mods/handoff/hooks/register.tsx`（`prompt.submit`、`handoffAsked`）、`handoff.test.ts` | 單元測試＋變異檢查；實環境：manager 與成員都 `/reload-plugins` 後按交接 | Done（單元）；實環境 2026-10-27 失敗，見 S-12 |
| S-12 | 修交接存錯內容（2026-10-27 實測）：接手請求後只把那一則標已讀，Stop hook 才不會擋下摘要那一輪；回覆不是以「# 交接摘要」開頭就中止、不清空；成員交接檔改成接在後面，不整份覆蓋 | S-11 | `~/claude-mods/handoff/hooks/register.tsx`（`handoffAsked` 回傳接受的 seq、`prompt.submit` 標已讀、`turn.complete` 檢查開頭與附加寫入）、`handoff.test.ts` | 單元測試＋變異檢查；實環境：三位成員 `/reload-plugins` 後由 manager 按交接，看交接檔與新對話第一則 | Done（單元）；實環境待看 |
| S-13 | 沒裝 handoff mod 的成員（codex）交接完自動換新 session 並照交接檔接續（2026-11-12 使用者選「照計畫做」） | S-11 | `hooks/register.tsx`（`awaiting`、`followHandoffs`、`pickUp`、HANDOFF_TEXT 加回覆指示）、`hooks/wall.ts`／`types/index.d.ts`（Row 加 `kind`）、`hooks/register.test.ts`、`hooks/stop.test.ts` | 單元測試＋變異檢查；實環境：manager `/reload-plugins` 後對 codex-dev 按交接，看 clear、`/new`、接手 request 依序出現 | Done（單元）；實環境待看 |
| S-14 | 一個 tab 一面任務牆（2026-11-12 使用者：「同一個 tab 有多個 pane…只需要一個任務牆，我點選哪一個 pane agent 顯示那個 agent 的內容」，選「獨立牆 pane」）：tab 最右邊一條 pane 跑 `node pane/wall-pane.ts --team <team>`，以 shell pane 的 human 身分（已實測 `who`/`work list --team` 可讀，`me` 為 not_a_member）每 5 秒讀 `who`、`work list`，每 1 秒讀 `herdr pane list` 的 focused；focused 是成員 → 顯示他的視角（manager 全隊牆、其他成員「我的工作＋待排」，codex 也算）；focused 是牆自己或非成員 → 保持上一位，起始為 manager。唯讀，沒有按鈕。mod 的 `autoOpen` 看到同 tab 有 label `task-wall` 的 pane 就不自動開（`/task-wall` 手動仍可） | S-13 | 新增 `pane/wall-pane.ts`、`pane/wall-pane.check.ts`（不能叫 `*.test.ts`：`claude plugin test` 會當成 mod 測試載入）；`hooks/wall.ts`（`progressText` 從 register.tsx 移入共用）；`hooks/register.tsx`（autoOpen 檢查）、`hooks/register.test.ts`；spec 新增 BR-16 | `node --test pane/wall-pane.check.ts`：focused → 成員的挑選規則、兩種視角的畫面文字；`claude plugin test` 既有測試全過；實環境：skis-dev 的 tab 右側建牆 pane，點四個 pane 各看一次切換 | Done（單元 77＋3、變異 3 項；2026-11-12 skis 實測：manager 全隊、codex-dev／claude-dev 各自視角，切換正常）；mod 跳過自動開的實環境待看 |
| S-15 | 獨立牆加上一鍵停工／復工、每位成員的交接，ctx 依用量上色（2026-11-12 使用者：「原有的一鍵停工 復工 還有交接按鈕都沒有 ctx的使用也沒有顏色」；選「全隊都停」「快捷鍵＋滑鼠點擊」）：牆以 human（operator）身分執行，停工／復工對象含 manager，每位在線成員都有交接；s 停工、r 復工、數字鍵交接第 N 位，滑鼠點按鈕那一行也行；每個動作都要再按 y 確認。停工、復工、交接、交接後續（S-13）的流程從 register.tsx 抽到 `hooks/flows.ts` 共用，mod 和牆 pane 走同一套；停工後補靜音、codex 交接後續改由牆 pane 的輪詢接手 | S-14 | 新增 `hooks/flows.ts`；`hooks/register.tsx`（改呼叫 flows）；`pane/wall-pane.ts`（按鍵、滑鼠、確認、上色、動作）、`pane/wall-pane.check.ts`；spec BR-16 | `claude plugin test` 77 個照過（流程搬家不改行為）；`node --test`：按鍵與確認、滑鼠點擊對到哪一行（含中文寬度換行）、ctx 顏色門檻；實環境：send-keys 按 s 再按 n 取消（不真的停工）；真正停工／交接與滑鼠由使用者實測 | Done（單元：mod 77、牆 pane 8，變異 2 項；skis 實測：按 s 出現確認、按 n 取消，沒有人被靜音；閒置改「（閒置）＋灰字最後回報」）；真正停工／復工／交接與滑鼠點擊待使用者實測 |
| S-16 | 復工時換版（2026-11-13 使用者：「我按下復工時檢查可以嗎?」，選「兩個都由腳本控制」「照計畫實作」）：牆 pane 按下復工後先執行 `herdr-upgrade`（更新 claude/codex、把跑舊版的閒置成員 `/exit` 後 resume 到新版、重裝過期的整合腳本），再解除靜音；關閉 claude/codex 自動更新 | S-15 | 新增 `bin/herdr-upgrade`（`--self-test`）；`pane/wall-pane.ts`（`acting: upgrade`、復工前呼叫）、`pane/wall-pane.check.ts`；spec BR-17；`~/.claude/settings.json`、`~/.codex/config.toml` | `herdr-upgrade --self-test`；`node --test pane/wall-pane.check.ts`；`claude plugin test`；skis、default 兩個 session 跑 `--dry-run`；skis 實際停工→復工 | Done（self-test、check 9/9、mod 81/81；dry-run 正確略過「有進行中的工作」與「pane 在前景」的成員；skis 實測：第一次在牆 pane 裡直接跑 codex update，herdr 把牆認成 codex，復工的 unmute 失敗，由 agent 手動解除靜音；修正為在獨立 session 裡更新後重測，codex-dev 0.167.1→0.168.0，resume 後是同一段對話，manager 收到換版 note，全員收到復工通知）；claude 實際有新版時的換版、DISABLE_AUTOUPDATER 下的 `claude update`、codex `check_for_update_on_startup` 的實際效果待觀察 |
| S-17 | 開新團隊腳本（2026-11-13 使用者選「一支開團隊腳本」「CLAUDE.local.md＋AGENTS.override.md」） | S-16 | 新增 `bin/herdr-team-new`（`--self-test`，symlink `~/.local/bin`）；spec BR-18；skis `team-template-steps.md` | `--self-test`（版面排序、規則檔不蓋 AGENTS.md、exclude、不覆蓋）；`--dry-run`；版面搬移在 skis 以 4 個 shell pane 實測 | Done（self-test、dry-run、版面實測）；真正開一個新 session 跑完整流程（建 4 個 agent、排程）待使用者執行 |
| S-09 | 閒置成員的完整 headline（BR-14）：manager 牆上「等使用者：團隊規則 know…」改成完整 task 文字 | S-08 | `hooks/wall.ts`（`fullHeadline`）、`hooks/register.tsx`（`fullHeadlines`）、兩個 test 檔、spec BR-14、D-14 | 單元測試＋用 webhtv-dev 真實資料核對；實環境：manager `/reload-plugins` 看 | Done |
| S-08 | 標題完整顯示（BR-11 改定）：所有項目標題改成自動換行，不再截斷；刪除 `lines()`、`clip()`、`width()`（2026-10-15 使用者：「真的看不出來項目是什麼」） | S-07 | `hooks/register.tsx`、`hooks/wall.ts`、兩個 test 檔、spec BR-11、D-13 | 單元測試；實環境：使用者 `/reload-plugins` 看長標題 | Done（單元）；實環境待看 |
| S-07 | settle 提示（BR-13）：manager 的牆在成員 `work done` 之後跳 toast（2026-10-15 使用者追加） | S-06 | `hooks/wall.ts`（`snap`、`settledSince`）、`hooks/register.tsx`（`announce`）、兩個 test 檔、spec BR-13／AC-017 | 單元測試＋變異檢查；實環境：成員執行 `work done` 後，看 manager 的牆 | Done（單元）；實環境待測 |

### 7.1 並行分工對應表

N/A：單線執行，S-01b～S-03 會改到同一個 `register.tsx`。

---

## 8. 測試與驗收計畫

### Unit Test

1. `[n/m]` 解析：`[5/9] x` → 5/9；`x [5/9]` → 不算（必須在開頭）；`[0/0]`、`[10/9]` → 不算
2. 階段對應：spec BR-4 列出的每個狀態都有案例
3. 列組成：用 fixture 測 BR-1、BR-2、BR-3 的排序和截斷
4. 停工狀態機：ADR 0001 的步驟 1～6 和復工的步驟 1～3
5. 角色判斷：`me --json` 的結束碼為 0、1、3 時各自的畫面
6. 成員視角（AC-014）：我的工作、其他進行中、準備做、待排；沒有隊友列
7. 自動開啟（AC-015）：`session.start` 時是成員才 `ui.open`；`me` 不重複呼叫

### Integration / Manual Check

1. S-01b、S-02、S-03 都在 2 人測試團隊上做實環境驗證（D-6，載入方式見 §7）；測試團隊由使用者建立和解散
2. 每條 AC 的驗證方式見 spec §7

### Acceptance Gate

- 需求驗收條件：AC-001～AC-015
- DoD：§12
- Remaining Risks Allowed：ADR 0001「後果與風險」列出的項目

---

## 9. 實作、測試與驗收結果

### AI 實作結果

**S-01a（2026-10-12，Done）**

- 路由：Primary `tdd`；Supporting 無；Closeout `code-review`（code-reviewer 唯讀審查）
- 變更摘要：
  - 新增外掛骨架：`.claude-plugin/plugin.json`、`hooks/hooks.json`、`tsconfig.json`、`types/index.d.ts`。`hooks/register.tsx` 目前是空的，加了 `ponytail:` 註記，S-01b 補上。
  - 新增純函式模組 `hooks/wall.ts`：`parseReport`、`gate`、`errorCode`、`buildWall`。
  - 測試在 `hooks/wall.test.ts`，共 8 個。fixture 在 `tests/fixtures/who.ts`、`work.ts`，是 webhtv-dev 的真實資料，只保留牆會讀的欄位。
- 執行中改正的文件：
  - spec BR-1 從「最小編號」改成「最近一次認領，進行中的優先」。真實資料顯示 W-48 比 W-37 晚認領。
  - BR-4 拿掉 `assigned=1`，並定義「N 分鐘前」的計時方式。
  - AC-001 註明 human 不列。
  - fixture 改放 `tests/fixtures/*.ts`。
- 已執行驗證：
  - `claude plugin test`：8/8 通過。
  - `claude plugin validate`：通過，只有缺 author 的警告，和 usage-band 一致。
  - `tsc`：用型別檔標頭的 tsconfig（scratchpad），結束碼 0。
  - 變異檢查 3 處，每處都被測試抓到：進度沿用、定時靜音、`daemon` 缺漏。
- Code review：
  - Spec Alignment 第一輪 Fail：有時限的靜音被當成停工。已改成只認 `"indefinite"`，加上測試和變異檢查。修正後 Pass。
  - Standards：Pass。`shortcut:` 已改成 CLAUDE.md 規定的 `ponytail:`。
  - Advisory #2～#8 全部採納並補測試：回報時間、`daemon` 為 null、NaN 時間、進行中優先、W-9／W-10 數字排序、`claimed_at` 優先、各階段。
  - Advisory #3 沒有照做：審查員要求用真實的 `me --json` 輸出當 fixture，但從團隊外面執行只會得到 `not_a_member`。改由原始碼 `cmd_roster.py` 的 `me` payload 佐證 `team`、`name`、`manager` 這三個欄位；成員視角的真實輸出留到 S-01b 在測試團隊確認。

**S-01b（2026-10-12，Done；AC-011 真人關閉的實測移到 S-01c）**

- 路由：Primary `tdd`；Supporting 無；Closeout `code-review`（code-reviewer 唯讀審查）
- 變更摘要：
  - `hooks/register.tsx`：`/task-wall` 指令、Pane 繪製（成員、正在做＋進度條、準備做、待排區）、每 5 秒輪詢、`ui.close` 時停止。
  - `types/index.d.ts`：Gate、Wall、Row、Progress、View 等 state 型別從 `wall.ts` 搬到這裡。原因是 validator 讀不到從 hooks import 進來的型別。
  - `hooks/register.test.ts`：12 個測試，連同 S-01a 的共 20 個。
- 已執行驗證：
  - `claude plugin test`：20/20 通過（含實測後補的重載接手測試），terminal 和 desktop 兩種介面都有測。
  - `claude plugin validate`：通過，警告只有缺 author。
  - `tsc`：結束碼 0。
  - headless 實跑 `claude -p --plugin-dir ~/claude-mods/task-wall "/task-wall"`：真實引擎能載入 mod，指令回覆「任務牆已打開。」。headless 不會畫出面板，所以畫面內容沒有實際看到。
  - 變異檢查 4 處，每處都被抓到：關閉後停止輪詢、非成員不輪詢、同時開兩次只有一個計時器，加上 S-01a 的 3 處。
- Code review：
  - Spec Alignment 第一輪 Fail：「上次成功」顯示成 UTC；BR-7 的文字和程式行為不一致。修正後 Pass。
  - Standards 第一輪：同時開兩次會產生兩個計時器，第一個永遠不會被取消。已修正，修正後 Pass。
  - Advisory 採納：找不到執行檔時顯示原因、`busy` 旗標提前設定、`key`、進度條那一行不換行、「離線 N 天」不會出現 NaN 或負數、補測試（isPlaced、跨輪詢沿用進度、ctx %、離線天數）。
  - Advisory 不採納：面板沒有放上畫面時的指令回覆文字。使用者主動打開的面板在任何寬度都會放上畫面。
- 測試工具的限制：測試的 `$` 沒辦法觸發 `ui.close`，所以 AC-011 改用「面板已不在 `ui.panes` 裡」來模擬關閉。`ui.close` hook 這條立即停止的路徑，要靠實環境檢查（關掉面板後用 `ps` 看不到 herdr-synapse 行程）。
- **實環境驗證（2026-10-12，測試團隊 `task-wall-test`，herdr workspace w4）**
  - 測試團隊的組成：
    - tw-boss（manager，w4:p1）和 tw-dev（dev，w4:p2），都是 `claude --plugin-dir ~/claude-mods/task-wall --model sonnet`。
    - 工作目錄是 `~/claude-mods-test/task-wall-team`，`.claude/settings.local.json` 只允許 `Bash(herdr-synapse:*)`。
    - 權限設成 native，沒有設為預設團隊。
  - 建立過程中的處置：
    - 資料夾信任詢問：選了 Yes。資料夾和設定都是我建立的。
    - 「Teach auto mode」詢問：按 Esc 取消，沒有同意掃描 shell 歷史。
  - 測試資料：W-1 由 tw-dev 認領，task 標題 `[5/9] 測試進度回報`；W-2、W-4、W-5 是可開始的待排項目；W-3 要等 W-1。
  - AC-001：通過。tw-boss 的牆和 `who`、`work list` 逐列一致：manager ◆、tw-dev 的 W-1 和 `5/9` 進度條、待排區（可開始和「等 W-1」）、ctx %。
  - AC-002：通過，`[5/9]` 畫成 11 格。BR-4 的進度沿用也實際看到了：標題被貼文蓋掉之後，仍然顯示「N 分鐘前回報」。
  - BR-7 輪詢：通過。新增 W-4、W-5，8 秒內就出現在牆上。行程抽樣看到 tw-boss（PID 70106）每輪只執行 `who` 和 `work list` 兩個 CLI。
  - AC-010（herdr 內的非成員）：通過。另開一個不屬於團隊的 Claude 視窗執行 `/task-wall`，顯示「這個視窗不是團隊成員（not_a_member）」，11 秒內沒有任何 herdr-synapse 子行程。量完已關閉該視窗。
  - 實測發現並已修正 3 個問題，都補了測試：
    1. 窄面板會把「5/9」截掉：改成數字在前、進度條在後。
    2. 面板高度不夠，待排項目被擠出畫面：拿掉區塊之間的空白行。
    3. 熱重載之後面板不再重畫：重載時如果面板還開著，就重新 open 接手。重載後新增 W-5，不用重新開啟就出現了。
  - 還沒驗證：AC-011 的真人關閉。使用者只能用滑鼠點 ✕ 關閉面板，我沒辦法從 CLI 點擊；測試工具也觸發不了 `ui.close`。

**S-01c（2026-10-12，Done）**

- 路由：Primary `tdd`；Supporting 無；Closeout `code-review`（code-reviewer 唯讀審查）
- 變更摘要：
  - `Row` 多帶 `others`，也就是其他進行中的項目。
  - `register.tsx`：
    - 依角色繪製：成員看「我的工作＋待排」，manager 看全隊牆。
    - `autoOpen()` 會在 `session.start` 時自動開牆，只在互動式 session 執行，失敗原因會顯示在牆上。
    - 「重載時接手」併進同一條路徑。
    - 兩種視角的標題列都改成狀態在最前面。
  - 測試：連同前面的共 28 個。
- 已執行驗證：
  - `claude plugin test` 28/28 通過；validate 通過；tsc 結束碼 0。
  - 變異檢查 2 處，都被抓到：`me` 只呼叫一次、`isInteractive` 的判斷。
- 實環境（task-wall-test）：
  - AC-015：tw-dev 在熱重載觸發 `session.start` 後，沒打指令牆就自動開在右邊（視窗放大到 157 欄）。
  - AC-014：tw-dev 是成員視角，顯示「我：tw-dev」、▶ W-1 加 `5/9` 進度條、待排 W-2～W-5，沒有隊友的列。tw-boss 仍然是全隊牆。`me` 和 `who` 的成員名稱格式一致。
  - AC-011：使用者在 tw-dev 點 ✕ 之後，牆消失，12 秒內沒有 herdr-synapse 子行程（開著時每 5 秒 2 個）。
  - 另外發現：`/clear` 不會觸發 `session.start`，手動關掉的牆在清除對話後不會回來；修改後的熱重載則會把它重新打開。
- Code review：
  - Spec Alignment 和 Standards 第一輪各有 1 個 blocking：
    1. headless（`claude -p`）也會自動開牆並輪詢 → 改成只在 `isInteractive` 時自動開。
    2. `autoOpen` 的 promise 沒有 catch → 錯誤改顯示在牆上。
    兩項都補了測試，`isInteractive` 那項另外做了變異檢查。修正後兩軸都 Pass。
  - Advisory 採納：重載時 `me` 失敗會讓牆停在舊畫面（改成接手並顯示原因）、狀態移到標題前面、失敗或部分完成的項目用警告色、補成員視角的送審項目和待排測試、更新 BR-7 說明。
  - Advisory 不採納：`others` 的數量上限、同時開兩次會多叫一次 `me`（計時器只有一個，只是多一次 CLI 呼叫）。

**S-02（2026-10-12，Done）**

- 路由：Primary `tdd`；Supporting 無；Closeout `code-review`（code-reviewer 唯讀審查）
- 變更摘要（`hooks/register.tsx`）：
  - `act()` 負責認領和指派：執行 CLI、用 toast 回報結果、成功後刷新。
  - `assign()` 指派前先用 `work show` 重新確認。
  - 待排區：成員的每個 ready 項目有「N 認領」按鈕（快捷鍵 1～9），manager 有「指派給…」選單。
  - 手動輸入 `/task-wall` 時，牆拿到鍵盤，標題列顯示 ⌨。
  - 輪詢時剛好有刷新請求的話，輪詢結束後補跑一次。
  - 測試：連同前面的共 33 個。
- 已執行驗證：`claude plugin test` 33/33 通過；validate 通過；tsc 結束碼 0。
- 實環境（task-wall-test）：
  - AC-005：tw-dev 輸入 `/task-wall`，確認 ⌨ 之後按 `1`，toast「已認領 W-2」，W-2 變成 tw-dev 的 in_progress；牆上 ▶ 改指向 W-2，W-1 移到「其他進行中」。
  - AC-006：tw-boss 輸入 `/task-wall`，按 Tab 選到選單，往下移到 tw-dev，按 Enter，toast「已指派 W-5 給 tw-dev」。拿掉 autoFocus、加上指派前確認之後，又重測一次，結果相同。
  - 等待中的 W-3 沒有按鈕。tw-dev 的牆即時出現「準備做：W-4」。
  - 按 Esc 之後，兩個 agent 的輸入框都是空的。
- **實測時的失誤（已記錄）**：初期在無法確認焦點的情況下盲按按鍵，有一次 Enter 把 Claude 的建議句「用 herdr-synapse who 和 work next 列出團隊成員與我的待辦狀態」當成 prompt 送給了 tw-dev（07:09:38Z）。那只是唯讀查詢，對象是測試 agent，沒有任何寫入。之後加了 ⌨ 焦點標示，每次按鍵前都先確認。
- Code review：
  - 第一輪有 2 個 blocking：
    1. autoFocus 會讓誤按的 Enter 直接認領或指派 → 拿掉 autoFocus。
    2. 牆最多落後一次輪詢，可能把別人剛認領的工作指派出去 → 指派前用 `work show` 重新確認。
    兩項都補了測試，修正後兩軸都 Pass。
  - Advisory 採納：刷新時剛好有輪詢在跑就補跑一次、AC-009 的反向測試（成員的牆上沒有 stop／resume）、測試改用真實錯誤碼 `work_taken`、第二個 ready 項目的快捷鍵測試、`indexOf` 只算一次、數字位移和 mobile 沒有選單記為 ponytail 已知限制、把鍵盤操作寫進 spec BR-10。

**S-03（2026-10-12，Done）**

- 路由：Primary `tdd`；Supporting 無；Closeout `code-review`（code-reviewer 唯讀審查）
- 變更摘要：
  - `hooks/stop.ts`：純函式 `planStop`、`settle`、`resumeTargets`，加上 `stop.test.ts`。
  - `register.tsx`：
    - `stopAll`、`resumeAll`，同一時間只跑一個；停工時重新讀取 `who`。
    - 第五步的靜音放在 `poll()` 裡處理。
    - manager 的標題列有「s ⏸ 一鍵停工」和「r ▶ 一鍵復工」按鈕，標題列顯示 ⏳ 停工中、⏸ 靜音中等狀態，每一列顯示停工進度。
  - `types/index.d.ts`：`Stopping`。
  - 測試：連同前面的共 44 個。
- 已執行驗證：
  - `claude plugin test` 44/44 通過；validate 通過；tsc 結束碼 0。
  - 變異檢查 2 處，都被抓到：復工順序顛倒、拿掉防連按。
- 實環境（task-wall-test，只影響這個團隊，webhtv-dev 沒有被動到）：
  - AC-007：tw-dev 寫長文時按 `s`，插話打進了正在跑的那一輪（#22、#23）。tw-dev 寫到第八段就停下，task 改成「暫停中」；等到不忙而且 `pending_nudges=0` 才被靜音，牆上顯示「⏸ 已靜音」。
  - AC-008：按 `r`，先 unmute、再發 #24 復工貼文，tw-dev 07:24:38 被叫醒繼續工作。
  - AC-012：在冷卻時間內再按停工，插話被拒，改發 urgent（#26），牆上顯示「冷卻中改 urgent」；之後照樣靜音，復工也正常。
  - 閒置路徑（審查修正後重測）：tw-dev 閒置時按 `s`，它立刻被靜音，看板沒有新貼文；牆上大約 4 秒後顯示「⏸ 靜音中」，因為要等 `who` 更新。接著復工，tw-dev 被叫醒。
  - 結束時兩個成員都沒有被靜音。
- Code review：
  - 第一輪有 1 個 blocking：停工途中離線的成員會永遠卡在「等停下」名單裡，因為 `mute` 會一直以 `member_not_found` 失敗。已改成 `settle()` 直接把這種成員移出名單，原本把錯誤當成正確的測試也改正了。
  - Advisory 採納：
    - 防連按。
    - 復工時先清空「等停下」名單。
    - 停工時重新讀取 `who`。
    - 停工期間標題列顯示「⏳ 停工中」。
    - 冷卻時的 toast 寫出 `retry_in_s`。
    - 把很長的三元運算式抽成 `note()`。
    - 補測試：urgent 情況下的第五步、連按、復工取消停工、用最新的 `who` 判斷。
  - Advisory 不採納：
    - manager 中途被改名：很少見，已記入 ADR。
    - 復工後重設 manager 自己的 task 標題：ADR 沒有這個步驟。
    - 只有其中一位成員在冷卻中的情況：每人各發一則貼文的設計已經避免了這個問題，所以沒有另外寫測試。

**S-04（2026-10-12，Done）**

- 變更：
  - `~/claude-mods/.claude-plugin/marketplace.json` 新增 `{ "name": "task-wall", "source": "./task-wall" }`。
  - 執行 `claude plugin marketplace update local-mods`。
  - 執行 `claude plugin install task-wall@local-mods --scope user`。
- 已執行驗證：
  - `claude plugin list`：task-wall@local-mods 是 user 範圍、已啟用，直接從 `/Users/chengchenchih/claude-mods/task-wall` 讀取；usage-band 和 handoff 照常啟用。
  - 一般 headless session 不加 `--plugin-dir`，執行 `/task-wall`，回覆「任務牆已打開。」。
  - 新開 tw-new（不加 `--plugin-dir`）並用 `herdr-synapse add` 加進團隊：手動輸入 `/task-wall` 會顯示成員視角。
  - 「已經載入 task-wall、中途才加入團隊」的情況，執行 `/reload-plugins` 不會自動開牆，spec BR-8 的已知限制已改正。
  - 用停用、重新載入、啟用、再重新載入的方式模擬「安裝之前就在跑的 agent」：task-wall 第一次載入（9 → 10 個 plugin）時，牆自動開在右邊，而且沒有拿鍵盤焦點。
  - 有焦點時，`ctrl+x x` 可以用鍵盤關閉牆。
- 過程備註：`claude plugin disable/enable` 在家目錄執行時，回報的是「scope: project」，寫入的是 `~/.claude/settings.json`。最終狀態和安裝後相同：`task-wall@local-mods: true`，沒有留下其他設定。
- Closeout（code-reviewer 唯讀審查）：沒有 blocking。
  - marketplace 和 task-wall 都通過 validate，只有缺 author、description 的警告，usage-band 和 handoff 也一樣。
  - 只有 `hooks/register.tsx` 會被載入；tests 和 docs 不會執行。
  - task-wall 只畫 Pane，和 usage-band、handoff 的 AbovePrompt 不重疊。
  - Advisory：`tests/fixtures` 含有真實的團隊名、agent 名和工作標題（不含任何憑證）。如果 `~/claude-mods` 之後要公開推送，要先匿名化或加進 gitignore；目前不是 git repo。另外 plugin.json 可以補 author（不採納，和其他 mod 一致）。

**驗收後修正（2026-10-12）：`/clear` 之後牆一直顯示「載入中…」**

- 使用者回報：在 webhtv-dev 的 agent 執行 `/clear` 之後，牆都停在「載入中…」。
- 根因：
  - `/clear` 會清空 session 的 `$.state`（reference：`session.end` reason clear，之後不會有 `session.start`），但 mod 和計時器都還在。行程抽樣確認，webhtv-dev 的三個 agent 在 clear 之後仍然每 5 秒輪詢。
  - 輪詢每次都把 `gate: v.gate`，也就是已經被清空的值，原封不動寫回去，所以繪製時一直卡在「沒有 gate → 載入中」。
  - 停工的「等停下」名單也有同樣的問題。
- 修正（使用者選擇「gate 和停工名單都備份在模組裡」）：
  - 模組層級新增 `looking` 和 `waitingFor` 兩份備份，用 `setWaiting()` 同時寫入兩份。
  - 輪詢改寫 `looking ?? v.gate`；繪製、停工、復工都改讀 `v.gate ?? looking`。
  - 等停下名單改讀 state 和模組備份的聯集：`/clear` 之後靠模組那份，mod 重新載入之後靠 state 那份。
- 驗證：
  - 新增 2 個回歸測試：測試自己掛 `state.get`／`state.set` 再清空，模擬 `/clear`。修正前兩個都失敗，修正後全部 46/46 通過；tsc 結束碼 0，validate 通過。
  - 變異檢查：改回只從 state 讀 gate，測試會失敗。
- 審查（code-reviewer）：沒有 blocking。Advisory 1 採納：輪詢正在 `mute` 時按下復工，`mute` 可能晚於 `unmute --all` 生效，導致成員復工後仍被靜音。已改為復工先等輪詢做完；停工或復工進行中，輪詢不做靜音。新增 1 個回歸測試，用延遲的 `mute` 比對「實際生效」和 `unmute` 的先後：修正前失敗，修正後 47/47 通過。Advisory 2 的說明已修正：`/clear` 也會清空 reports 快取，進度條會暫時退回階段條，下一次回報就會恢復。
- 實環境驗證通過（2026-10-12，使用者）：在 webhtv-dev 的 agent 先執行 `/reload-plugins` 再執行 `/clear`，牆在 5 秒內恢復。

**S-05（2026-10-12，Done）：標題顯示，以及「…還有 N 項」的展開和收回**

- 起因：使用者回報「項目字眼太長無法全部揭示，看不出來在做什麼」，又追加「還有多少項目，希望可以展開跟收回」。使用者從附示意的選項裡選了「直排＋換行＋去掉代碼前綴」。
- 路由：Primary `tdd`；Closeout `code-review`（code-reviewer 唯讀審查）
- 變更：
  - `hooks/wall.ts`：新增 `plainTitle`（去掉代碼前綴）、`clip`、`lines`（依顯示寬度切成最多 2 行），`WIDE` 改成 `u` flag 並涵蓋 astral 字元，`Row.later` 放超出顯示的準備做項目。
  - `hooks/register.tsx`：
    - manager 牆改直排；成員視角和 manager 的每一列共用 `work()` 區塊。
    - 「正在做」最多 2 行，`+N` 保留在最後一行結尾。
    - 「…還有 N 項 ▸」按鈕展開成全部項目，再按收回，狀態存在 `expanded` atom。
    - 離線但名下還有工作的成員，也會顯示他的工作。
  - `types/index.d.ts`：`Row.later`，PluginState 加 `expanded`。
  - 測試：共 57 個。
- **另一個 session 的同期改動**（使用者確認那個 session 已停手，由本 session 接續）：
  - `hooks/wall.ts` 的 `buildWall` 加了離線成員過濾：只有名下還有未完成工作時才顯示。
  - spec Edge Case 1 改寫成同樣的規則（「使用者 2026-10-12 決定」）。
  - `hooks/wall.test.ts` 新增對應的測試。
  - 這些改動都保留沒動，本 session 只是在它的基礎上，讓離線成員的工作顯示出來。
- 已執行驗證：`claude plugin test` 57/57 通過；validate 通過；tsc 結束碼 0。
- Code review：
  - 第一輪有 2 個 blocking：
    1. 審查期間另一個 session 改了檔案，造成一個測試失敗 → 對方已經補好測試，現在全部通過。
    2. 離線成員的列把工作藏起來，違反新的 Edge Case 1 → 已改成顯示工作，並補測試。
  - Advisory 採納：
    - 2 行上限改成程式自己切行（`lines()`），不依賴終端機自動換行。
    - `+N` 不會再被截掉。
    - 代碼的判斷改嚴格，「API：」「10:30」不再被誤判。
    - emoji 和 CJK Ext-B 算 2 欄。
    - 拿掉沒用到的 `?? 60`。
  - Advisory 接受、不另外處理：直排之後每列變高，面板放不下時待排區會被擠到下面，見 D-13。
- 實環境：2026-10-12 使用者在 webhtv-dev 執行 `/reload-plugins` 後檢視直排、換行、去掉代碼前綴、展開／收回，回報「沒問題，結案」。

**S-06（2026-10-13，Done：單元測試＋實環境驗證）背景執行標記（spec BR-12）**

- 起因：使用者問牆上是否在項目後面標註背景執行。查證結果：沒有，而且 herdr-synapse 的 `who`／`work list` 都沒有這個欄位。使用者選定方案 1：成員在 headline 自己標記 `[背景]`。
- 變更：
  - `hooks/wall.ts`：新增 `isBackground()`、`width()`；`buildWall` 把 `[背景]` 和 `[n/m]` 一起記在回報快取裡，同一個項目沿用。
  - `types/index.d.ts`：`Report` 的 `n`、`m` 改成選填，新增 `bg`；`Row.now` 新增 `background`。
  - `hooks/register.tsx`：「▶ 正在做」最後一行的結尾加上「 · 背景執行」，放在 +N 前面，依顯示寬度保留空間。
- 已執行驗證：`claude plugin test` 60/60 通過（新增 3 個）；validate 通過；tsc（typescript 5.6.3）結束碼 0。變異檢查：把快取拿掉、只看當下的 headline，2 個新測試失敗。
- 推廣（2026-10-13，使用者要求）：
  - 用法寫進 webhtv-dev 的 charter（`charter set`，charter #2，board record #1550，未加 `--urgent`），原本那一行保留。
  - 另用 `post --to all --urgent` 通知（#1551）；`board --receipts` 顯示 3/3 位在線成員已讀。
- 實環境驗證（AC-016，2026-10-13）：claude-dev 自己把 task 設成 `[背景] W-87 Simulator …`（W-87 in_progress，10:52 用 `who` 確認）；使用者在 claude-dev 視窗看到牆上「▶ W-87 …」後面有「 · 背景執行」。
- 實環境沒有測到，只有單元測試涵蓋：和 `[n/m]`、+N 一起出現的情況，daemon 改寫 headline 後標記是否還在，發不帶 `[背景]` 的回報後是否消失。

### 人工測試結果

- 測試日期：
- 測試者：
- 結果：N/A
- 問題：

### 驗收確認

- 驗收條件狀態：Passed（AC-013 只有單元測試，實測需要停掉 notifier，會影響 webhtv-dev）
- 驗收後修正（`/clear` 卡在載入中、復工與靜音的時間差）：Passed。使用者已在 webhtv-dev 實際驗證。
- S-05 標題顯示與展開／收回：Passed。2026-10-12 使用者在 webhtv-dev 檢視通過。
- 驗收摘要：2026-10-12，使用者在 webhtv-dev 的 agent 執行 `/reload-plugins` 完成驗收。之後依使用者指示解散 `task-wall-test`（herdr-synapse 封存在 `_archive/task-wall-test-20261012T074606Z`），關閉 herdr workspace w4，並刪除 `~/claude-mods-test`；確認只剩 webhtv-dev 團隊、workspace 只剩 w1 和 w3、三個測試 agent 都已結束。
- 殘餘風險：
  - 復工用的是 `unmute --all`，human 自己設的靜音也會一起解除。
  - 停工靠 agent 自己配合，不是強制中斷。
  - codex 這類 agent 看不到牆。
  - 已經載入 mod、後來才加入團隊的 Claude，要手動輸入 `/task-wall` 才會出現牆。
  - `tests/fixtures` 含真實的 agent 名稱和工作標題，公開推送前要先匿名化。

---
**S-07（2026-10-15，單元測試 Done；實環境待測）settle 提示（spec BR-13、AC-017）**

- 起因：使用者問 task-wall 會不會主動告訴 manager 項目做完了。查證結果：牆不會；`work done` 本身會發一則 `done` 貼文給 requester 和 manager（`herdr_team/cmd_work.py:459`），但前提是成員真的有執行這個指令。使用者要求在牆上加 toast，並選定四種結果都跳、只放標題。
- 變更：
  - `hooks/wall.ts`：`Item` 新增選填的 `attempts`；新增 `snap()`（記下每個項目的狀態、owner、標題和最後一次 settle 時間）和 `settledSince()`。
  - `hooks/register.tsx`：`poll()` 只解析一次 `work list`，再呼叫 `announce()`；`stop()` 會丟棄記錄（加了 `shortcut:` 註記）。
- 已執行驗證：`claude plugin test` 64/64 通過（新增 4 個）；validate 通過（有 warnings，和之前一樣）；tsc（typescript 5.6.3）結束碼 0。
- 變異檢查：
  - 拿掉以下三處，各會讓 1 個測試失敗：關閉時清除記錄、manager 角色判斷、略過自己的項目。
  - 原本的 `status === 'done'` 檢查拿掉後測試還是全過。原因是 cancelled 沒有對應的提示文字，本來就會被濾掉，這個檢查是多餘的，已刪除。
- 實環境未測：要在 herdr 團隊裡讓成員實際執行一次 `work done`，看 manager 的牆有沒有跳 toast。

**S-08（2026-10-15，單元測試 Done；實環境待看）標題完整顯示（spec BR-11 改定）**

- 起因：使用者回報「task-wall 不要顯示…，真的看不出來項目是什麼」，並選定「全部完整換行」。
- 變更：
  - `hooks/register.tsx`：正在做、其他進行中、準備做、待排和閒置 headline 改成 `wrap="wrap"`。「正在做」改成單一 Text，`+N`、「 · 背景執行」接在結尾。準備做改成「標籤＋標題」兩欄。
  - `hooks/wall.ts`：刪除只供 2 行規則使用的 `lines()`、`clip()`、`width()` 和 CJK 寬度表。
  - 測試：
    - 刪除 `clip` 和 `lines` 的測試。
    - 原本的「最多 2 行」測試改成「四種標題完整、`wrap="wrap"`」。
    - `+N` 的測試改成斷言完整標題後接 `+1`。
    - 準備做的斷言改成標籤和標題分開找。
- 已執行驗證：`claude plugin test` 62/62 通過；validate 通過（有 warnings，和之前一樣）；tsc 5.6.3 結束碼 0。
- 實環境未看：終端機實際換行的樣子、待排區的按鈕和換行的標題並排時的版面。

**S-09（2026-10-15，Done：單元測試＋實環境驗證）閒置成員的完整 headline（spec BR-14、D-14）**

- 起因：S-08 之後，使用者回報 manager 牆上仍有「…」，例如「等使用者:團隊規則 Know...」。追查結果：這是 `who` 的 `last_headline`，herdr-synapse 已經先切成 24 欄（`sanitize.py:43`、`cmd_board.py:1904`），不是牆截的。
- 變更：
  - `hooks/wall.ts`：新增 `fullHeadline()`。
  - `hooks/register.tsx`：
    - 新增 `fullHeadlines()`：每次打開牆時執行一次 doctor 找出 tasks 目錄（模組變數 `tasksDir`，`stop()` 時重設）；之後每輪輪詢，對閒置而且被截斷的列讀 `tasks/<成員>.json`。
    - 加上 `shortcut:` 註記。
  - 測試：
    - AC-011、AC-015 的呼叫清單多了一次 doctor。
    - 測試替身新增 `doctor` 回應和 `fs.read`。
- 已執行驗證：
  - `claude plugin test` 64/64 通過（新增 2 個）；validate 通過（有 warnings，和之前一樣）；tsc 5.6.3 結束碼 0。
  - 變異檢查：拿掉 `fullHeadlines` 呼叫會讓 3 個測試失敗。
  - 真實資料核對：用 webhtv-dev 的 `who --json` 和 `tasks/*.json` 套用比對規則。
    - manager 的「等使用者：團隊規則 know…」會換成「等使用者：團隊規則 knowledge set、爬蟲抽離決定；監看 W-40／W-93」。
    - human 的「charter 已更新為 #2：新…」來自貼文，維持原樣。這一列 `kind=human`，本來就不會顯示。
- 實環境驗證（2026-10-15）：使用者在 webhtv-dev 的 manager 視窗執行 `/reload-plugins` 後，自己那一列顯示完整的「等使用者：團隊規則 knowledge set…」。這也證明在 herdr pane 裡，doctor 解析到的 tasks 路徑是對的。
- 實環境沒有測到，只有單元測試涵蓋：檔案不存在或格式不對時退回原樣；task 超過 30 分鐘、headline 改用貼文時維持原樣。

**S-09b（2026-10-15，單元測試 Done；實環境待看）閒置 headline 來自貼文時也顯示全文**

- 起因：S-09 實測通過後，使用者又看到「Manager：W-119 現在 rea…」。追查結果：這是 manager 的貼文 #2076。task 設定超過 30 分鐘後，herdr-synapse 的 headline 改用成員最後一則貼文（`daemon.py:1103-1108`，request 等種類前面加符號），所以 S-09 只讀 task 檔不夠。
- 變更：
  - `hooks/wall.ts`：`fullHeadline()` 改成接受多個候選全文；新增 `postHeadline()`，照 daemon 的規則加上種類符號。
  - `hooks/register.tsx`：task 對不上時改呼叫 `board --from <成員> --last 1`；結果依成員和截斷後的 headline 快取（加了 `shortcut:` 註記）；`stop()` 時清空快取；doctor 失敗也不會跳過貼文比對。
  - 測試：
    - AC-011、AC-015 的呼叫清單多了兩位閒置成員各一次 board。
    - 測試替身新增 `board --from` 的回應。
    - 新增 wall 測試 1 個、register 測試 1 個：貼文全文、符號不符時保留、headline 沒變就不再呼叫、不帶 `--new`。
- 已執行驗證：
  - `claude plugin test` 66/66 通過；validate 通過（有 warnings，和之前一樣）；tsc 5.6.3 結束碼 0。
  - 真實資料：用 herdr-synapse 自己的 `daemon.task_headline` 對 manager 的真實貼文產生截斷版：
    - note #2086「Manager：W-93 的 owner …」會換成全文。
    - request #2087「→ W-93 is ready for you…」也會換成全文。
  - 對 webhtv-dev 執行 `board --from` 前後，cursor 檔案的 md5 相同，確認不會移動已讀游標。
- 實環境未看：manager 牆上這種貼文來源的列。檢查當下，三位成員的 headline 剛好都來自 task，所以只用上面的方式模擬。

**S-13（2026-11-12，單元測試 Done；實環境待看）codex 交接後自動換新並接續**

- 起因：使用者問 task-wall 是不是無法讓 codex 執行交接。查到兩件事：(1) 設計上 codex 載入不了 handoff mod，只會照請求文字寫交接檔，不會清空；(2) 11/12 按的三次交接（#8474～8476）一直沒送到 codex-dev，是 herdr-synapse daemon 的問題（見下方「連帶處理」）。使用者接著要求：交接完要自己開新 session，並照交接內容接續開發。
- 限制：herdr-synapse 的 `clear` 只有 operator 能下，`--self` 只適用 compact（`cmd_board.py:2026`）。manager 是 operator，task-wall 跑在 manager 的 Claude 裡，所以由牆代為 clear。
- 實作：
  1. `HANDOFF_TEXT` 結尾加「寫完用 --kind handoff 回覆這則，不用自己清空，任務牆會幫你換新 session」。開頭「交接請求：」不變，handoff mod 照常比對。
  2. `handoff()` 多收成員的 kind（Row 新增 `kind`，取自 `who`）。kind 不是 claude 而且貼文成功時，把 `{ phase: 'reply', seq: 貼文 seq }` 記進模組變數 `awaiting`。
  3. `poll()` 在 `announce` 之後呼叫 `followHandoffs()`：reply 階段查 `board --from <成員> --kind handoff --since <seq>`，有貼文就 `clear <成員> --yes --reason 交接完成，換新 session 接手`，改成 `{ phase: 'clearing', seq: record_seq }`。clearing 階段查 `board --from system --kind system --since <record_seq>`，看到 `event=context_cleared`、`member=成員` 才發 `交接接手：…artifacts/<名字>-handoff.md…` request，然後從名單移除。各步驟都有 toast。
  4. 接手 request 要等 context_cleared 才發：herdr-synapse `_add_pending` 遇到非 nudge、非 brief 的排隊（clear 是 control）會直接換成新的 nudge 排隊，等於把 `/new` 吃掉。
- 已執行驗證（2026-11-12）：`claude plugin test` task-wall 73/73（新增 2 個：codex 的回覆→clear→等 context_cleared→接手 request、只做一次、別人的 context_cleared 不算；Claude 成員不查回覆也不 clear）。`stop.test.ts` 的 row helper 補上 `kind`。變異檢查四項，各自只有對應的測試失敗（72/1），都已還原：拿掉 kind 檢查、拿掉 member 比對、不等 context_cleared 就發接手、接手後不移出名單。`claude plugin validate` 通過（warnings 和之前一樣）。`tsc` 5.6.3 結束碼 0。
- 實環境未看：manager 視窗要 `/reload-plugins` 才會載入新版。
- 連帶處理（herdr-synapse，不在本 repo）：
  - daemon 卡住：11/11 09:55 排給 codex-dev 的重新 briefing 被判成 `read_before_nudge`，一直沒送出，之後所有提醒都排在它後面（`daemon.py` `_add_pending`），`nudge --force` 也沒用。`daemon start --replace` 重啟後重建排隊，log 出現 `rebuilt pending ... [8474, 8475, 8476] (never nudged)`，強制提醒 03:05:38 `landed_working`，03:06:38 `read up to #8493`。
  - codex `compact --self` 一直回 `daemon_down`：`process_start_time()` 用 `ps -o lstart`，輸出跟著語系走。daemon 在 zh_TW 環境啟動記下「四 11月/12 …」，codex 的 shell 印出「Thu Nov 12 …」，對不上。已在本機外掛 `~/.config/herdr/plugins/github/herdr-synapse-d2a8b237b19c/herdr_team/daemon.py` 的 `process_start_time` 加 `env=dict(os.environ, LC_ALL="C")`（`shortcut:` 註記，**本機暫時修補，`herdr-synapse update` 會蓋掉，列入待換清單，待上游修**）。重啟後 daemon 記成「Thu Nov 12 11:15:26 2026」，`daemon status` 在 zh_TW、`LC_ALL=C`、`env -i` 三種環境都回 alive。codex 端 `compact --self` 本身還沒重測。
  - 這次的 codex-dev：03:15 由 human 執行 `clear webhtv-dev-codex-dev`（#8508），codex-dev 視窗在前景，被 `focused` 擋了 5 分鐘，03:20:47 打進 `/new`。03:21:54 daemon 記「clear of webhtv-dev-codex-dev took effect (Codex /new returned idle)」，看板出現 #8510 `context_cleared`（`member` 是 codex-dev），這就是 S-13 等的訊號。手動發接手 request #8512（和 `pickUp()` 同一段文字）。
  - **新發現的阻礙**：Codex v0.167.1 的 `/new` 會先跳出「Where should the new conversation run? 1. Use current Git worktree / 2. Create new Git worktree」選單，要按 Enter 才會真的進新對話。daemon 的 briefing 和接手 nudge 都卡在這個選單前面。這次是使用者要求後，由 Claude 用 `herdr pane send-keys w1:pQ enter` 選 1，再用 `herdr pane send-text` 打入接手指令。03:3x codex 開始執行 orient、讀交接檔（Context 4%）。使用者說之前每次 codex 交接後都卡在這個選單。Codex 的 `worktrees` feature 狀態是 `removed`（`codex features list` 顯示 removed、true），設定關不掉，所以改由 task-wall 處理（見下一項）。03:25 codex 新 session 回 #8517「交接接手完成：已 orient、讀頂端摘要並核對 W-303…目前依交接待命」，接手內容正確。
- 追加（2026-11-12，處理 worktree 選單）：`followHandoffs` 看到 context_cleared 後，先呼叫 `currentWorktree()`：用 `who` 查成員的 `pane_id`，`herdr pane read` 讀畫面；畫面有「Where should the new conversation run?」而且 `›` 在「1. Use current Git worktree」時送 `herdr pane send-keys <pane> enter`；反白在別的選項時不按，toast 請 manager 自己去選；沒有選單就什麼都不做。之後才發接手 request。比對的是 Codex 0.167.1 的選單文字（`shortcut:` 註記）。新增 2 個測試（沒有選單不按鍵也不 toast、反白在選項 2 時不按並 toast），主測試加上「Enter 在接手 request 之前」。task-wall 75/75、tsc、validate 通過。變異檢查三項都只讓對應的測試失敗，已還原：拿掉反白檢查、拿掉選單檢查、不處理選單。task-wall 自動按 Enter 這一步還沒在實環境跑過，這次是 Claude 手動按的。

**S-12（2026-10-27，單元測試 Done；實環境待看）修交接存錯內容**

- 起因：S-11 第一次實測（webhtv-dev，manager 對 claude-dev、claude-dev-2、codex-reviewer-2 按交接）。第一次按沒有反應：三位成員的程序是 10/20 09:41 啟動的，handoff mod 的 `prompt.submit` 是 10/20 17:40 才加的，成員之後沒有 `/reload-plugins`，所以跑的還是舊版。使用者對三位成員執行 `/reload-plugins` 後再按一次（#3885、#3887、#3888），三位都自動 `/clear` 也開了新對話，但交接檔和新對話收到的都是錯的內容。
- 根因：mod 用 `board --peek` 找請求，不會把請求標成已讀。agent 輸出摘要後要結束這一輪，herdr 的 Stop hook（`~/.claude/hooks/herdr-synapse-hook.sh stop`）看到「1 unread board post」就擋下來，agent 只好繼續讀看板、回一句「交接已完成」。這還算同一輪，所以 `turn.complete` 的 `e.answer` 是最後這句，不是摘要。mod 把這句當成摘要存進交接檔、`/clear`，再送進新對話。transcript 證據：claude-dev `d5ec79c3…` 02:32:45、reviewer-2 `34f97215…` 02:33:25、dev-2 `78af93f2…` 02:34:02，三位都是「摘要 → Stop hook feedback → 補一句」。
- 連帶損害：成員交接檔被整份覆蓋（`own ? \`${summary}\n\``）。reviewer-2 原本 32KB 的累積交接只剩 288 bytes。已在 2026-10-27 還原：原檔加上 transcript 裡真正的摘要（claude-dev 另外保留新 session 寫的最新內容，加上 02:27 手寫版）。還原前的檔案和撈出來的摘要存在 `/private/tmp/claude-501/-Users-chengchenchih/c396ca14-a3a7-441f-a728-7508da154e6a/scratchpad/handoff-backup/`（暫存，不是永久位置）。新對話已經用錯的摘要開工了，要請它們重讀交接檔。
- 計畫變更（handoff `hooks/register.tsx`）：
  1. `handoffAsked` 改回傳接受的請求 seq；`prompt.submit` 接手後對每個 seq 執行 `board --new --thread <seq> --json`。查過 herdr-synapse `cmd_board.py:1505-1512`：有 `--thread` 篩選時，游標只會推到第一則沒顯示的未讀貼文之前，顯示過的 seq 會個別記成 seen，所以只會把這一則標成已讀，不會吞掉其他貼文。
  2. `turn.complete`：`summary` 不是以 `# 交接摘要` 開頭時，當成失敗處理：phase 回 idle，toast「交接中止：最後的回覆不是摘要（可能被 Stop hook 擋下後又繼續），對話沒有清空」，不寫檔。寫摘要期間如果有其他新貼文，Stop hook 照樣會擋，這一條保證不會再存錯、也不會清空。
  3. 成員交接檔改成附加：檔案已存在時，寫成「原內容 + `\n\n---\n\n` + 摘要」，不整份覆蓋。非成員路徑（`docs/current-task-state.md` 的 upsertBlock）不變。
- 測試：`handoff.test.ts` 加入以下案例：接手時對該 seq 呼叫 `--new --thread`；同儕的請求不會被標成已讀；回覆不是摘要時不寫檔、不 clear；成員檔有舊內容時保留並附加。每項都做變異檢查。
- 已執行驗證（2026-10-27，使用者確認計畫後實作）：`claude plugin test` handoff 11/11。既有測試改兩處：共用檔測試的摘要補上標題；成員檔測試改成預期附加。新增「回覆不是摘要就不寫檔、不 clear」，nudge 測試加上 `--new --thread 7` 斷言，同儕測試加上「沒有 `--new` 的 run」斷言。變異檢查四項，各自只有對應的測試失敗（10/1），都已還原：拿掉標已讀、拿掉開頭檢查、改回整份覆蓋、同儕請求也算接手。validate 通過（warnings 和之前一樣）。tsc 5.6.3 結束碼 0（handoff 沒有自己的 types，借 task-wall 的 `.claude-plugin/types`，tsconfig 暫放 scratchpad）。版本號沒有改（仍是 0.1.2）。
- 實環境未看：要先對三位成員 `/reload-plugins`，再按交接。
- 不做：用 `turn.step` 抓第一段回覆。型別裡 `turn.complete` 只給最後一則訊息，改用 `turn.step` 可以解決「寫摘要時又有新貼文」的情況，但比較複雜，等第 2 條在實測中真的常被觸發再說。
- 已知限制（沿用）：請求不是靠 nudge 送進來時（例如 claude-dev 這次卡在用量上限，恢復後是「Continue…」那一行，請求由 herdr board hook 塞進對話），mod 不會接手，agent 只會手寫交接、不會清空。

**S-11（2026-10-20，單元測試 Done；實環境待看）成員交接按鈕**

- 起因：使用者要在 task-wall 每個成員後面加交接按鈕，觸發交接程序。
- 限制：交接流程（寫摘要 → 存檔 → `/clear` → 新對話接手）在 handoff mod 裡，只能在成員自己的 session 跑；manager 不能 send-keys 進成員視窗，唯一管道是 board 貼文，notifier 在成員閒置時打一行 `[herdr-team nudge]` 進去（nudge 本身不含貼文內容）。
- 決定（使用者選定）：全自動；一般貼文，等成員這一輪做完才生效，不用 `--interrupt`。
- 變更：
  - task-wall `hooks/register.tsx`：manager 視角的名字行，在線且不是自己的成員加 `交接` 按鈕（key `handoff-<成員>`）；按下 `post "交接請求：…" --to <成員> --kind request --no-wait`，toast 回報。貼文本身寫清楚要做什麼，讓沒裝 handoff mod 的成員（例如 codex）也能照做（只寫檔、不清空）。
  - handoff `hooks/register.tsx`：`prompt.submit` 攔閒置時（無 `turnId`）的 `[herdr-team nudge]`，用 `board --peek --kind request --json` 找開頭是「交接請求：」、還沒處理過的貼文；只接受 `who` 裡的 manager 或 `human` 發的。符合就把這次輸入換成交接摘要指令、phase 設 writing，之後照原流程存到 `<team_dir>/artifacts/<名字>-handoff.md`、`/clear`、送出摘要。處理過的 seq 記在模組變數（`/clear` 不會清掉）。
- 已執行驗證：task-wall 69/69、handoff 10/10；變異檢查：拿掉 manager 檢查，同儕請求測試失敗（9/1），已還原；兩邊 validate 通過（warnings 和之前一樣）；tsc 5.6.3 兩邊結束碼 0。
- 追加防連按（2026-10-20 使用者要求）：模組變數 `asking`（成員名單），送出中該成員的按鈕換成灰字「正在請 X 交接…」，`$.ui.invalidate` 立刻重繪，完成（成功或失敗）才恢復；送出中再按直接略過。其他成員的按鈕不受影響。新增 2 個測試（灰字與恢復、同時按兩下只送一則）；變異檢查：拿掉略過判斷 → 連按測試失敗，拿掉 invalidate → 灰字測試失敗，皆已還原。task-wall 71/71、tsc、validate 通過。
- 實環境未看：manager 按交接 → 成員閒置後收到 nudge → 自動寫摘要、存檔、清空、接手的整段流程。
- 已知限制：nudge 若在成員工作中被打進來（有 `turnId`）不處理，要等下一個 nudge；reload 會忘記已處理的 seq，請求還沒被讀掉時可能再交接一次；`peek` 會看到發給 all 的請求。

**S-10（2026-10-16，單元測試 Done；實環境待看）停工／復工按下立刻有回饋**

- 起因：使用者回報按下一鍵停工後畫面沒有即時刷新，感覺像沒按到。
- 根因：`stopAll` 要依序跑完 `who`、每位忙碌成員的 post、每位閒置成員的 mute、`task`，最後才 `setWaiting`，牆才第一次重繪；這段期間畫面不變。`resumeAll` 也一樣，而且一開始清空等停下名單，標題會短暫退回「⏸ 靜音中」。進行中的 `acting` 只是模組變數，不會觸發重繪。
- 變更（使用者選「標題＋按鈕都變」）：
  - `hooks/register.tsx`：`acting` 從布林改成 `'stop' | 'resume' | undefined`；新增 `setActing()`，設定時呼叫 `$.ui.invalidate('ui.render')`；`stopAll`／`resumeAll` 開始和 `finally` 都改用它。繪製時，進行中標題顯示「⏳ 停工中…」或「⏳ 復工中…」，按鈕位置換成灰字（進行中再按本來就會被 `acting` 擋下，所以不顯示按鈕）。
  - 用模組變數而不是 `$.state`：reload 之後模組重置，不會留下卡住的「停工中…」。
  - `hooks/register.test.ts`：測試替身新增 `slowPost`；新增 1 個測試，在 post 還沒回來時檢查標題、灰字、兩個按鈕都不在，跑完後恢復成復工按鈕；復工同樣檢查。
- 已執行驗證：`claude plugin test` 67/67 通過；變異檢查：拿掉 `invalidate`，新測試失敗（66/1），已還原；validate 通過（warnings 和之前一樣）；tsc 5.6.3 結束碼 0。
- 實環境未看：manager 視窗實際按 s／r 的觀感。

## 10. 風險與回滾

### 主要風險

0. `tests/fixtures` 含有 webhtv-dev 的真實 agent 名稱和工作標題；公開推送 `~/claude-mods` 之前，要先匿名化。
1. herdr-synapse 升級後 JSON 欄位改變，牆就會壞掉。BR-14 讀內部檔案的部分，路徑或格式改變時會退回 24 欄 headline。緩解：只依賴 spec 列出的欄位；解析失敗時顯示錯誤，不讓整個面板崩潰。
2. `unmute --all` 會一起解除 human 自己設的靜音（ADR 0001）。
3. 測試團隊的行為可能和現役團隊不同（例如成員種類不同）；S-03 以 claude 種類的成員為主。
4. 面板在 Claude Code 裡要 144 欄才會自動開出來；手動打開則任何寬度都可以。如果 herdr 的分割視窗太窄，就要靠手動打開。

### 回滾 / 緩解

1. S-01a、S-01b 都是唯讀的，回滾就是刪掉程式檔。S-04 之後要回滾，就執行 `claude plugin uninstall task-wall`，並從 marketplace 移除；mod 不會在團隊目錄留下任何自己的資料。
2. 停工被中斷、狀態卡住時，手動執行 `herdr-synapse unmute --all`。
3. 測試團隊收尾：`herdr-synapse dissolve task-wall-test`、`herdr workspace close w4`，再刪除 `~/claude-mods-test/`。

---

## 11. Next Steps

1. S-12 實環境驗收：三位成員 `/reload-plugins` 後由 manager 按交接，確認交接檔末尾是真正的摘要、新對話第一則也是摘要。
2. S-13 實環境驗收：manager `/reload-plugins` 後對 codex-dev 按交接，確認 codex 用 handoff 回覆後，牆自動 clear、`/new`，task-wall 自動選掉 worktree 選單，新 session 收到「交接接手」request 並照交接檔繼續。
3. herdr-synapse 上游回報：卡住的重新 briefing 擋下所有提醒；`process_start_time` 跟著語系走。本機的 LC_ALL=C 修補在上游修好後移除。
4. S-07 實環境驗收（AC-017）：見 `docs/todo.md` 的 T-20261015-settle-toast。

---

## 12. DoD

1. spec 和 ADR 已和實作同步
2. AC-001～AC-015 都有明確結果
3. 實作和驗證結果已回寫到 §9
4. 未完成項目或剩餘風險已列成 action items

---

## 13. Plan Review Evidence

| Field | Result |
|---|---|
| Review State | `PASS` |
| Verdict | `PASS`（2026-10-12 需求變更後重新審查；qa-expert 唯讀審查，無 blocking） |
| Review Basis | `docs/plans/task-wall-plan.md`、`docs/specs/features/task-wall.md`、`docs/decisions/0001-stop-resume-sequence.md`、`docs/todo.md`；假設：herdr-synapse 0.20.0、Claude Code 2.1.296 的 mod API（dock ≥110 欄、未經要求的面板 ≥144 欄） |
| Intent Alignment | `Pass`：BR-8、BR-9、D-10～D-12、AC-014、AC-015 符合使用者的新需求和三個選擇；manager 全隊牆維持不變 |
| Execution Readiness | `Pass`：S-01c 沒有被擋，成果可以驗證（單元測試＋測試團隊），觸及的檔案都已列出；advisory 已補進 §2、D-10、S-01c、S-04、§5、§8、§9 |
| Key Decision Point | D-10 的已知限制：手動關掉的牆，重新載入時會再打開 |
| Blocking Findings | `None` |
| Advisory Findings | 尚未確認：`me` 和 `who` 的成員名稱格式是否一致、`session.start` 在 resume 或 clear 時會不會觸發；已列入 S-01c 的實測項目 |
| Blocking Decision | `None` |
| Next Governed Action | `$execute-from-plan` S-01c |
| Invalidation Reason | `N/A` |
