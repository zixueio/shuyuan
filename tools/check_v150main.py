# -*- coding: utf-8 -*-
"""v150 产物断言(侧栏右列进度卡顶对齐卡阵, 含 v149 全套零回退):(横屏侧栏左列分行放大+右列柱状进度, 含 v148 全套零回退):
①MG_VER 149 ②关卡信息拆两行: levelNode(40px 粗体行1)+subLab 行2(30px,
350 宽 SHRINK @(lx,478))——左列净宽 360 盒永不碰卡; subtitle 拆 Head/Tail,
竖屏组合串不受影响 ③右列柱状行: makeWordRow side 分支 380x76 板/词 30px/
义 20px/竖向学习柱 14x56 自底向上填充/×N 数字移除; rebuildProgList 侧栏
不缩放盒+行距 84+盒中心 340 ④竖屏(v148)/窄横屏(v145)零回退。
(esbuild 规整: 引号变双/空格全剥/中文转 \\u、cc→import_ccN)"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v150.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 150', 'MG_VER=150;', 1),
    ('旧 MG_VER 149 清零', 'MG_VER=149', 0),
    ('v149 levelNode 成员(构造+摆位3+两隐+startLevel=7)', 'this.levelNode', 7),
    ('v149 levelNode 构造(40px 粗体)', 'label("",40,C.ink,true)', 1),
    ('v149 侧栏行1 摆位', 'this.levelNode.setPosition(lx,525,0)', 1),
    
    ('v149 行2 字号 30', 'this.subLab.fontSize=30', 1),
    ('v149 行2 摆位', 'this.subLab.node.setPosition(lx,478,0)', 1),
    ('v149 行2 350 盒', 'setContentSize(350,40)', 1),
    ('v149 旧行2 盒清零', 'setContentSize(460,40)', 0),
    ('v149 旧行2 摆位清零', 'this.subLab.node.setPosition(lx,515,0)', 0),
    ('v149 subtitleHead', 'subtitleHead(win){', 1),
    ('v149 subtitleTail', 'subtitleTail(win){', 1),
    ('v149 startLevel 分流', 'this.landSide()?this.subtitleTail(win):this.subtitle(win)', 1),
    ('v149 Head 写 levelNode', '.string=this.subtitleHead(win)', 1),
    ('v149 柱状行板 380x76', 'setContentSize(380,76)', 1),
    ('v149 柱状行词 30px', 'label(w.w,30,C.en,true)', 1),
    ('v149 柱状行义 20px', 'label(w.cn||\"\",20,C.ink2)', 1),
    ('v149 竖柱底板', 'setPosition(165,0,0)', 1),
    ('v149 填充底对齐', 'setPosition(165,-(bh-fh)/2,0)', 1),
    ('v149 填充圆角钳制', 'Math.min(bw,fh)/2', 1),
    ('v149 ×N 数字移除', "'×'+v+'/100'", 0),
    ('v149 makeWordRow side 参数', 'makeWordRow(w,side=false)', 1),
    ('v149 右列不缩放盒(旧 sc 清零)', 'box.setScale(sc,sc,1)', 0),
    ('v149 右列行板', 'setContentSize(380,560)', 1),
    ('v149 右列行距 84', '(n-1)/2*84-i*84', 1),
    ('v150 旧固定中心 340 清零', 'box.setPosition(colX,340,0)', 0),
    ('v150 顶对齐卡顶式', 'constcardsTopY=(n===1?200:420)*this.zoom', 1),
    ('v150 盒中心=卡顶-半高', 'box.setPosition(colX,cardsTopY-listH/2,0)', 1),
    ('v150 列表总高式', 'constlistH=(n-1)*84+76', 1),
    ('v149 旧行距 64 清零', '(n-1)/2*64-i*64', 0),
    ('v148 竖屏副题位零回退', 'this.subLab.node.setPosition(-266,515,0)', 1),
    ('v148 竖屏字号恢复 28', 'this.subLab.fontSize=28', 1),
    ('v148 ↻ 收紧位零回退', 'this.landBtn.setPosition(-200,575,0)', 1),
    ('v147 侧栏档 ↩ 零回退', 'this.pickBtn.setPosition(lx+16,575,0)', 1),
    ('v147 侧栏阈值零回退', 'LAND_SIDE_MIN=1600', 1),
    ('v128 nwReplay 零回退', 'nwReplay', 5),
    ('v127 键位分支零回退', 'if(d===1||d===2){', 1),
]
RE_CHECKS = [
    ('v149 行1 锚点左(import_ccN 免漂移)', r'levelNode.getComponent\(import_cc\d+\.UITransform\).anchorX=0', 1),
    ('battleOpen 门控零回退', r'battleOpen', 6),
    ('摆位框架四调用', r'applyLandFrame\(\)', 4),
    ('placeLevelBtns 调用', r'placeLevelBtns\(\)', 4),
    ('v145 旧全隐形态清零', r'active=!this\.landCur', 0),
    ('loadRowArt 调用 2+定义 1', r'loadRowArt\(', 3),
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
