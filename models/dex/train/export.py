"""out/model.h5 -> out/tm/{model.json, weights.bin, metadata.json} (Teachable Machine image format)."""
import json, os, shutil, datetime
import tensorflow as tf
from tensorflowjs.converters import keras_h5_conversion as conv

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, os.environ.get('OUT', 'out'))
TM = os.path.join(OUT, 'tm')
shutil.rmtree(TM, ignore_errors=True); os.makedirs(TM)

model = tf.keras.models.load_model(os.path.join(OUT, 'model.h5'), compile=False)
qmap = {'float16': True} if os.environ.get('F16') else None
conv.save_keras_model(model, TM, quantization_dtype_map=qmap, weight_shard_size_bytes=64 * 1024 * 1024)

# single shard named weights.bin, like Teachable Machine exports
mj = json.load(open(os.path.join(TM, 'model.json'), encoding='utf-8'))
shards = [p for g in mj['weightsManifest'] for p in g['paths']]
with open(os.path.join(TM, 'weights.bin'), 'wb') as w:
    for p in shards:
        with open(os.path.join(TM, p), 'rb') as f:
            w.write(f.read())
        os.remove(os.path.join(TM, p))
weights = [x for g in mj['weightsManifest'] for x in g['weights']]
mj['weightsManifest'] = [{'paths': ['weights.bin'], 'weights': weights}]
json.dump(mj, open(os.path.join(TM, 'model.json'), 'w', encoding='utf-8'))

labels = json.load(open(os.path.join(OUT, 'split.json'), encoding='utf-8'))['labels']
meta = {
    'tfjsVersion': '1.3.1', 'tmVersion': '2.4.10', 'packageVersion': '0.8.4',
    'packageName': '@teachablemachine/image',
    'timeStamp': datetime.datetime.utcnow().strftime('%Y-%m-%dT%H:%M:%S.000Z'),
    'userMetadata': {'source': 'iNaturalist 飛牛牧場/物種調查 + iNaturalist/Openverse CC photos',
                     'base': f"MobileNetV2 alpha {os.environ.get('ALPHA', '0.35')}, fine-tuned"},
    'modelName': 'feiniu-dex', 'labels': labels, 'imageSize': 224,
}
json.dump(meta, open(os.path.join(TM, 'metadata.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for f in os.listdir(TM):
    print(f, os.path.getsize(os.path.join(TM, f)))
