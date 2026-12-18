# -*- coding: utf-8 -*-
"""词表五次扩容: sight_words.json 追加图解词典词 1388 个(2114~3501 关)。
素材源 = tools/new_words_pic3.json(ruci deploy/pic_game_assets.json 拷入,
字段 w/au/cn/py/art/enc/enc_cn 与现役词卡对齐, cn/enc 全手工)。
每 10 词一级接在 214 级后, 共 139 级(末级 1 词), 总 3501 词 353 级。
改完重跑 gen_word_data.py; 同步改 FlipDemo.ts MAX_LEVEL 2113→3501。
用法: python tools/expand_pic3.py"""
import io
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'resources', 'data', 'sight_words.json')
NEW = os.path.join(ROOT, 'tools', 'new_words_pic3.json')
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
assert old_total == 2113, old_total

for i in range(0, len(new), 10):
    chunk = [{k: x[k] for k in KEEP} for x in new[i:i + 10]]
    sw['levels'].append({'n': len(sw['levels']) + 1, 'words': chunk})
sw['v'] = 2
sw['total'] = sum(len(x['words']) for x in sw['levels'])
assert sw['total'] == 3501, sw['total']
assert len(sw['levels']) == 353, len(sw['levels'])
# art 批内唯一
all_arts = [x['art'] for x in sw['levels'] for x in x['words']]
assert len(all_arts) == len(set(all_arts)), 'art 重复'

with io.open(SRC, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(sw, f, ensure_ascii=False, separators=(',', ':'))
print('EXPAND_PIC3_OK levels=%d total=%d (old=%d new=%d)'
      % (len(sw['levels']), sw['total'], old_total, len(new)))
