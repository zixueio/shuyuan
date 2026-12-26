# -*- coding: utf-8 -*-
r"""v178 产物断言(选关红钮语义扩展+通关瞬间记已补):
①MG_VER 178(旧 177 清零);
②红钮新条件: learns===0 一律红(baseCol C.red+白字 C.card), 旧 pendingNew
  局部变量形态清零;
③标题文案「红色=没玩过」(红色=没玩过), 旧「待补新关」
  CJK 串清零;
④通关瞬间 markNewCleared(this.level) 恰 3 处(通关瞬间 revMode 守卫 1+
  advance 末关 1+advance 正常 1), 幂等定义 1 处;
⑤补课路由零回退(backfillMode/backfillReturn/nextBackfill/NEW_SET 填充);
⑥零回退: v176 dispWord 翻卡正面/v175 新词卡 SHRINK/v172 层级钉扎。
坑(v176 教训复现): esbuild CJK 字符串重编码为大写 \uXXXX hex; 产物字符串
  双引号; 单参箭头带括号; 同作用域同名 const 可能被改名——锚点别带 const 前缀。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v178.js, 再 python tools/check_v178main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v178.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    # 版本号
    ('MG_VER 178', 'MG_VER=178;', 1),
    ('旧 MG_VER 177 清零', 'MG_VER=177', 0),
    # 红钮语义扩展
    ('红钮 baseCol learns===0 红', 'learns===0?C.red:C.btnSoft', 1),
    ('红钮白字 learns===0', 'learns===0?C.card:C.ink', 1),
    ('屏上关金色优先', 'lv===this.level?C.gold', 1),
    ('旧 pendingNew 形态清零', 'constpendingNew=this.isNewLv(lv)&&!this.newDone.has(lv)', 0),
    ('旧 chipCol !pendingNew 清零', 'tier>0&&!pendingNew', 0),
    # 标题文案
    ('标题「红色=没玩过」', '\\u7EA2\\u8272=\\u6CA1\\u73A9\\u8FC7', 1),
    ('旧文案「待补新关」清零', '\\u5F85\\u8865\\u65B0\\u5173', 0),
    # 通关瞬间记已补
    ('通关瞬间 revMode 守卫记已补', 'if(!this.revMode)this.markNewCleared(this.level)', 1),
    ('markNewCleared 调用总数 3', 'this.markNewCleared(this.level)', 3),
    ('markNewCleared 幂等定义', 'if(!this.isNewLv(lv)||this.newDone.has(lv))return', 1),
    # 补课路由零回退(v177)
    ('补课补完回返回点', 'this.backfillMode=false', 1),
    ('补课切下一未补', 'constbf=this.nextBackfill()', 2),
    ('NEW_SET 填充', 'if(wd.new===1)NEW_SET.add(i+1)', 1),
    ('newDone 存档加载', 'this.newDone.add(Math.floor(x))', 1),
    # 零回退
    ('v176 翻卡正面 dispWord', 'constwlab=label(dispWord(word.w),fs,C.en,true);', 1),
    ('v175 新词卡词行 dispWord+SHRINK', 'constwl=label(dispWord(w.w),fs,C.en,true);wl.getComponent(Label).overflow=Label.Overflow.SHRINK;', 1),
    ('v172 层级钉扎', 'this.root.addChild(box);box.setSiblingIndex(this.zone.getSiblingIndex()+1);', 1),
    ('v177 补课通关回返回点', 'this.backfillMode=false', 1),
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
