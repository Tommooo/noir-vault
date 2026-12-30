"""Cuts the text typeface down to the letters, weights and widths the shop uses.
Needs fonttools and brotli.  python scripts/build-font.py
The licence reserves the name "Mona" for the full typeface, so the cut-down copy has its own name."""
import os

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SOURCE = "node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-wdth-normal.woff2"
OUT = "src/fonts/vault-sans.woff2"
KEEP = set(range(0x20, 0x7F)) | {0xA0, 0xA3, 0xA9, 0xB7, 0xD7, 0xE9, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x20AC, 0x2212}

font = instancer.instantiateVariableFont(TTFont(SOURCE), {"wght": (400, 800), "wdth": (100, 125)})
options = subset.Options()
options.layout_features = ["kern", "liga", "calt", "tnum", "ccmp", "locl", "mark", "mkmk"]
options.name_IDs = [0, 1, 2, 3, 4, 6, 13, 14]
cutter = subset.Subsetter(options)
cutter.populate(unicodes=KEEP)
cutter.subset(font)
for record in font["name"].names:
    if record.nameID in (1, 4):
        record.string = "Vault Sans"
    elif record.nameID in (3, 6):
        record.string = "VaultSans"
font.flavor = "woff2"
font.save(OUT)
print(OUT, os.path.getsize(OUT) // 1024, "KB")
