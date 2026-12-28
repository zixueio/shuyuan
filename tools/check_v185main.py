# -*- coding: utf-8 -*-
r"""v185 产物+数据断言(鼓励句对齐新卡义+音频缓存穿透):
①MG_VER 185(旧 184 清零)+MG_VER_SLICE 185;
②mgapi.ts: encUrl/encZhUrl ?v=78(旧 77 清零)+audioUrlZh 带 ?v=78;
③数据层: 29 词 enc/enc_cn 新义到位(ms 女士句无 MS company/john 人名句无
  厕所/server 服务器句/punch 拳击句/ass 驴句), v184 短译与 v183 保留义锚
  零回退, enc 其余词原样(ireland/john enc 长度变化仅限 29 词清单);
④零回退: v176 dispWord/v175 SHRINK/v172 钉扎/红钮/补课路由。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v185.js, 再 python tools/check_v185main.py"""
import io, json, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')


def u(s):
    return ''.join('\\u%04X' % ord(c) if ord(c) > 126 else c for c in s)


d = json.load(io.open('assets/resources/data/sight_words.json', encoding='utf-8'))
allw = {}
for lv in d['levels']:
    for w in lv['words']:
        allw[w['w']] = w

sys.path.insert(0, 'tools')
from mg_enc_sense_fixes import ENC_FIXES

fails = 0


def chk(name, ok, detail=''):
    global fails
    mark = 'PASS' if ok else 'FAIL'
    if not ok:
        fails += 1
    print(f'{mark}  {name}' + (f'  {detail}' if detail and not ok else ''))


bad = [w for w, (e, ec) in ENC_FIXES.items()
       if allw[w]['enc'] != e or allw[w]['enc_cn'] != ec]
chk('29 词 enc/enc_cn 落库', not bad, str(bad[:6]))
chk('ms 卡=女士 enc=女士句', allw['ms']['cn'] == '女士'
    and 'Ms Brilliant' in allw['ms']['enc'] and 'MS company' not in allw['ms']['enc'])
chk('john enc 无厕所义', 'toilet' not in allw['john']['enc'].lower()
    or allw['john']['enc'] == ENC_FIXES['john'][0])
chk('server enc=服务器句', 'super server' in allw['server']['enc'])
chk('punch enc=拳击句', 'boxing star' in allw['punch']['enc'])
chk('ass enc=驴句', 'little ass kicks' in allw['ass']['enc'])
chk('ireland enc 原样', allw['ireland']['enc'] == 'Ireland is far, but victory is right in your hands!')
chk('david enc 原样(名词条未动)', allw['david']['enc'] == 'Brave as David, you just beat this level like a champ!')
chk('v184 短译锚 recognise', allw['recognise']['cn'] == '认出；意识到')
chk('v183 保留义锚 smith', allw['smith']['cn'] == '铁匠')
chk('ireland py', allw['ireland']['py'] == 'ài ěr lán')
chk('词表总量 7614', d['total'] == 7614 and len(allw) == 7614)

src = io.open('assets/scripts/api/mgapi.ts', encoding='utf-8').read()
chk('音频直链 ?v=78 x3', src.count(".mp3?v=78") == 3)
chk('旧 ?v=77 清零', src.count(".mp3?v=77") == 0)
chk('audioUrlZh 带 ?v=78', "audio/zh/cn-' + art.toLowerCase() + '.mp3?v=78'" in src.replace('\n', '').replace(' ', '') or '.mp3?v=78\';' in src)

raw = io.open('temp/probe_v185.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    ('MG_VER 185', 'MG_VER=185;', 1),
    ('旧 MG_VER 184 清零', 'MG_VER=184', 0),
    ('MG_VER_SLICE 185', 'MG_VER_SLICE=185', 1),
    ('音频缓存穿透 v78', '?v=78', 3),
    ('旧 v77 清零', '?v=77', 0),
    ('bundle ms enc 新句', u("Ms Brilliant"), 1),
    # 零回退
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
