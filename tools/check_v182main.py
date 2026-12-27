# -*- coding: utf-8 -*-
r"""v182 产物断言(红钮真源换词积分遍数, flip_lv_v1/flip_new_v1 机制删除):
①MG_VER 182(旧 181 清零);
②红钮真源=levelLearns(与 ×N 角标同源): 红钮 unplayed=learns===0,
  nextBackfill/playLevel/nPending 三处零遍数口径(红色=「下一关跳没玩过
  的关」完全同一集合);
③v179~v181 通关记录机制清零: flip_lv_v1/flip_new_v1 存档键、lvDone/
  newDone 集合、markLvCleared/markNewCleared/isNewLv 方法全不再出现
  (注释已剥; 词积分按词记+通关自愈+1, 升级链路丢档不再影响红钮);
④零回退: 补课路由骨架(backfillMode/backfillReturn/advance atFrontier 抬
  prog)/红钮视觉/标题/v176 dispWord/v175 SHRINK/v172 钉扎。
坑(v176~v181 教训复现): esbuild CJK 字符串重编码为大写 \uXXXX hex; 产物
  字符串双引号; 同作用域同名 const 可能被改名——锚点别带 const 前缀。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v182.js, 再 python tools/check_v182main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v182.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    # 版本号
    ('MG_VER 182', 'MG_VER=182;', 1),
    ('旧 MG_VER 181 清零', 'MG_VER=181', 0),
    # 红钮真源=词积分遍数(角标同源)
    ('红钮 unplayed=learns===0', 'constunplayed=learns===0;', 1),
    ('nextBackfill 零遍数口径', 'nextBackfill(){for(letl=1;l<this.prog;l++){if(this.levelLearns(l)===0)returnl;}', 1),
    ('playLevel 零遍数进补课链', 'this.backfillMode=this.levelLearns(lv)===0;if(this.backfillMode)this.backfillReturn=this.level;', 1),
    ('nPending 零遍数口径', 'if(this.levelLearns(l)===0)nPending++', 1),
    ('levelLearns 定义保留', 'levelLearns(lv){constn0=Math.max(0,lv-this.cfgWin);', 1),
    ('×N 角标保留', "Math.min(learns,100)", 1),
    # v179~v181 通关记录机制清零
    ('flip_lv_v1 存档键清零', 'flip_lv_v1', 0),
    ('flip_new_v1 存档键清零', 'flip_new_v1', 0),
    ('lvDone 清零', 'lvDone', 0),
    ('newDone 清零', 'newDone', 0),
    ('markLvCleared 清零', 'markLvCleared', 0),
    ('markNewCleared 清零', 'markNewCleared', 0),
    ('isNewLv 清零', 'isNewLv', 0),
    # 零回退: 补课路由骨架
    ('补课切下一未补', 'constbf=this.nextBackfill()', 2),
    ('补完回返回点', 'this.backfillMode=false;this.level=this.backfillReturn;', 1),
    ('advance atFrontier 抬 prog', 'constatFrontier=this.level>=this.prog;', 1),
    ('复习关收尾回 prog', 'if(this.revMode){this.revMode=false;this.level=this.prog;this.startLevel();return;}', 1),
    # 零回退: 红钮视觉
    ('红钮 baseCol', 'unplayed?C.red:C.btnSoft', 1),
    ('红钮白字', 'unplayed?C.card:C.ink', 1),
    ('屏上关金色优先', 'lv===this.level?C.gold', 1),
    ('标题「红色=没玩过」保留', '\\u7EA2\\u8272=\\u6CA1\\u73A9\\u8FC7', 1),
    # 零回退: v176 dispWord / v175 SHRINK / v172 钉扎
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
