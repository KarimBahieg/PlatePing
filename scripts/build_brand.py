#!/usr/bin/env python3
"""Generates the PlatePing logo system: "The Intelligent P" mark (bold P whose counter is a forward arrow, plus a ping dot)
and an outlined Inter wordmark. Wordmark text is converted to outlines from Inter (SIL OFL) so production assets need no font."""
import os
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'branding', 'logo'); os.makedirs(OUT, exist_ok=True)
FONT = os.path.join(ROOT, 'node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2')

NAVY = '#101828'
# Gradient stops (navy → cobalt → purple), tuned for light and dark grounds
LIGHT = dict(g=('#14224F', '#2F4FD8', '#7C3AED'), dot=('#A78BFA', '#7C3AED'), w1='#0B1020', w2=('#2F4FD8', '#7C3AED'))
DARK = dict(g=('#3B5BDB', '#6D83F2', '#B79CFF'), dot=('#FFFFFF', '#C4B5FD'), w1='#FFFFFF', w2=('#8EA2F8', '#C9B8FF'))

P_BODY = 'M14 6H35A20 20 0 0 1 35 46H26V54A4 4 0 0 1 22 58H14A4 4 0 0 1 10 54V10A4 4 0 0 1 14 6Z'
ARROW = 'M27.5 19.5H37.5V14.8L48.2 26L37.5 37.2V32.5H27.5Z'  # the counter: a forward arrow = motion + signal

def word(text, size, weight=700, tracking=-0.02):
    f = TTFont(FONT); axes = {a.axisTag: a for a in f['fvar'].axes}
    loc = {'wght': weight}
    for t in axes:
        if t not in loc: loc[t] = axes[t].defaultValue
    f = instancer.instantiateVariableFont(f, loc)
    gs, cmap, hmtx, upm = f.getGlyphSet(), f.getBestCmap(), f['hmtx'], f['head'].unitsPerEm
    sc = size / upm; x = 0.0; parts = []
    for ch in text:
        g = cmap[ord(ch)]; pen = SVGPathPen(gs)
        gs[g].draw(TransformPen(pen, (sc, 0, 0, -sc, x, 0))); parts.append(pen.getCommands())
        x += hmtx[g][0] * sc + tracking * size
    return parts, x - tracking * size

def mark(v, uid, mono=False):
    if mono:
        return f'''<defs><mask id="m-{uid}"><rect width="64" height="64" fill="#fff"/><path d="{ARROW}" fill="#000" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/></mask></defs>
<path d="{P_BODY}" fill="currentColor" mask="url(#m-{uid})"/><circle cx="41" cy="52" r="4.6" fill="currentColor"/>'''
    a, b, c = v['g']; d1, d2 = v['dot']
    return f'''<defs><linearGradient id="g-{uid}" x1="10" y1="58" x2="56" y2="6" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{a}"/><stop offset=".5" stop-color="{b}"/><stop offset="1" stop-color="{c}"/></linearGradient>
<linearGradient id="d-{uid}" x1="37" y1="48" x2="46" y2="57" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="{d1}"/><stop offset="1" stop-color="{d2}"/></linearGradient>
<mask id="m-{uid}"><rect width="64" height="64" fill="#fff"/><path d="{ARROW}" fill="#000" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/></mask></defs>
<path d="{P_BODY}" fill="url(#g-{uid})" mask="url(#m-{uid})"/><circle cx="41" cy="52" r="4.6" fill="url(#d-{uid})"/>'''

def svg(w, h, body, title, bg=None):
    r = f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ''
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{title}"><title>{title}</title>{r}{body}</svg>\n'
def write(n, s): open(os.path.join(OUT, n), 'w').write(s); print('wrote', n)

# ---- marks
for k, v in (('', LIGHT), ('-dark', DARK)): write(f'plateping-mark{k}.svg', svg(64, 64, mark(v, 'm' + k), 'PlatePing'))
write('plateping-mark-mono.svg', svg(64, 64, mark(None, 'mm', mono=True), 'PlatePing'))
write('plateping-mark-mono-white.svg', svg(64, 64, mark(None, 'mw', mono=True), 'PlatePing').replace('currentColor', '#FFFFFF'))

# ---- wordmark lockups
SIZE = 34
p1, w1 = word('Plate', SIZE); p2, w2 = word('Ping', SIZE)
def text(v, x0, ty, uid, size_scale=1.0):
    g1 = f'<g transform="translate({x0:.2f} {ty})" fill="{v["w1"]}">' + ''.join(f'<path d="{d}"/>' for d in p1) + '</g>'
    a, b = v['w2'] if isinstance(v['w2'], tuple) else (v['w2'], v['w2'])
    grad = f'<defs><linearGradient id="w-{uid}" gradientUnits="userSpaceOnUse" x1="{x0 + w1:.1f}" y1="0" x2="{x0 + w1 + w2:.1f}" y2="0"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient></defs>'
    g2 = f'<g transform="translate({x0 + w1:.2f} {ty})" fill="url(#w-{uid})">' + ''.join(f'<path d="{d}"/>' for d in p2) + '</g>'
    return grad + g1 + g2
def horizontal(v, uid, mono=False):
    x0 = 64 + 6
    if mono:
        m = mark(None, 'h' + uid, mono=True)
        t = f'<g fill="currentColor"><g transform="translate({x0} 44)">' + ''.join(f'<path d="{d}"/>' for d in p1 + p2).replace('/><path', '/><path') + '</g></g>'
        # place Ping after Plate for mono
        t = f'<g fill="currentColor"><g transform="translate({x0} 44)">' + ''.join(f'<path d="{d}"/>' for d in p1) + f'</g><g transform="translate({x0 + w1:.2f} 44)">' + ''.join(f'<path d="{d}"/>' for d in p2) + '</g></g>'
        return round(x0 + w1 + w2 + 4), m + t
    return round(x0 + w1 + w2 + 4), mark(v, 'h' + uid) + text(v, x0, 44, uid)
for k, v, mono in (('', LIGHT, False), ('-dark', DARK, False), ('-mono', None, True)):
    W, body = horizontal(v, 'h' + k.strip('-'), mono)
    write(f'plateping-logo-horizontal{k}.svg', svg(W, 64, body, 'PlatePing'))

# ---- stacked primary
BS = 44; pb1, wb1 = word('Plate', BS); pb2, wb2 = word('Ping', BS)
def stacked(v, uid, mono=False):
    total = wb1 + wb2; W = max(total, 160) + 40; mx = (W - 128) / 2
    m = f'<g transform="translate({mx:.2f} 4) scale(2)">' + (mark(None, 's' + uid, mono=True) if mono else mark(v, 's' + uid)) + '</g>'
    x0 = (W - total) / 2
    if mono:
        t = f'<g fill="currentColor"><g transform="translate({x0:.2f} 190)">' + ''.join(f'<path d="{d}"/>' for d in pb1) + f'</g><g transform="translate({x0 + wb1:.2f} 190)">' + ''.join(f'<path d="{d}"/>' for d in pb2) + '</g></g>'
    else:
        a, b = v['w2']
        t = (f'<defs><linearGradient id="sw-{uid}" gradientUnits="userSpaceOnUse" x1="{x0 + wb1:.1f}" y1="0" x2="{x0 + total:.1f}" y2="0"><stop offset="0" stop-color="{a}"/><stop offset="1" stop-color="{b}"/></linearGradient></defs>'
             f'<g transform="translate({x0:.2f} 190)" fill="{v["w1"]}">' + ''.join(f'<path d="{d}"/>' for d in pb1) + f'</g><g transform="translate({x0 + wb1:.2f} 190)" fill="url(#sw-{uid})">' + ''.join(f'<path d="{d}"/>' for d in pb2) + '</g>')
    return round(W), m + t
for k, v, mono in (('', LIGHT, False), ('-dark', DARK, False), ('-mono', None, True)):
    W, body = stacked(v, k.strip('-') or 'l', mono)
    write(f'plateping-logo-primary{k}.svg', svg(W, 216, body, 'PlatePing', bg=NAVY if k == '-dark' else None))

# ---- app icon: deep navy ground with a soft cobalt/purple glow, gradient P
glow = '<defs><radialGradient id="glw" cx=".78" cy=".12" r=".9"><stop offset="0" stop-color="#7C3AED" stop-opacity=".55"/><stop offset="1" stop-color="#7C3AED" stop-opacity="0"/></radialGradient><radialGradient id="glw2" cx=".1" cy=".95" r=".8"><stop offset="0" stop-color="#2F4FD8" stop-opacity=".5"/><stop offset="1" stop-color="#2F4FD8" stop-opacity="0"/></radialGradient></defs>'
icon_bg = f'{glow}<rect width="1024" height="1024" fill="{NAVY}"/><rect width="1024" height="1024" fill="url(#glw)"/><rect width="1024" height="1024" fill="url(#glw2)"/>'
write('plateping-app-icon.svg', svg(1024, 1024, icon_bg + f'<g transform="translate(232 232) scale(9)">{mark(DARK, "ai")}</g>', 'PlatePing app icon'))
write('plateping-app-icon-foreground.svg', svg(1024, 1024, f'<g transform="translate(276 276) scale(7)">{mark(DARK, "af")}</g>', 'PlatePing'))
write('plateping-favicon.svg', svg(64, 64, f'<rect width="64" height="64" rx="14" fill="{NAVY}"/><g transform="translate(6 6) scale(.81)">{mark(DARK, "fv")}</g>', 'PlatePing'))
write('plateping-social-avatar.svg', svg(512, 512, f'<defs><radialGradient id="av" cx=".75" cy=".15" r=".9"><stop offset="0" stop-color="#7C3AED" stop-opacity=".5"/><stop offset="1" stop-color="#7C3AED" stop-opacity="0"/></radialGradient></defs><circle cx="256" cy="256" r="256" fill="{NAVY}"/><circle cx="256" cy="256" r="256" fill="url(#av)"/><g transform="translate(116 116) scale(4.4)">{mark(DARK, "sa")}</g>', 'PlatePing'))
