# -*- coding: utf-8 -*-
r"""v172 产物断言(单词进度条层级钉扎):
①MG_VER 172(旧 171 清零), MG_VER_SLICE 170 不动;
②rebuildProgList 建盒后钉层级: setSiblingIndex(zone.getSiblingIndex()+1)
  恰 1 处, 且仍在 root.addChild(box) 之后(顺序敏感);
③复习弹窗/新词门卡两条受害链的关键调用点原样保留(零回退):
  showReviewChoice 末尾 root.addChild(ov)、showNewWordCard 末尾 root.addChild;
④v169 词池复习口径/v161 门控/v159 placeSideBtns 零回退。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v172.js, 再 python tools/check_v172main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v172.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 172', 'MG_VER=172;', 1),
    ('旧 MG_VER 171 清零', 'MG_VER=171', 0),
    ('MG_VER_SLICE 170 不动', 'MG_VER_SLICE=170;', 1),
    ('层级钉扎恰 1 处', 'this.root.addChild(box);box.setSiblingIndex(this.zone.getSiblingIndex()+1);', 1),
    ('旧无钉扎 addChild(box) 裸插入清零', 'this.root.addChild(box);this.progList=box', 0),
    ('复习弹窗末尾入树保留', 'this.revDlg=ov;this.root.addChild(ov)', 1),
    ('新词门卡节点保留(钉扎后仍全屏遮罩盖进度行)', 'uiNode("nwcard")', 1),
    ('空词窗早退守卫保留(弹窗期绝不建盒)', 'if(!this.curWin.length||this.landNarrow()){return', 1),
    ('v169 词池复习口径零回退', 'constpool=before.length?before:this.curWin', 1),
    ('v161 门控零回退(getProgress+startLevel 两处)', 'this.pickBtn.active=this.prog>=2&&!this.landCur', 2),
    ('v159 placeSideBtns 零回退', 'placeSideBtns(n=Math.max(this.curWin.length,2))', 1),
]
fails = 0
for name, pat, want in checks:
    got = count(pat) if not pat.startswith('re:') else count_re(pat[2:])
    mark = 'PASS' if got == want else 'FAIL'
    if got != want:
        fails += 1
    print(f'{mark}  {name}: got={got} want={want}')
print('FAILS=' + str(fails))
sys.exit(1 if fails else 0)
