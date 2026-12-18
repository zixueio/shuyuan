# -*- coding: utf-8 -*-
"""v157 产物断言(微信登录改扫码/一键: 一键按钮+二维码+轮询切号+同步码
降级兜底, 含 2113 词表/v156 同步码/v154 图链/v153 符号全套零回退):
①MG_VER 157(旧 156 清零——156 已被微信同步码 v156 版占用);
②qrStart/qrPoll/qrConfirm 定义与调用; ③一键按钮/二维码/状态行/确认落地
(scene=L 前缀+lt query); ④v156 同步码兜底保留; ⑤2113 词表/v154
nativeImageLoad(6→7 含 QR)/v153 符号零回退。
(esbuild 规整: 引号变双/空格全剥/中文转 \\u、cc→import_ccN)
用法: 先 esbuild FlipDemo.ts --bundle --external:cc 出 temp/probe_v157.js,
      python tools/check_v157main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v157.js', encoding='utf-8', errors='replace').read()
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
    ('MG_VER 157', 'MG_VER=157;', 1),
    ('旧 MG_VER 156 清零', 'MG_VER=156', 0),
    ('词表 total 2113', '"total":2113', 1),
    ('MAX_LEVEL 2113', 'MAX_LEVEL=2113', 1),
    ('qrStart 定义', 'functionqrStart()', 1),
    ('qrPoll 定义', 'functionqrPoll(', 1),
    ('qrConfirm 定义', 'functionqrConfirm(', 1),
    ('qrStart 调用(出票)', 'qrStart().then', 1),
    ('qrPoll 轮询调用', 'qrPoll(ticket).then', 1),
    ('qrConfirm 确认调用', 'qrConfirm(t).then', 1),
    ('一键按钮', u('微信一键登录'), 1),
    ('一键拉起导航', 'location.href=this.qrOpenlink', 1),
    ('一键态提示', u('点击一键登录,或微信扫码'), 1),
    ('扫码态提示', u('请用微信扫一扫'), 1),
    ('二维码占位', u('生成中…'), 1),
    ('二维码节点', 'uiNode("syncqr")', 1),
    ('二维码 Sprite', 'mountQrSprite(', 2),
    ('轮询函数', 'startQrPoll(', 2),
    ('确认落地 scene 解析', 'decodeURIComponent(q.scene)', 1),
    ('确认落地 L 前缀', 'charAt(0)==="L"', 1),
    ('确认落地 lt query', 'typeofq.lt==="string"', 1),
    ('确认成功提示', u('已确认网页登录'), 1),
    ('确认埋点', 'qr_confirm', 2),
    ('一键埋点', 'qr_tap', 1),
    ('登录成功埋点', 'qr_login_ok', 1),
    ('登录成功提示', u('登录成功,即将刷新'), 1),
    ('过期提示', u('二维码已过期,请重新打开'), 1),
    ('v156 同步码兜底输入', u('或输同步码:'), 1),
    ('v156 syncRedeem 兜底调用', 'syncRedeem(code).then', 1),
    ('出码大字占位', u('……",64,C.goldDark,true'), 1),
    ('重新取码按钮', u('重新取码'), 2),
    ('面板标题', u('微信登录'), 4),
    ('微信端说明 App/网页版', u('手机App/电脑网页版打开英语争霸'), 1),
    ('键盘守卫含 this.sync', '||this.sync)return', 1),
    ('v154 nativeImageLoad(6→7 含 QR)', 'nativeImageLoad', 7),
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
