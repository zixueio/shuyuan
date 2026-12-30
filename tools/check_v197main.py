# -*- coding: utf-8 -*-
r"""v197 产物断言(词图书朗读页——用户「显示过的单词卡片缓存到本地以备后
面再用; 体感按钮右边新增♫按钮作词图书入口; 进入截止当前已经玩过单词的
朗读页面; 在现有 Epub 布局基础上加单词图片; 朗读支持定时, 参考微信读书
布局, 定时关闭滑块最长 90 分钟」):
①入口双形态: 竖屏裸符号行 ◁(-250)↻(-200)𓀠(-150) 右延 ♫(-100,575) 中心
  距 50 不变; 侧栏档「动作」胶囊右邻同规格「♫ 词书」胶囊(colX±97 与双钮
  列对齐, 体感不支持的端独占列心); 显隐归 applyLandFrame 三档;
②WordBook.ts: 词池=词积分>0 按语料库序(allWords), 页面=EPUB 布局+配图
  (512 变体), 播放链 uk 词音→enc 例句音连播循环(代际守卫+15s 看门狗+
  下一词预热), 定时=微信读书式滑块 0~90 步进 5(FruitSlice touchLocal
  反演坐标), mg_wb_pos_v1/mg_wb_timer_v1 持久化, 空池引导页;
③iOS 会员权益入口闸预留(onOpenWordBook 注释);
④零回退: v196 插画守卫体感对齐/v195 沉底/v194 三行/v193 sfxRemote/
  v189 cardsNow/v176 dispWord/词表 7614。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --charset=utf8 --outfile=temp/probe_v197.js,
      再 python tools/check_v197main.py"""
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


# ---- 词表数据锚(零回退) ----
d = json.load(io.open('assets/resources/data/sight_words.json', encoding='utf-8'))
allw = {}
for lv in d['levels']:
    for w in lv['words']:
        allw[w['w']] = w
chk('词表总量 7614 不动', d['total'] == 7614 and len(allw) == 7614)
chk('词表 enc 全量(朗读页例句数据源)', all('enc' in w and 'enc_cn' in w for w in allw.values()))

fd = io.open('assets/scripts/game/FlipDemo.ts', encoding='utf-8').read()
wb = io.open('assets/scripts/game/WordBook.ts', encoding='utf-8').read()
fs_ = io.open('assets/scripts/game/FruitSlice.ts', encoding='utf-8').read()

# ---- FlipDemo v197 入口接线 ----
chk('MG_VER=197', 'const MG_VER = 197;' in fd and 'const MG_VER = 196;' not in fd)
chk('import openWordBook', "import { openWordBook } from './WordBook';" in fd)
chk('竖屏 ♫ 符号位(-100,575)', 'this.wbSym.setPosition(-100, 575, 0);' in fd)
chk('竖屏符号中心距 50 不变', 'this.pickBtn.setPosition(-250, 575, 0);' in fd
    and 'this.landBtn.setPosition(-200, 575, 0);' in fd
    and 'this.gestSym.setPosition(-150, 572, 0);' in fd)
chk('♫ 符号点击绑词书', "this.wbSym.on(Node.EventType.TOUCH_END, () => this.onOpenWordBook());" in fd)
chk('侧栏「♫ 词书」胶囊 170x96', "button(this.root, 170, 96, '♫ 词书', C.btnSoft, C.ink," in fd)
chk('体感钮隐时词书独占列心', 'this.wbBtn.setPosition(this.gestBtn.active ? g.colX + 97 : g.colX, gey, 0);' in fd)
chk('体感钮成对左位 colX-97', 'this.gestBtn.setPosition(g.colX - 97, gey, 0);' in fd)
chk('侧栏档词书钮恒显', 'this.wbBtn.active = true;   // v197 词书钮侧栏档恒显' in fd)
chk('窄横屏词书钮隐', 'this.wbBtn.active = false;   // v197 窄横屏极简同隐' in fd)
chk('竖屏 ♫ 恒显', 'this.wbSym.active = true;' in fd)
chk('入口闸预留(会员权益)', '会员权益预留' in fd and 'openWordBook(this.root, this.allWords, this.scores, MG_VER);' in fd)
chk('v196 体感对齐零回退', 'this.gestSym.setScale(0.75, 0.75, 1);' in fd)
chk('v195/v194 锚零回退', 'rebuildProgList' in fd and '.anchorX = 0' in fd)

# ---- WordBook.ts 页面与播放链 ----
chk('词池=词积分>0', 'pool = all.filter(w => (scores[w.w] || 0) > 0);' in wb)
chk('定时键持久化', 'mg_wb_timer_v1' in wb and 'mg_wb_pos_v1' in wb)
chk('90 分钟上限', 'const MAX_MIN = 90;' in wb)
chk('滑块步进 5', 'Math.round(ratio * MAX_MIN / 5) * 5' in wb)
chk('滑块坐标反演(根角度/缩放反演)', 'getUILocation' in wb and 'Math.cos(r)' in wb)
chk('播放链 uk→enc', 'loadAudio(audioUrl(w.au)' in wb and 'loadAudio(encUrl(w.art)' in wb)
chk('代际守卫 gen', 'let gen = 0;' in wb and 'gen += 1;' in wb)
chk('15s 看门狗', 'watchdog = setTimeout(adv, 15000);' in wb)
chk('下一词预热', 'function warmNext(' in wb)
chk('图 512 变体', 'sightImgUrl(w.art, 512)' in wb)
chk('空池引导页', 'function buildEmpty(' in wb)
chk('到点停播+Toast', '朗读已定时关闭' in wb)
chk('打开打点', "mgReport('wordbook'" in wb)
chk('EPUB 布局+图四件', '词图书 · 朗读' in wb and '定时关闭' in wb and '第 ' in wb)

# ---- FruitSlice 跟随 ----
chk('MG_VER_SLICE=197', 'const MG_VER_SLICE = 197;' in fs_)

# ---- esbuild 探针(--charset=utf8 口径: 中文原生 3B/字, 基线 ~1.72MB;
#      ascii 缺省口径会 \uXXXX 转义膨胀到 ~2.63MB, 两口径勿混比) ----
try:
    s = io.open('temp/probe_v197.js', encoding='utf-8', errors='replace').read()
    chk('探针含 WordBook(键名锚)', 'mg_wb_timer_v1' in s and 'playEnc' in s)
    chk('探针含词书中文串', '定时关闭' in s and '词图书 · 朗读' in s)
    chk('探针体积无骤缩(utf8 口径)', len(s) > 1600000, f'len={len(s)}')
except OSError:
    chk('探针存在(先跑 esbuild)', False)

print('----')
if fails:
    print(f'FAILED: {fails}')
    sys.exit(1)
print('ALL GREEN')
