#!/usr/bin/env bash
# 微调后重出片：重渲 [from, to) 秒的帧，再编码仓库版（可选母版）。
#
# 用法（在仓库根目录跑）：
#   WORK=<过程目录> bash video/rebuild.sh                 # 整片重渲 + 编码
#   WORK=<过程目录> bash video/rebuild.sh 16 24           # 只重渲 16–24 秒（改了那段的大字/镜头时用）
#   WORK=<过程目录> MASTER=<母版.mp4> bash video/rebuild.sh 16 24
#   WORK=<过程目录> SKIP_ENCODE=1 bash video/rebuild.sh 0 2   # 只重渲帧，先抽帧看效果
#
# WORK 里要有 frames/（f00000.jpg 起）和 audio/bgm-norm.wav。
# render.mjs 的 --resume 会跳过已存在的帧，所以这里先把要重渲的帧删掉。
# 帧号 = 秒 × 60；改完 video/launch/* 后可以先用
#   node video/render.mjs --stills 17.5,18.2 --out /tmp/vshots
# 看单帧效果，再决定重渲哪一段。
set -euo pipefail

WORK=${WORK:?请设置 WORK：过程目录（含 frames/ 与 audio/bgm-norm.wav）}
FROM=${1:-0}
TO=${2:-56}
FRAMES="$WORK/frames"
BGM="$WORK/audio/bgm-norm.wav"
REPO_OUT=${REPO_OUT:-docs/video/hustory-launch.mp4}

[ -d "$FRAMES" ] || { echo "没有 $FRAMES" >&2; exit 1; }
[ -f "$BGM" ] || { echo "没有 $BGM（先跑 python3 video/audio/synth.py 并做响度归一）" >&2; exit 1; }

python3 - "$FRAMES" "$FROM" "$TO" <<'PY'
import os, sys
d, a, b = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
n = 0
for i in range(round(a * 60), round(b * 60)):
    p = f"{d}/f{i:05d}.jpg"
    if os.path.exists(p):
        os.remove(p)
        n += 1
print(f"removed {n} frames in [{a:g}, {b:g}) s")
PY

node video/render.mjs --frames "$FRAMES" --from "$FROM" --to "$TO" \
  --fps 60 --scale 1.5 --timeout 10000 --retries 3 --maxage 25 --resume 1

python3 - "$FRAMES" "$FROM" "$TO" <<'PY'
import os, sys
d, a, b = sys.argv[1], float(sys.argv[2]), float(sys.argv[3])
missing = [i for i in range(round(a * 60), round(b * 60)) if not os.path.exists(f"{d}/f{i:05d}.jpg")]
if missing:
    sys.exit(f"缺 {len(missing)} 帧，例如 {missing[:5]}，不编码")
print("frames ok")
PY

if [ -n "${SKIP_ENCODE:-}" ]; then
  echo "SKIP_ENCODE=1：只重渲了帧"
  exit 0
fi

bash video/encode.sh "$FRAMES" "$BGM" "$REPO_OUT"
if [ -n "${MASTER:-}" ]; then
  CRF=16 TUNE=animation bash video/encode.sh "$FRAMES" "$BGM" "$MASTER"
fi
