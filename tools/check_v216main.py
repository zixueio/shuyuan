# -*- coding: utf-8 -*-
"""v216 源码+产物级断言: 无限大陆优化轮——位置续玩/镜头平滑/朝向尘土/花草
石基/镇门/罗盘箭头/围栏词提示/迷你 Boss/震屏红闪怜悯减速/胜利卡鼓励句。

用法: python tools/check_v216main.py  (仓库根跑; 产物断言需先跑 web-mobile
构建+build_webmobile_post --game)
"""
import io
import os
import sys

if sys.stdout:
    try:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FD = os.path.join(ROOT, 'assets', 'scripts', 'game', 'FlipDemo.ts')
FS = os.path.join(ROOT, 'assets', 'scripts', 'game', 'FruitSlice.ts')
IM = os.path.join(ROOT, 'assets', 'scripts', 'game', 'InfiniteMap.ts')
RB = os.path.join(ROOT, 'assets', 'scripts', 'game', 'RpgBattle.ts')
WM = os.path.join(ROOT, 'build', 'web-mobile')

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
im = read(IM)
rb = read(RB)

# 1 版本指针
ok('const MG_VER = 216;' in fd, 'MG_VER 216')
ok('const MG_VER_SLICE = 216;' in fs, 'MG_VER_SLICE 216')
ok('const MG_VER_RPG = 216;' in rb, 'MG_VER_RPG 216')

# 2 入口接线回归(v215 锚仍在)
ok("import { openInfiniteMap } from './InfiniteMap';" in fd, 'FlipDemo 导入 InfiniteMap')
ok('private rpgOpen = false;' in fd, '门控字段 rpgOpen')
ok('if (this.battleOpen || this.rpgOpen) return;' in fd, '键盘门控含 rpgOpen')

# 3 v216 位置续玩+镜头平滑+朝向尘土
ok("const POS_KEY = 'mg_rpgmap_pos_v1';" in im, '位置续玩存档键')
ok('this.tIdx = this.idxByX(Math.max(0, this.px));' in im, '恢复位置后重定位目标指针')
ok('this.camX += (-this.px - this.camX) * k;' in im, '镜头指数平滑')
ok('this.playerHold.setScale(this.lastFace, 1, 1);' in im, '朝向翻转')
ok('private spawnDust(): void' in im, '走路尘土')

# 4 画面: 花草点缀/石基展台/镇门
ok('const FLOWERS' in im, '花草点缀色板')
ok('v216 石基展台' in im, '地标石基展台')
ok('private buildTownArch' in im and "TOWNS[b % TOWNS.length]" in im, '镇门(每 200 词, 镇名牌)')
ok("this.wordMap['gate']" in im, 'gate 词图特性复用(镇门/围栏)')

# 5 围栏引导具体到词
ok('学会「' in im and 'dispWord(fw.w)' in im, '围栏牌提示具体词')

# 6 罗盘箭头: 进入挑战距离才隐
ok('dist < CHAL_DIST + 80' in im, '罗盘箭头隐条件=挑战距离')
ok('Math.min(dist * 0.45, maskW() / 2 - 90, 300)' in im, '针长随距离缩短')

# 7 挑战钮呼吸+chunk 清理卫生
ok('breathing(btn, 0.1, 0.07, 1.1);' in im, '挑战钮循环吸引')
ok('Tween.stopAllByTarget(btn);' in im, '呼吸 tween 停止(chunk 毁/失活)')
ok('this.lmNodes.delete(i);' in im, 'chunk 毁时清登记表')

# 8 迷你 Boss+怜悯减速
ok('const boss = i > 0 && (i % 25) === 24;' in im, '每 25 词一只迷你 Boss')
ok('this.needStars = this.boss ? 5 : 3;' in rb, 'Boss 5 星')
ok('mn.setScale(1.35, 1.35, 1);' in rb, 'Boss 体型 1.35x')
ok('APPROACH_SEC_BOSS = 9' in rb, 'Boss 逼近 9s')
ok('APPROACH_SEC_MERCY = 16' in rb and 'this.hearts <= 1 ? APPROACH_SEC_MERCY' in rb,
   '怜悯减速(末颗红心 16s)')

# 9 战斗 juice
ok('private shake(): void' in rb, '扑击震屏')
ok('tween(op).to(0.08, { opacity: 90 })' in rb, '怪物受击红闪')
ok('if (this.word.enc) {' in rb, '胜利卡带鼓励句(v65 enc)')

# 10 产物(web-mobile)
found = False
mdir = os.path.join(WM, 'assets', 'main')
if os.path.isdir(mdir):
    for fn in os.listdir(mdir):
        if fn.startswith('index.') and fn.endswith('.js'):
            if 'ver:216' in read(os.path.join(mdir, fn)):
                found = True
                break
ok(found, 'web-mobile 产物 index.*.js 含 ver:216')
ok(os.path.isfile(os.path.join(WM, 'audio', 'sfx', 'click.wav')),
   'web-mobile 产物 audio/sfx 6 枚(v213 链)')

print('ALL %d ASSERTS PASSED' % N)
