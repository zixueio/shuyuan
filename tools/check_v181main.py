# -*- coding: utf-8 -*-
r"""v181 产物断言(红钮误红修复 + 补课路由扩全量没玩过关):
①MG_VER 181(旧 180 清零);
②红钮误红修复: v179 老存档(关号形态)加载时换算词名+落盘升级——
  elseif(typeofx==="number") 分支 / numMigrated 落盘; string 分支保留;
③补课路由扩展: nextBackfill 扫 1..prog-1 第一个 lvDone 没玩过关(旧
  NEW_SET 遍历清零); playLevel 点进没玩过关进补课链(旧 isNewLv 判定
  清零); 选关层 nPending 同口径(旧 newDone 计数清零);
④零回退: v180 lvDone 绑单词全链/v179 种子迁移/v178 通关瞬间双记 revMode
  守卫/v177 补课路由骨架/v176 dispWord/v175 SHRINK/v172 钉扎。
坑(v176/v178/v179/v180 教训复现): esbuild CJK 字符串重编码为大写 \uXXXX
  hex; 产物字符串双引号; 同作用域同名 const 可能被改名——锚点别带 const
  前缀。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v181.js, 再 python tools/check_v181main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v181.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    # 版本号
    ('MG_VER 181', 'MG_VER=181;', 1),
    ('旧 MG_VER 180 清零', 'MG_VER=180', 0),
    # 红钮误红修复: v179 关号存档换算词名
    ('v179 关号分支换算词名', 'elseif(typeofx==="number"){constw=this.allWords[Math.floor(x)-1];if(w){this.lvDone.add(w.w);numMigrated=true;}}', 1),
    ('换算后落盘升级存档', 'if(numMigrated)saveLocal(LV_KEY,{done:[...this.lvDone]})', 1),
    ('string 分支保留', 'if(typeofx==="string"&&x)this.lvDone.add(x)', 1),
    # 补课路由扩展: nextBackfill 全量没玩过关
    ('nextBackfill 扫 1..prog-1 lvDone', 'for(letl=1;l<this.prog;l++){constw=this.allWords[l-1];if(w&&!this.lvDone.has(w.w))returnl;}', 1),
    ('旧 NEW_SET 遍历路由清零', 'for(constnofNEW_SET){', 0),
    ('playLevel 没玩过关进补课链', 'constw=this.allWords[lv-1];this.backfillMode=!!w&&!this.lvDone.has(w.w);if(this.backfillMode)this.backfillReturn=this.level;', 1),
    ('旧 playLevel isNewLv 判定清零', 'this.backfillMode=this.isNewLv(lv)&&!this.newDone.has(lv)', 0),
    ('选关层 nPending lvDone 口径', 'if(w&&!this.lvDone.has(w.w))nPending++', 1),
    ('旧 nPending newDone 口径清零', 'if(!this.newDone.has(n))nPending++', 0),
    # 零回退: v180 lvDone 绑单词全链
    ('lvDone 类型 Set', 'lvDone=newSet();', 1),
    ('markLvCleared 存词名', 'constw=this.allWords[lv-1];if(!w||this.lvDone.has(w.w))return;this.lvDone.add(w.w);saveLocal(LV_KEY,{done:[...this.lvDone]})', 1),
    ('红钮判定词名', 'constlvWord=this.allWords[lv-1];constunplayed=!lvWord||!this.lvDone.has(lvWord.w)', 1),
    ('v179 种子迁移按词名', 'if(this.levelLearns(l)>0||this.newDone.has(l)){constw=this.allWords[l-1];if(w)this.lvDone.add(w.w);}', 1),
    # 零回退: v178/179 通关瞬间双记
    ('通关瞬间 revMode 守卫双记', 'if(!this.revMode){this.markNewCleared(this.level);this.markLvCleared(this.level);}', 1),
    ('markNewCleared 幂等定义', 'if(!this.isNewLv(lv)||this.newDone.has(lv))return', 1),
    # 零回退: v177 补课路由骨架
    ('补课切下一未补', 'constbf=this.nextBackfill()', 2),
    ('补完回返回点', 'this.backfillMode=false;this.level=this.backfillReturn;', 1),
    ('NEW_SET 填充保留', 'if(wd.new===1)NEW_SET.add(i+1)', 1),
    ('advance 记已补保留', 'this.markNewCleared(this.level)', 3),
    # 零回退: 红钮视觉
    ('红钮 baseCol', 'unplayed?C.red:C.btnSoft', 1),
    ('红钮白字', 'unplayed?C.card:C.ink', 1),
    ('屏上关金色优先', 'lv===this.level?C.gold', 1),
    ('v178 标题「红色=没玩过」保留', '\\u7EA2\\u8272=\\u6CA1\\u73A9\\u8FC7', 1),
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
