# -*- coding: utf-8 -*-
"""词表第七次扩容(自画词收尾): sight_words.json 追加 extras 72 词
(6160~6231 关)。素材源 = tools/new_words_extra.json(ruci
deploy/extra_game_assets.json 拷入, cn/enc 全手写, 全部自画单词至此
100% 入场: 3501+2658+72=6231)。每 10 词一级接在 619 级后, 共 8 级
(末级 2 词), 总 6231 词 627 级。
改完重跑 gen_word_data.py; 同步改 FlipDemo.ts MAX_LEVEL 6159→6231。
用法: python tools/expand_extra.py"""
import io
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'resources', 'data', 'sight_words.json')
NEW = os.path.join(ROOT, 'tools', 'new_words_extra.json')
KEEP = ('w', 'au', 'cn', 'py', 'art', 'enc', 'enc_cn')

sw = json.load(io.open(SRC, encoding='utf-8'))
new = json.load(io.open(NEW, encoding='utf-8'))
new.sort(key=lambda x: x['level'])
old_total = sum(len(x['words']) for x in sw['levels'])
seen = set()
for x in sw['levels']:
    for y in x['words']:
        seen.add(y['w'])
        seen.add(y.get('art', '').lower())
dup = [x['w'] for x in new if x['w'] in seen
       or x['art'] in seen
       or ''.join(c for c in x['w'] if c.isalnum()) in seen]
assert not dup, '与现役词表重复: %s' % dup
assert old_total == 6159, old_total

for i in range(0, len(new), 10):
    chunk = [{k: x[k] for k in KEEP} for x in new[i:i + 10]]
    sw['levels'].append({'n': len(sw['levels']) + 1, 'words': chunk})
sw['v'] = 2
sw['total'] = sum(len(x['words']) for x in sw['levels'])
assert sw['total'] == 6231, sw['total']
assert len(sw['levels']) == 627, len(sw['levels'])
# art 批内唯一
all_arts = [x['art'] for x in sw['levels'] for x in x['words']]
assert len(all_arts) == len(set(all_arts)), 'art 重复'

with io.open(SRC, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(sw, f, ensure_ascii=False, separators=(',', ':'))
print('EXPAND_EXTRA_OK levels=%d total=%d (old=%d new=%d)'
      % (len(sw['levels']), sw['total'], old_total, len(new)))
