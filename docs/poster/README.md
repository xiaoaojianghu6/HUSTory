# HUSTory A4 产品海报

- 打印版：`hustory-poster-a4.pdf`，单页，210 × 297 mm。
- 发布图：`../screenshots/poster.png`，2480 × 3508 px（A4 / 300dpi）；`poster-a4.webp` 用于 README。
- 二维码指向公开仓库的本地运行指南：`https://github.com/xiaoaojianghu6/HUSTory#本地运行`。当前没有公网试玩地址，因此不虚构「在线体验」链接。
- 海报正文依次回答：产品是什么、解决什么问题、怎么解决问题。品牌统一为 **HUST + Story**。

## 重新导出

在仓库根目录执行（需要本机 Playwright、Chromium、Python 与 PyMuPDF）：

```bash
node docs/poster/render.mjs
```

脚本用 HTML/SVG 排版并通过浏览器输出 PNG，再用 PyMuPDF 将同一张 300dpi 图放入精确 A4 页面，避免浏览器打印分页和 SVG 缩放差异。排版源码在 `poster.html`（每次由脚本重新生成），设计说明在 `design.md`。

## 二维码

`qr.png` 使用 `qrcode` Python 包以纠错等级 Q 生成；原始 PNG 与最终 A4 PDF 都用 OpenCV `QRCodeDetector` 验证，解码结果必须与上面的 URL 完全一致。`vendor/qrcode.min.js` 与许可证保留给后续需要浏览器端重生成二维码的调整；当前海报直接使用已验证的 `qr.png`。

## 素材

上半部沿用已经确认的产品海报插画；裁切位置在原底部标签之前，不包含旧的 `HUST + history` 文案。下半部的三问、链接、品牌与页脚全部重新排版，不再使用原来的五个小标签。
