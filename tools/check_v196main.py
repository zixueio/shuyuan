# -*- coding: utf-8 -*-
r"""v196 产物断言(iOS 开屏红字根治+体感符号对齐——用户「打开后有报错…
看是不是人体识别的问题; 人体识别按钮要和上一关、旋转屏幕按钮保持等距
和对齐」):
①mglog 实锤根因: 开屏服务器进度续关同秒重建关卡(14:27:58 level 2159→
  2161 实证), 第一批 6 卡的插画异步回调(远端 tex异常→分包无图→画占位)
  返回时卡已毁——drawImgPlaceholder 的 frontFace.addChild 抛
  n._children.push 红字钉屏×6。与体感识别无关(体感纯 DOM 不触引擎节点)。
②FlipCard 插画链四处有效性守卫(nativeImageLoad 回调/wx onload/loadLocalArt
  成功分支/drawImgPlaceholder 首行)+artFail 不再计已毁批;
③竖屏体感 𓀠 视觉对齐: setScale(0.75)+y 572(圣书体字形填满 em 框比 ◁/↻
  大 ~35% 且中心偏上, iOS 截图实测), 中心距 50 不变;
④零回退: v195 沉底落位/v194 三行左对齐/v193 sfxRemote/v189 cardsNow/
  v187 statHud/v186 reviewDone/v176 dispWord/词表 7614。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v196.js, 再 python tools/check_v196main.py"""
import io
import json
import sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

fails = 0


def chk(name, ok, detail=''):
    global fails
    mark = 'PASS' if ok else 'FAIL'
    if not ok:
        fails += 1
    print(f'{mark}  {name}' + (f'  {detail}' if detail and not ok else ''))


# 词表数据锚(零回退)
d = json.load(io.open('assets/resources/data/sight_words.json', encoding='utf-8'))
allw = {}
for lv in d['levels']:
    for w in lv['words']:
        allw[w['w']] = w
chk('词表总量 7614 不动', d['total'] == 7614 and len(allw) == 7614)

fd = io.open('assets/scripts/game/FlipDemo.ts', encoding='utf-8').read()
chk('MG_VER=196', 'const MG_VER = 196;' in fd and 'const MG_VER = 195;' not in fd)
chk('v196 注释锚', 'v196=开屏续关换关竞态守卫' in fd)

# v196 体感符号对齐
chk('𓀠 缩放 0.75', 'this.gestSym.setScale(0.75, 0.75, 1);' in fd)
chk('𓀠 y 572 对齐中线', 'this.gestSym.setPosition(-150, 572, 0);' in fd)
chk('𓀠 中心距 50 不变(◁-250/↻-200 仍在)',
    'this.pickBtn.setPosition(-250, 575, 0);' in fd
    and 'this.landBtn.setPosition(-200, 575, 0);' in fd)

# v196 FlipCard 插画链守卫
fc = io.open('assets/scripts/game/FlipCard.ts', encoding='utf-8').read()
chk('nativeImageLoad 回调守卫',
    'nativeImageLoad(sightImgUrl(art, 384), (img: any) => {\n'
    '            if (!sp.isValid || !imgN.isValid) return;' in fc)
chk('wx onload 守卫',
    'if (!sp.isValid || !imgN.isValid) return;   // v196 换关已毁: 不落图' in fc)
chk('loadLocalArt 成功分支守卫',
    'if (!sp.isValid) return;   // v196 换关已毁: 不落图' in fc)
chk('drawImgPlaceholder 首行守卫',
    'if (!this.frontFace || !this.frontFace.isValid) return;' in fc)
chk('守卫注释带根因锚', 'n._children.push' in fc)

# FruitSlice 侧埋点
fs = io.open('assets/scripts/game/FruitSlice.ts', encoding='utf-8').read()
chk('MG_VER_SLICE=196', 'const MG_VER_SLICE = 196;' in fs)

# v195 零回退: 沉底落位
chk('v195 沉底落位: 左缘 -320+45px 同款边距',
    'st.setPosition(-320, Math.round(bot - 45 - 13), 0);' in fd)
chk('v195 沉底落位: 过关双钮让位',
    'st.active = !(this.next.active || this.again.active);' in fd)
chk('v195 statHud 17px 常规体',
    "const statN = label('日 – · 周 – · 月 –', 17, C.ink2, false);" in fd)

# v194 零回退: 侧栏三行左对齐排版
chk('v194 三行 anchorX=0 零回退',
    "ln.getComponent(UITransform)!.anchorX = 0;   // v194 左对齐: 坐标=左缘" in fd)
chk('v194 左缘 colX-182 零回退', 'ln.setPosition(g.colX - 182, sy, 0);' in fd)

# 零回退锚(近版关键特性)
theme = io.open('assets/scripts/game/Theme.ts', encoding='utf-8').read()
chk('v193 sfxRemote 零回退', 'function sfxRemote(name: string): void {' in theme)
chk('v189 cardsNow 零回退', 'cardsNow' in theme)
chk('v189 探针副标题零回退', '卡面资源包下载失败' in fd)
chk('v187 statHud 定义零回退', 'private statHud: Label | null = null;' in fd)
chk('v186 reviewDone level 零回退', 'reviewDone' in fd and 'levelStats' in fd)
chk('v176 dispWord 大写显示零回退', 'dispWord' in fd)
chk('v163 体感入口 TOUCH_END 保留', 'this.gestSym.on(Node.EventType.TOUCH_END' in fc
    or 'gestSym.on(Node.EventType.TOUCH_END' in fd)

# esbuild 探针
try:
    probe = io.open('temp/probe_v196.js', encoding='utf-8', errors='replace').read()
    chk('探针 ver196 字面量', '= 196' in probe)
    chk('探针体量正常(~2.6MB 级)', 2_400_000 < len(probe.encode('utf-8', 'replace')) < 2_900_000,
        f'len={len(probe)}')
    chk('探针守卫锚(isValid return)', 'if (!sp.isValid || !imgN.isValid) return;' in probe)
except FileNotFoundError:
    chk('探针存在', False, 'temp/probe_v196.js 未生成')

print(f'\n{"ALL_GREEN" if fails == 0 else f"{fails} FAIL"}')
sys.exit(1 if fails else 0)
