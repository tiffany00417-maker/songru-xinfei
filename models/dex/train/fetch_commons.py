"""Extra 其他 scene photos (sky, people, buildings, ground...) from Wikimedia Commons."""
import os, time, hashlib, requests
from fetch import save, OUT, S

QUERIES = ['blue sky clouds', 'cloudy sky', 'lawn grass', 'people walking park', 'family picnic',
           'children playing playground', 'restaurant table food', 'barn farm Taiwan', 'wooden fence',
           'parking lot cars', 'concrete floor', 'selfie', 'forest trees', 'Taiwan street', 'shop interior',
           'tourists Taiwan farm', 'soil ground dirt', 'asphalt road', 'house Taiwan', 'hand holding phone']
d = os.path.join(OUT, '其他')
total = 0
for q in QUERIES:
    try:
        r = S.get('https://commons.wikimedia.org/w/api.php', timeout=30, params={
            'action': 'query', 'format': 'json', 'generator': 'search', 'gsrnamespace': 6,
            'gsrsearch': f'{q} filetype:bitmap', 'gsrlimit': 20, 'prop': 'imageinfo',
            'iiprop': 'url|mime', 'iiurlwidth': 400})
        r.raise_for_status(); pages = r.json().get('query', {}).get('pages', {}).values()
    except Exception as e:
        print('fail', q, e); continue
    n = 0
    for p in pages:
        if n >= 9:
            break
        ii = (p.get('imageinfo') or [{}])[0]
        if ii.get('mime') not in ('image/jpeg', 'image/png') or not ii.get('thumburl'):
            continue
        name = 'wc_' + hashlib.md5(p['title'].encode()).hexdigest()[:12] + '.jpg'
        if save(ii['thumburl'], os.path.join(d, name)):
            n += 1
        time.sleep(0.3)
    print(q, n); total += n
    time.sleep(1)
print('total', total)
