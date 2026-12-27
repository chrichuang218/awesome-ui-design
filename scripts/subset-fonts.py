"""生成站点使用的子集字体（可选步骤，仅在标题出现新汉字时需要重跑）。

依赖：pip install fonttools brotli
用法：python scripts/subset-fonts.py <MonaSans[wdth,wght].ttf> <NotoSansSC[wght].ttf>
两份源字体均采用 SIL OFL 1.1；子集改名后发布，许可见 public/fonts/。
"""
import re
import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'public' / 'fonts'


def rename(font, family):
    for record in font['name'].names:
        if record.nameID in (1, 3, 4, 6, 16, 25):
            record.string = family.replace(' ', '') if record.nameID in (6, 25) else family


def save(font, text, family, target):
    options = subset.Options(flavor='woff2', layout_features=['kern', 'liga', 'calt', 'ccmp', 'locl', 'mark', 'tnum'], name_IDs=['*'])
    tool = subset.Subsetter(options)
    tool.populate(text=text)
    tool.subset(font)
    rename(font, family)
    font.flavor = 'woff2'
    font.save(target)
    print(target.name, len(text), 'chars', target.stat().st_size, 'bytes')


latin = ''.join(map(chr, range(0x20, 0x7F))) + 'ÄÅÇÉÖØÜàáâäåçèéêëíîïñóôöøúüćčšžı·–—‘’“”…×→←↑↓−•©°'
grotesk = instancer.instantiateVariableFont(TTFont(sys.argv[1]), {'wght': (400, 900), 'wdth': (100, 125)})
save(grotesk, latin, 'Swatch Grotesk', OUT / 'swatch-grotesk.woff2')

# 标题会用到的汉字：模板、共享片段、专题与推荐路线的全部文字。
source = ''.join((ROOT / name).read_text('utf-8') for name in ('index.html', 'src/render.js', 'src/catalog.js', 'src/portal-data.js', 'src/portal-pages.js', 'src/main.js'))
names = ''.join(re.findall(r'"name": "([^"]*)"', (ROOT / 'src/resources.js').read_text('utf-8')))
chars = ''.join(sorted(set(re.findall(r'[\u3000-\u303f\u4e00-\u9fff\uff00-\uffef]', source + names))))
hei = instancer.instantiateVariableFont(TTFont(sys.argv[2]), {'wght': 850})
save(hei, chars, 'Swatch Hei', OUT / 'swatch-hei.woff2')
