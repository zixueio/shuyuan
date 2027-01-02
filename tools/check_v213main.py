# -*- coding: utf-8 -*-
"""v213 源码+产物级断言: 音效固化——主包 audio/sfx 原生直连三层链全锚。

用法: python tools/check_v213main.py  (仓库根跑)
"""
import io
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FD = os.path.join(ROOT, 'assets', 'scripts', 'game', 'FlipDemo.ts')
FR = os.path.join(ROOT, 'assets', 'scripts', 'game', 'FruitSlice.ts')
TH = os.path.join(ROOT, 'assets', 'scripts', 'game', 'Theme.ts')
MG = os.path.join(ROOT, 'assets', 'scripts', 'api', 'mgapi.ts')
FORT = os.path.join(ROOT, 'build', 'wechatgame_fortified3')
WM = os.path.join(ROOT, 'build', 'web-mobile')
GAME = r'C:\Users\23569\PycharmProjects\ruciapp\YYBattle\Game'

SFX_FILES = ['clear.wav', 'click.wav', 'coin.wav',
             'praise_en.mp3', 'right.wav', 'wrong.wav']

N = 0


def read(p):
    with io.open(p, 'r', encoding='utf-8') as f:
        return f.read()


def ok(cond, msg):
    global N
    N += 1
    if not cond:
        print('FAIL ' + msg)
        sys.exit(1)
    print('ok  ' + msg)


fd = read(FD)
fr = read(FR)
th = read(TH)
mg = read(MG)

# 1 版本指针
ok('const MG_VER = 213;' in fd, 'MG_VER 213')
ok('const MG_VER_SLICE = 213;' in fr, 'MG_VER_SLICE 213')

# 2 mgapi: sfxRaw 原生直连主路径
ok('export function sfxRaw(name: string, onFail?: () => void): void' in mg,
   'sfxRaw 导出(onFail 可选)')
ok('useWebAudioImplement: true' in mg, '微信短音效低延迟参数')
ok("ctx.src = 'audio/sfx/' + name;" in mg, '微信包内相对路径')
ok("new Audio('audio/sfx/' + name)" in mg, 'H5/iOS Audio 直连')
ok('ctx.onEnded' in mg and 'ctx.destroy()' in mg, '实例播完销毁防泄漏')
ok('let fired = false;' in mg, 'onFail 单发守卫(防双落资源链)')
ok('export function sfxUrl(name: string): string' in mg, 'v193 远端兜底 sfxUrl 保留')

# 3 Theme: 三层播放链
ok("import { loadLocal, saveLocal, sfxUrl, sfxRaw, iconUrl } from '../api/mgapi';" in th,
   'Theme 导入 sfxRaw')
ok('sfxRaw(name, () => {' in th, 'sfx 主路径=原生直连')
ok('const bundle = cardsNow();' in th, '二层=cards 分包(原生失败才走)')
ok('sfxRemote(name);' in th, '三层=远端兜底保留')
ok('if (!soundOn()) return;' in th, '音效开关保留(只闸音效不闸词音)')
ok('_clips[name]' in th, '_clips 缓存语义保留')

# 4 产物: 微信 fortified 包 audio/sfx 在主包(不在任何分包 root)
sfx_dir = os.path.join(FORT, 'audio', 'sfx')
for f in SFX_FILES:
    ok(os.path.isfile(os.path.join(sfx_dir, f)), 'fortified audio/sfx/' + f)
gj = json.load(open(os.path.join(FORT, 'game.json'), encoding='utf-8'))
roots = ' '.join(s.get('root', '') for s in gj.get('subpackages', []))
ok('audio' not in roots, 'audio/ 不在分包 root(=主包), roots=%r' % roots)
ok('cards' in roots, 'cards 分包声明保留')
main_js = read(os.path.join(ROOT, 'build', 'wechatgame', 'subpackages', 'main', 'game.js'))
ok('audio/sfx' in main_js, 'main 源包含 sfxRaw 编译痕迹(fortified 混淆进串表 grep 不到属预期)')
ok(not [n for n in os.listdir(FORT) if n.endswith('.bak')], 'fortified 无 .bak 残留')

# 5 产物: H5 + iOS Game 包
for f in SFX_FILES:
    ok(os.path.isfile(os.path.join(WM, 'audio', 'sfx', f)), 'web-mobile audio/sfx/' + f)
    ok(os.path.isfile(os.path.join(GAME, 'audio', 'sfx', f)), 'Game 包 audio/sfx/' + f)
wm_idx = ''
for n in os.listdir(os.path.join(WM, 'assets', 'main')):
    if n.startswith('index.') and n.endswith('.js'):
        wm_idx = read(os.path.join(WM, 'assets', 'main', n))
        break
ok('audio/sfx' in wm_idx, 'H5 main 包含 sfxRaw 编译痕迹')

# 6 v209~v212 回归锚
ok('WB_NATIVE' in fd, 'v211 听书 iOS 门控回归锚')
ok('export function wordbookDefs' in mg, 'v198 词图书释义端点回归锚')
ok('export function iconUrl' in mg, 'v210 图标端点回归锚')
ok('export function wordText()' in mg, 'v212 wordtext 回归锚')

print('CHECK_V213MAIN_OK all=%d' % N)
