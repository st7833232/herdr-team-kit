# 提交前整體檢查（W-6～W-9 累積改動；W-10 仍在進行，SqfliteBackup.dart 不判定）

檢查時間：#217 之後。唯讀，只用 git status、diff、check-ignore。

## 1. 不該進版控的檔案：沒有混入 ✓
- build/、.dart_tool/、android/.kotlin/、android/.gradle/、android/local.properties、ios/Flutter/Generated.xcconfig、ios/Flutter/ephemeral、.flutter-plugins-dependencies：都已被 gitignore 排除。
- `git ls-files` 裡沒有任何 build 產物或 APK。
- `.gitignore` 新增了 `.build/`、`.swiftpm/`，`android/.gitignore` 新增了 `.kotlin/`。

## 2. 換行符、BOM、檔案權限 ✓
- 26 個修改檔、4 個新檔都沒有 CRLF，HEAD 原本也沒有，前後一致。
- 沒有 BOM。
- 沒有權限位元的變更（唯一的 mode 訊息是刪除 100755 的 test/widget_test.dart）。

## 3. 提交範圍建議（給 Manager 問使用者時用）
**應該提交**（27 個追蹤檔加 4 個新檔）：
- `.gitignore`、`android/**`（9 個）、`ios/**`（5 個）、`lib/*.dart`（9 個）、`pubspec.yaml`、`pubspec.lock`
- 刪除 `test/widget_test.dart`
- 新增 `analysis_options.yaml`、`test/data_db_test.dart`、`docs/plans/plugin-upgrade-null-safety.md`、`docs/analysis/as-is-baseline.md`

**不可以提交**（目前都**沒有**被 gitignore 排除，用 `git add -A` 或 `git add .` 會被一起加進去）：
- `CLAUDE.local.md`：使用者私人的設定，依慣例不進版控。
- `AGENTS.override.md`：本機的設定覆寫。
- `.herdr-synapse/`：團隊看板和 artifacts（含截圖、log）。

→ 提交時要**逐一列出路徑** `git add <路徑>`，或先由使用者決定要不要把這 3 個加進 `.gitignore`（這屬於改專案設定，需要使用者同意）。

## 4. 計畫文件與實際狀態不一致（需要 claude-dev 補上）
| 位置 | 問題 |
|---|---|
| `docs/plans/plugin-upgrade-null-safety.md:4` 狀態列 | 只寫「執行中」和工單對照，沒有寫 S1–S4 已核准（W-6～W-9 都是 work review approved） |
| 第 7 節 S6 | 沒有對應的工單：S5=W-10，S6 的回歸與資料相容由誰、在哪張單驗收沒有寫（W-10 的截圖看起來同時在做 S6） |
| 9.1 使用者決策 | 缺 #197：使用者已接受 minSdk 24（Android 7.0 以上）和 iPadOS 15 以上。第 4 節 `:100` 只寫了影響，沒寫「使用者已接受」 |
| 9.1 的 Q4 | 缺 #202 的補充：匯入前確認來源檔有對應的表（P1），以及覆蓋後刪除 -wal、-shm、-journal（P2） |
| 第 11 節 | W-6～W-9 的審查結果沒有登錄（W-5 有） |

## 5. 提交前還沒完成的事
- W-10（S5）與 S6 回歸還沒送審；SqfliteBackup.dart 還會再改。
- 使用者待辦：Q7（`android/key.properties` 含密碼，已經在版控裡）、Q8（release 簽章與覆蓋升級）。
  - Q7 和這次提交無關，但這次提交**不應該**動到 key.properties（目前也沒動 ✓）。
