# -*- coding: utf-8 -*-
r"""v164 产物断言(体感竖屏形态修正: 竖长盒+iOS 视频 90° 转正+首帧快照
诊断埋点, 含 v163 全套零回退):
①MG_VER 164(旧 163 清零——163 已随 v163 H5+build 12 上船);
②竖长盒: portrait 132x196 @14/170 / rotated 140x176 @left=innerWidth-14
  top:125(玩家视角左缘竖长) / land 240x180 @14/110 维持;
③视频修正: iOS scaleX(-1) rotate(90deg)(横躺模型, 替代 v163 的 180°
  盲修)+桌面仅镜像; 旧 rotate(180deg) 清零;
④快照诊断: sendFrameSample(160px JPEG)+gest frame 埋点+snapDone 三处+
  gest start 埋点 tr 全串(flip180 清零);
⑤v163 三态管线/𓀠 竖屏入口/v161 门控/胶囊双钮/1782 现役包零回退。
用法: 先 npx esbuild FlipDemo.ts --bundle --external:cc 出 temp/probe_v164.js,
      python tools/check_v164main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v164.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 164', 'MG_VER=164;', 1),
    ('旧 MG_VER 163 清零', 'MG_VER=163', 0),
    ('portrait 竖长盒 132x196@14/170', 'left:14px;top:170px;width:132px;height:196px', 1),
    ('rotated 竖长盒 140x176 右贴边', 'width:140px;height:176px', 1),
    ('rotated left 自适应右贴边', 'Math.max(200,window.innerWidth-14)', 1),
    ('rotated 摆位 rotate(90deg) 保留', 'transform:rotate(90deg);transform-origin:00', 1),
    ('land 盒维持 v162', 'left:14px;top:110px;width:240px;height:180px', 1),
    ('iOS 视频 90° 转正', 'scaleX(-1)rotate(90deg)', 1),
    ('旧 180° 盲修清零', 'rotate(180deg)', 0),
    ('UA 探测 iPad|iPhone|iPod', '/iPad|iPhone|iPod/.test(ua)', 1),
    ('快照方法定义', 'sendFrameSample', 2),
    ('快照一次性闸 snapDone(声明+重置+判+置)', 'snapDone', 4),
    ('gest frame 埋点', 'ev:"frame"', 1),
    ('start 埋点 tr 全串(esbuild 改名 _GestureCtl)', 'tr:_GestureCtl.videoTransform()', 1),
    ('v163 gestMode 三态定义', 'gestMode(){', 1),
    ('setMode 接线两处', 'GestureCtl.get().setMode(this.gestMode())', 2),
    ('𓀠 入口创建(astral 转义)', 'gestSym=label("\\u{13020}",28,C.ink,false)', 1),
    ('𓀠 竖屏分支显示', 'gestSym.active=GestureCtl.supported()', 1),
    ('v161 门控保留(prog>=2&&!landCur)', 'this.pickBtn.active=this.prog>=2&&!this.landCur;', 2),
    ('v159 sidePick 胶囊列中心-97', 'this.sidePick.setPosition(g.colX-97,byy,0)', 1),
    ('MAX_LEVEL 1782 现役包', 'MAX_LEVEL=1782', 1),
    ('埋点 ver 字段主线保留', 'ver:MG_VER}', 1),
]
checks = [c for c in checks if c is not None]
RE_CHECKS = [
    ('⚔ 定版锁死(\\u2694)', r'\\u2694', 1),
    ('✨ 定版锁死(\\u2728)', r'\\u2728', 1),
]
bad = 0
for name, pat, want in checks:
    got = count(pat)
    ok = got == want
    bad += 0 if ok else 1
    print(('PASS' if ok else 'FAIL'), name, 'want', want, 'got', got)
for name, pat, want in RE_CHECKS:
    got = count_re(pat)
    ok = got >= want
    bad += 0 if ok else 1
    print(('PASS' if ok else 'FAIL'), name, 'want>=%d' % want, 'got', got)
print('V164_CHECK', 'ALL_PASS' if not bad else 'FAIL_%d' % bad,
      '(%d checks)' % (len(checks) + len(RE_CHECKS)))
sys.exit(1 if bad else 0)
