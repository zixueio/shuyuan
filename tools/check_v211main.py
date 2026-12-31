# -*- coding: utf-8 -*-
"""v211 源码级断言: 听书 iOS-only 门控+文字再放大+v209/v210 图标化与满页回归。

用法: python tools/check_v211main.py  (仓库根跑)
"""
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FD = os.path.join(ROOT, 'assets', 'scripts', 'game', 'FlipDemo.ts')
WB = os.path.join(ROOT, 'assets', 'scripts', 'game', 'WordBook.ts')
TH = os.path.join(ROOT, 'assets', 'scripts', 'game', 'Theme.ts')
FS = os.path.join(ROOT, 'assets', 'scripts', 'game', 'FruitSlice.ts')
MG = os.path.join(ROOT, 'assets', 'scripts', 'api', 'mgapi.ts')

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
wb = read(WB)
th = read(TH)
fs = read(FS)
mg = read(MG)

# v211: 版本与门控
ok('const MG_VER = 211;' in fd, 'MG_VER 211')
ok('const MG_VER_SLICE = 211;' in fs, 'MG_VER_SLICE 211')
ok('export const WB_NATIVE = NATIVE;' in wb, 'WB_NATIVE 导出')
ok("import { openWordBook, WB_NATIVE } from './WordBook';" in fd, 'FlipDemo 引 WB_NATIVE')
ok('this.wbBtn.active = WB_NATIVE;' in fd, '侧栏词书钮 NATIVE 门控')
ok('this.wbSym.active = WB_NATIVE;' in fd, '竖屏词书钮 NATIVE 门控')
ok('this.sidePick.setPosition(this.wbBtn.active ? g.colX - 97 : g.colX, byy, 0);' in fd,
   '词书钮隐时选关钮独占列心')
# v211: 文字再放大
ok('setContentSize(380, 380);\n    imgBox.setPosition(0, 352, 0);' in wb, '图 380 @352')
ok("label('', 100, C.en, true)" in wb, '单词 100 号')
ok('defN.getComponent(UITransform)!.setContentSize(680, 112)' in wb, '释义 680x112')
ok("defN = label('', 40, C.ink)" in wb, '释义 40 号')
ok('encN.getComponent(UITransform)!.setContentSize(680, 112)' in wb, '例句 680x112')
ok('defLab!.lineHeight = 50' in wb and 'encLab!.lineHeight = 50' in wb, '行距 50')
ok("cnN = label('', 32, C.ink2)" in wb and 'cnN.getComponent(UITransform)!.setContentSize(680, 44)' in wb, '中文 32 号 680x44')
ok('encnN.getComponent(UITransform)!.setContentSize(680, 84)' in wb and 'encnLab!.lineHeight = 40' in wb, '翻译 680x84 行距 40')
ok('gg.circle(0, 0, 185);' in wb and "label('♫', 66, C.ink2)" in wb, '占位环 380 档')
ok('sightImgUrl(w.art, 768)' in wb, '配图 768 变体保持')
ok('pill.roundRect(-300, -30, 600, 60, 30);' in wb, '进度条浮动胶囊保持')

# v209/v210 回归锚
ok(not re.search(r'this\.landBtn|this\.sideLand|private onLandToggle|this\.encGoLab', fd),
   'landBtn/sideLand/onLandToggle/encGoLab 保持清除')
ok('const card = panel(620, 780' not in wb, '白卡外框保持拆除')
ok('setChrome' in wb and 'armHide' in wb and 'onBodyTap' in wb, 'chrome 机制保持')
ok('chrome.addChild(seekWrap)' in wb, '进度条挂 chrome 保持')
ok('function toggleCatalog' in wb and 'function jumpTo' in wb, '目录选词保持')
ok("barBtn(bar, NATIVE ? -250 : -205, 'menu', '☰', toggleCatalog);" in wb, '目录钮保持')
ok("'line-start-circle', '⋯', toggleSeek" in wb, '进度条钮保持')
ok("iconSprite(pb, 'play-arrow', 50, C.card, '▶')" in wb
   and "iconSprite(pb, 'pause-outline', 50, C.card, '⏸')" in wb, '播放/暂停同位切换保持')
ok("'nest-clock-farsight-analog'" in wb, '定时钮保持')
ok("circleButton(p, 30, 'check-small', C.green, C.card, closeSheet, 34, '✓')" in wb, '定时确认保持')
ok("barBtn(bar, 250, 'speed', '♪', cycleRate);" in wb, '语速钮 NATIVE 保留')
ok('progN.setPosition(0, 566, 0);\n    chrome.addChild(progN);' in wb, '进度信息顶栏保持')
ok('iconSprite(back, \'arrow-back-2\', 44, C.ink, \'‹\')' in wb, '返回图标保持')
ok('export function iconSprite' in th and 'export function circleButton' in th, 'Theme 图标件保持')
ok('export function iconUrl' in mg and '/sight/icons/' in mg, 'mgapi.iconUrl 保持')
ok("iconButton(this.root, 170, 96, 'arrow-back-2'" in fd, 'sidePick 图标胶囊保持')
ok("iconSprite(this.root, 'media-output', 38, C.ink, '♫')" in fd, 'wbSym 图标保持')
ok("circleButton(\n            root, 50, 'play-arrow-rounded', C.green" in fd, '横幅双圆钮保持')
ok('drawCircleShape(g, 50, C.green)' in fd, '解锁绿圆重绘保持')
ok('circleButton(card, 44, \'play-arrow-rounded\', C.green, C.card' in fs, '切水果圆钮保持')

print('CHECK_V211MAIN ALL PASS (%d)' % N)
