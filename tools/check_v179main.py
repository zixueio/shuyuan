# -*- coding: utf-8 -*-
r"""v179 产物断言(红钮真源换关级通关记录 flip_lv_v1+老玩家种子迁移):
①MG_VER 179(旧 178 清零);
②lvDone 字段/加载/种子迁移(LV_KEY flip_lv_v1, 缺失且 prog>1 时 learns>0
  或 newDone 种子, 迁移在 startInit NEW_SET 填充后);
③通关瞬间 markLvCleared(与 markNewCleared 同 revMode 守卫);
④红钮条件 !lvDone.has(lv)(旧 learns===0 红钮条件清零);
⑤零回退: 补课路由(v177)/通关瞬间记已补(v178)/v176 dispWord/v175 SHRINK。
坑(v176/v178 教训复现): esbuild CJK 字符串重编码为大写 \uXXXX hex; 产物
  字符串双引号; 同作用域同名 const 可能被改名——锚点别带 const 前缀。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v179.js, 再 python tools/check_v179main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v179.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    # 版本号
    ('MG_VER 179', 'MG_VER=179;', 1),
    ('旧 MG_VER 178 清零', 'MG_VER=178', 0),
    # lvDone 存档与迁移
    ('LV_KEY 常量', '"flip_lv_v1"', 1),
    ('lvDone 加载', 'constlvdSaved=loadLocal(LV_KEY)', 1),
    ('种子迁移条件 prog>1', '}elseif(this.prog>1){', 1),
    ('种子 learns>0 或 newDone', 'if(this.levelLearns(l)>0||this.newDone.has(l))this.lvDone.add(l)', 1),
    ('种子落盘', 'saveLocal(LV_KEY,{done:[...this.lvDone]})', 2),
    ('迁移在 startInit(NEW_SET 填充后)', 'if(wd.new===1)NEW_SET.add(i+1)', 1),
    # 通关瞬间双记
    ('通关瞬间 revMode 守卫双记', 'if(!this.revMode){this.markNewCleared(this.level);this.markLvCleared(this.level);}', 1),
    ('markLvCleared 幂等定义', 'if(lv<1||this.lvDone.has(lv))return', 1),
    # 红钮真源
    ('红钮条件 lvDone', 'constunplayed=!this.lvDone.has(lv)', 1),
    ('红钮 baseCol', 'unplayed?C.red:C.btnSoft', 1),
    ('红钮白字', 'unplayed?C.card:C.ink', 1),
    ('屏上关金色优先', 'lv===this.level?C.gold', 1),
    ('旧 learns===0 红钮条件清零', 'learns===0?C.red', 0),
    ('v178 标题「红色=没玩过」保留', '\\u7EA2\\u8272=\\u6CA1\\u73A9\\u8FC7', 1),
    # 补课路由零回退(v177)
    ('补课切下一未补', 'constbf=this.nextBackfill()', 2),
    ('NEW_SET 填充', 'if(wd.new===1)NEW_SET.add(i+1)', 1),
    ('advance 记已补保留', 'this.markNewCleared(this.level)', 3),
    # 零回退
    ('v176 翻卡正面 dispWord', 'constwlab=label(dispWord(word.w),fs,C.en,true);', 1),
    ('v175 新词卡词行 dispWord+SHRINK', 'constwl=label(dispWord(w.w),fs,C.en,true);wl.getComponent(Label).overflow=Label.Overflow.SHRINK;', 1),
    ('v172 层级钉扎', 'this.root.addChild(box);box.setSiblingIndex(this.zone.getSiblingIndex()+1);', 1),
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
