#!/usr/bin/env bash
# 帧序列 + 配乐 -> 成片。JPEG 帧是 BT.601 全范围，这里转成 BT.709 有限范围并打标，避免播放器偏色。
# 用法：bash video/encode.sh [frames_dir] [bgm.wav] [out.mp4]
#   CRF=18 TUNE=animation  仓库里的成片（体积优先，像素风用 animation 调优）
#   CRF=16 TUNE=animation  本地母版
set -euo pipefail
FRAMES=${1:-/tmp/vrender/frames}
BGM=${2:-/tmp/vrender/bgm-norm.wav}
OUT=${3:-docs/video/hustory-launch.mp4}
CRF=${CRF:-24}
TUNE=${TUNE:-animation}
mkdir -p "$(dirname "$OUT")"

ffmpeg -hide_banner -y -framerate 60 -i "$FRAMES/f%05d.jpg" -i "$BGM" \
  -vf "scale=in_color_matrix=bt601:in_range=full:out_color_matrix=bt709:out_range=tv,format=yuv420p" \
  -c:v libx264 -preset slow -tune "$TUNE" -crf "$CRF" -profile:v high -level 4.2 \
  -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest "$OUT"

echo "wrote $OUT ($(du -h "$OUT" | cut -f1))"
