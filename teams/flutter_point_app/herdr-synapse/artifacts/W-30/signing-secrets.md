# 分析：`android/key.properties` 移出版控

- 工單：W-30（只寫文件，不執行任何方案）
- 日期：2026-12-08
- 依據：main `56ff3e7`，查證時已執行 `git fetch origin`。
- 查證方法：只看鍵名、commit 紀錄和 blob 的異同，**沒有讀出或記錄任何密碼值**。本文件不含密碼、別名的值，也不含 keystore 內容。

## 1. 現況

### 1.1 檔案內容（只列鍵名）

`android/key.properties` 有 4 個鍵：
- `storePassword`：密碼，**機密**。
- `keyPassword`：密碼，**機密**。
- `keyAlias`：不是密碼，本文件也不列出它的值。
- `storeFile`：值是 `C:/KeyStore/key1.jks`。這是 Windows 電腦上的路徑，不是機密。

keystore 本身（`key1.jks`）**從來沒有進過版控**：`git log --all -- '*.jks' '*.keystore'` 沒有任何結果。它只存在原本那台 Windows 電腦的 `C:/KeyStore/`。

### 1.2 什麼時候進版控、在哪些 commit

| 項目 | 結果 | 查法 |
| --- | --- | --- |
| 第一次加入 | `0ba5b57`（2023-01-28，「新增 資料庫備份還原功能」），狀態是 A（新增） | `git log --all -- android/key.properties`、`git show --name-status 0ba5b57` |
| 之後有沒有改過 | **沒有**：只有這一個 commit 動過它，目前 HEAD 的內容和 `0ba5b57` 相同，工作區也沒有改動 | `git diff --quiet 0ba5b57 HEAD -- android/key.properties` |
| 含有它的 commit | `0ba5b57` 本身加上之後的 8 個，共 9 個（全部 15 個） | `git rev-list --count 0ba5b57..HEAD`（8）＋ `0ba5b57` |
| ignore 規則 | `android/.gitignore:11` 從第一個 commit `ce41f9a`（2021-02-17）就寫了 `key.properties`。這次能進版控，是加入時繞過了 ignore（例如 `git add -f` 或 IDE 強制加入）。檔案一旦被追蹤，ignore 就不再作用 | `git log -S'key.properties' -- android/.gitignore`、`git check-ignore -v --no-index android/key.properties` |

### 1.3 有沒有推到 origin

- **有**：`origin/main`、`origin/Backup` 都包含 `0ba5b57`（`git branch -r --contains 0ba5b57`）。
- origin 是 GitHub 上的 **私人庫**，不是 fork，fork 數 0（`gh repo view`）。
- 沒有 tag 包含它，專案也沒有 CI workflow（沒有 `.github/workflows/`）。
- 所以目前看得到密碼的是：有這個 GitHub 庫讀取權的帳號，以及每一份 clone（原本的 Windows 電腦、這台 Mac）。

### 1.4 `build.gradle` 怎麼讀取

`android/app/build.gradle`：
- `:7-11`：讀 `rootProject.file("key.properties")`，也就是 `android/key.properties`。檔案不存在時不會報錯，只是沒有任何值。
- `:12-15`：只有在 `storeFile` 指向的檔案存在時，`hasReleaseKeystore` 才是 true。
- `:39-48`：`signingConfigs.release` 從 4 個鍵讀取值，只在 `hasReleaseKeystore` 時建立。
- `:50-57`：`buildTypes.release` 使用 `signingConfigs.release`。
- `:71-75`：沒有 keystore 時，建置 release 會明確失敗。不會默默改用 debug 簽章。

這段邏輯是 W-9（Flutter 3.47 升級）時改的。它的效果是：
- 沒有 `key.properties` 或 keystore 的電腦，可以照常建置 debug。
- release 只能在 Windows 那台電腦上建置。
- 程式不需要 `key.properties` 一定要在版控裡，移出版控不用改 `build.gradle`。

## 2. 風險

| 風險 | 程度 | 說明 |
| --- | --- | --- |
| 密碼外洩 | 中 | 庫是私人的，目前只有自己的帳號和 clone 看得到。但只要將來把庫改成公開、加協作者、或某份 clone 外流，密碼就跟著外流，而且**歷史裡永遠都有**。 |
| 被拿來簽假的 App | 低 | 簽章要同時有密碼**和** `key1.jks`。keystore 不在庫裡，只有密碼做不了事。如果 `key1.jks` 也外流，別人就能簽出可以覆蓋安裝店內平板 App 的 APK。 |
| 再被加入版控 | 低 | 目前 ignore 規則有效但被繞過了。移出版控後，ignore 會重新生效。 |
| keystore 遺失 | **高**（和外洩無關，但同樣重要） | `key1.jks` 只有一份，放在 Windows 電腦上。遺失後就再也無法簽出能覆蓋安裝的版本。 |

## 3. 可選方案

### 方案 A：只移出版控，加範例檔

做法：
1. **先備份**：在每份 clone（Windows 電腦、這台 Mac）把 `android/key.properties` 複製到庫外。
2. 執行 `git rm --cached android/key.properties`：只從版控移除，工作區的檔案保留。
3. `.gitignore` **不用改**：`android/.gitignore:11` 已經有 `key.properties`。移除後用 `git check-ignore -v android/key.properties` 確認規則生效。
4. 新增 `android/key.properties.example`：4 個鍵都放佔位值（例如 `storePassword=<填入密碼>`），說明複製成 `key.properties` 後填入。
5. 提交、推送。

影響：
- **其他 clone `git pull` 這個 commit 時，Git 會把那份 clone 工作區的 `key.properties` 刪掉**，因為它在那邊是被追蹤的檔案。
  - Windows 電腦 pull 之前一定要先備份，pull 完再放回去。否則下一次建置 release 會失敗，訊息是「找不到 release keystore」。
- 店內平板覆蓋安裝：**沒有影響**。keystore 和密碼都沒變，簽章相同。
- `C:/KeyStore/key1.jks`：**沒有影響**，不用碰。
- 新的 clone 沒有 `key.properties`：可以建置 debug，release 會明確失敗。這是預期的行為。
- 歷史裡的密碼：**仍然在**。這個方案只是防止以後再外洩，已經進歷史的不會消失。

### 方案 B：方案 A 再加上更換簽章密碼

做法：先完成方案 A，再在 Windows 電腦上做：
1. **先備份 `key1.jks`**，存到電腦以外的地方。這一步失敗就停下。
2. 用 JDK 的 `keytool` 改密碼：
   - `keytool -storepasswd -keystore C:/KeyStore/key1.jks` 改 keystore 密碼。
   - 如果是 JKS 格式，另外用 `keytool -keypasswd -alias <別名> -keystore C:/KeyStore/key1.jks` 改 key 密碼。
   - 如果是 PKCS12 格式（JDK 9 以後 `keytool` 預設就建 PKCS12，副檔名仍可能是 `.jks`），store 和 key 的密碼必須相同，`-keypasswd` 不能用，改 store 密碼就會一起改。
   - 先用 `keytool -list -keystore C:/KeyStore/key1.jks` 看「Keystore type」再決定。**這台 Mac 沒有 keystore，所以格式還沒確認。**
3. 把新密碼填進本機的 `android/key.properties`（不進版控），另外存到密碼管理工具。
4. 建置 release，在一台測試平板上**覆蓋安裝**舊版，確認可以安裝、資料還在。

影響：
- 店內平板覆蓋安裝：**沒有影響**。改密碼不會改簽章憑證和私鑰，APK 的簽章和以前一樣，可以照常覆蓋安裝。
- `C:/KeyStore/key1.jks`：檔案會被改寫（重新加密），所以第 1 步的備份一定要做。舊的備份要用舊密碼打開。
- 歷史裡的舊密碼會失效：只拿到舊密碼加上新的 keystore 檔沒有用。但舊密碼仍然能打開**改密碼前的 keystore 備份**，所以舊備份要和新密碼一樣保管好，或者確認新的 keystore 沒問題後再刪掉。

**不要**做的事：為了「換密碼」而產生新的 keystore 或新的 key。
- 簽章不同的 APK 不能覆蓋安裝。平板必須先解除安裝舊版，而 App 的會員資料存在本機 SQLite，**解除安裝會刪掉全部會員和紅利資料**。
- 一定要換 key 的話，要先用「資料庫設定」頁匯出資料，裝新版後再匯入。這屬於另一件事，不在本方案範圍。

### 方案 C：改寫歷史（`git filter-repo` 或 BFG）

做法：把 `android/key.properties` 從所有 commit 中移除，然後 force push `main` 和 `Backup`。

影響：
- `0ba5b57` 本身和之後 8 個，共 9 個 commit 的 hash 全部改變。
  - 文件、交接檔、看板裡引用的 hash 全部會失效，例如 `f324e82`、`8df4d7f`、`56ff3e7`。
  - 每份 clone 都要重新 clone，或手動 reset。
  - herdr-team-kit 的快照紀錄裡也有這些 hash。
- 要 force push 兩個分支。GitHub 上可能還有舊 commit 的快取，或 Dependabot PR 的 ref，要另外請 GitHub 清除才算徹底。
- 店內平板覆蓋安裝、`key1.jks`：**沒有影響**。
- 效果有限：
  - 庫是私人庫、沒有 fork，現有 clone 裡的舊歷史也不會因此消失。
  - 只要做了方案 B，歷史裡的舊密碼就已經沒用了，再改寫歷史幾乎沒有額外的保護。

## 4. 建議

1. **做方案 A**（建議）：成本最低，對平板和 keystore 都沒有影響，能防止以後再外洩。
   - 唯一要注意的是 Windows 電腦 pull 之前先備份 `key.properties`。
   - 範例檔和步驟寫進 README 或部署說明。
2. **加做方案 B**（建議，但要使用者在 Windows 電腦上操作）：密碼已經在 GitHub 歷史裡，換掉之後歷史裡的值就沒用了。
   - 只改密碼，不換 key，所以平板可以照常覆蓋安裝。
   - 前提是先備份 `key1.jks`，並在測試平板上驗證覆蓋安裝。
3. **不做方案 C**：私人庫、沒有 fork、而且做了 B 之後舊密碼就失效，改寫歷史要付出 9 個 hash 失效、全部 clone 重來的代價，效益很小。只有將來要把庫改成公開時才需要重新評估。
4. 不管選哪個方案，都要另外處理 **keystore 只有一份** 的風險：把 `key1.jks` 和密碼備份到電腦以外的安全位置。

## 5. 需要使用者決定或操作的事

- 要不要執行方案 A：會提交並推送一個 commit，Windows 電腦 pull 之前要先備份。
- 要不要執行方案 B：只能在有 `C:/KeyStore/key1.jks` 的 Windows 電腦上做。
- `key1.jks` 和密碼目前有沒有備份在電腦以外的地方。

## 6. 已驗證／未驗證

已驗證（這台 Mac 的 repo 和 GitHub）：
- 檔案只在 `0ba5b57` 加入、之後沒改過、已在 `origin/main` 和 `origin/Backup`。
- 庫是私人的，沒有 fork。
- 歷史裡沒有任何 `.jks` 或 `.keystore` 檔。
- `android/.gitignore` 已有 `key.properties` 規則。
- `build.gradle` 不需要 `key.properties` 也能建置 debug。

未驗證：
- `key1.jks` 是 JKS 還是 PKCS12 格式（決定方案 B 的指令）。
- 方案 B 改完密碼後在平板上覆蓋安裝。keystore 不在這台 Mac，只能由使用者在 Windows 電腦上驗證。
- Windows 那份 clone 的狀態，例如有沒有未推送的 commit。
