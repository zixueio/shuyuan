# -*- coding: utf-8 -*-
"""v125 产物断言(esbuild 规整+先剥注释再计数, 头注释历史词不干扰):
①🛑 本局成绩卡补胜方奖杯(v123 结算卡同款, 领先方 true/平局 false)——
  奖杯 label/坐标各 2 处(score+result) ②MG_VER_BATTLE=125 旧 124 清零
③v124 只统计本局(存档符号代码层清零) ④v121 整卡单一朝向零回退"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v125.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


checks = [
    ('MG_VER_BATTLE 125', 'MG_VER_BATTLE=125;', 1),
    ('旧 MG_VER_BATTLE 124 清零', 'MG_VER_BATTLE=124', 0),
    ('REC_KEY 代码层清零', 'REC_KEY', 0),
    ('battle_record_v1 清零', 'battle_record_v1', 0),
    ('BattleRecord 清零', 'BattleRecord', 0),
    ('loadRecord 清零', 'loadRecord', 0),
    ('recordBattle 清零', 'recordBattle', 0),
    ('saveLocal 清零', 'saveLocal', 0),
    ('showScorePanel 定义+调用', 'showScorePanel', 2),
    ('buildScoreCard 定义+两调用', 'buildScoreCard', 3),
    ('score 卡 上卡 flipped', 'this.buildScoreCard(ov,270,true)', 1),
    ('score 卡 下卡正立', 'this.buildScoreCard(ov,-270,false)', 1),
    ('本局成绩题号三元', 'this.round>0?"\\u672C\\u5C40\\u6210\\u7EE9\\xB7\\u7B2C"+this.round+"\\u9898":"\\u672C\\u5C40\\u6210\\u7EE9"', 1),
    ('score 卡 zone 玩家1 胜旗标(新)', 'zone(-1,"\\u73A9\\u5BB61",this.p1,C.math,this.p1>this.p2)', 1),
    ('score 卡 zone 玩家2 胜旗标(新)', 'zone(1,"\\u73A9\\u5BB62",this.p2,C.en,this.p2>this.p1)', 1),
    ('score 卡 zone 旧签名清零', 'zone(-1,"\\u73A9\\u5BB61",this.p1,C.math)', 0),
    ('result 卡 zone 玩家1 胜旗标', 'zone(-1,"\\u73A9\\u5BB61",this.p1,C.math,!draw&&this.p1>this.p2)', 1),
    ('result 卡 zone 玩家2 胜旗标', 'zone(1,"\\u73A9\\u5BB62",this.p2,C.en,!draw&&this.p2>this.p1)', 1),
    ('历史文案清零: 对战战绩', '"\\u5BF9\\u6218\\u6218\\u7EE9"', 0),
    ('历史文案清零: 总场次', '\\u603B\\u573A\\u6B21', 0),
    ('历史文案清零: 累计', '\\u7D2F\\u8BA1', 0),
    ('历史文案清零: 最近战绩', '\\u6700\\u8FD1\\u6218\\u7EE9', 0),
    ('整卡翻转 2 处(score+result)', 'if(flipped)card.angle=180;', 2),
    ('卡内分区倒置已拆(清零)', 'if(side===1)holder.angle=180', 0),
    ('比分渲染 2 处(score+result)', 'String(v),64,zc,true', 2),
    ('胜方奖杯 label 2 处(score+result)', '"\\u{1F3C6}",46,C.gold,true', 2),
    ('胜方奖杯坐标 2 处', 'setPosition(72,-16,0)', 2),
    ('if(won) 块 2 处', 'if(won){', 2),
    ('score 卡双按钮 -160', 'setPosition(-128,-160,0)', 2),
    ('再来一局 2 处(score+result)', '"\\u{1F501}\\u518D\\u6765\\u4E00\\u5C40"', 2),
    ('挑战下一关 2 处', '"\\u25B6\\u6311\\u6218\\u4E0B\\u4E00\\u5173"', 2),
    ('v119 next() 拆层序列保留',
     'this.recOv=null;if(this.onNext){try{this.onNext();}catch(e){this.showErr(e);}}', 1),
]

ok_all = True
for name, pat, want in checks:
    n = count(pat)
    ok = n == want
    ok_all = ok_all and ok
    print(('PASS ' if ok else 'FAIL ') + name + '(实数=%d)' % n)
sys.exit(0 if ok_all else 1)
