"""Turns the PNG renders into the small WebP files the site loads.  python art/export.py <renders folder>"""
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter
src, out = sys.argv[1], os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
def clean(im, cut=.16, side=.13, foot=.05):
    """Keep the object, and make its shadow a clean contact shadow that fades out before the picture ends."""
    a = np.asarray(im).astype(float) / 255; rgb, al = a[..., :3], a[..., 3]; h, w = al.shape
    shadow = (rgb.max(-1) < .06) & (al < .97)
    y, x = np.mgrid[0:h, 0:w]; x = np.minimum(x, w - 1 - x) / w; y = (h - 1 - y) / h
    ease = lambda t: np.clip(t, 0, 1) ** 2 * (3 - 2 * np.clip(t, 0, 1))
    soft = np.clip((al - cut) / (1 - cut), 0, 1) * ease(x / side) * ease(y / foot)
    al = np.where(shadow, soft * .5, al); rgb = np.where(shadow[..., None], np.array([.16, .09, .10]), rgb)
    return Image.fromarray((np.dstack([rgb, al]) * 255).round().astype('uint8'), 'RGBA')
def save(im, name, w, q):
    s = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    a = s.getchannel('A').point(lambda v: 0 if v < 3 else v)
    s = s.filter(ImageFilter.UnsharpMask(.8, 45, 2)); s.putalpha(a)
    s.save(os.path.join(out, 'img', name + '.webp'), quality=q, alpha_quality=92, method=6)
def inside_roof():
    """Fronds that poke into the roof render black. They would be hidden, so cut them out. Same places at every hour."""
    f = np.asarray(Image.open(os.path.join(src, 'F-morning-palms.png')).convert('RGBA')).astype(float) / 255
    m = Image.fromarray(((f[..., :3].max(-1) < .045) & (f[..., 3] > .2)).astype('uint8') * 255)
    return m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(9))
hidden = inside_roof()
for k in ('morning', 'afternoon', 'sunset', 'night'):
    for layer in ('model', 'palms'):
        f = os.path.join(src, f'F-{k}-{layer}.png')
        if not os.path.exists(f): continue
        im = Image.open(f).convert('RGBA')
        if layer == 'palms': im.paste((0, 0, 0, 0), mask=hidden); save(im, 'palms-' + k, 1000, 62)
        else: im = clean(im); save(im, k, 1000, 70); save(im, k + '-l', 1600, 66)
        if layer == 'palms' and k == 'morning':
            w, h = im.size; left = im.crop((0, 0, w // 3, h)); save(left.crop(left.getchannel('A').point(lambda v: 255 * (v > 20)).getbbox()), 'palm', 120, 75)
p = os.path.join(src, 'podium.png')
if os.path.exists(p): save(clean(Image.open(p).convert('RGBA'), .1, .07, .09), 'podium', 1000, 80)
w = json.load(open(os.path.join(src, 'windows.json')))
open(os.path.join(out, 'windows.js'), 'w').write('// Made by art/export.py: window corners in the picture (top left, top right, bottom right, bottom left), 0 to 1.\nconst WINDOWS = ' + json.dumps(w) + ';\n')
