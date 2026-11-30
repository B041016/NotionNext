#!/usr/bin/env python3
"""Prepare your own authorized font for horizontal web rendering.
Install: python -m pip install 'fonttools[woff]'
Example: python prepare_font.py path/to/your-font.ttf --output public/fonts/lanting.woff2
The source font remains unchanged. This does not grant a font license.
"""
import argparse
from pathlib import Path
from fontTools.ttLib import TTFont

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("font")
p.add_argument("--output",default="public/fonts/lanting.woff2")
a=p.parse_args()
f=TTFont(a.font)
# Chromium's OTS rejects the supplied font's vhea 1.1. Horizontal text does
# not require the vertical-metric tables; do not use this version for vertical typesetting.
if "vhea" in f and f["vhea"].tableVersion==0x00010001:
    for tag in ("vhea","vmtx","VORG","DSIG"):
        if tag in f: del f[tag]
f.flavor="woff2"
out=Path(a.output)
out.parent.mkdir(parents=True,exist_ok=True)
f.save(out)
print("Created",out)
