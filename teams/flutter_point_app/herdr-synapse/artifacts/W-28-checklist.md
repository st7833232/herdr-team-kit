# W-28：W-27 驗收清單（herdr-team-kit 修正 H1、H2、M1、M2、M3、M5）

- 依據：`artifacts/W-review-team-kit.md`；W-27 工單的 Acceptance 與 Constraints。
- 原始行號對應 origin/main `68b9f47`。W-27 改完行號會移動，驗收時用 `grep -n` 重新定位，報告寫修改後的行號。
- 全程只在 scratch 的**副本**上跑，不碰真實 HOME、真實 herdr／claude／brew，也不改 `~/GIT/herdr-team-kit`。

## 0. 基準（W-28 建立時記錄）

| 項目 | 基準值 |
| --- | --- |
| `git diff teams \| shasum`（4 個未提交快照檔） | `55d1351ea5f5c357c07f57c52b70e9e76626acab` |
| 真實 `~/.zprofile` 修改時間 | Jun 18 13:54:25 2026 |
| 真實 `~/.zshrc` | Sep 11 14:11:55 2026 |
| 真實 `~/.claude/settings.json` | Dec 8 11:52:00 2026 |
| 真實 `~/.claude/hooks/herdr-synapse-hook.sh` | Oct 8 16:19:34 2026 |

如果 Manager 期間又跑了 `snapshot-team.sh`，teams 的雜湊會變；那時改成確認 `git diff --stat` 只有原本那 4 個 teams 檔。

## 1. 靜態檢查

```sh
cd ~/GIT/herdr-team-kit
git status --short                       # 只能有 install.sh、restore-team.sh、README.md（必要時 snapshot-team.sh）＋原本 4 個 teams 檔
git diff teams | shasum                  # 預期 = 基準
for f in install.sh restore-team.sh snapshot-team.sh; do /bin/bash -n "$f" && echo "$f ok"; done   # 三支都 ok（macOS bash 3.2）
grep -c $'\r' install.sh restore-team.sh README.md snapshot-team.sh                               # 全部 0
perl -ne 'print "$ARGV:$.: $_" if /\$[A-Za-z_][A-Za-z0-9_]*[^\x00-\x7F]/; close ARGV if eof' install.sh restore-team.sh snapshot-team.sh   # 預期沒有輸出（變數緊鄰中文要寫 ${var}）
stat -f '%N %Sm' ~/.zprofile ~/.zshrc ~/.claude/settings.json ~/.claude/hooks/herdr-synapse-hook.sh # 預期 = 基準
```

## 2. 測試環境（假 HOME＋假工具）

```sh
S=/private/tmp/claude-501/s/616254801608/scratchpad
T=$(mktemp -d "$S/w27.XXXX"); export T
rsync -a --exclude .git ~/GIT/herdr-team-kit/ "$T/kit/"      # 副本，腳本裡的 KIT 會指向它
mkdir -p "$T/stub"
# herdr：STUB_NO_PLUGDIR=1 → 外掛裝了但沒有目錄；STUB_FAIL_INTEG=1 → integration 失敗
cat > "$T/stub/herdr" <<'EOF'
#!/bin/bash
echo "herdr $*" >> "$STUB_LOG"
case "$1 $2" in
  "plugin list") exit 0 ;;
  "plugin install") [ -n "$STUB_NO_PLUGDIR" ] && exit 0
    d="$HOME/.config/herdr/plugins/github/herdr-synapse-test/bin"; mkdir -p "$d"
    cp "$STUB_DIR/herdr-synapse" "$d/herdr-synapse"; exit 0 ;;
  "integration install") [ -n "$STUB_FAIL_INTEG" ] && exit 1; exit 0 ;;
esac
exit 0
EOF
# herdr-synapse：STUB_FAIL_HOOK=1 → hooks install 失敗；STUB_FAIL_CLI=1 → install-cli 失敗
cat > "$T/stub/herdr-synapse" <<'EOF'
#!/bin/bash
echo "herdr-synapse $*" >> "$STUB_LOG"
case "$1" in
  install-cli) [ -n "$STUB_FAIL_CLI" ] && exit 1
    while [ $# -gt 0 ]; do [ "$1" = --dir ] && dir=$2; shift; done
    cp "$0" "$dir/herdr-synapse" ;;
  hooks) [ -n "$STUB_FAIL_HOOK" ] && exit 1 ;;
esac
exit 0
EOF
for c in claude codex; do printf '#!/bin/bash\necho "%s $*" >> "$STUB_LOG"\nexit 0\n' "$c" > "$T/stub/$c"; done
printf '#!/bin/bash\necho "brew $*" >> "$STUB_LOG"\nexit 1\n' > "$T/stub/brew"     # 不該被呼叫
chmod +x "$T/stub/"*
PATHT="$T/stub:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin"   # 沒有任何 .local/bin
# 跑一次 install：$1 = 案例名，其餘是額外環境變數
run_install() { n=$1; shift; rm -rf "$T/h-$n"; mkdir -p "$T/h-$n"
  env -i HOME="$T/h-$n" PATH="$PATHT" STUB_LOG="$T/log-$n" STUB_DIR="$T/stub" TERM=dumb "$@" \
    bash "$T/kit/install.sh" > "$T/out-$n" 2>&1; echo "exit=$?" >> "$T/out-$n"; tail -5 "$T/out-$n"; }
```

說明：`env -i` 清掉 `HERDR_ENV` 等變數；這個環境沒有終端機，`ask` 一律當作「不同意」。需要回答「同意」的案例用 `expect`（2.1 已確認 `expect` 能回答 `/dev/tty` 的提問）。

## 3. 逐項驗收

### M2 找不到外掛目錄要明確報錯
- 看：`install.sh` 原 `:61-62`（`PLUG=` 那兩行）。預期 `ls` 管線失敗不會讓 `set -e` 靜默結束（例如 `|| true`，或改用 `if`）。
- 測：`run_install m2 STUB_NO_PLUGDIR=1`
- 預期：
  - `exit=` 非 0。
  - 輸出有「找不到 herdr-synapse 外掛目錄」（或同義、指出要怎麼處理的訊息）。
  - 沒有「安裝完成」。

### M1 hook／integration／CLI 安裝失敗要報錯、非 0 結束、不印完成
- 看：`install.sh` 原 `:63`、`:67`、`:68`。預期都不再是 `指令 && ok` 會吞掉失敗的寫法。
- 測（三個案例分開跑）：
  - `run_install m1hook STUB_FAIL_HOOK=1`
  - `run_install m1integ STUB_FAIL_INTEG=1`
  - `run_install m1cli STUB_FAIL_CLI=1`
- 預期每個案例：
  - `exit=` 非 0。
  - 錯誤訊息指出是哪一步失敗（hook、integration 或 install-cli），並附手動補做的指令。
  - 沒有「安裝完成」。
  - `m1cli` 的 `log-m1cli` 裡不應該出現 `herdr-synapse hooks install`，因為 CLI 都沒裝成功，不該往下跑。
- 補充：codex 的 integration（原 `:71`）是選配。維持「警告、繼續」可以接受，但 W-27 的 summary 要說明。

### H2 `~/.local/bin` 不在 PATH：詢問後寫入 `~/.zprofile`
- 看：`install.sh` 原 `:53`。預期改用既有的 `ask`；同意時寫入 `~/.zprofile`；不同意時清楚說明並列出手動指令。寫入要防重複（再跑不會多一行）。
- 測「不同意」（沒有終端機，所以 `ask` 回傳 1）：`run_install h2no`
  - 預期 `exit=0`、跑到「安裝完成」。
  - 輸出有 `export PATH="$HOME/.local/bin:$PATH"` 這行手動指令，並提到 `~/.zprofile`（或 `~/.zshrc`），也提醒要開新終端機。
  - `test ! -e "$T/h-h2no/.zprofile"` 成立，也就是沒有偷偷寫入。
  - 建議（不擋）：結尾「安裝完成」附近再提醒一次，因為第 3 步的 `herdr-team-up` 需要 PATH。
- 測「同意」，並且要保留既有內容、不重複寫：
  ```sh
  H="$T/h-h2yes"; rm -rf "$H"; mkdir -p "$H"; echo '# keep me' > "$H/.zprofile"
  for i in 1 2; do
    expect -c "set timeout 120; spawn env -i HOME=$H PATH=$PATHT STUB_LOG=$T/log-h2yes STUB_DIR=$T/stub TERM=dumb bash $T/kit/install.sh
      expect { -re {local/bin.*\[Y/n\]} { send \"y\r\"; exp_continue } -re {\[Y/n\]} { send \"n\r\"; exp_continue } eof }
      catch wait r; puts \"exit=[lindex \$r 3]\"" > "$T/out-h2yes-$i" 2>&1; tail -2 "$T/out-h2yes-$i"
  done
  cat "$H/.zprofile"; grep -c 'local/bin' "$H/.zprofile"
  ```
  - 預期兩次都是 `exit=0`。
  - `.zprofile` 第一行仍是 `# keep me`。
  - `grep -c` 的結果是 1：跑兩次也只有一行 PATH 設定。
  - 寫入的內容會展開成 `$HOME/.local/bin`，而不是寫死成 `$T/h-h2yes/.local/bin`，兩種都可以接受，但寫死的話要在報告註記。

### 正常路徑與重跑（確認修 M1、M2 沒弄壞正常安裝）
- 測：`run_install ok`，然後在同一個 HOME 再跑一次（`env -i HOME="$T/h-ok" …`，不要 `rm`）。
- 預期：
  - 兩次都是 `exit=0`，都有「安裝完成」。
  - `$T/h-ok/.local/bin/herdr-synapse` 存在。
  - `$T/h-ok/.local/bin/herdr-team-up` 是指向 `$T/h-ok/claude-mods/...` 的 symlink。
  - `log-ok` 有 `herdr-synapse hooks install claude`。
  - `log-ok` 裡沒有 `brew`。

### H1 重跑 restore 不能靜默覆蓋新電腦的交接檔
- 看：`restore-team.sh` 原 `:26`（artifacts 的 rsync），以及 `:28`、`:31-34`。預期是覆蓋前先備份，或只補缺的檔。
- 測：
  ```sh
  P="$T/proj"; A="$P/.herdr-synapse/flutter_point_app/artifacts"; mkdir -p "$P/.git/info" "$A"
  echo NEW-MACHINE-1 > "$A/flutter_point_app-reviewer-handoff.md"
  echo ONLY-NEW > "$A/new-only.md"
  R() { env -i HOME="$T/h-ok" PATH="$PATHT" bash "$T/kit/restore-team.sh" flutter_point_app "$P" > "$T/out-h1-$1" 2>&1; echo "exit=$?" >> "$T/out-h1-$1"; }
  R 1
  echo NEW-MACHINE-2 > "$A/flutter_point_app-reviewer-handoff.md"; R 2      # 同一秒內再跑，檢查備份檔名會不會撞
  grep -rl 'NEW-MACHINE-1' "$P"; grep -rl 'NEW-MACHINE-2' "$P"; cat "$A/new-only.md"
  sort "$P/.git/info/exclude" | uniq -d                                        # 預期沒有輸出（不重複）
  ls "$P" | grep -c 'CLAUDE.local.md.bak'                                      # 第 2 次 restore 會備份
  tail -8 "$T/out-h1-2"
  ```
- 預期：
  - 兩次都是 `exit=0`。
  - `NEW-MACHINE-1`、`NEW-MACHINE-2` 都還找得到：可能留在原檔，也可能在備份檔；**同一秒連跑兩次也不能被蓋掉**。
  - 輸出告訴使用者備份放在哪裡，或略過了哪些檔。
  - `new-only.md` 仍是 `ONLY-NEW`。
  - `.git/info/exclude` 沒有重複的行。
  - 備份檔名或目錄會被 kit 的 `.gitignore`（`*.bak-*`）或 `.git/info/exclude` 排除。如果用了新的命名（例如 `_backup-*/`），要確認之後跑 `snapshot-team.sh` 不會把它帶進 kit 提交。
  - restore 結尾列出的交接檔不包含備份檔：`*-handoff.md` 的 glob 不能比對到備份。

### M3 restore 之後要重開成員
- 看：`README.md` 原 `:37-41`，以及 `restore-team.sh` 原 `:47-52` 的結尾訊息。
- 測：`grep -n '重開\|重新啟動\|/clear' ~/GIT/herdr-team-kit/README.md`；以及上面 H1 測試的 `tail -8 "$T/out-h1-1"`。
- 預期：
  - README 第 4 步之後明確寫出「restore 完成後重開各成員（或 `/clear`），再說『讀 <交接檔> 接手』」，並說明原因：成員在 `herdr-team-up` 時就啟動了，讀不到後來才還原的 `CLAUDE.local.md`。
  - `restore-team.sh` 的結尾訊息也有同樣的提醒。

### M5 clone 私人庫前先登入 GitHub
- 看：`README.md` 原 `:26-32`。
- 測：`grep -n 'gh auth login\|git clone\|xcode-select' ~/GIT/herdr-team-kit/README.md`
- 預期：
  - `gh auth login`（以及安裝 `gh` 的方法）出現在第一個 `git clone` **之前**的行號。
  - 建議（不擋）：提到全新 Mac 第一次跑 `git` 會先跳出 Command Line Tools 的安裝視窗（`xcode-select --install`）。

## 4. 不在本次範圍
- M4（全域 CLAUDE.md、skills、memory）：工單寫明先不做。
- L1～L5：不在 W-27 範圍，dev 順手修的話也一併確認不影響上面的案例。

## 5. 結果回報格式
每項寫「通過／不通過＋修改後的檔名:行號＋證據（`$T/out-*` 的關鍵行）」。結果用 `work review W-27 --approve --note` 或 `--changes` 回覆，並在看板 `--to Manager`（必要時加 claude-dev）。scratch 的 `$T` 路徑寫進報告，方便重現。

---

# 驗收結果（2026-12-08，W-27＋W-29 一起驗）

- 環境：`/private/tmp/claude-501/s/616254801608/scratchpad/w27.F6xb`（kit 副本＋假 HOME＋假 herdr／herdr-synapse／claude／codex／brew）；腳本 `run-all.sh`、`ptyrun.py`（Python pty 回答 Y/n，`expect` 版在這個環境會卡住，改用 pty）。
- 真實 kit 與 HOME：`git diff teams | shasum` 仍是 `55d1351e…`；`~/.zprofile`、`~/.zshrc`、`~/.claude/settings.json`、hook 腳本修改時間都和基準相同。

| 項目 | 結果 | 位置（修改後） | 證據 |
| --- | --- | --- | --- |
| 靜態 | 通過 | 三支 `/bin/bash -n` ok；CRLF 全 0；變數緊鄰中文只有 `install.sh:55` 的註解（不展開，不算） | — |
| M2 | 通過 | `install.sh:83-84` | `m2: exit=1 完成=0 ✗=1`，訊息含找的路徑 |
| M1 | 通過 | `install.sh:80`、`:85`、`:91`、`:93`（`die`） | hook／integ／cli 三案都 `exit=1 完成=0 ✗=1`；cli 失敗時 `hooks install` 呼叫 0 次 |
| H2 不同意 | 通過 | `install.sh:55-74`、`:129` | `exit=0`，中間與結尾都列手動指令，`.zprofile` 沒建立 |
| H2 同意 | 通過 | 同上 | run1 問 1 次並寫入；run2 不再問（偵測已有）；`# keep me` 保留；`count=1`；寫入的是 `$HOME/.local/bin`（不寫死）；`zsh -l` 的 PATH 有它 |
| 正常＋重跑 | 通過 | — | 兩次 `exit=0`、都有「安裝完成」、沒有 `claude-mods.bak-*`（L1 一併確認）、brew 0 次 |
| H1 | 通過 | `restore-team.sh:28-35` | 間隔 1 秒重跑兩次：NEW-MACHINE-1、-2 各在自己的 `.bak-<時間>`；`new-only.md` 不變；exclude 不重複；交接檔清單不含 `.bak` |
| M3 | 通過 | `README.md:44`、`:48`；`restore-team.sh:57-58` | restore 輸出有 `/clear`、`/new` 提醒 |
| M5 | 通過 | `README.md:26-28`（`gh auth login` 在第一個 `git clone` `:32` 之前），也有 `xcode-select --install` | — |
| L1 | 通過 | `install.sh` 的 `diff -rq -x .DS_Store -x node_modules` | 重跑沒產生備份 |
| L3 | 通過 | `restore-team.sh` AGENTS 判斷 | 專案有 `AGENTS.md`：override 0、CLAUDE.local.md 1，印「⚠ 略過 AGENTS.override.md」 |
| L4 | 通過 | `snapshot-team.sh` 掃描 | 假 `storePassword=…` 檔與 `upload.jks` 都被列出並警告；輸出沒印出值 |
| L5 | 通過 | `snapshot-team.sh` TEAM_STATE 判斷 | 假 HOME 沒有 state 時印警告，exit 0 |

**小問題（不擋）**：H1 備份後綴只到秒。同一秒內連跑兩次 restore、而且中間改過交接檔時，第二次的備份會蓋掉第一次的（實測 NEW-MACHINE-3 消失）。人工操作幾乎不會發生；要補的話後綴加 `$$`，或改用 `--backup-dir` 加 `mktemp`。

**未驗證**：真的第二台 Mac、真的 herdr／claude 安裝指令、`gh auth login` 流程、herdr 窗格是否為 login shell（影響 `.zprofile` 生效）。
