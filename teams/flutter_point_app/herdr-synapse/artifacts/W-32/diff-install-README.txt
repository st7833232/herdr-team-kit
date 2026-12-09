diff --git a/README.md b/README.md
index f1c3067..cbba2ff 100644
--- a/README.md
+++ b/README.md
@@ -8,7 +8,8 @@
 
 | 路徑 | 內容 |
 | --- | --- |
-| `install.sh` | 新電腦執行一次：裝 herdr-synapse 外掛、Claude／Codex 整合與 hook、claude-mods、任務牆、團隊範本 |
+| `herdr.lock` | 鎖定的 herdr 版本與各平台 SHA-256（見「herdr 版本」） |
+| `install.sh` | 新電腦執行一次：依 `herdr.lock` 安裝或檢查 herdr，裝 herdr-synapse 外掛、Claude／Codex 整合與 hook、claude-mods、任務牆、團隊範本 |
 | `restore-team.sh` | 新電腦建好團隊後執行：帶入舊電腦的交接檔、artifacts、專案規則檔與舊看板紀錄 |
 | `snapshot-team.sh` | 舊電腦執行：把最新的工具與團隊狀態複製進本庫（之後 commit、push） |
 | `claude-mods/` | 任務牆（task-wall）、交接按鈕（handoff）、用量列、提示高亮；含 `herdr-team-new`、`herdr-team-up`、`herdr-idle-watch` |
@@ -17,12 +18,16 @@
 
 ## 新電腦怎麼用
 
-前提：macOS，已安裝 [herdr](https://herdr.dev)、python3、node 22.6 以上、git、Claude Code（`claude`，已登入）；要用 codex-reviewer 的話再裝 Codex（`codex`，已登入）。以上就足以把團隊建起來。
+前提：macOS，已安裝 python3、node 22.6 以上、git、Claude Code（`claude`，已登入）；要用 codex-reviewer 的話再裝 Codex（`codex`，已登入）。以上就足以把團隊建起來。
 
-缺 git、python3、node（或 node 低於 22.6）、codex 時，`install.sh` 會先問你，同意就用 Homebrew 自動安裝（需要已安裝 [Homebrew](https://brew.sh)）；不同意就停下並說明缺什麼。codex 可以略過，只是 codex-reviewer 那一格會開不起來。herdr 與 Claude Code 需要登入，請依官方說明自行安裝。
+缺 git、python3、node（或 node 低於 22.6）、codex 時，`install.sh` 會先問你，同意就用 Homebrew 自動安裝（需要已安裝 [Homebrew](https://brew.sh)）；不同意就停下並說明缺什麼。codex 可以略過，只是 codex-reviewer 那一格會開不起來。herdr 不用自己裝：`install.sh` 會依 `herdr.lock` 從 GitHub 下載鎖定的版本（見「herdr 版本」）。Claude Code 需要登入，請依官方說明自行安裝。
 
 （選配）只有要讓成員在這台電腦實際編譯、測試或開模擬器時，才需要另外裝 Flutter、Android SDK、Xcode；不裝不影響團隊運作。
 
+全新的 Mac 先做這兩件事，否則第 1 步的 `git clone` 會失敗：
+- 裝開發者工具：`xcode-select --install`（裝 Homebrew 時也會順便裝）。沒裝的話，第一次執行 `git` 會跳出安裝視窗。
+- 登入 GitHub：這兩個庫都是私人庫，GitHub 不接受用密碼 clone。執行 `brew install gh && gh auth login`，問到「Authenticate Git with your GitHub credentials?」時選 Yes，之後 `git clone https://…` 就能用。
+
 ```sh
 # 1. 取得工具包並安裝（可重複執行）
 git clone https://github.com/st7833232/herdr-team-kit.git ~/GIT/herdr-team-kit
@@ -34,14 +39,39 @@ git clone https://github.com/st7833232/flutter_point_app.git ~/GIT/flutter_point
 # 3. 建團隊：在「herdr 以外」的終端機執行，會開 herdr、建四個成員、例行排程、版面與任務牆
 cd ~/GIT/flutter_point_app && herdr-team-up flutter_point_app
 
-# 4. 團隊建好後（另一個終端機或 herdr 的 shell 窗格都可以），帶入舊電腦的資料
+# 4. 團隊建好後（另一個終端機或 herdr 的 shell 窗格都可以），帶入舊電腦的資料（只需要跑一次）
 ~/GIT/herdr-team-kit/restore-team.sh flutter_point_app ~/GIT/flutter_point_app
+
+# 5. 每個成員窗格開新對話（Claude 輸入 /clear，Codex 輸入 /new），再開場說「讀 <交接檔路徑> 接手」
 ```
 
-第 4 步結束會列出每位成員的交接檔，在各成員窗格開場說「讀 <交接檔路徑> 接手」即可接續。
+- `install.sh` 會檢查 `~/.local/bin` 在不在 PATH。不在時會問你要不要寫入 `~/.zprofile`；寫入或手動加好之後，**要開新的終端機視窗再做第 3 步**，否則會出現 `command not found: herdr-team-up`。
+- 第 5 步不能省：第 3 步建團隊時成員就已經啟動，讀到的是空白的規則檔；第 4 步才把舊電腦的 `CLAUDE.local.md`、`AGENTS.override.md` 放回去，正在跑的對話不會重讀。
+- 第 4 步結束會列出每位成員的交接檔路徑。
+- `restore-team.sh` 只需要跑一次。萬一重跑，artifacts 裡會被快照覆蓋的檔（例如新電腦上已更新的交接檔）會先備份成 `<檔名>.bak-<時間>`，腳本會列出來，要保留新電腦的版本就把備份改回原檔名。
 
 herdr 重開後版面跑掉：`herdr-team-new --layout flutter_point_app`（任務牆會由外掛自動打開）。
 
+## herdr 版本
+
+herdr 鎖定在 `herdr.lock` 的版本（目前 0.9.5）。原因是 herdr-synapse 只支援 herdr 0.8.2～0.9.x，herdr 自己升級可能讓團隊起不來。
+
+- `install.sh` 會檢查 `~/.local/bin/herdr`：
+  - 沒裝：從 GitHub release（`herdrdev/herdr`）下載這台電腦平台的檔案，核對 `herdr.lock` 裡的 SHA-256 後才安裝。不符就停下，不會安裝。
+  - 版本相同：略過。
+  - 版本不同：問你要不要換。同意就把舊檔備份成 `herdr.bak-<時間>` 再換；不同意就停下。
+  - herdr 裝在別的地方（例如用 Homebrew 裝的）：停下，請先移除它（`brew uninstall herdr`），避免同時有兩個版本。
+- `herdr.lock` 只接受正式版（x.y.z），版本超出 0.8.2～0.9.x 時 `install.sh` 會停下。
+- 只想檢查或修正 herdr 版本：`~/GIT/herdr-team-kit/install.sh --herdr-only`。
+- 換版後，已開著的 herdr 要重開才會用新版；完整執行 `install.sh` 會順便重裝 herdr 整合。
+- **不要執行 `herdr update`**：它只會更新到最新版，不看 `herdr.lock`。
+- 只管 herdr CLI，`~/.local/bin` 裡的 `herdr-app`、`herdr-core`（Herdr 桌面 App）不受影響。
+
+**升級流程**（手動）：
+1. 先在一台電腦測過新版 herdr 和 herdr-synapse、任務牆都正常。
+2. 改 `herdr.lock` 的 `version`，以及 4 個 `sha256-…`。值用 `gh api repos/herdrdev/herdr/releases/tags/v<版本> --jq '.assets[] | "\(.name) \(.digest | ltrimstr("sha256:"))"'` 取得。
+3. 提交、推送，各電腦拉下來後重跑 `install.sh`，回答同意換版。
+
 ## 舊電腦更新快照
 
 ```sh
diff --git a/install.sh b/install.sh
index 32423f8..7bf5bcf 100755
--- a/install.sh
+++ b/install.sh
@@ -1,7 +1,9 @@
 #!/usr/bin/env bash
 # 在「新電腦」執行一次：安裝 herdr 團隊工具（herdr-synapse 外掛、Claude/Codex 整合與 hook、claude-mods、任務牆、團隊範本）。
-# 前提：已安裝 herdr、python3、node（22.6 以上，任務牆用 TypeScript 直接執行）、Claude Code（claude），選配 Codex（codex）。
+# 前提：python3、node（22.6 以上，任務牆用 TypeScript 直接執行）、Claude Code（claude），選配 Codex（codex）。
+# herdr 會依 herdr.lock 安裝或檢查版本（只換 ~/.local/bin/herdr，舊檔先備份）。
 # 可重複執行；既有的 ~/claude-mods 會先備份。
+# 只檢查／安裝鎖定版本的 herdr：./install.sh --herdr-only
 set -euo pipefail
 KIT="$(cd "$(dirname "$0")" && pwd)"
 SYNAPSE_REPO="vitalysim/herdr-synapse"
@@ -9,6 +11,8 @@ SYNAPSE_REF="395b44c21a47a67a2303da3ae6b461ce7ffcb8f6"   # 原電腦使用的版
 BIN="$HOME/.local/bin"
 ok()   { printf '  ✓ %s\n' "$1"; }
 warn() { printf '  ⚠ %s\n' "$1"; }
+# 必要步驟失敗：說明後以非 0 結束，不會印「安裝完成」
+die()  { printf '  ✗ %s\n' "$1" >&2; exit 1; }
 
 # 問一聲（y／Enter 同意）；沒有終端機可問（例如被其他程式呼叫）就當作不同意
 ask() {
@@ -33,8 +37,61 @@ need() {
   ok "$cmd 已安裝（$("$cmd" --version 2>&1 | head -1)）"
 }
 
+# herdr 依 herdr.lock 鎖版：官方 install.sh 只能裝最新版，所以從 GitHub release 下載指定版本並核對 SHA-256
+lock_get() { sed -n "s/^$1=//p" "$KIT/herdr.lock" | head -1; }
+sha256_of() { if command -v shasum >/dev/null; then shasum -a 256 "$1"; else sha256sum "$1"; fi | cut -d' ' -f1; }
+ensure_herdr() {
+  [ -f "$KIT/herdr.lock" ] || die "找不到 ${KIT}/herdr.lock"
+  local ver; ver="$(lock_get version)"
+  # 只接受 stable 的 x.y.z；preview 的 tag 不符合這個格式
+  [[ "$ver" =~ ^([0-9]+)\.([0-9]+)\.([0-9]+)$ ]] || die "herdr.lock 的 version（${ver}）不是 stable 版號 x.y.z"
+  local mj=${BASH_REMATCH[1]} mn=${BASH_REMATCH[2]} pt=${BASH_REMATCH[3]}
+  # herdr-synapse 只支援 herdr 0.8.2～0.9.x（它的 README），超出範圍團隊會起不來
+  if ! { [ "$mj" = 0 ] && { [ "$mn" = 9 ] || { [ "$mn" = 8 ] && [ "$pt" -ge 2 ]; }; }; }; then
+    die "herdr.lock 的版本 ${ver} 超出 herdr-synapse 支援的 0.8.2～0.9.x，請改回支援的版本"
+  fi
+  local os arch
+  case "$(uname -s)" in Darwin) os=macos ;; Linux) os=linux ;; *) die "不支援的系統 $(uname -s)" ;; esac
+  case "$(uname -m)" in arm64|aarch64) arch=aarch64 ;; x86_64|amd64) arch=x86_64 ;; *) die "不支援的 CPU $(uname -m)" ;; esac
+  local asset="herdr-${os}-${arch}" want; want="$(lock_get "sha256-${os}-${arch}")"
+  [ -n "$want" ] || die "herdr.lock 沒有 sha256-${os}-${arch}"
+
+  local cur_path cur=""
+  cur_path="$(command -v herdr || true)"
+  [ -z "$cur_path" ] && [ -x "$BIN/herdr" ] && cur_path="$BIN/herdr"
+  if [ -n "$cur_path" ]; then
+    cur="$("$cur_path" --version 2>/dev/null | awk '{print $NF}' || true)"
+    if [ "$cur" = "$ver" ]; then ok "herdr ${ver}（符合 herdr.lock）"; return 0; fi
+    # 只換 kit 管理的 ~/.local/bin/herdr；brew 等其他來源的不動，避免 PATH 上出現兩個版本
+    [ "$cur_path" = "$BIN/herdr" ] || die "herdr 在 ${cur_path}（版本 ${cur:-不明}），不是 kit 管理的 ${BIN}/herdr；請先移除它（例如 brew uninstall herdr）再重跑"
+    ask "目前 herdr 是 ${cur:-不明} 版，herdr.lock 鎖定 ${ver}，要換成 ${ver} 嗎？（舊檔會備份）" \
+      || die "herdr 版本 ${cur:-不明} 和 herdr.lock 的 ${ver} 不符，已停止；要沿用目前版本，請改 herdr.lock 並提交"
+  fi
+
+  echo "  下載 herdr ${ver}（${asset}）"
+  local tmp; tmp="$(mktemp -d)"
+  curl -fsSL --retry 2 -o "$tmp/herdr" "https://github.com/herdrdev/herdr/releases/download/v${ver}/${asset}" \
+    || { rm -rf "$tmp"; die "下載 herdr ${ver} 失敗，請確認網路"; }
+  local got; got="$(sha256_of "$tmp/herdr")"
+  [ "$got" = "$want" ] || { rm -rf "$tmp"; die "herdr 檔案的 SHA-256 不符（預期 ${want}，實際 ${got}），已停止，沒有安裝"; }
+  chmod +x "$tmp/herdr"
+  [ "$("$tmp/herdr" --version 2>/dev/null | awk '{print $NF}')" = "$ver" ] || { rm -rf "$tmp"; die "下載的 herdr 版本不是 ${ver}，已停止"; }
+  mkdir -p "$BIN"
+  if [ -e "$BIN/herdr" ]; then
+    local bak; bak="$BIN/herdr.bak-$(date +%Y%m%d%H%M%S)"
+    cp -p "$BIN/herdr" "$bak" && warn "舊的 herdr（${cur:-不明} 版）已備份到 ${bak}"
+  fi
+  # mv 是原子替換：已在跑的 herdr 繼續用舊檔，重開 herdr 後才是新版
+  mv -f "$tmp/herdr" "$BIN/herdr"; rm -rf "$tmp"
+  case ":$PATH:" in *":$BIN:"*) ;; *) export PATH="$BIN:$PATH" ;; esac
+  hash -r
+  ok "herdr ${ver} → ${BIN}/herdr（已核對 SHA-256）"
+  [ -z "$cur" ] || warn "herdr 換版後，已開著的 herdr 要重開才會用新版；herdr 整合要重裝（完整執行 install.sh 會自動做，--herdr-only 時請手動：herdr integration install claude）"
+}
+
 echo "== 0 檢查必要工具"
-command -v herdr >/dev/null || { echo "找不到 herdr，請先依 https://herdr.dev 安裝後再執行"; exit 1; }
+ensure_herdr
+[ "${1:-}" != "--herdr-only" ] || exit 0
 need git git
 need python3 python
 need node node node_ok
@@ -50,29 +107,54 @@ if ! command -v codex >/dev/null; then
   fi
 fi
 mkdir -p "$BIN"
-case ":$PATH:" in *":$BIN:"*) ;; *) warn "$BIN 不在 PATH，請在 ~/.zshrc 加上：export PATH=\"\$HOME/.local/bin:\$PATH\"";; esac
+# herdr-team-up、herdr-team-new、herdr-synapse 都裝在 $BIN；全新 Mac 的 zsh 預設不含這個資料夾
+PATH_LINE='export PATH="$HOME/.local/bin:$PATH"'
+PATH_NOTE=""
+case ":$PATH:" in
+  *":$BIN:"*) ;;
+  *)
+    if grep -qsF "$PATH_LINE" "$HOME/.zprofile"; then
+      PATH_NOTE="~/.zprofile 已有 PATH 設定，請開新的終端機視窗再做下一步"
+    elif ask "${BIN} 不在 PATH，要寫入 ~/.zprofile 嗎？（加一行：${PATH_LINE}）"; then
+      printf '\n# herdr-team-kit：herdr-team-up 等指令\n%s\n' "$PATH_LINE" >> "$HOME/.zprofile"
+      ok "已寫入 ~/.zprofile"
+      PATH_NOTE="已把 ${BIN} 加進 ~/.zprofile，請開新的終端機視窗再做下一步"
+    else
+      PATH_NOTE="${BIN} 不在 PATH，herdr-team-up 會找不到。請手動執行：
+     echo '${PATH_LINE}' >> ~/.zprofile
+     然後開新的終端機視窗再做下一步"
+    fi
+    warn "$PATH_NOTE"
+    export PATH="$BIN:$PATH" ;;
+esac
 
 echo "== 1 herdr-synapse 外掛"
 if herdr plugin list 2>/dev/null | grep -q '^- herdr-synapse '; then
   ok "已安裝，略過"
 else
-  herdr plugin install "$SYNAPSE_REPO" --ref "$SYNAPSE_REF" -y
+  herdr plugin install "$SYNAPSE_REPO" --ref "$SYNAPSE_REF" -y || die "herdr-synapse 外掛安裝失敗，請手動：herdr plugin install $SYNAPSE_REPO --ref $SYNAPSE_REF -y"
 fi
-PLUG="$(ls -d "$HOME"/.config/herdr/plugins/github/herdr-synapse-* 2>/dev/null | head -1)"
-[ -n "$PLUG" ] || { echo "找不到 herdr-synapse 外掛目錄，安裝可能失敗"; exit 1; }
-"$PLUG/bin/herdr-synapse" install-cli --yes --dir "$BIN" >/dev/null && ok "herdr-synapse 指令 → $BIN"
+# 找不到時 ls 會失敗；加 || true 才不會在 set -e 下沒說明就結束
+PLUG="$(ls -d "$HOME"/.config/herdr/plugins/github/herdr-synapse-* 2>/dev/null | head -1)" || true
+[ -n "$PLUG" ] || die "找不到 herdr-synapse 外掛目錄（$HOME/.config/herdr/plugins/github/herdr-synapse-*），外掛可能沒裝成功；請用 herdr plugin list 確認"
+"$PLUG/bin/herdr-synapse" install-cli --yes --dir "$BIN" >/dev/null || die "herdr-synapse 指令安裝失敗，請手動：$PLUG/bin/herdr-synapse install-cli --yes --dir $BIN"
+ok "herdr-synapse 指令 → $BIN"
 
 echo "== 2 herdr 與 Claude／Codex 的整合、團隊 hook"
 if command -v claude >/dev/null; then
-  herdr integration install claude && ok "herdr integration（claude）"
-  "$BIN/herdr-synapse" hooks install claude && ok "herdr-synapse hook（claude）"
+  # 這兩步失敗時成員收不到看板通知，必須停下
+  herdr integration install claude || die "herdr 的 Claude 整合安裝失敗，請手動：herdr integration install claude"
+  ok "herdr integration（claude）"
+  "$BIN/herdr-synapse" hooks install claude || die "herdr-synapse 的 Claude hook 安裝失敗，請手動：$BIN/herdr-synapse hooks install claude"
+  ok "herdr-synapse hook（claude）"
 fi
 if command -v codex >/dev/null; then
   herdr integration install codex && ok "herdr integration（codex）" || warn "codex 整合安裝失敗，可稍後手動：herdr integration install codex"
 fi
 
 echo "== 3 claude-mods（任務牆、交接按鈕、用量列、提示高亮）"
-if [ -d "$HOME/claude-mods" ] && ! diff -rq "$KIT/claude-mods" "$HOME/claude-mods" >/dev/null 2>&1; then
+if [ -d "$HOME/claude-mods" ] && ! diff -rq -x .DS_Store -x node_modules "$KIT/claude-mods" "$HOME/claude-mods" >/dev/null 2>&1; then
+  # 排除項和 snapshot-team.sh 一致；否則用 Finder 打開過就每次都判定不同、多一份備份
   bak="$HOME/claude-mods.bak-$(date +%Y%m%d%H%M%S)"
   mv "$HOME/claude-mods" "$bak" && warn "既有 ~/claude-mods 已備份到 $bak"
 fi
@@ -100,3 +182,4 @@ echo
 echo "安裝完成。接著把專案 clone 下來，再依 README 的「還原團隊」步驟執行："
 echo "  1) 在 herdr 以外的終端機：cd <專案> && herdr-team-up <團隊名>"
 echo "  2) 團隊建好後：$KIT/restore-team.sh <團隊名> <專案路徑>"
+[ -z "$PATH_NOTE" ] || { echo; warn "$PATH_NOTE"; }
