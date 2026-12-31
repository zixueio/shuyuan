# -*- coding: utf-8 -*-
"""v210 源码级断言: 词图书主体满页放大(去外框)+v209 图标化回归。

用法: python tools/check_v210main.py  (仓库根跑)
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

# v210: 满页放大
ok('const MG_VER = 210;' in fd, 'MG_VER 210')
ok('const MG_VER_SLICE = 210;' in fs, 'MG_VER_SLICE 210')
ok('const card = panel(620, 780' not in wb, '白卡外框已拆除')
ok("setContentSize(430, 430);\n    imgBox.setPosition(0, 345, 0);\n    ov.addChild(imgBox);" in wb, '图 430 直铺 ov')
ok("label('', 88, C.en, true)" in wb, '单词 88 号')
ok("defN.getComponent(UITransform)!.setContentSize(660, 104)" in wb, '释义满宽 660 盒')
ok("encN.getComponent(UITransform)!.setContentSize(660, 104)" in wb, '例句满宽 660 盒')
ok("defLab!.lineHeight = 46" in wb and "encLab!.lineHeight = 46" in wb, '释义/例句行距 46')
ok("encnN.getComponent(UITransform)!.setContentSize(660, 88)" in wb, '翻译 660x88')
ok('progN.setPosition(0, 566, 0);\n    chrome.addChild(progN);' in wb, '进度信息挪 chrome 顶栏')
ok('gg.circle(0, 0, 210);' in wb and "label('♫', 76, C.ink2)" in wb, '占位环 430 档')
ok('sightImgUrl(w.art, 768)' in wb, '配图 768 变体')
ok('pill.roundRect(-300, -30, 600, 60, 30);' in wb and 'seekWrap.setPosition(0, -480, 0);' in wb,
   '词间进度条浮动胶囊')

# v209 回归: 图标化/极简 chrome 不回退
ok(not re.search(r'this\.landBtn|this\.sideLand|private onLandToggle|this\.encGoLab', fd),
   'landBtn/sideLand/onLandToggle/encGoLab 代码引用保持清除')
ok("iconButton(this.root, 170, 96, 'arrow-back-2'" in fd, 'sidePick 图标胶囊保持')
ok("iconSprite(this.root, 'media-output', 38, C.ink, '♫')" in fd, 'wbSym 图标保持')
ok('setChrome' in wb and 'armHide' in wb and 'onBodyTap' in wb, 'chrome 唤出/隐藏机制保持')
ok('chrome.addChild(seekWrap)' in wb, '进度条挂 chrome 保持')
ok('function toggleCatalog' in wb and 'function jumpTo' in wb, '目录选词保持')
ok("barBtn(bar, NATIVE ? -250 : -205, 'menu', '☰', toggleCatalog);" in wb, '目录钮保持')
ok("'line-start-circle', '⋯', toggleSeek" in wb, '进度条钮保持')
ok("iconSprite(pb, 'play-arrow', 50, C.card, '▶')" in wb
   and "iconSprite(pb, 'pause-outline', 50, C.card, '⏸')" in wb, '播放/暂停同位切换保持')
ok("'nest-clock-farsight-analog'" in wb, '定时钮保持')
ok("circleButton(p, 30, 'check-small', C.green, C.card, closeSheet, 34, '✓')" in wb,
   '定时确认保持')
ok('iconSprite(back, \'arrow-back-2\', 44, C.ink, \'‹\')' in wb, '页顶返回图标保持')
ok('export function iconSprite' in th and 'export function circleButton' in th,
   'Theme 图标件保持')
ok('export function iconUrl' in mg and '/sight/icons/' in mg, 'mgapi.iconUrl 保持')
ok('circleButton(card, 44, \'play-arrow-rounded\', C.green, C.card' in fs, '切水果圆钮保持')

print('CHECK_V210MAIN ALL PASS (%d)' % N)
