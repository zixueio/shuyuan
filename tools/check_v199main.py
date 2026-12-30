# -*- coding: utf-8 -*-
r"""v199 断言(词图书释义改本机朗读——用户「本地朗读」): mgapi.wbTracks
轨道对象模型({t:'a',u} | {t:'s',x}), WordBook native load 改送文本, 释义
mp3 链路仅剩 JS 链回退用(defUrl 保留), MG_VER 199; v198 释义步/原生桥/
墙钟定时/v197 入口零回退。
用法: npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --charset=utf8 --outfile=temp/probe_v199.js 后跑本脚本。"""
import io
import json
import sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

fails = 0


def chk(name, ok, detail=''):
    global fails
    mark = 'PASS' if ok else 'FAIL'
    if not ok:
        fails += 1
    print(f'{mark}  {name}' + (f'  {detail}' if detail and not ok else ''))


d = json.load(io.open('assets/resources/data/sight_words.json', encoding='utf-8'))
chk('词表总量 7614 不动', d['total'] == 7614)

fd = io.open('assets/scripts/game/FlipDemo.ts', encoding='utf-8').read()
wb = io.open('assets/scripts/game/WordBook.ts', encoding='utf-8').read()
api = io.open('assets/scripts/api/mgapi.ts', encoding='utf-8').read()
fs_ = io.open('assets/scripts/game/FruitSlice.ts', encoding='utf-8').read()

chk('MG_VER=199', 'const MG_VER = 199;' in fd and 'const MG_VER = 198;' not in fd)
chk('MG_VER_SLICE=199', 'const MG_VER_SLICE = 199;' in fs_)
chk('wbTracks 轨道对象', 'export function wbTracks(' in api
    and "{ t: 's', x: d }" in api
    and "{ t: 'a', u: base + '/atlas/audio/uk/' + au }" in api)
chk('native load 送文本', 'wbTracks(w.au, w.art, defs[w.w] || \'\', w.enc || \'\')' in wb)
chk('defUrl 保留(JS 链回退)', 'export function defUrl(' in api and 'loadAudio(defUrl(w.art)' in wb)
chk('wordbookDefs 保留', 'export function wordbookDefs(' in api)
chk('v198 原生桥零回退', 'const NATIVE = typeof window' in wb
    and '(window as any).__wbEvt = onNativeEvt;' in wb)
chk('v198 释义步零回退', 'function playDef(' in wb and 'function playEnc(' in wb)
chk('墙钟定时零回退', 'let deadline = 0;' in wb and 'function remainSecs(' in wb)
chk('v197 入口零回退', 'this.wbSym.setPosition(-100, 575, 0);' in fd
    and 'this.wbBtn.setPosition(this.gestBtn.active ? g.colX + 97 : g.colX, gey, 0);' in fd)
chk('词池口径零回退', 'pool = all.filter(w => (scores[w.w] || 0) > 0);' in wb)

try:
    s = io.open('temp/probe_v199.js', encoding='utf-8', errors='replace').read()
    chk('探针含轨道锚', '"a"' in s and '"s"' in s and 'wbTracks' in s)
    chk('探针体积无骤缩(utf8 口径)', len(s) > 1600000, f'len={len(s)}')
except OSError:
    chk('探针存在(先跑 esbuild)', False)

print('----')
if fails:
    print(f'FAILED: {fails}')
    sys.exit(1)
print('ALL GREEN')
