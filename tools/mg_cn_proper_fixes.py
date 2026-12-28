# -*- coding: utf-8 -*-
"""
v183 专有名词中英卡面修复(用户报「小游戏一些单词中文翻译有问题, 比如地名 Ireland
应首字母大写+直接给出地名翻译; 语料库里的翻译不是在这里使用的」)。

根因: v177 语料序重排把 1383 新词的 cn 直接取自 corpus_words.cn(语料库自研释义
=描述式定义), 语料库围栏把专有名词按小写普通词处理, 取了词典生僻义项
(john=厕所俗称/peter=逐渐消失/tony=高档/harry=骚扰/ulster=外套/surrey=马车/
sept=氏族/dec=DEC公司/ms=微软/san=存储网络...)——而 1384 张自画图全按直觉
专有名词义绘制(john/harry/peter/tony=人像, hong=维港天际线, sept=秋叶,
surrey/ulster/ireland=风景), 卡面与图完全脱节; DISPLAY_CAPS 62 词大写表建于
v176(重排之前), 新批次专有名词全部漏掉。

口径(图证决定义项, 逐张拉图核实):
- 图=人像/地名风景 → cn 改直译(爱尔兰/伦敦/大卫...), disp 加大写
- 图=普通词义(smith铁匠/dean院长/jean牛仔裤/grace优雅/ray光线/pat拍/
  nick刻痕/bob浮动/lee字母/miller磨坊主/wright工匠) → 保持语料库 cn 不动
- 字母缩写卡按图取常用义(dec=十二月/sept=九月/ms=女士/un=联合国/
  san=西语地名前缀/hong=香港/jack=杰克/iv=罗马数字IV)
- enc/enc_cn(用户审过的鼓励句)一律不动; py 随新 cn 用 pypinyin 重生成
- DISPLAY_CAPS 补 ~200 词(国家/城市/人名/姓氏/民族/月份缩写/机构缩写)

改词表后重跑: python tools/gen_word_data.py  (WordData.ts 内联数据再生成)
幂等可重跑。
"""
import json
import io
import re
import sys

ROOT = r'C:/Users/23569/PycharmProjects/shuyuan'

# ---------------------------------------------------------------------------
# cn+disp 修复表: word -> (新cn | None=保持不动, 显示形态)
# ---------------------------------------------------------------------------
M = '（男子名）'
F = '（女子名）'
P = '（人名）'
S = '（英文姓氏）'

FIXES = {
    # ---- 国家/地区: 直译国名 ----
    'ireland': ('爱尔兰', 'Ireland'),
    'america': ('美国', 'America'),
    'britain': ('英国', 'Britain'),
    'england': ('英格兰', 'England'),
    'scotland': ('苏格兰', 'Scotland'),
    'wales': ('威尔士', 'Wales'),
    'uk': ('英国（U.K. 简称）', 'UK'),
    'usa': ('美国（U.S.A. 简称）', 'USA'),
    'states': ('美国（the States）', 'States'),
    'france': ('法国', 'France'),
    'germany': ('德国', 'Germany'),
    'italy': ('意大利', 'Italy'),
    'spain': ('西班牙', 'Spain'),
    'japan': ('日本', 'Japan'),
    'india': ('印度', 'India'),
    'china': ('中国', 'China'),
    'russia': ('俄罗斯', 'Russia'),
    'canada': ('加拿大', 'Canada'),
    'poland': ('波兰', 'Poland'),
    'israel': ('以色列', 'Israel'),
    'iraq': ('伊拉克', 'Iraq'),
    'iran': ('伊朗', 'Iran'),
    'egypt': ('埃及', 'Egypt'),
    'australia': ('澳大利亚', 'Australia'),
    'switzerland': ('瑞士', 'Switzerland'),
    'sweden': ('瑞典', 'Sweden'),
    'norway': ('挪威', 'Norway'),
    'hungary': ('匈牙利', 'Hungary'),
    'holland': ('荷兰', 'Holland'),
    'greece': ('希腊', 'Greece'),
    'brazil': ('巴西', 'Brazil'),
    'mexico': ('墨西哥', 'Mexico'),
    'korea': ('韩国', 'Korea'),
    'vietnam': ('越南', 'Vietnam'),
    'pakistan': ('巴基斯坦', 'Pakistan'),
    'kuwait': ('科威特', 'Kuwait'),
    'jordan': ('约旦（国名）', 'Jordan'),
    'ussr': ('苏联', 'USSR'),
    'soviet': ('苏维埃；苏联的', 'Soviet'),
    'scot': ('苏格兰人', 'Scot'),
    'zealand': ('新西兰（New Zealand）', 'Zealand'),
    'hong': ('香港（Hong Kong）', 'Hong'),
    'san': ('西语地名前缀"圣"', 'San'),
    'ulster': ('阿尔斯特（北爱尔兰地区）', 'Ulster'),
    'atlantic': ('大西洋', 'Atlantic'),
    'pacific': ('太平洋', 'Pacific'),
    'thames': ('泰晤士河', 'Thames'),

    # ---- 城市/地区 ----
    'london': ('伦敦', 'London'),
    'paris': ('巴黎', 'Paris'),
    'rome': ('罗马', 'Rome'),
    'berlin': ('柏林', 'Berlin'),
    'moscow': ('莫斯科', 'Moscow'),
    'washington': ('华盛顿', 'Washington'),
    'oxford': ('牛津', 'Oxford'),
    'cambridge': ('剑桥', 'Cambridge'),
    'york': ('约克', 'York'),
    'edinburgh': ('爱丁堡', 'Edinburgh'),
    'glasgow': ('格拉斯哥', 'Glasgow'),
    'liverpool': ('利物浦', 'Liverpool'),
    'manchester': ('曼彻斯特', 'Manchester'),
    'birmingham': ('伯明翰', 'Birmingham'),
    'leeds': ('利兹', 'Leeds'),
    'belfast': ('贝尔法斯特', 'Belfast'),
    'bristol': ('布里斯托', 'Bristol'),
    'newcastle': ('纽卡斯尔', 'Newcastle'),
    'nottingham': ('诺丁汉', 'Nottingham'),
    'sheffield': ('谢菲尔德', 'Sheffield'),
    'middlesbrough': ('米德尔斯堡', 'Middlesbrough'),
    'darlington': ('达灵顿', 'Darlington'),
    'swindon': ('斯温登', 'Swindon'),
    'leicester': ('莱斯特', 'Leicester'),
    'norwich': ('诺里奇', 'Norwich'),
    'brighton': ('布莱顿', 'Brighton'),
    'dublin': ('都柏林', 'Dublin'),
    'brussels': ('布鲁塞尔', 'Brussels'),
    'cardiff': ('加的夫', 'Cardiff'),
    'cleveland': ('克利夫兰', 'Cleveland'),
    'california': ('加利福尼亚州', 'California'),
    'kent': ('肯特郡', 'Kent'),
    'essex': ('埃塞克斯郡', 'Essex'),
    'sussex': ('苏塞克斯', 'Sussex'),
    'durham': ('达勒姆', 'Durham'),
    'lancashire': ('兰开夏郡', 'Lancashire'),
    'yorkshire': ('约克郡', 'Yorkshire'),
    'oxfordshire': ('牛津郡', 'Oxfordshire'),
    'gloucestershire': ('格洛斯特郡', 'Gloucestershire'),
    'gloucester': ('格洛斯特', 'Gloucester'),
    'surrey': ('萨里郡', 'Surrey'),
    'westminster': ('威斯敏斯特', 'Westminster'),
    'chelsea': ('切尔西', 'Chelsea'),

    # ---- 男子名 ----
    'david': ('大卫' + M, 'David'), 'john': ('约翰' + M, 'John'),
    'james': ('詹姆斯' + M, 'James'), 'richard': ('理查德' + M, 'Richard'),
    'michael': ('迈克尔' + M, 'Michael'), 'charles': ('查尔斯' + M, 'Charles'),
    'william': ('威廉' + M, 'William'), 'robert': ('罗伯特' + M, 'Robert'),
    'henry': ('亨利' + M, 'Henry'), 'thomas': ('托马斯' + M, 'Thomas'),
    'tom': ('汤姆' + M, 'Tom'), 'martin': ('马丁' + M, 'Martin'),
    'ian': ('伊恩' + M, 'Ian'), 'alan': ('艾伦' + M, 'Alan'),
    'tony': ('托尼' + M, 'Tony'), 'stephen': ('斯蒂芬' + M, 'Stephen'),
    'adam': ('亚当' + M, 'Adam'), 'jim': ('吉姆' + M, 'Jim'),
    'joe': ('乔' + M, 'Joe'), 'simon': ('西蒙' + M, 'Simon'),
    'philip': ('菲利普' + M, 'Philip'), 'andrew': ('安德鲁' + M, 'Andrew'),
    'brian': ('布莱恩' + M, 'Brian'), 'chris': ('克里斯' + P, 'Chris'),
    'steve': ('史蒂夫' + M, 'Steve'), 'mike': ('迈克' + M, 'Mike'),
    'harry': ('哈利' + M, 'Harry'), 'patrick': ('帕特里克' + M, 'Patrick'),
    'joseph': ('约瑟夫' + M, 'Joseph'), 'keith': ('基思' + M, 'Keith'),
    'andy': ('安迪' + M, 'Andy'), 'matthew': ('马修' + M, 'Matthew'),
    'alexander': ('亚历山大' + M, 'Alexander'), 'gordon': ('戈登' + M, 'Gordon'),
    'billy': ('比利' + M, 'Billy'), 'owen': ('欧文' + M, 'Owen'),
    'francis': ('弗朗西斯' + M, 'Francis'), 'colin': ('科林' + M, 'Colin'),
    'anthony': ('安东尼' + M, 'Anthony'), 'nicholas': ('尼古拉斯' + M, 'Nicholas'),
    'douglas': ('道格拉斯' + M, 'Douglas'), 'gary': ('加里' + M, 'Gary'),
    'fred': ('弗雷德' + M, 'Fred'), 'louis': ('路易斯' + M, 'Louis'),
    'bernard': ('伯纳德' + M, 'Bernard'), 'hugh': ('休' + M, 'Hugh'),
    'stewart': ('斯图尔特' + M, 'Stewart'), 'kevin': ('凯文' + M, 'Kevin'),
    'christopher': ('克里斯托弗' + M, 'Christopher'),
    'russell': ('拉塞尔' + M, 'Russell'), 'scott': ('斯科特' + M, 'Scott'),
    'ben': ('本' + M, 'Ben'), 'oliver': ('奥利弗' + M, 'Oliver'),
    'peter': ('彼得' + M, 'Peter'), 'paul': ('保罗' + M, 'Paul'),
    'george': ('乔治' + M, 'George'), 'arthur': ('亚瑟' + M, 'Arthur'),
    'albert': ('阿尔伯特' + M, 'Albert'), 'lawrence': ('劳伦斯' + M, 'Lawrence'),
    'stuart': ('斯图尔特' + M, 'Stuart'), 'jonathan': ('乔纳森' + M, 'Jonathan'),
    'donald': ('唐纳德' + M, 'Donald'), 'johnny': ('约翰尼' + M, 'Johnny'),
    'derek': ('德里克' + M, 'Derek'), 'walter': ('沃尔特' + M, 'Walter'),
    'barry': ('巴里' + M, 'Barry'), 'geoffrey': ('杰弗里' + M, 'Geoffrey'),
    'malcolm': ('马尔科姆' + M, 'Malcolm'), 'bruce': ('布鲁斯' + M, 'Bruce'),
    'duncan': ('邓肯' + M, 'Duncan'), 'mick': ('米克' + M, 'Mick'),
    'daniel': ('丹尼尔' + M, 'Daniel'), 'roy': ('罗伊' + M, 'Roy'),
    'alex': ('亚历克斯' + P, 'Alex'), 'tim': ('蒂姆' + M, 'Tim'),
    'nigel': ('奈杰尔' + M, 'Nigel'), 'frank': ('弗兰克' + M, 'Frank'),
    'jimmy': ('吉米' + M, 'Jimmy'), 'terry': ('特里' + M, 'Terry'),
    'ken': ('肯' + M, 'Ken'), 'ruth': ('露丝' + F, 'Ruth'),
    'ross': ('罗斯' + P, 'Ross'), 'morgan': ('摩根' + P, 'Morgan'),
    'marshall': ('马歇尔' + P, 'Marshall'), 'clark': ('克拉克' + P, 'Clark'),
    'kelly': ('凯莉' + P, 'Kelly'), 'charlie': ('查理' + P, 'Charlie'),
    'jack': ('杰克' + P, 'Jack'),

    # ---- 女子名 ----
    'mary': ('玛丽' + F, 'Mary'), 'sarah': ('萨拉' + F, 'Sarah'),
    'anne': ('安妮' + F, 'Anne'), 'jane': ('简' + F, 'Jane'),
    'anna': ('安娜' + F, 'Anna'), 'margaret': ('玛格丽特' + F, 'Margaret'),
    'alice': ('爱丽丝' + F, 'Alice'), 'laura': ('劳拉' + F, 'Laura'),
    'rachel': ('瑞秋' + F, 'Rachel'), 'emily': ('艾米丽' + F, 'Emily'),
    'caroline': ('卡罗琳' + F, 'Caroline'), 'julia': ('朱莉娅' + F, 'Julia'),
    'barbara': ('芭芭拉' + F, 'Barbara'), 'joan': ('琼' + F, 'Joan'),
    'ann': ('安' + F, 'Ann'), 'marie': ('玛丽' + F, 'Marie'),
    'harriet': ('哈丽特' + F, 'Harriet'), 'liz': ('利兹' + F, 'Liz'),
    'karen': ('凯伦' + F, 'Karen'), 'catherine': ('凯瑟琳' + F, 'Catherine'),
    'elizabeth': ('伊丽莎白' + F, 'Elizabeth'),
    'victoria': ('维多利亚' + F, 'Victoria'), 'diana': ('戴安娜' + F, 'Diana'),
    'susan': ('苏珊' + F, 'Susan'), 'clare': ('克莱尔' + F, 'Clare'),
    'helen': ('海伦' + F, 'Helen'),

    # ---- 名人/宗教 ----
    'shakespeare': ('莎士比亚（英国剧作家）', 'Shakespeare'),
    'newton': ('牛顿（英国科学家）', 'Newton'),
    'marx': ('马克思（思想家）', 'Marx'),
    'hitler': ('希特勒（纳粹德国元首）', 'Hitler'),
    'gorbachev': ('戈尔巴乔夫（苏联领导人）', 'Gorbachev'),
    'clinton': ('克林顿（美国总统）', 'Clinton'),
    'hamilton': ('汉密尔顿' + P, 'Hamilton'),
    'milton': ('弥尔顿（英国作家）', 'Milton'),
    'kinnock': ('金诺克（英国姓氏）', 'Kinnock'),
    'corbett': ('科贝特' + S, 'Corbett'),
    'eliot': ('艾略特' + S, 'Eliot'),
    'jesus': ('耶稣', 'Jesus'),
    'christ': ('基督', 'Christ'),

    # ---- 姓氏 ----
    'jones': ('琼斯' + S, 'Jones'), 'wilson': ('威尔逊' + S, 'Wilson'),
    'johnson': ('约翰逊' + S, 'Johnson'), 'taylor': ('泰勒' + S, 'Taylor'),
    'harris': ('哈里斯' + S, 'Harris'), 'moore': ('摩尔' + S, 'Moore'),
    'evans': ('埃文斯' + S, 'Evans'), 'clarke': ('克拉克（英国姓氏）', 'Clarke'),
    'campbell': ('坎贝尔' + S, 'Campbell'), 'davies': ('戴维斯' + S, 'Davies'),
    'jackson': ('杰克逊' + S, 'Jackson'), 'robinson': ('罗宾逊' + S, 'Robinson'),

    # ---- 民族/语言(直译) ----
    'scottish': ('苏格兰的；苏格兰人', 'Scottish'),
    'british': ('英国的；英国人', 'British'),
    'japanese': ('日本的；日语', 'Japanese'),
    'mexican': ('墨西哥的；墨西哥人', 'Mexican'),
    'iraqi': ('伊拉克的；伊拉克人', 'Iraqi'),
    'israeli': ('以色列的；以色列人', 'Israeli'),
    'canadian': ('加拿大的；加拿大人', 'Canadian'),
    'australian': ('澳大利亚的；澳大利亚人', 'Australian'),
    'palestinian': ('巴勒斯坦的', 'Palestinian'),
    'dutch': ('荷兰的；荷兰语', 'Dutch'),
    'indian': ('印度的；印度人', 'Indian'),
    'french': ('法国的；法语', 'French'),
    'victorian': ('维多利亚时代的', 'Victorian'),
    'norman': ('诺曼的；诺曼人', 'Norman'),
    'hispanic': ('西班牙语区的', 'Hispanic'),
    'cuban': ('古巴的；古巴人', 'Cuban'),
    'korean': ('韩国的；韩语', 'Korean'),
    'islamic': ('伊斯兰的', 'Islamic'),
    'catholic': ('天主教的', 'Catholic'),

    # ---- 月份缩写/称呼/机构缩写 ----
    'jan': (None, 'Jan'), 'feb': (None, 'Feb'), 'aug': (None, 'Aug'),
    'oct': (None, 'Oct'), 'nov': (None, 'Nov'),
    'dec': ('十二月（December 缩写）', 'Dec'),
    'sept': ('九月（September 缩写）', 'Sept'),
    'mr': (None, 'Mr'), 'mrs': (None, 'Mrs'), 'ms': ('女士（对女子的称呼）', 'Ms'),
    'un': ('联合国（United Nations 缩写）', 'UN'),
    'bbc': (None, 'BBC'), 'ibm': (None, 'IBM'), 'nhs': (None, 'NHS'),
    'raf': (None, 'RAF'), 'nato': (None, 'NATO'), 'gop': (None, 'GOP'),
    'hiv': (None, 'HIV'), 'ltd': (None, 'Ltd'), 'inc': (None, 'Inc'),
    'corp': (None, 'Corp'), 'pc': (None, 'PC'), 'ai': (None, 'AI'),
    'ph': (None, 'pH'), 'iii': (None, 'III'), 'iv': ('罗马数字四', 'IV'),
}

# 图证保留普通词义的词(核心回归锚): 语料库 cn 不动, 也不加 disp
KEEP_ANCHORS = ['smith', 'dean', 'jean', 'grace', 'ray', 'pat', 'nick', 'bob',
                'lee', 'miller', 'wright']


def to_py(cn):
    from pypinyin import lazy_pinyin, Style
    parts = lazy_pinyin(cn, style=Style.TONE, errors=lambda x: x)
    out = []
    for p in parts:
        if p.strip():
            out.append(p)
    return ' '.join(out)


def apply_json(path, key_field):
    d = json.load(open(path, encoding='utf-8'))
    hit, miss = [], []
    def walk(o):
        if isinstance(o, dict):
            w = o.get(key_field)
            if w in FIXES:
                cn, disp = FIXES[w]
                if cn is not None and o.get('cn') != cn:
                    o['cn'] = cn
                    o['py'] = to_py(cn)
                hit.append(w)
            elif w in [k for k, (c, _) in FIXES.items() if c is None]:
                hit.append(w)
            for v in o.values():
                walk(v)
        elif isinstance(o, list):
            for v in o:
                walk(v)
    walk(d)
    json.dump(d, open(path, 'w', encoding='utf-8'), ensure_ascii=False)
    return hit


def patch_caps():
    path = ROOT + '/assets/scripts/game/FlipCard.ts'
    src = io.open(path, encoding='utf-8').read()
    m = re.search(r'(const DISPLAY_CAPS[^=]*=\s*\{)(.*?)(\};)', src, re.S)
    body = m.group(2)
    have = set(re.findall(r"'([^']+)':", body))
    add = []
    for w, (cn, disp) in FIXES.items():
        if w in have:
            continue
        add.append("    '%s': '%s'," % (w, disp))
    if add:
        ins = '\n    // v183 专有名词大写补全(语料库批次: 国家/城市/人名/姓氏/民族/缩写)\n' + '\n'.join(add) + '\n'
        body = body.rstrip() + '\n' + ins
    src = src[:m.start(2)] + body + src[m.end(2):]
    io.open(path, 'w', encoding='utf-8', newline='\n').write(src)
    return len(add)


def main():
    changed_json = apply_json(ROOT + '/assets/resources/data/sight_words.json', 'w')
    changed_nw = apply_json(ROOT + '/tools/new_words_corpus.json', 'w')
    n_caps = patch_caps()
    print('sight_words.json patched: %d' % len(changed_json))
    print('new_words_corpus.json patched: %d' % len(changed_nw))
    print('DISPLAY_CAPS added: %d (total now %d)' % (n_caps, len(FIXES) + 62))
    # 回归锚: KEEP 词必须未被改
    d = json.load(open(ROOT + '/assets/resources/data/sight_words.json', encoding='utf-8'))
    ok = True
    def find(o, w):
        if isinstance(o, dict):
            if o.get('w') == w:
                return o
            for v in o.values():
                r = find(v, w)
                if r:
                    return r
        elif isinstance(o, list):
            for v in o:
                r = find(v, w)
                if r:
                    return r
    for w in KEEP_ANCHORS:
        entry = find(d, w)
        if entry is None:
            print('WARN keep anchor missing:', w)
            continue
        print('KEEP %-8s cn=%s' % (w, entry['cn']))
    # 核心抽检
    for w, want in [('ireland', '爱尔兰'), ('john', '约翰' + M),
                    ('harry', '哈利' + M), ('sept', '九月（September 缩写）'),
                    ('hong', '香港（Hong Kong）')]:
        e = find(d, w)
        status = 'OK' if e and e['cn'] == want else 'FAIL'
        if status == 'FAIL':
            ok = False
        print('%s %s cn=%r' % (status, w, e['cn'] if e else None))
    if not ok:
        sys.exit(1)


if __name__ == '__main__':
    main()
