import os, sys, numpy as np, tensorflow as tf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
m = tf.keras.models.load_model(os.path.join(ROOT, 'out', 'model.h5'), compile=False)
base = m.layers[0]
x = np.linspace(-1, 1, 224 * 224 * 3, dtype=np.float32).reshape(1, 224, 224, 3)
names = sys.argv[1:]
sub = tf.keras.Model(base.inputs, [base.get_layer(n).output for n in names])
outs = sub(x, training=False)
if len(names) == 1: outs = [outs]
for n, o in zip(names, outs):
    o = np.asarray(o); print(n, o.shape, round(float(o.mean()), 5), round(float(np.abs(o).max()), 5))
