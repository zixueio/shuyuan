# -*- coding: utf-8 -*-
r"""v175 产物断言(长词溢出修复, 新词卡/收集册 SHRINK 限宽盒):
①MG_VER 175(旧 174 清零), MG_VER_SLICE 170 不动;
②新词卡 showNewWordCard 词行+释义行两处 SHRINK 限宽盒(500 宽, 盒高 1.5 倍
  字号)恰各 1 处;
③收集册 makeMiniCard 词行(120x40)+释义行(120x30)两处 SHRINK 限宽盒;
④旧无盒形态清零: 新词卡词行/释义行、mini 卡词行/释义行不得再有裸
  setPosition 直入树(改盒后带 setContentSize);
⑤v172 层级钉扎/v169 词池/v161 门控零回退。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v175.js, 再 python tools/check_v175main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v175.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)   # esbuild 打包把 cc 具名导入改名, 归一后匹配
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    ('MG_VER 175', 'MG_VER=175;', 1),
    ('旧 MG_VER 174 清零', 'MG_VER=174', 0),
    ('MG_VER_SLICE 170 不动', 'MG_VER_SLICE=170;', 1),
    ('新词卡词行 SHRINK', 'constwl=label(w.w,fs,C.en,true);wl.getComponent(Label).overflow=Label.Overflow.SHRINK;', 1),
    ('新词卡词行 500 宽盒(1.5 倍字号高)', 'wl.getComponent(UITransform).setContentSize(500,Math.round(fs*1.5));', 1),
    ('新词卡释义行 SHRINK', 'constcl=label(w.cn,cfs,C.ink,true);cl.getComponent(Label).overflow=Label.Overflow.SHRINK;', 1),
    ('新词卡释义行 500 宽盒', 'cl.getComponent(UITransform).setContentSize(500,Math.round(cfs*1.5));', 1),
    ('mini 卡词行 SHRINK+120x40 盒', 'wd.getComponent(UITransform).setContentSize(120,40);', 1),
    ('mini 卡释义行 SHRINK+120x30 盒', 'cn.getComponent(UITransform).setContentSize(120,30);', 1),
    ('mini 卡词行 SHRINK', 'constwd=label(w.w,26,C.ink,true);wd.getComponent(Label).overflow=Label.Overflow.SHRINK;', 1),
    ('mini 卡释义行 SHRINK', 'constcn=label(w.cn,20,C.ink2);cn.getComponent(Label).overflow=Label.Overflow.SHRINK;', 1),
    ('v172 层级钉扎零回退', 'this.root.addChild(box);box.setSiblingIndex(this.zone.getSiblingIndex()+1);', 1),
    ('v169 词池复习口径零回退', 'constpool=before.length?before:this.curWin', 1),
    ('v161 门控零回退', 'this.pickBtn.active=this.prog>=2&&!this.landCur', 2),
]
fails = 0
for name, pat, want in checks:
    got = count(pat)
    mark = 'PASS' if got == want else 'FAIL'
    if got != want:
        fails += 1
    print(f'{mark}  {name}: got={got} want={want}')
print('FAILS=' + str(fails))
sys.exit(1 if fails else 0)
