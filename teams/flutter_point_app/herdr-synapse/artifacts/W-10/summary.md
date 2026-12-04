# W-10（S5＋S6）摘要：匯出／匯入修正與平板、iPad 模擬器回歸

## 程式改動
- `lib/SqfliteBackup.dart`
  - **匯出**：
    - Android：先請求 `manageExternalStorage`；Android 10 以下該權限回報 restricted，就改請求 `storage`。被拒時不複製，顯示「未取得檔案存取權限，未匯出」。取得權限後 close → 複製到 `/storage/emulated/0/Download`（改成絕對路徑）→ 在 finally 裡 reopen。
    - iOS：close → readAsBytes → 在 finally 裡 reopen → `FilePicker.saveFile(fileName, bytes)`。回傳 null 顯示「已取消匯出」。不申請任何權限。
  - **匯入**：先選檔（取消就不動 DB）→ **P1** `bIsAppBackup` 檢查 → close → 覆蓋 → **P2** `vDeleteDBSidecars` → 在 finally 裡 reopen。reopen 時歷程 DB 會重新檢查 Q2 回溯修正。
  - 都有錯誤提示；只有成功才顯示「匯出成功」／「匯入成功」。
- `lib/DataDB.dart`：新增 `bIsAppBackup`（唯讀開啟、必須有對應的表、`user_version==1`）和 `vDeleteDBSidecars`。
- `lib/SettingDB.dart`：4 個呼叫改傳 `fnClose`／`fnReopen`（匯入另傳 `strTable`／`strKind`）。
- `test/data_db_test.dart`：新增 2 個測試，共 15 個，在三個時區都全綠（`../W-10-test.txt`）。新增的測試涵蓋：
  - 選錯檔（會員和歷程互換）。
  - 非 SQLite 檔。
  - user_version=0。
  - 檢查不改動來源檔。
  - 殘留日誌會被刪除。
- `flutter analyze`：0 error、8 warning（都是 W-7 留下的恆真 null 判斷）、151 info（`../W-10-analyze.txt`）。
- 計畫：
  - 9.1 新增「Q1 補充」（iPad 匯出、匯入）、「Q4 補充」（P1、P2、user_version）、「最低系統版本」（#197）。
  - 狀態列、S6 對應已更新。
  - 第 11 節登錄 W-6～W-9。

## Android 平板模擬器（FlutterPoint_Tablet：Pixel Tablet 規格、API 34、2560x1600）
| 項目 | 證據 |
|---|---|
| 舊 DB（舊版 schema、user_version=1）放進 app_flutter，啟動時回溯修正 3 筆並產生備份 | `android-migration-startup.txt`、`android-01-landscape-start.png` |
| 紅利：查詢舊會員 901，紅利 120 → 100 | `android-02`～`04` |
| 新增 903 | `android-06`、`07`、`07b`（`android-05-misnav-still-usepoint.png` 是切換選單失敗時的畫面，已改名標示） |
| 修改 903 的紅利 50 → 60；刪除 903 後查無資料 | `android-08`～`10` |
| 歷程：舊紀錄已轉台灣時間，新紀錄和主機台灣時間一致 | `android-11-history.png` |
| 匯出：拒絕權限時不匯出、不產生檔案 | `android-13`、`14` |
| 匯出：授權後兩個 DB 都匯出成功 | `android-download-ls.txt`（`ls -la /sdcard/Download/`）、`android-16`、`17` |
| 刪除全部會員 → 匯入 → 不必重啟就能查到 | `android-18`～`21` |
| 匯入升級前的舊備份 → reopen 時回溯修正並產生備份 | `android-migration-import.txt`、`android-22`、`23` |
| 匯入新版匯出（有 done 標記）→ 不會重複修正；匯出前最後一筆（17:31:04）仍在 | `android-import-new-export.txt`、`android-24` |
| 取消匯入 → 顯示「已取消匯入」，DB 仍可用 | `android-25-import-cancel.png` |
| **選錯檔**（匯入會員時選了 HistoryInfo.db）→ 被擋下，CustomerInfo.db 的 md5 前後一致，資料仍可查 | `android-import-wrong-file.txt`、`android-26-after-wrong-file-query.png`；toast 視窗有出現（見 log），但模擬器 SurfaceSyncGroup 逾時，截圖拍不到 |
| 直向 5 個畫面 | `android-portrait-01`～`05` |
| 橫向 5 個畫面 | `android-02`（紅利）、`07b`（新增）、`09`（修改）、`11`（歷程）、`14`（設定） |

## iPad (A16) 模擬器（直向 820x1180 pt）
| 項目 | 證據 |
|---|---|
| 啟動時回溯修正並產生備份 | `ipad-migration-startup.txt`、`ipad-01-start.png` |
| 紅利 120 → 100、新增 904（中文姓名）、修改 70 → 80、刪除、歷程 | `ipad-02`～`09` |
| 匯出對話框按取消 → 「已取消匯出」 | `ipad-11-export-dialog.png`、`ipad-12-export-cancel.png` |
| 匯出到「我的 iPad」 → 「匯出成功」，檔案內容正確 | `ipad-13-export-ok.png`、`ipad-export-files.txt` |
| 刪除全部會員 → 匯入 → 立刻可見 | `ipad-14`、`15` |
| 匯入舊備份 → 回溯修正並產生備份 | `ipad-16`、`17`、`ipad-migration-import.txt` |
| 取消匯入 → 「已取消匯入」，DB 仍可用 | `ipad-18-import-cancel.png` |
| **選錯檔** → 「檔案不是會員備份，未匯入」，md5 不變，資料仍可查 | `ipad-20-import-wrong-file-blocked.png`、`ipad-import-wrong-file.txt` |

## 未驗證／限制
- **iPad 橫向截圖未驗證**：Xcode 27 沒有 Simulator.app（只有 DeviceHub），`xcrun simctl ui` 沒有旋轉選項，axe 也沒有旋轉指令，osascript 取不到 DeviceHub 的選單。依 Manager #253，標為未驗證，不阻擋送審。
- Android 選錯檔的 toast 文字沒有截圖，只能從 log 看到 toast 視窗。擋下的行為以 md5 和 iPad 的截圖為證。
- 實機、release 簽章（Q8）都沒驗證。
- 匯入測試只用了本 App 匯出的檔和手造的舊版檔；其他 App 產生的 sqlite 檔只在單元測試中驗證。
- 10:35:42 在操作 Android 時誤觸了一次「匯出所有會員歷程」，用目前內容覆蓋了 Download/HistoryInfo.db。不影響驗證，只是附帶說明。

## 版面紀錄（只記錄，不修；reviewer #210 已整理）
以下都是升級前就存在的問題：
- 平板橫向時鍵盤會擋住按鈕。
- 卡片只佔畫面寬度約 1/4。
- 標籤貼齊左邊緣。
- 沒有市話時卡片顯示「-」。

這次升級沒有造成新的版面問題。
