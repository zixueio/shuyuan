# -*- coding: utf-8 -*-
"""词表二次扩容: sight_words.json 追加 A2 词 706 个(962~1667 关)。
素材源 = tools/new_words_a2.json(ruci deploy/a2_game_assets.json 拷入,
字段 w/au/cn/py/art/enc/enc_cn 与现役词卡对齐)。每 10 词一级接在 97 级后,
共 71 级(末级 6 词), 总 1667 词 168 级。改完重跑 gen_word_data.py。
用法: python tools/expand_a2.py"""
import io
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'resources', 'data', 'sight_words.json')
NEW = os.path.join(ROOT, 'tools', 'new_words_a2.json')
KEEP = ('w', 'au', 'cn', 'py', 'art', 'enc', 'enc_cn')

sw = json.load(io.open(SRC, encoding='utf-8'))
new = json.load(io.open(NEW, encoding='utf-8'))
new.sort(key=lambda x: x['level'])
old_total = sum(len(x['words']) for x in sw['levels'])
seen = set(x['w'] for x in sw['levels'] for x in x['words'])
dup = [x['w'] for x in new if x['w'] in seen]
assert not dup, '与现役词表重复: %s' % dup
assert old_total == 961, old_total

for i in range(0, len(new), 10):
    chunk = [{k: x[k] for k in KEEP} for x in new[i:i + 10]]
    sw['levels'].append({'n': len(sw['levels']) + 1, 'words': chunk})
sw['v'] = 2
sw['total'] = sum(len(x['words']) for x in sw['levels'])
assert sw['total'] == 1667, sw['total']
assert len(sw['levels']) == 168, len(sw['levels'])

with io.open(SRC, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(sw, f, ensure_ascii=False, separators=(',', ':'))
print('EXPAND_A2_OK levels=%d total=%d (old=%d new=%d)'
      % (len(sw['levels']), sw['total'], old_total, len(new)))
