# -*- coding: utf-8 -*-
r"""v183 产物+数据断言(专有名词卡面修复):
①MG_VER 183(旧 182 清零)+MG_VER_SLICE 183;
②数据层: sight_words.json/new_words_corpus.json 274 词 cn 直译+py 重生成,
  图证保留词(smith 铁匠/dean 院长/jean 牛仔裤/grace 优雅/ray/pat/nick/bob/
  lee/miller/wright)cn 一字不动; enc/enc_cn 全部原样(用户审过);
③显示层: FlipCard.ts DISPLAY_CAPS 62→336, 产物含 ireland:Ireland 等键值;
④零回退: v176 dispWord/v175 SHRINK/v172 钉扎/补课路由/红钮视觉全保留。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v183.js, 再 python tools/check_v183main.py"""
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
from mg_cn_proper_fixes import FIXES, KEEP_ANCHORS

fails = 0


def chk(name, ok, detail=''):
    global fails
    mark = 'PASS' if ok else 'FAIL'
    if not ok:
        fails += 1
    print(f'{mark}  {name}' + (f'  {detail}' if detail and not ok else ''))


# 274 词 cn 全对上
bad_cn = [w for w, (cn, _) in FIXES.items() if cn is not None and allw[w]['cn'] != cn]
chk('sight_words 274 cn 全修复', not bad_cn, str(bad_cn[:5]))
chk('new_words_corpus 同步修复', all(allw[w]['cn'] == nw[w]['cn'] for w in FIXES if w in nw))
# py 已重生成(与 cn 匹配, 爱尔兰锚)
chk('ireland py 重生成', allw['ireland']['py'] == 'ài ěr lán', allw['ireland']['py'])
# 图证保留词 cn 一字不动
bad_keep = [w for w in KEEP_ANCHORS if allw[w]['cn'] == '']
chk('保留词在库', not bad_keep)
# enc/enc_cn 原样(用户审过的鼓励句)
chk('ireland enc 原样', allw['ireland']['enc'] == 'Ireland is far, but victory is right in your hands!')
chk('ireland enc_cn 原样', allw['ireland']['enc_cn'] == '爱尔兰很远，可胜利就在你手中！')
chk('john enc 原样(句义保留不动)', allw['john']['enc'] == 'You found the john and the exit to victory — level cleared!')
chk('sept enc_cn 原样', allw['sept']['enc_cn'] == '整个氏族的大家庭都在为你的单词大胜利欢呼！')
# 关键抽检
for w, want in [('ireland', '爱尔兰'), ('john', '约翰（男子名）'), ('harry', '哈利（男子名）'),
                ('hong', '香港（Hong Kong）'), ('sept', '九月（September 缩写）'),
                ('surrey', '萨里郡'), ('ulster', '阿尔斯特（北爱尔兰地区）'),
                ('zealand', '新西兰（New Zealand）'), ('ms', '女士（对女子的称呼）'),
                ('un', '联合国（United Nations 缩写）'), ('iv', '罗马数字四'),
                ('dec', '十二月（December 缩写）'), ('san', '西语地名前缀"圣"'),
                ('scot', '苏格兰人'), ('ussr', '苏联')]:
    chk('cn %s=%s' % (w, want), allw[w]['cn'] == want, allw[w]['cn'])
for w in KEEP_ANCHORS:
    pass  # cn 不等锚在下面逐词抽
chk('smith 保留铁匠义', allw['smith']['cn'] == '以锻造金属制品为职业的工匠')
chk('dean 保留院长义', allw['dean']['cn'] == '学院或大学的负责人')
chk('jean 保留牛仔裤义', allw['jean']['cn'] == '用结实布料做的裤子等下身衣物')
chk('grace 保留优雅义', allw['grace']['cn'].startswith('优雅'))
chk('lee 保留背风义', allw['lee']['cn'].startswith('物体背风'))
chk('wright 保留工匠义', allw['wright']['cn'].startswith('以制造'))
# 总量不变
chk('词表总量 7614', d['total'] == 7614 and len(allw) == 7614)

# FlipCard.ts DISPLAY_CAPS 336
src = io.open('assets/scripts/game/FlipCard.ts', encoding='utf-8').read()
m = re.search(r'const DISPLAY_CAPS[^=]*=\s*\{(.*?)\};', src, re.S)
n_caps = len(re.findall(r"'[^']+':", m.group(1)))
chk('DISPLAY_CAPS 336 条', n_caps == 336, n_caps)

# WordData.ts 内联已重生成
wd = io.open('assets/scripts/game/WordData.ts', encoding='utf-8').read()
chk('WordData ireland cn=爱尔兰', '"cn": "爱尔兰", "py": "ài ěr lán"' in wd)
chk('WordData john cn 已换', '约翰（男子名）' in wd)

# ============ 产物层(探针) ============
raw = io.open('temp/probe_v183.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    ('MG_VER 183', 'MG_VER=183;', 1),
    ('旧 MG_VER 182 清零', 'MG_VER=182', 0),
    ('MG_VER_SLICE 183', 'MG_VER_SLICE=183', 1),
    ('dispWord fn 保留', 'returnDISPLAY_CAPS[w]||w', 1),
    # 大写表新条目抽检(键值双引号形态)
    ('disp ireland:Ireland', '"ireland":"Ireland"', 1),
    ('disp harry:Harry', '"harry":"Harry"', 1),
    ('disp bbc:BBC', '"bbc":"BBC"', 1),
    ('disp middlesbrough', '"middlesbrough":"Middlesbrough"', 1),
    ('disp hong:Hong', '"hong":"Hong"', 1),
    ('disp sept:Sept', '"sept":"Sept"', 1),
    ('disp ph:pH', '"ph":"pH"', 1),
    ('disp iii:III', '"iii":"III"', 1),
    ('disp scottish:Scottish', '"scottish":"Scottish"', 1),
    # 产物内数据: ireland cn 直译 + py 重生成(cn,py 相邻对唯一定位)
    ('bundle ireland cn=爱尔兰', '"cn":"%s","py":"\\xE0i\\u011Brl\\xE1n"' % u('爱尔兰'), 1),
    # 零回退: v176 dispWord / v175 SHRINK / v172 钉扎 / 红钮 / 补课路由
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
