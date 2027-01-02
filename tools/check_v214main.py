# -*- coding: utf-8 -*-
"""v214 源码+产物级断言: 分包提示纠偏——开屏门等包 7s→2.5s+⚠副标题文案弱化。

用法: python tools/check_v214main.py  (仓库根跑; 产物断言需先跑 web-mobile
构建+build_webmobile_post --game+wechatgame 构建+fortify)
"""
import io
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FD = os.path.join(ROOT, 'assets', 'scripts', 'game', 'FlipDemo.ts')
FS = os.path.join(ROOT, 'assets', 'scripts', 'game', 'FruitSlice.ts')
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
fs = read(FS)
th = read(TH)
mg = read(MG)

# 1 版本指针
ok('const MG_VER = 214;' in fd, 'MG_VER 214')
ok('const MG_VER_SLICE = 214;' in fs, 'MG_VER_SLICE 214')

# 2 开屏门 2.5s + 提示提前 1.2s
ok('}, 2500);' in fd, '开屏门兜底 2500ms')
ok('}, 7000);' not in fd, '旧 7s 门已移除')
ok('}, 1200);' in fd, '资源包提示提前到 1.2s(门缩短后否则只闪 0.3s)')
ok('首次下载资源包，请稍候…' in fd, 'v59 安抚文案保留')

# 3 ⚠ 文案弱化
ok('离线增强包未就绪(不影响游戏)' in fd, '新文案=中性提示')
ok("const msg = '卡面资源包下载失败" not in fd, '旧恐吓文案代码字面量已移除(注释引用不算)')
ok("mgReport('bundle', {ok: !!bundle, rt: cardsAttempts()});" in fd,
   'mglog bundle 埋点保留(ok+rt 远程可观测)')

# 4 v189 语义保留: cardsNow 分流/退避重试/探针不排队
ok('const _CARDS_RETRY_DELAYS = [10000, 30000, 60000];' in read(
    os.path.join(ROOT, 'assets', 'scripts', 'game', 'Theme.ts')),
   'v189 慢车道退避 10/30/60s 保留')
ok('export function cardsNow(): any {' in th, 'cardsNow 直取语义保留')

# 5 v209~v213 回归锚
ok('WB_NATIVE' in fd, 'v211 听书 iOS 门控回归锚')
ok('export function wordbookDefs' in mg, 'v198 词图书释义端点回归锚')
ok('export function iconUrl' in mg, 'v210 图标端点回归锚')
ok('export function wordText()' in mg, 'v212 wordtext 回归锚')
ok('export function sfxRaw(name: string, onFail?: () => void): void' in mg,
   'v213 sfxRaw 回归锚')
ok('sfxRaw(name, () => {' in th, 'v213 音效主路径回归锚')

# 6 产物: fortified 包 + H5 + iOS Game 包
sfx_dir = os.path.join(FORT, 'audio', 'sfx')
for f in SFX_FILES:
    ok(os.path.isfile(os.path.join(sfx_dir, f)), 'fortified audio/sfx/' + f)
gj = json.load(open(os.path.join(FORT, 'game.json'), encoding='utf-8'))
roots = ' '.join(s.get('root', '') for s in gj.get('subpackages', []))
ok('cards' in roots, 'cards 分包声明保留')
main_js = read(os.path.join(ROOT, 'build', 'wechatgame', 'subpackages',
                            'main', 'game.js'))
ok(not [n for n in os.listdir(FORT) if n.endswith('.bak')],
   'fortified 无 .bak 残留')
for f in SFX_FILES:
    ok(os.path.isfile(os.path.join(WM, 'audio', 'sfx', f)),
       'web-mobile audio/sfx/' + f)
    ok(os.path.isfile(os.path.join(GAME, 'audio', 'sfx', f)),
       'Game 包 audio/sfx/' + f)

print('CHECK_V214MAIN_OK all=%d' % N)
