# -*- coding: utf-8 -*-
"""v139 产物断言(横屏手动切换钮, 含 v138 横屏全套零回退): ①MG_VER 139
②左下角双态切换钮(创建/文案互换/点击处理/窄屏指引不切换/存档 flip_land_v1)
③有效态=手选优先自动兜底 ④v138 横屏判定+生成式卡阵+摆位框架+卡位重映射
+resize 重排+遮罩动态加宽 全套零回退 ⑤v126~v128 键位/对战侧零回退
(esbuild 规整: 引号变双/空格全剥/中文转 \\u(BMP 无括号, 增补平面 \\u{...})、
静态类名 _FlipDemo、cc→import_ccN)"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v139.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 139', 'MG_VER=139;', 1),
    ('旧 MG_VER 138 清零', 'MG_VER=138', 0),
    ('横屏判定阈值', 'view.getVisibleSize().width>LAND_MIN_W', 1),
    ('isLand 静态判定(自动兜底)', 'staticisLand()', 1),
    ('有效态手选优先', 'if(this.landPref!==null)returnthis.landPref===1;', 1),
    ('进关/resize 走有效态', 'this.landCur=this.landEff()', 2),
    ('手动选择存档键', 'flip_land_v1', 1),
    ('存档脏值丢弃', 'lp.on===0||lp.on===1', 1),
    ('切换钮创建', '"\\u{1F5A5}\\u6A2A\\u5C4F\\u6A21\\u5F0F",C.btnSoft,C.ink,()=>this.onLandToggle(),24', 1),
    ('切换钮文案双态', 'this.landEff()?"\\u{1F4F1}\\u7AD6\\u5C4F\\u6A21\\u5F0F":"\\u{1F5A5}\\u6A2A\\u5C4F\\u6A21\\u5F0F"', 1),
    ('窄屏守卫阈值', 'goingLand&&visW<LAND_BTN_MIN', 1),
    ('窄屏指引文案', '\\u5F53\\u524D\\u5C4F\\u5E55\\u504F\\u7A84', 1),
    ('切换成功 Toast', '\\u5DF2\\u5207\\u6362\\u6A2A\\u5C4F\\u6A21\\u5F0F', 1),
    ('切换重排三件套(toggle+resize)', 'this.reflowSlots();this.applyLandFrame();this.rebuildProgList()', 2),
    ('摆位框架四处(def/startLevel/resize/toggle)', 'applyLandFrame()', 4),
    ('按钮横屏贴左缘', 'this.landBtn.setPosition(-(visW/2-125),-605,0)', 1),
    ('按钮竖屏复位(ctor+frame)', 'this.landBtn.setPosition(-255,-605,0)', 2),
    ('卡阵槽位生成器', 'functionlandSlots(', 1),
    ('槽位词图交替', 'kind:k%2===0?"word":"pic"', 1),
    ('缩放自适应+封顶', 'Math.min(LAND_ZOOM_CAP,availW/needW,830/needH)', 1),
    ('卡区横屏摆位', 'this.zone.setPosition(LAND_ZONE_X,LAND_ZONE_Y,0)', 1),
    ('卡区竖屏复位', 'this.zone.setPosition(0,0,0)', 1),
    ('版本角标挂成员', 'this.verLabN=verLab', 1),
    ('进度栏横屏左移', 'box.setPosition(-(import_cc5.view.getVisibleSize().width/2-LAND_COL_HW),0,0)', 1),
    ('进度栏横屏恒舒适档', 'constsmall=this.landCur||n<=3', 1),
    ('resize 回调注册', 'typeofv.setResizeCallback==="function"', 1),
    ('卡位重映射(不洗牌保状态)', 'slots.find((t)=>t.kind===c.kind&&t.idx===wIdx)', 1),
    ('粒子中点补 zone 偏移', 'this.zone.position.x+(a.node.position.x+b.node.position.x)/2*this.zoom', 1),
    ('遮罩动态宽 FillDemo 五层', 'fillRect(maskW(),1280,C.mask)', 5),
    ('鼓励卡暖棕遮罩加宽', 'fillRect(maskW(),1280,newimport_cc5.Color(122,88,45,80))', 1),
    ('覆盖层宽随屏 720 档', 'setContentSize(maskW(),1280)', 6),
    ('Battle 遮罩加宽', 'fillRect(maskW(),1500,C.mask)', 2),
    ('Battle 页背景加宽', 'fillRect(maskW(),1500,C.bg)', 1),
    ('加载页加宽', 'Math.max(900,maskW())', 2),
    ('v128 新词卡 nwReplay 零回退', 'nwReplay', 5),
    ('v127 过关键位分支', 'if(d===1||d===2){', 1),
    ('主页双钮守卫', '!this.battleOpen&&(this.again.active||this.next.active)', 1),
    ('onKeyDown 注册零回退', '.onKeyDown(', 1),
    ('主线 ver 角标零回退', 'label("v"+MG_VER,20,C.ink2,false)', 1),
    ('start beacon ver 零回退', 'ver:MG_VER}', 1),
]
RE_CHECKS = [
    ('按钮标签挂成员(cc 别名)', r'landBtnLab=this\.landBtn\.children\[0\]\.getComponent\(import_cc\d+\.Label\)', 1),
    ('battleOpen 门控六处零回退', r'battleOpen', 6),
    ('cardForKey 行分组键位映射零回退', r'cardForKey', 2),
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
