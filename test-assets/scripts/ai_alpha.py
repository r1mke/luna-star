"""Cache rembg alpha mattes for source photos: python ai_alpha.py <root> <src...>"""
import sys, os
from PIL import Image
from rembg import remove, new_session
root = sys.argv[1]; sess = new_session('u2net')
os.makedirs(os.path.join(root, 'masks'), exist_ok=True)
for src in sys.argv[2:]:
    out = os.path.join(root, 'masks', src.replace('/', '_').replace('.jpg', '.png'))
    if os.path.exists(out): continue
    m = remove(Image.open(os.path.join(root, src)).convert('RGB'), session=sess, only_mask=True)
    m.save(out); print('mask', out)
