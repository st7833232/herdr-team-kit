# task-wall：herdr 團隊任務牆

> 狀態：Active
> 建立日期：2026-10-12
> Owner：Claude Code（主 agent）；驗收：使用者
> 對應 Plan：`docs/plans/task-wall-plan.md`
> 相關分析：N/A（新建置；herdr-synapse 契約證據列於 §6）
> 相關決策：`docs/decisions/0001-stop-resume-sequence.md`

---

## 1. 背景與目標

- 問題背景：herdr-synapse 團隊的進度散在 `who`、`work list`、看板貼文裡，要下好幾個指令才看得出誰在做什麼、接著要做什麼、還有哪些工作沒人做。停工目前靠手動逐一通知（2026-10-12 時 `webhtv-dev` 的成員 task 標題都是「暫停中：等使用者通知…」）。
- 目標：在 Claude Code 裡用一個面板看到全隊工作狀態，並且能直接認領或指派工作、一鍵停工與復工。
- 成功標準：§5 的 AC 全部通過。

---

## 2. 使用者與情境

### 主要使用者 / 角色

1. **manager**：`herdr-synapse me` 顯示為 team manager 的成員。看的是**全隊牆**：每位成員正在做、準備做，還有待排區。可以指派待排工作，也能執行一鍵停工與復工。manager agent 用 `herdr-synapse work add` 發佈待排工作（2026-10-12 使用者選定），牆本身不提供新增功能。
2. **一般成員**：團隊裡的其他成員。看的是**我的工作＋待排**（2026-10-12 使用者選定）：上方是自己正在做的項目（含進度條）、其他進行中的項目和準備做的項目，下方是可以認領的待排區。不列出其他隊友。
3. **非成員**：在 herdr 裡但不屬於這個團隊的 Claude Code 視窗。只會看到「這個視窗不是團隊成員」的提示，看不到牆的內容：非成員執行 `who`、`work list` 都會得到 `not_a_member`，身分是從行程樹推出來的，無法繞過（`identity.py:719-724, 778-783`）。

### 主要流程

1. 團隊成員的 Claude 一啟動，或執行 `/reload-plugins` 時，牆就自動開在 CLI 右邊（dock）。也可以手動輸入 `/task-wall` 打開。面板每 5 秒更新一次。
2. manager 看每位成員的「正在做」（含進度條）和「準備做」；成員看自己的工作。
3. 看待排區，按 `[認領]` 或 `[指派給… ▾]`。
4. manager 按 `[⏸ 一鍵停工]`（快捷鍵 s）後，牆上逐一顯示每位成員「已通知（插話）／冷卻中改 urgent，等停下 → ⏸ 已靜音」。
5. manager 按 `[▶ 一鍵復工]`，解除靜音並通知全員繼續。

---

## 3. 範圍

### In Scope

1. manager 的全隊牆：成員列（正在做、進度條、準備做、context %、離線狀態）和待排區；成員的「我的工作＋待排」
5. 團隊成員的 Claude 自動把牆開在右邊（dock）
2. 認領（成員）與指派（manager）
3. 一鍵停工與復工（manager）
4. 依角色自動判斷畫面：manager、成員；非成員只顯示提示
7. manager 牆上的 settle 提示（BR-13）

### Out of Scope

1. 新增、編輯、取消工作項目：由 manager agent 用 `herdr-synapse work add` 等指令處理（2026-10-12 使用者選定，牆上不加輸入框）
6. 非 Claude Code 的 agent（例如 codex）：載入不了 Claude Code mod，看不到牆
2. 修改團隊規則或 instructions，例如要求成員照 `[n/m]` 格式回報：屬於 human 的權限，由使用者自己加
3. 強制中斷（對成員視窗送 Esc）：違反 herdr-synapse 的規則
4. human 身分操作：Claude Code 視窗算 agent 視窗，`--as human` 會被拒絕
5. 跨團隊（link）的牆

---

## 4. Business Rules 與 Edge Cases

### Business Rules

1. **BR-1 正在做**：成員名下狀態為 `in_progress`、`blocked`、`in_review`、`changes_requested`、`failed`、`partial` 的工作項目。有多筆時，進行中的項目排在 `failed`、`partial` 之前，再取最近一次認領的那筆（`attempt.claimed_at`，沒有就用 `updated_at`；時間無法解析時視為最舊），其他筆數顯示為 `+N`。2026-10-12 的真實資料中，claude-dev 同時有 W-37（05:55 重新認領）和 W-48（05:58 認領），標題顯示的是 W-48，所以不能用「最小編號」。成員沒有任何進行中的項目時，「正在做」改顯示 `last_headline`，沒有就顯示「（閒置）」，不畫進度條。`failed` 和 `partial` 不畫進度條，改顯示「⚠ 失敗／部分完成，待處理」。這兩種是已結算但還沒結案的狀態，`work list` 仍會列出；`done` 和 `cancelled` 則不會出現。
2. **BR-2 準備做**：成員名下狀態為 `assigned` 的項目，`ready=true` 的排前面，同一組再依 W 編號排序。最多顯示 2 筆，其他顯示「…還有 N 項」。
3. **BR-3 待排**：`owner` 為空、狀態為 `open` 的項目。`ready=true` 的顯示「可開始」並給按鈕，否則顯示「等 W-x」且不給按鈕（依 `waiting_on` 判斷）。
4. **BR-4 進度條**：
   - 成員 `last_headline` **開頭**符合 `[n/m]`（0 ≤ n ≤ m，m > 0）時，進度 = n/m，標示為「回報」。
   - 解析到的進度記在 `$.state`（以成員和 W 編號為鍵），只要該成員的「正在做」還是同一個 W 編號就沿用，並標示「N 分鐘前回報」。因為 `last_headline` 會自己變掉：task 超過 30 分鐘會改顯示最後一則貼文；成員自己發貼文後，在下一次 30 秒心跳之前會被蓋掉；認領工作後也會被改寫成「W-N: 標題」（`daemon.py:1070, 1099-1107, 3100`、`cmd_work.py:388`）。
   - 沒有回報過的項目依階段畫 4 格：`in_progress`/`blocked`/`changes_requested`=2、`in_review`=3。第 1 格代表「已指派」，但已指派的項目會列在「準備做」，不畫進度條。
   - 「N 分鐘前回報」從第一次看到這組 n/m 開始計算，n/m 改變才重新計時。
   - 畫面上數字放在進度條前面（`5/9 ████░░`、`執行中 2/4 ███░░`），窄面板截斷時只會截到條的尾端。
   - `[n/m]` 一定要放在開頭，因為 `last_headline` 被截短到 24 個顯示欄，中文字佔 2 欄，大約只剩 11 個中文字（`daemon.py:1102`、`sanitize.py:43`）。
5. **BR-5 角色判斷**：
   - 非 herdr 環境（`HERDR_ENV≠1`）：顯示「不在 herdr 團隊內」，不輪詢。
   - `herdr-synapse me --json` 結束碼不是 0（`not_a_member` 是 3，`team_ambiguous` 是 1）：顯示「這個視窗不是團隊成員」和錯誤碼，不輪詢。
   - 成功且 `manager=true`：manager 視角；成功但不是 manager：成員視角。
6. **BR-6 停工與復工**：照 `docs/decisions/0001-stop-resume-sequence.md` 的順序執行。對象是 `status=active`、排除自己、排除 `kind=human`、排除離線（`left`）的成員。
7. **BR-7 輪詢**：面板打開後每 5 秒檢查一次。面板有放上畫面（`isPlaced`）時，才執行 `who --json` 和 `work list --json`；沒有放上畫面時跳過這一輪，但保留計時器，面板一放上畫面就恢復。收到 `ui.close`，或面板已經不在 `$.ui.panes()` 裡時，取消計時器；重新打開會立刻讀取一次。同時開兩次只會有一個計時器。「上次成功」顯示本地時間。`/clear` 會清空 session 的 `$.state`（`session.end` reason clear，之後不會有 `session.start`），但 mod 和它的計時器都還在。所以「誰在看」（gate）和停工的「等停下」名單，都在模組裡多存一份，每次輪詢再寫回去：`/clear` 之後最多 5 秒，牆就會恢復；停工到一半時清除對話，也不會漏掉靜音。（2026-10-12 驗收後修正：原本 `/clear` 之後會一直顯示「載入中…」。）mod 熱重載後，由 BR-8 的自動開啟接手面板：是成員就重新 open 並輪詢；牆還開著但 `me` 失敗時，也會接手並顯示原因，不會停在舊畫面。實測發現不重新 open 的話，舊面板不會再重畫。
8. **BR-8 自動開啟**（2026-10-12 使用者選定）：
   - `session.start` 時，如果是互動式 session（`isInteractive`），`HERDR_ENV=1`，而且 `me --json` 成功（是團隊成員），就自動 `$.ui.open` 打開牆。熱重載和 `/reload-plugins` 也會觸發 `session.start`；`/clear` 不會（2026-10-12 實測）。
   - `claude -p` 這類 headless 執行即使在成員視窗裡，也不會自動開，否則會一直輪詢到行程結束。
   - 自動開啟失敗（例如別的 plugin 拒絕 `ui.open`）時，把原因顯示在牆上。
   - 非成員和 herdr 外面都不會自動開；非成員在 herdr 裡只會多呼叫一次 `me`。
   - 位置由引擎決定：全螢幕版面而且夠寬時開在右邊（dock），否則開在輸入框上方。自動開啟屬於「未經要求」：視窗 ≥144 欄才會顯示；同一個 id 使用者手動開過、而且沒有手動關掉時，≥110 欄就會顯示。寬度不夠就先不顯示，等視窗變寬或使用者手動打開；不顯示時不輪詢（BR-7）。
   - 已知限制：手動關掉的牆，下次 `session.start`（熱重載、`/reload-plugins`）時會再自動打開。手動關閉也會讓「≥110 欄」的優待失效，回到 ≥144 欄才顯示。目前沒有「這個 session 不要自動開」的選項。
   - 已知限制：用 `create --member` 或 `add` 把**已經在跑、而且已經載入 task-wall** 的 Claude 加進團隊時，`session.start` 早就跑過了，要手動 `/task-wall` 一次或重新啟動 Claude。這時執行 `/reload-plugins` 沒有用：mod 已經載入而且資料夾沒有變動，就不會重新觸發 `session.start`（2026-10-12 用 tw-new 實測）。
   - 安裝之前就在跑的 Claude：執行一次 `/reload-plugins`，task-wall 第一次載入時會觸發 `session.start`，是團隊成員就自動開牆（2026-10-12 用 tw-new 實測：停用後重新載入，再啟用後重新載入）。
9. **BR-9 成員視角**：
   - 「我的工作」：正在做的項目（BR-1 選出的那筆，含進度條）、其他進行中的項目（列出 id、標題、狀態）、準備做（BR-2）。
   - 下方是待排區（BR-3）。
   - 不列出其他隊友。
   - manager 視角維持全隊牆。

10. **BR-10 認領與指派**（S-02）：
   - 只有 ready 的待排項目有動作：成員按「N 認領」（`work claim`），manager 用「指派給…」選單（`work assign`）。選單選項是不在離線狀態的 agent 成員。
   - 結果用 toast 顯示；失敗時顯示 CLI 錯誤碼，例如 `work_taken`、`work_already_claimed`、`work_waiting`。成功後立刻刷新；剛好有輪詢在跑時，跑完再補一次。
   - 指派前先用 `work show` 重新確認項目還是 open、沒有負責人。牆最多會落後一次輪詢，這樣可以避免把別人剛認領的工作搶走（CLI 只擋已結案的項目）。
   - 鍵盤：手動輸入 `/task-wall` 會讓牆拿到鍵盤（`focus: true`），標題列顯示「⌨ 鍵盤在牆上（Esc 返回）」。成員按數字 1～9 認領對應項目，manager 用 Tab 移到選單、上下鍵選人、Enter 指派。不設 `autoFocus`：一個誤按的 Enter 不會執行任何動作。認領和指派都無法乾淨地復原，CLI 沒有取消認領。
   - 自動開啟的牆不拿鍵盤。
   - 已知限制（ponytail）：數字依照上一次輪詢的 ready 順序編號；前面的項目變動時，數字可能位移，toast 會寫出實際動到的項目。
   - 已知限制（ponytail）：mobile 介面沒有 Select，manager 在 mobile 上沒有指派選單。

11. **BR-11 標題顯示**（2026-10-12 使用者選定「直排＋換行＋去掉代碼前綴」）：
   - 去掉代碼前綴：標題開頭是代碼、後面接「：」或「:」時，只顯示冒號後面的說明。代碼的定義是：由大寫英文和數字組成、至少有一個 `-`、`_` 或 `.` 分隔、而且含有英文字母，所以「API：…」「10:30 …」不會被當成代碼（S-05 code review）。例如「QIST-GATE-BEILEHU：BeiLeHu 唯讀資料閘門」顯示成「BeiLeHu 唯讀資料閘門」。去掉之後沒剩下文字，或沒有這種前綴時，就照原標題顯示。W 編號照常顯示。只影響畫面，資料本身不變。
   - manager 的全隊牆改成直排：每位成員第一行是名字和狀態（ctx、離線、靜音或停工進度），下面依序是「▶ 正在做」、進度條、「準備做」，都用整個面板寬度。
   - 項目標題一律完整顯示，不截斷、不加「…」（2026-10-15 使用者改定，取代原本「正在做最多 2 行、其他一行截斷」）：正在做、其他進行中、準備做、待排，還有閒置時顯示的 headline，放不下就交給終端機自動換行。manager 的「+N」和 BR-12 的「 · 背景執行」接在「正在做」標題的結尾。「準備做：」標籤自成一欄，標題換行後仍對齊標題本身。標題列、成員名稱、狀態和進度條維持一行。代價：每列變高，成員多或標題長時，待排區會被擠到下面，需要捲動。
   - 「…還有 N 項 ▸」是一個按鈕（2026-10-12 使用者要求）：按一下展開全部準備做的項目，按鈕變成「▴ 收合」，再按一次收回。manager 牆每位成員各自展開或收回；成員視角就是自己那一份。展開狀態存在 session 的 `$.state`，`/clear` 之後會回到收合。鍵盤操作：用 `/task-wall` 讓牆拿到焦點，Tab 移到按鈕，按 Enter。

12. **BR-12 背景執行標記**（2026-10-13 使用者選定「成員在 headline 自己標記」）：
   - 成員用 `herdr-synapse task "[背景] …"`，或有進度時用 `task "[5/9][背景] …"`，表示正在做的項目在背景執行（例如在等長時間的建置或測試）。`[背景]` 只在開頭、或緊接在 `[n/m]` 後面才算，因為 `last_headline` 只有 24 欄。寫成 `[背景][5/9]` 會讀不到進度。
   - 標記和 BR-4 的進度一起記在 `$.state`，只要「正在做」還是同一個 W 編號就沿用，所以 daemon 改寫 `last_headline` 不會讓標記消失。成員發新的 `[n/m]` 或 `[背景]` headline 時重新判斷：沒有 `[背景]` 就取消標記；只切換 `[背景]` 時，「N 分鐘前回報」不重新計時。換到別的項目時，標記不會跟過去。
   - 畫面：在「▶ 正在做」最後一行的結尾加上「 · 背景執行」，放在 manager 的「+N」前面，和「+N」一樣不會被截掉。manager 牆和成員視角都會顯示。
   - 沒有「正在做」的成員不顯示標記；它的 headline 會照原文出現在閒置那一行。
   - 限制：資料只來自成員自己的回報，herdr-synapse 沒有背景工作的欄位。成員忘了標記或忘了取消時，牆上就會不準。
13. **BR-13 settle 提示**（2026-10-15 使用者選定「四種都跳、只放標題」）：
   - 只有 manager 的牆會跳。成員對自己的項目執行 `work done` 之後，下一輪輪詢就會跳出一則 toast，停留 8 秒：`✓ claude-dev 完成 W-48：<標題>`。送審顯示 `⧗ … 已送審`，失敗顯示 `✗ … 失敗`，部分完成顯示 `◐ … 部分完成`。成員名稱去掉團隊前綴，標題照 BR-11 去掉代碼前綴。manager 自己 settle 的項目不跳。
   - 偵測方式：每一輪都和上一輪的 `work list` 比對，看每個項目最後一次 attempt 的 `settled_at`。
     - 還在清單上，而且 `settled_at` 變了：in_review、failed、partial 屬於這種。
     - 從清單上消失：`work list` 不列 done 和 cancelled。上一輪狀態是 in_review、failed、partial 的項目不算，因為它們是被審查、close 或 cancel 移走的，不是成員自己 settle。其他項目逐筆執行 `work show W-N`，只有狀態是 done、而且 `settled_at` 變了才跳。cancelled 不跳；`work show` 失敗就跳過，不影響這一輪輪詢。
   - 不讀看板（board）：讀看板可能會把 manager agent 的貼文標成已讀，干擾它收件。也不改用 `work list --all`：清單會隨團隊時間變長，每 5 秒都要抓全部。
   - 基準：牆打開後的第一輪只記下現況，不跳。關掉牆會丟棄記錄，所以關著的時候 settle 的項目，重新打開後不會補跳。面板只是被擠掉（isPlaced=false）時不會輪詢，但記錄保留，重新顯示時會一次補跳。
   - 限制：兩次輪詢之間 settle 又被 reopen 的項目，不會跳。

14. **BR-14 閒置成員的完整 headline**（2026-10-15 使用者選定「直接讀 task 檔」）：
   - 問題：成員沒有「正在做」時，牆上顯示 `who` 的 `last_headline`，但 herdr-synapse 已經把它切成 24 欄，結尾加上「…」（`sanitize.py` 的 `HEADLINE_COLUMNS = 24`），例如「等使用者：團隊規則 know…」。完整文字只存在 herdr-synapse 狀態目錄的 `tasks/<成員>.json`（`text` 欄位），沒有任何 CLI 指令會輸出。
   - 做法：
     - 只有閒置列、而且 headline 結尾是「…」或「...」時才處理。
     - 每次打開牆執行一次 `herdr-synapse doctor --no-probe --no-fix --json`，用它的 `state_root.path` 和 `slug` 組出 `<state_root>/sessions/<slug>/teams/<team>/tasks/`。不加這兩個參數時，doctor 會跳一則測試 toast，也可能去動 console pane。
     - 每輪讀該成員的 json。只有截斷後的 headline（去掉結尾的「…」）是 `text` 的開頭時才換成完整文字，連續空白和換行合併成一個空格。
     - task 設定超過 30 分鐘後，herdr-synapse 的 headline 改用成員自己的最後一則貼文（request、done、blocked、question 前面會加上 → ✓ ! ?）。task 對不上時，改用 `herdr-synapse board --from <成員> --last 1 --json` 讀那則貼文全文，套用同一條開頭比對規則（2026-10-15 使用者回報「Manager：W-119 現在 rea…」後補上）。沒有 `--new`，所以不會移動任何已讀游標（實測 `cursor.advanced=false`，cursor 檔案不變）。
     - 每位成員的貼文結果依「截斷後的 headline」快取；headline 沒變就不再呼叫 board，關掉牆時清空。
     - 都對不上時保留原樣。
   - 退回：doctor 失敗、檔案不存在或格式不對時，改用貼文比對；也對不上就顯示原本的 24 欄 headline，不報錯。關掉再打開牆會重新問 doctor。
   - 限制：新貼文的前 24 欄和上一則一模一樣時，快取會沿用上一則的全文。
   - 例外：這是唯一一處不透過 CLI、直接讀 herdr-synapse 內部檔案的地方（plan D-14）。

15. **BR-15 成員交接按鈕**（2026-10-20 使用者選定「全自動」「等這一輪做完」）：
   - 只有 manager 的牆有。每位在線、不是自己的成員，名字行後面一顆「交接」按鈕；離線成員沒有。
   - 按下送 `herdr-synapse post "交接請求：…" --to <成員> --kind request --no-wait`，不插話；notifier 在成員閒置時送 nudge。
   - 送出中，該成員的按鈕換成灰字「正在請 X 交接…」，完成前不能再按；其他成員不受影響。
   - 成員端由 handoff mod 接手：nudge 進來時查未讀、開頭是「交接請求：」、發文者是 manager 或 human 的貼文，有就只把那一則請求標成已讀（`board --new --thread <seq>`，否則 herdr 的 Stop hook 會擋下寫摘要那一輪），自動寫摘要、接在 `<team_dir>/artifacts/<名字>-handoff.md` 原內容後面（以 `---` 分隔）、`/clear`、新對話接手。最後的回覆不是以「# 交接摘要」開頭時，中止：不寫檔、不清空。同儕發的不自動處理，也不標已讀。（2026-10-27 S-12）
   - 沒裝 handoff mod 的成員（`who` 的 kind 不是 claude，例如 codex）照貼文文字自己寫交接檔，寫完用 `--kind handoff` 回覆。（2026-11-12 S-13，使用者要求交接完自己開新 session 並照交接內容接續開發）manager 的牆在之後每次輪詢時，看該成員在請求之後有沒有發 handoff 貼文（`board --from <成員> --kind handoff --since <請求 seq>`），有就執行 `clear <成員> --yes`（成員自己不能 clear，只有 operator 能），notifier 打 `/new` 並重新 briefing；看到 `context_cleared` 系統貼文（`member` 是該成員）後，再發一則「交接接手：…讀 artifacts/<名字>-handoff.md 最上方接手摘要，照它接續開發」的 request。Codex 的 `/new` 會先問「Where should the new conversation run?」，而且要選完才會出現 `context_cleared`（2026-11-13 實測），所以牆在等清空的每次輪詢、以及發接手 request 前，都會用 `herdr pane read` 讀成員畫面（反白不在第 1 項時 toast 只提醒一次）：看到這個選單而且反白在「1. Use current Git worktree」就送 Enter，反白在別處就不按、toast 請 manager 自己選。接手 request 一定要等清空完成才發：`/new` 還在排隊時發的貼文，會取代 notifier 排著的 clear（herdr-synapse `_add_pending`）。清空也會被吃掉：成員視窗被選中時 `/new` 最多等 5 分鐘，期間任何寄給它的貼文（例如 operator 在 asks 視窗看過 handoff 貼文後自動回的「Seen by the operator.」）都會取代排著的 clear（2026-11-13 skis-dev #260→#261 實際發生）；所以送出 clear 後約 6 分鐘（72 次輪詢）沒看到 `context_cleared` 就重送 clear 並 toast，最多重送 2 次，仍沒換新就放棄並 toast 請人處理。等待名單只在模組變數裡，reload 會忘記；這時成員只是保留舊對話，再按一次交接即可。

16. **BR-16 一個 tab 一面牆**（2026-11-12 使用者：「同一個 tab 有多個 pane…只需要一個任務牆，我點選哪一個 pane agent 顯示那個 agent 的內容」，選「獨立牆 pane」「照計畫做」）：
   - 為什麼不用 mod：Claude Code mod 的面板只能畫在自己那個 Claude 的 pane 裡，靠右（dock）要該 pane ≥110 欄（自動開 ≥144 欄）。4 個 agent 切成 2×2 後每格只有約 76～99 欄，牆會擠到輸入框上方，或乾脆不顯示。
   - 做法：tab 最右邊一整條 pane（label `task-wall`）跑 `node ~/claude-mods/task-wall/pane/wall-pane.ts --team <team>`。shell pane 對 herdr-synapse 來說是 human：`who`、`work list` 加 `--team` 可以讀，`me` 會回 not_a_member（2026-11-12 實測）。在 pane 裡跑的 Claude 會被當成「不在團隊的 agent」而被拒絕（`identity.py` tier 3），所以牆 pane 不用 Claude。
   - 每 5 秒讀 `who`、`work list`，每 1 秒讀 `herdr pane list`（這個指令不接受 `--json`，本來就輸出 JSON）。同一個 tab 裡被選中（focused）的 pane 是團隊成員時，就顯示他的內容：manager 看全隊（BR-11 直排），其他成員（含 codex）看「他的工作＋待排」（BR-9）。選中的是牆自己、不是成員的 pane，或別的 tab 時，保持上一位；剛啟動時顯示 manager。
   - 成員 Claude 的 mod 在 `session.start` 自動開牆前，先用 `HERDR_PANE_ID` 和 `herdr pane list` 檢查同一個 tab 有沒有 label 為 `task-wall` 的 pane；有就不自動開。`/task-wall` 手動開照常；重載時已經開著的牆照常接手。
   - 閒置成員的 headline 照 BR-14 補成全文（2026-11-12 使用者：「明明還有位置可以顯示，但是會顯示…」）：task 檔或最後一則貼文，以 human 身分讀看板不移動游標（實測 `advanced: false`）。
   - 閒置顯示（2026-11-12 使用者：「完成任務後好像沒有把任務清除」，選「只顯示（閒置）＋灰字最後回報」）：閒置成員的 headline 若是他自己的 task（task 檔文字以 headline 開頭），照常完整顯示；否則（task 超過 30 分鐘後 herdr-synapse 改用最後一則貼文）顯示「（閒置）」，下面一行灰字「最後回報：…」，依 pane 寬度截斷加「…」。只改牆 pane，mod 的牆仍照 BR-14。
   - 動作（S-15，2026-11-12 使用者選「全隊都停」「快捷鍵＋滑鼠點擊」）：牆是 human（operator），一鍵停工／復工的對象包含 manager；每位在線成員（含 manager）名字行都有「N 交接」，N 依團隊順序 1～9，兩種視角一致。s 停工、r 復工、數字鍵交接；滑鼠點按鈕本身也算（SGR mouse，`ESC[?1000h ESC[?1003h ESC[?1006h`，依顯示寬度換算換行後的列與欄，點到按鈕以外不算）。按鈕外觀（2026-11-12 使用者：「按鈕要能看的出是按鈕，滑鼠在按鈕上才需反白」）：平常是粗體青色的 `[ s ⏸ 一鍵停工 ]`、`[ 1 交接 ]`，滑鼠移到按鈕上才反白；滑鼠離開 pane 時不會收到事件，最後一顆可能保持反白，直到滑鼠回到 pane 裡移動。復工按下只會「待確認」，按 y（或再點同一顆）才執行，其他鍵取消；停工和交接按下立刻執行，不用確認（2026-11-13 使用者要求）。停工貼文以「急件・停工：馬上收尾…」開頭，送法不變：忙碌成員 `--interrupt`（本身就是 urgent，且會插進正在跑的回合），冷卻中改 `--urgent`。流程與 mod 共用 `hooks/flows.ts`（stopTeam、resumeTeam、askHandoff、followHandoffs），停工後補靜音（ADR 0001 step 5）和 codex 交接後續（S-13）由牆 pane 每 5 秒的輪詢接手；狀態只在行程記憶體，牆 pane 重開會忘記，跟 mod 的模組變數一樣。mod 那邊停工時還會把 manager 自己的 task 設成「暫停中」，牆 pane 不做（human 沒有 task）。
   - ctx 上色同 mod：四捨五入後 ≥80 紅、≥50 黃、其他綠；停工中、離線、靜音時改顯示文字不上色。
   - 限制：沒有認領、指派；沒有 settle toast（BR-13），要用時在 manager 的 Claude 打 `/task-wall`。寬字元用範圍判斷，終端機畫法不同的符號可能讓點擊差一列。
   - 版面：herdr 只能從單一 pane 切出新 pane，沒辦法直接在整個 tab 加一欄。做法是把一位成員搬到新分頁，在它右邊切出牆 pane（`--ratio 0.77`），再把其他成員搬回去排成 2×2，最後 `pane rename <牆> task-wall`。
17. **BR-17 復工時換版**（2026-11-13 使用者：「我按下復工時檢查可以嗎?」，選「兩個都由腳本控制」「照計畫實作」）：
   - 牆 pane 按「一鍵復工」確認後，先把狀態改成「⏳ 換版中…」並執行 `herdr-upgrade --team <team>`，跑完用 toast 顯示最後一行摘要，接著才照 S-15 解除靜音、發復工通知。換版失敗不會擋住復工。只有牆 pane（human）會這樣做，mod 的牆（manager 身分）不會，因為 `resume` 只有 human 能執行。
   - `herdr-upgrade`（`bin/herdr-upgrade`，symlink 到 `~/.local/bin`）：先跑 `claude update`、`codex update`（在獨立的 session 裡跑，並拿掉 `HERDR_*` 環境變數，見下方限制）；接著對每位 claude/codex 成員比對 pane 前景 process group 帶頭程序的執行檔（`lsof` txt）和 PATH 上 CLI 目前指到的版本。版本不同，且「閒置或 done、pane 不在前景、不在重啟中、已靜音（停工中），或沒有 in_progress 工作也沒有待投遞的提醒」都成立，就在 pane 送 `/exit`、等舊程序結束，再執行 `herdr-synapse resume <名字> --print` 給出的指令（claude 補回原本的 `--name`），等新程序跑在新版上。原本沒靜音的成員，重啟期間會先靜音、完成後解除。換完後發一則 note 給 manager，說明這不是故障。
   - 整合腳本：`herdr integration status` 顯示過期就重新 install。
   - 自動更新關閉：`~/.claude/settings.json` 的 `env.DISABLE_AUTOUPDATER=1`；`~/.codex/config.toml` 的 `check_for_update_on_startup = false`。版本只會在按下復工，或手動執行 `herdr-upgrade` 時變動。
   - 限制：在牆 pane 裡直接跑 `codex update` 的那段時間，herdr 會把牆 pane 認成一個不在任何團隊的 codex agent，牆的 `who`、`unmute` 都會回 `not_a_member`（2026-11-13 實測，當時讓全隊停在靜音），所以更新指令一定要在獨立的 session 裡跑。很久沒有停工、復工的話，版本會一直停在舊的，這時手動跑 `herdr-upgrade [--session <s>] [--team <t>] [--dry-run]`。
18. **BR-18 開新團隊**（2026-11-13 使用者：「新開一個 herdr session 我要怎麼樣才可以跟 skis 的 herdr 團隊環境一樣?」「例行排程 任務牆 pane、專案自己的規則檔 要補」，選「一支開團隊腳本」「CLAUDE.local.md＋AGENTS.override.md」）：
   - `bin/herdr-team-new <team> [專案] [--template skis-team] [--dry-run]`，由人在新 session 的 shell pane 執行（排程只有人能建）：範本建團隊（`--model claude-reviewer=opus@high`）→ 排程送 manager → 任務牆整欄 → 規則檔骨架。
   - 任務牆版面照 BR-16：`layout.apply` 會把成員放在新分頁 `team:<team>` 排成 2x2，herdr 只能切單一 pane，所以把左上搬到新分頁、從它右邊切出牆（0.77），再把左下、右上、右下搬回去；空掉的舊分頁會自動關閉，新分頁改名回 `team:<team>`。2026-11-13 在 skis 用 4 個 shell pane 實測：四格各 90x30，牆 54x60 整欄高。
   - manager 固定在左上（2026-11-13 使用者：「manager需要固定位置 看要左上還左下」，選左上）：搬回 2x2 時 manager 放左上，其他三位依原位置的閱讀順序補右上、左下、右下。skis、Test 兩個既有團隊已用 `pane swap` 換到左上。
   - 不跳「waiting on you」（2026-11-13 使用者：「waiting on you 不要在跳出警示」）：新團隊預設 ask-policy 會跳彈窗並讓成員等人回答；腳本設成 `--no-block --no-popup`，同 skis-dev。testteam 已手動改好。
   - 信任 agent 種類：`kinds.json` 是每個 session 各一份，新 session 沒有任何受信任的種類，daemon 會把所有開場說明卡在 `kind_unverified`（2026-11-13 Test session 實測，四位成員都 unbriefed）。腳本在建團隊後執行 `kinds trust claude`、`kinds trust codex`，跟 skis 一樣。
   - 規則檔：codex 一個目錄只讀第一個找到的 `AGENTS.override.md` → `AGENTS.md`（codex 執行檔內的說明字串），所以專案已有 AGENTS.md 時不建 override。兩個檔都加進 `.git/info/exclude`，已存在的不覆蓋。

### Edge Cases

1. 成員離線（`status=left`）：herdr 移除成員後仍保留墓碑紀錄，牆上預設不顯示。只有它名下還有未完成的工作（assigned、in_progress、blocked、changes_requested、in_review、failed、partial）時，才顯示「✕ 離線 N 天」，讓 manager 看得到並改派。不列入停工對象，也不在指派選單裡（使用者 2026-10-12 決定）。
2. 已經在停工中又打開牆：用各成員的 `muted_until` 判斷，有任何成員是 `"indefinite"` 就顯示「靜音中」和復工按鈕。human 自己用 `pause` 或 `mute` 也會觸發這個狀態，這時按復工一樣會解除。停工還在等成員停下時，標題列顯示「⏳ 停工中」，復工按鈕這時等於取消停工。
3. notifier 沒在跑（`who --json` 的 `daemon` 顯示沒在執行，或 `source` 不是 `who.json`）：`muted_until` 會不準，貼文也送不出去，所以停用停工和復工按鈕，顯示「notifier 未執行」。
4. 停工途中面板被關掉或 session 重開：還沒靜音的成員不會補靜音（狀態只存在 `$.state`），但他們已經收到停工通知；復工照樣會執行 `unmute --all`。
5. 插話還在冷卻中：`post --interrupt` 會被拒絕，結束碼 1，錯誤碼 `interrupt_cooldown`，stderr 帶 `retry_in_s`（`cmd_board.py:1163-1169`）。處理方式見 ADR 0001。
6. `herdr-synapse` 執行失敗或逾時：牆上顯示錯誤訊息和上次成功的時間，保留上一份資料。

---

## 5. Acceptance Criteria

| AC ID | 前提 / 情境 | 使用者動作 | 預期結果 | 狀態 |
|---|---|---|---|---|
| AC-001 | 在 herdr 團隊 manager 的 Claude Code 裡 | `/task-wall` | 開出全隊牆；每位 agent 成員一列（`kind=human` 不列），顯示正在做、準備做、context %，資料和 `who`、`work list` 一致 | Planned |
| AC-002 | 成員 task 標題為 `[5/9] …` 且有一筆 in_progress | 看牆 | 進度條約 56%，標示 5/9 | Planned |
| AC-003 | 成員沒有 `[n/m]`，項目狀態為 in_review | 看牆 | 4 格階段條亮 3 格，標示「審查中」 | Planned |
| AC-004 | 有 `open` 且 ready 的項目 | 看牆 | 待排區列出該項目和按鈕；未 ready 的顯示「等 W-x」，不給按鈕 | Planned |
| AC-005 | 一般成員視角 | 按 `[認領]` | 執行 `work claim W-N`；下一次更新時，該項目出現在自己的「正在做」 | Planned |
| AC-006 | manager 視角 | `[指派給… ▾]` 選某位成員 | 執行 `work assign W-N <member>`；該項目移到該成員的「準備做」 | Planned |
| AC-007 | manager 視角，有成員 working 或 blocked、有成員 idle | 按 `[⏸ 一鍵停工]` | working 和 blocked 的成員各收到一則點名插話；idle 的成員立刻被靜音；忙碌的成員等到不忙、而且 `pending_nudges=0` 才被靜音；牆上逐一顯示狀態 | Planned |
| AC-008 | 靜音中 | 按 `[▶ 一鍵復工]` | 先 `unmute --all`，再點名發復工貼文；idle 的成員被喚醒 | Planned |
| AC-009 | 非 manager 視角 | 看牆 | 看不到停工和復工按鈕 | Planned |
| AC-010 | 非成員，或 `HERDR_ENV≠1` | `/task-wall` | 顯示對應的提示，不輪詢 | Planned |
| AC-011 | 面板關掉 | — | 停止輪詢，不再呼叫 `herdr-synapse` | Planned |
| AC-012 | 停工時某位成員的插話還在冷卻中 | 按 `[⏸ 一鍵停工]` | 該成員改發 `--urgent` 貼文；toast 寫出 `retry_in_s`，那一列顯示「冷卻中改 urgent，等停下」；其他成員不受影響 | Planned |
| AC-013 | notifier 沒在跑 | 看牆 | 停工和復工按鈕停用，顯示「notifier 未執行」 | Planned |
| AC-014 | 一般成員，有一筆 in_progress、一筆 in_review、數筆 assigned，另有 open 項目 | 看牆 | 上方「我的工作」：正在做的那筆和進度條、另一筆進行中項目和狀態、準備做；下方待排區；沒有其他隊友的列 | Planned |
| AC-015 | herdr 團隊成員的 Claude，全螢幕而且視窗夠寬 | 啟動 Claude，或執行 `/reload-plugins` | 不用打指令，牆自動開在右邊；非成員和 herdr 外面不會自動開 | Planned |
| AC-017 | manager 的牆開著，成員有一筆 in_progress | 成員執行 `work done W-N --outcome succeeded`（或 failed、partial，或有 reviewer 時送審） | 5 秒內 manager 的牆跳出一則 toast，例如 `✓ claude-dev 完成 W-N：<標題>`；成員的牆不跳；cancel 不跳；同一次 settle 只跳一次 | Planned（單元測試通過，實環境未測） |
| AC-016 | 成員有一筆 in_progress，task 標題為 `[5/9][背景] …` | 看牆，之後 daemon 改寫 headline | 「▶ 正在做」結尾顯示「 · 背景執行」（在 +N 前面）並持續顯示；成員改發不帶 `[背景]` 的回報後消失 | Verified（2026-10-13 實環境：顯示；沿用與清除只有單元測試） |

---

## 6. Dependencies / Constraints

### Dependencies

1. herdr-synapse CLI ≥ 0.19（`~/.local/bin/herdr-synapse`）：`who --json`、`work list --json`、`me --json`、`work claim/assign`、`post --interrupt`、`mute`/`unmute`、`task`
2. Claude Code mod API（build 2.1.296）：`$.ui.open` + `ui.render`（Pane）、`$.process.run`（會繼承視窗的環境變數）、`$.clock.every`、`$.command.register`

### Constraints（已從原始碼查證）

1. `post --interrupt` 必須逐一點名，不能廣播（`herdr_team/cmd_board.py:1143`）。同一個發送者對同一位隊友有冷卻時間，目前設定是 10 分鐘，但可以調整，不要寫死（`cmd_board.py:1130-1137`）；只要有一位收件人在冷卻中，整則貼文都會被拒絕。插話只會打進 claude、codex、opencode、pi 正在跑的回合，而且還是要通過對話框、草稿、焦點這幾道檢查（`gate.py:56, 812-814`）。
2. 靜音會擋下**所有**投遞，包含 urgent 和 interrupt（`herdr_team/gate.py:794`，在 gate 2 就擋，urgent 也繞不過）。
3. `mute`、`pause`、`unmute` 沒有角色檢查（`herdr_team/cmd_misc.py` 的 `_run_mute`）；`work assign` 限 requester、manager、operator 使用（`work assign --help`）。
4. 不能對隊友的視窗送按鍵或文字（herdr-synapse skill 的 Rules 一節）。
5. mod 安裝在使用者層級，每個 Claude Code 都會載入。所以自動開啟只限 herdr 團隊成員（BR-8），輪詢只在面板顯示時進行（BR-7）。
6. 開在右邊（dock）需要全螢幕版面，而且視窗 ≥110 欄（手動打開）或 ≥144 欄（自動打開）（`claude-code.d.ts` 的 `ui.open` 說明）。2026-10-12 在 herdr 實測：tw-boss 視窗放大到 157 欄後，牆確實開在右邊；切成兩半約 79 欄時，則開在輸入框上方。

---

## 7. Traceability

| AC | Slice | 單元測試（`claude plugin test`） | 實環境（測試團隊） |
|---|---|---|---|
| AC-001 | S-01a、S-01b | 真實 fixture 組出的列和 BR-1、BR-2 一致 | 和 `who`、`work list` 逐列比對 |
| AC-002 | S-01a | `[5/9]` → 5/9；沿用快取 | 成員 `task "[5/9] …"` 後看牆 |
| AC-003 | S-01a | in_review 沒有回報 → 階段 3/4 | 把項目送審後看牆 |
| AC-004 | S-01a | 手做的 open fixture（ready 和未 ready 各一筆） | `work add` 一筆 open 項目後看牆 |
| AC-005 | S-02 | 成員視角的按鈕和 `work claim` 的 argv | 成員按認領 |
| AC-006 | S-02 | manager 視角的 Select 和 `work assign` 的 argv | manager 指派 |
| AC-007 | S-03 | working、blocked、idle 混合時的動作清單；等停下名單的推進 | 讓成員跑長任務後按停工 |
| AC-008 | S-03 | 先 unmute 再發貼文 | 按復工，閒置成員被喚醒 |
| AC-009 | S-02 | 成員視角沒有停工按鈕 | 在成員視窗看牆 |
| AC-010 | S-01b | `mock.env` 和 `me` 結束碼 3 | 在一般 Claude 視窗執行 `/task-wall` |
| AC-011 | S-01b、S-01c（真人關閉） | 計算呼叫次數 → close → advance 後沒有新呼叫 | 關掉面板後 `ps` 看不到 herdr-synapse 行程 |
| AC-012 | S-03 | `interrupt_cooldown` → 改發 urgent | 10 分鐘內第二次停工 |
| AC-013 | S-01a、S-03 | `daemon`／`source` 不同的 fixture → 按鈕停用 | 不測（要停掉 notifier，會影響 webhtv-dev） |
| AC-014 | S-01c | 成員視角的 fixture：我的工作、其他進行中項目、準備做、待排；沒有隊友列 | 在 tw-dev 打開牆 |
| AC-015 | S-01c | `session.start` 時是成員 → `ui.open`；非成員或 outside → 不開 | 重新啟動 tw-dev，或在 tw-dev 執行 `/reload-plugins`，牆自動出現在右邊 |
| AC-016 | S-06 | `isBackground`；快取沿用、清除、換項目；輪詢後畫面上的「 · 背景執行 +1」 | 2026-10-13 webhtv-dev 實測：claude-dev 把 task 設成 `[背景] W-87 Simulator …`（W-87 in_progress），使用者在 claude-dev 視窗看到牆上「▶ W-87 …」後面有「 · 背景執行」。實環境沒有測到：和 `[n/m]`、+N 一起出現的情況，daemon 改寫 headline 後是否還在，取消後是否消失 |
| AC-017 | S-07 | `settledSince` 各種狀態轉換；manager 的 toast 文字和 `work show` 的 argv；成員不跳也不呼叫 `work show`；`work show` 失敗不影響牆；關掉牆後重新打開不補跳 | 未測：需要成員實際執行一次 `work done` |

---

## 8. Open Questions

無。2026-10-12 的設計審查已回答：冷卻中的插話會被拒絕（見 Edge Case 5）；驗收環境用拋棄式測試團隊（見 plan D-6）。
