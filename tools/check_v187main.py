# -*- coding: utf-8 -*-
r"""v187 产物断言(常驻游玩计数行——v186 藏选关弹层真机从未打开=看不到):
①MG_VER 187(旧 186 清零)+MG_VER_SLICE 187;
②常驻 HUD 行: 占位符「日 – · 周 – · 月 –」+竖屏(-150,575)/侧栏(W/2-30,575)/
  窄横屏隐; applyLvlStats 落两处(HUD+选关层三行); refreshLvlStats 缓存优先;
③三处拉取时机(开屏登录链/通关失效即时刷新/开选关层)+hidePicker 清行;
④选关层三行保留(今日/本周/本月 N 关);
⑤零回退: v185 ?v=78/v176 dispWord/v175 SHRINK/v172 钉扎/红钮/补课路由。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v187.js, 再 python tools/check_v187main.py"""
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

src = io.open('assets/scripts/api/mgapi.ts', encoding='utf-8').read()
chk('mgapi reviewDone 可选 level 不回退',
    'export function reviewDone(words: string[], level?: number): Promise<any> {' in src
    and 'if (level && level >= 1) body.level = level;' in src)
chk('mgapi levelStats 端点不回退',
    "authReq('GET', '/mgapi/level/stats', undefined)" in src)
chk('v185 音频直链 ?v=78 x3 不回退', src.count(".mp3?v=78") == 3)

raw = io.open('temp/probe_v187.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    ('MG_VER 187', 'MG_VER=187;', 1),
    ('旧 MG_VER 186 清零', 'MG_VER=186', 0),
    ('MG_VER_SLICE 187', 'MG_VER_SLICE=187', 1),
    # 常驻 HUD 行(· U+00B7 被 esbuild 转成 \xB7, – U+2013 走 –)
    ('HUD 占位符', '"' + u('日 – ')[:-1] + '\\xB7' + u(' 周 – ')[:-1] + '\\xB7'
     + u(' 月 – ')[:-1] + '"', 1),
    ('HUD 落地串', '"' + u('日 ')[:-1] + '"+s.day+"' + '\\xB7' + u(' 周 ')[:-1]
     + '"+s.week+"' + '\\xB7' + u(' 月 ')[:-1] + '"+s.month', 1),
    ('HUD 竖屏位 -150,575', 'this.statHud.node.setPosition(-150,575,0)', 1),
    ('HUD 窄横屏隐', 'if(this.statHud)this.statHud.node.active=false;', 1),
    ('缓存优先', 'if(this.lvlStats){this.applyLvlStats(this.lvlStats);return;}', 1),
    ('守卫落两处', 'if(rows&&this.picker&&this.picker.isValid){', 1),
    ('三处拉取', 'this.refreshLvlStats()', 3),
    ('通关失效即时刷', 'this.lvlStats=null;this.refreshLvlStats();', 1),
    ('hidePicker 清行', 'this.pickerStatLabs=null;', 1),
    # 选关层三行
    ('三行 label', 'label("",28,C.green,true)', 1),
    ('今日文案', '"' + u('今日') + '"+s.day+"' + u('关') + '"', 1),
    ('本周文案', '"' + u('本周') + '"+s.week+"' + u('关') + '"', 1),
    ('本月文案', '"' + u('本月') + '"+s.month+"' + u('关') + '"', 1),
    # 通关上报随带 level(复习关 0)不回退
    ('reviewDone 随带 level', 'reviewDone(this.curWin.map((x)=>x.w),this.revMode?0:this.level)', 1),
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

# 侧栏右上角: esbuild 会重命名局部 W→W2 等, 用正则容忍数字后缀
got = len(re.findall(r'setPosition\(W\d*/2-30,575,0\)', flat))
mark = 'PASS' if got == 1 else 'FAIL'
if got != 1:
    fails += 1
print(f'{mark}  HUD 侧栏右上角: got={got} want=1')

print('FAILS=' + str(fails))
sys.exit(1 if fails else 0)
