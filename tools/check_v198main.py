# -*- coding: utf-8 -*-
r"""v198 产物断言(词图书释义步+iOS 息屏后台续读——用户「读完英文单词要阅
读英文释义, 然后再阅读例句」+「要能支持息屏后, 后台阅读」+「用语料库」):
①服务器配套(ruci v1.0.0.502, 服务器侧已部署): POST /mgapi/wordbook/defs
  (corpus_senses 第一义项 def_en ≤400/批)+atlas_audio variant 放行 "def"+
  deploy/gen_def_audio.py edge-tts 批量(JennyNeural -10%, 6363 词挂机);
②游戏端: WordBook 释义展示行+播放链 uk→def→enc(无释义/未铺音频自动跳步)
  +defs 批量拉取本地缓存 mg_wb_defs_v1 负缓存;
③iOS 壳原生播放队列: NATIVE 桥检测+词单 wbTrackUrls 交壳 AVPlayer
  (UIBackgroundModes=audio 息屏续读)+__wbEvt 事件回推(词边界/状态/定时
  到点/前台 sync)+墙钟定时双态一致; H5/微信回落 JS 链前台;
④零回退: v197 全锚(入口双形态/词池口径/EPUB 布局配图/滑块定时)+
  v196/v194/v193/v189/v176+词表 7614+enc 全量。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --charset=utf8 --outfile=temp/probe_v198.js,
      再 python tools/check_v198main.py"""
import io
import json
import sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')

fails = 0


def chk(name, ok, detail=''):
    global fails
    mark = 'PASS' if ok else 'FAIL'
    if not ok:
        fails += 1
    print(f'{mark}  {name}' + (f'  {detail}' if detail and not ok else ''))


d = json.load(io.open('assets/resources/data/sight_words.json', encoding='utf-8'))
allw = {}
for lv in d['levels']:
    for w in lv['words']:
        allw[w['w']] = w
chk('词表总量 7614 不动', d['total'] == 7614 and len(allw) == 7614)
chk('词表 enc 全量', all('enc' in w and 'enc_cn' in w for w in allw.values()))

fd = io.open('assets/scripts/game/FlipDemo.ts', encoding='utf-8').read()
wb = io.open('assets/scripts/game/WordBook.ts', encoding='utf-8').read()
api = io.open('assets/scripts/api/mgapi.ts', encoding='utf-8').read()
fs_ = io.open('assets/scripts/game/FruitSlice.ts', encoding='utf-8').read()

# ---- v198 释义步 ----
chk('MG_VER=198', 'const MG_VER = 198;' in fd and 'const MG_VER = 197;' not in fd)
chk('MG_VER_SLICE=198', 'const MG_VER_SLICE = 198;' in fs_)
chk('defUrl 直链', "export function defUrl(art: string): string {" in api
    and "'/atlas/audio/def/def-' + art.toLowerCase() + '.mp3?v=79'" in api)
chk('wordbookDefs 端点封装', "export function wordbookDefs(words: string[]): Promise<any> {" in api
    and "'/mgapi/wordbook/defs'" in api)
chk('wbTrackUrls 轨道组', 'export function wbTrackUrls(' in api
    and "location.origin" in api)
chk('释义缓存键', "const DEFS_KEY = 'mg_wb_defs_v1';" in wb)
chk('释义批量拉取+负缓存', 'async function ensureDefs(' in wb
    and 'i += 400' in wb and "defs[w] = '';" in wb)
chk('播放链 uk→def→enc', 'loadAudio(audioUrl(w.au)' in wb
    and 'function playDef(' in wb and 'loadAudio(defUrl(w.art)' in wb
    and 'function playEnc(' in wb)
chk('无释义跳步', 'if (!playing || !hasDef(w)) { after(300, adv); return; }' in wb)
chk('释义行渲染', 'defLab.string = defs[w.w]' in wb and 'defLab.node!.active = hasDef(w)' in wb)
chk('释义重听', 'function replayDef(' in wb)
chk('预热含释义', 'if (hasDef(nw)) loadAudio(defUrl(nw.art)' in wb)
chk('开池等释义再开声', 'void ensureDefs().then(' in wb)
chk('3s 释义总闸', 'new Promise(res => setTimeout(res, 3000))' in wb)

# ---- v198 原生桥(息屏后台) ----
chk('NATIVE 桥检测', 'const NATIVE = typeof window' in wb
    and 'messageHandlers.wbPlay' in wb)
chk('桥发送 nsend', 'function nsend(obj: any): void {' in wb)
chk('壳事件入口', 'function onNativeEvt(' in wb
    and "(window as any).__wbEvt = onNativeEvt;" in wb)
chk('词边界同步', "o.type === 'word'" in wb)
chk('状态同步', "o.type === 'state'" in wb)
chk('前台回同步', "o.type === 'sync'" in wb)
chk('壳 done 处理(定时到点/停止)', "o.type === 'done'" in wb
    and "nativeLoaded = false;" in wb)
chk('load 词单交壳', "cmd: 'load'," in wb and 'wbTrackUrls(w.au, w.art, hasDef(w), !!w.enc)' in wb)
chk('resume/goto/pause/timer/stop 全_cmd', all(
    c in wb for c in ["cmd: 'resume'", "cmd: 'goto'", "cmd: 'pause'",
                      "cmd: 'timer'", "cmd: 'stop'"]))
chk('墙钟定时(双态一致)', 'let deadline = 0;' in wb
    and 'function remainSecs(' in wb)
chk('关页停壳队列', "if (NATIVE && nativeLoaded) nsend({ cmd: 'stop' });" in wb)
chk('打点带 native 旗标', 'native: NATIVE' in wb)

# ---- v197 零回退 ----
chk('import openWordBook', "import { openWordBook } from './WordBook';" in fd)
chk('竖屏 ♫ 符号位(-100,575)', 'this.wbSym.setPosition(-100, 575, 0);' in fd)
chk('侧栏词书钮成对', 'this.wbBtn.setPosition(this.gestBtn.active ? g.colX + 97 : g.colX, gey, 0);' in fd)
chk('词池=词积分>0', 'pool = all.filter(w => (scores[w.w] || 0) > 0);' in wb)
chk('定时键+位置键', 'mg_wb_timer_v1' in wb and 'mg_wb_pos_v1' in wb)
chk('90 分钟上限', 'const MAX_MIN = 90;' in wb)
chk('滑块步进 5+坐标反演', 'Math.round(ratio * MAX_MIN / 5) * 5' in wb
    and 'Math.cos(r)' in wb)
chk('15s 看门狗', 'watchdog = setTimeout(adv, 15000);' in wb)
chk('图 512 变体', 'sightImgUrl(w.art, 512)' in wb)
chk('空池引导页', 'function buildEmpty(' in wb)
chk('EPUB 布局标题+定时面板', '词图书 · 朗读' in wb and '定时关闭' in wb)
chk('入口闸预留(会员权益)', '会员权益预留' in fd)
chk('v196 体感对齐零回退', 'this.gestSym.setScale(0.75, 0.75, 1);' in fd)
th = io.open('assets/scripts/game/Theme.ts', encoding='utf-8').read()
fc = io.open('assets/scripts/game/FlipCard.ts', encoding='utf-8').read()
chk('v193 sfxRemote/v189 cardsNow/v176 dispWord 零回退', 'sfxRemote' in th
    and 'cardsNow' in th and 'DISPLAY_CAPS' in fc and 'dispWord' in fd)

# ---- esbuild 探针(utf8 口径) ----
try:
    s = io.open('temp/probe_v198.js', encoding='utf-8', errors='replace').read()
    chk('探针含桥锚', 'wbPlay' in s and 'wordbook/defs' in s)
    chk('探针含中文串', '定时关闭' in s and '词图书 · 朗读' in s)
    chk('探针体积无骤缩(utf8 口径)', len(s) > 1600000, f'len={len(s)}')
except OSError:
    chk('探针存在(先跑 esbuild)', False)

print('----')
if fails:
    print(f'FAILED: {fails}')
    sys.exit(1)
print('ALL GREEN')
