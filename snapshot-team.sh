#!/usr/bin/env bash
# 在「原本那台電腦」執行：把 herdr 團隊工具與指定團隊的狀態複製進這個庫，之後 git commit / push。
# 用法：./snapshot-team.sh <團隊名> <專案路徑>
#   例：./snapshot-team.sh flutter_point_app ~/GIT/flutter_point_app
set -euo pipefail
KIT="$(cd "$(dirname "$0")" && pwd)"
team="${1:?用法：./snapshot-team.sh <團隊名> <專案路徑>}"
project="$(cd "${2:?用法：./snapshot-team.sh <團隊名> <專案路徑>}" && pwd)"
SYN_CFG="$HOME/.config/herdr/plugins/config/herdr-synapse"
STATE="$(cat "$SYN_CFG/state-dir" 2>/dev/null || echo "$HOME/.local/state/herdr/plugins/herdr-synapse")"
TEAM_STATE="$STATE/sessions/$team/teams/$team"

echo "== 1 claude-mods（任務牆、交接按鈕等 Claude Code mods）"
rsync -a --delete --exclude .DS_Store --exclude node_modules "$HOME/claude-mods/" "$KIT/claude-mods/"

echo "== 2 herdr-synapse 團隊範本"
mkdir -p "$KIT/herdr-synapse/templates"
rsync -a --delete --exclude .DS_Store "$SYN_CFG/templates/" "$KIT/herdr-synapse/templates/"

echo "== 3 團隊 $team"
dst="$KIT/teams/$team"
mkdir -p "$dst"
rsync -a --delete --exclude .DS_Store "$project/.herdr-synapse/$team/" "$dst/herdr-synapse/"
for f in CLAUDE.local.md AGENTS.override.md; do
  [ -f "$project/$f" ] && cp "$project/$f" "$dst/$f"
done
# 看板、工單、排程、規則的完整紀錄（唯讀參考；新電腦會開新的看板）
mkdir -p "$dst/state"
if [ -d "$TEAM_STATE" ]; then
  for f in board.jsonl work.jsonl schedules.json rules.md audit.jsonl; do
    [ -f "$TEAM_STATE/$f" ] && cp "$TEAM_STATE/$f" "$dst/state/$f"
  done
  [ -d "$TEAM_STATE/instructions" ] && rsync -a --delete "$TEAM_STATE/instructions/" "$dst/state/instructions/"
else
  echo "  ⚠ 找不到 ${TEAM_STATE}，state/ 沒有備份（herdr session 名稱可能和團隊名不同）"
fi
herdr-synapse work list --all --team "$team" > "$dst/state/work-list.txt" 2>/dev/null || true
date '+%Y-%m-%d %H:%M' > "$dst/SNAPSHOT_AT"

echo "== 4 掃描機密（只警告，不中止）"
# 用 POSIX 字元類別，macOS 內建 grep 也能用；只列檔名，不印出值
if grep -rIlE 'ghp_[A-Za-z0-9]{20,}|sk-ant-[A-Za-z0-9-]{20,}|AIza[0-9A-Za-z_-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(store|key)Password[[:space:]]*=[[:space:]]*[^[:space:]]' "$KIT/claude-mods" "$KIT/teams" 2>/dev/null; then
  echo "⚠ 上面的檔案疑似含機密，提交前請先確認"
fi
# 簽章檔不該進這個庫
keys="$(find "$KIT/claude-mods" "$KIT/teams" \( -name '*.jks' -o -name '*.keystore' \) 2>/dev/null)"
if [ -n "$keys" ]; then
  printf '%s\n' "$keys"
  echo "⚠ 上面是簽章檔（.jks／.keystore），請移出後再提交"
fi
echo "完成。接著：cd $KIT && git add -A && git commit -m '更新 $team 快照' && git push"
