# W-2 核對基準（Reviewer 自行由程式碼整理，用來比對 docs/analysis/as-is-baseline.md）

## 入口
- lib/main.dart:40 `home: MyHomePage` → lib/main.dart:85 回傳 `MyDrawerMenu()`

## 畫面（側選單 hidden_drawer_menu，lib/MyDrawer.dart）
| 選單名稱 | 名稱行 | Widget 行 | 檔案 |
|---|---|---|---|
| 新增會員 | MyDrawer.dart:52 | :61 AddCustomer | lib/AddCustomer.dart:7 |
| 修改會員資料 | :68 | :77 SearchCustomer | lib/SearchCustomer.dart:9 |
| 會員紅利使用 | :84 | :93 UsePoint | lib/UsePoint.dart:8 |
| 會員歷程查詢 | :100 | :109 SearchHistoryData | lib/SearchHistoryData.dart:6 |
| 資料庫設定 | :115 | :124 SettingDB | lib/SettingDB.dart:7 |

非選單：lib/SqfliteBackup.dart:15-39 另一套 demo `MyApp/MyHomePage`（doggie_database.db，未被引用）；只有 `exportDB`(:123)/`importDB`(:162) 被 SettingDB.dart:89,100,162,173 使用。
重複類別名：`CardInfo` 在 SearchCustomer.dart:716 與 UsePoint.dart:680 各一份。

## 資料庫（sqflite，lib/DataDB.dart）— 兩個獨立 db 檔
- CustomerInfo.db（:102）表 CUSTOMERINFO（:106）：SerialNumber INTEGER PK, ID INTEGER, NAME, TELEPHONE, CELLPHONE TEXT, POINT INTEGER, ADDRESS TEXT
- HistoryInfo.db（:239）表 HISTORYINFO（:243）：SerialNumber PK, COMMAND TEXT, ID, NAME, TELEPHONE, CELLPHONE, POINT, ADDRESS, TIME TEXT
- 皆 version 1、只有 onCreate，無 onUpgrade（:103, :240）
- HistoryInfo extends CustomerInfo（:70）
- CRUD：Customer rawInsert :129 / rawUpdate :144 / rawDelete :161 / rawQuery :197 / query :205,:214；History rawInsert :281 / rawDelete :300 / query :309 / rawQuery :322 / query :331

## 備份還原（SqfliteBackup.dart）
- exportDB 複製到寫死路徑 `storage/emulated/0/Download`（:131）
- importDB 用 file_picker 選檔直接覆蓋 db 檔（:166-170），無格式驗證、未關閉已開啟的連線
- Manifest 權限 READ/WRITE/MANAGE_EXTERNAL_STORAGE、ACCESS_MEDIA_LOCATION（AndroidManifest.xml:4-7）

## 依賴觀察
- `package:path` 被 DataDB.dart:2、SqfliteBackup.dart:2 匯入，但 pubspec.yaml 未宣告（靠傳遞依賴）
- sdk ">=2.7.0 <3.0.0"（非 null-safety），本機無 flutter，無法建置

## 需要時再查（W-1 若宣稱要具體核對）
- rawQuery 的字串拼接 SQL（DataDB.dart:197, :322）是否有注入／特殊字元問題
