# -*- coding: utf-8 -*-
r"""v177 产物断言(新增关卡机制=补课路由+选关红钮, 未发版随语料序重排版上):
①FlipWord new 旗标字段声明;
②补课路由锚点: flip_new_v1 存档键/NEW_KEY 载入/NEW_SET 填充(startInit
  词表展平后按 new===1 建集合)/nextBackfill 关序最先且 <prog/markNewCleared
  幂等存档/backfillMode+backfillReturn 补课态;
③advance 三分支: 补课中继续切未补关->补完回返回点->真实进度关通关先抬
  prog 再回头补; 回玩旧关原语义顺序走;
④选关层: 未补新关红钮(红底白字)+标题「红色=待补新关」+已补走绿阶;
⑤零回退锚点: v176 dispWord/v175 SHRINK 限宽盒/v172 层级钉扎/v169 词池/
  v161 门控。
坑(v176 教训复现): esbuild 对源码 CJK 字符串重编码为大写 \uXXXX hex,
  断言串必须写转义形态; 产物字符串一律双引号; 单参箭头带括号 (x)=>;
  同作用域第二个同名 const 可能被改名, 锚点别带 const 前缀。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v177.js
      后 python tools/check_v177main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')


def load_flat(p):
    raw = io.open(p, encoding='utf-8', errors='replace').read()
    code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
    code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
    code = re.sub(r'import_cc\d+\.', '', code)
    return re.sub(r'\s+', '', code)


flat = load_flat('temp/probe_v177.js')
src = io.open('assets/scripts/game/FlipCard.ts', encoding='utf-8').read()

PASS = []


def ok(name, cond, detail=''):
    assert cond, '%s %s' % (name, detail)
    PASS.append(name)
    print('PASS', name)


# ---- ① FlipWord new 旗标(接口字段只在 TS 源, esbuild 产物剥类型) ----
ok('1 flag-field', 'new?: number;' in src)

# ---- ② 补课路由数据层 ----
ok('2 newkey', 'flip_new_v1' in flat)
ok('2b newset-fill', 'new===1' in flat and 'NEW_SET.add' in flat)
ok('2c load-done', re.search(r'flip_new_v1".*?done', flat) is not None
   or re.search(r'loadLocal\(.{0,40}flip_new_v1', flat) is not None)

# ---- ③ advance 三分支 ----
ok('3 backfill-continue', 'backfillMode' in flat and 'backfillReturn' in flat)
# nextBackfill: 关序最先(n>=this.prog 即 break)+未补(!newDone.has)
ok('3b next-bf', 'nextBackfill' in flat and re.search(
    r'nextBackfill[^}]{0,200}>=this\.prog', flat) is not None)
# 真实进度关通关先抬再回头补: atFrontier 分支里 level+=1 与 nextBackfill 相邻
ok('3c frontier-first', re.search(
    r'atFrontier[^;]{0,40};this\.markNewCleared', flat) is not None
   or re.search(r'this\.level\+=1;?if\(.{0,40}this\.prog=this\.level', flat)
   is not None)
# 补完回返回点
ok('3d backfill-done-return', re.search(
    r'backfillMode=false.{0,80}backfillReturn', flat) is not None)

# ---- ④ 选关层红钮 ----
ok('4 red-pending', re.search(
    r'pendingNew\?C\.red', flat) is not None or re.search(
    r'pendingNew\?.{0,12}C\.red', flat) is not None)
ok('4b red-text', re.search(r'pendingNew\?C\.card', flat) is not None)
esc = ''.join('\\u%04X' % ord(c) if ord(c) > 127 else c for c in '红色=待补新关')
ok('4c title-hint', ('红色=待补新关' in flat) or (esc in flat))
ok('4d playlevel-bf', re.search(
    r'playLevel.{0,200}isNewLv\(.{0,20}\)&&!this\.newDone\.has', flat)
   is not None)

# ---- ⑤ 零回退锚点 + 语料序重排数据 ----
ok('5 dispword', 'dispWord' in flat)
ok('5b shrink', 'SHRINK' in flat)
ok('5c ver177', re.search(r'MG_VER=177', flat) is not None)
ok('5d maxlevel', 'MAX_LEVEL=7614' in flat)
ok('5e newflag', '"new":1' in flat, '词表内联 new 旗标')
ok('5f total7614', '"total":7614' in flat)

print('ALL_PASS %d checks' % len(PASS))
