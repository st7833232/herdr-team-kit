# W-10 截圖預審（Android 平板，`artifacts/W-10/`，18 張，看圖時間 09:33 前後）

全部都是 2560×1600 **橫向**。iPad 的截圖還沒產出。

## 證據缺漏（送審前要補）
1. **沒有任何直向截圖**：#169 要求直向和橫向都要有。
2. **`android-05-add-empty.png` 的檔名和內容不符**：畫面標題是「會員紅利使用」，下方還留著上一筆的查詢卡片（紅利 100），不是空白的新增會員畫面。請重拍，或把檔名改成符合內容的名字。
3. **`android-17-export-customer-ok.png` 的「匯出成功」toast 疊在系統的「All files access」設定頁上**，看不出匯出是在 App 回到前景後才完成。請補 `adb shell ls -l /sdcard/Download/`，確認兩個 .db 都在，大小大於 0，時間也正確。
4. iPad 的匯出、匯入、取消，以及 P1 選錯檔被擋下的截圖都還沒有。

## 版面與文字（都是**升級前就有**，不是這次造成的；只列出，不阻擋）
| 檔名 | 現象 | 判斷 |
|---|---|---|
| android-01/02/05/06/08 | 第二到四列的標籤「市話:」「手機:」「地址:」貼齊左邊緣（x≈0），沒有內距，和第一列「會員ID:」的縮排不一致 | 既有版面，HEAD 的寫法相同 |
| android-06-add-filled | 橫向時鍵盤擋住「新增會員資料／清除資料欄位」按鈕，只露出上緣，要先收起鍵盤才按得到 | 既有：`resizeToAvoidBottomInset: false`（HEAD 的 AddCustomer 也有）。平板橫向輸入時體驗差，建議另開工單 |
| android-08、09 | 沒有市話時，卡片顯示「市話 -」 | 既有：TelFirst + '-' + TelLast |
| android-11-history | 第一筆「0 時間…刪除 紅利:0」，看不出刪的是誰 | 既有 R6（不在範圍內） |
| android-12、14 | 設定頁的按鈕寬度貼滿左右邊緣 | 既有，屬於外觀問題 |
| android-02/04/08 | 查詢結果卡片只佔畫面寬度約 1/4，右側大片空白 | 既有的 GridView 欄數設定，平板上空間利用差，屬於建議 |

沒有看到文字被截斷的情況。對話框的 hint「輸入使用紅利(負數代表要使用紅利)」剛好放得下（android-03）。

## 功能面確認（可以當作 W-10 證據）
- `android-startup-log.txt`、`android-migration-startup.txt`：
  - 實機上的回溯修正把 3 筆都修好了（03:00 → 前一天 19:00，跨日正確）。
  - 備份檔的內容是修正前的資料，標記從 pending 變成 done。
  - 符合 5.1 的設計。
- android-11 的歷程畫面，舊紀錄顯示的是修正後的時間；新紀錄的時間和狀態列的時鐘一致。
  - 注意：模擬器的時區看起來就是 UTC+8，所以這張圖分不出「本地時間」和「台灣時間」。台灣時間的正確性靠 W-8 的三時區測試證明。
- android-14：拒絕權限時顯示「未取得檔案存取權限，未匯出」，沒有 crash。

---

# W-10 正式驗收（送審 #272 之後）：核准

## 程式碼
- `lib/SqfliteBackup.dart` importDB 的順序是：選檔（取消就不動 DB）→ `bIsAppBackup` → close → copy → `vDeleteDBSidecars` → 在 finally 裡 reopen。符合 #202 的 P1、P2。
- `lib/DataDB.dart:43-60` `bIsAppBackup`：
  - 用唯讀、`singleInstance:false` 開啟來源檔，檢查表名，並要求 `user_version==1`。
  - 例外時回傳 false，finally 會 close。
  - 加上 user_version 的檢查，涵蓋了 #253 提的風險：「有同名表但不是本 App 建的檔，覆蓋後會重跑 onCreate 而開不起來」。
- 匯出（Android、iOS）的程式碼和預審 #199 時相同，符合 #175 和核對清單的退回條件（取消或失敗都會 reopen，saveFile 回傳 null 時顯示「已取消匯出」）。
- `lib/SettingDB.dart:88-185`：4 個呼叫的 `strTable`、`strKind` 對應正確（會員對 CUSTOMERINFO，歷程對 HISTORYINFO）。

## 我自己重跑的結果
- `flutter test --no-pub` 在 Asia/Taipei、UTC、America/New_York 三個時區：15 個測試全部通過（新增 `:256` 選錯檔、非 SQLite、user_version=0；`:284` 刪除殘留日誌）。
- `flutter analyze --no-pub`：0 error、8 warning（W-7 留下的，已知）。
- lib/、test/ 沒有 CRLF。

## 證據核對
- 選錯檔：
  - Android：md5 前後一致 `bc40df67…`，之後查詢 901 仍可見（`android-import-wrong-file.txt`）。
  - iPad：截圖 `ipad-20` 顯示「檔案不是會員備份，未匯入」，md5 也沒變。
- 匯入舊備份後回溯修正：Android 和 iPad 的結果完全相同，都是 3 筆跨日修正、備份是修正前的資料、pending 變成 done（`android-` 和 `ipad-migration-import.txt`）。
- 匯入新版匯出的檔案：不會重複修正，匯出前最後一筆（17:31:04）仍在（`android-import-new-export.txt`），符合 S6(c)。
- Download 清單（`android-download-ls.txt`）：兩個 .db 的大小都大於 0，時間 17:33。
- iPad 匯出：檔案存在，內容正確（`ipad-export-files.txt`）。
- iPad 取消匯出、取消匯入：顯示「已取消匯出／匯入」（`ipad-12`、`ipad-18`）。
- 直向截圖已補（`android-portrait-01～05`）；android-05 已改名。
- 計畫：狀態列、S6 併入 W-10、9.1 的 Q1 補充、Q4 補充、最低系統版本、第 11 節 W-6～W-10 都已補上。

## 新發現（不阻擋，加進 UI 工單的建議清單）
- `android-portrait-03.png`（修改會員資料，直向）：「會員ID」和「紅利」欄位的 hint 被截成「輸…」。欄位寬度在直向平板上不夠，輸入較長的 ID 或紅利時也可能被截斷。版面程式碼和 HEAD 相同，屬於既有問題。

## 未驗證（如實標示）
- iPad 橫向：Xcode 27 沒有 Simulator.app，無法旋轉（#253 已允許）。
- Android 選錯檔的 toast 文字沒有截圖，擋下的行為以 md5、單元測試、iPad 截圖為證。
- 實機、release 簽章與覆蓋升級（Q8）都沒驗證。
