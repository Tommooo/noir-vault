"""Cuts the two typefaces down to the letters, weights and widths the shop uses.
Needs fonttools and brotli.  python scripts/build-font.py <bodoni-moda-heavy.ttf>
Mona Sans keeps the name "Mona" for the full typeface, so the cut-down copy has its own name.
The heavy one is Bodoni Moda at its fattest, the same letters as the poster."""
import os
import sys

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

SOURCE = "node_modules/@fontsource-variable/mona-sans/files/mona-sans-latin-wdth-normal.woff2"
KEEP = set(range(0x20, 0x7F)) | {0xA0, 0xA3, 0xA9, 0xB7, 0xD7, 0xE9, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2022, 0x2026, 0x20AC, 0x2212}


def cut(font, out, letters, features, name):
    options = subset.Options()
    options.layout_features = features
    options.name_IDs = [0, 1, 2, 3, 4, 6, 13, 14]
    cutter = subset.Subsetter(options)
    cutter.populate(unicodes=letters)
    cutter.subset(font)
    for record in font["name"].names:
        if record.nameID in (1, 4):
            record.string = name
        elif record.nameID in (3, 6):
            record.string = name.replace(" ", "")
    font.flavor = "woff2"
    font.save(out)
    print(out, os.path.getsize(out) // 1024, "KB")


text = instancer.instantiateVariableFont(TTFont(SOURCE), {"wght": (400, 900), "wdth": (75, 100)})
cut(text, "src/fonts/vault-sans.woff2", KEEP, ["kern", "liga", "calt", "tnum", "ccmp", "locl", "mark", "mkmk"], "Vault Sans")
if len(sys.argv) > 1:
    capitals = {ord(c) for c in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789 .,?!&’'×£-"}
    cut(TTFont(sys.argv[1]), "src/fonts/vault-note.woff2", capitals, ["kern"], "Vault Note")
