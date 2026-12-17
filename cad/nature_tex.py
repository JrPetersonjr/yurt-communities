"""Leaf-card textures (needs PIL, so it runs under system python). python3 cad/nature_tex.py"""
import math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
TMP = os.path.join(os.path.dirname(os.path.abspath(__file__)), "out", "tex"); os.makedirs(TMP, exist_ok=True)

def pine_card(seed=1, S=512):
    r = random.Random(seed)
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    # a spray of needles along a central stem running left (trunk) to right (tip)
    cy = S // 2
    d.line([(0, cy), (S, cy)], fill=(70, 52, 34, 255), width=5)
    for x in range(8, S - 4, 2):
        rel = x / S
        L = (1 - rel * 0.75) * S * 0.30
        for side in (-1, 1):
            for k in range(3):
                ang = math.radians(r.uniform(38, 72)) * side
                lx = x + math.sin(abs(ang)) * 0.0
                ex = x + math.cos(ang) * L * 0.45 + r.uniform(-4, 4)
                ey = cy + math.sin(ang) * L
                g = r.randint(48, 92)
                d.line([(x, cy), (ex, ey)], fill=(int(g * 0.55), g + 20, int(g * 0.5), 255), width=2)
    im = im.filter(ImageFilter.GaussianBlur(0.6))
    return im


def oak_card(seed=1, S=512):
    r = random.Random(seed)
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for i in range(130):
        cx, cy = r.gauss(S / 2, S * 0.17), r.gauss(S / 2, S * 0.17)
        a = r.uniform(0, 2 * math.pi); L = r.uniform(34, 58); Wd = L * 0.5
        pts = []
        for t in np.linspace(0, 2 * math.pi, 18, endpoint=False):
            lobe = 1 + 0.18 * math.sin(t * 5)
            x = math.cos(t) * L * 0.5 * lobe; y = math.sin(t) * Wd * 0.5 * lobe
            pts.append((cx + x * math.cos(a) - y * math.sin(a), cy + x * math.sin(a) + y * math.cos(a)))
        g = r.randint(70, 130)
        col = (int(g * 0.55), g, int(g * 0.32), 255)
        d.polygon(pts, fill=col)
        d.line([(cx - math.cos(a) * L * 0.5, cy - math.sin(a) * L * 0.5), (cx + math.cos(a) * L * 0.5, cy + math.sin(a) * L * 0.5)], fill=(int(g * 0.8), int(g * 1.15), int(g * 0.4), 255), width=1)
    return im.filter(ImageFilter.GaussianBlur(0.5))



for sd in (1, 2): pine_card(sd).save(os.path.join(TMP, f"pine_card{sd}.png"))
for sd in (1, 2, 13): oak_card(sd).save(os.path.join(TMP, f"oak_card{sd}.png"))
print("tex ok")
