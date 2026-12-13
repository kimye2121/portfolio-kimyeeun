"""Smaller copies of the big pictures on the case-study pages, chosen by the browser from the screen width.

assets/img/x.webp (full size, kept for the enlarged view) -> x.w1440.webp, and the <img>
in projects/*.html gets srcset + sizes. Run again after adding or changing a picture:  python _tools/img_variants.py
"""
import glob, os, re
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIDTHS = (1440,)
SAVE = 90_000   # a copy is made only where it saves this much (the memo board holds 512 files at most)
SIZES = 'auto, (max-width: 899px) 100vw, 1120px'
FIG = re.compile(r'<img src="\.\./assets/img/([\w-]+)\.webp(\?v=\d+)?"(?: srcset="[^"]*" sizes="[^"]*")?([^>]*loading="lazy"[^>]*)>')


def variants(name):
    """[(file name, width)] of the copies worth having, the original last"""
    path = os.path.join(ROOT, 'assets', 'img', name + '.webp')
    im = Image.open(path)
    full = im.width
    out = []
    for w in WIDTHS:
        dst = f'{name}.w{w}.webp'
        p = os.path.join(ROOT, 'assets', 'img', dst)
        if w <= full * .8:
            if not os.path.exists(p) or os.path.getmtime(p) < os.path.getmtime(path):
                im.resize((w, round(im.height * w / full)), Image.LANCZOS).save(p, 'WEBP', quality=88, method=6)
            if os.path.getsize(path) - os.path.getsize(p) >= SAVE:
                out.append((dst, w))
                continue
        if os.path.exists(p):
            os.remove(p)
    return out + [(name + '.webp', full)] if out else []


# Project covers also get a phone copy (x.phone.webp) behind <picture>. These stay on GitHub only (the memo board
# is near its file limit), so the tag drops the source and falls back to the full picture where the copy is missing.
COVERS = ('banksalad', 'ezl', 'ikea', 'itda', 'kyobo', 'speechmate', 'teum')
PHONE = 1200
COVER = re.compile(r'(?<!<!--phone-->)<img [^>]*?src="((?:\.\./)?assets/img/(%s))\.webp(\?v=\d+)?"[^>]*>' % '|'.join(COVERS))


def phone_covers():
    for name in COVERS:
        path = os.path.join(ROOT, 'assets', 'img', name + '.webp')
        p = path[:-5] + '.phone.webp'
        if not os.path.exists(p) or os.path.getmtime(p) < os.path.getmtime(path):
            im = Image.open(path)
            im.resize((PHONE, round(im.height * PHONE / im.width)), Image.LANCZOS).save(p, 'WEBP', quality=86, method=6)
    for page in [os.path.join(ROOT, 'index.html')] + glob.glob(os.path.join(ROOT, 'projects', '*.html')):
        text = open(page, encoding='utf-8', newline='').read()
        new = COVER.sub(lambda m: '<picture><source media="(max-width:760px)" srcset="%s.phone.webp%s"><!--phone-->%s</picture>' % (
            m[1], m[3] or '', m[0].replace('<img ', '<img onerror="this.parentNode.firstChild.remove();this.onerror=null" ', 1)), text)
        if new != text:
            open(page, 'w', encoding='utf-8', newline='').write(new)


phone_covers()


for page in sorted(glob.glob(os.path.join(ROOT, 'projects', '*.html'))):
    text = open(page, encoding='utf-8', newline='').read()
    done = []

    def tag(m):
        name, v, rest = m[1], m[2] or '', m[3]
        src = f'<img src="../assets/img/{name}.webp{v}"'
        got = variants(name)
        if not got:
            return src + rest + '>'
        done.append(name)
        srcset = ', '.join(f'../assets/img/{f}{v} {w}w' for f, w in got)
        return f'{src} srcset="{srcset}" sizes="{SIZES}"{rest}>'

    new = FIG.sub(tag, text)
    if new != text:
        open(page, 'w', encoding='utf-8', newline='').write(new)
    print(os.path.basename(page), len(done))
