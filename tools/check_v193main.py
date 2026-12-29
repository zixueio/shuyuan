# -*- coding: utf-8 -*-
r"""v193 产物断言(sfx 远端兜底——cards 分包下载失败期间激励音效全哑根治):
①MG_VER 193(旧 192 清零)+MG_VER_SLICE 193;
②mgapi.ts 新导出 sfxUrl(/atlas/audio/sfx/<name>);
③Theme sfx 重构: 包没就绪不再静默跳过→sfxRemote 远端兜底; 本地加载失败
  也走远端; 成功才缓存(不再缓存 null 永久哑); sfxRemote 成功缓存复用、
  失败不缓存下次重试;
④零回退: v189 全量锚(慢车道/cardsNow 分流/秒占位/探针副标题/v187 HUD/
  v78×3/dispWord/SHRINK/钉扎/红钮/补课/reviewDone level)。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v193.js, 再 python tools/check_v193main.py"""
import io
import re
import sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')


def u(s):
    return ''.join('\\u%04X' % ord(c) if ord(c) > 126 else c for c in s)


fails = 0


def chk(name, ok, detail=''):
    global fails
    mark = 'PASS' if ok else 'FAIL'
    if not ok:
        fails += 1
    print(f'{mark}  {name}' + (f'  {detail}' if detail and not ok else ''))


# 词表数据锚(零回退)
import json  # noqa: E402
d = json.load(io.open('assets/resources/data/sight_words.json', encoding='utf-8'))
allw = {}
for lv in d['levels']:
    for w in lv['words']:
        allw[w['w']] = w
chk('词表总量 7614 不动', d['total'] == 7614 and len(allw) == 7614)
chk('v185 enc 锚 ms 不回退', 'Ms Brilliant' in allw['ms']['enc']
    and allw['ms']['cn'] == '女士')

# 源检: Theme.ts
theme_src = io.open('assets/scripts/game/Theme.ts', encoding='utf-8').read()
chk('Theme 导入 sfxUrl',
    "import { loadLocal, saveLocal, sfxUrl } from '../api/mgapi';" in theme_src)
chk('Theme sfxRemote 定义', 'function sfxRemote(name: string): void {' in theme_src)
chk('Theme sfx 包没就绪走 sfxRemote',
    'sfxRemote(name);   // v193 包没就绪不再静默跳过' in theme_src)
chk('Theme sfx 本地加载失败走 sfxRemote',
    'else {\n                sfxRemote(name);   // v193 本地加载失败也走远端兜底\n            }'
    in theme_src)
chk('Theme sfx 静默跳过清零', '包没就绪: 跳过本次' not in theme_src)
chk('Theme sfx 成功才缓存(不再缓存 null)',
    theme_src.count('_clips[name] = clip;') == 1
    and 'if (clip) {\n                _clips[name] = clip;' in theme_src)
chk('Theme sfxRemote 成功缓存复用+失败不缓存',
    '_clips[name] === undefined) _clips[name] = c;' in theme_src
    and 'if (!c) return;' in theme_src)
chk('Theme cardsNow 导出保持', 'export function cardsNow(): any {' in theme_src)
chk('Theme 慢车道保持', '_CARDS_RETRY_DELAYS = [10000, 30000, 60000];' in theme_src)

# 源检: mgapi.ts
mg_src = io.open('assets/scripts/api/mgapi.ts', encoding='utf-8').read()
chk('mgapi sfxUrl 导出', 'export function sfxUrl(name: string): string {' in mg_src)
chk('mgapi sfxUrl 指向 atlas sfx 档', "BASE_URL + '/atlas/audio/sfx/' + name" in mg_src)

# 源检: 版本号
fd_src = io.open('assets/scripts/game/FlipDemo.ts', encoding='utf-8').read()
chk('FlipDemo MG_VER 193', 'const MG_VER = 193;' in fd_src)
fs_src = io.open('assets/scripts/game/FruitSlice.ts', encoding='utf-8').read()
chk('FruitSlice MG_VER_SLICE 193', 'const MG_VER_SLICE = 193;' in fs_src)

# 产物检(esbuild 探针)
raw = io.open('temp/probe_v193.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    ('MG_VER 193', 'MG_VER=193;', 1),
    ('旧 MG_VER 192 清零', 'MG_VER=192', 0),
    ('MG_VER_SLICE 193', 'MG_VER_SLICE=193', 1),
    # v193 sfx 远端兜底
    ('sfxUrl atlas sfx 直链', '"/atlas/audio/sfx/"', 1),
    ('sfxRemote 定义+两处调用', 'sfxRemote(name)', 3),
    ('sfxRemote 走 loadAudio(sfxUrl)', 'loadAudio(sfxUrl(name),(c)=>{', 1),
    ('sfxRemote 失败不缓存', 'loadAudio(sfxUrl(name),(c)=>{if(!c)return;', 1),
    ('sfx 成功才缓存', 'if(clip){_clips[name]=clip;', 1),
    ('sfxRemote 成功缓存守卫', 'if(_clips[name]===void0)_clips[name]=c;', 1),
    # v189 零回退
    ('重试慢车道 1e4/3e4/6e4', '_CARDS_RETRY_DELAYS=[1e4,3e4,6e4]', 1),
    ('重试上限 3 保持', '_CARDS_RETRY_MAX=3', 1),
    ('cardsNow 导出', 'functioncardsNow(){return_cardsBundle;}', 1),
    ('探针文案保留(副标题)', '"' + u('卡面资源包下载失败, 请检查网络') + '"', 1),
    ('探针 Toast 清零(subLab 直落)',
     'mgReport("bundle",{ok:!!bundle,rt:cardsAttempts()});if(!bundle){'
     'constmsg="' + u('卡面资源包下载失败, 请检查网络') + '";'
     'this.subLab.string+="\\u26A0"+msg;}', 1),
    ('mgReport 带 rt', 'mgReport("bundle",{ok:!!bundle,rt:cardsAttempts()})', 1),
    ('v188 成功清零保持', '_cardsBundle=bundle;_cardsAttempt=0;', 1),
    ('loadClip/playNwAudio cardsNow 分流',
     'constbundle=cardsNow();if(bundle){bundle.load("wordaudio/"', 2),
    ('loadLocalArt 秒占位',
     'constbundle=cardsNow();if(!bundle){_FlipCard.lastArtErr='
     + '"' + u('包:null') + '"', 1),
    ('playNwAudio local cardsNow',
     'constlocal=(cb)=>{constbundle=cardsNow();', 1),
    ('loadNwArt cardsNow 直取', 'constlb=cardsNow();if(lb&&!haveNet)', 1),
    ('loadArtViaWxImage cardsNow', 'constlb=cardsNow();if(lb&&!settled)', 1),
    # v187 零回退
    ('v187 HUD 竖屏位 -150,575', 'this.statHud.node.setPosition(-150,575,0)', 1),
    ('v187 HUD 占位符', '"' + u('日 – ')[:-1] + '\\xB7' + u(' 周 – ')[:-1] + '\\xB7'
     + u(' 月 – ')[:-1] + '"', 1),
    ('v187 通关即时刷', 'this.lvlStats=null;this.refreshLvlStats();', 1),
    # v192 侧栏三行(右上角单行形态已退役, v189 时代正则锚作废)
    ('v192 statSideLabs 三行', 'statSideLabs=["' + u('日 –') + '","' + u('周 –')
     + '","' + u('月 –') + '"]', 1),
    ('v192 窄横屏/竖屏隐 statSideLabs',
     'for(constln of this.statSideLabs)ln.active=false', 2),
    # 更早版本锚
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

print('FAILS=' + str(fails))
sys.exit(1 if fails else 0)
