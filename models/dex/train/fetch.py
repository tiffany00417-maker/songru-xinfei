"""Download training photos from iNaturalist (+ Openverse for 其他 backgrounds).

data/<label>/<source>_<id>.jpg ; one photo per observation.
"""
import json, os, random, sys, time, io
import requests
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data')
PROJECT = 46188  # 飛牛牧場/物種調查
N = int(os.environ.get('N', 110))  # photos per dex class
UA = {'User-Agent': 'dex-classifier-training/1.0 (educational game)'}
S = requests.Session(); S.headers.update(UA)

# label -> list of (taxon_id, any_quality)
CLASSES = {
    'dog':      [(47144, True)],
    'rabbit':   [(43151, True)],
    'cow':      [(74113, True)],
    'sheep':    [(121578, True)],
    'duck':     [(236935, True), (7120, True), (6930, False)],
    'euploea':  [(88304, False)],
    'danaus':   [(67835, False)],
    'pieris':   [(55626, False)],
    'kapok':    [(68313, False)],
    'lavender': [(61905, True)],
    'pasture':  [(370562, False)],
    'milkweed': [(75602, False)],
    'tung':     [(155695, False)],
}
DEX_TAXA = {t for v in CLASSES.values() for t, _ in v}

def api(path, **params):
    for i in range(5):
        try:
            r = S.get('https://api.inaturalist.org/v1/' + path, params=params, timeout=30)
            if r.status_code == 429:
                time.sleep(10 * (i + 1)); continue
            r.raise_for_status(); time.sleep(1.1)
            return r.json()
        except requests.RequestException as e:
            print('  api retry', e); time.sleep(5 * (i + 1))
    raise RuntimeError('api failed ' + path)

def save(url, path):
    if os.path.exists(path):
        return True
    for i in range(3):
        try:
            r = S.get(url, timeout=30); r.raise_for_status()
            im = Image.open(io.BytesIO(r.content)).convert('RGB')
            if min(im.size) < 120:
                return False
            im.thumbnail((400, 400))
            im.save(path, quality=90)
            return True
        except Exception as e:
            time.sleep(2)
    return False

def obs_photos(params, want, seen):
    """yield (obs_id, medium_url) for observations matching params"""
    page = 1
    got = []
    while len(got) < want and page <= 10:
        d = api('observations', photos='true', photo_licensed='true', per_page=200, page=page,
                order_by='votes', **params)
        res = d.get('results', [])
        if not res:
            break
        for o in res:
            if o['id'] in seen or not o.get('photos'):
                continue
            seen.add(o['id'])
            got.append((o['id'], o['photos'][0]['url'].replace('/square.', '/medium.'), o))
            if len(got) >= want:
                break
        page += 1
    return got

def fetch_class(label, taxa):
    d = os.path.join(OUT, label); os.makedirs(d, exist_ok=True)
    have = len(os.listdir(d))
    if have >= N:
        print(label, 'already', have); return
    seen = set(); items = []
    # farm project first
    for t, _ in taxa:
        items += obs_photos({'taxon_id': t, 'project_id': PROJECT}, N, seen)
    per = (N - len(items)) // len(taxa) + 1
    for t, anyq in taxa:
        q = {} if anyq else {'quality_grade': 'research'}
        if os.environ.get('FLOWERING'):
            q.update(term_id=12, term_value_id=13)  # annotation: Flowers and Fruits = Flowers
        items += obs_photos({'taxon_id': t, **q}, per + 15, seen)
    ok = 0
    for oid, url, _ in items:
        if ok >= N:
            break
        ok += save(url, os.path.join(d, f'inat_{oid}.jpg'))
    print(label, 'saved', ok, 'candidates', len(items))

def fetch_other():
    d = os.path.join(OUT, '其他'); os.makedirs(d, exist_ok=True)
    # (1) real farm photos of species that are not in the dex
    seen = set(); items = []
    page = 1
    while len(items) < 160 and page <= 8:
        r = api('observations', project_id=PROJECT, photos='true', per_page=200, page=page)
        for o in r['results']:
            tx = o.get('taxon') or {}
            anc = set(tx.get('ancestor_ids') or []) | {tx.get('id')}
            if anc & DEX_TAXA or not o.get('photos'):
                continue
            items.append((o['id'], o['photos'][0]['url'].replace('/square.', '/medium.')))
        page += 1
    random.Random(0).shuffle(items)
    ok = 0
    for oid, url in items[:160]:
        ok += save(url, os.path.join(d, f'farm_{oid}.jpg'))
    print('其他 farm species', ok)
    # (2) people from iNat
    ok = 0
    for oid, url, _ in obs_photos({'taxon_id': 43584}, 30, set()):
        ok += save(url, os.path.join(d, f'inat_{oid}.jpg'))
    print('其他 people(inat)', ok)
    # (3) scenes from Openverse (CC images)
    queries = ['sky clouds', 'blue sky', 'building', 'house exterior', 'street road', 'soil ground',
               'lawn grass field', 'people walking park', 'family picnic', 'child playing', 'living room',
               'restaurant table food', 'barn', 'wooden fence', 'parking lot car', 'concrete floor',
               'gravel path', 'selfie', 'mountain landscape', 'tree forest']
    ok = 0
    for q in queries:
        try:
            r = S.get('https://api.openverse.org/v1/images/', params={'q': q, 'page_size': 12,
                      'license_type': 'all', 'mature': 'false'}, timeout=30)
            r.raise_for_status(); res = r.json().get('results', [])
        except Exception as e:
            print('  openverse fail', q, e); res = []
        n = 0
        for it in res:
            if n >= 8:
                break
            url = it.get('thumbnail') or it.get('url')
            if save(url, os.path.join(d, f'ov_{it["id"][:12]}.jpg')):
                n += 1
        ok += n; time.sleep(3)
    print('其他 openverse', ok)

if __name__ == '__main__':
    only = sys.argv[1:]
    for label, taxa in CLASSES.items():
        if not only or label in only:
            fetch_class(label, taxa)
    if not only or '其他' in only:
        fetch_other()

