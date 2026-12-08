#!/usr/bin/env bash
# 在「新電腦」執行一次：安裝 herdr 團隊工具（herdr-synapse 外掛、Claude/Codex 整合與 hook、claude-mods、任務牆、團隊範本）。
# 前提：已安裝 herdr、python3、node（22.6 以上，任務牆用 TypeScript 直接執行）、Claude Code（claude），選配 Codex（codex）。
# 可重複執行；既有的 ~/claude-mods 會先備份。
set -euo pipefail
KIT="$(cd "$(dirname "$0")" && pwd)"
SYNAPSE_REPO="vitalysim/herdr-synapse"
SYNAPSE_REF="395b44c21a47a67a2303da3ae6b461ce7ffcb8f6"   # 原電腦使用的版本
BIN="$HOME/.local/bin"
ok()   { printf '  ✓ %s\n' "$1"; }
warn() { printf '  ⚠ %s\n' "$1"; }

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

echo "== 0 檢查必要工具"
command -v herdr >/dev/null || { echo "找不到 herdr，請先依 https://herdr.dev 安裝後再執行"; exit 1; }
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
case ":$PATH:" in *":$BIN:"*) ;; *) warn "$BIN 不在 PATH，請在 ~/.zshrc 加上：export PATH=\"\$HOME/.local/bin:\$PATH\"";; esac

echo "== 1 herdr-synapse 外掛"
if herdr plugin list 2>/dev/null | grep -q '^- herdr-synapse '; then
  ok "已安裝，略過"
else
  herdr plugin install "$SYNAPSE_REPO" --ref "$SYNAPSE_REF" -y
fi
PLUG="$(ls -d "$HOME"/.config/herdr/plugins/github/herdr-synapse-* 2>/dev/null | head -1)"
[ -n "$PLUG" ] || { echo "找不到 herdr-synapse 外掛目錄，安裝可能失敗"; exit 1; }
"$PLUG/bin/herdr-synapse" install-cli --yes --dir "$BIN" >/dev/null && ok "herdr-synapse 指令 → $BIN"

echo "== 2 herdr 與 Claude／Codex 的整合、團隊 hook"
if command -v claude >/dev/null; then
  herdr integration install claude && ok "herdr integration（claude）"
  "$BIN/herdr-synapse" hooks install claude && ok "herdr-synapse hook（claude）"
fi
if command -v codex >/dev/null; then
  herdr integration install codex && ok "herdr integration（codex）" || warn "codex 整合安裝失敗，可稍後手動：herdr integration install codex"
fi

echo "== 3 claude-mods（任務牆、交接按鈕、用量列、提示高亮）"
if [ -d "$HOME/claude-mods" ] && ! diff -rq "$KIT/claude-mods" "$HOME/claude-mods" >/dev/null 2>&1; then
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
