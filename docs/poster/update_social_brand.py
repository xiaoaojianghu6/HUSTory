#!/usr/bin/env python3
"""Keep repository social cards consistent with the HUST + Story brand."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
FONT = ROOT / "video/launch/fonts/NotoSansSC-VF.ttf"
TEXT = "HUST + Story · 属于 HUSTer 的 Story"
for name, box, size in [
    ("banner.png", (40, 130, 610, 173), 24),
    ("social.png", (64, 292, 690, 337), 28),
]:
    path = ROOT / "docs/screenshots" / name
    im = Image.open(path).convert("RGB")
    draw = ImageDraw.Draw(im)
    draw.rectangle(box, fill=(255, 245, 223))
    draw.text((box[0] + 3, box[1] + 2), TEXT, font=ImageFont.truetype(str(FONT), size), fill=(121, 80, 57))
    im.save(path)
    print(path)
