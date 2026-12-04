#!/usr/bin/env bash
# 在「新電腦」、herdr-team-up 建好團隊之後執行：把舊電腦的團隊資料帶進新團隊。
# 用法：./restore-team.sh <團隊名> <專案路徑>
#   例：./restore-team.sh flutter_point_app ~/GIT/flutter_point_app
# 帶過去的：規則與成員文件、artifacts（交接檔、截圖、審查紀錄）、CLAUDE.local.md、AGENTS.override.md、
#           舊看板與工單的完整紀錄（放在 artifacts/_previous-machine/，唯讀參考）。
# 不會覆蓋新看板：新電腦的看板從新的開始，舊的對話紀錄另存參考。
set -euo pipefail
KIT="$(cd "$(dirname "$0")" && pwd)"
team="${1:?用法：./restore-team.sh <團隊名> <專案路徑>}"
project="$(cd "${2:?用法：./restore-team.sh <團隊名> <專案路徑>}" && pwd)"
src="$KIT/teams/$team"
[ -d "$src" ] || { echo "這個庫裡沒有團隊 $team 的快照（${src}）"; exit 1; }
live="$project/.herdr-synapse/$team"
[ -d "$live" ] || { echo "專案裡還沒有團隊資料夾 ${live}，請先在 herdr 以外的終端機執行：cd $project && herdr-team-up $team"; exit 1; }

echo "== 1 專案規則檔（覆蓋 herdr-team-new 產生的空白骨架）"
for f in CLAUDE.local.md AGENTS.override.md; do
  if [ -f "$src/$f" ]; then
    [ -f "$project/$f" ] && cp "$project/$f" "$project/$f.bak-$(date +%Y%m%d%H%M%S)"
    cp "$src/$f" "$project/$f" && echo "  ✓ $f"
  fi
done

echo "== 2 團隊文件與 artifacts"
rsync -a "$src/herdr-synapse/artifacts/" "$live/artifacts/" && echo "  ✓ artifacts（交接檔、截圖、審查紀錄）"
for f in knowledge.md; do
  [ -f "$src/herdr-synapse/$f" ] && cp "$src/herdr-synapse/$f" "$live/artifacts/_previous-machine-$f"
done
mkdir -p "$live/artifacts/_previous-machine"
[ -d "$src/herdr-synapse/members" ] && rsync -a "$src/herdr-synapse/members/" "$live/artifacts/_previous-machine/members/"
[ -f "$src/herdr-synapse/board.md" ] && cp "$src/herdr-synapse/board.md" "$live/artifacts/_previous-machine/board.md"
[ -d "$src/state" ] && rsync -a "$src/state/" "$live/artifacts/_previous-machine/state/"
[ -f "$src/SNAPSHOT_AT" ] && cp "$src/SNAPSHOT_AT" "$live/artifacts/_previous-machine/SNAPSHOT_AT"
echo "  ✓ 舊看板、工單、規則紀錄 → $live/artifacts/_previous-machine/"

echo "== 3 不讓私人檔進版控"
ex="$project/.git/info/exclude"
if [ -d "$project/.git" ]; then
  mkdir -p "$(dirname "$ex")"; touch "$ex"
  for p in CLAUDE.local.md AGENTS.override.md .herdr-synapse/ '*.bak-*'; do
    grep -qxF "$p" "$ex" || echo "$p" >> "$ex"
  done
  echo "  ✓ $ex"
fi

echo
echo "完成。請在 herdr 裡讓各成員開場說："
for h in "$live"/artifacts/*-handoff.md; do
  [ -f "$h" ] && echo "  讀 $h 接手"
done
echo "（規則若要沿用舊電腦的版本，可參考 $live/artifacts/_previous-machine-knowledge.md，用 herdr-synapse knowledge 設定）"
