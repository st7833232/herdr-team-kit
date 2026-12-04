# W-17 摘要：UI 全面實作

依 `docs/specs/ui-redesign.md` 和使用者決策（#620、#626）實作。只改工作區，沒有提交；依指示和 W-16 一起提交。

## 改了什麼
- **另外 3 頁改版**：改版後 5 頁都不再寫死顏色、`fontSize`，也不再用 `NiceButtons`（grep 結果為 0）。`nice_buttons` 已經從 pubspec 移除。
  - `lib/SearchCustomer.dart`（修改會員資料）
    - 表單放進「會員資料」區塊；會員卡片改用共用的 `MemberCard`。
    - 按鈕由左到右：清除欄位、刪除客戶（error 色）、查詢資料、修改資料（主色，最右）。
    - 刪除確認框的「確認」也是 error 色。
  - `lib/SearchHistoryData.dart`（會員歷程查詢）
    - ID 欄放進「查詢歷程」區塊。
    - 每筆歷程一張卡片：左側圓形圖示用顏色標出動作（新增＝success、更新＝primary、刪除＝error），最後一行是時間。
    - 按鈕由左到右：查詢全部歷程（外框）、查詢該會員歷程（主色）。
  - `lib/SettingDB.dart`（資料庫設定）
    - 分成「會員資料」「會員歷程」兩個區塊，各有一行說明。
    - 按鈕由左到右：刪除全部（error 色，保留確認框）、匯入、匯出。
    - 4 個匯出、匯入呼叫，「匯入成功才 reset」，以及 2 個刪除確認框都保留。
- **共用元件**
  - `lib/MemberCard.dart`（新增）：取代兩頁各自的 `CardInfo`。
  - `AppButtonBar`：4 頁共用的按鈕列。
  - `AppField` 加了 `onCleared`：歷程頁按清除鈕時，也會把已存的 ID 歸零，沿用舊行為。
  - 成功色：`ColorScheme` 的 extension `success`／`onSuccess`。
- **手動切換深淺色**
  - `lib/ThemeModeStore.dart`（新增）：選擇存在 `getApplicationSupportDirectory()/settings.json`，不放在 Documents。讀不到或內容壞掉時，都當作「跟隨系統」。
  - `main()` 在 `runApp` 前先 `load()`。
  - `MyApp` 用 `ValueListenableBuilder` 包住 `MaterialApp`。
  - AppBar 右上角的 `PopupMenuButton`（tooltip「切換深淺色」）有三個選項，目前的選擇有勾選標記。
- **標題**：以下都是「金德成客戶紅利系統」；applicationId 和 bundle id 沒有動。
  - `MaterialApp.title`
  - 選單標頭（24 號主色粗體：28 號時會斷行）
  - iOS `CFBundleDisplayName`
  - Android label 原本就是這個名稱。
- **字級 24**（#626）
  - 基準字級 24：輸入框、提示字、label、按鈕。
  - 其他字級：titleLarge 28、titleMedium 24、bodyMedium 22、紅利數字 28。
  - ListTile：24／22。
  - 電話列的欄寬比例從 2：3：4 改成 3：4：5；卡片高度 320。
- **紅利頁手機欄 4 碼**：維持不變。

## 驗證
- `flutter analyze`：0 error，共 104 項，W-16 時是 110 項（`analyze.txt`）。
- `flutter test`：53 個全部通過（`test.txt`）。
  - `theme_test`：淺色、深色各 13 組對比，都 ≥ 4.5，成功色也包含在內。
  - `theme_mode_test`（新增）
    - 第一次開啟是跟隨系統。
    - 深色、淺色、跟隨系統三種選擇，存檔後重開都保留。
    - 4 種壞掉的檔案內容都會回到跟隨系統。
  - `drawer_test` 新增一個測試：AppBar 切換深色、淺色、跟隨系統，整個 App 的 brightness 跟著變，目前頁面不受影響。
  - `layout_test`：直向、橫向、1.3 倍字體都不溢出，提示字不截斷。
- **截圖**（本資料夾，共 50 張；已逐張檢查）
  - Android 平板：淺色、深色 × 直向、橫向 × 5 頁加選單，共 24 張。
  - Android 平板淺色 1.3 倍字體：直向 6 張、橫向 6 張，檔名是 `*-font1.3.png`。
    - 「區碼」的 label 完整，卡片沒有溢出。
    - logcat 沒有 overflow，也沒有 ANR。
  - iPad (A16) 直向：淺色、深色 × 5 頁加選單，共 12 張。
  - 切換主題：
    - `android-light-portrait-thememenu.png`：切換選單打開的畫面。
    - `android-system-light-saved-dark-after-restart.png`：實測保存。系統是淺色時在 App 選「深色」，強制關閉後重開仍是深色。這時 `files/settings.json` 的內容是 `{"themeMode":"dark"}`。測完已經切回「跟隨系統」。
  - iPad build 的 `CFBundleDisplayName` 確認為「金德成客戶紅利系統」。
- `diff`：`W-16-W-17.diff` 包含 W-16 和 W-17 的全部改動。

## 未驗證／限制
- iPad 橫向沒拍：Xcode 27 沒有 Simulator.app，無法旋轉。
- iPad 上沒有實測切換的保存，Android 已實測，程式碼兩個平台共用。
- 實機和 release 建置都沒測。
- 1.3 倍字體只在 Android 實測，iPad 沒有。
- 匯出、匯入、刪除全部這些按鈕，只確認了版面和確認框還在，沒有在模擬器上實際執行：會動到模擬器上的資料，而且邏輯和 HEAD 一致。

## 模擬器狀態
- Android：字體 1.0、深色模式關閉、旋轉改回自動，主題設定是「跟隨系統」。
- iPad：外觀改回淺色。
- 兩台各有 3 位測試會員（ID 903～905）。
