#!/usr/bin/env python3
"""按合成页实际用到的字符给三款 OFL 字体瘦身（原地覆盖 video/launch/fonts/*.ttf）。

用法：python3 video/subset-fonts.py [--dry]
原始字体在 https://github.com/notofonts/noto-cjk 、TakWolf/fusion-pixel-font 、
atelier-anchor/smiley-sans 下载，许可证见同目录 OFL-*.txt。
改了大字或界面文案后要重跑，否则缺字会回退到系统字体。
"""
import pathlib
import sys

from fontTools import subset

ROOT = pathlib.Path(__file__).resolve().parent / "launch"
FONTS = [
    "NotoSansSC-VF.ttf",
    "fusion-pixel-12px-proportional-zh_hans.ttf",
    "SmileySans-Oblique.ttf",
]
EXTRA = "0123456789%+-·，。？！：、；…—「」（）《》♥↑↓→←★☆ "


def used_chars() -> str:
    chars = set(EXTRA)
    files = [*ROOT.glob("*.js"), *ROOT.glob("*.html"), *ROOT.glob("*.css"), ROOT / "data.json"]
    for path in files:
        chars.update(path.read_text(encoding="utf-8"))
    return "".join(sorted(c for c in chars if c.isprintable() or c == " "))


def main() -> None:
    dry = "--dry" in sys.argv
    text = used_chars()
    print(f"{len(text)} chars")
    for name in FONTS:
        path = ROOT / "fonts" / name
        before = path.stat().st_size
        opts = subset.Options()
        opts.layout_features = ["*"]
        opts.notdef_outline = True
        opts.name_IDs = ["*"]
        opts.name_languages = ["*"]
        font = subset.load_font(str(path), opts)
        cmap = font.getBestCmap()
        missing = sorted({c for c in text if ord(c) not in cmap and c != " "})
        if missing:
            print(f"  {name}: 缺字（本来就回退，不影响） {' '.join(missing)}")
        sub = subset.Subsetter(opts)
        sub.populate(text=text)
        sub.subset(font)
        if dry:
            print(f"  {name}: {before} bytes -> (dry)")
            continue
        subset.save_font(font, str(path), opts)
        print(f"  {name}: {before} -> {path.stat().st_size} bytes")


if __name__ == "__main__":
    main()
