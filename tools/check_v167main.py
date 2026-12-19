# -*- coding: utf-8 -*-
r"""v167 产物断言(体感竖长盒角落化: 竖屏右上角+横屏玩家视角左上角):
①MG_VER 167(旧 166 清零——166 已随 v166 H5+build 15 上船);
②竖屏右上角: 122x196 top:14 左缘=innerWidth-136 右贴边;
③旋转横屏左上角(玩家视角): 95x240 top:125 左=innerWidth-20 右贴边
  (rotate(90deg) 落 page px∈[left-240,left] py∈[125,220] 避开关卡
  信息与卡阵);
④land 盒维持 240x180 @14/110;
⑤videoTransform 按模式不变(rotated=M+90°/其余=M)+快照重试/三态管线/
  𓀠 入口/v161 门控/1782 现役包零回退。
用法: 先 npx esbuild FlipDemo.ts --bundle --external:cc 出 temp/probe_v167.js,
      python tools/check_v167main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v167.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 167', 'MG_VER=167;', 1),
    ('旧 MG_VER 166 清零', 'MG_VER=166', 0),
    ('videoTransform 按模式保留',
     'returnmode==="rotated"?"scaleX(-1)rotate(90deg)":"scaleX(-1)"', 1),
    ('竖屏右上角 122x196 top:14', 'top:14px;width:122px;height:196px', 1),
    ('竖屏左缘 innerWidth-136', 'Math.max(150,window.innerWidth-136)', 1),
    ('横屏左上角 95x240 top:125', 'top:125px;width:95px;height:240px', 1),
    ('横屏左缘 innerWidth-20', 'Math.max(300,window.innerWidth-20)', 1),
    ('盒旋转 rotate(90deg) 保留', 'transform:rotate(90deg);transform-origin:00', 1),
    ('land 盒维持 v162', 'left:14px;top:110px;width:240px;height:180px', 1),
    ('旧 v166 摆位清零 330/10', 'left:330px;top:10px;width:200px;height:150px', 0),
    ('旧 v166 摆位清零 240x115', 'width:240px;height:115px', 0),
    ('快照就绪重试保留', 'sendFrameSample(attempt=0)', 1),
    ('快照一次性闸 snapDone', 'snapDone', 4),
    ('gest frame 埋点', 'ev:"frame"', 1),
    ('start 埋点 tr 全串', 'tr:_GestureCtl.videoTransform(mode)', 1),
    ('v163 gestMode 三态定义', 'gestMode(){', 1),
    ('setMode 接线两处', 'GestureCtl.get().setMode(this.gestMode())', 2),
    ('𓀠 入口创建(astral 转义)', 'gestSym=label("\\u{13020}",28,C.ink,false)', 1),
    ('𓀠 竖屏分支显示', 'gestSym.active=GestureCtl.supported()', 1),
    ('v161 门控保留(prog>=2&&!landCur)', 'this.pickBtn.active=this.prog>=2&&!this.landCur;', 2),
    ('v159 sidePick 胶囊列中心-97', 'this.sidePick.setPosition(g.colX-97,byy,0)', 1),
    ('MAX_LEVEL 1782 现役包', 'MAX_LEVEL=1782', 1),
    ('埋点 ver 字段主线保留', 'ver:MG_VER}', 1),
]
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
print('V167_CHECK', 'ALL_PASS' if not bad else 'FAIL_%d' % bad,
      '(%d checks)' % (len(checks) + len(RE_CHECKS)))
sys.exit(1 if bad else 0)
