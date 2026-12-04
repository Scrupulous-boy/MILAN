#!/usr/bin/env python3
"""MILAN critical CSS builder.

Keeps only the rules of a large stylesheet that can match one page (its HTML plus
every script it loads), so the page paints from a small blocking file while the
full stylesheet loads async in the same cascade position.

Usage: python3 tools/milan_critical_css.py <page.html> <full.css> <out.css>
"""
import os, re, sys

Q = ('"', "'")

def strip_comments(s):
    out, i, n, q = [], 0, len(s), None
    while i < n:
        c = s[i]
        if q:
            out.append(c)
            if c == '\\' and i + 1 < n:
                out.append(s[i + 1]); i += 2; continue
            if c == q: q = None
            i += 1; continue
        if c in Q: q = c; out.append(c); i += 1; continue
        if c == '/' and s.startswith('*', i + 1):
            j = s.find('*/', i + 2); i = n if j < 0 else j + 2; continue
        out.append(c); i += 1
    return ''.join(out)

def statements(s):
    i, n = 0, len(s)
    while i < n:
        j, q, d = i, None, 0
        while j < n:
            c = s[j]
            if q:
                if c == '\\': j += 2; continue
                if c == q: q = None
            elif c in Q: q = c
            elif c == '(': d += 1
            elif c == ')': d -= 1
            elif d == 0 and c in '{;': break
            j += 1
        pre = s[i:j].strip()
        if j >= n:
            if pre: yield pre, None
            return
        if s[j] == ';':
            if pre: yield pre, None
            i = j + 1; continue
        k, lvl, q = j + 1, 1, None
        while k < n and lvl:
            c = s[k]
            if q:
                if c == '\\': k += 2; continue
                if c == q: q = None
            elif c in Q: q = c
            elif c == '{': lvl += 1
            elif c == '}': lvl -= 1
            k += 1
        yield pre, s[j + 1:k - 1]
        i = k

def split_selectors(p):
    out, cur, d, q = [], '', 0, None
    for c in p:
        if q:
            cur += c
            if c == q: q = None
            continue
        if c in Q: q = c
        elif c in '([': d += 1
        elif c in ')]': d -= 1
        elif c == ',' and d == 0:
            out.append(cur.strip()); cur = ''; continue
        cur += c
    if cur.strip(): out.append(cur.strip())
    return out

def selector_ok(sel, T):
    s = re.sub(r'\[[^\]]*\]', '', sel)
    return all(x in T for x in re.findall(r'[.#](-?[A-Za-z_][\w-]*)', s))

def squash(b):
    return re.sub(r'\s+', ' ', b).strip()

def filt(css, T, anims, keep_kf):
    out = []
    for pre, body in statements(css):
        low = pre.lower()
        if body is None:
            if low.startswith(('@charset', '@import', '@layer')): out.append(pre + ';')
            continue
        if low.startswith(('@media', '@supports', '@layer', '@container')):
            inner = filt(body, T, anims, keep_kf)
            if inner: out.append(squash(pre) + '{' + inner + '}')
        elif low.startswith(('@font-face', '@property', '@counter-style')):
            out.append(squash(pre) + '{' + squash(body) + '}')
        elif re.match(r'@(-[a-z]+-)?keyframes\s', low):
            name = pre.split()[-1].strip('"\'')
            if keep_kf is not None and name in keep_kf:
                out.append(squash(pre) + '{' + squash(body) + '}')
        elif pre.startswith('@'):
            continue
        else:
            keep = [x for x in split_selectors(pre) if selector_ok(x, T)]
            if keep:
                b = squash(body)
                out.append(','.join(squash(x) for x in keep) + '{' + b + '}')
                for a in re.findall(r'animation(?:-name)?\s*:\s*([^;]+)', b):
                    anims.update(re.findall(r'-?[A-Za-z_][\w-]*', a))
    return ''.join(out)

def page_tokens(page):
    root = os.path.dirname(os.path.abspath(page))
    h = open(page, encoding='utf-8', errors='replace').read()
    src = [h]
    for u in re.findall(r'<script[^>]*src="(/[^"?#]+)', h):
        p = os.path.join(root, u.lstrip('/'))
        if os.path.exists(p): src.append(open(p, encoding='utf-8', errors='replace').read())
    return set(re.findall(r'-?[A-Za-z_][\w-]*', ' '.join(src)))

def build(page, full, out):
    T = page_tokens(page)
    css = strip_comments(open(full, encoding='utf-8', errors='replace').read())
    anims = set(); filt(css, T, anims, None)
    res = filt(css, T, set(), anims)
    with open(out, 'w', encoding='utf-8') as f: f.write(res + '\n')
    return len(css), len(res)

if __name__ == '__main__':
    if len(sys.argv) != 4: sys.exit(__doc__)
    a, b = build(*sys.argv[1:])
    print('critical css: %d KB -> %d KB' % (a // 1024, b // 1024))
