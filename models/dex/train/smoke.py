import tensorflow as tf, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(os.path.join(ROOT, 'out'), exist_ok=True)
base = tf.keras.applications.MobileNetV2(input_shape=(224, 224, 3), alpha=0.35, include_top=False, weights='imagenet', pooling='avg')
head = tf.keras.Sequential([tf.keras.layers.Input((1280,)), tf.keras.layers.Dense(100, activation='relu'),
                            tf.keras.layers.Dropout(0.3), tf.keras.layers.Dense(14, activation='softmax')], name='head')
m = tf.keras.Sequential([tf.keras.layers.Input((224, 224, 3)), base, head])
m.save(os.path.join(ROOT, 'out', 'model.h5'))
json.dump({'labels': [str(i) for i in range(14)]}, open(os.path.join(ROOT, 'out', 'split.json'), 'w'))
print('params', m.count_params())
