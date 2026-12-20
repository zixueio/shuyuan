# -*- coding: utf-8 -*-
r"""v170 产物断言(切水果结算右钮改「▷ 玩下一关」):
①MG_VER 170/MG_VER_SLICE 170(旧 169 双清零);
②FruitSlice 双回调: constructor(root,onExit,onNext,words,levelNo)+
  exit(next=false) 单出口分流(onNext 进位/onExit 纯返回);
③结算右钮「▷ 玩下一关」(v163 定版 ▷ 符号)=exit(true); ✕ 关闭纯返回;
④FlipDemo onNext 回调=⚔ 对战退出同款(battleOpen=false+hideEncourageCard
  +advance 下一关);
⑤v169 词池复习口径/手势三形态/v161 门控零回退。
用法: 先 npx esbuild FlipDemo.ts --bundle --external:cc 出 temp/probe_v170.js,
      python tools/check_v170main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v170.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 170', 'MG_VER=170;', 1),
    ('MG_VER_SLICE 170', 'MG_VER_SLICE=170;', 1),
    ('旧 MG_VER 169 双清零', 'MG_VER=169', 0),
    ('旧 MG_VER_SLICE 169 清零', 'MG_VER_SLICE=169', 0),
    ('FruitSlice 双回调构造', 'constructor(root,onExit,onNext,words,levelNo)', 1),
    ('exit 单出口分流', 'exit(next=false)', 1),
    ('onNext 分流进位', 'if(next&&this.onNext)this.onNext();elseif(this.onExit)this.onExit()', 1),
    ('结算右钮「▷ 玩下一关」',
     'button(card,210,76,"\\u25B7\\u73A9\\u4E0B\\u4E00\\u5173",C.green,C.card,()=>this.exit(true),28)', 1),
    ('旧「返 回」钮清零', 'button(card,210,76,"\\u8FD4\\u56DE"', 0),
    ('✕ 关闭纯返回保留(cc 前缀弹性)', '.TOUCH_END,()=>this.exit())', 1),
    ('hideEncourageCard+advance 序列(对战退出+水果 onNext+既有第三处)', 'this.hideEncourageCard();this.advance();', 3),
    ('v169 词池复习口径保留', 'constbefore=before.length?before:this.curWin', 0),
    ('v169 before 词池保留', 'this.allWords.slice(0,sIdx)', 1),
    ('🥷 入口保留(U+1F977 astral 转义)', 'label("\\u{1F977}",glFs,C.ink,true)', 1),
    ('v161 门控保留(prog>=2&&!landCur)', 'this.pickBtn.active=this.prog>=2&&!this.landCur;', 2),
    ('手势 setMode 接线两处', 'GestureCtl.get().setMode(this.gestMode())', 2),
    ('MAX_LEVEL 1782 现役包', 'MAX_LEVEL=1782', 1),
    ('埋点 ver 字段主线保留', 'ver:MG_VER}', 1),
    ('切水果埋点 ver 保留', 'ver:MG_VER_SLICE', 2),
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
print('V170_CHECK', 'ALL_PASS' if not bad else 'FAIL_%d' % bad,
      '(%d checks)' % (len(checks) + len(RE_CHECKS)))
sys.exit(1 if bad else 0)
