# W-12 摘要：平板版面修正（Android 平板＋iPad）

## 改動（只改 lib/ 4 檔＋新增 test/layout_test.dart；DB、SQL、匯出匯入、選單都沒動）
| # | 問題 | 修正 | 檔案 |
|---|---|---|---|
| 1 | 橫向時鍵盤擋住按鈕 | 移除 `resizeToAvoidBottomInset: false`，畫面跟著鍵盤縮短。修改、紅利、歷程三頁改成 `CustomScrollView`（表單＋按鈕用 SliverToBoxAdapter，結果用 SliverGrid／SliverList），整頁可以一起捲動；新增頁原本就有 SingleChildScrollView | 4 檔 |
| 2 | 市話、手機、地址標籤貼齊左邊緣 | 加上 `textAlign: TextAlign.center`，和第一列標籤一致 | AddCustomer、SearchCustomer、UsePoint |
| 3 | 直向時「會員ID」「紅利」提示字被截成「輸…」 | 第一列欄位比例由 ID 4／姓名 10／紅利 4 改成 6／6／6（標籤 3／4／2 不變，總和仍是 27）。橫向時欄位原本就被 ConstrainedBox 限制在 200 寬，所以不受影響 | 同上 |
| 4 | 會員卡片在平板上只佔約 1/4 寬 | 改用 `SliverGridDelegateWithMaxCrossAxisExtent(640)`：平板直向、橫向都是 2 欄；卡片內容改成 2×2（姓名／市話、手機／紅利），高度 190 | SearchCustomer、UsePoint（CardInfo 兩份同步修改，依先前決定不合併） |
| 5 | 無市話時顯示「市話 -」 | 卡片欄位是空字串或單獨的「-」時顯示「未填」（預審 F1：一個字的姓名不受影響）。資料庫裡存的值不變 | 同上 |

## 驗證
- `flutter analyze`：0 error、6 warning（原本 8 個，W-7 留下的恆真 null 判斷少了 2 個）、113 info → `analyze.txt`
- `flutter test`：35 個全部通過（原有 15 個＋版面測試 20 個）→ `test.txt`
- **版面 widget test**（`test/layout_test.dart`）：4 個畫面 × 直向／橫向 × 有無鍵盤，平板尺寸 1280x800。檢查項目：
  - 版面不溢出。
  - 第一列提示字沒有被截斷（`RenderParagraph.didExceedMaxLines`）。
  - 鍵盤佔掉「畫面高度 − 300」時，最下面的按鈕仍能捲進可見區。
  - **有卡片時**（reviewer #333 建議）：用假 helper 回傳 5 位會員（含超長姓名、無市話、紅利 7 位數），修改頁和紅利頁在直向、橫向都不溢出，能捲到最後一張，卡片顯示「未填」。
  - **反向驗證**：把同一組測試放到 main（W-12 之前）跑，9 個失敗（鍵盤擋按鈕＋直向提示字截斷）→ `layout-test-on-main.txt`。代表這組測試確實能抓到原本的問題。
- **iPad (A16) 直向截圖**（修正後）：
  - `after-ipad-portrait-usepoint-cards.png`：用手機「09」查到 2 位會員，卡片 2 欄、2×2 排列；舊會員乙沒有市話，顯示「未填」。
  - `after-ipad-portrait-modify.png`：「輸入ID」「輸入姓名」「輸入紅利」完整顯示；標籤有內距。
  - `after-ipad-portrait-add.png`
- **修正前的對照**：W-10 的截圖，例如 `../W-10/android-portrait-03.png`（提示字「輸…」）、`android-06-add-filled.png`（鍵盤擋按鈕）、`android-02`（卡片 1/4 寬、標籤貼邊）、`android-08`（市話 -）。

## 未驗證／阻擋
- **Android 平板修正後截圖：環境阻擋**。這台 Mac 的 load average 一度到 18～50，主要被 Spotify、App Store、資安代理等其他程式占用。模擬器每幀要 1～12 秒，App 和 Android「system」行程都出現 ANR，連 adb 輸入也會遺失 → `android-env-blocked.txt`、`android-system-anr-evidence.png`（背景可見新版標籤內距正常）。log 顯示 ANR 發生在啟動、DB 開好之前，以及系統行程本身，和 W-12 的版面改動無關；版面本身已由 widget test 和 iPad 截圖驗證。**主機負載降下來之後要補拍 Android 直向／橫向截圖**。
- iPad 橫向：Xcode 27 沒有 Simulator.app，無法旋轉（同 W-10）。
- iPad 模擬器接著硬體鍵盤，不會跳出螢幕鍵盤，所以鍵盤情境只由 widget test 驗證。
