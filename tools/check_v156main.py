# -*- coding: utf-8 -*-
"""v156 产物断言(微信同步登录: 排行榜底行「微信同步」入口, 微信端出码/
H5 端 DOM 输码, 含 v155 词表扩容/v154 WebKit 图链修复/v153 符号全套零回退):
①MG_VER 156(旧 155 清零——155 已被收编的词表扩容占用);
②mgapi syncCode/syncRedeem 定义与调用; ③同步面板元素(标题/说明/取码/
DOM 输入行/刷新后提示)与埋点; ④键位守卫 this.sync; ⑤v155 词表/v154
nativeImageLoad/v153 符号/v151 verLab 零回退。
(esbuild 规整: 引号变双/空格全剥/中文转 \\u、cc→import_ccN)
用法: 先 esbuild FlipDemo.ts --bundle --external:cc 出 temp/probe_v156.js,
      python tools/check_v156main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v156.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


def count_re(s):
    return len(re.findall(s, flat))


def u(s):
    return ''.join('\\u%04X' % ord(ch) if ord(ch) > 127 else ch for ch in s)


checks = [
    ('MG_VER 156', 'MG_VER=156;', 1),
    ('旧 MG_VER 155 清零', 'MG_VER=155', 0),
    ('v155 词表 total 1782', '"total":1782', 1),
    ('v155 MAX_LEVEL 1782', 'MAX_LEVEL=1782', 1),
    ('syncCode 定义', 'functionsyncCode()', 1),
    ('syncRedeem 定义', 'functionsyncRedeem(', 1),
    ('syncCode 调用(取码)', 'syncCode().then', 1),
    ('syncRedeem 调用(核销)', 'syncRedeem(code).then', 1),
    ('核销清账号缓存', 'setStorageSync(ACC_KEY,"")', 1),
    ('同步面板标题', u('微信同步'), 4),          # 标题+底行按钮+两端说明文案
    ('微信端说明 App/网页版', u('手机App/电脑网页版打开英语争霸'), 1),
    ('微信端说明路径', u('好友排行→微信同步→输入此码'), 1),
    ('H5 端说明过关入口', u('过关点'), 1),
    ('H5 端说明输码', u('把显示的同步码输到下面,点「同步登录」'), 1),
    ('同步码大字占位', u('……",64,C.goldDark,true'), 1),
    ('有效期提示', u('10分钟内有效'), 1),
    ('重新取码按钮', u('重新取码'), 2),          # 按钮+提示文案
    ('DOM 输入框 placeholder', u('输入同步码'), 1),
    ('DOM 同步按钮', u('同步登录'), 3),          # 按钮文字+说明文案+失败复位
    ('DOM 复位按钮文字', u('同步中…'), 1),
    ('成功 Toast', u('同步成功,即将刷新'), 1),
    ('失败 Toast', u('同步码无效或已过期'), 1),
    ('核销成功埋点', 'sync_redeem_ok', 1),
    ('核销失败埋点', 'sync_redeem_fail', 1),
    ('取码失败埋点', 'sync_code_fail', 1),
    ('同步面板遮罩节点', 'uiNode("sync")', 1),
    ('键盘守卫含 this.sync', '||this.sync)return', 1),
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
