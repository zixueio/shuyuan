# -*- coding: utf-8 -*-
"""v154 产物断言(图片链 WebKit 修复, 含 v153 符号选型零回退):
①Cache.ts 新增 nativeImageLoad(原生 Image onload 后宽高真值, 绕开
loadRemote factory 链 WebKit 0 尺寸 ImageAsset=「远:空数据」);
②五处 H5 图分支全部换接 nativeImageLoad(卡面/词行小图/单词卡=main 包,
对战=battle 包, Theme.loadSprite=theme 包), 旧 loadRemote<ImageAsset>
图调清零(音频 loadRemote 保留);
③MG_VER 154(并入未提交 v153: ◁ 返回选关/⟲ 再玩一次/MG_VER_BATTLE 128);
④verLab 角标与埋点 ver 字段保留。
esbuild 规整: 引号变双/空格全剥/非 ASCII 转 \\uXXXX"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')


def load(p):
    raw = io.open(p, encoding='utf-8', errors='replace').read()
    c = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
    c = re.sub(r'(^|[^:])//[^\n]*', r'\1', c)
    return re.sub(r'\s+', '', c)


main = load('temp/probe_v154.js')
battle = load('temp/probe_v154_battle.js')
theme = load('temp/probe_v154_theme.js')

checks = [
    ('MG_VER 154', 'MG_VER=154;', 1, main),
    ('旧 MG_VER 153 清零', 'MG_VER=153', 0, main),
    ('MG_VER_BATTLE 128', 'MG_VER_BATTLE=128;', 1, main),
    ('main 旧 loadRemote<ImageAsset> 图调清零', 'loadRemote<ImageAsset>', 0, main),
    ('v153 ◁ 返回选关保留', '\\u25C1', 1, main),
    ('v153 ⟲ 再玩一次保留×2', '\\u27F2', 2, main),
    ('翻卡页 verLab 保留', 'label("v"+MG_VER,20,C.ink2,false)', 1, main),
    ('verLab 摆位保留', 'verLab.setPosition(250,-605,0)', 1, main),
    ('埋点 ver 主线保留', 'ver:MG_VER}', 1, main),
    ('battle 旧 loadRemote<ImageAsset> 清零', 'loadRemote<ImageAsset>', 0, battle),
    ('battle MG_VER_BATTLE 128', 'MG_VER_BATTLE=128;', 1, battle),
]
RE_CHECKS = [
    ('nativeImageLoad 定义(esbuild 防撞改名)', r'functionnativeImageLoad\d*\(', 1, main),
    ('main 接原生链×5+定义(卡面+词行小图+单词卡+头像+battle 并包)', r'nativeImageLoad\d*\(sightImgUrl\(art,384\)|nativeImageLoad\d*\(url,', 6, main),
    ('battle 接原生链', r'nativeImageLoad\d*\(sightImgUrl\(art,384\)', 1, battle),
    ('theme loadSprite 接原生链', r'nativeImageLoad\d*\(url,', 1, theme),
    ('音频 loadRemote 保留(main 含 FlipCard.loadRemoteClip)', r'assetManager\.loadRemote\(url,', 1, main),
    ('theme 音频 loadRemote 保留', r'assetManager\.loadRemote\(url,', 1, theme),
]
ok_all = True
for name, pat, want, src in checks:
    n = src.count(pat)
    ok = n == want
    ok_all = ok_all and ok
    print(('PASS ' if ok else 'FAIL ') + name + '(实数=%d)' % n)
for name, pat, want, src in RE_CHECKS:
    n = len(re.findall(pat, src))
    ok = n == want
    ok_all = ok_all and ok
    print(('PASS ' if ok else 'FAIL ') + name + '(实数=%d)' % n)
sys.exit(0 if ok_all else 1)
