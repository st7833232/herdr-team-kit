# W-15 摘要：會員卡片內部改回 1×4，一列張數依寬度

- `lib/UsePoint.dart`、`lib/SearchCustomer.dart`（CardInfo）：
  - 卡片內部改回由上往下排列：姓名 →（分隔線）→ 市話 → 手機 → 紅利。
  - 市話、手機是空的或單獨的「-」時，顯示「未填」；姓名照原樣顯示，所以 F1（一個字的姓名）的修正保留。
  - 每個欄位的內容都限制單行、太長就以省略號結尾，避免超長內容把卡片撐高而溢出。
- 一列張數：`SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 430, mainAxisExtent: 320)`。平板直向（寬 800）一列 2 張、橫向（寬 1280）一列 3 張；高度 320 足以容納 1×4 的四個欄位。
- `test/layout_test.dart`：原本「有卡片」的測試再加一個斷言，檢查一列張數（直向 2、橫向 3）。5 張卡片（含超長姓名、無市話、7 位數紅利）在直向、橫向都不溢出。
- 驗證：`flutter analyze` 0 error（`analyze.txt`）；全部 47 個測試通過（`test.txt`）。依 reviewer #464 另加「字體 1.3 倍」的卡片溢出測試 4 個（2 個畫面 × 直向／橫向），全部通過；改成 2.0 倍時會出現 14 處溢出，證明測試確實有放大字體。
- 截圖：
  - `android-landscape-usepoint-cards.png`：一列 3 欄，畫面上 2 張卡片各佔 1/3。
  - `android-portrait-usepoint-cards.png`：一列 2 張。
  - `ipad-portrait-usepoint-cards.png`：一列 2 張。
  - 三張的卡片內部都是 1×4，無市話顯示「未填」。Android logcat 沒有 ANR、例外或溢出。
- 未驗證：iPad 橫向（Xcode 27）、實機。
