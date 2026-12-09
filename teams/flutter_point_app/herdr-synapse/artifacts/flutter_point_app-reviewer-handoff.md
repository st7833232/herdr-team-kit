# Reviewer 交接

## 目前狀態（2026-12-01 復工後）
- 沒有進行中的審查。W-16 已核准（看板 #612），W-2、W-5～W-16 全部結案。
- W-16 給 Manager 的提醒：提交預覽之前，先固定 ThemeMode.light，或等 5 頁全面實作後再一起提交。原因是未改版的 3 頁在深色模式下可能看不清楚。

## 之後審查的參考資料（artifacts/）
- 升級相關：`flutter_point_app-reviewer-upgrade-api-checklist.md`
- 平板版面：`flutter_point_app-reviewer-W12-checklist.md`
- 選單替換：`flutter_point_app-reviewer-W14-checklist.md`
- 雲端計畫：`flutter_point_app-reviewer-W11-plan-review.md`
- 提交前檢查：`flutter_point_app-reviewer-precommit-check.md`
  - 提交時要逐一列出路徑。
  - CLAUDE.local.md、AGENTS.override.md、.herdr-synapse/ 已加進 .git/info/exclude。

## W-18 驗收基準（Dependabot，我自己用 gh api 唯讀取得）
- 共 2 則，兩則都是 **state=fixed**：#1 GHSA-9v85-q87q-g4vg、#2 GHSA-r285-q736-9v95。
- 兩則都是 `archive`（pub），high，影響版本 <= 3.3.7，修正版本 3.3.8，manifest 為 pubspec.lock。
- 報告要寫對：兩則都已修正；archive 在升級前、後的版本與相依路徑；不需要再升級。

## 2026-12-01 更新（W-19 提交後）
- W-19 已提交推送：f381c7a（e5f522a..f381c7a），我唯讀核對只含 4 個檔、無私人檔、無 CRLF，看板 #731 已回報 Manager。
- 新工單 W-20：郵遞區號帶入地址（層級一＋層級二）。claude-dev 先寫計畫並查證中華郵政 3+3 資料來源與授權 → 我做 plan-review → 使用者確認後才實作。
- 審 W-20 計畫時重點：資料來源授權與出處、資料內嵌或線上取得、更新方式、離線行為、對既有 ADDRESS 欄位與匯出入的影響、測試方式。
- W-20 plan-review 第一次：REVISE（5 個阻擋項，見 flutter_point_app-reviewer-W20-plan-review.md）。等 dev 修訂後重審：逐項核對阻擋項 1～5 和 §3.4 新增的測試。
- W-20 plan-review 第 2 輪：PASS（#746 修訂）。實作 S1 時驗收要看：失焦跳選區的待處理狀態（6 碼刪回 300、重複失焦不跳）、§3.4 全部 widget 測試、資料來源 OGDL 顯名。Q3「店內自用」的說法已請 Manager 改成問使用者。
- W-20 計畫最終版本已核對（#754）。S4 要注意：§4.5:239 的 6 碼查無資料、退回多區，和 §3.3:102 的「長度仍是 3」條件衝突，已在看板提醒。
- 使用者回覆（#765）：Q2 不存、Q3 只裝店內平板、照計畫內建並標出處；Q1 未定（官方 SOAP 沒有 6 碼→路名）。W-21＝層級一 S1～S2，送審時照 §3.3、§3.4（含待選區）驗收。
- W-21 核准（層級一 S1～S2），清單在 flutter_point_app-reviewer-W21-checklist.md。如果提交，核對範圍只有這 10 個檔：ZipcodeData、ZipcodeField、AddCustomer、SearchCustomer、AppTheme、SettingDB、zipcode_test、layout_test、gen_zip3.py、計畫。
- 使用者決定層級二不做（#789）。W-22：地址清除時一併清郵遞區號＋計畫補註、層級二標為不做；完成後和 W-21 一起問提交。驗收重點：onCleared→vReset、補測試、計畫 S3/S4 標不做且 §4 資料來源標示不再需要 3+3。
- W-22 核准（#799 之後）。W-21＋W-22 提交範圍同 #785 的 10 個檔。提示文字『3 或 6 碼』是否改，由 Manager 決定。
- W-21+W-22 已提交 f324e82（10 檔，核對 OK）。W-23：提示改『3 碼』＋計畫三處文字。
- W-23 核准（提示 3 碼＋計畫一致）。提交範圍：ZipcodeField、zipcode_test、計畫 3 檔。maxLength 建議維持 6。
- W-23 已提交 8df4d7f（3 檔，核對無誤）。目前沒有待審工單，待命中。

- W-24（S5 規格 docs/specs/zipcode-field.md）已派給 claude-dev，等送審。驗收重點：和 lib/ZipcodeField.dart 行為一致（T1/T2/T4、_bPendingPick、R1、台→臺、maxLength 6 只用前 3 碼、貼上 6 碼不帶入）、只改 docs/、LF、不提交。
- W-24 已核准（docs 3 檔，行號與行為全對；nit：T1 可補 :116）。待 Manager 問使用者提交。
- W-24 已提交 56ff3e7（docs 3 檔，核對無誤，與 origin/main 同步）。目前沒有待審工單，待命中。
- W-25（herdr-team-kit 唯讀審查）完成，報告 artifacts/W-review-team-kit.md：高 2、中 5、低 5，已 work done 並回報 Manager。
- W-28：W-27 驗收清單在 artifacts/W-28-checklist.md（腳手架已試跑可用）。W-27 結算後照清單驗收，再 work done W-28。
- W-28 完成：W-27＋W-29 驗收全過（小問題：.bak 後綴只到秒），結果在 W-28-checklist.md 末節；W-27/29 work review 回 author_mismatch，已請 Manager 處理。
- W-30（signing-secrets.md）審查通過，nit：8→9 個 commit；已回報 Manager（work review author_mismatch）。
- W-31（kit Windows＋鎖 herdr 版本計畫，~/GIT/herdr-team-kit/docs/plans/windows-and-herdr-pin.md）claude-dev 撰寫中，完成後審：可執行性＋證據屬實（抽查官方連結、release 資產、檔名:行號）。
- W-31 計畫審查 REVISE（B1～B5 WSL2 卡點，P1 可先派），報告 artifacts/flutter_point_app-reviewer-W31-plan-review.md，已回報 #看板。
- W-31 第 2 輪 PASS（P2 注意：bash 選檔順序、CR 自檢不可靠）。
- W-32（herdr 鎖版 P1）驗收通過，報告 artifacts/flutter_point_app-reviewer-W32-review.md。
- W-33（install-mods.ps1）靜態審查通過，報告 artifacts/flutter_point_app-reviewer-W33-review.md。
