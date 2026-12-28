# -*- coding: utf-8 -*-
r"""v184 产物+数据断言(语料批卡面 cn 全面短译):
①MG_VER 184(旧 183 清零)+MG_VER_SLICE 184;
②数据层: 语料批长释义(>12 字)清零, 抽样锚(recognise=认出；意识到/
  senate=参议院/eighth=第八/server=服务器(图证纠偏)/punch=用拳打/
  ass=驴/closer=更近的/sooner=更早), v183 保留义锚(铁匠/院长/优雅…
  义不变措辞缩短), enc 原样, 总量 7614;
③显示层: DISPLAY_CAPS 343 条(336+6 人像名), 产物键值抽检;
④零回退: v176 dispWord/v175 SHRINK/v172 钉扎/红钮/补课路由。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v184.js, 再 python tools/check_v184main.py"""
import io, json, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')


def u(s):
    return ''.join('\\u%04X' % ord(c) if ord(c) > 126 else c for c in s)


# ============ 数据层 ============
d = json.load(io.open('assets/resources/data/sight_words.json', encoding='utf-8'))
allw = {}
for lv in d['levels']:
    for w in lv['words']:
        allw[w['w']] = w
nw = {w['w']: w for w in json.load(io.open('tools/new_words_corpus.json', encoding='utf-8'))}

sys.path.insert(0, 'tools')
from mg_cn_short_fixes import S

fails = 0


def chk(name, ok, detail=''):
    global fails
    mark = 'PASS' if ok else 'FAIL'
    if not ok:
        fails += 1
    print(f'{mark}  {name}' + (f'  {detail}' if detail and not ok else ''))


bad = [w for w, cn in S.items() if allw.get(w, {}).get('cn') != cn]
chk('sight_words %d 短译全落库' % len(S), not bad, str(bad[:6]))
chk('new_words_corpus 同步', all(allw[w]['cn'] == nw[w]['cn'] for w in S if w in nw))
resid = [(w, nw[w]['cn']) for w in nw
         if len(nw[w]['cn']) > 12 and '（' not in nw[w]['cn']]
chk('语料批长释义(>12 字)清零', not resid, str(resid[:6]))
for w, want in [('recognise', '认出；意识到'), ('senate', '参议院'),
                ('ireland', '爱尔兰'), ('eighth', '第八'), ('jan', '一月'),
                ('server', '服务器'), ('punch', '用拳打；拳击'), ('ass', '驴'),
                ('closer', '更近的'), ('sooner', '更早；更快'),
                ('mere', '小湖；湖泊'), ('thatcher', '盖草屋顶的工匠'),
                ('luke', '卢克（男子名）'), ('edward', '爱德华（男子名）'),
                ('mr', '先生'), ('smith', '铁匠'), ('grace', '优雅')]:
    chk('cn %s' % w, allw[w]['cn'] == want, allw[w]['cn'])
chk('ireland py', allw['ireland']['py'] == 'ài ěr lán')
chk('recognise py', allw['recognise']['py'].startswith('rèn chū'))
chk('enc 原样', allw['ireland']['enc_cn'] == '爱尔兰很远，可胜利就在你手中！')
chk('john enc 原样', allw['john']['enc'] == 'You found the john and the exit to victory — level cleared!')
chk('词表总量 7614', d['total'] == 7614 and len(allw) == 7614)

src = io.open('assets/scripts/game/FlipCard.ts', encoding='utf-8').read()
m = re.search(r'const DISPLAY_CAPS[^=]*=\s*\{(.*?)\};', src, re.S)
n_caps = len(re.findall(r"'[^']+':", m.group(1)))
chk('DISPLAY_CAPS 343 条', n_caps == 343, n_caps)

wd = io.open('assets/scripts/game/WordData.ts', encoding='utf-8').read()
chk('WordData recognise 已短译', '"cn": "认出；意识到"' in wd)

# ============ 产物层(探针) ============
raw = io.open('temp/probe_v184.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    ('MG_VER 184', 'MG_VER=184;', 1),
    ('旧 MG_VER 183 清零', 'MG_VER=183', 0),
    ('MG_VER_SLICE 184', 'MG_VER_SLICE=184', 1),
    ('dispWord fn 保留', 'returnDISPLAY_CAPS[w]||w', 1),
    ('disp ireland:Ireland', '"ireland":"Ireland"', 1),
    ('disp luke:Luke(新补)', '"luke":"Luke"', 1),
    ('disp edward:Edward(新补)', '"edward":"Edward"', 1),
    ('bundle recognise cn', '"cn":"%s"' % u('认出；意识到'), 1),
    ('bundle senate cn', '"cn":"%s"' % u('参议院'), 1),
    # 零回退
    ('v176 翻卡正面 dispWord', 'constwlab=label(dispWord(word.w),fs,C.en,true);', 1),
    ('v175 新词卡 dispWord+SHRINK', 'constwl=label(dispWord(w.w),fs,C.en,true);wl.getComponent(Label).overflow=Label.Overflow.SHRINK;', 1),
    ('v172 层级钉扎', 'this.root.addChild(box);box.setSiblingIndex(this.zone.getSiblingIndex()+1);', 1),
    ('红钮 unplayed=learns===0', 'constunplayed=learns===0;', 1),
    ('nextBackfill 零遍数口径', 'if(this.levelLearns(l)===0)returnl;', 1),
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
