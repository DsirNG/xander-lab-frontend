# Presentation web fonts

Noto CJK, under SIL Open Font License; see LICENSE.txt. Fonts are served from the same origin and loaded only for the slide canvas. These are static WOFF2 subsets from Debian fonts-noto-cjk, matching renderer TTC face 2 (SC sans/serif) and face 7 (SC mono), regular and bold. Included Unicode ranges: U+0000–024F, U+2000–206F, U+3000–30FF, U+3400–9FFF, U+FF00–FFEF. Other glyphs may use browser fallback.

To reproduce, install fonttools[woff] and run scripts/build-presentation-fonts.py against the /usr/share/fonts/opentype/noto directory copied from the production renderer image. PPTX references font names; fonts are not embedded into PPTX. Install matching Noto CJK fonts in Office for consistent typography.
