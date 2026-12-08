"""Drop noisy photos (skulls, tracks, caterpillars, far-away dots) using an ImageNet MobileNetV2:
keep a photo only if the expected ImageNet group shows up in its top-5. Rejects move to data_rejected/."""
import os, shutil, sys
import numpy as np, tensorflow as tf
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA, REJ = os.path.join(ROOT, 'data'), os.path.join(ROOT, 'data_rejected')
R = lambda a, b: set(range(a, b + 1))
GROUPS = {
    'dog': R(151, 275), 'rabbit': R(330, 332), 'cow': R(345, 347), 'sheep': R(348, 349),
    'duck': R(97, 100), 'euploea': R(321, 326), 'danaus': R(321, 326), 'pieris': R(321, 326),
}
CAP = int(os.environ.get('CAP', 150))
m = tf.keras.applications.MobileNetV2(weights='imagenet')

def load(p):
    im = Image.open(p).convert('RGB'); w, h = im.size; s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((224, 224))
    return np.asarray(im, np.float32) / 127.5 - 1

for lab in (sys.argv[1:] or GROUPS):
    d = os.path.join(DATA, lab); os.makedirs(os.path.join(REJ, lab), exist_ok=True)
    files = sorted(os.listdir(d))
    keep = []
    for i in range(0, len(files), 32):
        batch = files[i:i + 32]
        p = m.predict(np.stack([load(os.path.join(d, f)) for f in batch]), verbose=0)
        top5 = np.argsort(-p, 1)[:, :5]
        for f, t in zip(batch, top5):
            if set(t.tolist()) & GROUPS[lab]:
                keep.append(f)
            else:
                shutil.move(os.path.join(d, f), os.path.join(REJ, lab, f))
    # balance: farm-project photos first are not distinguishable by name, so keep a fixed random subset
    rng = np.random.RandomState(0); extra = [f for f in keep]
    rng.shuffle(extra)
    for f in extra[CAP:]:
        shutil.move(os.path.join(d, f), os.path.join(REJ, lab, 'over_' + f))
    print(lab, 'kept', min(len(keep), CAP), 'of', len(files), '(passed filter', len(keep), ')')
