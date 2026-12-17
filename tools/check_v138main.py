# -*- coding: utf-8 -*-
"""v138 产物断言(横屏模式): ①MG_VER 138/旧 137 清零 ②横屏判定+生成式卡阵
+缩放自适应 ③摆位框架/重映射/resize 回调 ④进度栏左移横排 ⑤遮罩动态加宽
(FillDemo 五层+鼓励暖棕+Battle 三处+加载页) ⑥v126~v128 键位/对战侧全套零回退
(esbuild 规整: 引号变双/空格全剥/中文转 \\u、静态类名 _FlipDemo、cc→import_cc5)"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v138.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 138', 'MG_VER=138;', 1),
    ('旧 MG_VER 137 清零', 'MG_VER=137', 0),
    ('横屏判定阈值', 'view.getVisibleSize().width>LAND_MIN_W', 1),
    ('isLand 静态判定', 'staticisLand()', 1),
    ('横竖态赋值两处(startLevel+resize)', r'this\.landCur=(?:_F)?lipDemo\.isLand\(\)', 2),
    ('卡阵槽位生成器', 'functionlandSlots(', 1),
    ('槽位词图交替', 'kind:k%2===0?"word":"pic"', 1),
    ('缩放自适应+封顶', 'Math.min(LAND_ZOOM_CAP,availW/needW,830/needH)', 1),
    ('1 词单行特判', 'rows===1?0:r===0?dy/2:-dy/2', 1),
    ('卡区横屏摆位', 'this.zone.setPosition(LAND_ZONE_X,LAND_ZONE_Y,0)', 1),
    ('卡区竖屏复位', 'this.zone.setPosition(0,0,0)', 1),
    ('摆位框架三调用', 'applyLandFrame()', 3),
    ('版本角标挂成员', 'this.verLabN=verLab', 1),
    ('角标横屏贴屏幕右下', 'this.verLabN.setPosition(visW/2-70,-605,0)', 1),
    ('副题/横幅横屏对齐卡区', 'this.subLab.node.setPosition(LAND_ZONE_X,496,0)', 1),
    ('双钮横屏随卡区', 'this.next.setPosition(LAND_ZONE_X+140,-548,0)', 1),
    ('双钮竖屏复位', 'this.next.setPosition(140,-548,0)', 2),
    ('选关钮横屏对齐左栏', 'this.pickBtn.setPosition(colX,575,0)', 1),
    ('进度栏横屏左移', 'box.setPosition(-(import_cc5.view.getVisibleSize().width/2-LAND_COL_HW),0,0)', 1),
    ('进度栏横屏恒舒适档', 'constsmall=this.landCur||n<=3', 1),
    ('进度栏横屏行距居中', 'y0=LAND_ZONE_Y+(n-1)*(gap/2)', 1),
    ('resize 回调注册', 'typeofv.setResizeCallback==="function"', 1),
    ('resize 重排三件套', 'this.reflowSlots();this.applyLandFrame();this.rebuildProgList()', 1),
    ('卡位重映射(不洗牌保状态)', 'slots.find((t)=>t.kind===c.kind&&t.idx===wIdx)', 1),
    ('重映射槽位顺序编号', 'if(s.kind==="word"){s.idx=wi;wi+=1;}', 1),
    ('粒子中点补 zone 偏移', 'this.zone.position.x+(a.node.position.x+b.node.position.x)/2*this.zoom', 1),
    ('遮罩动态宽 FillDemo 五层', 'fillRect(maskW(),1280,C.mask)', 5),
    ('鼓励卡暖棕遮罩加宽', 'fillRect(maskW(),1280,newimport_cc5.Color(122,88,45,80))', 1),
    ('覆盖层宽随屏 720 档', 'setContentSize(maskW(),1280)', 6),
    ('Battle 遮罩加宽', 'fillRect(maskW(),1500,C.mask)', 2),
    ('Battle 页背景加宽', 'fillRect(maskW(),1500,C.bg)', 1),
    ('加载页加宽', 'Math.max(900,maskW())', 2),
    ('Theme maskW 助手', 'functionmaskW()', 1),
    ('v128 新词卡 nwReplay 零回退', 'nwReplay', 5),
    ('v127 过关键位分支', 'if(d===1||d===2){', 1),
    ('主页双钮守卫', '!this.battleOpen&&(this.again.active||this.next.active)', 1),
    ('onKeyDown 注册零回退', '.onKeyDown(', 1),
    ('主线 ver 角标零回退', 'label("v"+MG_VER,20,C.ink2,false)', 1),
    ('start beacon ver 零回退', 'ver:MG_VER}', 1),
]
RE_CHECKS = [
    ('battleOpen 门控六处零回退', r'battleOpen', 6),
    ('cardForKey 行分组键位映射零回退', r'cardForKey', 2),
]

ok_all = True
for name, pat, want in checks:
    n = count_re(pat) if pat.startswith(r'this\.landCur') else count(pat)
    ok = n == want
    ok_all = ok_all and ok
    print(('PASS ' if ok else 'FAIL ') + name + '(实数=%d)' % n)
for name, pat, want in RE_CHECKS:
    n = count_re(pat)
    ok = n == want
    ok_all = ok_all and ok
    print(('PASS ' if ok else 'FAIL ') + name + '(实数=%d)' % n)
sys.exit(0 if ok_all else 1)
