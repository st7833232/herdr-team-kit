# W-2 審查結果：docs/analysis/as-is-baseline.md（W-1）

**結論：PASS**（下列建議都不是阻擋項，可在之後修訂時順手補上）

## 核對範圍與方法
- 唯讀，逐行 `sed -n` 對照原始碼；基準清單：`flutter_point_app-reviewer-W2-checklist.md`。
- 抽驗 70 處以上的檔案:行號，涵蓋第 1–7 節全部證據：main.dart、MyDrawer.dart、DataDB.dart、AddCustomer.dart、SearchCustomer.dart、UsePoint.dart、SearchHistoryData.dart、SettingDB.dart、SqfliteBackup.dart、AndroidManifest.xml、兩個 build.gradle、gradle-wrapper.properties、pubspec.yaml、pubspec.lock、test/widget_test.dart。
- 沒有建置也沒有執行（本機無 flutter），跟文件的說法一致。

## 驗收項目
| 項目 | 結果 |
|---|---|
| 檔案:行號證據是否正確 | 全部相符，沒有發現錯誤的行號。`SqfliteBackup.dart:123-174` 也沒錯，因為檔案沒有結尾換行，`wc -l` 少算 1 行 |
| 畫面有無遺漏 | 5 個選單畫面＋入口都有列（MyDrawer.dart:52-124） |
| 資料表有無遺漏 | CUSTOMERINFO、HISTORYINFO 兩表、兩個 db 檔，欄位都正確（DataDB.dart:106、243） |
| pubspec／lock 版本 | 13 個套件和 `path 1.8.2 transitive` 的版本全部相符 |

## 非阻擋建議
1. **補進 R5（漏掉的另一面）**：「修改會員」用表單上的**新** ID 檢查會員是否存在（`lib/SearchCustomer.dart:564-566`，經 `lib/DataDB.dart:170-172` 用 `WHERE ID=` 查詢）。
   - 失敗情境：選到會員 A（ID=5），把 ID 改成沒人用的 9 → 查不到資料 → 顯示「無相關資料」，所以**沒辦法把會員 ID 改成新值**。
   - 只有改成別人已在用的 ID 才會通過，這就是 R5 說的重複 ID。
   - 建議把這個情境寫進 R5。
2. **R9 寫得太窄**：`Jiffy()` 取的是本地時間，再加 8 小時（`lib/DataDB.dart:279`）。所以只要手機時區不是 UTC，存下來的時間就是錯的，不只 UTC+8 會出問題。
3. **小遺漏（可補進 R13）**：
   - `CardInfo` 類別重複定義兩份（`lib/SearchCustomer.dart:716`、`lib/UsePoint.dart:680`）。
   - `flutter_staggered_grid_view` 雖然有 import，但實際只在註解裡用到（`lib/SearchCustomer.dart:170`、`lib/UsePoint.dart:165` 是註解；實際用的是 `GridView.builder`，見 `:158`／`:153`）。
