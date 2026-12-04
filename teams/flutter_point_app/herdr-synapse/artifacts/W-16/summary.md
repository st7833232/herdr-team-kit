# W-16 摘要：UI 重構設計提案（含深色／淺色主題）

## 產出
- 規格：`docs/specs/ui-redesign.md`。§1～§7 分別對應驗收條件 (1)～(7)。
- 預覽程式碼（只改工作區，沒有提交）：
  - `lib/AppTheme.dart`（新增）：
    - M3 主題，用 `ColorScheme.fromSeed(#2563EB, fidelity)` 產生淺色、深色兩套。
    - 字級、圓角、按鈕、輸入框、卡片、AppBar、Drawer、ListTile 的樣式。
    - 共用元件 `AppSection`（有標題的區塊）、`AppField`（label 在框內＋圖示＋清除鈕）。
  - `lib/main.dart`：`theme`／`darkTheme`／`ThemeMode.system`。
  - `lib/MyDrawer.dart`：
    - 去掉 cyan 底和橘線，改用主題色。
    - 加上「金德成客戶紅利系統」標頭和每個項目的圖示。
    - 選單名稱與順序不變。
  - `lib/AddCustomer.dart`、`lib/UsePoint.dart`：
    - 表單放進區塊，label 移進輸入框。
    - `NiceButtons` 改成 `FilledButton`／`OutlinedButton`，按鈕靠右；紅利按鈕用 tertiary 橘。
    - 會員卡片改版：姓名當標頭，下面三列，紅利放大顯示；高度從 320 改成 280。
    - 紅利對話框的按鈕改成 TextButton＋FilledButton。
    - 欄位順序、查詢、寫入、模糊查詢的邏輯都不變。
  - 「修改會員資料」「會員歷程查詢」「資料庫設定」三頁還沒改版，但已經套用新的主題色與字級。
- 測試：
  - `test/theme_test.dart`（新增）：淺色、深色各 12 組文字／底色的 WCAG 對比，全部 ≥ 4.5。
  - `test/layout_test.dart`：
    - 改用 `AppTheme.light` 來測版面。
    - 數「一列張數」時只數結果格線內的卡片，因為表單區塊也是 Card。

## 驗證
- `flutter analyze`：0 error，共 110 項，改版前是 116 項；warning 都是既有的 unnecessary_null_comparison（`analyze.txt`）。
- `flutter test`：49 個全部通過（`test.txt`），內含對比數值的輸出。
- 截圖（本資料夾）：
  - Android 平板（FlutterPoint_Tablet，2560x1600）：淺色、深色 × 橫向、直向 × 會員紅利使用、新增會員、選單，共 12 張。
    - 另有直向加 1.3 倍字體 2 張：`*-font1.3.png`。卡片不溢出，區碼的 label 也沒被擠掉。
  - iPad (A16) 直向：淺色、深色 × 3 個畫面，共 6 張 `ipad-*.png`。
- 已逐張檢查截圖。
  - 有 2 張在主機負載高時出現 ANR，另有 1 張鍵盤沒收起來，這 3 張都已經重拍。
  - 雙平台的深色模式都會跟著系統切換。
- 模擬器測試資料：Android 和 iPad 的會員 DB 各加了 903～905 三位測試會員，原本的 901、902 保留。

## 未驗證／限制
- iPad 橫向沒拍：Xcode 27 沒有 Simulator.app，無法旋轉。這個限制從前幾件工單就存在。
- 沒有在實機上看過顏色與字級，也沒有做 release 建置。
- 手動切換主題只寫了建議（規格 §4），沒有實作；成功／警示色只是提案值，還沒放進主題。
- iOS 的 AppBar 標題依平台慣例置中，Android 是靠左；規格沒有強制統一。

## 待使用者確認
見規格 §7：主色、紅利按鈕用橘色、淺色模式 AppBar 用藍底還是白底、字級、手動切換入口、選單標頭與 App 標題、手機欄最多 4 碼的舊行為。
