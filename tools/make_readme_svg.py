"""Draws the README's animated vector pieces into .github/readme.

Needs fonttools and brotli:  python3 tools/make_readme_svg.py
The site's own fonts are cut down to the letters used and stored inside each file, because
pictures on GitHub cannot load anything from outside. Motion stops for readers who ask for less.
"""
import base64
import io
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / '.github' / 'readme'
FONTS = {'Display': 'display.woff2', 'Inter': 'inter.woff2'}
PAPER, INK, VIOLET, FLAME, LIME, LILAC = '#f7f1e5', '#1a1230', '#4a1fb8', '#ff5a36', '#c9f24a', '#e2b8ff'


def face(family, text, weight):
    font = TTFont(ROOT / 'docs' / 'fonts' / FONTS[family])
    options = subset.Options(flavor='woff2', layout_features=['kern', 'liga'])
    cutter = subset.Subsetter(options)
    cutter.populate(text=text)
    cutter.subset(font)
    data = io.BytesIO()
    font.flavor = 'woff2'
    font.save(data)
    return f"@font-face{{font-family:{family};font-weight:{weight};src:url(data:font/woff2;base64,{base64.b64encode(data.getvalue()).decode()})}}"


def write(name, width, height, title, css, body, texts):
    faces = ''.join(face(family, ''.join(sorted(set(text))), '200 800' if family == 'Display' else '100 900') for family, text in texts.items())
    svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" aria-label="{title}">'
           f'<title>{title}</title><style>{faces}{css}@media (prefers-reduced-motion:reduce){{*{{animation:none!important}}}}</style>{body}</svg>\n')
    (OUT / name).write_text(svg, encoding='utf-8')
    print(name, f'{len(svg) / 1024:.0f} KB')


def ticker():
    line = 'A home for dramatic exits'
    step = 394
    items = ''.join(f'<text x="{index * step + 24}" y="35">{line}</text><path class="star" d="M{index * step + 368} 18l3.200 8.800 8.800 3.200-8.800 3.200-3.200 8.800-3.200-8.800-8.800-3.200 8.800-3.200z"/>' for index in range(5))
    css = (f'text{{font:700 25px Display,system-ui,sans-serif;fill:{INK}}}.star{{fill:{PAPER}}}'
           f'.run{{animation:run 9s linear infinite}}@keyframes run{{to{{transform:translateX(-{step}px)}}}}')
    body = f'<clipPath id="c"><rect width="1200" height="56" rx="18"/></clipPath><g clip-path="url(#c)"><rect width="1200" height="56" fill="{FLAME}"/><g class="run">{items}</g></g>'
    write('ticker.svg', 1200, 56, line, css, body, {'Display': line})


def button(name, label, width, fill, ink, icon):
    css = (f'text{{font:700 25px Inter,system-ui,sans-serif;fill:{ink}}}.sheen{{animation:sheen 4.500s ease-in-out infinite}}'
           f'@keyframes sheen{{0%,55%{{transform:translateX(-160px)}}100%{{transform:translateX({width + 160}px)}}}}'
           '.nudge{animation:nudge 2.200s ease-in-out infinite}@keyframes nudge{50%{transform:translate(var(--x,0),var(--y,0))}}')
    body = (f'<clipPath id="c"><rect x="2" y="2" width="{width - 4}" height="64" rx="32"/></clipPath>'
            f'<rect x="2" y="2" width="{width - 4}" height="64" rx="32" fill="{fill}" stroke="{INK}" stroke-width="2.500"/>'
            f'<g clip-path="url(#c)"><path class="sheen" d="M0 0h54l-34 70h-54z" fill="#fff" opacity=".28"/></g>'
            f'<text x="34" y="43">{label}</text><g transform="translate({width - 58} 34)">{icon}</g>')
    write(name, width, 68, label, css, body, {'Inter': label})


def flow():
    steps = [
        ('Camera', 'Your webcam,', 'before Meet sees it', LILAC),
        ('Tracking', 'Finds your hands,', 'face and outline', LIME),
        ('Gesture', 'Hold a pose until', 'the ring fills', '#ffd0a8'),
        ('Vanish', 'Paints you out over', 'your empty room', '#b9c6ff'),
        ('Your call', 'Google Meet gets', 'the finished video', FLAME),
    ]
    icons = [
        '<rect x="-27" y="-19" width="38" height="38" rx="9"/><path d="M11-6l17-10v32L11 6z"/>',
        '<path d="M-20 23V-6M-20-6l12-17M-20-6L2-26M-20-6l31-12M-20-6l36 6"/><g fill="#1a1230" stroke="none"><circle cx="-20" cy="-6" r="5"/><circle cx="-8" cy="-23" r="4.500"/><circle cx="2" cy="-26" r="4.500"/><circle cx="11" cy="-18" r="4.500"/><circle cx="16" cy="0" r="4.500"/><circle cx="-20" cy="23" r="4.500"/></g>',
        '<path d="M-9 24V-2l-7-20M3-3l9-21M-9-2c0-6 12-6 12 0v2c0-5 9-5 9 0v13c0 8-6 13-13 13h-6c-9 0-13-9-16-16-2-5 4-7 7-3l6 7"/>',
        '<circle cx="0" cy="-15" r="11" stroke-dasharray="5 6"/><path d="M-23 24c0-16 10-23 23-23s23 7 23 23" stroke-dasharray="5 7"/><path d="M24-26v10M19-21h10M-28-14v8M-32-10h8"/>',
        '<rect x="-29" y="-22" width="58" height="40" rx="8"/><path d="M-12 28h24M0 18v10"/>',
    ]
    gap, first, y = 226, 148, 172
    parts = [f'<rect width="1200" height="400" rx="34" fill="{PAPER}"/>',
             f'<rect x="30" y="66" width="906" height="304" rx="28" fill="#fffaf0" stroke="{VIOLET}" stroke-width="2.500" class="wall"/>',
             f'<rect x="58" y="44" width="272" height="44" rx="22" fill="{VIOLET}"/><text class="tag" x="194" y="74">On your computer</text>',
             f'<path d="M{first} {y}H{first + gap * 4}" stroke="{INK}" stroke-width="3" opacity=".18"/><path class="wire" d="M{first} {y}H{first + gap * 4}" stroke="{VIOLET}" stroke-width="4"/>']
    for index, (name, one, two, color) in enumerate(steps):
        x = first + gap * index
        ring = f'<circle r="60" fill="none" stroke="{VIOLET}" stroke-width="7" stroke-linecap="round" pathLength="100" class="ring" transform="rotate(-90)"/>' if name == 'Gesture' else ''
        ghost = ' class="ghost"' if name == 'Vanish' else ''
        parts.append(f'<g transform="translate({x} {y})"><circle r="50" fill="{color}" stroke="{INK}" stroke-width="3"/>{ring}'
                     f'<g{ghost} fill="none" stroke="{INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">{icons[index]}</g></g>'
                     f'<text class="name" x="{x}" y="282">{name}</text><text class="note" x="{x}" y="315">{one}</text><text class="note" x="{x}" y="342">{two}</text>')
    css = (f'text{{text-anchor:middle;fill:{INK}}}.name{{font:800 31px Display,system-ui,sans-serif;letter-spacing:-.02em}}.note{{font:500 20.500px Inter,system-ui,sans-serif}}'
           f'.tag{{font:700 22px Inter,system-ui,sans-serif;fill:{PAPER}}}.wall{{stroke-dasharray:10 9;animation:march 1.600s linear infinite}}@keyframes march{{to{{stroke-dashoffset:-19}}}}'
           '.wire{stroke-dasharray:16 22;animation:wire 1.100s linear infinite}@keyframes wire{to{stroke-dashoffset:-38}}'
           '.ring{stroke-dasharray:100 100;animation:ring 3.600s ease-in-out infinite}@keyframes ring{0%,12%{stroke-dashoffset:100}58%,88%{stroke-dashoffset:0;opacity:1}100%{stroke-dashoffset:0;opacity:0}}'
           '.ghost{animation:ghost 3.600s ease-in-out infinite}@keyframes ghost{0%,55%,100%{opacity:1}72%,88%{opacity:.12}}')
    words = ''.join(''.join(step[:3]) for step in steps)
    write('how-it-works.svg', 1200, 400, 'How it works: your camera, hand tracking, the gesture and the vanish all run on your computer, then Google Meet gets the finished video', css, ''.join(parts),
          {'Display': ''.join(step[0] for step in steps), 'Inter': words + 'On your computer'})


OUT.mkdir(parents=True, exist_ok=True)
ticker()
button('try-it-live.svg', 'Try it live', 232, VIOLET, '#fff', '<path class="nudge" style="--x:5px" d="M-10 0h20M3-7l7 7-7 7" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>')
button('download.svg', 'Download the extension', 424, LIME, INK, f'<path class="nudge" style="--y:4px" d="M0-11V7M-7 0l7 7 7-7M-10 13h20" fill="none" stroke="{INK}" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>')
flow()
