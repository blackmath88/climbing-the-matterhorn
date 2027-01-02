"""Optional maintainer tool; generation itself needs only Node and bundled assets."""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent
source = Path("/usr/share/fonts/truetype/lato")
for style in ("Regular", "Bold"):
    font = TTFont(source / f"Lato-{style}.ttf", recalcTimestamp=False)
    options = subset.Options()
    options.layout_features = []
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    sub = subset.Subsetter(options)
    sub.populate(unicodes=[*range(32, 127), *range(160, 256), 0x152, 0x153,
                           0x2013, 0x2019, 0x2022, 0x20ac, 0x2192])
    sub.subset(font)
    names = {1: "Notice Lab", 2: style, 3: f"NoticeLab-{style}-fixture-1",
             4: f"Notice Lab {style}", 6: f"NoticeLab-{style}"}
    for record in font["name"].names:
        if record.nameID in names:
            record.string = names[record.nameID].encode(record.getEncoding())
    font.save(root / f"NoticeLab-{style}.ttf")
