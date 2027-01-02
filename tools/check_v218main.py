# -*- coding: utf-8 -*-
"""v218 源码+产物级断言: 无限大陆 RPG 化——七机器人任务剧情+经验等级/血条
战斗+怪物图鉴+PixelLab 主角四向动画+全像素世界(/sight/pixelfile)。

用法: python tools/check_v218main.py  (仓库根跑; 产物断言需先跑 web-mobile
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
MG = os.path.join(ROOT, 'assets', 'scripts', 'api', 'mgapi.ts')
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
mg = read(MG)

# 1 版本指针
ok('const MG_VER = 220;' in fd, 'MG_VER 218')
ok('const MG_VER_SLICE = 220;' in fs, 'MG_VER_SLICE 218')
ok('const MG_VER_RPG = 220;' in rb, 'MG_VER_RPG 218')

# 2 剧情任务链(七机器人)
ok("const ROBOT_NAMES = ['bolt', 'core', 'echo', 'luna', 'nova', 'rusty', 'zig'];" in im,
   '七机器人名单(Kai 剧情立绘名)')
ok('const STORY_LINES' in im and '飞船坠落' in im, '开场剧情(Kai 飞船坠落)')
ok('private showRescue(stage: number): void' in im, '救出对话卡')
ok('private questTargetIdx(k: number): number' in im, '机器人落位=语程 (k+1)/8')
ok('private maybeBuildRobot(cx: number, cy: number,' in im, '任务机器人随 chunk 懒建')
ok("'robot_' + ROBOT_NAMES[k]" in im, '机器人像素立绘 robot_<名>')
ok('private spawnFollower(k: number): void' in im, '编队跟随')
ok('this.trail.push' in im, '玩家轨迹记录(跟随队)')
ok('加入编队' in im and '全员归队' in im, '编队/终局文案')

# 3 RPG 成长/战斗
ok("const RPG_KEY = 'mg_rpg_v2';" in im, 'RPG 存档键')
ok('export function rpgLevelOf(xp: number): number {' in rb, '等级公式(共用)')
ok('private makeHpBar(x: number, y: number, w: number,' in rb, '血条工厂')
ok('private hitMonster(dmg: number): void' in rb, '答对出招(怪物掉血)')
ok('private monsterStrike(): void' in rb, '答错挨打(主角掉血)')
ok('连击 ×' in rb and 'this.hero.attack * (this.streak >= 3 ? 2 : 1)' in rb,
   '连击翻倍伤害')
ok('this.hp <= this.hero.maxHp * 0.3 ? Math.max(1, Math.ceil(base / 2)) : base' in rb,
   '怜悯减伤(血≤30% 减半)')
ok('经验 +' in rb and '升级! Lv.' in rb, '胜利卡经验/升级反馈')
ok('win: (w: string, xpGain: number, newLevel: number,\n              monsterArt: string) => void;' in rb.replace('\r', ''),
   'win 回调携经验/升级/图鉴')
ok('private buildDex(): void' in im and '怪物图鉴 ' in im, '图鉴面板')

# 4 像素世界
ok('export function pixelArtUrl(art: string): string {' in mg, 'mgapi 像素词图直链')
ok('export function pixelTileUrl(name: string): string {' in mg, 'mgapi 像素 tile 直链')
ok('function pixFrame(img: any): SpriteFrame | null {' in im, '像素帧工厂(NEAREST)')
ok('tex.setFilters(9728 as any, 9728 as any);   // NEAREST' in im
   and rb.count('9728 as any') >= 2, 'NEAREST 过滤(声明文件未导出枚举用数值)')
ok("this.loadTileTo(gsp, 'grass1024')" in im,
   '草地预平铺纹理(TILED 不渲染, 1024 普通 Sprite)')
ok('topLayer.setSiblingIndex(this.worldN!.children.length - 1);' in im,
   '玩家层恒在最高(修走路消失)')
ok('Math.max(this.frontier, i + 12)' in im, '干扰项同级邻近词窗口')
ok("'tile_' + name" in im, 'tile 装载')
ok('rpgLoadPixel' in im and 'export function rpgLoadPixel' in rb, '像素直载共用')
ok('rpgLoadArt(sp, hold, w.art, 148);   // v218 词地标走软图链' in im,
   '词地标走软图链(用户: 先不用全部照片转像素)')

# 5 主角动画
ok('private loadHeroFrames(): void {' in im, '主角帧加载')
ok("pixelArtUrl('hero_' + d)" in im, '待机=方向立绘 hero_<dir>')
ok("pixelArtUrl('hero_' + keys[di] + '_' + f)" in im, '行走帧 hero_<dir>_<n>')
ok('private heroAnim(dx: number, dy: number, dt: number): void {' in im,
   '主角帧循环(8fps)')
ok('pixelArtUrl(\'hero_south\')' in rb, '战斗页主角立绘')

# 6 v217/v216 回归锚
ok('Graphics.LineCap.ROUND' in im, '平滑大道(v217)')
ok('const PALETTES' in im, '十镇色板(v217)')
ok('private showForge(gain: number, newLevel: number): void {' in rb, '组句领奖(v217)')
ok('loadAudio(encUrl(this.word.art)' in rb, '组句朗读(v217)')
ok('const boss = isQuest || (i > 0 && (i % 25) === 24);' in im, 'Boss 双路(任务/迷你)(v216)')
ok("const POS_KEY = 'mg_rpgmap_pos_v1';" in im, '位置续玩(v216)')
ok('大门锁住了' in im, '围栏软墙(v215, v219b 游戏化文案)')

# 7 产物(web-mobile)
found = False
mdir = os.path.join(WM, 'assets', 'main')
if os.path.isdir(mdir):
    for fn in os.listdir(mdir):
        if fn.startswith('index.') and fn.endswith('.js'):
            if 'ver:220' in read(os.path.join(mdir, fn)):
                found = True
                break
ok(found, 'web-mobile 产物 index.*.js 含 ver:220')
ok(os.path.isfile(os.path.join(WM, 'audio', 'sfx', 'click.wav')),
   'web-mobile 产物 audio/sfx 6 枚(v213 链)')

print('ALL %d ASSERTS PASSED' % N)
