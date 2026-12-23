# -*- coding: utf-8 -*-
"""词表第六次扩容: sight_words.json 追加图解词典词 2658 个(3502~6159 关)。
素材源 = tools/new_words_pic4.json(ruci deploy/pic4_game_assets.json 拷入,
字段 w/au/cn/py/art/enc/enc_cn 与现役词卡对齐, cn/enc 全手工真源,
2026-12-18 备齐 + 2026-12-23 配图齐+制式句 8 句重造后入场)。
每 10 词一级接在 353 级后, 共 266 级(末级 8 词), 总 6159 词 619 级。
改完重跑 gen_word_data.py; 同步改 FlipDemo.ts MAX_LEVEL 3501→6159(随后
extras 收尾批再到 6231)。
用法: python tools/expand_pic4.py"""
import io
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'resources', 'data', 'sight_words.json')
NEW = os.path.join(ROOT, 'tools', 'new_words_pic4.json')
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
assert old_total == 3501, old_total

for i in range(0, len(new), 10):
    chunk = [{k: x[k] for k in KEEP} for x in new[i:i + 10]]
    sw['levels'].append({'n': len(sw['levels']) + 1, 'words': chunk})
sw['v'] = 2
sw['total'] = sum(len(x['words']) for x in sw['levels'])
assert sw['total'] == 6159, sw['total']
assert len(sw['levels']) == 619, len(sw['levels'])
# art 批内唯一
all_arts = [x['art'] for x in sw['levels'] for x in x['words']]
assert len(all_arts) == len(set(all_arts)), 'art 重复'

with io.open(SRC, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(sw, f, ensure_ascii=False, separators=(',', ':'))
print('EXPAND_PIC4_OK levels=%d total=%d (old=%d new=%d)'
      % (len(sw['levels']), sw['total'], old_total, len(new)))
