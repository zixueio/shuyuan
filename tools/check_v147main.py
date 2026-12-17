# -*- coding: utf-8 -*-
"""v146 产物断言(大屏横屏布局优化, 含 v138~v145 全套零回退):
①MG_VER 146 ②选关回玩入口改裸符号 ↩(U+21A9+VS16, 28px=⚔/✨ 同号)+
    ('v147 ↻ 替换彩色 🔄', 'label("\\u21BB",28,C.ink,false)', 1),
≥2100): 左上双符号/右上副题/右侧进度列表(盒缩放适配)/左下过关双钮纵叠
(placeLevelBtns 统一摆放, 完成关同步走它) ④窄横屏维持 v145 全屏卡片
(landNarrow 家具全隐) ⑤过关双钮/选关钮门控收窄为仅窄横屏隐藏 ⑥v143
平台分流+v141 宽屏优先+resize 三重保险+v138 卡阵遮罩+键位对战侧零回退。
(esbuild 规整: 引号变双/空格全剥/中文转 \\u、cc→import_ccN、局部名避让
改名 plat2/W2)"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v147.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 147', 'MG_VER=147;', 1),
    ('旧 MG_VER 145/146 清零', 'MG_VER=146', 0),
    ('侧栏档阈值', 'LAND_SIDE_MIN=1600', 1),
    ('v147 ↩ 文本形态(去 VS16)', 'label("\\u21A9",28,C.ink,false)', 1),
    ('↩ 点击进选关层', 'this.showLevelPicker()', 3),
    ('侧栏档判定', 'returnthis.landCur&&this.landVisW()>=LAND_SIDE_MIN', 1),
    ('窄横屏判定', 'returnthis.landCur&&!this.landSide()', 1),
    ('v146 右上副题位已移左', 'this.subLab.node.setPosition(W2/2-245,575,0)', 0),
    ('v146 左上 ↩ 位已改列', 'this.pickBtn.setPosition(-(W2/2-56),575,0)', 0),
    ('v146 左上 🔄 位已改列', 'this.landBtn.setPosition(-(W2/2-130),575,0)', 0),
    ('进度列表右上列位(间距美化)', 'box.setPosition(colX,360,0)', 1),
    ('进度列表盒缩放适配净宽', '(W2/2-cardsHalf-80)/640', 1),
    ('进度列表右上竖排行距', 'side?(n-1)/2*64-i*64:y0-i*gap', 1),
    ('v146 双钮列位已改对齐', 'constbx=-(W2/2-160)', 0),
    ('过关双钮纵叠(next 活)', 'this.next.setPosition(bx,-380,0)', 1),
    ('过关双钮纵叠(again 活)', 'this.again.setPosition(bx,-480,0)', 1),
    ('过关双钮单钮居中列', 'this.again.setPosition(bx,-430,0)', 1),
    ('竖屏双钮原位(placeLevelBtns+ctor)', 'this.next.setPosition(140,-548,0)', 2),
    ('横幅顶部 615(侧栏+窄横屏)', 'this.banner.setPosition(0,615,0)', 2),
    ('窄横屏藏副题', 'this.subLab.node.active=false', 1),
    ('窄横屏藏双钮(next, 含既有态)', 'this.next.active=false', 5),
    ('窄横屏藏选关', 'this.pickBtn.active=false', 1),
    ('过关 next 门收窄窄横屏', 'this.next.active=!this.landNarrow()', 1),
    ('过关 again 门收窄窄横屏', 'this.again.active=!this.landNarrow()', 1),
    ('getProgress 选关门收窄', 'this.pickBtn.active=!this.landNarrow()', 1),
    ('startLevel 选关门收窄', 'this.pickBtn.active=this.prog>=2&&!this.landNarrow()', 1),
    ('进度列表窄横屏不建', 'if(!this.curWin.length||this.landNarrow()){', 1),
    ('v145 封顶 1.45', 'LAND_ZOOM_CAP=1.45', 1),
    ('v145 全屏竖向预算', 'LAND_BUDGET_H=1160', 1),
    ('v145 全屏左右边距', 'LAND_MARGIN=80', 1),
    ('v145 卡阵全屏参数(reflow)', 'landSlots(n,effW-LAND_MARGIN,LAND_BUDGET_H,cap)', 1),
    ('v145 卡阵全屏参数(startLevel)', 'landSlots(win.length,effW-LAND_MARGIN,', 1),
    ('v143 isPC 微信平台判定', 'plat2==="windows"||plat2==="mac"', 1),
    ('v143 isPC H5 UA 判定', 'Android|iPhone|iPad|iPod|Mobile', 1),
    ('v143 pcCur 构造缓存', '_FlipDemo.isPC()', 1),
    ('v143 旋转仅手机(!pcCur 门)', 'returnthis.landEff()&&!this.pcCur&&', 1),
    ('v143 LAND_ROT_MAX 回装', 'LAND_ROT_MAX=1280', 1),
    ('v143 root 旋转角度', 'rn.angle=rot?-90:0', 1),
    ('v143 root 旋转缩放', 'constk=rot?visW/1280:1', 1),
    ('v143 root 缩放接管(退出恢复 fitS)', 'constsc=rot?k:Math.min(1,visW/720)', 1),
    ('v143 Theme.landState 同步', 'landState.rotated=rot', 1),
    ('v143 maskW 旋转分支', 'if(landState.rotated)returnlandState.effW+80;', 1),
    ('v143 uib 旋转守卫', 'skip:"rotated"', 1),
    ('v143 旋转 Toast', '\\u5DF2\\u65CB\\u8F6C\\u5230\\u6A2A\\u5C4F', 1),
    ('v141 宽屏无条件横屏', 'if(_FlipDemo.isLand())returntrue;', 1),
    ('v141 wx.onWindowResize 直挂', 'onWindowResize(()=>this.onViewportResize())', 1),
    ('v141 轮询兜底注册', 'setInterval(', 2),
    ('v141 轮询尺寸对比', 'w!==this.lastVw||h!==this.lastVh', 1),
    ('v141 轮询重排触发', 'this.lastVw=w;this.lastVh=h;', 1),
    ('v141 宽屏点按钮提示', '\\u5BBD\\u5C4F\\u5DF2\\u81EA\\u52A8\\u6A2A\\u5C4F', 1),
    ('v138 有效横屏态(宽屏优先)', 'if(this.landPref!==null)returnthis.landPref===1;', 1),
    ('v138 进关/resize 走有效态', 'this.landCur=this.landEff()', 2),
    ('v138 手动选择存档键', 'flip_land_v1', 1),
    ('v138 存档脏值丢弃', 'lp.on===0||lp.on===1', 1),
    ('v138 横屏自动判定阈值', 'view.getVisibleSize().width>LAND_MIN_W', 1),
    ('v138 isLand 静态判定', 'staticisLand()', 1),
    ('v138 槽位词图交替', 'kind:k%2===0?"word":"pic"', 1),
    ('v138 卡区竖屏复位', 'this.zone.setPosition(0,0,0)', 3),
    ('v138 版本角标挂成员', 'this.verLabN=verLab', 1),
    ('v138 resize 回调注册', 'typeofv.setResizeCallback==="function"', 1),
    ('v138 卡位重映射(不洗牌保状态)', 'slots.find((t)=>t.kind===c.kind&&t.idx===wIdx)', 1),
    ('v138 粒子中点补 zone 偏移', 'this.zone.position.x+(a.node.position.x+b.node.position.x)/2*this.zoom', 1),
    ('v138 遮罩动态宽 FillDemo 五层', 'fillRect(maskW(),1280,C.mask)', 5),
    ('v138 鼓励卡暖棕遮罩加宽', 'fillRect(maskW(),1280,newimport_cc5.Color(122,88,45,80))', 1),
    ('v138 覆盖层宽随屏 720 档', 'setContentSize(maskW(),1280)', 6),
    ('v138 Battle 遮罩加宽', 'fillRect(maskW(),1500,C.mask)', 2),
    ('v138 Battle 页背景加宽', 'fillRect(maskW(),1500,C.bg)', 1),
    ('v138 加载页加宽', 'Math.max(900,maskW())', 2),
    ('v128 新词卡 nwReplay 零回退', 'nwReplay', 5),
    ('v127 过关键位分支', 'if(d===1||d===2){', 1),
    ('主页双钮守卫', '!this.battleOpen&&(this.again.active||this.next.active)', 1),
    ('onKeyDown 注册零回退', '.onKeyDown(', 1),
    ('主线 ver 角标零回退', 'label("v"+MG_VER,20,C.ink2,false)', 1),
    ('start beacon ver 零回退', 'ver:MG_VER}', 1),
    ('v147 ↩ 文本形态(去 VS16)', 'label("\\u21A9",28,C.ink,false)', 1),
    ('v146 彩色 🔄 已替换', 'label(\\u{1F504}",28,C.ink,false)', 0),
    ('v147 ↩ 文本形态(去 VS16)', 'label("\\u21A9",28,C.ink,false)', 1),
    ('v147 左列左缘', 'constlx=-(W2/2-60)', 1),
    ('v147 ↩ 左对齐列', 'this.pickBtn.setPosition(lx+16,575,0)', 1),
    ('v147 ↻ 左对齐列', 'this.landBtn.setPosition(lx+86,575,0)', 1),
    ('v147 副题移左下移', 'this.subLab.node.setPosition(lx,515,0)', 1),
    ('v147 副题锚点左', 'this.subLab.node.anchorX=0;', 1),
    ('v147 副题水平左对齐', 'this.subLab.horizontalAlign=import_cc5.Label.HorizontalAlign.LEFT', 1),
    ('v147 双钮左缘对齐列', 'constbx=-(W2/2-60)+125', 1),
    ('v147 竖屏副题恢复居中', 'this.subLab.horizontalAlign=import_cc5.Label.HorizontalAlign.CENTER', 1),
]
RE_CHECKS = [
    ('battleOpen 门控六处零回退', r'battleOpen', 6),
    ('cardForKey 行分组键位映射零回退', r'cardForKey', 2),
    ('摆位框架四调用(def/startLevel/toggle/resize)', r'applyLandFrame\(\)', 4),
    ('切换重排三件套(toggle+resize)', r'this\.reflowSlots\(\);this\.applyLandFrame\(\);this\.rebuildProgList\(\)', 2),
    ('placeLevelBtns 调用', r'placeLevelBtns\(\)', 4),
    ('按钮标签挂成员已删(v145 裸符号)', r'landBtnLab', 0),
    ('v145 旧全隐形态已收窄(landCur 全横屏门清零)', r'active=!this\.landCur', 0),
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
