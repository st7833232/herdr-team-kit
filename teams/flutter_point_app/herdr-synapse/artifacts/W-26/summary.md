# W-26 摘要：main 基線驗證（analyze＋test）

- 範圍：只驗證，沒有改程式。分支 main，HEAD `56ff3e7`，工作區乾淨。
- 環境：Flutter 3.47.9（stable）、Dart 3.13.7，見 `version.txt`。

## flutter analyze（`analyze.txt`）
- 共 99 項：error 0、warning 5、info 94。
- 結束碼是 1：`flutter analyze` 預設把 info 也當成失敗，不是有 error。
- 5 個 warning 都是 `unnecessary_null_comparison`，都是舊有的寫法，不在郵遞區號的程式裡：
  - `lib/SearchCustomer.dart:128`、`lib/SearchCustomer.dart:415`
  - `lib/SearchHistoryData.dart:199`、`lib/SearchHistoryData.dart:249`
  - `lib/UsePoint.dart:53`
- 去掉行號後和 W-23（`8df4d7f`）的 analyze 輸出逐項比對，完全相同，沒有新增也沒有消失。

## flutter test（`test.txt`）
- 88 個全部通過（結束碼 0），和上次相同。

## 結論
基線和上次一致：0 error，88 個測試全部通過。沒有失敗，所以不用判斷根因。

## 未驗證
- 這張工單只跑 analyze 和單元／widget 測試，沒有建置 APK 或 iOS，也沒有在模擬器或實機上測。
