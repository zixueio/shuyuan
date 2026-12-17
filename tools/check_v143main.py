# -*- coding: utf-8 -*-
"""v140 产物断言(切换钮改真旋转, 含 v138/v139 横屏全套零回退): ①MG_VER 140
②🔄 图标钮+旋转横屏(root angle=-90+k=visW/1280 缩放+landVisW 有效宽+
Theme.landState/maskW 旋转视口)③窄屏守卫删除(LAND_BTN_MIN 清零, 任何宽度
可切)④模式选择(手动开+visW<1280=旋转/否则自然; 旋转态 uib 跳过挂载)
⑤v138 卡阵/摆位/重映射/resize/遮罩加宽+键位对战侧全套零回退
(esbuild 规整: 引号变双/空格全剥/中文转 \\u、cc→import_ccN)"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v143.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 143', 'MG_VER=143;', 1),
    ('旧 MG_VER 141/142 清零', 'MG_VER=142', 0),
    ('窄屏守卫 LAND_BTN_MIN 删除', 'LAND_BTN_MIN', 0),
    ('旋转阈值常量', 'LAND_ROT_MAX=1280', 1),
    ('有效横屏态(手选优先)', 'if(this.landPref!==null)returnthis.landPref===1;', 1),
    ('进关/resize 走有效态', 'this.landCur=this.landEff()', 2),
    ('旋转态判定两处(frame+toggle)', 'this.rotCur=this.landRot();', 2),
    ('landVisW 有效宽(旋转=1280/k)', 'returnMath.round(1280*1280/import_cc5.view.getVisibleSize().width)', 1),
    ('root 旋转角度', 'rn.angle=rot?-90:0', 1),
    ('root 旋转缩放系数', 'constk=rot?visW/1280:1', 1),
    ('root 缩放接管(退出恢复 fitS)', 'constsc=rot?k:Math.min(1,visW/720)', 1),
    ('Theme 旋转态同步', 'landState.rotated=rot', 1),
    ('遮罩旋转视口加宽', 'if(landState.rotated)returnlandState.effW+80;', 1),
    ('applyRootTransform 调用两处(def+frame)', 'applyRootTransform()', 2),
    ('uib 旋转态跳过挂载', 'mgReport("uib",{skip:"rotated"})', 1),
    ('切换钮 🔄 图标创建', '"\\u{1F504}",C.btnSoft,C.ink,()=>this.onLandToggle(),44', 1),
    ('旋转成功 Toast', '\\u5DF2\\u65CB\\u8F6C\\u5230\\u6A2A\\u5C4F', 1),
    ('手动选择存档键', 'flip_land_v1', 1),
    ('存档脏值丢弃', 'lp.on===0||lp.on===1', 1),
    ('切换重排三件套(toggle+resize)', 'this.reflowSlots();this.applyLandFrame();this.rebuildProgList()', 2),
    ('摆位框架四处(def/startLevel/resize/toggle)', 'applyLandFrame()', 4),
    ('横屏判定阈值(自动)', 'view.getVisibleSize().width>LAND_MIN_W', 1),
    ('isLand 静态判定(自动兜底)', 'staticisLand()', 1),
    ('卡阵槽位生成器', 'functionlandSlots(', 1),
    ('槽位词图交替', 'kind:k%2===0?"word":"pic"', 1),
    ('缩放自适应+封顶', 'Math.min(LAND_ZOOM_CAP,availW/needW,budgetH/needH)', 1),
    ('卡区横屏摆位', 'this.zone.setPosition(LAND_ZONE_X,LAND_ZONE_Y,0)', 1),
    ('卡区竖屏复位', 'this.zone.setPosition(0,0,0)', 1),
    ('副题/横幅横屏对齐卡区', 'this.subLab.node.setPosition(LAND_ZONE_X,496,0)', 1),
    ('左栏列位', 'constcolX=-(W2/2-LAND_COL_HW)', 1),
    ('角标横屏贴右缘', 'this.verLabN.setPosition(W2/2-70,-605,0)', 1),
    ('切换钮横屏贴左缘', 'this.landBtn.setPosition(-(W2/2-88),-605,0)', 1),
    ('切换钮竖屏复位(ctor+frame)', 'this.landBtn.setPosition(-255,-605,0)', 2),
    ('进度栏横屏左移(有效宽)', 'box.setPosition(-(this.landVisW()/2-LAND_COL_HW),0,0)', 1),
    ('进度栏横屏恒舒适档(旧形态清零)', 'constsmall=this.landCur||n<=3', 0),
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
    ('v143 isPC 微信平台判定', 'plat2==="windows"||plat2==="mac"', 1),
    ('v143 isPC H5 UA 判定', 'Android|iPhone|iPad|iPod|Mobile', 1),
    ('v143 pcCur 构造缓存', '_FlipDemo.isPC()', 1),
    ('v143 旋转仅手机(!pcCur 门)', 'returnthis.landEff()&&!this.pcCur&&', 1),
    ('v143 LAND_ROT_MAX 回装', 'LAND_ROT_MAX=1280', 1),
    ('v143 root 旋转角度', 'rn.angle=rot?-90:0', 1),
    ('v143 root 旋转缩放', 'constk=rot?visW/1280:1', 1),
    ('v143 Theme.landState 同步', 'landState.rotated=rot', 1),
    ('v143 maskW 旋转分支', 'if(landState.rotated)returnlandState.effW+80;', 1),
    ('v143 uib 旋转守卫', 'skip:"rotated"', 1),
    ('v143 旋转 Toast', '\\u5DF2\\u65CB\\u8F6C\\u5230\\u6A2A\\u5C4F', 1),
    ('v143 侧栏判定旋转短路', 'if(this.rotCur)returntrue;', 1),
    ('v142 LAND_SIDE_MIN', 'LAND_SIDE_MIN=1500', 1),
    ('v142 槽位参数三参', 'functionlandSlots(n,availW,budgetH)', 1),
    ('v142 紧凑/侧栏参数两处', 'side?830:580', 2),
    ('v142 舒适档侧栏条件', 'constsmall=this.landSide()||n<=3', 1),
    ('v142 旋转态有效宽两处', 'consteffW=this.rotCur?Math.round(1280*1280/visW):visW', 2),
    ('v142 side=旋转或宽窗两处', 'constside=this.rotCur||visW>LAND_SIDE_MIN', 2),
    ('v141 宽屏无条件横屏', 'if(_FlipDemo.isLand())returntrue;', 1),
    ('v141 wx.onWindowResize 直挂', 'onWindowResize(()=>this.onViewportResize())', 1),
    ('v141 轮询兜底注册', 'setInterval(', 2),
    ('v141 轮询尺寸对比', 'w!==this.lastVw||h!==this.lastVh', 1),
    ('v141 轮询重排触发', 'this.lastVw=w;this.lastVh=h;', 1),
    ('v141 宽屏点按钮提示', '\\u5BBD\\u5C4F\\u5DF2\\u81EA\\u52A8\\u6A2A\\u5C4F', 1),
]
RE_CHECKS = [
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
