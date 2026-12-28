# -*- coding: utf-8 -*-
r"""v186 产物断言(选关层日/周/月游玩计数器):
①MG_VER 186(旧 185 清零)+MG_VER_SLICE 186;
②mgapi.ts: reviewDone 加可选 level(复习关不传)+新增 levelStats;
③FlipDemo 选关层: 卡 640x900+今日/本周/本月三行+异步拉取缓存+通关失效;
④通关上报随带 level(复习关 0); ⑤零回退: v185 ?v=78/v176 dispWord/
v175 SHRINK/v172 钉扎/红钮/补课路由。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v186.js, 再 python tools/check_v186main.py"""
import io, json, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')


def u(s):
    return ''.join('\\u%04X' % ord(c) if ord(c) > 126 else c for c in s)


d = json.load(io.open('assets/resources/data/sight_words.json', encoding='utf-8'))
allw = {}
for lv in d['levels']:
    for w in lv['words']:
        allw[w['w']] = w

fails = 0


def chk(name, ok, detail=''):
    global fails
    mark = 'PASS' if ok else 'FAIL'
    if not ok:
        fails += 1
    print(f'{mark}  {name}' + (f'  {detail}' if detail and not ok else ''))


chk('词表总量 7614 不动', d['total'] == 7614 and len(allw) == 7614)
chk('v185 enc 锚 ms 不回退', 'Ms Brilliant' in allw['ms']['enc']
    and allw['ms']['cn'] == '女士')
chk('v183 cn 锚 smith 不回退', allw['smith']['cn'] == '铁匠')
chk('v184 cn 锚 recognise 不回退', allw['recognise']['cn'] == '认出；意识到')

src = io.open('assets/scripts/api/mgapi.ts', encoding='utf-8').read()
chk('mgapi reviewDone 可选 level',
    'export function reviewDone(words: string[], level?: number): Promise<any> {' in src
    and 'if (level && level >= 1) body.level = level;' in src)
chk('mgapi levelStats 新端点',
    "authReq('GET', '/mgapi/level/stats', undefined)" in src)
chk('v185 音频直链 ?v=78 x3 不回退', src.count(".mp3?v=78") == 3)
chk('旧 ?v=77 清零不变', src.count(".mp3?v=77") == 0)

raw = io.open('temp/probe_v186.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    ('MG_VER 186', 'MG_VER=186;', 1),
    ('旧 MG_VER 185 清零', 'MG_VER=185', 0),
    ('MG_VER_SLICE 186', 'MG_VER_SLICE=186', 1),
    # 通关上报随带 level(复习关 0)
    ('reviewDone 随带 level', 'reviewDone(this.curWin.map((x)=>x.w),this.revMode?0:this.level)', 1),
    ('计数缓存通关失效', 'this.lvlStats=null;', 1),
    # 选关层计数器
    ('卡 640x900', 'panel(640,900,C.card,28)', 1),
    ('三行 label', 'label("",28,C.green,true)', 1),
    ('今日文案', '"' + u('今日') + '"+s.day+"' + u('关') + '"', 1),
    ('本周文案', '"' + u('本周') + '"+s.week+"' + u('关') + '"', 1),
    ('本月文案', '"' + u('本月') + '"+s.month+"' + u('关') + '"', 1),
    ('异步拉取+缓存', 'if(this.lvlStats){statFill(this.lvlStats);}else{levelStats().then', 1),
    ('层级守卫', 'if(this.picker===ov&&ov.isValid)statFill(s);', 1),
    # 零回退
    ('音频缓存穿透 v78', '?v=78', 3),
    ('v176 翻卡正面 dispWord', 'constwlab=label(dispWord(word.w),fs,C.en,true);', 1),
    ('v175 新词卡 dispWord+SHRINK', 'constwl=label(dispWord(w.w),fs,C.en,true);wl.getComponent(Label).overflow=Label.Overflow.SHRINK;', 1),
    ('v172 层级钉扎', 'this.root.addChild(box);box.setSiblingIndex(this.zone.getSiblingIndex()+1);', 1),
    ('红钮 unplayed=learns===0', 'constunplayed=learns===0;', 1),
    ('advance atFrontier 抬 prog', 'constatFrontier=this.level>=this.prog;', 1),
    ('标题「红色=没玩过」保留', u('红色=没玩过'), 1),
]
for name, pat, want in checks:
    got = count(pat)
    mark = 'PASS' if got == want else 'FAIL'
    if got != want:
        fails += 1
    print(f'{mark}  {name}: got={got} want={want}')

print('FAILS=' + str(fails))
sys.exit(1 if fails else 0)
