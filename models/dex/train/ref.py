"""Print Keras output for the same deterministic input as out/test.html."""
import os, numpy as np, tensorflow as tf
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
m = tf.keras.models.load_model(os.path.join(ROOT, 'out', 'model.h5'), compile=False)
x = np.linspace(-1, 1, 224 * 224 * 3, dtype=np.float32).reshape(1, 224, 224, 3)
print(np.round(m.predict(x, verbose=0)[0], 5).tolist())
