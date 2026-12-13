"""
Иконка и заставка Android-приложения SOVEREIGN (генерируются, без внешних ресурсов).
Знак: латунное кольцо, вершина-треугольник и линия горизонта на тёмно-синем фоне.
Запуск: python3 scripts/make-icons.py
"""
from PIL import Image, ImageDraw
import os

ROOT = os.path.join(os.path.dirname(__file__), '..', 'android', 'app', 'src', 'main', 'res')
NAVY = (11, 18, 32, 255)
NAVY2 = (23, 40, 74, 255)
GOLD = (201, 164, 92, 255)
GOLD2 = (226, 194, 127, 255)

def emblem(size, scale=1.0):
    """Знак на прозрачном фоне, size×size; scale — доля ширины, занимаемая кольцом."""
    S = size * 4
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = S / 2
    r = S / 2 * scale
    w = max(2, int(r * 0.09))
    d.ellipse([c - r, c - r, c + r, c + r], outline=GOLD, width=w)
    # вершина
    tw, th = r * 1.05, r * 0.95
    base = c + r * 0.32
    d.polygon([(c - tw / 2, base), (c, base - th), (c + tw / 2, base)], fill=GOLD2)
    # «снежная» грань — тень на правом склоне
    d.polygon([(c, base - th), (c + tw / 2, base), (c + tw * 0.12, base)], fill=GOLD)
    # горизонт
    hw = r * 1.35
    d.rectangle([c - hw / 2, base + r * 0.12, c + hw / 2, base + r * 0.12 + w * 0.9], fill=GOLD)
    return im.resize((size, size), Image.LANCZOS)

def badge(size, round_=False):
    S = size * 4
    im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if round_:
        d.ellipse([0, 0, S - 1, S - 1], fill=NAVY)
    else:
        d.rounded_rectangle([0, 0, S - 1, S - 1], radius=S * 0.18, fill=NAVY)
    im = im.resize((size, size), Image.LANCZOS)
    e = emblem(size, 0.78)
    im.alpha_composite(e)
    return im

DENS = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
for name, k in DENS.items():
    folder = os.path.join(ROOT, f'mipmap-{name}')
    os.makedirs(folder, exist_ok=True)
    s = int(48 * k)
    badge(s).save(os.path.join(folder, 'ic_launcher.png'))
    badge(s, True).save(os.path.join(folder, 'ic_launcher_round.png'))
    fg = int(108 * k)
    # Адаптивная иконка: видимая зона — круг 66dp в квадрате 108dp
    emblem(fg, 0.56).save(os.path.join(folder, 'ic_launcher_foreground.png'))

# Заставка: все splash.png в drawable-* заменяются тёмным фоном со знаком и названием
for folder in os.listdir(ROOT):
    p = os.path.join(ROOT, folder, 'splash.png')
    if not os.path.exists(p):
        continue
    w, h = Image.open(p).size
    im = Image.new('RGBA', (w, h), NAVY)
    # мягкое свечение в центре: отдельный слой, затем наложение
    glow = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    for i in range(24, 0, -1):
        rr = min(w, h) * 0.022 * i
        gd.ellipse([w / 2 - rr, h / 2 - rr, w / 2 + rr, h / 2 + rr], fill=(23, 40, 74, 10))
    im.alpha_composite(glow)
    es = int(min(w, h) * 0.4)
    e = emblem(es, 0.95)
    im.alpha_composite(e, (int(w / 2 - es / 2), int(h / 2 - es / 2)))
    im.convert('RGB').save(p)

print('ok')
