# -*- coding: utf-8 -*-
r"""v165 产物断言(体感方向定案: iOS 去旋转仅镜像+快照黑帧修复):
①MG_VER 165(旧 164 清零——164 已随 v164 H5+build 13 上船);
②videoTransform 恒 'scaleX(-1)'(θ=0 头朝上, rotate 全清——视频转角
  只剩盒旋转的 rotate(90deg) 一处);
③快照黑帧修复: sendFrameSample(attempt) 就绪重试(videoWidth>=100,
  2s 起每 1.5s 至多 6 次)+gest frame 埋点保留;
④v164 竖长盒三套摆位/三态管线/𓀠 入口/v161 门控/1782 现役包零回退。
用法: 先 npx esbuild FlipDemo.ts --bundle --external:cc 出 temp/probe_v165.js,
      python tools/check_v165main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v165.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 165', 'MG_VER=165;', 1),
    ('旧 MG_VER 164 清零', 'MG_VER=164', 0),
    ('videoTransform 恒镜像(无 UA 分支)', 'staticvideoTransform(){return"scaleX(-1)"', 1),
    ('视频 180° 清零', 'rotate(180deg)', 0),
    ('视频 90° 清零(仅盒旋转保留)', 'scaleX(-1)rotate(90deg)', 0),
    ('盒旋转 rotate(90deg) 保留', 'transform:rotate(90deg);transform-origin:00', 1),
    ('快照就绪重试(attempt 参数)', 'sendFrameSample(attempt=0)', 1),
    ('就绪门槛 videoWidth>=100', 'v.videoWidth<100', 1),
    ('重试上限 6 次', 'attempt<6', 1),
    ('快照 2s 起拍(esbuild 2e3 形态)', 'setTimeout(()=>this.sendFrameSample(),2e3)', 1),
    ('快照一次性闸 snapDone', 'snapDone', 4),
    ('gest frame 埋点', 'ev:"frame"', 1),
    ('start 埋点 tr 全串', 'tr:_GestureCtl.videoTransform()', 1),
    ('portrait 竖长盒 132x196@14/170', 'left:14px;top:170px;width:132px;height:196px', 1),
    ('rotated 竖长盒 140x176 右贴边', 'Math.max(200,window.innerWidth-14)', 1),
    ('land 盒维持 v162', 'left:14px;top:110px;width:240px;height:180px', 1),
    ('v163 gestMode 三态定义', 'gestMode(){', 1),
    ('setMode 接线两处', 'GestureCtl.get().setMode(this.gestMode())', 2),
    ('𓀠 入口创建(astral 转义)', 'gestSym=label("\\u{13020}",28,C.ink,false)', 1),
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
print('V165_CHECK', 'ALL_PASS' if not bad else 'FAIL_%d' % bad,
      '(%d checks)' % (len(checks) + len(RE_CHECKS)))
sys.exit(1 if bad else 0)
