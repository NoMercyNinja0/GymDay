"""Makes the page that ships from the app's own files (src/main/assets/www). The APK, the iPhone app, the website, the simulator and the tests all use this one.

  python3 bundle.py <src www> <out www> [--link] [--plain]

What it does (1.24: the scripts; 1.78: the styles, and both made smaller):
  · every <script src> of index.html, in the page's order, becomes one file, gymday.js. Each script is a self-running function and gets a try block of its
    own, so one that fails leaves the others running. --lines=<file> writes which line of gymday.js is which line of which script (for problem reports).
  · every <link rel="stylesheet">, in the page's order, becomes one file, gymday.css, without its comments.
  · 1.78 (63): every blue and cyan written in a style (with the navy surfaces and the bluish greys) becomes var(--k<colour>, <colour as written>), so that Fun
    mode's colours (colour178.js) can turn them all by one angle. Nobody sets those names in the usual look, so there every colour is exactly as written.
    /*keep*/ after a colour leaves it alone: colours that mean something (sleep stages, readiness).
  · comments and spare spaces of the scripts are taken out by tools/shrink.js (node and acorn): no name is changed, no code is rewritten.
    Without node or acorn the scripts stay as they are written, and it says so (--must: then it stops instead).
  --plain  nothing is made smaller, one readable file
  --link   the other files are hard-linked, not copied (for the tests)"""
import json, os, re, shutil, subprocess, sys, tempfile

TAG = re.compile(r'<script src="([^"]+)"></script>\n')
CSS = re.compile(r'<link rel="stylesheet" href="([^"]+)">\n')
PUT = 'try{%s}catch(e){setTimeout(function(){throw e},0)}\n'


def small(src, names):
    """The scripts without comments and spare spaces, and which line each line comes from; None when node or acorn is not here."""
    here = os.path.dirname(os.path.abspath(__file__)); node = os.environ.get('GYMDAY_NODE') or shutil.which('node')
    if not node:
        return None
    with tempfile.TemporaryDirectory() as tmp:
        lst = os.path.join(tmp, 'names.json'); json.dump(names, open(lst, 'w'))
        r = subprocess.run([node, os.path.join(here, 'shrink.js'), os.path.abspath(src), tmp, lst], stderr=subprocess.PIPE, text=True)
        if r.returncode == 3:
            return None
        if r.returncode:
            raise SystemExit('shrink.js: ' + r.stderr[-600:])
        return {n: open(os.path.join(tmp, n), encoding='utf-8', newline='').read() for n in names}, json.load(open(os.path.join(tmp, 'lines.json')))


HEX = re.compile(r'#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])')
RGB = re.compile(r'rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)')
KEEP = '\ue178'          # stands for /*keep*/ until the colours are done


def blue(r, g, b):
    """Of the app's own colour family: hue 170 to 262 degrees (cyan, blue, navy, bluish greys). Greys without a hue, black and white are not."""
    mx, mn = max(r, g, b), min(r, g, b)
    if mx - mn < 6:
        return False
    d = mx - mn; h = 60 * (((g - b) / d) % 6 if mx == r else (b - r) / d + 2 if mx == g else (r - g) / d + 4)
    return 170 <= h <= 262


def colours(t, names):
    """var(--k…, …) around the blues of a style file (already without comments). names: every one found, for the page to turn."""
    def hx(m):
        c = m.group(1); c = ''.join(x * 2 for x in c) if len(c) < 5 else c; r, g, b = (int(c[i:i + 2], 16) for i in (0, 2, 4)); a = int(c[6:8], 16) if len(c) == 8 else 255
        return one(m.group(0), r, g, b, a)
    def rg(m):
        return one(m.group(0), *(int(m.group(i)) for i in (1, 2, 3)), 255 if m.group(4) is None else round(float(m.group(4)) * 255))
    def one(w, r, g, b, a):
        if max(r, g, b) > 255 or not blue(r, g, b):
            return w
        n = '%02x%02x%02x' % (r, g, b) + ('' if a == 255 else '%02x' % a); names.add(n)
        return f'var(--k{n}, {w})'
    def value(v):
        # text in quotes and url(...) is left alone
        out = []
        for part in re.split(r'("(?:[^"\\\\]|\\\\.)*"|\'(?:[^\'\\\\]|\\\\.)*\'|url\([^)]*\))', v):
            if part[:1] in '"\'' or part[:4].lower() == 'url(':
                out.append(part); continue
            part = re.sub(r'(#[0-9a-fA-F]{3,8}|rgba?\([^)]*\))' + KEEP, lambda m: m.group(1).replace('#', '\ue179').replace('rgb', '\ue17a'), part)
            out.append(RGB.sub(rg, HEX.sub(hx, part)).replace('\ue179', '#').replace('\ue17a', 'rgb'))
        return ''.join(out).replace(KEEP, '')
    def triple(v):          # "34, 170, 255", for rgba(var(--l1), .3)
        m = re.fullmatch(r'\s*(\d+),\s*(\d+),\s*(\d+)\s*', v); c = m and [int(x) for x in m.groups()]
        if not c or max(c) > 255 or not blue(*c):
            return None
        n = 't%02x%02x%02x' % tuple(c); names.add(n); return f' var(--k{n}, {v.strip()})'
    out, i, n, start, frozen = [], 0, len(t), 0, 0
    while i < n:          # piece by piece: what ends in "{" is a selector, what ends in ";" or "}" a declaration
        c = t[i]
        if c in '"\'':
            j = i + 1
            while j < n and t[j] != c:
                j += 2 if t[j] == '\\' else 1
            i = j + 1; continue
        if t[i:i + 4].lower() == 'url(':
            i = t.index(')', i) + 1; continue
        if c in '{};':
            piece = t[start:i]
            if c == '{':
                if '@property' in piece:
                    frozen = 1          # (its first value must be a plain colour)
                out.append(piece.replace(KEEP, ''))
            else:
                k = piece.find(':'); out.append(piece.replace(KEEP, '') if k < 0 or frozen else piece[:k + 1] + ((piece.strip().startswith('--') and triple(piece[k + 1:])) or value(piece[k + 1:])))
                if c == '}':
                    frozen = 0
            out.append(c); start = i + 1
        i += 1
    out.append(t[start:]); return ''.join(out)


def css_small(t):
    """A style file without comments, and without the spaces at the ends of its lines. Text in quotes and url(...) is left alone."""
    out, i, n = [], 0, len(t)
    while i < n:
        c = t[i]
        if c in '"\'':
            j = i + 1
            while j < n and t[j] != c:
                j += 2 if t[j] == '\\' else 1
            out.append(t[i:j + 1]); i = j + 1
        elif t.startswith('/*keep*/', i):
            out.append(KEEP); i += 8
        elif t.startswith('/*', i):
            j = t.find('*/', i + 2)
            if j < 0:
                raise SystemExit('a comment that never ends in a style file')
            # "a/**/b" keeps its two words apart
            if out and out[-1] and not out[-1][-1].isspace() and j + 2 < n and not t[j + 2].isspace():
                out.append(' ')
            i = j + 2
        elif t[i:i + 4].lower() == 'url(' and t[i + 4:i + 5] not in '"\'':
            j = t.index(')', i); out.append(t[i:j + 1]); i = j + 1
        else:
            out.append(c); i += 1
    return '\n'.join(l for l in (x.strip() for x in ''.join(out).split('\n')) if l) + '\n'


def rebase(t, folder):
    """url(...) of a style file that lies in a folder, seen from the page."""
    if not folder:
        return t
    def one(m):
        q, u = m.group(1), m.group(2)
        return m.group(0) if re.match(r'(data:|#|/|https?:)', u) else f'url({q}{folder}/{u}{q})'
    return re.sub(r'url\(\s*(["\']?)([^"\')]+)\1\s*\)', one, t)


def make(src, out, link=False, plain=False, change=None, must=False):
    """change: what a copy for the tests or the simulator does to index.html (a function)."""
    read = lambda n: open(os.path.join(src, n), encoding='utf-8', newline='').read()
    html = read('index.html'); names = TAG.findall(html); sheets = CSS.findall(html)
    assert len(names) >= 30 and len(sheets) >= 20, 'index.html does not list the scripts and styles as expected'
    es = None if plain else small(src, names); js = []
    if not es and not plain:
        if must:
            raise SystemExit('node or acorn is not here, and this build must be made smaller')
        print('node or acorn is not here: the scripts stay as they are written')
    if es:
        js = [PUT % es[0][n] for n in names]
    else:
        js.append("/* GymDay: the page's scripts in one file, in the page's order. Made at build time from the files named below (tools/bundle.py). */\n")
        for n in names:
            t = read(n); js.append('/* ==== ' + n + ' ==== */\ntry {\n' + t + ('' if t.endswith('\n') else '\n') + '} catch (e) { setTimeout(function () { throw e; }, 0); }\n')
    turn = set(); css = ''.join((('/* ==== ' + n + ' ==== */\n') if plain else '') + colours(css_small(rebase(read(n), os.path.dirname(n))), turn) for n in sheets)
    css += 'html{--k178:"' + ' '.join(sorted(turn)) + '"}\n'          # what there is to turn (colour178.js reads it when a colour is chosen)
    if os.path.exists(out):
        shutil.rmtree(out)
    os.makedirs(out)
    put = lambda n, t: open(os.path.join(out, n), 'w', encoding='utf-8', newline='').write(t)
    put('gymday.js', ''.join(js)); put('gymday.css', css)
    # which line of gymday.js is which line of which script
    line, where = 1, []
    for n, x in zip(names, js if es else js[1:]):
        if es:
            where += [f'{line + i} {n}:{l}' for i, l in enumerate(es[1][n])]
        else:
            where.append(f'{line + 2} {n}:1')
        line += x.count('\n')
    first = {'js': True, 'css': True}
    def once(kind, tag):
        def f(m):
            if first[kind]:
                first[kind] = False; return tag
            return ''
        return f
    html = CSS.sub(once('css', '<link rel="stylesheet" href="gymday.css">\n'), TAG.sub(once('js', '<script src="gymday.js"></script>\n'), html))
    put('index.html', change(html) if change else html)
    skip = set(names) | set(sheets) | {'index.html'}
    for root, dirs, files in os.walk(src):
        for f in files:
            p = os.path.join(root, f); rel = os.path.relpath(p, src).replace(os.sep, '/')
            if rel in skip:
                continue
            d = os.path.join(out, rel); os.makedirs(os.path.dirname(d), exist_ok=True)
            if link:
                os.link(p, d)
            else:
                shutil.copy2(p, d)
    return names, sheets, where


if __name__ == '__main__':
    a = [x for x in sys.argv[1:] if not x.startswith('--')]
    names, sheets, where = make(a[0], a[1], '--link' in sys.argv, '--plain' in sys.argv, must='--must' in sys.argv)
    size = lambda n: os.path.getsize(os.path.join(a[1], n))
    k = [x for x in sys.argv if x.startswith('--lines=')]
    if k:
        open(k[0][8:], 'w', encoding='utf-8').write('\n'.join(where) + '\n')
    print('bundled', len(names), 'scripts', size('gymday.js'), 'bytes,', len(sheets), 'styles', size('gymday.css'), 'bytes')
