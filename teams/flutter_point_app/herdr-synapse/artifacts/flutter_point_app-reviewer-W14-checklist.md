# W-14 預審：換掉 hidden_drawer_menu（Drawer＋IndexedStack）

依據：`lib/MyDrawer.dart`（HEAD 58f13b2）、5 個畫面的 initState 和寫入流程。

## A. 必須維持的行為
| # | 行為 | 現況證據 | 驗收方式 |
|---|---|---|---|
| A1 | 5 個選單的名稱和順序：新增會員、修改會員資料、會員紅利使用、會員歷程查詢、資料庫設定 | `MyDrawer.dart` ItemHiddenMenu name | widget test：打開 Drawer 後依序找到這 5 個文字 |
| A2 | 啟動預設停在 index 2「會員紅利使用」 | `initPositionSelected: 2` | widget test 加截圖 |
| A3 | AppBar 標題顯示目前選單的名稱（hidden_drawer 會自動帶出，W-10／W-13 截圖都是這樣） | 截圖上的標題列 | 切換後標題跟著變 |
| A4 | 點選單會收起鍵盤 | 每個 ItemHiddenMenu 的 `onTap` 有 `FocusScope...requestFocus(FocusNode())` | — |
| A5 | 兩個 DB 都開好（含 Q2 回溯修正）才顯示畫面；失敗時顯示「資料庫開啟失敗」 | `FutureBuilder(_futureInitDB)` | 不可以移除，也不可以把畫面建在 FutureBuilder 外面 |
| A6 | dispose 時關閉兩個 DB | `dispose()` | — |
| A7 | 平板版面（W-12）：鍵盤開啟時按鈕能捲上來、不溢出 | `test/layout_test.dart` | **外面多包一層 Scaffold（AppBar＋Drawer）之後，各畫面原本的 Scaffold 變成巢狀**。要確認鍵盤的 inset 沒有被扣兩次（按鈕上方出現大片空白），或被吃掉。建議把 layout_test 改成經由 `MyDrawerMenu` 測，至少測一個畫面，並重拍開鍵盤的截圖 |
| A8 | pubspec 和 lock 移除 hidden_drawer_menu；`grep -r hidden_drawer lib test` 為 0 | `pubspec.yaml:42` | analyze 0 error、test 全綠 |

## B. 保留狀態之後新增的風險（**會退回的重點**）

hidden_drawer 每次切換都會重建畫面，所以畫面上的資料一定是剛查詢的。改成 IndexedStack 之後，5 個畫面會一直保留，就可能拿著**過期**的資料寫回 DB。

**B1｜紅利使用拿過期的 point 整筆回寫（R8 在單機上被放大）**
- `UsePoint.dart` 先用 `_iPoint += iPoint` 加減，再用 `bUpdateData` 把畫面上的整筆資料寫回（姓名、電話、紅利全部）。`SearchCustomer` 修改會員也是用表單上的整筆資料寫回。
- 失敗情境：
  1. 在「會員紅利使用」查到會員 901，卡片顯示紅利 100。
  2. 切到「修改會員資料」，把 901 的紅利改成 60，或改電話。
  3. 切回「會員紅利使用」，卡片還是舊的 100。點卡片再加 10 點，寫回 110 和舊電話，**把剛才的修改蓋掉**。
- 以前因為切換選單會清空，使用者一定得重新查詢，所以不會發生。

**B2｜匯入之後，畫面上的卡片指向別人的 SerialNumber**
- 在「資料庫設定」匯入另一份會員備份後，其他畫面保留的卡片 SerialNumber 已經對應到不同的會員（或根本不存在）。
- 失敗情境：點舊卡片，加點或修改，`UPDATE ... WHERE SerialNumber=?` 會**改到另一個會員**的資料。

**B3｜歷程畫面不會自動更新**
- `SearchHistoryData.initState` 只在建立時載入一次（`:67-77`）。IndexedStack 下，它在啟動時就載入，之後新增或修改會員再切過去，看不到新的歷程，除非手動按「查詢全部歷程」。
- 另外，啟動時就會載入**全部**歷程，以前只有點到這頁才載入。歷程很多時，啟動會變慢。

**最小對策（擇一，請 Manager 和 claude-dev 決定）**
- (a) 切換到某個畫面時，重新執行該畫面上一次的查詢（保留查詢條件和結果的樣子，資料是新的）；匯入後清空所有畫面的結果。
- (b) 寫入前一律依 SerialNumber 從 DB 重讀，比對 ID，再以 DB 的最新值計算（紅利用 DB 的 POINT 加 delta）。ID 不符就中止並提示「資料已變更，請重新查詢」。
- 驗收要附 B1、B2 情境的 widget 或整合測試（可以用 W-12 的 fake helper，或 sqflite_common_ffi），以及 B3 的截圖或測試。

## C. 其他
- 選單外觀（cyan 背景、橘色選取線）不在必須維持的範圍內，但建議保留選取項目的醒目標示。
- Android 返回鍵：Drawer 打開時按返回應該是關閉 Drawer，不能直接離開 App。
