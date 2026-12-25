# -*- coding: utf-8 -*-
r"""v176 产物断言(专有名词显示大写 dispWord 映射层):
①MG_VER 176(旧 175 清零), MG_VER_SLICE 176(切水果词标改动同步 bump);
②FlipCard dispWord 定义+映射表锚点(Coca-Cola/Wednesday/Antarctica/
  Olympic Games/X-ray/GPS);
③数据层零改动: 配对比较/复习对账/进度分档仍以小写 w 为 key;
④13 处显示点全量套 dispWord;
⑤v175 SHRINK 限宽盒/v172 层级钉扎/v169 词池/v161 门控零回退。
坑(v173 教训复现): esbuild 对源码 CJK 字符串重编码为大写 \uXXXX hex,
  断言串必须写 \uXXXX 转义形态; 产物字符串一律双引号; 单参箭头带括号
  (x)=>; 同作用域第二个同名 const 可能被改名(wl->wl2), 锚点别带 const 前缀。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v176.js
      再 npx esbuild assets/scripts/game/SightJump.ts --bundle --external:cc
      --outfile=temp/probe_v176_sj.js
      后 python tools/check_v176main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')


def load_flat(p):
    raw = io.open(p, encoding='utf-8', errors='replace').read()
    code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
    code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
    code = re.sub(r'import_cc\d+\.', '', code)
    return re.sub(r'\s+', '', code)


flat = load_flat('temp/probe_v176.js')
sj = load_flat('temp/probe_v176_sj.js')


def count(s, blob=None):
    b = flat if blob is None else {'sj': sj}[blob]
    return b.count(re.sub(r'\s+', '', s))


checks = [
    # 版本号
    ('MG_VER 176', 'MG_VER=176;', None, 1),
    ('旧 MG_VER 175 清零', 'MG_VER=175', None, 0),
    ('MG_VER_SLICE 176', 'MG_VER_SLICE=176;', None, 1),
    # dispWord 定义与映射表
    ('dispWord 定义', 'functiondispWord(w)', None, 1),
    ('映射表 Coca-Cola', '"cocacola":"Coca-Cola"', None, 1),
    ('映射表 Wednesday', '"wednesday":"Wednesday"', None, 1),
    ('映射表 Antarctica', '"antarctica":"Antarctica"', None, 1),
    ('映射表 Olympic Games', '"olympicgames":"OlympicGames"', None, 1),
    ('映射表 X-ray', '"x-ray":"X-ray"', None, 1),
    ('映射表 GPS/ATM', '"gps":"GPS","atm":"ATM"', None, 1),
    ('映射表 New Year(词组双大写)', '"newyear":"NewYear"', None, 1),
    # 数据层 key 保持小写零改动
    ('配对比较小写 key', 'if(a.word.w===b.word.w)', None, 1),
    ('复习计划对账小写 key', 'this.allWords.find((x)=>x.w===d.word)', None, 1),
    ('进度分档小写 key', 'this.scores[w.w]', None, 4),
    # 显示层(FlipDemo 9 处+FlipCard 正面+切水果)
    ('翻卡正面 dispWord', 'constwlab=label(dispWord(word.w),fs,C.en,true);', None, 1),
    ('新词卡词行 dispWord', 'constwl=label(dispWord(w.w),fs,C.en,true);', None, 1),
    ('收集卡行 dispWord(v118)', 'constwl=label(dispWord(w.w),wFs,C.en,true);', None, 1),
    ('侧栏进度行 dispWord', 'label(dispWord(w.w),30,C.en,true)', None, 1),
    ('mini 卡词行 dispWord', 'constwd=label(dispWord(w.w),26,C.ink,true);', None, 1),
    ('鼓励卡金行 dispWord', 'constgl1=label(dispWord(wi.w),glFs,C.goldDark,true);', None, 1),
    ('配对 banner dispWord', 'bannerLab.string="\\u914D\\u5BF9\\u6210\\u529F\\uFF01"+dispWord(a.word.w)+"\\xB7"+a.word.cn', None, 1),
    ('100 分 Toast dispWord', '"\\u96C6\\u9F50100\\u5206,\\u6536\\u4E0B\\u5355\\u8BCD\\u5361\\u300C"+dispWord(a.word.w)+"\\u300D!"', None, 1),
    ('复习弹窗词表 dispWord', 'words.map((x)=>dispWord(x.w)).join("")', None, 1),
    ('结算文案 dispWord(revMode)', 'win.map((x)=>dispWord(x.w)).join("")', None, 1),
    ('结算新词 dispWord', '"\\u65B0\\u8BCD"+dispWord(win[0].w)', None, 1),
    ('切水果词标 dispWord', 'constlab=label(dispWord(w.w),22,C.ink2,true);', None, 1),
    # 显示层(SightJump 单独探针)
    ('跳一跳石头词标 dispWord', 'label(dispWord(sw.w),size,newColor(255,255,255,255),true)', 'sj', 1),
    ('词灵宠物卡 dispWord(截短前先映射)', 'label(shortWord(dispWord(w)),Math.max(16,Math.round(size*0.3))', 'sj', 1),
    # v175/v172/v169/v161 零回退
    ('v175 新词卡词行 SHRINK', 'constwl=label(dispWord(w.w),fs,C.en,true);wl.getComponent(Label).overflow=Label.Overflow.SHRINK;', None, 1),
    ('v175 新词卡 500 宽盒', 'wl.getComponent(UITransform).setContentSize(500,Math.round(fs*1.5));', None, 1),
    ('v175 mini 卡词行 SHRINK+120x40 盒', 'wd.getComponent(UITransform).setContentSize(120,40);', None, 1),
    ('v175 mini 卡释义行 SHRINK', 'constcn=label(w.cn,20,C.ink2);cn.getComponent(Label).overflow=Label.Overflow.SHRINK;', None, 1),
    ('v172 层级钉扎零回退', 'this.root.addChild(box);box.setSiblingIndex(this.zone.getSiblingIndex()+1);', None, 1),
    ('v169 词池复习口径零回退', 'constpool=before.length?before:this.curWin', None, 1),
    ('v161 门控零回退', 'this.pickBtn.active=this.prog>=2&&!this.landCur', None, 2),
]
fails = 0
for name, pat, blob, want in checks:
    got = count(pat, blob)
    mark = 'PASS' if got == want else 'FAIL'
    if got != want:
        fails += 1
    print(f'{mark}  {name}: got={got} want={want}')
print('FAILS=' + str(fails))
sys.exit(1 if fails else 0)
