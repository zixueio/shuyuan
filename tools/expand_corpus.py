# -*- coding: utf-8 -*-
"""词表第八次扩容(语料序重排): sight_words.json 按儒词语料库 seq 重排并
插入 1383 个官方新增关(new 旗标, 补课机制数据源)。
输入: tools/corpus_order.json(ruci deploy/corpus_reorder_build.py 产出:
语料段=seq<=4978 非跳过按 seq+尾段=存量词按现役相对顺序, 7614 词,
new:1 标插入词)。旧词 au/cn/py/art/enc/enc_cn 原样保留, 每 10 词一级,
v: 2→3, 总 7614 词 762 级(末级 4 词)。
改完重跑 gen_word_data.py; FlipDemo.ts MAX_LEVEL 6231→7614(本脚本不改)。
用法: python tools/expand_corpus.py"""
import io
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'assets', 'resources', 'data', 'sight_words.json')
ORDER = os.path.join(ROOT, 'tools', 'corpus_order.json')
KEEP = ('w', 'au', 'cn', 'py', 'art', 'enc', 'enc_cn', 'new')

sw = json.load(io.open(SRC, encoding='utf-8'))
order = json.load(io.open(ORDER, encoding='utf-8'))
old_total = sum(len(x['words']) for x in sw['levels'])
old_map = {}
for x in sw['levels']:
    for y in x['words']:
        assert y['w'] not in old_map, '现役重复 %s' % y['w']
        old_map[y['w']] = y

n_new = sum(1 for x in order if x.get('new'))
assert len(order) == old_total + n_new, (len(order), old_total, n_new)
assert len({x['w'] for x in order}) == len(order), '重排词序重复'
assert n_new == 1383, n_new
# 存量词原样保留(字段级比对, 防内容被改)
for x in order:
    if not x.get('new'):
        o = old_map[x['w']]
        for k in ('au', 'cn', 'py', 'art', 'enc', 'enc_cn'):
            assert x[k] == o[k], '存量词 %s 字段 %s 被改' % (x['w'], k)

words = []
for x in order:
    ent = {k: x[k] for k in KEEP if k in x}
    words.append(ent)
levels = []
for i in range(0, len(words), 10):
    levels.append({'n': len(levels) + 1, 'words': words[i:i + 10]})
sw['v'] = 3
sw['total'] = sum(len(x['words']) for x in levels)
sw['levels'] = levels
assert sw['total'] == 7614, sw['total']
assert len(sw['levels']) == 762, len(sw['levels'])
arts = [x['art'] for x in words]
assert len(arts) == len(set(arts)), 'art 重复'

with io.open(SRC, 'w', encoding='utf-8', newline='\n') as f:
    json.dump(sw, f, ensure_ascii=False, separators=(',', ':'))
print('EXPAND_CORPUS_OK levels=%d total=%d new=%d (old=%d)'
      % (len(levels), sw['total'], n_new, old_total))
