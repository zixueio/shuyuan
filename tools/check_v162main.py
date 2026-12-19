# -*- coding: utf-8 -*-
r"""v162 产物断言(H5 体感动作识别+前置摄像头+左侧实时画面, 含 v161 侧栏档
裸符号门控修复/v159 胶囊双钮全套零回退):
①MG_VER 162(旧 161 清零——161 已随 v161 全端发版上船);
②体感入口: gestBtn 胶囊钮创建/三分支显隐(侧栏档 supported() 门控+窄横屏
  竖屏 false)/placeSideBtns 第二行摆位/onGestureToggle 开关;
③键注入: sink 走 onKeyDigit({key:String(d)})=键盘完全同权;
④停机守卫: stopGestureIfRunning 两处(窄横屏+竖屏)+onLandToggle setRotated;
⑤GestureCtl 核心: detectForVideo/pose_landmarker_lite.task/vision_bundle.mjs/
  rotate(90deg) 旋转覆盖层/scaleX(-1) 镜像/facingMode 前置;
⑥v161 修复零回退: pickBtn 门控两处 prog>=2&&!landCur+旧形态清零;
⑦词表 1782 现役包/埋点 ver 字段/⚔✨ 定版零回退。
用法: 先 npx esbuild FlipDemo.ts --bundle --external:cc 出 temp/probe_v162.js,
      python tools/check_v162main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v162.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 162', 'MG_VER=162;', 1),
    ('旧 MG_VER 161 清零', 'MG_VER=161', 0),
    ('体感钮创建 170x96', 'gestBtn=button(this.root,170,96,"\\u52A8\\u4F5C",C.btnSoft,C.ink,()=>this.onGestureToggle(),30)', 1),
    ('侧栏档 supported() 门控', 'gestBtn.active=GestureCtl.supported()', 1),
    ('其余分支 active=false', 'gestBtn.active=false', 3),
    ('第二行摆位 colX/-110/-586', 'gestBtn.setPosition(g.colX,Math.max(byy-110,-586),0)', 1),
    ('键注入 onKeyDigit 同权', 'this.onKeyDigit({key:String(d)})', 1),
    ('停机守卫两处+定义', 'stopGestureIfRunning', 3),
    ('旋转同步 setRotated', 'GestureCtl.get().setRotated(this.rotCur)', 1),
    ('运行态查询', 'GestureCtl.get().running', 2),
    ('推理入口 detectForVideo', 'detectForVideo', 1),
    ('模型路径 lite.task', 'pose_landmarker_lite.task', 1),
    ('ESM 入口 vision_bundle.mjs', 'vision_bundle.mjs', 1),
    ('wasm 目录探测 FilesetResolver', 'FilesetResolver.forVisionTasks', 1),
    ('旋转覆盖层 rotate(90deg)', 'transform:rotate(90deg);transform-origin:00', 1),
    ('镜像视频 scaleX(-1)', 'transform:scaleX(-1)', 1),
    ('前置摄像头 facingMode user', 'facingMode:"user"', 1),
    ('GPU 失败 CPU 兜底', 'gpu_fallback', 1),
    ('gest 埋点(FlipDemo 2+GestureCtl 3)', 'mgReport("gest"', 5),
    ('v161 门控保留(prog>=2&&!landCur)', 'this.pickBtn.active=this.prog>=2&&!this.landCur;', 2),
    ('旧门控形态清零 裸 landNarrow', 'pickBtn.active=!this.landNarrow()', 0),
    ('竖屏两处 prog>=2 裸口径保留', 'this.pickBtn.active=this.prog>=2;', 2),
    ('v159 sidePick 胶囊列中心-97', 'this.sidePick.setPosition(g.colX-97,byy,0)', 1),
    ('v159 placeSideBtns 补摆', 'this.placeSideBtns(n);', 1),
    ('MAX_LEVEL 1782 现役包', 'MAX_LEVEL=1782', 1),
    ('词表 total 1782', '"total":1782', 1),
    ('v151 翻卡页 verLab 保留', 'label("v"+MG_VER,20,C.ink2,false)', 1),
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
print('V162_CHECK', 'ALL_PASS' if not bad else 'FAIL_%d' % bad,
      '(%d checks)' % (len(checks) + len(RE_CHECKS)))
sys.exit(1 if bad else 0)
