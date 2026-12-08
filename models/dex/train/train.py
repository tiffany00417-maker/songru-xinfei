"""Transfer-learn MobileNetV2-0.35 on data/<label>/*.jpg and export a Teachable-Machine-style TF.js model.

Preprocessing matches js/app.js: center square crop -> 224 bilinear -> x/127.5 - 1.
"""
import json, os, random, shutil, sys, datetime
import numpy as np
import tensorflow as tf
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, 'data')
OUT = os.path.join(ROOT, os.environ.get('OUT', 'out'))
LABELS = ['dog', 'rabbit', 'cow', 'sheep', 'duck', 'euploea', 'danaus', 'pieris',
          'kapok', 'lavender', 'pasture', 'milkweed', 'tung', '其他']
SZ, LOAD = 224, 256
SEED = 42
random.seed(SEED); np.random.seed(SEED); tf.random.set_seed(SEED)

def load(path, size):
    im = Image.open(path).convert('RGB')
    w, h = im.size; s = min(w, h)
    im = im.crop(((w - s) // 2, (h - s) // 2, (w - s) // 2 + s, (h - s) // 2 + s)).resize((size, size), Image.BILINEAR)
    return np.asarray(im, dtype=np.uint8)

xs_tr, ys_tr, xs_te, ys_te, te_files = [], [], [], [], []
for ci, lab in enumerate(LABELS):
    files = sorted(f for f in os.listdir(os.path.join(DATA, lab)) if f.endswith('.jpg'))
    random.Random(SEED).shuffle(files)
    n_te = max(10, round(len(files) * 0.2))
    for i, f in enumerate(files):
        p = os.path.join(DATA, lab, f)
        try:
            if i < n_te:
                xs_te.append(load(p, SZ)); ys_te.append(ci); te_files.append(f'{lab}/{f}')
            else:
                xs_tr.append(load(p, LOAD)); ys_tr.append(ci)
        except Exception as e:
            print('skip', p, e)
    print(f'{lab}: {len(files)} images ({n_te} test)')
xs_tr, ys_tr = np.stack(xs_tr), np.array(ys_tr)
xs_te, ys_te = np.stack(xs_te), np.array(ys_te)
NC = len(LABELS)
counts = np.bincount(ys_tr, minlength=NC)
cw = {i: float(len(ys_tr) / (NC * c)) for i, c in enumerate(counts)}

def aug(x, y):
    x = tf.image.convert_image_dtype(x, tf.float32)
    scale = tf.random.uniform([], 0.65, 1.0)
    cs = tf.cast(scale * LOAD, tf.int32)
    x = tf.image.random_crop(x, [cs, cs, 3])
    x = tf.image.resize(x, [SZ, SZ])
    x = tf.image.random_flip_left_right(x)
    x = tf.image.random_brightness(x, 0.15)
    x = tf.image.random_contrast(x, 0.8, 1.2)
    x = tf.image.random_saturation(x, 0.8, 1.2)
    x = tf.clip_by_value(x, 0, 1)
    return x * 2.0 - 1.0, y

def prep_te(x):
    return x.astype(np.float32) / 127.5 - 1.0

ds = (tf.data.Dataset.from_tensor_slices((xs_tr, ys_tr)).shuffle(len(ys_tr), seed=SEED)
      .map(aug, num_parallel_calls=tf.data.AUTOTUNE).batch(32).prefetch(2))
te = (prep_te(xs_te), ys_te)

base = tf.keras.applications.MobileNetV2(input_shape=(SZ, SZ, 3), alpha=float(os.environ.get('ALPHA', 0.35)), include_top=False,
                                         weights='imagenet', pooling='avg')
base.trainable = False
head = tf.keras.Sequential([
    tf.keras.layers.Input((base.output_shape[-1],)),
    tf.keras.layers.Dense(100, activation='relu'),
    tf.keras.layers.Dropout(0.3),
    tf.keras.layers.Dense(NC, activation='softmax'),
], name='head')
inp = tf.keras.Input((SZ, SZ, 3))
model = tf.keras.Model(inp, head(base(inp, training=False)))

model.compile(tf.keras.optimizers.Adam(1e-3), 'sparse_categorical_crossentropy', ['accuracy'])
model.fit(ds, epochs=int(os.environ.get('E1', 20)), validation_data=te, class_weight=cw, verbose=2)

# fine-tune the top of the backbone (BN layers stay frozen)
base.trainable = True
fine_from = len(base.layers) - int(os.environ.get('FT_LAYERS', 40))
for i, l in enumerate(base.layers):
    l.trainable = i >= fine_from and not isinstance(l, tf.keras.layers.BatchNormalization)
model.compile(tf.keras.optimizers.Adam(1e-4), 'sparse_categorical_crossentropy', ['accuracy'])
model.fit(ds, epochs=int(os.environ.get('E2', 12)), validation_data=te, class_weight=cw, verbose=2)

# ---- evaluation ----
probs = model.predict(te[0], verbose=0)
pred = probs.argmax(1)
conf = np.zeros((NC, NC), int)
for t, p in zip(ys_te, pred):
    conf[t, p] += 1
lines = [f'overall test accuracy: {(pred == ys_te).mean():.3f}  (n={len(ys_te)})', '']
lines.append('class       n   acc   most-confused-with')
for i, lab in enumerate(LABELS):
    n = conf[i].sum(); acc = conf[i, i] / n if n else 0
    row = conf[i].copy(); row[i] = 0
    mc = f'{LABELS[row.argmax()]} ({row.max()})' if row.max() else '-'
    lines.append(f'{lab:10s} {n:3d}  {acc:.2f}  {mc}')
top = probs.max(1)
sure = top >= 0.6
lines += ['', f'confident (p>=0.6): {sure.mean():.2f} of test images, accuracy among those {(pred[sure] == ys_te[sure]).mean():.3f}']
report = '\n'.join(lines)
print(report)

# ---- export TM-format TF.js ----
os.makedirs(OUT, exist_ok=True)
export = tf.keras.Sequential([tf.keras.layers.Input((SZ, SZ, 3)), base, head])
export.save(os.path.join(OUT, 'model.h5'))
with open(os.path.join(OUT, 'report.txt'), 'w', encoding='utf-8') as f:
    f.write(report + '\n')
json.dump({'labels': LABELS, 'test_files': te_files}, open(os.path.join(OUT, 'split.json'), 'w', encoding='utf-8'),
          ensure_ascii=False)
