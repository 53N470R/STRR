"""Generate only the font weights used by STRR, retaining glyphs and optical size.

Optional maintenance tool: requires fontTools with WOFF2 support; not part of
the npm build. The committed font lets Cloudflare builds stay Node-only.
"""
from pathlib import Path
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

root = Path(__file__).resolve().parents[1]
fonts = [
    ('newsreader', 'newsreader-latin-opsz-normal.woff2', 'newsreader-latin-400-opsz.woff2', 400),
    ('inter', 'inter-latin-wght-normal.woff2', 'inter-latin-400-600.woff2', (400, 600)),
    ('jetbrains-mono', 'jetbrains-mono-latin-wght-normal.woff2', 'jetbrains-mono-latin-400-500.woff2', (400, 500)),
]
for family, original, output, weight in fonts:
    package = root / f'node_modules/@fontsource-variable/{family}'
    source = package / 'files' / original
    target = root / 'src/fonts' / output
    font = TTFont(source, recalcTimestamp=False)
    optimized = instantiateVariableFont(font, {'wght': weight}, inplace=False)
    assert font.getBestCmap() == optimized.getBestCmap()
    assert font['hmtx'].metrics == optimized['hmtx'].metrics
    target.parent.mkdir(parents=True, exist_ok=True)
    optimized.flavor = 'woff2'
    optimized.save(target)
    licenses = root / 'public/font-licenses'
    licenses.mkdir(parents=True, exist_ok=True)
    (licenses / f'{family}-OFL.txt').write_bytes((package / 'LICENSE').read_bytes())
    print(f'{family}: {source.stat().st_size:,} -> {target.stat().st_size:,} bytes; weight {weight}.')
