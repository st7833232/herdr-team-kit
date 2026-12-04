# W-12 預審與驗收核對清單（#316，工作區 diff：lib/ 4 檔）

## 範圍：符合
- 只改了 `AddCustomer.dart`、`SearchCustomer.dart`、`SearchHistoryData.dart`、`UsePoint.dart`，沒有動到 DataDB、SqfliteBackup、SettingDB、MyDrawer。
- grep diff 確認沒有改到 rawQuery、rawInsert、bInsertData、bUpdateData、bDeleteData、listGet*、exportDB、importDB、vSetData、Fluttertoast 等資料或提示邏輯。
- 選單名稱和順序沒有改動。lib/ 全部是 LF。
- 工作區的 `W-12/analyze.txt` 是 0 error（119 issues 都是 warning 或 info）；`test.txt` 15 個測試全部通過。送審時我會再自己重跑一次。

## 驗收五項對照
| # | 驗收項目 | 目前的改法 | 預審判斷 |
|---|---|---|---|
| 1 | 橫向時鍵盤擋住按鈕 | 4 個畫面都拿掉 `resizeToAvoidBottomInset: false`。UsePoint、SearchCustomer、SearchHistoryData 改成 `CustomScrollView`（整頁一起捲動）；AddCustomer 原本就是 `SingleChildScrollView` | 方向正確。需要截圖證明：橫向開鍵盤時，按鈕可以捲上來，而且沒有出現 overflow 的黃黑條紋 |
| 2 | 標籤貼齊左邊緣 | 市話、手機、地址加上 `textAlign: TextAlign.center` | 需要截圖確認和「會員ID」對齊或視覺一致 |
| 3 | 直向「會員ID」「紅利」被截成「輸…」 | ID、姓名、紅利三個欄位的 flex 從 4/10/4 改成 5/7/6 | 需要直向截圖證明提示字完整顯示，也要確認輸入 6 位數 ID 時不會被截斷 |
| 4 | 卡片只佔約 1/4 寬 | 改成 `SliverGridDelegateWithMaxCrossAxisExtent(640, mainAxisExtent: 190)`，卡片內改成 2×2 排列 | 平板直向和橫向都是 2 欄。需要截圖確認 190 的高度放得下兩列 ListTile，字沒有被裁掉 |
| 5 | 沒有市話時顯示「市話 -」 | 新增 `_tile`：`strValue.length > 1 ? strValue : '未填'` | **有問題，見 F1** |

## 預審發現

**F1（會退回）｜`_tile` 的「未填」判斷誤套用在姓名和手機**（`lib/UsePoint.dart:677,694,700`、`lib/SearchCustomer.dart:711,728,734`）
- 判斷條件是 `length > 1`，本來只是要處理市話的「-」，卻也套用在姓名和手機上。
- 失敗情境：會員姓名只有一個字（例如「王」、英文單字母「A」），卡片的姓名會顯示「未填」，看起來像資料遺失。
- 修正：只把 `strValue.isEmpty || strValue == '-'` 視為未填，或只對市話套用這個判斷。

**F2（送審前要釐清）｜目前唯一的截圖拍到 ANR**
- `W-12/after-android-landscape-usepoint-cards.png` 畫面是「金德成客戶紅利系統 isn't responding（Close app／Wait）」，不是卡片畫面。
- 原因可能是模擬器上 debug 版第一次啟動太慢，也可能是改成 `CustomScrollView` 和 `SliverGrid` 之後版面卡住。目前無法判斷。
- 送審時要附：重新啟動後正常的卡片截圖，以及同一段時間的 logcat（看有沒有 `Input dispatching timed out`、主執行緒卡住，或 RenderFlex 錯誤）。如果能重現 ANR，就要找出原因，否則會退回。

## 送審時要附的證據
- Android 平板直向和橫向：5 個畫面的前後對照，含開鍵盤的橫向截圖。
- iPad 直向的前後對照；橫向若仍然沒有 Simulator.app，就標為未驗證。
- F1 修正後，一個字姓名的卡片截圖，或對應的 widget 測試。
- F2 的說明和 logcat。

---

# W-12 審查（#330 partial 送出之後）

## 我自己重跑
- `flutter test --no-pub`：31 個全部通過（data_db 15 個＋layout 16 個）。
- `flutter analyze --no-pub`：0 error。
- `git diff --stat -- lib`：仍然只有 4 個畫面檔。

## 五項對照
| # | 證據 | 判斷 |
|---|---|---|
| 1 鍵盤擋住按鈕 | layout_test 用 4 個畫面、直向和橫向，鍵盤高度設成「畫面高度 − 300」，測 `ensureVisible` 之後按鈕底部 ≤ 可見高度，而且沒有溢出。同一組測試在 main 上有 9 個失敗（`layout-test-on-main.txt`），證明測試能抓到原問題 | 通過（widget test，Pixel Tablet 尺寸） |
| 2 標籤貼齊左邊 | iPad 直向截圖：市話、手機、地址有內距。Android 背景（`android-system-anr-evidence.png`）也看得到內距 | 通過（截圖） |
| 3 提示字被截斷 | layout_test 用 `didExceedMaxLines` 檢查 3 個提示字（直向和橫向）；iPad 的 modify 截圖「輸入ID」「輸入紅利」完整 | 通過 |
| 4 卡片佔 1/4 寬 | `after-ipad-portrait-usepoint-cards.png`：2 欄，2×2 的欄位都放得下，190 的高度沒有裁切 | 通過（iPad 直向截圖） |
| 5 「市話 -」 | 同一張截圖，舊會員乙的市話顯示「未填」；F1 已修，`:677`、`:711` 只把空字串或「-」當作未填 | 通過 |

## 測試的缺口（建議，不阻擋）
- layout_test 的 4 個畫面都是空資料列表，**沒有測到有卡片的情況**（第 4、5 項，以及 190 高度在橫向時會不會裁切）。目前只靠 iPad 直向截圖。建議補一個「預先塞 2 筆卡片的 SliverGrid 溢出測試」，或補拍 Android 橫向卡片截圖。
- 一個字姓名（F1）沒有測試或截圖，目前只能從程式碼確認。

## F2／Android 截圖：環境阻擋，判定和版面無關
- `android-env-blocked.txt`：主機 load 18～25；ANR 的對象包括 `system` 行程本身；App 啟動時的 ANR 發生在 DB 開啟前（10:56:20），每幀 1～12 秒。
- `android-system-anr-evidence.png` 是「Process system isn't responding」，背景是 W-12 版面正常顯示的會員紅利使用畫面。
- 判斷：屬於環境問題，不是版面改動造成的卡住。

## 對 Manager 的建議
選 **(2)**：以 widget test 加 iPad 截圖驗收 W-12，Android 實機截圖列為「未驗證（環境阻擋）」。等主機負載降低後再補拍 Android 橫向卡片和開鍵盤的截圖，作為追蹤項目，不擋這張工單。
- 理由：這些修正都是純 Flutter 版面，和平台無關；widget test 用的正是 Pixel Tablet 的尺寸，而且已經證明能抓到原問題。
- W-12 目前在系統上是 partial，無法用 work review 核准。請 Manager 決定後，讓 claude-dev 用 work done 送審（succeeded），我再用 `--approve` 結案。
