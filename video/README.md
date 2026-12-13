# HUSTory 发布视频

成片：[`docs/video/hustory-launch.mp4`](../docs/video/hustory-launch.mp4)。1920×1080、60fps、56 秒、120 BPM（每拍 15 帧）、无旁白。

画面里的地图、楼栋、地标、路线、故事、头像、印章、界面全部是产品真实资产与真实数据（从运行中的服务拉取），不是另画一套。视频层只加了动感大字、探索层级面板、印章托盘和收尾画面。

## 结构

| 路径 | 作用 |
| --- | --- |
| `video/launch/timeline.js` | 唯一时间轴：分段、镜头落点、盖章、点赞等事件时刻 |
| `video/launch/core.js` `world.js` `ui.js` `vfx.js` `main.js` | 合成页：确定性 `window.render(t)`，任何一帧都能单独重现 |
| `video/launch/index.html` `comp.css` | 舞台（1280×720 逻辑尺寸，按 1.5 倍出 1080p），直接 link 产品的 `/game/styles/*.css` |
| `video/launch/assets/` | 2× 地形与植被、矢量楼栋、标签层（由地图生成器额外输出） |
| `video/launch/data.json` `data.js` | 从服务拉到的真实地点、故事、路线 |
| `video/audio/synth.py` | 配乐与音效（numpy/scipy 合成，事件与时间轴对齐） |
| `video/render.mjs` `blend.py` | 静态服务 + Playwright 逐帧截图（甩镜帧做多重采样平均成运动模糊） |
| `video/encode.sh` | 帧序列 + 配乐 → H.264/AAC，BT.601 全范围转 BT.709 有限范围 |
| `video/rebuild.sh` | 微调入口：重渲某一段的帧，再编码成片 |
| `video/fetch-data.mjs` `build-icons.mjs` `subset-fonts.py` | 拉数据、生成图标表、字体子集化 |

## 分镜

| 时间 | 内容 |
| --- | --- |
| 0–8s | 钩子：你的校园有多大？733 栋楼 · 3045 段路；放大一点，楼就长出来 |
| 8–16s | 镜头越过四个层级，学院教学楼 → 宿舍 → 食堂运动场 → 其余，共 590 栋逐栋长出 |
| 16–24s | 地标巡礼：南大门、醉晚亭、校史馆、青年园、爱因斯坦广场，逐一盖章 |
| 24–32s | 跟着松鼠沿真实路线从中心操场走到南大门（739 米），到达盖章「足迹 +1」 |
| 32–40s | 写故事：发布「南大门的第一天」，获赞超过上一任，成为占领者 |
| 40–48s | 被看见：地图上冒出别人的故事，有人路过点赞，足迹一路点亮 |
| 48–56s | 手账收尾：HUSTory · 把校园走成你的故事 |

## 复现

```bash
WORK=${WORK:-/tmp/vrender}; mkdir -p "$WORK"
pnpm db:reset && pnpm start --port 3100      # 数据源
node video/fetch-data.mjs                     # → video/launch/data.json + data.js
GAME_VIDEO_DIR=video/launch/assets node scripts/game/build-map.mjs   # 2× 素材与矢量楼栋（默认产物不变）
node video/refine-landmarks.mjs               # 青年园/爱因斯坦使用精致 PNG；视频移除指定地标
node video/build-icons.mjs
python3 video/audio/synth.py                  # → video/audio/bgm.wav（未纳入版本库）
python3 video/subset-fonts.py --src <原始字体目录>   # 字体瘦身（改过文案后要重跑，必须从原始字体出发）
# 响度归一到 -14 LUFS（两遍，第二遍用第一遍的测量值做线性增益）
ffmpeg -i video/audio/bgm.wav -af loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json -f null -
ffmpeg -i video/audio/bgm.wav -ar 48000 -af "loudnorm=I=-14:TP=-1.5:LRA=11:measured_I=-10.63:measured_TP=0.68:measured_LRA=5.10:measured_thresh=-20.67:offset=-0.77:linear=true" "$WORK/bgm-norm.wav"
node video/render.mjs --frames "$WORK/frames" --from 0 --to 56 --fps 60 --scale 1.5 --timeout 10000 --maxage 25 --resume 1
bash video/encode.sh "$WORK/frames" "$WORK/bgm-norm.wav" docs/video/hustory-launch.mp4
```

整片渲染约 15 分钟，编码约 4 分钟。单帧检查：`node video/render.mjs --stills 8.5,30.2 --out /tmp/vshots`。

## 微调

合成页是确定性的：`render(t)` 只依赖 t，同一帧重渲出来与原来的逐字节相同（已抽 30 帧验证）。所以改动只需要重渲受影响的时段，不用整片重来。

```bash
WORK=<过程目录>                              # 里面有 frames/（3360 帧）和 audio/bgm-norm.wav
node video/render.mjs --stills 17.5,18.2 --out /tmp/vshots   # 先看单帧效果
WORK=<过程目录> SKIP_ENCODE=1 bash video/rebuild.sh 16 24   # 只重渲 16–24 秒
WORK=<过程目录> MASTER=<母版.mp4> bash video/rebuild.sh 16 24   # 重渲 + 仓库版 + 母版
```

| 想改什么 | 改哪里 | 重渲范围 |
| --- | --- | --- |
| 大字文案、位置、出现时刻 | `video/launch/vfx.js` 的 `CAPS` | 该大字所在的时段 |
| 大字入场/退场、斜切冲击底、错版阴影 | `video/launch/vfx.js` 的 `X.update`、`video/launch/comp.css` 的 `.cap` | 大字出现的全部时段（当前为 0–52 秒） |
| 青年园与爱因斯坦的精致地标 | `video/refine-landmarks.mjs`、`video/launch/assets/labels.svg` | 8–52 秒 |
| 镜头运动 | `video/launch/main.js` 的 `buildKeys()` | 受影响的时段（镜头是连续的，跨段要一起重渲） |
| 楼栋弹出节奏、标签、气泡、路线 | `video/launch/world.js`、`timeline.js` | 受影响的时段 |
| 地点卡、发布弹窗、手账里的文字 | `video/launch/ui.js`、`data.json` | 32–52 秒 |
| 配乐、音效 | `video/audio/synth.py` | 不用重渲，重新合成 + 归一 + 编码 |

改文案后如果出现新字符，要先 `python3 video/subset-fonts.py --src <原始字体目录>` 补字；已经瘦过身的字体不能再补。

本机的过程产物放在仓库外的 `本地-不上传/发布视频/过程/`：`frames/`（3360 帧，2.2 GB）、`audio/`（原始与归一化配乐）、`fonts-original/`（三款原始字体）、`checks/`（抽帧检查图与联系表）、`logs/`、`tools/`（抽帧核对用的小工具）。

## 踩过的坑

- **页面开久后截图会卡死**：无头 Chromium 页面存活 45–56 秒后 `page.screenshot` 偶发不返回，与画面内容无关。`--maxage 25` 每 25 秒主动重开页面，另有单帧超时与重试兜底。
- **不要并行渲染**：多进程同时抓帧比单进程慢三倍（软件光栅互相抢核）。
- **中文路径**：`new URL(import.meta.url).pathname` 会做百分号编码，静态服务根目录要改用 `fileURLToPath`。
- **渲染期间不要改 `video/launch/*`**：页面每 25 秒重载一次，会读到改动导致前后帧不一致。
- **JPEG 帧的色彩范围**：抓帧是 BT.601 全范围，编码时转 BT.709 有限范围并打标，否则播放器偏色。

## 素材与许可

字体均为 SIL OFL 1.1，许可证在 `video/launch/fonts/OFL-*.txt`：Noto Sans SC、缝合像素字体（Fusion Pixel）、得意黑（Smiley Sans）。其余画面资产来自本仓库的地图生成器与 `public/game/`。
