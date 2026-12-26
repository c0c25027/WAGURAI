#!/usr/bin/env bash
# =====================================================================
# setup.sh
#
# 目的:
#   clone した直後に1回実行する、初回の準備です。CI からも実行します。
#
# 動作:
#   1. Node.js(22 以上)と npm の有無を確認します
#   2. package-lock.json のとおりに、依存を導入します(npm ci)
#   3. 遊べる形(dist/)を作ります(npm run build)
#
# 戻り値:
#   0: 完了 / 1: Node.js がない・古い、または導入やビルドの失敗
# =====================================================================
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source-path=SCRIPTDIR
source "$SCRIPT_DIR/lib/common.sh"

# 必要な Node.js の、最も低いメジャー版です
readonly NODE_MIN=22

# ---------------------------------------------------------------------
# check_node: Node.js の有無と版を確かめます。足りなければ終了します。
#   引数: なし
# ---------------------------------------------------------------------
check_node() {
  pt_has node || pt_die 1 "Node.js が見つかりません。${NODE_MIN} 以上を導入してください: https://nodejs.org/"
  local major
  major="$(node -p 'process.versions.node.split(".")[0]')"
  [[ "$major" -ge "$NODE_MIN" ]] || pt_die 1 "Node.js ${NODE_MIN} 以上が必要です(現在 ${major})。"
}

# ---------------------------------------------------------------------
# main: 準備を順に行います。
# ---------------------------------------------------------------------
main() {
  cd "$(pt_root)"
  check_node
  npm ci --no-fund --no-audit
  npm run build
  pt_info "準備ができました。npm start で起動し、http://127.0.0.1:8123/ を開きます。"
}

main "$@"
