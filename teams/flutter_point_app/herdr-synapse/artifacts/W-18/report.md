# W-18 報告：Dependabot 安全提示調查（唯讀）

- 調查時間：2026-12-01
- 對象：`st7833232/flutter_point_app`，`main`（HEAD `e5f522a`）
- 範圍：只讀取與寫報告，沒有修改程式、相依或提交。

## 結論

**目前沒有任何未處理的警示，不需要處置。**

- Dependabot 在這個 repo 的歷史上只有 2 則警示，都是 `archive` 套件的漏洞。
- 這兩則在 2026-11-30 02:53 UTC（台灣時間 10:53）被 GitHub 自動標成 `fixed`。原因是當天的 `1d2b8a0`（升級 Flutter 3.47／Dart 3）把 `archive` 從 3.3.5 升到 4.7.1。
- `archive` 只是開發工具 `flutter_launcher_icons`（用來產生 App 圖示）的間接相依，不會打包進 App，App 的程式也沒有用到。所以即使在修正之前，App 本身也不會受到影響。
- 交叉檢查：用 GitHub Advisory Database 查 `pubspec.lock` 裡全部 89 個 hosted 套件的現行版本，結果是 0 則。`flutter pub get` 也沒有 security advisory 提示。

如果推送時 GitHub 曾提示有漏洞，最可能是 11-30 早上推送 `1d2b8a0` 以前的版本時，那 2 則還沒關閉。如果之後推送 `e06e43e`、`e5f522a` 時仍看到提示，可能是 GitHub 那邊的延遲；用下面的 `gh api` 指令查，目前未處理的警示是 0 則。

## 警示明細

| # | 套件 | 嚴重度 | 受影響版本 | 修正版本 | 識別碼 | 摘要 | 狀態 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | archive（pub） | high | <= 3.3.7 | 3.3.8 | GHSA-9v85-q87q-g4vg／CVE-2023-39139 | Path traversal in Archive | fixed（2026-11-30T02:53:52Z） |
| 2 | archive（pub） | high | <= 3.3.7 | 3.3.8 | GHSA-r285-q736-9v95／CVE-2023-39137 | Filename spoofing in archive | fixed（2026-11-30T02:53:52Z） |

- 兩則都建立於 2023-08-31，manifest 是 `pubspec.lock`。GitHub 標的 scope 是 `runtime`，那是因為 pubspec.lock 沒有區分開發和執行；實際上只在開發工具裡用到，見下一節。
- 升級前後的版本：
  - `0ba5b57`（2023-01-28）是 3.3.5，在受影響範圍內。
  - `1d2b8a0`（2026-11-30）起是 4.7.1，已經修正。

## 有沒有實際用到受影響的程式

- 相依路徑：`flutter_launcher_icons 0.14.4`（`dev_dependencies`，lock 標為 "direct dev"）→ `image 4.13.1` → `archive 4.7.1`。
- 只有在手動執行 `dart run flutter_launcher_icons` 產生圖示時，才會用到 `archive`。它不會被編進 APK 或 IPA。
- `lib/`、`test/` 都沒有 `import 'package:archive'` 或 `package:image`（grep 結果為 0）。
- 漏洞的條件是解開惡意的 zip 或 tar，用到的是 `archive` 的解壓 API。這個 App 沒有任何解壓檔案的功能：DB 匯入是直接複製 sqlite 檔，見 `lib/SqfliteBackup.dart`。
- **結論：即使在修正前，App 執行時也沒有受影響的程式路徑。**

## 建議處置

| 項目 | 建議 | 預估影響 |
| --- | --- | --- |
| 警示 #1、#2 | 不用處置，已經 fixed | 無 |
| 防止退回舊版 | 保留目前的 `pubspec.lock`（archive 4.7.1）；之後換 Flutter 版本或升級 `flutter_launcher_icons` 時，再用下面的 `gh api` 指令確認一次 | 無 |
| 其他可升級的套件（非安全性問題） | `flutter pub outdated` 顯示可以小幅升級，例如 file_picker 13.4.1、fluttertoast 10.0.3，都不是安全性修正。要升級另外開工單，升級後重跑測試和實機驗證 | 低；目前不建議為了這次調查而升級 |

## 原始輸出（本資料夾）

- `gh-dependabot-alerts.json`：`gh api --paginate repos/st7833232/flutter_point_app/dependabot/alerts?per_page=100` 的完整回應，共 2 則。
  - 另外用 `?state=open` 查，結果是 0 則。
- `gh-advisories-affecting-locked.json`：`gh api /advisories ecosystem=pub affects=<89 個套件@版本>`，結果是 `[]`。
  - 驗證查詢有效：用 `affects=archive@3.3.5` 查，會回傳 2 則。
- `locked-packages.txt`：從 `pubspec.lock` 取出的 89 個 hosted 套件和版本。
- `pub-deps-tree.txt`：`flutter pub deps --style=tree`，從這裡看得出 archive 的相依路徑。
- `pub-outdated.txt`／`pub-outdated.json`：`flutter pub outdated`。
- `pub-get.txt`：`flutter pub get`，沒有 advisory 提示。

## 限制

- Dependabot 只掃它支援的 manifest。這個 repo 的 Android Gradle 相依沒有 lockfile，Dependabot 可能掃不完整，這次沒有另外檢查 Gradle 和 CocoaPods 的相依。
- Advisory DB 的交叉檢查只涵蓋 pub 生態系，而且只查 GitHub 收錄的 advisory。
