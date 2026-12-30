# -*- coding: utf-8 -*-
r"""v195 产物断言(竖屏日/周/月沉到单词进度列表下方——用户「与单词进度条
左对齐, 与单词进度条的间距与单词进度条和上面的翻卡间距保持一致, 字体以及
颜色和单词进度条中的中文字体一致」):
①MG_VER 195(旧 194 清零)+MG_VER_SLICE 195;
②构造: 17px C.ink2 常规体(=行内中文同款)+UITransform 真左锚+默认隐藏
  (旧 (node as any).anchorX 无效属性写法清零——恒居中锚在 -150 与 ↻/体感
  符号相叠的陈年形态一并修掉);
③rebuildProgList 竖屏落位: 末行真实 rowH/下缘→-45(v53 定版列表↔翻卡同
  款边距)-13 半行高, 左缘 -320=列表白板对齐, 过关双钮亮出时隐藏;
④applyLandFrame 竖屏分支不再摆位(所有权移交 rebuildProgList);
⑤通关页 hide+reset 复位两处齐备;
⑥零回退: v194 侧栏三行左对齐/v193 sfxRemote/v189 cardsNow/v187 statHud
  定义/v186 reviewDone/v176 dispWord/词表 7614+applyLvlStats 单行格式。
⑦SightJump 书院残留 submitAnswer 调用清除(8676127 删 Store 方法漏网,
  tsc TS2339 修复; SightJump 零引用死代码, 仅去调用不动其余)。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v195.js, 再 python tools/check_v195main.py"""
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
chk('MG_VER=195', 'const MG_VER = 195;' in fd and 'const MG_VER = 194;' not in fd)
chk('v195 注释锚', 'v195=竖屏日/周/月沉到单词进度列表下方' in fd)

# 构造: 行内中文同款字体/颜色 + 真左锚 + 默认隐藏
chk('statHud 17px C.ink2 常规体(=行内中文)',
    "const statN = label('日 – · 周 – · 月 –', 17, C.ink2, false);" in fd)
chk('statHud 构造真左锚(UITransform)',
    'statN.getComponent(UITransform)!.anchorX = 0;' in fd)
chk('statHud 构造默认隐藏(首次 rebuild 激活)',
    'statN.active = false;   // 首次 rebuildProgList 激活+落位' in fd)
chk('无效 anchorX 旧写法清零(statN)', '(statN as any).anchorX' not in fd)
chk('无效 anchorX 旧写法清零(statHud.node)', '(this.statHud.node as any).anchorX' not in fd)
chk('旧顶部落位清零(statN)', 'statN.setPosition(-150' not in fd)
chk('旧顶部落位清零(statHud.node)', 'this.statHud.node.setPosition(-150' not in fd)

# rebuildProgList: 沉底落位块
chk('沉底落位: 左缘 -320+45px 同款边距',
    'st.setPosition(-320, Math.round(bot - 45 - 13), 0);' in fd)
chk('沉底落位: 末行真实 rowH(不复制公式)',
    'const bot = lastR.position.y - rowH2 / 2;' in fd)
chk('沉底落位: 过关双钮让位',
    'st.active = !(this.next.active || this.again.active);' in fd)
chk('沉底落位: 仅竖屏(!side)', 'if (!side && this.statHud && this.statHud.node.isValid) {' in fd)

# applyLandFrame: 竖屏分支不再摆位
chk('applyLandFrame 竖屏摆位移交(rebuildProgList)',
    'v195 竖屏常驻计数行落位/显隐移交 rebuildProgList' in fd)
chk('applyLandFrame 竖屏 active=true 旧块清零',
    'this.statHud.node.active = true;' not in fd)

# 通关页 hide + reset 复位
chk('通关页让位隐藏', 'v195 竖屏常驻计数行给过关双钮让位' in fd)
chk('reset 复位(横屏仍隐)', 'this.statHud.node.active = !this.landCur;   // v195 过关让位后复位' in fd)

# applyLvlStats 单行格式不变
chk('applyLvlStats 单行格式 日/周/月 N 保留',
    "'日 ' + s.day + ' · 周 ' + s.week + ' · 月 ' + s.month" in fd)

# v194 零回退: 侧栏三行左对齐排版
chk('v194 三行 anchorX=0 零回退',
    "ln.getComponent(UITransform)!.anchorX = 0;   // v194 左对齐: 坐标=左缘" in fd)
chk('v194 左缘 colX-182 零回退', 'ln.setPosition(g.colX - 182, sy, 0);' in fd)
chk('v194 首行距钮组底 46 零回退', 'Math.max(grpBot - 46 - 20, -500)' in fd)
chk('v194 行距 56 零回退', 'sy -= 56;' in fd)
chk('v194 statSideLabs 30px 零回退', "label(t, 30, C.ink, true)" in fd)

# FruitSlice 侧埋点
fs = io.open('assets/scripts/game/FruitSlice.ts', encoding='utf-8').read()
chk('MG_VER_SLICE=195', 'const MG_VER_SLICE = 195;' in fs)

# SightJump 书院残留清除
sj = io.open('assets/scripts/game/SightJump.ts', encoding='utf-8').read()
chk('SightJump submitAnswer 调用已清', 'submitAnswer' not in sj)
chk('SightJump 其余不动(store.init 保留)', 'this.store.init()' in sj)

# 零回退锚(近版关键特性)
theme = io.open('assets/scripts/game/Theme.ts', encoding='utf-8').read()
chk('v193 sfxRemote 零回退', 'function sfxRemote(name: string): void {' in theme)
chk('v189 cardsNow 零回退', 'cardsNow' in theme)
chk('v189 探针副标题零回退', '卡面资源包下载失败' in fd)
chk('v187 statHud 定义零回退', 'private statHud: Label | null = null;' in fd)
chk('v186 reviewDone level 零回退', 'reviewDone' in fd and 'levelStats' in fd)
chk('v176 dispWord 大写显示零回退', 'dispWord' in fd)

# esbuild 探针
try:
    probe = io.open('temp/probe_v195.js', encoding='utf-8', errors='replace').read()
    chk('探针 ver195 字面量', '= 195' in probe or ' 195' in probe)
    chk('探针体量正常(~2.6MB 级)', 2_400_000 < len(probe.encode('utf-8', 'replace')) < 2_900_000,
        f'len={len(probe)}')
    chk('探针沉底锚(-320 落位)', '-320' in probe)
except FileNotFoundError:
    chk('探针存在', False, 'temp/probe_v195.js 未生成')

print(f'\n{"ALL_GREEN" if fails == 0 else f"{fails} FAIL"}')
sys.exit(1 if fails else 0)
