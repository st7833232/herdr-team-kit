# W-17 驗收核對清單（UI 全面實作）

基準：HEAD `e06e43e` ＋ W-16 工作區（AddCustomer、UsePoint 以 W-16 核准版為準）。

## 1. 業務邏輯不能動（關鍵字次數要和 HEAD 一致）
| 檔案 | bUpdateData | 刪除 | 查詢 | CommandType | export/importDB | sync（reset/_onReset/_onSelected/_vRefresh） | showDialog（確認框） | showToast |
|---|---|---|---|---|---|---|---|---|
| SearchCustomer | 1 | 1 | 7 | 2 | 0 | 8 | 1 | 6 |
| SearchHistoryData | 0 | 0 | 4 | 0 | 0 | 6 | 0 | 3 |
| SettingDB | 0 | 2 | 2 | 0 | 4 | 2 | 2 | 2 |

- 次數不同時，要逐行說明原因（例如確認框改用 `showDialog<bool>`，數量仍要相同）。
- SettingDB：4 個匯出入呼叫的 `fnClose`／`fnReopen`／`strTable`／`strKind` 對應不變；匯入成功才 `reset.value++`；兩個「刪除全部」都要保留確認框。
- SearchCustomer：欄位長度上限和 HEAD 一致（HEAD 有 3 個 LengthLimitingTextInputFormatter，逐欄核對數值）；「刪除客戶」保留確認框。

## 2. 深色風險（#612）
- 5 個畫面 `grep -E "Colors\.(white|black|blue|cyan|grey)|fontSize:|NiceButtons"` 結果為 0，或只剩有理由的例外並加註。
- 不再使用 `nice_buttons` 的話，從 pubspec 和 lock 移除。
- 修改會員、歷程查詢、資料庫設定 3 頁都要有深色截圖。

## 3. 手動切換主題
- AppBar 右上角提供三選一：跟隨系統、淺色、深色。
- 選擇要保存：存放在 `getApplicationSupportDirectory()/settings.json`（依規格 §4），不可放在 Documents（會和 DB 的備份還原混在一起）。
- 讀取失敗或內容損壞時，當作「跟隨系統」，不能讓 App 啟動失敗。
- 測試：保存後重建 App 仍是上次的選擇；檔案損壞時回到 system。

## 4. 標題
- `MaterialApp.title`：目前是 'Flutter Demo'。
- Android `android:label`：已經是「金德成客戶紅利系統」（Manifest:9）。
- iOS `CFBundleDisplayName`：目前是 'Flutter Point App'（Info.plist:10）。
- Drawer 標頭。
- 以上都要改成「金德成客戶紅利系統」。
- applicationId 和 bundle id **不可以改**（升級計畫第 2 節）。

## 5. 驗證
- 我會自己重跑 analyze 0 error、全部測試，並確認 theme_test 對比 ≥ 4.5。
- 截圖：5 頁 × 淺色／深色的 Android 平板直向，加上橫向抽樣；iPad 直向淺色／深色。
- 規格補上實作差異（含 §4 的存放位置）。

- SearchCustomer 欄位上限（HEAD）：區碼 3、市話 8、手機 10；其他欄位沒有上限。

## 6. 字級改成 24（#626 使用者決定）
- 基準 24：bodyLarge（輸入框文字、提示、label）、labelLarge（按鈕）、titleMedium 都是 24；titleLarge 28；bodyMedium 22；卡片紅利數字 28。核對 `lib/AppTheme.dart` 的 TextTheme 和規格 §3 的表一致。
- **溢出風險變高**：24 × 1.3 倍約等於 31。要確認的情境：
  - 直向（800 寬）第一列「會員ID／會員姓名／紅利」三欄和區碼欄的 label（W-16 曾因圖示擠掉 label）。
  - 卡片高度 280 能不能放下 28 的姓名、3 列、28 的紅利數字。
  - 按鈕列在直向會不會換行或溢出。
  - AppBar 標題「金德成客戶紅利系統」加上切換按鈕在直向放不放得下。
- 證據：layout_test 的 1.3 倍字體卡片測試和鍵盤測試都要通過；直向 1.3 倍字體的截圖至少要有紅利頁和新增頁。
- 紅利頁手機 4 碼維持不變（使用者已確認是末 4 碼模糊查詢的既有設計）。
