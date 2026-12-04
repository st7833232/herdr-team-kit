# W-13 摘要：補拍 W-12 Android 平板修正後截圖

- 環境：FlutterPoint_Tablet（Pixel Tablet、API 34）、版本 main `58f13b2`（W-12 已提交）。主機 load 約 7～12，已依 Manager #398 確認達到開工條件。
- **logcat**（`logcat-full.txt`、`logcat-summary.txt`）：整段操作中 ANR 0 筆、Flutter 例外與 RenderFlex overflow 0 筆，App 行程只啟動 1 次。

## 截圖
| 畫面 | 橫向 | 直向 | 確認項目 |
|---|---|---|---|
| 紅利（有卡片） | `landscape-01-usepoint-cards.png` | `portrait-01-usepoint-cards.png` | 卡片 2 欄、2×2 排列；舊會員乙沒有市話，顯示「未填」；標籤有內距 |
| 修改（有卡片） | `landscape-02-modify-cards.png` | `portrait-02-modify-cards.png` | 同上；直向時「輸入ID」「輸入紅利」提示字完整顯示 |
| 新增＋鍵盤 | `landscape-03-add-keyboard-open.png` → `landscape-04-add-keyboard-scrolled.png` | `portrait-03-add.png`、`portrait-04-add-keyboard-open.png` | 橫向鍵盤開啟後，往上捲動，「新增會員資料／清除資料欄位」按鈕會出現在鍵盤上方（uiautomator 也抓得到這兩個按鈕）；直向鍵盤不會擋住按鈕 |
| 歷程 | `landscape-05-history.png` | `portrait-05-history.png` | 不溢出 |
| 設定 | `landscape-06-settings.png` | `portrait-06-settings.png` | 不溢出 |

## 觀察（不是 W-12 造成的）
- 切換選單後再回來，原本的查詢結果會被清空。原因是 hidden_drawer_menu 3.0.1 不會保留畫面狀態（套件裡沒有 keepAlive，MyDrawer 也沒有改過），屬於既有行為。如果要保留查詢結果，需要另開工單處理。
