# W-5 plan-review：docs/plans/plugin-upgrade-null-safety.md

- Review State: REVISE
- Verdict: **REVISE**
- Review Basis：
  - `docs/plans/plugin-upgrade-null-safety.md`（172 行，2026-11-20 版）
  - `docs/analysis/as-is-baseline.md`
  - artifacts：`pub-outdated-scratch.txt`、`pub-outdated.txt`、`flutter-doctor.txt`、`flutter_point_app-reviewer-upgrade-api-checklist.md`
  - 原始碼：`android/app/build.gradle`、`android/key.properties`（只看 `storeFile` 鍵）、`lib/`
- 審查方式：主審唯讀核對引用；另派一個唯讀子代理（qa-expert）做獨立審查，它的發現已逐點核對後才採用。
- 持久化說明：本人是唯讀 Reviewer，**不寫入計畫檔的 Plan Review 區塊**。請 claude-dev 修訂時一併寫入。

## Intent Alignment：Pass
- 目標符合使用者選的方向（看板 #52：升級／替換所有需要更換的套件，Flutter 最新 stable）。
- 不在範圍的事項都有明列：R5–R8、UI 改版、發布、iOS 實機。
- 成功標準 1–5 都可以測試。
- 與 as-is-baseline 的風險編號、核對清單一致。
- 抽驗的程式碼引用全部相符：`build.gradle:24-29,59-73`、`AndroidManifest.xml:2`、`DataDB.dart:34-42`、`AddCustomer.dart:116,182,354`、`SettingDB.dart:7-23`、`pubspec.yaml:55-58`、`main.dart:64-75,85-126`。lib/ 全部是 LF。
- pub-outdated-scratch 的目標版本和第 3 節的表一致。

## Execution Readiness：Fail

### 阻擋項（Blocking）

**B1｜「簽章不可變」這條約束的前提錯誤，而且沒有任何驗證路徑**（計畫 `:46`、`:86`、`:132`、`:139-140`）

事實：
- `android/key.properties` 已進版控，`storeFile` 指向 `C:/KeyStore/key1.jks`。這是 Windows 路徑，**本機不存在**。
- `android/app/build.gradle:29` 會無條件 load key.properties；`:72-73` 先設 debug 再設 release，所以 release 簽章生效的是 release。

計畫的問題：
- 第 4 節寫「改成檔案存在才讀」，但 key.properties 永遠存在，這個守衛等於沒有作用。真正會缺的是 keystore 檔。
- S4 只建 debug APK，`aapt` 只驗 package 名稱，沒有任何步驟驗證 release 簽章設定在改成 `.kts` 後仍然正確。
- 「舊版 release 安裝 → 覆蓋安裝新版 → 資料還在」這條真實升級路徑，在本機做不到：沒有 keystore，也無法重建舊 APK。S6(a) 用 adb push 手造 DB，只能證明「新版能讀舊 schema」。

失敗情境：轉成 `.kts` 時漏掉 `signingConfig signingConfigs.release`，或把它改成 debug。S4、S6 仍然全綠，但使用者拿到的 release APK 簽章不同，無法覆蓋安裝，舊資料就讀不到。

最小修正：
- (a) 守衛改成判斷 `storeFile` 指向的檔案是否存在。
- (b) S4 加靜態證據：轉換前後的 `signingConfigs.release` 四個鍵都從 key.properties 讀取，而且 `buildTypes.release` 使用 `signingConfigs.release`（附 diff 或 grep）。
- (c) 第 7、8 節與成功標準 5 明寫：「release 簽章與覆蓋升級**未驗證**，原因是 keystore 只在 Windows 機器上」。列入使用者待辦，例如請使用者在有 keystore 的機器上建 release，並用 `apksigner verify --print-certs` 比對憑證指紋。
- (d) 第 7 節 `:139`「舊版 APK 仍能讀新版寫過的 DB」改標為「推斷，未驗證」。

**B2｜S3 實際會改 lib/，但範圍沒有列**（計畫 `:119`、`:131`）

DB 測試的前提是 `DataDB.dart` 能注入 `DatabaseFactory` 和路徑，這是一個介面改動。但第 5 節第 1 步沒有列，S3 的「主要檔案」只寫 `test/`。

修正：把這個可選參數放進第 5 節第 1 步（S2）並寫明簽名；或在 S3 的主要檔案加上 `lib/DataDB.dart`。

### 建議項（Advisory，不影響判定）

1. **R3 建議併入 S2**：S2 已把 DB 改成 `Database?`。若 init 沒有 await，S4 的第一個 APK 在模擬器上可能出現空畫面或錯誤，S5 時就難以區分問題是誰造成的。Q4 兩個選項都包含 R3，所以不需要等使用者決定。
2. **匯出、匯入的資料完整性**：
   - S6(b) 要明列：匯出前最後新增的一筆，在「刪全部 → 匯入」之後仍然存在，**兩個 DB 都要驗**。
   - 匯出前也應該先 close 或 checkpoint。sqflite 2.x 在 Android 是否使用 WAL **未查證**；如果有，只複製 `.db` 會漏掉最新資料。
   - file_picker 13 的 `saveFile` 在 Android 是否必須帶 `bytes`，也**未查證**，請對照 API。
3. **匯入前驗證**：匯入前先備份現有 DB，並拒絕非 SQLite 檔。這會加新行為，可以作為 Q4 的選項讓使用者決定，不強制。
4. **證據可追溯**：AGP 9.1.0、Kotlin 2.4.0、Gradle 9.3.1 的依據是 scratchpad 裡的範本，審查者看不到。請把範本的 `settings.gradle.kts`、`app/build.gradle.kts`、`gradle-wrapper.properties` 相關片段存到 artifacts。
5. **D7 的 `.kts` 改寫屬於額外改動**：保留 Groovy、只改成 `plugins {}` 宣告的差異比較小，可以降低 B1 的風險。照範本改也可以，但 B1(b) 的證據就是必要的。
6. **Q2(1) 拿掉 +8h 的影響**：同一張表裡新舊時間的基準會不同。排序用的是 SerialNumber（`DataDB.dart:309`），所以排序不受影響，但畫面上的時間會混雜兩種基準。請在 Q2 說明裡寫出這點。
7. **S4 檔案範圍要列全**：S4 可能還會動到 `android/gradle.properties`、`AndroidManifest.xml`（拿掉 `package=`）、`android/settings.gradle`，請列全。flutter_launcher_icons 0.14 的鍵名仍標「需查」，請在 S1 前確認。
8. **不可變約束沒有對應驗證**：「5 個選單名稱與順序、預設 index 2」「TIME 格式」，請在 S6(b) 加上檢查（截圖或測試）。
9. **穩定內容建議分流**：第 2 節不可變約束，以及 D2、D3、D4 決策，屬於穩定內容，建議分流到 `docs/decisions/`（非必要）。

## Key Decision Point
release 簽章與覆蓋升級在本機無法驗證。計畫必須誠實標示「未驗證」並轉為使用者待辦，不能被「S4、S6 全綠」掩蓋過去。

## Blocking Decision
B1、B2 修正後重審。不需要使用者先回答 Q1–Q6。

## Next Governed Action
claude-dev 依 B1、B2 修訂計畫，並寫入 Plan Review 區塊（REVISE），然後 reviewer 重審（同一 W-5 work review）。
計畫拿到 PASS 之後，才交給使用者確認 Q1–Q7。

## Invalidation Reason
N/A

---

# 第 2 輪（計畫修訂後，193 行）

- Verdict: **PASS**（Intent Alignment：Pass；Execution Readiness：Pass）
- Review Basis：`docs/plans/plugin-upgrade-null-safety.md`（193 行，含第 11 節 Plan Review 紀錄），以及 `artifacts/flutter-3.47.9-template-android.txt`

## B1 核對：已解決
- 守衛改為判斷 storeFile 指向的檔案是否存在（`:92`）。keystore 不在時，release 建置會明確失敗，不會默默改用 debug 簽章。
- S4 加入簽章靜態證據（`:140`）。
- 「未驗證」已標示在以下位置：成功標準 `:30-36`、第 2 節 `:52`、回滾 `:147`、風險表 `:184`。
- 新增使用者待辦 Q8（`:171-176`）：用 apksigner 比對憑證指紋，並做覆蓋安裝測試。
- D7 改為保留 Groovy（`:160`）。

## B2 核對：已解決
- 注入參數 `vInitDB({DatabaseFactory? factory, String? path})` 放在第 5 節第 1 步（`:109`）。
- S2 的範圍包含這個參數（`:138`）。
- S3 明寫不再改 lib/（`:139`）。

## 建議項處理
- 已採納 1、2、4、5、6、7、8：
  - R3 併入 S2（`:108`）
  - S5 開工前查證 WAL 與 saveFile 的 bytes 參數（`:141`）
  - S6(c) 兩個 DB 都驗、S6(d) 驗不可變約束（`:142`）
  - 範本證據已存檔，版本號和計畫 `:86-88` 一致（AGP 9.1.0、Kotlin 2.4.0、Gradle 9.3.1、JVM 17）
- 未採納 3（改列為 Q4 選項 (3)）、9：理由合理，接受。

## 剩餘建議（不影響判定）
- `:105` 還寫「（S5 處理 R3）」，和 `:108`、`:167` 的「R3 併入 S2」矛盾。開工前改掉即可。

## Key Decision Point
release 簽章與覆蓋升級已誠實標示為未驗證，並交由使用者做 Q8。

## Blocking Decision
None

## Next Governed Action
交由使用者確認 Q1–Q8。確認後由 Manager 開 S1 工單，執行時依 `execute-from-plan` 進行。

## Invalidation Reason
N/A
