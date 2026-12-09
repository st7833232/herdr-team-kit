# claude-dev 交接檔

- 更新時間：2026-12-08（台灣時間）
- 分支 `main`，HEAD `56ff3e7`；工作區有未提交的 `docs/analysis/signing-secrets.md`（W-30）。
- 目前沒有進行中的工單，待命中。

## 工單狀態（都已核准、提交）
- W-16／W-17：UI 重構，`e5f522a`。
- W-18：Dependabot 調查，唯讀，報告在 `artifacts/W-18/report.md`。
- W-19：查詢參數化、紅利頁手機查詢 10 碼、市話查詢修正，`f381c7a`。
- W-20：郵遞區號計畫與資料來源查證，計畫在 `docs/plans/zipcode-address.md`。
- W-21＋W-22：郵遞區號層級一（3 碼帶入縣市區），`f324e82`。
- W-23：提示文字改成「3 碼」、計畫修正，`8df4d7f`。
- W-24：郵遞區號規格文件，`56ff3e7`。
- W-26：main 基線驗證（唯讀），0 error、88 測試通過，證據在 `artifacts/W-26/`。
- W-27：herdr-team-kit 審查修正（H1、H2、M1、M2、M3、M5），只改 `~/GIT/herdr-team-kit` 工作區的 install.sh、restore-team.sh、README.md，未提交；證據在 `artifacts/W-27/`。
- W-29：herdr-team-kit 低嚴重度 L1、L3、L4、L5，加改 snapshot-team.sh，保留 W-27，未提交；證據在 `artifacts/W-29/`。
- W-30：`docs/analysis/signing-secrets.md`（key.properties 移出版控方案，建議 A＋B、不做 C），未提交；證據在 `artifacts/W-30/`。
- W-31：herdr-team-kit `docs/plans/windows-and-herdr-pin.md`（原生 Windows 不可行、建議 WSL2；herdr 用 herdr.lock 鎖版），未提交；證據在 `artifacts/W-31/`。
- W-32：herdr-team-kit 鎖 herdr 版本（herdr.lock、install.sh ensure_herdr／--herdr-only、README），未提交；證據在 `artifacts/W-32/`。
- W-33：herdr-team-kit `install-mods.ps1`（Windows 原生只裝 Claude mods）＋`.gitattributes`＋README；只做語法層級檢查；使用者決定不下載 pwsh、Windows 實裝由使用者自己驗（#1515），未提交；證據在 `artifacts/W-33/`。

## 已定決策
- 層級二（6 碼查路名）：使用者決定不做（#789）。官方 API 沒有「郵遞區號→路名」。
- 郵遞區號不存 DB（Q2）；App 只裝在店內平板，內建資料並標示出處（Q3）。
- 郵遞區號欄 `maxLength` 維持 6（#819）：客人常報 6 碼，照打時前 3 碼一樣會帶入。

## W-24（已核准、提交 `56ff3e7`）
- 計畫 S5 → `docs/specs/zipcode-field.md`（郵遞區號欄行為以此為準），證據在 `artifacts/W-24/summary.md`。

## 驗證狀態
- 已驗證：
  - `flutter analyze` 0 error（99 項 info／warning）。
  - `flutter test` 88 個全部通過。
  - Android 平板和 iPad 模擬器直向實測郵遞區號功能，截圖在 `artifacts/W-21/`。
- 未驗證：
  - 實機上的橫向和 1.3 倍字體，郵遞區號功能只有 widget 測試。
  - iPad 鍵盤的完成鍵。
  - 真實裝置、release 建置。

## 環境注意
- 主機負載常常超過 10，大多是 TrendMicro、Palo Alto 等資安軟體。工單要求負載低於 8 才開模擬器；等待逾時要先看結果，不要直接接著建置。
- `sysctl -n vm.loadavg` 要取第 2 欄。
- Android：
  - adb 在 `~/Library/Android/sdk/platform-tools/adb`，不在 PATH 裡。
  - 用 `am start` 啟動 App，不要用 monkey。
- iPad 腳本 `iu21 ty` 會先按 Cmd+A 全選再貼上，會蓋掉欄位原本的內容。要接在後面打字時，不能用它。
- 模擬器上的測試會員：
  - 兩台都有 903～905。
  - Android：906 O'NEIL、907 ZIPTEST。
  - iPad：908 ZIPIPAD。
- 腳本在 scratchpad：`w21.sh`、`ui21`、`iu21`。scratchpad 可能會被清掉；`w21.sh` 另存了一份在 `artifacts/W-21/android-script.sh`。

## Resume Prompt
讀 `/Users/chengchenchih/GIT/flutter_point_app/.herdr-synapse/flutter_point_app/artifacts/flutter_point_app-claude-dev-handoff.md` 接手。先跑 `herdr-synapse board --new`，看 Manager 有沒有派新工單；只改工作區，不提交。
