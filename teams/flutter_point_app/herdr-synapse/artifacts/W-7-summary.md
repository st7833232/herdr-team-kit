# W-7（S2）摘要：lib/ null-safety 遷移、R3、Q2 台灣時間與舊歷程回溯修正

## 結果
- `flutter analyze`：**0 error**、8 warning、152 info（基準是 172／62／199）。完整輸出：`W-7-analyze-after.txt`
- 8 個 warning 都是 `unnecessary_null_comparison`，原因是外層單獨的 `if (null != x) {` 已恆為真。保留不拆，避免改變整段縮排；行為不變。
- `Toast.show(` 剩 0 處，`Fluttertoast.showToast` 共 20 處（原本 19＋SqfliteBackup 1）。
- 換行符：lib/ 全部是 LF（`file lib/*.dart` 沒有 CRLF）。
- 完整 diff：`W-7-lib.diff`；行數統計：`W-7-diffstat.txt`

## 每檔 diff 摘要
- **DataDB.dart**
  - 欄位給預設值，`vSetData` 參數改 nullable。
  - `Database?` 搭配 `_db` getter（DB 未開啟時為 null，不用 `!`）；DB 未開啟時，寫入回傳 -1、查詢回傳空 list。
  - `vInitDB({factory, path})` 是測試注入點，可重複呼叫，以便匯入後 reopen。
  - jiffy 改成 `strTaiwanTime()`（Q2）。
  - 新增 `iFromDB`／`strFromDB`：容忍舊資料是字串或 null。
  - 刪除全部紀錄改成逐筆 await，原本是沒 await 的 forEach。
  - **SQL 字串、表、欄位、DB version、檔名都不變**；HistoryInfo.db 只新增 `TZ_MIGRATION`（5.1）。
- **MyDrawer.dart**（R3）：兩個 helper 改成 final；`FutureBuilder` 等兩個 DB 都開好、回溯修正也完成後，才建立 HiddenDrawerMenu；等待中顯示轉圈，失敗時顯示錯誤。選單和預設 index 2 不變。
- **main.dart**：`Key?`、`required title`；刪除被註解的範本程式碼。
- **SettingDB.dart**：`const` 建構子、欄位 final，State 改用 `widget.xxx`；toast 改 fluttertoast；拿掉多餘的 null 判斷。
- **SqfliteBackup.dart**：file_picker 13 拿掉了 `FilePickerResult`，改用 `FilePicker.pickFile()` 加 `path` 的 null 判斷；移除沒用到的 sqflite import。匯出和匯入的行為留給 W-10。
- **AddCustomer／SearchCustomer／UsePoint／SearchHistoryData.dart**：
  - 建構子改 `const`／`required`／final，State 改用 `widget.xxx`。
  - `onSaved` 改成 `String?`，並以 `?? ''` 承接。
  - `int.tryParse` 用 `?? 0` 承接。
  - `currentState!`。
  - DB 欄位改用 `iFromDB`／`strFromDB` 轉型。
  - toast 改 fluttertoast；移除 staggered 的 import。
  - `CardInfo` 改 const／required／final。
  - **行為差異**：新增會員時輸入無法解析的 ID，原本是 null 繞過檢查（ID 實際存成 0），現在變成 0，會被「輸入資料有誤」擋下。

## Q2 台灣時間換算
- 新紀錄：`DateFormat('yyyy-MM-dd HH:mm:ss').format(now.toUtc().add(Duration(hours: 8)))`。
  - 先轉成 UTC，再加 8 小時。台灣沒有日光節約時間，所以固定 +8 成立。
  - `toUtc()` 之後的 DateTime 是 UTC 物件，DateFormat 直接輸出它的欄位，結果與手機時區無關。
- 在 TZ=UTC、America/New_York、Asia/Taipei 三種環境各跑一次，結果都相同：
  - `2026-11-20T16:30:05Z` → `2026-11-21 00:30:05`（跨日）
  - `2026-11-20T10:00:00-05:00` → `2026-11-20 23:00:00`
  - `2026-12-31T20:00:00Z` → `2027-01-01 04:00:00`（跨年）
- 舊紀錄回溯修正：見計畫 5.1。煙霧測試用暫時測試檔，跑完已刪除：
  - 舊表 `2026-01-01 03:00:00` → `2025-12-31 19:00:00`。
  - `garbage` 不動，log 記錄「修正 1 筆，無法解析 1 筆」。
  - 產生 1 個 `.bak-before-tz-*` 備份。
  - 關閉再開啟後不會重複修正。
  - 正式測試在 W-8 補。

## 計畫同步
- 第 2 節：約束改為「唯一允許新增 TZ_MIGRATION」。
- 新增 5.1 回溯修正設計（採納 reviewer #122 的 D-a～D-d）。
- 9.1 Q2 已更新。

## 未驗證
- 沒有在模擬器上跑過 App（W-9 才會建出 APK）。
- hidden_drawer_menu 3.0.1 已通過 analyze，但實際能否建置和執行要到 W-9 才知道。
