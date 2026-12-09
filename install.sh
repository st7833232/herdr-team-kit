#!/usr/bin/env bash
# 在「新電腦」執行一次：安裝 herdr 團隊工具（herdr-synapse 外掛、Claude/Codex 整合與 hook、claude-mods、任務牆、團隊範本）。
# 前提：python3、node（22.6 以上，任務牆用 TypeScript 直接執行）、Claude Code（claude），選配 Codex（codex）。
# herdr 會依 herdr.lock 安裝或檢查版本（只換 ~/.local/bin/herdr，舊檔先備份）。
# 可重複執行；既有的 ~/claude-mods 會先備份。
# 只檢查／安裝鎖定版本的 herdr：./install.sh --herdr-only
set -euo pipefail
KIT="$(cd "$(dirname "$0")" && pwd)"
SYNAPSE_REPO="vitalysim/herdr-synapse"
SYNAPSE_REF="395b44c21a47a67a2303da3ae6b461ce7ffcb8f6"   # 原電腦使用的版本
BIN="$HOME/.local/bin"
ok()   { printf '  ✓ %s\n' "$1"; }
warn() { printf '  ⚠ %s\n' "$1"; }
# 必要步驟失敗：說明後以非 0 結束，不會印「安裝完成」
die()  { printf '  ✗ %s\n' "$1" >&2; exit 1; }

# 問一聲（y／Enter 同意）；沒有終端機可問（例如被其他程式呼叫）就當作不同意
ask() {
  { : </dev/tty; } 2>/dev/null || return 1
  local a; printf '%s [Y/n] ' "$1" >/dev/tty; read -r a </dev/tty || return 1
  case "$a" in ""|y|Y|yes|YES) return 0 ;; *) return 1 ;; esac
}
# 指令要「能執行」才算有：macOS 沒裝開發者工具時 /usr/bin/git、python3 只是會跳安裝視窗的空殼
works() { "$1" --version >/dev/null 2>&1; }
node_ok() { node -e 'const[a,b]=process.versions.node.split(".").map(Number);process.exit(a>22||(a===22&&b>=6)?0:1)' 2>/dev/null; }
brew_or_die() { command -v brew >/dev/null || { echo "找不到 Homebrew，請先安裝 https://brew.sh 後再執行；或自行安裝 $1"; exit 1; }; }
# need <指令> <brew 套件> [版本檢查函式]：缺少時問一聲，同意就用 brew 安裝
need() {
  local cmd=$1 pkg=$2 check=${3:-}
  if works "$cmd" && { [ -z "$check" ] || $check; }; then return 0; fi
  local why="找不到 $cmd"; works "$cmd" && why="$cmd 版本太舊（需要 node 22.6 以上，目前 $(node -v)）"
  ask "${why}，要用 brew 安裝（brew install ${pkg}）嗎？" || { echo "${why}，請安裝後再執行"; exit 1; }
  brew_or_die "$pkg"
  if works "$cmd"; then brew upgrade "$pkg" || brew install "$pkg"; else brew install "$pkg"; fi
  hash -r
  works "$cmd" && { [ -z "$check" ] || $check; } || { echo "$pkg 安裝後仍無法使用，請手動確認（which ${cmd}）"; exit 1; }
  ok "$cmd 已安裝（$("$cmd" --version 2>&1 | head -1)）"
}

# herdr 依 herdr.lock 鎖版：官方 install.sh 只能裝最新版，所以從 GitHub release 下載指定版本並核對 SHA-256
lock_get() { sed -n "s/^$1=//p" "$KIT/herdr.lock" | head -1; }
sha256_of() { if command -v shasum >/dev/null; then shasum -a 256 "$1"; else sha256sum "$1"; fi | cut -d' ' -f1; }
ensure_herdr() {
  [ -f "$KIT/herdr.lock" ] || die "找不到 ${KIT}/herdr.lock"
  local ver; ver="$(lock_get version)"
  # 只接受 stable 的 x.y.z；preview 的 tag 不符合這個格式
  [[ "$ver" =~ ^([0-9]+)\.([0-9]+)\.([0-9]+)$ ]] || die "herdr.lock 的 version（${ver}）不是 stable 版號 x.y.z"
  local mj=${BASH_REMATCH[1]} mn=${BASH_REMATCH[2]} pt=${BASH_REMATCH[3]}
  # herdr-synapse 只支援 herdr 0.8.2～0.9.x（它的 README），超出範圍團隊會起不來
  if ! { [ "$mj" = 0 ] && { [ "$mn" = 9 ] || { [ "$mn" = 8 ] && [ "$pt" -ge 2 ]; }; }; }; then
    die "herdr.lock 的版本 ${ver} 超出 herdr-synapse 支援的 0.8.2～0.9.x，請改回支援的版本"
  fi
  local os arch
  case "$(uname -s)" in Darwin) os=macos ;; Linux) os=linux ;; *) die "不支援的系統 $(uname -s)" ;; esac
  case "$(uname -m)" in arm64|aarch64) arch=aarch64 ;; x86_64|amd64) arch=x86_64 ;; *) die "不支援的 CPU $(uname -m)" ;; esac
  local asset="herdr-${os}-${arch}" want; want="$(lock_get "sha256-${os}-${arch}")"
  [ -n "$want" ] || die "herdr.lock 沒有 sha256-${os}-${arch}"

  local cur_path cur=""
  cur_path="$(command -v herdr || true)"
  [ -z "$cur_path" ] && [ -x "$BIN/herdr" ] && cur_path="$BIN/herdr"
  if [ -n "$cur_path" ]; then
    cur="$("$cur_path" --version 2>/dev/null | awk '{print $NF}' || true)"
    if [ "$cur" = "$ver" ]; then ok "herdr ${ver}（符合 herdr.lock）"; return 0; fi
    # 只換 kit 管理的 ~/.local/bin/herdr；brew 等其他來源的不動，避免 PATH 上出現兩個版本
    [ "$cur_path" = "$BIN/herdr" ] || die "herdr 在 ${cur_path}（版本 ${cur:-不明}），不是 kit 管理的 ${BIN}/herdr；請先移除它（例如 brew uninstall herdr）再重跑"
    ask "目前 herdr 是 ${cur:-不明} 版，herdr.lock 鎖定 ${ver}，要換成 ${ver} 嗎？（舊檔會備份）" \
      || die "herdr 版本 ${cur:-不明} 和 herdr.lock 的 ${ver} 不符，已停止；要沿用目前版本，請改 herdr.lock 並提交"
  fi

  echo "  下載 herdr ${ver}（${asset}）"
  local tmp; tmp="$(mktemp -d)"
  curl -fsSL --retry 2 -o "$tmp/herdr" "https://github.com/herdrdev/herdr/releases/download/v${ver}/${asset}" \
    || { rm -rf "$tmp"; die "下載 herdr ${ver} 失敗，請確認網路"; }
  local got; got="$(sha256_of "$tmp/herdr")"
  [ "$got" = "$want" ] || { rm -rf "$tmp"; die "herdr 檔案的 SHA-256 不符（預期 ${want}，實際 ${got}），已停止，沒有安裝"; }
  chmod +x "$tmp/herdr"
  [ "$("$tmp/herdr" --version 2>/dev/null | awk '{print $NF}')" = "$ver" ] || { rm -rf "$tmp"; die "下載的 herdr 版本不是 ${ver}，已停止"; }
  mkdir -p "$BIN"
  if [ -e "$BIN/herdr" ]; then
    local bak; bak="$BIN/herdr.bak-$(date +%Y%m%d%H%M%S)"
    cp -p "$BIN/herdr" "$bak" && warn "舊的 herdr（${cur:-不明} 版）已備份到 ${bak}"
  fi
  # mv 是原子替換：已在跑的 herdr 繼續用舊檔，重開 herdr 後才是新版
  mv -f "$tmp/herdr" "$BIN/herdr"; rm -rf "$tmp"
  case ":$PATH:" in *":$BIN:"*) ;; *) export PATH="$BIN:$PATH" ;; esac
  hash -r
  ok "herdr ${ver} → ${BIN}/herdr（已核對 SHA-256）"
  [ -z "$cur" ] || warn "herdr 換版後，已開著的 herdr 要重開才會用新版；herdr 整合要重裝（完整執行 install.sh 會自動做，--herdr-only 時請手動：herdr integration install claude）"
}

echo "== 0 檢查必要工具"
ensure_herdr
[ "${1:-}" != "--herdr-only" ] || exit 0
need git git
need python3 python
need node node node_ok
command -v claude >/dev/null || warn "找不到 claude（Claude Code），之後的 Claude 外掛與 hook 步驟會略過；請依官方說明安裝並登入後重跑本腳本"
if ! command -v codex >/dev/null; then
  if ask "找不到 codex（codex-reviewer 成員要用；不裝也能建團隊，只是那一格開不起來），要用 brew 安裝嗎？"; then
    brew_or_die codex
    brew install --cask codex || brew install codex || warn "codex 安裝失敗，可稍後手動安裝"
    hash -r
    command -v codex >/dev/null && ok "codex 已安裝，請執行一次 codex 登入"
  else
    warn "略過 codex：codex-reviewer 成員會無法啟動，其他成員不受影響"
  fi
fi
mkdir -p "$BIN"
# herdr-team-up、herdr-team-new、herdr-synapse 都裝在 $BIN；全新 Mac 的 zsh 預設不含這個資料夾
PATH_LINE='export PATH="$HOME/.local/bin:$PATH"'
PATH_NOTE=""
case ":$PATH:" in
  *":$BIN:"*) ;;
  *)
    if grep -qsF "$PATH_LINE" "$HOME/.zprofile"; then
      PATH_NOTE="~/.zprofile 已有 PATH 設定，請開新的終端機視窗再做下一步"
    elif ask "${BIN} 不在 PATH，要寫入 ~/.zprofile 嗎？（加一行：${PATH_LINE}）"; then
      printf '\n# herdr-team-kit：herdr-team-up 等指令\n%s\n' "$PATH_LINE" >> "$HOME/.zprofile"
      ok "已寫入 ~/.zprofile"
      PATH_NOTE="已把 ${BIN} 加進 ~/.zprofile，請開新的終端機視窗再做下一步"
    else
      PATH_NOTE="${BIN} 不在 PATH，herdr-team-up 會找不到。請手動執行：
     echo '${PATH_LINE}' >> ~/.zprofile
     然後開新的終端機視窗再做下一步"
    fi
    warn "$PATH_NOTE"
    export PATH="$BIN:$PATH" ;;
esac

echo "== 1 herdr-synapse 外掛"
if herdr plugin list 2>/dev/null | grep -q '^- herdr-synapse '; then
  ok "已安裝，略過"
else
  herdr plugin install "$SYNAPSE_REPO" --ref "$SYNAPSE_REF" -y || die "herdr-synapse 外掛安裝失敗，請手動：herdr plugin install $SYNAPSE_REPO --ref $SYNAPSE_REF -y"
fi
# 找不到時 ls 會失敗；加 || true 才不會在 set -e 下沒說明就結束
PLUG="$(ls -d "$HOME"/.config/herdr/plugins/github/herdr-synapse-* 2>/dev/null | head -1)" || true
[ -n "$PLUG" ] || die "找不到 herdr-synapse 外掛目錄（$HOME/.config/herdr/plugins/github/herdr-synapse-*），外掛可能沒裝成功；請用 herdr plugin list 確認"
"$PLUG/bin/herdr-synapse" install-cli --yes --dir "$BIN" >/dev/null || die "herdr-synapse 指令安裝失敗，請手動：$PLUG/bin/herdr-synapse install-cli --yes --dir $BIN"
ok "herdr-synapse 指令 → $BIN"

echo "== 2 herdr 與 Claude／Codex 的整合、團隊 hook"
if command -v claude >/dev/null; then
  # 這兩步失敗時成員收不到看板通知，必須停下
  herdr integration install claude || die "herdr 的 Claude 整合安裝失敗，請手動：herdr integration install claude"
  ok "herdr integration（claude）"
  "$BIN/herdr-synapse" hooks install claude || die "herdr-synapse 的 Claude hook 安裝失敗，請手動：$BIN/herdr-synapse hooks install claude"
  ok "herdr-synapse hook（claude）"
fi
if command -v codex >/dev/null; then
  herdr integration install codex && ok "herdr integration（codex）" || warn "codex 整合安裝失敗，可稍後手動：herdr integration install codex"
fi

echo "== 3 claude-mods（任務牆、交接按鈕、用量列、提示高亮）"
if [ -d "$HOME/claude-mods" ] && ! diff -rq -x .DS_Store -x node_modules "$KIT/claude-mods" "$HOME/claude-mods" >/dev/null 2>&1; then
  # 排除項和 snapshot-team.sh 一致；否則用 Finder 打開過就每次都判定不同、多一份備份
  bak="$HOME/claude-mods.bak-$(date +%Y%m%d%H%M%S)"
  mv "$HOME/claude-mods" "$bak" && warn "既有 ~/claude-mods 已備份到 $bak"
fi
rsync -a "$KIT/claude-mods/" "$HOME/claude-mods/"
for f in herdr-team-new herdr-team-up herdr-idle-watch herdr-upgrade; do
  [ -f "$HOME/claude-mods/task-wall/bin/$f" ] && ln -sf "$HOME/claude-mods/task-wall/bin/$f" "$BIN/$f"
done
ok "herdr-team-new / herdr-team-up / herdr-idle-watch → $BIN"
herdr plugin link "$HOME/claude-mods/task-wall/herdr-plugin" --enabled >/dev/null 2>&1 \
  && ok "任務牆自動啟動外掛（herdr 重開後自動打開任務牆）" || warn "任務牆外掛連結失敗，可手動：herdr plugin link ~/claude-mods/task-wall/herdr-plugin --enabled"

if command -v claude >/dev/null; then
  claude plugin marketplace add "$HOME/claude-mods" >/dev/null 2>&1 || true
  for p in task-wall handoff usage-band prompt-highlight; do
    claude plugin install "$p@local-mods" >/dev/null 2>&1 && ok "Claude 外掛 $p" || warn "Claude 外掛 $p 安裝失敗，可手動：claude plugin install $p@local-mods"
  done
fi

echo "== 4 團隊範本"
TPL="$HOME/.config/herdr/plugins/config/herdr-synapse/templates"
mkdir -p "$TPL"
rsync -a "$KIT/herdr-synapse/templates/" "$TPL/" && ok "範本 → $TPL"

echo
echo "安裝完成。接著把專案 clone 下來，再依 README 的「還原團隊」步驟執行："
echo "  1) 在 herdr 以外的終端機：cd <專案> && herdr-team-up <團隊名>"
echo "  2) 團隊建好後：$KIT/restore-team.sh <團隊名> <專案路徑>"
[ -z "$PATH_NOTE" ] || { echo; warn "$PATH_NOTE"; }
