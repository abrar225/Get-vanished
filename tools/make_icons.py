"""Draws the extension icon (a bolt on a violet disc) at 16, 48 and 128 px."""
import os
import sys

from PIL import Image, ImageDraw

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
S = 512

disc = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(disc)
for i in range(120):
    k = i / 119
    r = int(250 * (1 - k * 0.75))
    colour = (int(23 + k * 100), int(26 + k * 60), int(43 + k * 210), 255)
    cx, cy = 256 - int(60 * k), 256 - int(70 * k)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=colour)
d.ellipse([14, 14, S - 14, S - 14], outline=(255, 201, 60, 255), width=26)
bolt = [(292, 56), (130, 292), (236, 292), (206, 458), (388, 206), (274, 206), (336, 56)]
d.polygon(bolt, fill=(255, 214, 84, 255), outline=(255, 250, 220, 255), width=8)

for size in (16, 48, 128):
    disc.resize((size, size), Image.LANCZOS).save(os.path.join(out, f"icon{size}.png"))
