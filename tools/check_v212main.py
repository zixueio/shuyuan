# -*- coding: utf-8 -*-
"""v212 源码级断言: 游戏配置室改版配套——词文本覆盖开屏补丁链全锚。

用法: python tools/check_v212main.py  (仓库根跑)
"""
import io
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FD = os.path.join(ROOT, 'assets', 'scripts', 'game', 'FlipDemo.ts')
WT = os.path.join(ROOT, 'assets', 'scripts', 'game', 'WordText.ts')
MG = os.path.join(ROOT, 'assets', 'scripts', 'api', 'mgapi.ts')

N = 0


def read(p):
    with io.open(p, 'r', encoding='utf-8') as f:
        return f.read()


def ok(cond, msg):
    global N
    N += 1
    if not cond:
        print('FAIL ' + msg)
        sys.exit(1)
    print('ok  ' + msg)


fd = read(FD)
wt = read(WT)
mg = read(MG)

# 1 版本指针
ok('const MG_VER = 212;' in fd, 'MG_VER 212')

# 2 mgapi: wordText 拉取 + ART_AV 表 + 三路音频 URL 走 avQ
ok('export function wordText()' in mg, 'mgapi.wordText 导出')
ok("req('GET', '/mgapi/wordtext', undefined)" in mg, 'wordtext GET 端点')
ok('const ART_AV' in mg and 'export function setArtAv' in mg,
   'ART_AV 表+setArtAv')
ok(mg.count('avQ(art, 78)') == 3,
   'audioUrlZh/encUrl/encZhUrl 三处走 avQ(78 兜底), 实际 %d' % mg.count('avQ(art, 78)'))
ok("'/atlas/audio/zh/cn-' + art.toLowerCase() + '.mp3'\n        + avQ(art, 78)" in mg,
   'audioUrlZh 拼接形态')

# 3 WordText: 原地补丁+av 落表
ok('export function applyWordText' in wt, 'applyWordText 导出')
ok("import { SIGHT_WORDS } from './WordData'" in wt, '补丁目标=内联词表')
ok('setArtAv(av)' in wt, 'av 落 setArtAv')
ok("typeof o.cn === 'string'" in wt and "typeof o.enc === 'string'" in wt
   and "typeof o.enc_cn === 'string'" in wt, '三字段 string 类型守卫')
ok("av[wd.art.toLowerCase()] = o.av" in wt, 'av 按 art 小写落表')

# 4 FlipDemo: 开屏门双条件+缓存先行+空覆盖同步清
ok('import { applyWordText } from \'./WordText\'' in fd, 'WordText 导入')
ok('wordText' in fd.split("from '../api/mgapi'")[0], 'wordText 进 mgapi 导入')
ok('setArtAv' in fd.split("from '../api/mgapi'")[0], 'setArtAv 进 mgapi 导入')
ok("const OT_KEY = 'mg_wordtext_v1'" in fd, '覆盖缓存键')
ok("if (!cfgOk || !otOk) { this.loadingProg(0.2); return; }" in fd,
   '开屏门 cfgOk+otOk 双条件')
ok("const cachedOt = loadLocal(OT_KEY);" in fd
   and "applyWordText(cachedOt)" in fd, '缓存先行补丁')
ok('saveLocal(OT_KEY, r.words);   // 空覆盖也存' in fd,
   '空覆盖同步清缓存(服务端全回基线后本地不残留)')
ok('setTimeout(otGo, 1500)' in fd, '1.5s 超时门(离线不卡启动)')

# 5 回归锚: v209~v211 关键特性没被碰掉
ok('WB_NATIVE' in fd, 'v211 听书 iOS 门控仍在')
ok('wordbookDefs' in mg, 'v198 词图书释义批量端点仍在')
ok('sfxUrl' in mg, 'v193 sfx 远端兜底仍在')
ok('iconUrl' in mg, 'v209 图标直链仍在')

print('CHECK_V212_PASS %d' % N)
