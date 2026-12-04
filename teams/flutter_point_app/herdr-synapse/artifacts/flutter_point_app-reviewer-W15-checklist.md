# W-15 預審：會員卡片改回 1×4（工作區版本）

## 目前符合
- 由上往下依序是姓名、（分隔線）、市話、手機、紅利，和 W-12 之前的舊卡片順序相同（`lib/UsePoint.dart:756-760`）。
- 「未填」只用在市話和手機（`_strOrUnfilled`）；姓名直接顯示，所以 W-12 修好的一字姓名問題沒有退回。
- 內容單行加省略號，超長姓名不會把卡片撐高。
- `UsePoint`、`SearchCustomer` 兩份 CardInfo 內容一致（把類別名稱換掉後 diff 為 0）；`onPressed → vSetInfoToCol` 保留，W-14 的 B1 流程不受影響。
- 一列幾張依寬度調整：`maxCrossAxisExtent: 430`。Pixel Tablet 橫向 1280 → 3 張、直向 800 → 2 張；iPad 820 → 2 張、1180 → 3 張。

## 送審時要附的證據
1. **卡片高度 320 的餘裕**：4 個 ListTile（title＋subtitle 約 72）加分隔線、Card margin、TextButton padding，估計約 310，**很接近 320**。請在 layout_test 的卡片測試加一組 `textScaler: TextScaler.linear(1.3)`（平板使用者常調大字型），確認不溢出；或改用 `dense`／`visualDensity` 留出餘裕。
2. 平板直向和橫向、iPad 直向的卡片截圖（各 1 張）：看張數和 1×4 的排列。
3. `flutter test` 全綠（含 sync_test 的 B1～B3）、analyze 0 error。
