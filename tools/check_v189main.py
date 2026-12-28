# -*- coding: utf-8 -*-
r"""v189 产物断言(开关卡资源加载慢+报错根治——音频/插画链脱钩 cards 分包
下载 + flipart 压 384px 调色板量化):
①MG_VER 189(旧 188 清零)+MG_VER_SLICE 189;
②Theme: 新导出 cardsNow()(直取已就绪 bundle 不下载不排队); _CARDS_RETRY_
  DELAYS 拉长 [10000,30000,60000](慢车道, 下载本身分钟级); sfx 包没就绪
  跳过不排队不缓存;
③FlipCard: loadClip 包没就绪直接远端(不等整包下载); loadLocalArt 包没
  就绪秒落占位; loadArtViaWxImage 本地先上屏改 cardsNow 直取;
④FlipDemo: playNwAudio local 包没就绪直接远端(新词门卡「开始本关」不再
  被下载链锁死); loadNwArt/loadRowArt 包没就绪跳过本地; v29 探针不再弹
  报错 Toast(游戏已可玩, 只留副标题 ⚠+mglog); v56 开屏门 getCards 排队
  语义保留(7s 超时兜底不变);
⑤FruitSlice/Battle: loadFruitArt/loadBattleArt 本地兜底改 cardsNow 直取;
⑥flipart 素材: 220 张全 P mode 调色板 PNG(384px 保持), 总量 ≤2.0MB;
⑦零回退: v188 重试语义(MAX=3/成功清零/失败不缓存)/v187 HUD 常驻行/
  v185 ?v=78/v176 dispWord/v175 SHRINK/v172 钉扎/红钮/补课路由/
  reviewDone 带 level。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v189.js, 再 python tools/check_v189main.py"""
import glob
import io
import json
import os
import re
import sys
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

# flipart 素材检: 全 P mode + 总量收敛
from PIL import Image  # noqa: E402
fj = sorted(glob.glob('assets/cards/flipart/*.jpg'))
tot = sum(os.path.getsize(f) for f in fj)
pmode = sum(1 for f in fj if Image.open(f).mode == 'P')
chk('flipart 220 张', len(fj) == 220, f'got={len(fj)}')
chk('flipart 全 P mode 调色板', pmode == 220, f'got={pmode}')
chk('flipart 总量 ≤2.0MB(原 11.4MB)', tot <= 2.0 * 1048576,
    f'got={tot/1048576:.2f}MB')
im0 = Image.open(fj[0])
chk('flipart 尺寸 384 保持', im0.size == (384, 384), str(im0.size))

# 源检: Theme.ts
theme_src = io.open('assets/scripts/game/Theme.ts', encoding='utf-8').read()
chk('Theme 慢车道 10/30/60s',
    '_CARDS_RETRY_DELAYS = [10000, 30000, 60000];' in theme_src)
chk('Theme 重试上限 3 保持', 'const _CARDS_RETRY_MAX = 3;' in theme_src)
chk('Theme cardsNow 导出', 'export function cardsNow(): any {' in theme_src)
chk('Theme cardsNow 直取不排队', 'return _cardsBundle;\n}' in theme_src)
chk('Theme sfx 走 cardsNow', 'const bundle = cardsNow();' in theme_src
    and 'if (!bundle) return;   // 包没就绪' in theme_src)
chk('Theme sfx 不再排队 getCards',
    re.search(r'export function sfx\(name: string\): void \{[^}]*getCards',
              theme_src, re.S) is None)
chk('Theme getCards 单例保留(开屏门/探针用)',
    'export function getCards(cb: (bundle: any) => void): void {' in theme_src)

# 源检: FlipCard.ts
fc_src = io.open('assets/scripts/game/FlipCard.ts', encoding='utf-8').read()
chk('FlipCard 导入 cardsNow', 'pulse, cardsNow,' in fc_src)
chk('FlipCard loadClip cardsNow 分流',
    fc_src.count('const bundle = cardsNow();') >= 1
    and 'this.loadRemoteClip(cb);\n    }\n\n    /** 远端兜底' in fc_src)
chk('FlipCard loadLocalArt 秒占位',
    'FlipCard.lastArtErr = \'包:null\';' in fc_src
    and re.search(r'private loadLocalArt[^{]*\{\s*const bundle = cardsNow\(\);',
                  fc_src) is not None)
chk('FlipCard loadArtViaWxImage 本地先上屏 cardsNow',
    'const lb = cardsNow();' in fc_src)
chk('FlipCard 无残留 getCards', 'getCards' not in fc_src)

# 源检: FlipDemo.ts / FruitSlice.ts / Battle.ts
fd_src = io.open('assets/scripts/game/FlipDemo.ts', encoding='utf-8').read()
chk('FlipDemo 导入 cardsNow', 'cardsNow, panel' in fd_src)
chk('FlipDemo v56 开屏门 getCards 保留',
    fd_src.count('getCards((b: any) => {') == 1)
chk('FlipDemo playNwAudio local cardsNow',
    re.search(r'const local = \(cb[^{]*\{\s*const bundle = cardsNow\(\);',
              fd_src) is not None)
chk('FlipDemo loadNwArt cardsNow', 'const lb = cardsNow();' in fd_src)
chk('FlipDemo loadRowArt finish cardsNow',
    fd_src.count('const bundle = cardsNow();') == 2
    and '// v189: cardsNow 直取(包没就绪放弃本地兜底' in fd_src)
chk('FlipDemo 探针去 Toast', re.search(
    r"mgReport\('bundle', \{ok: !!bundle, rt: cardsAttempts\(\)\}\);\s*"
    r"if \(!bundle\) \{\s*const msg = '卡面资源包下载失败, 请检查网络';\s*"
    r"this\.subLab\.string \+= '  ⚠' \+ msg;\s*\}", fd_src) is not None)
chk('FlipDemo 探针留副标题 ⚠',
    "this.subLab.string += '  ⚠' + msg;" in fd_src)
chk('FlipDemo MG_VER 189', 'const MG_VER = 189;' in fd_src)

fs_src = io.open('assets/scripts/game/FruitSlice.ts', encoding='utf-8').read()
chk('FruitSlice MG_VER_SLICE 189', 'const MG_VER_SLICE = 189;' in fs_src)
chk('FruitSlice loadFruitArt cardsNow', 'const lb = cardsNow();' in fs_src)
chk('FruitSlice 无残留 getCards', 'getCards' not in fs_src)

bt_src = io.open('assets/scripts/game/Battle.ts', encoding='utf-8').read()
chk('Battle loadBattleArt cardsNow', 'const lb = cardsNow();' in bt_src)
chk('Battle 无残留 getCards', 'getCards' not in bt_src)

# 产物检(esbuild 探针)
raw = io.open('temp/probe_v189.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    ('MG_VER 189', 'MG_VER=189;', 1),
    ('旧 MG_VER 188 清零', 'MG_VER=188', 0),
    ('MG_VER_SLICE 189', 'MG_VER_SLICE=189', 1),
    # v189 Theme 慢车道(esbuild 数字形态 10000→1e4)
    ('重试慢车道 1e4/3e4/6e4', '_CARDS_RETRY_DELAYS=[1e4,3e4,6e4]', 1),
    ('重试上限 3 保持', '_CARDS_RETRY_MAX=3', 1),
    ('cardsNow 导出', 'functioncardsNow()', 1),
    ('cardsNow 直取语义', 'functioncardsNow(){return_cardsBundle;}', 1),
    ('探针文案保留(副标题)', '"' + u('卡面资源包下载失败, 请检查网络') + '"', 1),
    ('探针 Toast 清零(subLab 直落)',
     'mgReport("bundle",{ok:!!bundle,rt:cardsAttempts()});if(!bundle){'
     'constmsg="' + u('卡面资源包下载失败, 请检查网络') + '";'
     'this.subLab.string+="\\u26A0"+msg;}', 1),
    ('mgReport 带 rt', 'mgReport("bundle",{ok:!!bundle,rt:cardsAttempts()})', 1),
    ('v188 成功清零保持', '_cardsBundle=bundle;_cardsAttempt=0;', 1),
    # v189 FlipCard.loadClip + FlipDemo.playNwAudio: 包没就绪直接远端(2 处同形)
    ('loadClip/playNwAudio cardsNow 分流',
     'constbundle=cardsNow();if(bundle){bundle.load("wordaudio/"', 2),
    # v189 FlipCard.loadLocalArt: 包没就绪秒占位(esbuild 类名 _FlipCard)
    ('loadLocalArt 秒占位',
     'constbundle=cardsNow();if(!bundle){_FlipCard.lastArtErr='
     + '"' + u('包:null') + '"', 1),
    # v189 FlipDemo.playNwAudio: local 直取+直接远端
    ('playNwAudio local cardsNow',
     'constlocal=(cb)=>{constbundle=cardsNow();', 1),
    # v189 loadNwArt/loadArtViaWxImage 直取
    ('loadNwArt cardsNow 直取', 'constlb=cardsNow();if(lb&&!haveNet)', 1),
    ('loadArtViaWxImage cardsNow', 'constlb=cardsNow();if(lb&&!settled)', 1),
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
