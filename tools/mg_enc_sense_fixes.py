# -*- coding: utf-8 -*-
"""
v185 鼓励句与新卡释义对齐(用户「语音朗读和显示不一致; 鼓励句用的不是本关
新词的释义, 例如 Ms 用的是微软, Ms 的主要含义应该是女士」)。

v183/v184 改了卡面 cn 义(图证直觉义), 但 enc/enc_cn 与其音频还是语料库旧
义(ms=微软/john=厕所/server=服务员/punch=潘趣酒/ass=骂人话/surrey=马车/
closer=收尾人/sooner=拓荒者...)。本轮:
①29 词 enc+enc_cn 按新卡义重写(同鼓励腔: 冠军/星星/关卡比喻+感叹号);
②mgapi.ts 音频 URL 缓存穿透: encUrl/encZhUrl ?v=77→?v=78, audioUrlZh
  补 ?v=78(v77 先例: 换内容不换名必须 bump 否则设备命中旧 mp3 缓存);
③MG_VER 184→185 + MG_VER_SLICE 184→185;
④生成 deploy/corpus_audio_regen.json(1383 词 cn 全量重生成 TTS 输入+
  29 词 enc/enczh), 供服务器 runner 重出 mp3(见 ruci deploy/
  gen_corpus_audio_regen.py)。

enc 音色: en-US-JennyNeural(rate -10%)/中文 zh-CN-XiaoxiaoNeural, 与存量
一致。幂等可重跑。改词表后重跑: python tools/gen_word_data.py
"""
import io
import json
import re

ROOT = r'C:/Users/23569/PycharmProjects/shuyuan'
RUCI = r'C:/Users/23569/PycharmProjects/ruci'

# 29 词鼓励句重写(英文句, 中文翻译) —— 义与新卡 cn 对齐
ENC_FIXES = {
'john': ("John is here to cheer — you spelled your way to another win!",
         "约翰来给你加油——你又拼着单词赢下一关！"),
'peter': ("Peter tips his hat — you just aced this level like a champ!",
          "彼得向你脱帽——你像冠军一样轻松拿下这一关！"),
'tony': ("Tony gives you a big thumbs-up — what a champion-level win!",
         "托尼给你点赞——这场胜利太有冠军水准！"),
'mike': ("Mike waves hello — you showed up and conquered this level!",
         "迈克挥手问好——你出场就把这一关拿下！"),
'harry': ("Harry waves his wand — even magic bows to your word power!",
          "哈利挥挥魔杖——连魔法都佩服你的单词力量！"),
'jimmy': ("Jimmy grins from ear to ear — you just unlocked a star level!",
          "吉米笑得合不拢嘴——你刚解锁了一个星级关卡！"),
'oliver': ("Oliver claps out loud — another word level conquered by you!",
           "奥利弗大声鼓掌——又一个单词关卡被你攻克！"),
'ms': ("Ms Brilliant — that's you, the shining queen of this level!",
       "聪明女士——说的就是你，这关闪闪发光的女王！"),
'dec': ("December is here and your win is the brightest gift of all!",
        "十二月到啦——你的胜利是最闪亮的礼物！"),
'un': ("The UN of word champions just welcomed its newest star — you!",
       "单词冠军联合国刚迎来最新一颗星——就是你！"),
'san': ("San Francisco sunshine can't outshine your brilliant win today!",
        "圣弗朗西斯科的阳光也盖不过你今天精彩的胜利！"),
'sept': ("September leaves turn gold — and your win is pure gold too!",
         "九月的叶子变金黄——你的胜利也是纯金的！"),
'hong': ("From Hong Kong's skyline to your screen — your word power travels far!",
         "从香港的天际线到你的屏幕——你的单词力量跨越千里！"),
'ulster': ("From Ulster's green hills to your screen — your word map keeps growing!",
           "从阿尔斯特的青山到你的屏幕——你的单词地图越画越大！"),
'surrey': ("From Surrey's rolling hills to your screen — word champs travel far!",
           "从萨里郡的起伏山丘到你的屏幕——单词冠军走遍千里！"),
'charlie': ("Charlie says your name belongs on the champion board tonight!",
            "查理说今晚你的名字就该登上冠军榜！"),
'morgan': ("Morgan salutes you — every word bowed to your brain today!",
           "摩根向你敬礼——今天每个单词都向你的大脑鞠躬！"),
'jack': ("Jack climbed the beanstalk — you climbed straight to the top of this level!",
         "杰克爬上通天豆茎——你直接登上了这一关的顶端！"),
'frank': ("Frank says it straight: you are this level's word champion!",
          "弗兰克直说了：你就是这一关的单词冠军！"),
'ruth': ("Ruth smiles from ear to ear — another star lands on your crown!",
         "露丝笑得合不拢嘴——又一颗星落到你的王冠上！"),
'ken': ("Ken cheers from the stands — you nailed that word like a star!",
        "肯在看台上为你欢呼——你像明星一样拿下了那个词！"),
'charlotte': ("Charlotte claps for you — this win fits you like a crown!",
              "夏洛特为你鼓掌——这场胜利像王冠一样属于你！"),
'morris': ("Morris claps to the beat — you lead the word parade to victory!",
           "莫里斯打着拍子鼓掌——你领着单词队伍走向胜利！"),
'server': ("Your brain is a super server — it stores wins and never slows down!",
           "你的大脑是超级服务器——只存胜利，从不减速！"),
'punch': ("You punch through every level like a boxing star — one, two, win!",
          "你像拳击明星一样过关——一、二，胜利！"),
'ass': ("The little ass kicks up its heels — nothing can stop your winning streak!",
        "小驴欢快地踢着蹄子——谁也挡不住你的连胜！"),
'closer': ("Step by step you get closer to the top — and today you made it!",
           "一步一步你离顶端越来越近——今天你做到了！"),
'sooner': ("The sooner you start, the sooner you win — and you just did!",
           "越早开始越早赢——你刚刚就做到了！"),
'iv': ("Level IV done — you are four stars brighter than yesterday!",
       "第四关拿下——你比昨天又亮了四颗星！"),
}


def apply_json(path):
    d = json.load(open(path, encoding='utf-8'))
    hit = []

    def walk(o):
        if isinstance(o, dict):
            w = o.get('w')
            if w in ENC_FIXES:
                enc, enc_cn = ENC_FIXES[w]
                o['enc'] = enc
                o['enc_cn'] = enc_cn
                hit.append(w)
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    walk(d)
    json.dump(d, open(path, 'w', encoding='utf-8'), ensure_ascii=False)
    return hit


def patch_mgapi():
    path = ROOT + '/assets/scripts/api/mgapi.ts'
    src = io.open(path, encoding='utf-8').read()
    n1 = src.count(".mp3?v=77")
    src = src.replace(".mp3?v=77", ".mp3?v=78")
    old_zh = "return BASE_URL + '/atlas/audio/zh/cn-' + art.toLowerCase() + '.mp3';"
    new_zh = ("return BASE_URL + '/atlas/audio/zh/cn-' + art.toLowerCase() "
              "+ '.mp3?v=78';")
    n2 = src.count(old_zh)
    src = src.replace(old_zh, new_zh)
    io.open(path, 'w', encoding='utf-8', newline='\n').write(src)
    return n1, n2


def bump_ver():
    out = []
    for path, old, new, note in [
        (ROOT + '/assets/scripts/game/FlipDemo.ts',
         'const MG_VER = 184;', 'const MG_VER = 185;',
         'v185=鼓励句对齐新卡义(29 词 enc 重写)+音频缓存穿透 ?v=78'),
        (ROOT + '/assets/scripts/game/FruitSlice.ts',
         'const MG_VER_SLICE = 184;', 'const MG_VER_SLICE = 185;',
         'v185=跟随主包音频缓存穿透'),
    ]:
        src = io.open(path, encoding='utf-8').read()
        assert old in src, old + ' not in ' + path
        src = src.replace(old, new)
        io.open(path, 'w', encoding='utf-8', newline='\n').write(src)
        out.append(new.split(';')[0])
    return out


def build_regen_json():
    """服务器音频重生成输入: 1383 词 cn 全量 + 29 词 enc/enczh。
    写到 ruci deploy/(scp-only), 与 corpus_game_assets.json 同构。"""
    nw = json.load(open(ROOT + '/tools/new_words_corpus.json',
                        encoding='utf-8'))
    regen = []
    for w in nw:
        regen.append({
            'w': w['w'], 'art': w['art'], 'au': w['au'],
            'cn': w['cn'], 'enc': w['enc'], 'enc_cn': w['enc_cn'],
            'au_new': 0,
        })
    out = RUCI + '/deploy/corpus_audio_regen.json'
    json.dump(regen, open(out, 'w', encoding='utf-8'),
              ensure_ascii=False)
    return out, len(regen)


def main():
    h1 = apply_json(ROOT + '/assets/resources/data/sight_words.json')
    h2 = apply_json(ROOT + '/tools/new_words_corpus.json')
    print('enc rewritten: sight=%d corpus=%d' % (len(h1), len(h2)))
    n1, n2 = patch_mgapi()
    print('mgapi busters: ?v=78 x%d, audioUrlZh patched %d' % (n1, n2))
    print('ver:', '; '.join(bump_ver()))
    p, n = build_regen_json()
    print('regen json ->', p, n)

    d = json.load(open(ROOT + '/assets/resources/data/sight_words.json',
                       encoding='utf-8'))
    allw = {}
    for lv in d['levels']:
        for w in lv['words']:
            allw[w['w']] = w
    fails = 0
    for w, (enc, enc_cn) in ENC_FIXES.items():
        ok = allw[w]['enc'] == enc and allw[w]['enc_cn'] == enc_cn
        if not ok:
            fails += 1
            print('FAIL enc', w)
    print('enc anchors:', 'ALL PASS' if not fails else '%d FAIL' % fails)
    ms = allw['ms']
    print('ms card=%s | enc=%s' % (ms['cn'], ms['enc'][:50]))
    assert '女士' in ms['cn'] and 'MS company' not in ms['enc']


if __name__ == '__main__':
    main()
