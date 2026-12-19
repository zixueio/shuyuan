# -*- coding: utf-8 -*-
r"""v161 产物断言(修侧栏档旧裸符号选关钮复显=iOS 横屏首卡右上角浮钮,
含 v159/v160 侧栏胶囊双钮全套零回退):
①MG_VER 161(旧 160 清零——160 已随 v159b/iOS build 9 上船);
②pickBtn 门控两处(登录跳关+startLevel)改 prog>=2&&!landCur——侧栏档
  不再点亮 28px ◁ 裸符号(旧 !landNarrow 口径只排窄横屏, 侧栏档进关后
  把 v159 已隐藏的裸符号复显在构造旧位 (-250,575)=旋转横屏下首卡右上
  角漂浮残影);
③旧门控形态清零: pickBtn.active=!this.landNarrow 与
  pickBtn.active=this.prog>=2&&!this.landNarrow;
④竖屏两处(prog>=2 裸口径)保留=竖屏行为零变化;
⑤v159/v160 侧栏胶囊双钮(placeSideBtns/progColGeom/列中心±97)零回退;
⑥词表 1782 现役包/埋点 ver 字段/⚔✨ 定版零回退。
(esbuild 规整: 引号变双/空格全剥/中文转 \u、cc→import_ccN)
用法: 先 npx esbuild FlipDemo.ts --bundle --external:cc 出 temp/probe_v161.js,
      python tools/check_v161main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v161.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 161', 'MG_VER=161;', 1),
    ('旧 MG_VER 160 清零', 'MG_VER=160', 0),
    ('v161 门控1 登录跳关(prog>=2&&!landCur)',
     'this.pickBtn.active=this.prog>=2&&!this.landCur;', 2),
    ('旧门控形态 裸 landNarrow 清零', 'pickBtn.active=!this.landNarrow()', 0),
    ('旧门控形态 &&!landNarrow 清零', 'pickBtn.active=this.prog>=2&&!this.landNarrow()', 0),
    ('竖屏两处 prog>=2 裸口径保留', 'this.pickBtn.active=this.prog>=2;', 2),
    ('v159 sidePick 胶囊列中心-97', 'this.sidePick.setPosition(g.colX-97,byy,0)', 1),
    ('v159 sideLand 胶囊列中心+97', 'this.sideLand.setPosition(g.colX+97,byy,0)', 1),
    ('v159 placeSideBtns 补摆(rebuildProgList)', 'this.placeSideBtns(n);', 1),
    ('v159 progColGeom 定义', 'progColGeom(n){', 1),
    ('v159 侧栏分支胶囊显隐门控', 'this.sidePick.active=this.prog>=2;', 1),
    ('v159b 底缘钳 -570', 'Math.max(g.botY-46-48,-570)', 1),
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
print('V161_CHECK', 'ALL_PASS' if not bad else 'FAIL_%d' % bad,
      '(%d checks)' % (len(checks) + len(RE_CHECKS)))
sys.exit(1 if bad else 0)
