# W-11 plan-review：docs/plans/cloud-firestore-multiuser.md

- Review State：REVISE
- Verdict：**REVISE**
- Review Basis：`docs/plans/cloud-firestore-multiuser.md`（242 行，2026-11-30 版）；現況 `lib/DataDB.dart`
- 審查方式：
  - 主審逐節閱讀。
  - 另派一個唯讀子代理（security-auditor）獨立審查規則與併發。子代理的發現已逐項核對後才採用；它的 5 項阻擋都成立。
- 我是唯讀角色，第 11 節的 Plan Review 紀錄請 claude-dev 修訂時寫入。

## Intent Alignment：Pass
- 符合使用者已定的決策：Firestore、Google 登入＋白名單、所有人權限相同、可離線、一次匯入、保留匯出（`:8`）。
- 不在範圍的項目明確。
- 成功標準 1–6 都能測試。
- 未查證的事項有誠實標示（`:11-14`）。
- 不開實作工單，符合 #160。

## Execution Readiness：Fail

### 阻擋項

**B1｜匯入回滾在規則下做不到**（`:104`、`:96`、`:183`）
- 7.1 第 7 步要求「重試前先清空雲端已寫入的 members 和 history」，但規則 `history` 是 `allow delete: if false`，刪不掉。
- 重試時，members 用 `version=1` 寫到已存在的文件，會被當成 update，而 update 要求 version 等於舊值加 1，所以會被拒。
- 失敗情境：第 2 批寫入時網路中斷，`meta/import` 停在 running。之後無法清除，也無法重試；如果改規則硬重試，歷程會重複。
- 修正方向：在規則中定義匯入專用的清除路徑，例如只有 `meta/import.status=='running'` 時，才允許刪除帶有 `importBatch` 欄位的文件。或改用確定性的歷程文件 ID，例如 `imp-<SerialNumber>`，讓重試具有冪等性（重做也不會重複）；members 重試用 `set` 覆寫，並在規則中允許 running 期間覆寫。

**B2｜`meta/import` 的 running 狀態沒有定義，任何白名單帳號都能改它**（`:174`、`:111`、`:183`）
- 7.1 第 3 步只處理「done」和「不存在」。
- 失敗情境：
  - A 機匯入到一半時，B 機看到 running。依現在的寫法，B 可能繼續匯入，或觸發「清除未完成的匯入」，把 A 正在寫的資料刪掉。
  - 任何白名單帳號都能把 done 改回 running，然後啟動清除，刪掉全部雲端資料。
- 修正：
  - running 時一律中止，提示「另一台正在匯入（by、開始時間）」。
  - 清除只允許發起者的 uid，或在逾時之後才允許。
  - 規則限制狀態轉換：只能「不存在 → running → done」，以及「running → 不存在（清除）」，禁止「done → 任何狀態」。

**B3｜前置檢查沒有驗證資料是否符合規則**（`:85-87`、`:169-172`）
- `validMember` 要求 name 不是空字串、point 是 int 且 ≥ 0、所有鍵都存在。舊資料中 NAME 空白、POINT 是 null 或負數、TELEPHONE 是 null 的紀錄，都會讓整批 500 筆被拒；加上 B1，匯入會卡死。
- 修正：前置檢查要用同一套規則逐筆驗證（並在 C1 用測試對照），null 轉成空字串，不合規的紀錄列出並中止。

**B4｜一次性匯入的寫入和讀取量，和第 6 節自己列的額度矛盾**（`:147-149`、`:178-179`）
- 第 6 節假設歷程 10 萬筆，又寫寫入額度 2 萬／天，但匯入一次就要 10 萬次寫入。第 5 步「從伺服器重讀比對」還要 10 萬次讀取，超過 5 萬／天的讀取額度。
- 結論「在免費額度內」只算了日常用量，沒算匯入。
- 修正：
  - 驗證改用 Firestore 的 `count()`／`sum()` 聚合查詢（未查證計費方式，執行前確認）。
  - 依 Q5 的實際筆數，算出匯入需要的寫入量，並寫明對策：分天匯入（搭配 B1 的冪等性），或匯入期間暫時升級 Blaze。

**B5｜App 重開後，離線寫入被拒會靜默失敗，成功標準 4 做不到**（`:32`、`:72`）
- C-e 依賴「寫入的 Future 在失敗時寫入同步失敗清單」。但離線寫入在 App 被關掉後仍留在 Firestore 的持久化佇列，下次啟動才送出，這時沒有任何 Future 在等結果。被規則拒絕時，SDK 只會回滾本機快取，使用者完全看不到。
- 修正：commit 之前先把操作寫進本機待送清單（SQLite 或 shared_preferences），伺服器確認後才移除。啟動時比對清單和伺服器文件，判定哪些被拒。C5 的驗證要加上「離線寫入 → 關掉 App → 恢復連線 → 重開」的情境。

### 建議項（不影響判定）
1. **version 的寫法要明寫**（`:69-70`）：
   - 加點用 `increment(point)` 加 `increment(version, 1)`，兩者都可交換，所以安全。
   - 資料修改要寫入絕對值 `舊version+1`。
   - 要明寫：一般修改不得用 increment 帶 version，否則樂觀鎖就失效了。
2. **刪除不檢查 version**（`:98`）：畫面過期或離線刪除時，會連別台剛加的點一起刪掉。建議改成先 update（version+1、`deleted:true`）再刪，或在 transaction 內確認 version。
3. **改會員 ID 和歷程的關聯**（`:50`、`:68`）：改 ID 之後，舊歷程仍然掛在舊 ID 底下；舊 ID 之後被別人使用，就會混進別人的歷程。歷程又不能 update。建議歷程加上不會改變的 `memberKey`（例如第一次建立時的 uuid），或明定「會員 ID 不可修改」（現行單機版其實也改不了新 ID，見 as-is R5），並寫成 Q 讓使用者決定。離線改 ID 的處理也要定義。
4. **安全**：
   - 帳號移出白名單或平板遺失後，本機快取仍能離線讀取全部會員個資。建議登出時呼叫 `clearPersistence()`，並評估 App Check。
   - `validMember` 的 `hasAll` 不擋多餘的欄位，電話、地址等欄位也沒檢查型別，建議加上 `keys().hasOnly(...)`。
   - `string(int)`、`.lower()` 的規則語法未查證，C1 要用測試確認。
5. **多台裝置各自有本機資料**：計畫假設資料只在一台平板（`:20`）。請在 Q5 明確請使用者確認，其他裝置沒有需要保留的本機資料（因為只有第一台能匯入）。
6. **匯入的歷程 `by` 欄位**：規則要求 `by == request.auth.uid`，所以匯入的歷程一律記為匯入者。請寫明原始操作者已不可考。

## Key Decision Point
一次性匯入是唯一不可逆的步驟（`:196` 區域也不可逆）。它的鎖定、冪等重試、清除權限都必須在規則層面做得到，計畫才能交給使用者確認。

## Blocking Decision
B1～B5 修正後重審。不需要使用者先回答 Q1～Q8。B4 的實際數字可以等 Q5，但計畫要先寫出算法和對策。

## Next Governed Action
claude-dev 依 B1～B5 修訂，並寫入第 11 節（REVISE）→ reviewer 重審（同一張 W-11）。

## Invalidation Reason
N/A

---

# 第 2 輪（修訂後，357 行）：PASS

- Verdict：**PASS**（Intent Alignment：Pass；Execution Readiness：Pass）
- Review Basis：`docs/plans/cloud-firestore-multiuser.md`（357 行，含第 4 節修訂後的規則、3.2、6、7.1、Q9、Q10、第 11 節）

## 阻擋項核對
| # | 結果 | 依據 |
|---|---|---|
| B1 | 已解決 | 用固定文件 ID（`members/{ID}`、`history/imp-{Serial}`）冪等覆寫，由 `importWriter` 允許。清除只限 running 的 owner、只能刪帶 `importSession` 的文件。7.1 第 4、5 步可以在規則下執行 |
| B2 | 已解決 | `meta/import` 狀態機由規則強制：done 是終點（`resource.data.status != 'done'`、`delete: false`）；running 時一般寫入一律被拒（`importDone()`）；只有 owner 能改成 done 或 aborted，而且 sessionId 不能變 |
| B3 | 已解決 | 前置檢查逐筆依 memberShape／historyShape 驗證；只有 null 字串會自動正規化，其他不合規的列出清單並中止 |
| B4 | 已解決 | 寫出用量算法 M＋H＋2；驗證改用 count／sum 聚合；Q10 三種對策交給使用者決定；數字標為未查證 |
| B5 | 已解決 | `PENDING_OPS` 加上「`history/{opId}` 用 `Source.server` 對帳」，並用 `waitForPendingWrites` 區分待送和被拒。C5 加入「強制關閉 App」的情境 |

6 項建議都已採納（hasOnly、軟刪除、Q9、clearPersistence、Q5 其他裝置、`importedFrom`）。

## 剩餘建議（不影響判定；請在 C1 規則測試時一併處理）
1. **`startedAt` 必須由規則強制等於 `request.time`**（create 和接手時都要）。目前 create 沒有驗證 `startedAt`。如果它缺少或型別錯誤，接手條件 `request.time > resource.data.startedAt + duration` 會出錯，判定為拒絕。這時 owner 的裝置一旦遺失，`meta/import` 就永遠卡在 running，整個雲端都無法使用。C1 一定要有「owner 消失 → 24 小時後接手成功」的測試。
2. **Q10-(2) 分天匯入和「24 小時接手」互相衝突**：分天匯入時，running 會超過 24 小時，任何白名單帳號都能接手，並清除原 owner 的資料。如果使用者選 (2)，規則要加上 owner 的 heartbeat（允許 owner 在 running 時更新 `startedAt`），或拉長接手時限。建議在 Q10-(2) 的說明裡註明。
3. `history` 的 update（匯入重試）沒有檢查 `historyShape`，建議補上，和 create 一致。

## Key Decision Point
匯入的不可逆性已由規則層的狀態機和冪等寫入控制住。剩下的是使用者決策（Q1～Q10）和官方查證（價格、規則語法、com.example 下 Google 登入的限制、App Check）。

## Blocking Decision
None

## Next Governed Action
交給使用者確認 Q1～Q10。實作要等使用者下令，Manager 才會開 C0／C1 工單（依 #160）。

## Invalidation Reason
N/A
