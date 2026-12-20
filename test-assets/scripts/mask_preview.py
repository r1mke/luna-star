"""Build garment masks and save a preview so thresholds can be tuned."""
import sys, os, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

def load(p):
    return np.asarray(Image.open(p).convert('RGB')).astype(np.float32)/255.0

def white_mask(a, v_min, s_max, close=6):
    mx = a.max(2); mn = a.min(2)
    sat = (mx-mn)/(mx+1e-6)
    m = (mx >= v_min) & (sat <= s_max)
    m = ndi.binary_opening(m, iterations=2)
    lab, n = ndi.label(m)
    if n == 0: return m
    sizes = ndi.sum(m, lab, range(1, n+1))
    m = lab == (np.argmax(sizes)+1)
    m = ndi.binary_closing(m, iterations=close)
    m = ndi.binary_fill_holes(m)
    return m

def hue_mask(a, s_min, v_min):
    mx = a.max(2); mn = a.min(2)
    sat = (mx-mn)/(mx+1e-6)
    m = (sat >= s_min) & (mx >= v_min)
    m = ndi.binary_opening(m, iterations=2)
    lab, n = ndi.label(m)
    sizes = ndi.sum(m, lab, range(1, n+1))
    m = lab == (np.argmax(sizes)+1)
    m = ndi.binary_closing(m, iterations=6)
    return ndi.binary_fill_holes(m)

def flat_bg_mask(a, tol):
    # background = pixels close to the border median colour, connected to the border
    border = np.concatenate([a[0], a[-1], a[:,0], a[:,-1]])
    bg = np.median(border, 0)
    near = np.abs(a-bg).max(2) <= tol
    lab, n = ndi.label(near)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:,0], lab[:,-1]]))) - {0}
    bgm = np.isin(lab, list(edge))
    m = ~bgm
    m = ndi.binary_opening(m, iterations=2)
    lab, n = ndi.label(m)
    sizes = ndi.sum(m, lab, range(1, n+1))
    m = lab == (np.argmax(sizes)+1)
    return ndi.binary_fill_holes(ndi.binary_closing(m, iterations=4))

def ai_mask(cfg, a):
    al = np.asarray(Image.open(cfg['alpha']).convert('L').resize((a.shape[1], a.shape[0]))).astype(np.float32)/255
    m = al > 0.5
    if 'v_min' in cfg:  # keep only light, low-saturation pixels (drops props of other colours)
        mx = a.max(2); mn = a.min(2); sat = (mx-mn)/(mx+1e-6)
        m &= (mx >= cfg['v_min']) & (sat <= cfg['s_max'])
    if 'x_max' in cfg: m[:, int(cfg['x_max']*a.shape[1]):] = False
    m = ndi.binary_opening(m, iterations=2)
    lab, n = ndi.label(m)
    if n: m = lab == (np.argmax(ndi.sum(m, lab, range(1, n+1)))+1)
    m = ndi.binary_fill_holes(ndi.binary_closing(m, iterations=cfg.get('close', 3)))
    return m & (al > 0.25)

def build(cfg, a):
    if cfg['mode'] == 'ai':
        return ai_mask(cfg, a)
    roi = cfg.get('roi')
    if roi:
        h, w = a.shape[:2]; x0, y0, x1, y1 = int(roi[0]*w), int(roi[1]*h), int(roi[2]*w), int(roi[3]*h)
        sub = dict(cfg); sub.pop('roi')
        m = np.zeros((h, w), bool); m[y0:y1, x0:x1] = build(sub, a[y0:y1, x0:x1])
        return m
    if cfg['mode'] == 'flatbg':
        return flat_bg_mask(a, cfg['tol'])
    if cfg['mode'] == 'white':
        return white_mask(a, cfg['v_min'], cfg['s_max'], cfg.get('close', 6))
    return hue_mask(a, cfg['s_min'], cfg['v_min'])

if __name__ == '__main__':
    cfgs = json.load(open(sys.argv[1], encoding='utf-8'))
    root, out = sys.argv[2], sys.argv[3]
    tiles = []
    for c in cfgs:
        if c['mode'] == 'none': continue
        a = load(os.path.join(root, c['src']))
        m = build(c, a)
        vis = a.copy(); vis[~m] = vis[~m]*0.25 + np.array([1,0,0])*0.35
        im = Image.fromarray((vis*255).astype(np.uint8)); im.thumbnail((260, 320))
        tiles.append((c['id'], im))
    W, H = 260, 330
    sheet = Image.new('RGB', (W*len(tiles), H), 'white')
    from PIL import ImageDraw
    d = ImageDraw.Draw(sheet)
    for i, (n, im) in enumerate(tiles):
        sheet.paste(im, (i*W, 0)); d.text((i*W+4, 322-10), n, fill='black')
    sheet.save(out)
