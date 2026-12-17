# -*- coding: utf-8 -*-
"""v148 产物断言(竖屏左上角紧凑化, 含 v147 全套零回退):
①MG_VER 148 ②竖屏副题(第 N 关)从居中改左对齐: 锚点左+LEFT+520 宽
SHRINK 盒, 左缘 -266 对齐 ↩ 符号左缘, y 496→515 ③↻ 中心距 72→50
(-178→-200), ↩ 不动 ④横屏两档(侧栏左列/窄横屏全隐)与全部交互零回退。
(esbuild 规整: 引号变双/空格全剥/中文转 \\u、cc→import_ccN)"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v148.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 148', 'MG_VER=148;', 1),
    ('旧 MG_VER 147 清零', 'MG_VER=147', 0),
    ('v148 竖屏副题左对齐位', 'this.subLab.node.setPosition(-266,515,0)', 1),
    ('v148 竖屏副题旧居中位清零', 'this.subLab.node.setPosition(0,496,0)', 0),
    ('v148 ↻ 竖屏收紧位', 'this.landBtn.setPosition(-200,575,0)', 1),
    ('v148 ↻ 旧位清零', 'this.landBtn.setPosition(-178,575,0)', 0),
    ('v148 ↩ 竖屏原位保留(ctor+竖屏分支)', 'this.pickBtn.setPosition(-250,575,0)', 2),
    ('v148 竖屏副题 SHRINK 盒', 'setContentSize(520,40)', 1),
    ('副题锚点左两处(侧栏+竖屏)', 'this.subLab.node.anchorX=0;', 2),
    ('副题 LEFT 两处(侧栏+竖屏)',
     'this.subLab.horizontalAlign=import_cc5.Label.HorizontalAlign.LEFT', 2),
    ('v148 副题 CENTER 清零', 'HorizontalAlign.CENTER', 0),
    ('v147 ↩ 文本形态', 'label("\\u21A9",28,C.ink,false)', 1),
    ('v147 ↻ 文本形态', 'label("\\u21BB",28,C.ink,false)', 1),
    ('v147 侧栏档 ↩ 左列位零回退', 'this.pickBtn.setPosition(lx+16,575,0)', 1),
    ('v147 侧栏档 ↻ 左列位零回退', 'this.landBtn.setPosition(lx+86,575,0)', 1),
    ('v147 侧栏档副题位零回退', 'this.subLab.node.setPosition(lx,515,0)', 1),
    ('v147 侧栏阈值零回退', 'LAND_SIDE_MIN=1600', 1),
    ('v147 双钮左缘对齐列零回退', 'constbx=-(W2/2-60)+125', 1),
    ('窄横屏藏副题零回退', 'this.subLab.node.active=false', 1),
    ('startLevel 选关门零回退', 'this.pickBtn.active=this.prog>=2&&!this.landNarrow()', 1),
    ('v128 新词卡 nwReplay 零回退', 'nwReplay', 5),
    ('v127 过关键位分支', 'if(d===1||d===2){', 1),
    ('onKeyDown 注册零回退', '.onKeyDown(', 1),
]
RE_CHECKS = [
    ('battleOpen 门控零回退', r'battleOpen', 6),
    ('摆位框架四调用', r'applyLandFrame\(\)', 4),
    ('切换重排三件套', r'this\.reflowSlots\(\);this\.applyLandFrame\(\);this\.rebuildProgList\(\)', 2),
    ('placeLevelBtns 调用', r'placeLevelBtns\(\)', 4),
    ('v145 旧全隐形态清零', r'active=!this\.landCur', 0),
]

ok_all = True
for name, pat, want in checks:
    n = count(pat)
    ok = n == want
    ok_all = ok_all and ok
    print(('PASS ' if ok else 'FAIL ') + name + '(实数=%d)' % n)
for name, pat, want in RE_CHECKS:
    n = count_re(pat)
    ok = n == want
    ok_all = ok_all and ok
    print(('PASS ' if ok else 'FAIL ') + name + '(实数=%d)' % n)
sys.exit(0 if ok_all else 1)
