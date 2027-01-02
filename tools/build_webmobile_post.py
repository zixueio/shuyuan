# -*- coding: utf-8 -*-
"""web-mobile 构建后处理(英语争霸 iOS App 用, build_webmobile_config.json 之后跑):

1) index.html: 标题改「英语争霸」+ viewport-fit=cover(刘海屏安全区) +
   去掉 cc_exact_fit_screen 属性(实证 WKWebView 下该路径有坑; settings.json
   的 screen.exactFitScreen 保持构建原值 true 不动——Edge 402x874 实测
   true/false 渲染完全一致, 米黄上下边带是游戏自身背景色非留白, 引擎
   view 在真实浏览器里 rect=全屏/vis=588x1280 与微信端同款 FIXED_HEIGHT)。
2) 可选 --game: 同步到 ruciapp/YYBattle/Game(iOS App 内置包, 见
   C:/Users/23569/PycharmProjects/ruciapp, Mac 侧经 tar/scp 再 xcodebuild)。

教训存档(2026-12-16 四轮实证): WKWebView 里 Cocos 引擎按「加载时的窗口
尺寸」做视口适配, SwiftUI 安全区先收窄后扩全会让引擎卡旧变换(GameDiv
内联尺寸停在最初心跳)——修法=App 侧等 webview 到最终全屏尺寸才 load
(App.swift updateUIView didLoad 门), 加载完补发 resize 保险; 游戏侧
零特判。曾误改 exactFitScreen=false 导致 App 内画布缩成一角, 已回滚。
"""
import glob
import json
import os
import shutil
import sys

BUILD = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                     'build', 'web-mobile')
GAME = r'C:\Users\23569\PycharmProjects\ruciapp\YYBattle\Game'


def main():
    do_game = '--game' in sys.argv

    # 1) settings.json: exactFitScreen 回归构建原值 true(2026-12-16 曾误设
    #    false, App 内画布缩成一角; Edge 实证两者渲染一致, 微信同款全屏)
    sp = glob.glob(os.path.join(BUILD, 'src', 'settings.*.json'))[0]
    d = json.load(open(sp, encoding='utf-8'))
    d.setdefault('screen', {})['exactFitScreen'] = True
    json.dump(d, open(sp, 'w', encoding='utf-8'), ensure_ascii=False,
              separators=(',', ':'))
    print('settings exactFitScreen ->', d['screen']['exactFitScreen'])

    # 2) index.html 补丁
    ip = os.path.join(BUILD, 'index.html')
    s = open(ip, encoding='utf-8').read()
    s = s.replace(' cc_exact_fit_screen="true"', '')
    s = s.replace('<title>Cocos Creator | 英语争霸</title>', '<title>英语争霸</title>')
    s = s.replace('minimal-ui=true"/>', 'minimal-ui=true,viewport-fit=cover"/>')
    open(ip, 'w', encoding='utf-8', newline='\n').write(s)
    ok = ('exact_fit' not in s) and ('viewport-fit' in s) and ('英语争霸' in s)
    print('index.html patch', 'OK' if ok else 'FAIL')

    # 3) v162 体感素材(wasm+模型, GestureCtl 同源加载)拷进构建产物:
    #    浏览器 /app/gesture/ 与 App 内置包 Game/gesture/ 同一份零 CORS
    gest_src = os.path.join(os.path.dirname(os.path.abspath(__file__)),
                            'gesture_assets')
    gest_dst = os.path.join(BUILD, 'gesture')
    if os.path.isdir(gest_src):
        if os.path.exists(gest_dst):
            shutil.rmtree(gest_dst)
        shutil.copytree(gest_src, gest_dst)
        n = len(os.listdir(gest_dst))
        ok = ok and n >= 4
        print('gesture assets ->', gest_dst, '(%d files)' % n)

    # 4) v213 音效固化: 主包 audio/sfx/ 6 枚(mgapi.sfxRaw 平台原生直连,
    #    零网络/零分包/零 bundle 注册依赖; 与 assets/cards/sfx 同源)。
    #    少于 6 枚判 FAIL 防哑包上线(用户「音效必须固化」2027-01-02)
    sfx_src = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
                           'assets', 'cards', 'sfx')
    sfx_dst = os.path.join(BUILD, 'audio', 'sfx')
    if os.path.isdir(sfx_src):
        if os.path.exists(sfx_dst):
            shutil.rmtree(sfx_dst)
        os.makedirs(sfx_dst)
        for f in os.listdir(sfx_src):
            if f.lower().endswith(('.wav', '.mp3')):
                shutil.copy2(os.path.join(sfx_src, f), os.path.join(sfx_dst, f))
        files = [f for f in os.listdir(sfx_dst) if f.lower().endswith(('.wav', '.mp3'))]
        ok = ok and len(files) >= 6
        print('audio/sfx ->', sfx_dst, '(%d files)' % len(files))

    # 4) 同步 App 内置包
    if do_game:
        if os.path.exists(GAME):
            shutil.rmtree(GAME)
        shutil.copytree(BUILD, GAME)
        print('game synced ->', GAME)

    print('WEB_POST_OK' if ok else 'WEB_POST_FAIL')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
