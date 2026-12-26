#!/usr/bin/env bash
# 複数の世界の画面を並べて撮り、1枚にまとめます。使い方: tools/peek.sh 出力名 画質 幅 "世界:秒,秒" ...
set -e; cd "$(dirname "$0")/.."; O=$1; Q=$2; W=$3; shift 3; node tools/build.mjs >/dev/null; rm -rf "$O"; mkdir -p "$O"
for a in "$@"; do node tools/shots.mjs "$O/${a%%:*}" "stage=${a%%:*}&q=$Q${JUMP:+&jump=$JUMP}" "${a#*:}" "$W" > "$O/${a%%:*}.log" 2>&1 & done; wait; cat "$O"/*.log
n=("$O"/*/*.jpg); ffmpeg -v error -y -pattern_type glob -i "$O/*/*.jpg" -vf "scale=960:-1,tile=2x$(( (${#n[@]}+1)/2 )):padding=4" -frames:v 1 -q:v 3 "$O/all.jpg"
