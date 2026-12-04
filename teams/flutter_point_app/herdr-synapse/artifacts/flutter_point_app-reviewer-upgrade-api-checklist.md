# 套件 API 呼叫位置核對清單（給 W-5 升級計畫審查與階段三逐段驗收用）

整理方式：唯讀 grep `lib/*.dart`（HEAD 0ba5b57）。「升級注意」欄位是我依記憶整理的已知破壞性變更，**還沒查各套件的 changelog**，要等 W-4 的 `pub outdated` 確認目標版本後再核對。
「死碼」是指 `lib/SqfliteBackup.dart:11-121` 那段沒被引用的範例 App；升級時可以刪掉，不必改。

## toast ^0.1.5（實際 0.1.5）
- 共 19 處，全部是舊簽名 `Toast.show(msg, context, duration: Toast.LENGTH_SHORT, gravity: Toast.TOP)`：
  - AddCustomer.dart 3 處、SearchCustomer.dart 6 處、SearchHistoryData.dart 3 處、UsePoint.dart 5 處、SettingDB.dart 2 處
- 升級注意：新版改成 `Toast.show(msg, duration:, gravity:)`，另外要先 `ToastContext().init(context)`。也可以改成全用 fluttertoast，套件就少一個。
- 驗收：`grep -c "Toast.show(" lib/*.dart` 的總數不能少（不能漏改或誤刪），而且不能再有傳入 `context` 的舊參數。

## fluttertoast ^8.1.2
- `lib/SqfliteBackup.dart:151-159`（exportDB）用 `Fluttertoast.showToast`、`ToastGravity.CENTER`。另有 `Toast.LENGTH_SHORT`（:153），這是 fluttertoast 的 `Toast` enum，跟 toast 套件同名，改的時候要注意 import 衝突。

## sqflite ^1.3.0（實際 1.3.2+4）→ 2.x
- 只有 `lib/DataDB.dart` 有用到：
  - `openDatabase(path, version: 1, onCreate:, onOpen:)`：:103、:240
  - `db.execute`：:105、:242
  - `getVersion`：:108、:245
  - `close`：:115、:252
  - `isOpen`：:128,143,159,168,204,212 ／ :265,298,307,316,329
  - `rawInsert`：:129、:281
  - `rawUpdate`：:144
  - `rawDelete`：:161、:300
  - `rawQuery`：:197、:322
  - `query`：:205、:214、:309（`orderBy`）、:331
- 死碼：SqfliteBackup.dart:54、87-89、98（`getDatabasesPath`、`deleteDatabase`）
- 升級注意：
  - 改成 null-safety 後，`Database _dbCustomer` 要改成 `late` 或可為 null。
  - 查詢回傳型別變成 `List<Map<String, Object?>>`，原本宣告成 `List<Map>` 的地方要跟著改。
  - **R3**（初始化沒有 await）在 null-safety 下會直接變成 LateInitializationError 或 null 錯誤，計畫要處理。
- 驗收：兩個 db 檔名（CustomerInfo.db、HistoryInfo.db）、表名、欄位、`version: 1` 都不能變，否則既有使用者的資料讀不到。若要改 schema，必須有 onUpgrade。

## path_provider ^2.0.11
- `getApplicationDocumentsDirectory`：DataDB.dart:101、238；SqfliteBackup.dart:124、163
- 驗收：DB 路徑不能改到別的目錄，否則升級後會像資料全不見。

## path（遞移相依 1.8.2）
- `join`：DataDB.dart:102、239；SqfliteBackup.dart:125、164
- 升級時要在 pubspec 直接宣告（W-1 文件已提到）。

## jiffy ^4.0.0（實際 4.1.0）
- 只有一處：`lib/DataDB.dart:279` `Jiffy()..add(hours: 8)`，:280 `.format('yyyy-MM-dd HH:mm:ss')`
- 升級注意（**重要陷阱**）：Jiffy 6 起
  - 物件改成不可變，`add` 會回傳新物件。原本用 `..add` 的寫法在新版會**不報錯、但加 8 小時這一步直接失效**。
  - 建構子改成 `Jiffy.now()`，`format` 改成具名參數 `format(pattern: ...)`。
  - 同時要決定 R9（+8h 是否該保留）。
  - 也可以考慮改用 `intl` 的 `DateFormat`，就能拿掉 jiffy。
- 驗收：
  - 歷程 TIME 格式必須維持 `yyyy-MM-dd HH:mm:ss`（既有資料是字串）。
  - 時間的行為改變要寫進計畫並經確認。

## permission_handler ^10.2.0
- 實際有用到：`Permission.storage.status` 在 SqfliteBackup.dart:135；`.request()` 在 :137、:141
- 死碼：:62、64、68
- 升級注意：Android 13+（API 33）的 `Permission.storage` 一律回報拒絕。計畫要說清楚匯出改用什麼方式，例如 SAF 或 file_picker 的 `saveFile`／`getDirectoryPath`，並決定 Manifest 的 `MANAGE_EXTERNAL_STORAGE` 要不要保留（上架審查會檢查這個權限）。
- 驗收：要在 Android 13+ 的實機或模擬器上實際匯出成功，不能只看建置通過。

## file_picker ^5.2.5
- 實際有用到：`FilePicker.platform.pickFiles()` 在 SqfliteBackup.dart:166；`result.files.single.path` 在 :169
- 死碼：:101、104
- 升級注意：`path` 改成可為 null（`String?`），要處理 null。**R1**（匯入時直接覆蓋開著的 DB）建議一併在計畫裡處理：匯入前先 close、匯入後重新開啟。

## hidden_drawer_menu ^3.0.1
- `HiddenDrawerMenu(initPositionSelected: 2, screens:, backgroundColorMenu: Colors.cyan, slidePercent: 30)`：MyDrawer.dart:139-144
- 5 個 `ScreenHiddenDrawer(ItemHiddenMenu(name, colorLineSelected, baseStyle, selectedStyle, onTap), screen)`：
  - ItemHiddenMenu 在 :51、67、83、99、114
  - screen 在 :61、77、93、109、124
- MyDrawer.dart:146-166 是註解掉的舊參數，不用管。
- 升級注意：要查新版 `ItemHiddenMenu`／`HiddenDrawerMenu` 的參數有沒有改名或移除（未確認）。
- 驗收：5 個選單名稱和順序不變，預設停在「會員紅利使用」（index 2）。

## nice_buttons ^0.0.2
- 共 25 個 `NiceButtons(`：
  - SettingDB 10、SearchCustomer 6、UsePoint 5、AddCustomer 2、SearchHistoryData 2
- 都是 `onTap: (finish) {...}`，沒有任何一處呼叫 `finish()`。
- 有指定參數的只有 `height`、`borderRadius`，各 1 處，在 UsePoint／SearchCustomer。
- 升級注意：這個套件只有 0.0.x 版，要確認有沒有支援 null-safety 的版本；沒有的話要換掉（例如改成 Material `ElevatedButton`）。換掉的話，25 處都要逐一確認 onTap 的行為不變。

## flutter_staggered_grid_view ^0.6.2
- 只有 import（SearchCustomer.dart:7、UsePoint.dart:3），沒有實際用到。建議直接移除，不用升級。

## 其他
- flutter_launcher_icons 放錯段落，應該移到 dev_dependencies。
- intl 沒有直接被 import，`flutter_localizations` 會用到，要保留並配合 Flutter 版本。
- test/widget_test.dart 是範本測試，已經失效（R12）。升級完成至少要能跑 `flutter analyze` 無錯誤，並換成有效的 smoke test。

---

# 依使用者決策（看板 #99）更新的驗收重點

各項依「工單 → 驗收時要看的證據」排列。

## Q2：歷程時間一律記台灣時間，與手機時區無關 → W-7（S2）、W-8（S3）
- 正確寫法：`DateTime.now().toUtc().add(const Duration(hours: 8))`，再用 `DateFormat('yyyy-MM-dd HH:mm:ss')` 格式化。台灣沒有夏令時間，固定加 8 小時就成立。
- **退回條件**：
  - 用了 `DateTime.now()`（本地時間）再加 8，等於沿用舊的錯誤。
  - 沒有先轉成 UTC。
  - 繼續保留 jiffy。
- 可測性：時間計算要能注入「現在時間」，例如抽成 `String twTimestamp(DateTime utcNow)`。
- W-8 至少要有一個測試：輸入 `DateTime.utc(2026,1,1,20,0,0)`，輸出要是 `2026-01-02 04:00:00`（跨日的情況）。只驗格式的正規式不夠。
- 舊紀錄不回溯修正：S2 不能有任何 UPDATE HISTORYINFO 的程式碼。

## Q3：保留全檔案存取，寫到 Download；permission_handler 升級保留 → W-10（S5）、W-9（Manifest）
- 現況的缺陷（S5 必須修正）：
  - 路徑是相對路徑 `storage/emulated/0/Download`（`lib/SqfliteBackup.dart:130`），要改成絕對路徑 `/storage/emulated/0/Download`，或用 path_provider／platform 取得的路徑。
  - 權限被拒時仍然執行 copy（`:133-150`）。要改成：被拒就停止，並 toast 提示失敗。
  - 沒有 try/catch，toast 永遠顯示「匯出成功」（`:151`）。
- Android 11 以上必須請求 `Permission.manageExternalStorage`（會跳到系統設定頁）。只請求 `Permission.storage` 的話，在 API 33 以上一律是拒絕。
  - **退回條件**：只請求 `Permission.storage`。
  - 低於 API 30 的情況要怎麼處理，請寫清楚。
- Manifest 要保留 MANAGE_EXTERNAL_STORAGE。`requestLegacyExternalStorage` 在 API 30 以上沒有作用，留著不影響，但不能當成解法。
- 驗收證據（模擬器 API 33 以上）：
  1. 第一次匯出：跳出全檔案存取設定頁 → 開啟權限 → 匯出成功 → 用 `adb shell ls -l /sdcard/Download/` 看到兩個 .db 檔，大小大於 0。
  2. 拒絕權限：顯示失敗 toast，不會 crash，也不會顯示「匯出成功」。
  3. 匯出前要 close 或 checkpoint；S6(c) 驗證最後一筆資料有包含在匯出檔裡。
- 風險提醒（已知，不阻擋）：上架 Google Play 時，MANAGE_EXTERNAL_STORAGE 需要通過審查。使用者已知情並選擇保留。

## Q4：匯入前 close、匯入後 reopen → W-10
- importDB 的順序必須是：close → copy → reopen（呼叫 `vInitDB`）。畫面要能立刻查到匯入的資料，不能重啟 App。
- 使用者取消選檔（result 為 null）或 `path` 為 null 時：不能 close 之後就不 reopen。
  - **退回條件**：取消後 DB 維持關閉，後續操作全部失敗。
- copy 失敗時也要 reopen（用 try/finally）。

## Q1：iOS 也要能建置（`flutter build ios --no-codesign`）→ W-9（S4）
- 現況：`ios/` 沒有 Podfile，部署目標是 11.0（`ios/Runner.xcodeproj/project.pbxproj:275,352,401`）。新版 plugin 需要更高的 iOS 最低版本，S4 要升（以 build 錯誤訊息或範本為準），並產生 Podfile。
- permission_handler 在 iOS 上需要在 Podfile 用 `PERMISSION_*` 巨集關閉沒用到的權限，否則上架審查會因為缺少用途說明被拒（這次不上架，屬於建議）。
- **需要 Manager 決定的缺口**：exportDB 寫死的是 Android 路徑，Q3 也是 Android 專屬的做法。iOS 上執行匯出會因為路徑不存在而丟出例外。Q1 只要求「能建置」，iOS 上的執行行為沒有定義。
  - 最低要求：iOS 上要用 `Platform.isAndroid` 擋住，或給明確提示，不能 crash。
- 驗收證據：`flutter build ios --no-codesign` 的 exit 0 log；確認 Podfile、`IPHONEOS_DEPLOYMENT_TARGET` 的改動。iOS 的執行行為列為「未驗證」（除非有用模擬器跑過）。

## Q6：用 sqflite_common_ffi 做 DB 測試 → W-8
- 測試要用記憶體 DB（`inMemoryDatabasePath`），不能碰到真實路徑。
- 一定要包含的測試：
  - CUSTOMERINFO 的新增、查詢、更新、刪除
  - HISTORYINFO 新增
  - 上面 Q2 的台灣時間測試
- 名字含 `'` 時的查詢行為（R4）：
  - 如果 S2 有修 R4，就要有測試。
  - 如果沒修，就要記錄「預期會失敗」，不能偷偷略過。

---

# Q2 回溯修正設計（#120）的審查意見與 W-7 驗收重點

## 前提查證
- 歷程表和 +8h 是在同一個 commit 加入的（`c7698b6`，2021-03-18，`git log -S`）。這表示所有舊歷程都是「本地時間＋8h」，「一律減 8 小時」這個前提成立。
- 這只對「從 repo 建出的版本」成立；實際發出去的 APK 是否都來自這些 commit，無法查證。

## 設計缺陷（建議 Manager 實作前修正）

**D-a｜備份失敗後「下次再試」會把新紀錄也減 8 小時**
- 失敗情境：
  1. 第一次開啟時，備份失敗（例如空間不足），所以沒有修正。
  2. 使用者繼續使用，新版寫入了正確的台灣時間紀錄。
  3. 下次開啟時備份成功，執行 `UPDATE ... WHERE` 時沒有界線，新紀錄也被減 8 小時，資料就錯了。
- 修正：第一次開啟時，先在標記表寫入 `cutoff = MAX(SerialNumber)`，狀態設為 pending。修正只套用 `SerialNumber <= cutoff`，完成後再寫入 done。匯入舊備份後 reopen 時也照同樣流程。

**D-b｜回溯修正必須在任何歷程寫入之前完成**
- 修正流程要放在 `vInitDB` 裡，並且確實 await 完成。R3 的 await 要涵蓋這一段。
- 否則開啟 App 後立刻新增紀錄，可能發生在修正之前或修正途中。只要 D-a 的 cutoff 有做，這個風險就小很多。

**D-c｜複製已開啟的 DB 檔做備份**
- 要先查標記表就得先開 DB，再對開著的檔案做 `File.copy`，可能漏掉 -wal／-journal 裡的資料（WAL 是否啟用仍未查證）。
- 修正：查完標記後先 close，複製 .db（如果有 -wal、-shm 也一起複製），再 reopen 執行修正。或在開 DB 前先複製一份（新版只多一張表，備份多一點也沒關係）。

**D-d｜全新安裝**
- `onCreate` 時要直接寫入「done、cutoff=0」，避免全新的 DB 進入 pending 流程。不加不會出錯，但能讓狀態更清楚，也更好測。

## W-7、W-8、W-10 驗收時要看的證據
- 標記表的 schema，以及第 2 節約束改成「只允許新增這張表」的計畫 diff。
- `HISTORYINFO` 欄位不變，`version: 1` 不變。
- UPDATE 與寫入標記放在同一個 transaction 裡，並且有 `SerialNumber <= cutoff` 的條件（依 D-a）。
- 備份檔名是 `HistoryInfo.db.bak-before-tz-<yyyyMMddHHmmss>`，放在同一個目錄；備份失敗就不修正。
- W-8 的測試除了 #120 第 6 點的項目，另外要加：
  - 「備份失敗 → 新增紀錄 → 再開啟」時，新紀錄不會被減 8 小時。
  - 全新 DB 不會進入修正流程。

---

# W-10 追加：iPad 也要支援匯出／匯入（#175，取代 #107）

## API 查證（pub-cache file_picker 13.4.0 `lib/src/file_picker.dart:200-249`）
- `FilePicker.saveFile({required String fileName, required Uint8List bytes, ...})` 回傳 `Future<Uri?>`，使用者取消時回傳 `null`。
- **bytes 是必填**：iOS 匯出的順序必須是 close DB → `File.readAsBytes()` → reopen → `saveFile(bytes:)`。不能在 DB 開著時讀 bytes（理由同 D-c）。
- 匯入：`FilePicker.pickFile()` 回傳 `PlatformFile?`。iOS 拿到的路徑是 App 暫存區裡的複本，`path` 可能為 null，要處理。

## 驗收重點（退回條件標 ✗）
- ✗ iOS 匯出仍走 Android 的 Download 路徑，或在 iOS 申請 storage 權限。
- ✗ 使用者取消「儲存到檔案」或取消選檔後，DB 維持關閉（後續查詢、新增全部失敗）。
- ✗ 讀 bytes 或 copy 失敗後沒有 reopen（必須用 try/finally）。
- 匯出成功或失敗的 toast 要依實際結果顯示：`saveFile` 回傳 null 時不能顯示「匯出成功」。
- 匯入 HistoryInfo.db 之後 reopen 會跑回溯修正（vInitDB 的流程，W-8 已測），iPad 上也一樣。
- `Platform.isAndroid`／`Platform.isIOS` 分流後，Android 維持 Q3：manageExternalStorage，寫到 Download。

## iPad 模擬器要附的證據
1. 匯出 → 「儲存到檔案」對話框 → 存到「我的 iPad」→ 在「檔案」App 看得到兩個 .db，或附 simctl 讀到的檔案大小。
2. 匯出時按取消：沒有 crash，不顯示「匯出成功」，接著新增一筆會員能成功。
3. 匯入時按取消：同上，DB 仍可正常使用。
4. 刪全部 → 匯入剛才匯出的檔 → 資料回來（S6(c) 的完整性，會員和歷程兩個 DB 都要驗）。
5. 直向和橫向的截圖（#169）。
