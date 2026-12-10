# -*- coding: utf-8 -*-
"""词表扩容: sight_words.json 追加新词素材(Dolch95+官方A1, 741 词)。
每 10 词一级接在原 22 级后, 总 961 词; item 字段 {w,au,cn,py,art,enc,enc_cn}
与现役词卡完全对齐。素材源 = tools/new_words_assets.json(ruci 素材包拷入)。
改完重跑 gen_word_data.py 同步 WordData.ts。"""
import io
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'resources', 'data', 'sight_words.json')
NEW = os.path.join(ROOT, 'tools', 'new_words_assets.json')
KEEP = ('w', 'au', 'cn', 'py', 'art', 'enc', 'enc_cn')

sw = json.load(io.open(SRC, encoding='utf-8'))
new = json.load(io.open(NEW, encoding='utf-8'))
new.sort(key=lambda x: x['level'])
old_total = sum(len(x['words']) for x in sw['levels'])
seen = set(x['w'] for x in sw['levels'] for x in x['words'])
dup = [x['w'] for x in new if x['w'] in seen]
assert not dup, '与现役词表重复: %s' % dup

for i in range(0, len(new), 10):
    chunk = [{k: x[k] for k in KEEP} for x in new[i:i + 10]]
    sw['levels'].append({'n': len(sw['levels']) + 1, 'words': chunk})
sw['v'] = 2
sw['total'] = sum(len(x['words']) for x in sw['levels'])
assert sw['total'] == 961, sw['total']
assert len(sw['levels']) == 97, len(sw['levels'])

with io.open(SRC, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(sw, f, ensure_ascii=False, separators=(',', ':'))
print('EXPAND_OK levels=%d total=%d (old=%d new=%d)'
      % (len(sw['levels']), sw['total'], old_total, len(new)))
