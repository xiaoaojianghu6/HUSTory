#!/usr/bin/env python3
"""Generate the print-safe repository QR used by the A4 poster."""
from pathlib import Path
import qrcode
from qrcode.constants import ERROR_CORRECT_Q

ROOT = Path(__file__).resolve().parents[2]
URL = "https://github.com/xiaoaojianghu6/HUSTory#本地运行"
qr = qrcode.QRCode(version=None, error_correction=ERROR_CORRECT_Q, box_size=16, border=4)
qr.add_data(URL)
qr.make(fit=True)
img = qr.make_image(fill_color="#403024", back_color="#fff9ec").convert("RGB")
out = ROOT / "docs/poster/qr.png"
img.save(out)
print(f"{out}: {img.width}x{img.height}, {qr.modules_count} modules, {URL}")
try:
    import cv2
    import numpy as np
    decoded = cv2.QRCodeDetector().detectAndDecode(np.array(img)[:, :, ::-1])[0]
    assert decoded == URL, decoded
    print("OpenCV decode: OK")
except ImportError:
    print("OpenCV not installed; generation complete, decode check skipped")
