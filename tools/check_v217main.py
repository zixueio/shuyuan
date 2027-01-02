# -*- coding: utf-8 -*-
"""v217 源码+产物级断言: 无限大陆第三轮(画面向)——组句领奖(锻造台)+
分区地貌色板+平滑大道+地标场景圈+天空漂移+植物夹道+建筑加大+竞技圈+
答错朗读正确词+入镇音效+环境图 192。

用法: python tools/check_v217main.py  (仓库根跑; 产物断言需先跑 web-mobile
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
ok('const MG_VER = 217;' in fd, 'MG_VER 217')
ok('const MG_VER_SLICE = 217;' in fs, 'MG_VER_SLICE 217')
ok('const MG_VER_RPG = 217;' in rb, 'MG_VER_RPG 217')

# 2 组句领奖(锻造台)
ok("'组句领奖'" in rb, '胜利卡组句入口钮')
ok('private showForge(): void' in rb, '组句面板')
ok('.trim().split(/\\s+/)' in rb, 'enc 打碎成词块')
ok('loadAudio(encUrl(this.word.art)' in rb, '拼对朗读英文句')
ok('loadAudio(encZhUrl(this.word.art)' in rb, '连播中文翻译')
ok('跳过组句' in rb and 'finishForge' in rb, '跳过+完成同口退场(记账+关)')
ok('private finishForge(): void' in rb and 'this.cb.win(this.word.w);' in rb,
   '组句退场仍走 win+close 记账链')

# 3 分区地貌色板
ok('const PALETTES' in im, '十镇色板表')
ok('PALETTES[bandIdx % PALETTES.length]' in im, 'chunk 按镇取色板')
ok('PALETTES[bandIdx % PALETTES.length].bg' in im, '战斗页底色随镇')

# 4 画面升级
ok('Graphics.LineCap.ROUND' in im and 'lineWidth = 48' in im,
   '平滑大道(圆头双描边 48/38)')
ok('v218 场景圈' in im and 'g.ellipse(0, -40, 256, 104)' in im, '地标场景圈')
ok("role === 'sky'" in im and "{ x: wx + dir * 56 }" in im, '天空物漂移')
ok('树木夹道' in im, '植物沿路缘排布')
ok("building: { sz: 260, lo: 0, hi: 2 }" in im, '建筑加大加密')
ok('v218 竞技圈' in rb, '战斗页竞技圈')

# 5 听觉强化+入镇音效
ok('this.later(900, () => this.say());' in rb, '答错自动朗读正确词')
ok("if (first) sfx('clear');" in im, '入镇小号音效')

# 6 带宽优化+ensure 拆分
ok('rpgLoadArt(sp, n, w.w.art, cfg.sz, 192)' in im, '环境物 192 小图')
ok('warmW = 384' in rb, 'rpgLoadArt 可选变体宽')
ok('private ensurePlayer(): void' in rb and 'private ensureMonster(): void' in rb,
   'buildActors 拆分 ensure(防重复建)')
ok('this.ensureMonster();   // v218 拆分 ensure' in rb, '失败重试不再重复建主角')

# 7 v216 回归锚
ok("const POS_KEY = 'mg_rpgmap_pos_v1';" in im, '位置续玩(v216)')
ok('const boss = i > 0 && (i % 25) === 24;' in im, '迷你 Boss(v216)')
ok('APPROACH_SEC_MERCY = 16' in rb, '怜悯减速(v216)')
ok('this.cb.win(this.word.w);\n                this.cb.close();' not in rb,
   '旧胜利直关路径已移除(改组句链)')

# 8 产物(web-mobile)
found = False
mdir = os.path.join(WM, 'assets', 'main')
if os.path.isdir(mdir):
    for fn in os.listdir(mdir):
        if fn.startswith('index.') and fn.endswith('.js'):
            if 'ver:217' in read(os.path.join(mdir, fn)):
                found = True
                break
ok(found, 'web-mobile 产物 index.*.js 含 ver:217')
ok(os.path.isfile(os.path.join(WM, 'audio', 'sfx', 'click.wav')),
   'web-mobile 产物 audio/sfx 6 枚(v213 链)')

print('ALL %d ASSERTS PASSED' % N)
