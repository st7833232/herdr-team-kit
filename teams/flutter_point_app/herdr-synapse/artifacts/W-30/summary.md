# W-30 摘要：`android/key.properties` 移出版控方案（只寫文件）

- 只新增 `docs/analysis/signing-secrets.md`，沒有提交。
- 沒有改 `key.properties`、`build.gradle`、`.gitignore`，也沒有執行 `git rm` 或 `filter-repo`。

## 文件內容
- **現況**
  - 只有 `0ba5b57`（2023-01-28）新增過這個檔，之後沒改過，`0ba5b57` 之後的 8 個 commit 都含有它。
  - 已在 `origin/main`、`origin/Backup` 上。origin 是 GitHub 私人庫，沒有 fork。
  - `android/.gitignore:11` 從第一個 commit 起就有 `key.properties`，這個檔是繞過 ignore 加進去的。
  - 歷史裡從來沒有 `.jks` 或 `.keystore` 檔。
  - `build.gradle:7-15`、`:39-57`、`:71-75` 的讀取邏輯：沒有 `key.properties` 也能建置 debug，release 會明確失敗。
- **風險**：密碼外洩為中，被拿來簽假 App 為低（還需要 `key1.jks`），另外 keystore 只有一份是高風險。
- **三個方案的影響**：都有寫到店內平板能不能覆蓋安裝，以及對 `C:/KeyStore/key1.jks` 的影響。
  - A：只移出版控，加範例檔。重點是 Windows 電腦 pull 時，Git 會刪掉那邊的 `key.properties`，要先備份。
  - B：A 加上用 `keytool` 換密碼，簽章不變，平板照常覆蓋安裝。要先備份 `key1.jks`，並分 JKS／PKCS12 兩種格式說明。文件也警告不要換新的 key：換 key 就得先解除安裝，會刪掉平板上的會員資料。
  - C：改寫歷史。8 個 commit 的 hash 全部會變、要 force push，效益很小。
- **建議**：做 A，加做 B（要使用者在 Windows 電腦上做），不做 C。另外要把 keystore 備份到電腦以外的地方。

## 驗證
- 只看鍵名和 commit 紀錄，沒有讀出密碼值。
- 用腳本比對 `key.properties` 的 `storePassword`、`keyPassword`、`keyAlias` 三個值，都**沒有**出現在文件裡（腳本不印出值）。
- `git check-ignore -v --no-index android/key.properties` 對到 `android/.gitignore:11`。
- `gh repo view`：PRIVATE，不是 fork，fork 數 0。

## 未驗證
- `key1.jks` 的格式。
- 方案 B 換密碼後實際覆蓋安裝。
- Windows 那份 clone 的狀態。
- 以上都要在 Windows 電腦上由使用者處理。
