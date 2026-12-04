# 規格：郵遞區號欄（3 碼帶入縣市區）

- 狀態：**已實作**（W-21＋W-22 `f324e82`、W-23 `8df4d7f`）。本文件由 W-24 從計畫 `docs/plans/zipcode-address.md` §3.3 整理而成，行為以本文件為準。
- 範圍：只有層級一，也就是 3 碼帶入縣市區。層級二（6 碼查路名）使用者決定不做（看板 #789）。
- 行號對應 main `8df4d7f`。程式改了要一併更新行號。
- 適用畫面：新增會員（`lib/AddCustomer.dart`）、修改會員資料（`lib/SearchCustomer.dart`）。兩頁共用 `lib/ZipcodeField.dart`，規則只寫在這一處。

## 1. 版面與欄位

| 規則 | 程式位置 |
| --- | --- |
| 地址列是「郵遞區號（flex 4）＋地址（flex 8）」，郵遞區號在前。用 4:8 而不用 3:9，是因為 3:9 在直向、1.3 倍字體時「郵遞區號」label 會被截斷。 | `lib/AddCustomer.dart:168-184`、`lib/SearchCustomer.dart:335-358`；檢查在 `test/layout_test.dart:80-91` |
| 郵遞區號欄用 `AppField`，label「郵遞區號」，hint「3 碼」，數字鍵盤，`maxLength: 6`，只收數字，鍵盤動作鍵是「完成」。 | `lib/ZipcodeField.dart:170-182` |
| 只收數字、最多 6 碼由輸入過濾器保證。`AppField` 為此加了 `digitsOnly`、`focusNode`、`errorText`、`textInputAction`、`onFieldSubmitted` 五個選填參數，既有呼叫端行為不變。 | `lib/AppTheme.dart:196-201`、`lib/AppTheme.dart:213-216` |
| `maxLength` 是 6 而不是 3：客人常報 6 碼，店員照打時前 3 碼一樣會帶入（Manager #819）。 | `lib/ZipcodeField.dart:175` |
| 欄位順序為 ID、姓名、紅利、區碼、市話、手機、郵遞區號、地址。測試用 index 找欄位。 | `test/zipcode_test.dart:34` |

## 2. 觸發規則

| # | 規則 | 程式位置 |
| --- | --- | --- |
| T1 | 只有使用者輸入會觸發，也就是欄位的 `onChanged`。程式設定 `controller.text`（帶入地址、反查填碼、換會員）不會觸發 `onChanged`，因此郵遞區號欄和地址欄不會互相觸發成迴圈。 | `onChanged` 在 `lib/ZipcodeField.dart:181`；程式設定的位置在 `lib/ZipcodeField.dart:110`、`lib/ZipcodeField.dart:116`、`lib/ZipcodeField.dart:130` |
| T2 | 只在長度**增加到 3** 時處理。刪字一律不觸發，地址不變；從 6 碼刪回 3 碼也不會重新帶入。 | `lib/ZipcodeField.dart:53-60` |
| T2a | 3 碼已打滿時，選取其中一位直接改掉（長度仍是 3），**不會**重新帶入。這是刻意的：長度沒有增加，就不覆寫使用者可能改過的地址。要重新帶入，刪到 2 碼再打回 3 碼，或按郵遞區號欄的清除鈕後重打。 | 同上，`bGrew` 判斷在 `lib/ZipcodeField.dart:54`、`lib/ZipcodeField.dart:60` |
| T3 | 6 碼只用前 3 碼：打到第 3 碼時依 3 碼處理，之後打第 4～6 碼不做任何事。一次貼上 6 碼（長度從 0 跳到 6）**不會**帶入縣市區；店內平板手打不會發生，已用 `shortcut:` 註記升級方式。 | `lib/ZipcodeField.dart:58-60` |
| T4 | 錯誤文字和待選區狀態在下一次輸入（`onChanged`）時清掉。 | `lib/ZipcodeField.dart:56-57` |

計畫 §3.3 原本的 T3 寫「貼上 6 碼走 6 碼流程」，那是層級二的設計；層級二不做，以本表為準。

## 3. 長度增加到 3 時

| 情況 | 行為 | 程式位置 |
| --- | --- | --- |
| 只對應一區 | 立即依 R1 帶入縣市區，游標移到地址最後。 | `lib/ZipcodeField.dart:64-65`、`lib/ZipcodeField.dart:128-132` |
| 對應多區（300 對新竹市 3 區、600 對嘉義市 2 區） | 不立即跳選單，設為「待選區」。 | `lib/ZipcodeField.dart:66-67` |
| 查無此碼（例如 999、000） | 欄位下方顯示「查無此郵遞區號」，不改地址。 | `lib/ZipcodeField.dart:62-63`、顯示在 `lib/ZipcodeField.dart:168-178` |

**待選區**：
- 欄位失焦，或按鍵盤的完成鍵時，只有「待選區、長度仍是 3」才跳出選區對話框。跳過一次就清掉狀態，所以選過區之後再失焦不會重複跳。
  - 程式位置：判斷在 `lib/ZipcodeField.dart:71-75`；失焦在 `lib/ZipcodeField.dart:155-157`；完成鍵在 `lib/ZipcodeField.dart:179-180`。
- 對話框標題「郵遞區號 `<碼>` 請選擇行政區」，列出各區和「取消」。選了就依 R1 帶入；取消不改地址。
  - 程式位置：`lib/ZipcodeField.dart:76-102`。
- 長度離開 3 就清掉待選區（T4），因此繼續打到 6 碼不會跳；從 6 碼刪回 `300` 因為 T2 不觸發，也不會跳。

## 4. 帶入縣市區（R1）

把地址拆成「開頭可辨識的縣市區 P」和「其餘 R」，帶入新的縣市區 D 時改成 D＋R：
- 地址空白：結果就是 D。
- 開頭已有縣市區：只換 P，保留路名和門牌。
- 開頭沒有可辨識的縣市區：把 D 加在最前面。
- 開頭只打了和 D 同一個縣市（例如「臺北市和平東路」帶入「臺北市大安區」）：換掉那個縣市，不會變成「臺北市大安區臺北市…」。

程式位置：`lib/ZipcodeField.dart:28-38`。

## 5. 地址反查 3 碼

| 規則 | 程式位置 |
| --- | --- |
| 使用者在地址欄輸入時，如果郵遞區號欄是空的，而且地址開頭比對得到縣市區，就填入 3 碼。300、600 這種多區的碼也照樣填入。 | `lib/ZipcodeField.dart:105-112`；掛在 `lib/AddCustomer.dart:179`、`lib/SearchCustomer.dart:347` |
| 用最長前綴比對：「新竹縣竹北市」是 302，不會被「新竹市」誤配；「臺北市大安區」106 和「臺中市大安區」439 不會混淆。 | `lib/ZipcodeField.dart:10-14`、`lib/ZipcodeField.dart:20-26` |
| 比對時把「台」當成「臺」，只用於比對，不改寫使用者打的字。 | `lib/ZipcodeField.dart:16-17` |
| 郵遞區號欄已有值時不覆寫。 | `lib/ZipcodeField.dart:107` |
| 使用者手動清空郵遞區號欄後再打地址，會被自動填回。這是刻意的行為。 | 同上 |

## 6. 清除與換會員

| 動作 | 行為 | 程式位置 |
| --- | --- | --- |
| 郵遞區號欄的清除鈕 | 清空郵遞區號、錯誤文字、記住的長度和待選區（`vReset`）。 | `lib/ZipcodeField.dart:114-120`、`lib/ZipcodeField.dart:182` |
| 地址欄的清除鈕（W-22） | 同樣呼叫 `vReset`，不會留著舊碼；之後再打地址會重新反查。 | `lib/AddCustomer.dart:180`、`lib/SearchCustomer.dart:354` |
| 「清除資料欄位」（`vInitial`） | 兩頁都呼叫 `vReset`。 | `lib/AddCustomer.dart:51`、`lib/SearchCustomer.dart:116` |
| 修改會員頁點選會員卡片（`vSetInfoToCol`） | 先清空，再由新會員的地址反查 3 碼，不會留著上一位會員的碼。地址沒有可辨識的縣市區時，郵遞區號是空的。 | `lib/SearchCustomer.dart:141`、`lib/ZipcodeField.dart:122-126` |
| 修改會員頁的即時模糊查詢 | 只掛在地址欄的 `onChanged`。依 T1，帶入地址、反查填碼、換會員都不會引發查詢。 | `lib/SearchCustomer.dart:346-353` |

## 7. 資料與儲存

| 規則 | 程式位置 |
| --- | --- |
| 對照表是 Dart 常數 `zip3Districts`：3 碼 → 行政區全名清單，368 個 3 碼、371 個行政區。查詢用 `listDistrictsOf`，查無此碼回傳空清單。 | `lib/ZipcodeData.dart:8`、`lib/ZipcodeField.dart:7-8` |
| 郵遞區號**不存進 DB**，只當輸入輔助（使用者 Q2）。地址仍然只存 `ADDRESS`；DB schema、DB version、匯出匯入格式都沒有變。打開舊會員時，郵遞區號由地址反查。 | 存檔只有地址欄的 `onSaved`：`lib/AddCustomer.dart:181`、`lib/SearchCustomer.dart:355` |

## 8. 資料來源與顯名聲明

- 來源：中華郵政股份有限公司「3碼郵遞區號與行政區中心點經緯度對照表」，政府資料開放平臺資料集 25489，檔案 `1050812_行政區經緯度(toPost).xml`。
- 授權：政府資料開放授權條款第 1 版（OGDL）。條款第 (二) 款規定要依附件格式做顯名聲明，否則視為自始未取得授權。
- App 只裝在店內平板（使用者 Q3），資料內建在 App 裡。聲明放在「資料庫設定」頁最下方的「資料來源」區塊。

| 規則 | 程式位置 |
| --- | --- |
| 聲明文字：資料名稱與版本，加上 OGDL 原文與網址。 | `lib/SettingDB.dart:8-13` |
| 「資料來源」區塊 | `lib/SettingDB.dart:111-120` |
| 產生的資料檔檔頭註明來源、下載日期和授權。 | `lib/ZipcodeData.dart:1-5` |

## 9. 更新對照表

官方發布新版時：
1. 從資料集 25489 下載新的 XML。
2. 執行 `python3 tools/zipcode/gen_zip3.py <下載的 xml> > lib/ZipcodeData.dart`。`lib/ZipcodeData.dart` 不要手改。
   - 腳本只用 Python 標準函式庫。
   - 少於 360 列，或行政區名格式不符（前 3 字不是「某某縣」或「某某市」）時，腳本會停下，不寫出資料（`tools/zipcode/gen_zip3.py:17-19`）。
   - 腳本裡的下載日期是寫死的（`tools/zipcode/gen_zip3.py:27`），要改成實際下載日期。
3. 版本號變了，就更新 `lib/SettingDB.dart:10` 聲明裡的資料名稱與版本。
4. 跑 `flutter test test/zipcode_test.dart`。第一個測試寫死了 368 碼、371 區（`test/zipcode_test.dart:69`），筆數變了要跟著改。

## 10. 測試對照

| 規則 | 測試 |
| --- | --- |
| 對照表筆數、每區反查得回自己的碼 | `test/zipcode_test.dart:69` |
| 一碼多區、離島（817、819）、查無此碼 | `test/zipcode_test.dart:81` |
| 最長前綴、同名區、台／臺（§5） | `test/zipcode_test.dart:90` |
| R1 的各種情況（§4） | `test/zipcode_test.dart:100` |
| 單區帶入；已有門牌只換前綴 | `test/zipcode_test.dart:119` |
| 待選區：失焦才跳、選區帶入、不重複跳 | `test/zipcode_test.dart:135` |
| 完成鍵跳選單；取消不改地址 | `test/zipcode_test.dart:152` |
| 打到 6 碼、從 6 碼刪回 300 都不跳（T3、T4） | `test/zipcode_test.dart:165` |
| 刪字不觸發（T2） | `test/zipcode_test.dart:178` |
| 查無此碼與錯誤文字清除 | `test/zipcode_test.dart:197` |
| 地址反查（§5） | `test/zipcode_test.dart:209` |
| 郵遞區號欄清除鈕 | `test/zipcode_test.dart:226` |
| 地址欄清除鈕（W-22） | `test/zipcode_test.dart:245` |
| `vInitial` | `test/zipcode_test.dart:259` |
| 換會員；不觸發即時模糊查詢 | `test/zipcode_test.dart:274` |
| 顯名聲明 | `test/zipcode_test.dart:303` |
| 1.3 倍字體不溢出、label 不截斷 | `test/layout_test.dart:80-91` |

widget 測試在兩頁各跑一組（`test/zipcode_test.dart:55` 的 `_testPage`）。

## 11. 已知限制

- 一次貼上 6 碼不會帶入縣市區（§2 T3）。
- 只做 3 碼對縣市區；6 碼查路名、由完整地址反查 6 碼都不做。
- 對照表是 2016 年版。W-20 查證時和 2014-12-25 啟用的 3 碼一覽表一致，3 碼至今沒有變動。之後有沒有新版，要靠人工追蹤資料集 25489。
