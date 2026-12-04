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

echo "== 0 檢查必要工具"
for c in herdr python3 node git; do
  command -v "$c" >/dev/null || { echo "找不到 ${c}，請先安裝再執行（herdr：https://herdr.dev）"; exit 1; }
done
command -v claude >/dev/null || warn "找不到 claude（Claude Code），之後的 Claude 外掛與 hook 步驟會略過"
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
