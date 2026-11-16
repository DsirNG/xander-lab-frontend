"""Rebuild licensed same-origin web fonts from the renderer's Noto CJK TTC files."""
import pathlib
import sys
from fontTools.ttLib import TTFont
from fontTools import subset
source=pathlib.Path(sys.argv[1])
target=pathlib.Path(__file__).resolve().parents[1]/'public'/'presentation-fonts'
unicodes=set(range(0x250))|set(range(0x2000,0x2070))|set(range(0x3000,0x3100))|set(range(0x3400,0xa000))|set(range(0xff00,0xfff0))
for label,stem,index in [('sans','NotoSansCJK',2),('serif','NotoSerifCJK',2),('mono','NotoSansCJK',7)]:
 for weight in ['Regular','Bold']:
  font=TTFont(source/f'{stem}-{weight}.ttc',fontNumber=index)
  options=subset.Options();options.layout_features=['*'];options.name_IDs=['*'];options.name_legacy=True
  worker=subset.Subsetter(options=options);worker.populate(unicodes=unicodes);worker.subset(font)
  font.flavor='woff2';font.save(target/f'{label}-{weight.lower()}.woff2')
