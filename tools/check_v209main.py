# -*- coding: utf-8 -*-
"""v209 源码级断言: 按钮 material-symbols-light 图标化+删 ↻+词图书极简重构。

用法: python tools/check_v209main.py  (仓库根跑)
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
AP = os.path.join(r'C:\Users\23569\PycharmProjects\ruci', 'app.py')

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
ap = read(AP)

# FlipDemo: 版本与删除项
ok('const MG_VER = 209;' in fd, 'MG_VER 209')
ok(not re.search(r'this\.landBtn|this\.sideLand|private onLandToggle|this\.encGoLab|private readonly landBtn|private readonly sideLand', fd),
   'landBtn/sideLand/onLandToggle/encGoLab 代码引用全部清除')
ok(' GravityOrient.get().suspend(30)' not in fd, '手动切换 suspend(30) 随钮退役')
# FlipDemo: 五组图标化
ok("iconSprite(this.root, 'arrow-back-2', 40, C.ink, '◁')" in fd, 'pickBtn=arrow-back-2')
ok("iconSprite(this.root, 'accessibility-new', 38, C.ink, '𓀠')" in fd, 'gestSym=accessibility-new')
ok("iconSprite(this.root, 'media-output', 38, C.ink, '♫')" in fd, 'wbSym=media-output')
ok("iconButton(this.root, 170, 96, 'arrow-back-2'" in fd, 'sidePick 图标胶囊')
ok("iconButton(this.root, 170, 96, 'accessibility-new'" in fd, 'gestBtn 图标胶囊')
ok("iconButton(this.root, 170, 96, 'media-output'" in fd, 'wbBtn 图标胶囊')
ok("circleButton(\n            root, 50, 'play-arrow-rounded', C.green" in fd, '横幅玩下一关圆钮')
ok("circleButton(\n            root, 50, 'replay', C.btnSoft" in fd, '横幅再玩一次圆钮')
ok("circleButton(card, 50, 'replay', C.btnSoft, C.ink," in fd, '鼓励卡再玩一次圆钮')
ok("circleButton(card, 50, 'play-arrow-rounded', C.btnSoft" in fd, '鼓励卡下一关圆钮')
ok('drawCircleShape(g, 50, C.green)' in fd, '解锁重绘绿圆')
ok('this.encGoIcon = go.getChildByName(\'ic\');' in fd, 'encGoIcon 句柄')
ok('this.wbBtn.setPosition(g.colX + 97, byy, 0);' in fd, '词书钮升行1右位')
ok('this.gestBtn.setPosition(g.colX, gey, 0);' in fd, '体感钮行2列心')
# WordBook: 极简重构
ok('setChrome' in wb and 'armHide' in wb and 'onBodyTap' in wb, 'chrome 唤出/隐藏机制')
ok('chrome.addChild(seekWrap)' in wb, '进度条挂 chrome')
ok('function toggleCatalog' in wb and 'function drawCatalogPage' in wb
   and 'function jumpTo' in wb, '目录分页选词')
ok("barBtn(bar, NATIVE ? -250 : -205, 'menu', '☰', toggleCatalog);" in wb, '目录钮 menu')
ok("'line-start-circle', '⋯', toggleSeek" in wb, '进度条钮 line-start-circle')
ok("iconSprite(pb, 'play-arrow', 50, C.card, '▶')" in wb
   and "iconSprite(pb, 'pause-outline', 50, C.card, '⏸')" in wb, '播放/暂停同位双图标')
ok("'nest-clock-farsight-analog'" in wb, '定时钮 nest-clock')
ok("circleButton(p, 30, 'check-small', C.green, C.card, closeSheet, 34, '✓')" in wb,
   '定时确认 check-small')
ok("barBtn(bar, 250, 'speed', '♪', cycleRate);" in wb, '语速钮 NATIVE 保留')
ok('playIcPause.active = false;' in wb and 'setPlayIcon' in wb, '播放图标切换体')
ok(not re.search(r'\bonPrev\b|\bonNext\b|playLab|chipLab|rateLab', wb),
   '上一词/下一词/旧文案句柄清除')
ok('iconSprite(back, \'arrow-back-2\', 44, C.ink, \'‹\')' in wb, '页顶返回图标')
# Theme/mgapi: 图标基建
ok('export function iconSprite' in th and 'export function iconButton' in th
   and 'export function circleButton' in th and 'export function drawCircleShape' in th,
   'Theme 图标四件套')
ok('_iconSf' in th, '图标 SpriteFrame 缓存')
ok('export function iconUrl' in mg and '/sight/icons/' in mg, 'mgapi.iconUrl')
# FruitSlice: 结算钮图标化
ok('const MG_VER_SLICE = 209;' in fs, 'MG_VER_SLICE 209')
ok('circleButton(card, 44, \'replay\', C.green, C.card' in fs, '切水果再玩一次圆钮')
ok('circleButton(card, 44, \'play-arrow-rounded\', C.green, C.card' in fs, '切水果下一关圆钮')
ok(not re.search(r"'🔁 再玩一次'|'▷ 玩下一关'", fs), '切水果旧文案按钮字面量清除')
# ruci app.py: 图标路由
ok('@app.get("/sight/icons/<filename>")' in ap and 'sight_icon_file' in ap, 'app.py 图标路由')
ok('GAME_ICONS_DIR' in ap and '_GAME_ICON_RE' in ap, '图标目录+白名单')

print('CHECK_V209MAIN ALL PASS (%d)' % N)
