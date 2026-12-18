# -*- coding: utf-8 -*-
"""v155 产物断言(词表三次扩容 1667→1782, 含 v154 WebKit 图链修复/v153 符号
选型/v151 显示收敛全套零回退):
①MG_VER 155(旧 154 清零——154 已被并发会话 7e24a7d WebKit 修复占用);
②MAX_LEVEL 1782(旧 1667 清零); ③词表 total 1782/180 级 + 新词抽查
(语法术语/称谓/短语/变体拼写四类 art 在表); ④新词素材四字段齐
(cn/py/enc/enc_cn 抽查); ⑤v154 nativeImageLoad 五处/v153 四组符号/
v151 verLab/埋点 ver 零回退。
(esbuild 规整: 引号变双/空格全剥/中文转 \\u、cc→import_ccN)
用法: 先 esbuild FlipDemo.ts --bundle --external:cc 出 temp/probe_v155.js,
      python tools/check_v155main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v155.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


checks = [
    ('MG_VER 155', 'MG_VER=155;', 1),
    ('旧 MG_VER 154 清零', 'MG_VER=154', 0),
    ('MAX_LEVEL 1782', 'MAX_LEVEL=1782', 1),
    ('旧 MAX_LEVEL 1667 清零', 'MAX_LEVEL=1667', 0),
    ('词表 total 1782', '"total":1782', 1),
    ('新词 art 语法术语', '"art":"thepresenttense"', 1),
    ('新词 art 短语动词', '"art":"phrasalverb"', 1),
    ('新词 art 称谓', '"art":"granddaughter"', 1),
    ('新词 art 变体拼写', '"art":"hallo"', 1),
    ('新词 art 长短语', '"art":"begoingtodosomething"', 1),
    ('新词 cn 释义', '"cn":"\\u4E00\\u822C\\u73B0\\u5728\\u65F6"', 1),
    ('新词 enc 含词', '"enc":"Youaregreatinthepresenttense', 1),
    ('v154 nativeImageLoad 引用(import+5 调用)', 'nativeImageLoad', 6),
    ('v153 矢量喇叭节点 nwspk', 'nwspk', 1),
    ('v151 翻卡页 verLab 保留', 'label("v"+MG_VER,20,C.ink2,false)', 1),
    ('埋点 ver 字段主线保留', 'ver:MG_VER}', 1),
]
RE_CHECKS = [
    ('⚔ 定版锁死(\\u2694)', r'\\u2694', 1),
    ('✨ 定版锁死(\\u2728)', r'\\u2728', 1),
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
