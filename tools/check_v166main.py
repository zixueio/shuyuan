# -*- coding: utf-8 -*-
r"""v166 产物断言(体感摆位零遮挡回归+横屏方向恢复):
①MG_VER 166(旧 165 清零——165 已随 v165 H5+build 14 上船);
②videoTransform 按模式: rotated=scaleX(-1) rotate(90deg)(v164 隐性验收
  的横屏朝向恢复)/portrait·land=纯镜像——真机 A/B: v164 横屏无方向投诉、
  v165 统一纯镜像横屏即破功;
③摆位零遮挡回归 v163 实证位: rotated 330/10 200x150(page 顶带左段,
  避开卡阵 py≥225 与左列关卡信息 px 340-400)/portrait 240x115 @14/172
  (字幕与卡阵间横条, 竖屏该带仅 115 高竖长必遮卡)/land 240x180 @14/110;
④旧摆位清零: innerWidth 右贴边/132x196 竖长;
⑤快照就绪重试/三态管线/𓀠 入口/v161 门控/1782 现役包零回退。
用法: 先 npx esbuild FlipDemo.ts --bundle --external:cc 出 temp/probe_v166.js,
      python tools/check_v166main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v166.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 166', 'MG_VER=166;', 1),
    ('旧 MG_VER 165 清零', 'MG_VER=165', 0),
    ('videoTransform 按模式(rotated 三元分支)',
     'returnmode==="rotated"?"scaleX(-1)rotate(90deg)":"scaleX(-1)"', 1),
    ('rotated 摆位 330/10 200x150', 'left:330px;top:10px;width:200px;height:150px', 1),
    ('portrait 横条 240x115@14/172', 'left:14px;top:172px;width:240px;height:115px', 1),
    ('land 盒维持 v162', 'left:14px;top:110px;width:240px;height:180px', 1),
    ('旧右贴边摆位清零', 'window.innerWidth-14', 0),
    ('旧竖长盒清零', 'width:132px;height:196px', 0),
    ('盒旋转 rotate(90deg) 保留', 'transform:rotate(90deg);transform-origin:00', 1),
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
print('V166_CHECK', 'ALL_PASS' if not bad else 'FAIL_%d' % bad,
      '(%d checks)' % (len(checks) + len(RE_CHECKS)))
sys.exit(1 if bad else 0)
