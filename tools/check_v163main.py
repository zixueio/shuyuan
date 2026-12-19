# -*- coding: utf-8 -*-
r"""v163 产物断言(体感三项修正: 竖屏𓀠入口+横屏视频挪玩家视角左侧+
iOS 人像 180° 倒置修复, 含 v162 全套零回退):
①MG_VER 163(旧 162 清零——162 已随 v162 H5 发版上船);
②竖屏入口: gestSym 𓀠 裸符号(label+TOUCH_END+(-150,575) 与 ◁/↻ 同行
  中心距 50)+竖屏分支 supported() 显示+侧栏/窄横屏隐;
③模式管线: gestMode() 三态(rotated/land/portrait)+applyLandFrame/
  onLandToggle setMode+start(gestMode)+竖屏不再 stop(只有窄横屏
  stopGestureIfRunning=2 处: 调用+定义);
④摆位: rotated=left:330/top:10(page 顶带左段=玩家视角左中不挡卡,
  v162 钉页面底缘实际落玩家视角右下压卡已修)/portrait=left:14/
  top:172(字幕与卡阵之间窄条)/land=left:14/top:110 维持 v162;
⑤iOS 倒置修复: videoTransform scaleX(-1) rotate(180deg)(iOS UA 才加,
  桌面/安卓仅镜像)+gest start 埋点 flip180 字段;
⑥v161 门控两处/v159 胶囊/词表 1782 现役包/埋点 ver/⚔✨ 零回退。
用法: 先 npx esbuild FlipDemo.ts --bundle --external:cc 出 temp/probe_v163.js,
      python tools/check_v163main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v163.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 163', 'MG_VER=163;', 1),
    ('旧 MG_VER 162 清零', 'MG_VER=162', 0),
    ('𓀠 入口创建(裸符号 label, esbuild astral 转义)',
     'gestSym=label("\\u{13020}",28,C.ink,false)', 1),
    ('𓀠 触摸开关联动+邻接摆位', '.EventType.TOUCH_END,()=>this.onGestureToggle());this.gestSym.setPosition', 1),
    ('𓀠 竖屏行位(-150,575)', 'gestSym.setPosition(-150,575,0)', 1),
    ('竖屏分支 supported() 显示', 'gestSym.active=GestureCtl.supported()', 1),
    ('侧栏/窄横屏/构造 隐藏 𓀠', 'gestSym.active=false', 3),
    ('gestMode 三态定义', 'gestMode(){', 1),
    ('setMode 接线两处', 'GestureCtl.get().setMode(this.gestMode())', 2),
    ('start 传 gestMode', 'g.start((d)=>this.onKeyDigit({key:String(d)}),this.gestMode())', 1),
    ('窄横屏停机守卫收窄(调用+定义)', 'stopGestureIfRunning', 2),
    ('rotated 摆位 page 顶带左段', 'left:330px;top:10px;width:200px;height:150px', 1),
    ('portrait 摆位字幕下窄条', 'left:14px;top:172px;width:200px;height:115px', 1),
    ('land 摆位维持 v162', 'left:14px;top:110px;width:240px;height:180px', 1),
    ('iOS 视频倒置 180° 修正', 'scaleX(-1)rotate(180deg)', 1),
    ('UA 探测 iPad|iPhone|iPod', '/iPad|iPhone|iPod/.test(ua)', 1),
    ('gest 埋点 flip180 字段', 'flip180:', 1),
    ('v161 门控保留(prog>=2&&!landCur)', 'this.pickBtn.active=this.prog>=2&&!this.landCur;', 2),
    ('v159 sidePick 胶囊列中心-97', 'this.sidePick.setPosition(g.colX-97,byy,0)', 1),
    ('v162 gestBtn 胶囊保留', 'gestBtn=button(this.root,170,96,"\\u52A8\\u4F5C",C.btnSoft,C.ink,()=>this.onGestureToggle(),30)', 1),
    ('v159 placeSideBtns 补摆', 'this.placeSideBtns(n);', 1),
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
print('V163_CHECK', 'ALL_PASS' if not bad else 'FAIL_%d' % bad,
      '(%d checks)' % (len(checks) + len(RE_CHECKS)))
sys.exit(1 if bad else 0)
