"""Generate colour variants of test garment photos (Unsplash License allows modification).
Usage: python -I recolor.py <test-assets dir>"""
import sys, os, json, re, unicodedata
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from mask_preview import build, load

OUT_W, OUT_H = 1000, 1250  # 4:5

def slug(s):
    s = unicodedata.normalize('NFKD', s.replace('đ','dj').replace('Đ','Dj')).encode('ascii','ignore').decode()
    return re.sub(r'[^a-z0-9]+','-', s.lower()).strip('-')

def hex2rgb(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)], np.float32)/255

def recolor(a, m, rgb):
    lum = a @ np.array([0.299,0.587,0.114], np.float32)
    ref = np.percentile(lum[m], 92)
    shade = np.clip(lum/ref, 0, 1.15)[..., None]
    col = rgb[None,None,:]*np.minimum(shade,1) + (shade>1)*(shade-1)*(1-rgb[None,None,:])
    soft = ndi.gaussian_filter(m.astype(np.float32), 1.2)[..., None]
    return a*(1-soft) + np.clip(col,0,1)*soft

def crop45(a, m, allow_pad=False):
    h, w = a.shape[:2]
    if m is not None and m.any():
        ys, xs = np.where(m); cy, cx = (ys.min()+ys.max())/2, (xs.min()+xs.max())/2
        bh, bw = (ys.max()-ys.min())*1.18, (xs.max()-xs.min())*1.18
    else:
        cy, cx, bh, bw = h/2, w/2, h, w
    ch = max(bh, bw*5/4); cw = ch*4/5
    if not allow_pad:  # largest 4:5 box inside the image
        if ch > h: ch = h; cw = ch*4/5
        if cw > w: cw = w; ch = cw*5/4
    # pad with the median border colour when the box leaves the image
    pad = int(max(0, ch-h, cw-w))//2 + 2
    border = np.concatenate([a[0], a[-1], a[:,0], a[:,-1]]); bg = np.median(border, 0)
    big = np.empty((h+2*pad, w+2*pad, 3), np.float32); big[:] = bg; big[pad:pad+h, pad:pad+w] = a
    cy += pad; cx += pad; H2, W2 = big.shape[:2]
    y0 = int(np.clip(cy-ch/2, 0, H2-ch)); x0 = int(np.clip(cx-cw/2, 0, W2-cw))
    im = Image.fromarray((np.clip(big,0,1)*255).astype(np.uint8)).crop((x0, y0, x0+int(cw), y0+int(ch)))
    return im.resize((OUT_W, OUT_H), Image.LANCZOS)

def main(root):
    cat = json.load(open(os.path.join(root,'scripts','catalog.json'), encoding='utf-8'))
    manifest = []
    for it in cat:
        d = os.path.join(root, 'products', it['id']); os.makedirs(d, exist_ok=True)
        variants = []
        if it.get('variants_from_files'):
            for name, src, page in it['files']:
                a = load(os.path.join(root, src))
                m = build(it['mask'], a) if it['mask'] else None
                f = f"{slug(name)}.jpg"; crop45(a, m).save(os.path.join(d, f), quality=86, optimize=True)
                variants.append({'color': name, 'file': f, 'source': page, 'synthetic': False})
        else:
            a = load(os.path.join(root, it['src']))
            cfg = dict(it['mask'])
            if cfg['mode'] == 'ai': cfg['alpha'] = os.path.join(root, 'masks', it['src'].replace('/', '_').replace('.jpg', '.png'))
            m = build(cfg, a)
            for name, hx in it['colors']:
                out = a if hx is None else recolor(a, m, hex2rgb(hx))
                f = f"{slug(name)}.jpg"; crop45(out, m, it.get('pad', False)).save(os.path.join(d, f), quality=86, optimize=True)
                variants.append({'color': name, 'hex': hx, 'file': f, 'source': it['page'], 'synthetic': hx is not None})
        manifest.append({'id': it['id'], 'name': it['name'], 'category': it['cat'], 'price_km': it['price'], 'variants': variants})
        print(it['id'], len(variants))
    json.dump(manifest, open(os.path.join(root,'products','manifest.json'),'w',encoding='utf-8'), ensure_ascii=False, indent=1)

if __name__ == '__main__': main(sys.argv[1])
