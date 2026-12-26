# -*- coding: utf-8 -*-
r"""v180 产物断言(分包 flipart 同步服务器现行图 + lvDone 改绑单词):
①MG_VER 180(旧 179 清零);
②lvDone 类型/读写全链绑单词: markLvCleared 存 allWords[lv-1].w, 红钮判定
  lvDone.has(词名), 种子迁移按词名, 存档加载只认 string;
③旧关号形态清零(markLvCleared 内 lvDone.add(lv) / lvDone.has(lv) 数字版);
④红钮条件 !lvWord || !lvDone.has(lvWord.w)(旧 !lvDone.has(lv) 数字版清零);
⑤种子迁移: learns>0 或 newDone → 词名;
⑥零回退: 补课路由(v177)/通关瞬间双记 revMode 守卫(v178/179)/v176 dispWord/
  v175 SHRINK/v172 钉扎。
坑(v176/v178/v179 教训复现): esbuild CJK 字符串重编码为大写 \uXXXX hex;
  产物字符串双引号; 同作用域同名 const 可能被改名——锚点别带 const 前缀。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v180b.js, 再 python tools/check_v180main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v180b.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
code = re.sub(r'import_cc\d+\.', '', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    # 版本号
    ('MG_VER 180', 'MG_VER=180;', 1),
    ('旧 MG_VER 179 清零', 'MG_VER=179', 0),
    # lvDone 绑单词全链
    ('lvDone 类型 Set(esbuild 剥泛型/private)', 'lvDone=newSet();', 1),
    ('markLvCleared 存词名', 'constw=this.allWords[lv-1];if(!w||this.lvDone.has(w.w))return;this.lvDone.add(w.w);saveLocal(LV_KEY,{done:[...this.lvDone]})', 1),
    ('红钮判定词名', 'constlvWord=this.allWords[lv-1];constunplayed=!lvWord||!this.lvDone.has(lvWord.w)', 1),
    ('种子迁移按词名', 'if(this.levelLearns(l)>0||this.newDone.has(l)){constw=this.allWords[l-1];if(w)this.lvDone.add(w.w);}', 1),
    ('存档加载只认 string', 'if(typeofx==="string"&&x)this.lvDone.add(x)', 1),
    ('LV_KEY 注释锚 flip_lv_v1', '"flip_lv_v1"', 1),
    # 旧关号形态清零
    ('旧 markLvCleared add(lv) 清零', 'this.lvDone.add(lv)', 0),
    ('旧红钮 has(lv) 数字版清零', 'constunplayed=!this.lvDone.has(lv)', 0),
    ('旧加载只认 number 清零', 'if(typeofx===\'number\')this.newDone.add', 0),
    # 通关瞬间双记(v178/179)
    ('通关瞬间 revMode 守卫双记', 'if(!this.revMode){this.markNewCleared(this.level);this.markLvCleared(this.level);}', 1),
    ('markNewCleared 幂等定义', 'if(!this.isNewLv(lv)||this.newDone.has(lv))return', 1),
    # 补课路由零回退(v177)
    ('补课切下一未补', 'constbf=this.nextBackfill()', 2),
    ('NEW_SET 填充', 'if(wd.new===1)NEW_SET.add(i+1)', 1),
    ('advance 记已补保留', 'this.markNewCleared(this.level)', 3),
    # 红钮视觉
    ('红钮 baseCol', 'unplayed?C.red:C.btnSoft', 1),
    ('红钮白字', 'unplayed?C.card:C.ink', 1),
    ('屏上关金色优先', 'lv===this.level?C.gold', 1),
    ('v178 标题「红色=没玩过」保留', '\\u7EA2\\u8272=\\u6CA1\\u73A9\\u8FC7', 1),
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
