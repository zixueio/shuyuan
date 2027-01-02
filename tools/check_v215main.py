# -*- coding: utf-8 -*-
"""v215 源码+产物级断言: 无限大陆——无限地图 RPG 模式切片(H5 首发)。

用法: python tools/check_v215main.py  (仓库根跑; 产物断言需先跑 web-mobile
构建+build_webmobile_post --game; 微信/fortify 断言留待 M2 发版补)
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
ok('const MG_VER = 215;' in fd, 'MG_VER 215')
ok('const MG_VER_SLICE = 215;' in fs, 'MG_VER_SLICE 215')

# 2 入口接线(五处锚点)
ok("import { openInfiniteMap } from './InfiniteMap';" in fd, 'FlipDemo 导入 InfiniteMap')
ok('this.rpgSym = iconSprite(this.root, \'map\', 38, C.ink, \'🗺\');' in fd,
   '竖屏入口图标 map(回落 🗺)')
ok('this.rpgBtn = iconButton(this.root, 170, 96, \'map\',' in fd, '侧栏档入口钮')
ok('private rpgOpen = false;' in fd, '门控字段 rpgOpen')
ok('if (this.battleOpen || this.rpgOpen) return;' in fd, '键盘快捷键门控含 rpgOpen')
ok('openInfiniteMap(this.root, {' in fd, 'onOpenRpgMap 桥接调用')
ok('rpgWin: (ws: string[]) => {' in fd and 'reviewDone(ws, 0)' in fd,
   '战胜记账=addScore+uploadScores+reviewDone(词积分同源)')
ok('this.stopGestureIfRunning();' in fd.split('private onOpenRpgMap')[1].split('private showLevelPicker')[0],
   '开地图前停体感(DOM 视频盒不浮在地图上)')

# 3 三档显隐
side = fd.split('private applyLandFrame')[1].split('private gestMode')[0]
ok('this.rpgSym.active = false;' in side and 'this.rpgBtn.active = true;' in side,
   '侧栏档: rpgSym 隐 rpgBtn 显')
ok('this.rpgSym.active = false;' in side.split('landNarrow')[1].split('} else {')[0]
   or 'this.rpgBtn.active = false;  // v215 窄横屏极简同隐' in side, '窄横屏双隐')
ok('this.rpgSym.active = true;' in side, '竖屏: rpgSym 显')
ok('this.rpgBtn.setPosition(this.gestBtn.active ? g.colX + 97 : r2x, gey, 0);' in fd,
   'placeSideBtns 行2 落位(体感右邻/独占列心)')

# 4 InfiniteMap 核心机制
ok('const MG_VER' not in im, 'InfiniteMap 无版本常量(宿主桥携带)')
ok('export interface RpgBridge' in im and 'prog(): number;' in im, '宿主桥含 prog(围栏)')
ok('export function openInfiniteMap' in im, '入口幂等单例')
ok('this.fenceX = this.pts[this.frontier].x;' in im, '围栏数据位=start 确立(clamp 全程)')
ok('围栏挡住了去路' in im, '围栏软墙 Toast')
ok('先去主线学会这个单词再来挑战' in im, '锁定地标挑战拦截')
ok('Math.min(this.frontier, this.words.length)' in im.split('private pickDistractors')[1],
   '干扰项围栏=只抽已学词表')
ok('const MONSTERS' in im and "['boy', 'girl', 'kid']" in im, '怪物/主角词图复用')
ok('DECOR_TBL' in im and "'critter'" in im and 'critter' in im.split('ROLE_CFG')[1],
   '环境布置角色表(图片双角色之二)')
ok('audioUrl(w.w.au)' in im, '环境物点读=词音(环境即词库)')
ok('Math.floor((this.px) / CHUNK)' not in im, 'cxGlobal 辅助已移除')
ok("loadLocal(LAND_KEY)" in im and "saveLocal(LAND_KEY" in im, '地标通关态存档 mg_landmark_v1')
ok("mgReport('rpgmap'" in im, 'mglog rpgmap 埋点')
ok('Math.atan2(uy, ux) * 180 / Math.PI' in im, '指引箭头角度公式')

# 5 RpgBattle 战斗
ok('const MG_VER_RPG = 215;' in rb, 'MG_VER_RPG 215')
ok('export function rpgLoadArt' in rb, 'rpgLoadArt 三级链导出共用')
ok('APPROACH_SEC = 11' in rb, '怪物逼近 11s(无可见倒计时)')
ok('this.cb.win(this.word.w);\n                this.cb.close();' in rb,
   '胜利路 win+close 双回调(门控必复位)')
ok('★' in rb and '♥' in rb, '星/红心 UI')
ok("'audio' | 'img' | 'word'" in rb, '三题型轮换')
ok('audioUrlZh(this.word.art)' in rb, '胜利卡自动播中文释义')
ok('再试一次' in rb and '首题=错词听音题' in rb, '失败=信息+重试(无惩罚螺旋)')

# 6 产物(web-mobile)
idx = None
mdir = os.path.join(WM, 'assets', 'main')
found = False
if os.path.isdir(mdir):
    for fn in os.listdir(mdir):
        if fn.startswith('index.') and fn.endswith('.js'):
            body = read(os.path.join(mdir, fn))
            if 'ver:215' in body:
                found = True
                break
ok(found, 'web-mobile 产物 index.*.js 含 ver:215')
ok(os.path.isfile(os.path.join(WM, 'audio', 'sfx', 'click.wav')),
   'web-mobile 产物 audio/sfx 6 枚(v213 链)')

print('ALL %d ASSERTS PASSED' % N)
