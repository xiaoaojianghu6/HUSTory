#!/usr/bin/env python3
"""运动模糊用：把若干张同一帧的子采样图平均成一张。
stdin 每行一个 JSON：{"ins": [...], "out": "..."}，完成后在 stdout 打印 ok。"""
import json
import sys

from PIL import Image


def main():
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        job = json.loads(line)
        imgs = [Image.open(p).convert("RGB") for p in job["ins"]]
        acc = imgs[0]
        for k, im in enumerate(imgs[1:], start=1):
            acc = Image.blend(acc, im, 1.0 / (k + 1))
        acc.save(job["out"], quality=97, subsampling=0)
        sys.stdout.write("ok\n")
        sys.stdout.flush()


if __name__ == "__main__":
    main()
