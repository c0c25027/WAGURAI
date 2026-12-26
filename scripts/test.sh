#!/usr/bin/env bash
# =====================================================================
# test.sh
#
# 目的:
#   すべてのテストを実行する入口です。CI(.github/workflows/ci.yml)からも実行します。
#
# 実行するもの:
#   1. ビルドの結果(dist/)に、必要なファイルがそろっていること
#   2. tests/*.test.mjs(規則・記録・画質の調整のテスト)
#
# 戻り値:
#   0: すべて成功 / 1: 失敗、またはテストが0件
# =====================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source-path=SCRIPTDIR
source "$SCRIPT_DIR/lib/common.sh"

# ---------------------------------------------------------------------
# check_dist: 遊ぶために必要なファイルが、dist/ にそろっているかを確かめます。
#   引数: なし
#   戻り値: 足りないときは、名前を出して終了コード1で終了します
# ---------------------------------------------------------------------
check_dist() {
  local f
  for f in index.html app.js style.css audio/list.json video/gold_skill.webm video/d_void_trait.webm LICENSES.txt; do
    [[ -s "dist/$f" ]] || pt_die 1 "dist/$f がありません。先に npm run build を実行してください。"
  done
}

# ---------------------------------------------------------------------
# main: テストを実行します。
# ---------------------------------------------------------------------
main() {
  cd "$(pt_root)"
  check_dist
  compgen -G 'tests/*.test.mjs' >/dev/null || pt_die 1 "テストが1件もありません。"
  npm test
  pt_info "OK: すべてのテストが成功しました。"
}

main "$@"
