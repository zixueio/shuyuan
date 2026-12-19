# -*- coding: utf-8 -*-
r"""v169 产物断言(切水果词池改复习口径: 当前关之前随机 12 已学词):
①MG_VER 169(旧 168 清零); ①b 词池=当前关之前全部词(before/pool/curWin 回落);
②🥷 入口: ⚔ 解锁时 x=95 双剑右侧, 未解锁 x=0 独占居中(-262 同行),
  裸符号 ⚔/✨ 同款(无底板无边框只点符号本身), new FruitSlice 接线+
  battleOpen 门控两处;
③切碎特效: Mask GRAPHICS_STENCIL 模板裁半(rectPoly∩切线半平面 clipHalf),
  切线法线分离(mnx/mny)+重力 1350+命中半径 72+抛掷间隔 1150;
④学习点: 切中即播词音(audioUrl(word.au))+词义上浮+warmImage 预热;
⑤Theme v153 缺 import 修复(nativeImageLoad 真引用)+零回退(⚔/✨/1782 包)。
用法: 先 npx esbuild FlipDemo.ts --bundle --external:cc 出 temp/probe_v169.js,
      python tools/check_v168main.py
⚠️ esbuild 探针口径: 模块级 const 出 var 形态; 非 ASCII 字面量转义
(astral \u{X}/BMP \uX/latin \xX), 中文断言用 esc() 换算。"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v169.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def esc(s):
    r"""esbuild 对非 ASCII 字面量的转义形态: astral \u{X}/BMP \uX/latin \xX"""
    out = ''
    for ch in s:
        o = ord(ch)
        if o > 0xFFFF:
            out += r'\u{%X}' % o
        elif o > 0xFF:
            out += r'\u%04X' % o
        elif o > 0x7E:
            out += r'\x%02X' % o
        else:
            out += ch
    return out


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


CHECKS = [
    ('MG_VER 169', 'varMG_VER=169;', 1),
    ('旧 MG_VER 168 清零', 'MG_VER=168', 0),
    ('MG_VER_SLICE 埋点版本', 'varMG_VER_SLICE=169;', 1),
    ('🥷 出现三处(标题/入口/结算)', esc('🥷'), 3),
    ('🥷 双剑旁 x=95/居中 x=0', 'flips<=10?95:0,-262,0', 1),
    ('new FruitSlice 接线', 'newFruitSlice(this.root,', 1),
    ('battleOpen 门控两处(⚔+🥷)', 'this.battleOpen=true', 2),
    ('词池=当前关之前全部词', 'constbefore=sIdx>0?this.allWords.slice(0,sIdx):[]', 1),
    ('首关回落本关词', 'constpool=before.length?before:this.curWin', 1),
    ('旧近邻 10 词池清零', 'slice(Math.max(0,sIdx-10),sIdx)', 0),
    ('旧本关词优先池清零', 'this.curWin.concat(prev)', 0),
    ('Mask 模板裁半', 'Mask.Type.GRAPHICS_STENCIL', 1),
    ('clipHalf 半平面裁剪', 'functionclipHalf(', 1),
    ('rectPoly 矩形多边形', 'functionrectPoly(', 1),
    ('discPoly 圆近似(无图兜底)', 'functiondiscPoly(', 1),
    ('drawPoly 画多边形', 'functiondrawPoly(', 1),
    ('切线法线分离(mnx)', 'mnx=-Math.sin(theta),mny=Math.cos(theta)', 1),
    ('重力 1350', 'varGRAV=1350;', 1),
    ('果实数 12', 'varFRUIT_N=12;', 1),
    ('命中半径 72', 'varHIT_R=72;', 1),
    ('抛掷间隔 1150', 'varTOSS_MS=1150;', 1),
    ('图加载链 loadFruitArt', 'loadFruitArt(', 2),
    ('触点视图系换算(左下原点→中心)', 'ui.x-vis', 1),
    ('旋转横屏根角度反演', 'constr=-ang*Math.PI/180', 1),
    ('convertToNodeSpaceAR 弃用(恒等坑)', 'convertToNodeSpaceAR(', 0),
    ('划动判定 swipe', 'this.swipe(this.lastPt,p)', 1),
    ('切中播词音', 'audioUrl(f.word.au)', 1),
    ('刀光 slash 节点', 'uiNode("slash")', 1),
    ('半片 half 节点', 'uiNode("half")', 1),
    ('计分行 切中 0 /(建页+重开两处)', esc('切中 0 / '), 2),
    ('结算卡 再玩一次', esc('🔁 再玩一次'), 1),
    ('slice start 埋点', 'phase:"start",ver:MG_VER_SLICE', 1),
    ('slice end 埋点', 'phase:"end",ver:MG_VER_SLICE', 1),
    ('warmImage 预热', 'warmImage(w.art,384)', 2),
    ('Theme v153 缺 import 修复(nativeImageLoad 真引用)', 'nativeImageLoad(', 8),
    ('MAX_LEVEL 1782 现役包', 'MAX_LEVEL=1782', 1),
]
RE_CHECKS = [
    ('⚔ 定版锁死(\\u2694)', r'\\u2694', 1),
    ('✨ 定版锁死(\\u2728)', r'\\u2728', 1),
]
bad = 0
for name, pat, want in CHECKS:
    got = count(pat)
    ok = got == want
    bad += 0 if ok else 1
    print(('PASS' if ok else 'FAIL'), name, 'want', want, 'got', got)
for name, pat, want in RE_CHECKS:
    got = count_re(pat)
    ok = got >= want
    bad += 0 if ok else 1
    print(('PASS' if ok else 'FAIL'), name, 'want>=%d' % want, 'got', got)
print('V169_CHECK', 'ALL_PASS' if not bad else 'FAIL_%d' % bad,
      '(%d checks)' % (len(CHECKS) + len(RE_CHECKS)))
sys.exit(1 if bad else 0)
