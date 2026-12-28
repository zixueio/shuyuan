# -*- coding: utf-8 -*-
r"""v188 产物断言(cards 分包退避重试自愈——v186 真分包后弱网首下失败偶发
「cards包失败 null」):
①MG_VER 188(旧 187 清零)+MG_VER_SLICE 188;
②Theme.getCards 退避重试: _CARDS_RETRY_MAX=3/_CARDS_RETRY_DELAYS=[2000,5000,
  10000]/重试排程期间新调用排队(_cardsBusy||_cardsTimer)/成功清零/全败才回 null;
③探针文案改人话「卡面资源包下载失败, 请检查网络」+mgReport 带 rt=cardsAttempts();
④Theme.ts:381 类型安全化((sf as any).border, 运行时行为零变化);
⑤零回退: v187 HUD 常驻行/v185 ?v=78/v176 dispWord/v175 SHRINK/v172 钉扎/
  红钮/补课路由/reviewDone 带 level。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v188.js, 再 python tools/check_v188main.py"""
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
# Theme.ts 源检(skinSprite 只被 Home 引用, FlipDemo 探针 tree-shake 掉)
theme_src = io.open('assets/scripts/game/Theme.ts', encoding='utf-8').read()
chk('Theme.ts sf.border 类型断言', '(sf as any).border = new Rect(border, border, border, border);' in theme_src)

raw = io.open('temp/probe_v188.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    ('MG_VER 188', 'MG_VER=188;', 1),
    ('旧 MG_VER 187 清零', 'MG_VER=187', 0),
    ('MG_VER_SLICE 188', 'MG_VER_SLICE=188', 1),
    # v188 getCards 退避重试(Theme.ts 经 bundle 进入产物)
    ('重试上限 3', '_CARDS_RETRY_MAX=3', 1),
    ('退避间隔 2s/5s/10s', '_CARDS_RETRY_DELAYS=[2e3,5e3,1e4]', 1),
    ('单例双闸 busy|timer', 'if(_cardsBusy||_cardsTimer)return;', 1),
    ('重试排程清 timer', '_cardsTimer=null;', 2),
    ('排程 setTimeout', '_cardsTimer=setTimeout(_loadCards,delay);', 1),
    ('重试计数', '_cardsAttempt+=1;', 1),
    ('成功清零', '_cardsBundle=bundle;_cardsAttempt=0;', 1),
    ('失败不缓存', 'if(!err&&bundle)', 1),
    ('cardsAttempts 导出', 'functioncardsAttempts()', 1),
    # 探针文案+埋点
    ('探针文案改人话', '"' + u('卡面资源包下载失败, 请检查网络') + '"', 1),
    ('旧「cards包失败 null」清零', u('cards包失败null'), 0),
    ('mgReport 带 rt', 'mgReport("bundle",{ok:!!bundle,rt:cardsAttempts()})', 1),
    # 零回退: v187
    ('v187 HUD 竖屏位 -150,575', 'this.statHud.node.setPosition(-150,575,0)', 1),
    ('v187 HUD 占位符', '"' + u('日 – ')[:-1] + '\\xB7' + u(' 周 – ')[:-1] + '\\xB7'
     + u(' 月 – ')[:-1] + '"', 1),
    ('v187 通关即时刷', 'this.lvlStats=null;this.refreshLvlStats();', 1),
    # 零回退: 更早版本锚
    ('音频缓存穿透 v78', '?v=78', 3),
    ('v176 翻卡正面 dispWord', 'constwlab=label(dispWord(word.w),fs,C.en,true);', 1),
    ('v175 新词卡 SHRINK',
     'constwl=label(dispWord(w.w),fs,C.en,true);wl.getComponent(Label).overflow=Label.Overflow.SHRINK;', 1),
    ('v172 层级钉扎',
     'this.root.addChild(box);box.setSiblingIndex(this.zone.getSiblingIndex()+1);', 1),
    ('红钮 unplayed=learns===0', 'constunplayed=learns===0;', 1),
    ('补课 advance atFrontier', 'constatFrontier=this.level>=this.prog;', 1),
    ('reviewDone 随带 level',
     'reviewDone(this.curWin.map((x)=>x.w),this.revMode?0:this.level)', 1),
]
for name, pat, want in checks:
    got = count(pat)
    mark = 'PASS' if got == want else 'FAIL'
    if got != want:
        fails += 1
    print(f'{mark}  {name}: got={got} want={want}')

# 侧栏 HUD 右上角: esbuild 会重命名局部 W→W2, 正则容忍数字后缀
got = len(re.findall(r'setPosition\(W\d*/2-30,575,0\)', flat))
mark = 'PASS' if got == 1 else 'FAIL'
if got != 1:
    fails += 1
print(f'{mark}  v187 HUD 侧栏右上角: got={got} want=1')

print('FAILS=' + str(fails))
sys.exit(1 if fails else 0)
