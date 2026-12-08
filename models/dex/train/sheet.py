import os, sys
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
lab = sys.argv[1]; n = int(sys.argv[2]) if len(sys.argv) > 2 else 60
d = os.path.join(ROOT, 'data', lab)
files = sorted(os.listdir(d))[:n]
cols = 10; t = 110
sheet = Image.new('RGB', (cols * t, ((len(files) + cols - 1) // cols) * t), 'white')
for i, f in enumerate(files):
    im = Image.open(os.path.join(d, f)).convert('RGB'); im.thumbnail((t, t))
    sheet.paste(im, ((i % cols) * t, (i // cols) * t))
out = os.path.join(os.environ.get('SHEET_DIR', ROOT), f'sheet_{lab}.jpg')
sheet.save(out, quality=80); print(out)
