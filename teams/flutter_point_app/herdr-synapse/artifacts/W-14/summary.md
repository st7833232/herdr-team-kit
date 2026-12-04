# W-14 摘要：以內建 Drawer＋IndexedStack 取代 hidden_drawer_menu

## 改動
- `lib/MyDrawer.dart`：改用 `Scaffold`（AppBar＋`drawer`）＋`IndexedStack`。
  - 選單名稱、順序不變：新增會員／修改會員資料／會員紅利使用／會員歷程查詢／資料庫設定。
  - 預設頁不變：會員紅利使用（index 2）。
  - 外觀延續原本：青色底，選中項目文字橘色並有橘色左線。
  - AppBar 顯示目前頁名；開選單時會收起鍵盤。
  - DB 開啟流程（R3 的 FutureBuilder）不變。
  - 新增可選的 `dbMyDBHelper`／`dbHistory` 參數，只給測試注入用。
- `pubspec.yaml`／`pubspec.lock`：移除 `hidden_drawer_menu`，`flutter pub get` 成功。
- `test/drawer_test.dart`（新增 3 個測試）：
  - 預設頁與選單順序。
  - 5 頁都能切換，標題跟著變。
  - 在紅利頁輸入並查詢後，切到新增、設定再切回，輸入和結果都還在。
  - **反向驗證**：暫時把 IndexedStack 換成「只建立當前頁」（等同舊行為），「保留」測試就會失敗；驗證後已還原。
- `docs/plans/plugin-upgrade-null-safety.md`：套件表標記已移除，新增 D4-1 記錄這次替換與行為差異。

## 驗證
- `flutter analyze`：0 error（`analyze.txt`）。
- `flutter test`：43 個全部通過（第 1 輪 38 個＋第 2 輪 5 個），既有的 layout_test 也全綠（`test.txt`）。
- **Android 平板（API 34）**：
  - 橫向：`android-landscape-01`～`08`，依序是預設頁、查詢、選單開啟、四頁切換、切回後結果仍在。
  - 直向：`android-portrait-01`～`07`，**旋轉後結果仍在**，選單開啟，四頁切換，切回後仍在。
  - logcat 顯示 ANR 0、例外與溢出 0、App 只啟動 1 次（`android-logcat-summary.txt`、`android-logcat-full.txt`）。
- **iPad (A16) 直向**：`ipad-portrait-01`～`08`，同樣的流程，切回後 2 張卡片仍在。

## 第 2 輪補強（reviewer #425、Manager #431 方案 (a)）
- 新增 `lib/ScreenSync.dart`（`selected`／`reset` 兩個 ValueNotifier），由 MyDrawer 傳給各頁：
  - 修改頁（index 1）和紅利頁（index 2）會記住上次查詢 `_infoLastQuery`。切到可見時重跑這次查詢；已選會員還在結果裡就用最新資料更新欄位，不在了就清空。這樣就**不會用過期資料寫回**（B1）。
  - 歷程頁（index 3）切到可見時重新載入：有 ID 就依 ID 查詢，否則載入全部（B3）。
  - `importDB` 改成回傳 bool；SettingDB 在匯入成功時讓 `reset+1`，各頁清空查詢結果與已選會員（B2）。
- `test/sync_test.dart` 新增 5 個測試：B1、B2、B3，以及 A7 直向和橫向（經由 MyDrawerMenu 驗證巢狀 Scaffold 時，鍵盤開啟仍捲得到按鈕）。測試用記憶體內的假 DB。
  - **反向驗證**：停用「切到可見時重新整理」後，B1 和 B3 都會失敗；驗證完已還原。
- 全部 43 個測試通過、analyze 0 error（`test.txt`、`analyze.txt`）。
- **Android 裝置實測 B1**：紅利頁選取紅利 77 的會員 → 修改頁改成 88 → 切回紅利頁顯示 88（`android-B1-1-usepoint-selected-77.png`、`android-B1-2-usepoint-refreshed-88.png`）。歷程頁切進去就看得到剛才的更新。logcat 顯示 ANR 0、例外 0（`android-logcat-full-v2.txt`）。
- 計畫 D4-1 已更新。原本「歷程頁不會自動重新載入」的行為差異已經消除。

## 未驗證
- iPad 橫向（Xcode 27 沒有 Simulator.app）。
- 實機。
