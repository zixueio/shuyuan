/**
 * 英语争霸 — 配对翻卡组件(单词卡/图片卡同构, 300x400)
 *
 * 玩法(用户定版): 一词配一图两张卡, 都盖着; 点任意一张翻到正面都读词,
 * 两张都翻开 = 配对成功 -> 宿主把两卡上锁「留下」(再点只重播发音不翻回),
 * 然后出下一对。单词卡与图片卡靠 kind 区分正反面内容:
 *   word: 顶部 96px 单词小图(与 pic 卡同源配图: 远程→本地→占位小圈,
 *         用户要求每张单词卡也带该词小图) + 大单词 + 中文小字
 *         。拼音与「再听」钮均已按用户要求去掉(2026-12-06)
 *   pic : 整卡插画(MINIPROGRAM-T2 远程优先: 网站 /sight/imgfile/<裸词> 最新
 *         配图随 /sight 页换图自动跟随; 失败回本地 flipart/<art>, 再失败占位圈;
 *         词光旧图已弃用)
 * 背面统一词灵蛋剪影 + ? + 「点我翻卡」提示。
 * 翻面动画: scaleX 收拢到 0 -> 换面 -> backOut 弹回 1。
 * 音频在构造时预载(构造即拉远端 mp3, 翻面时已就绪秒播)。
 * 点击区域: 背面整卡可点; 正面用隐形命中层(小图+单词+中文区), 不共享监听链。
 */
import {
    Node, UITransform, Graphics, Color, tween, Vec3, AudioClip, Label,
    Sprite, SpriteFrame, ImageAsset, Texture2D, assetManager,
} from 'cc';
import {
    C, uiNode, label, panel, loadAudio, sfx, pulse, cardsNow,
} from './Theme';
import { cachedImageSrc, nativeImageLoad } from './Cache';
import { audioUrl, sightImgUrl, mgReport } from '../api/mgapi';

const EGG = new Color(250, 234, 200, 255);       // 词灵蛋奶金
const EGG_SPOT = new Color(238, 212, 164, 255);  // 蛋斑

const W = 300;   // 卡宽(第 2 关起 4 张 2x2, 缩放由宿主容器统一 0.7)
const H = 400;   // 卡高

/** 一张配对卡的数据(与 sight_audio.json / 后续 words_flip.json 对齐) */
export interface FlipWord {
    w: string;    // 词键(全小写, 配对/进度/复习对账的 key, 勿改大小写)
    au: string;   // 音频文件名: atlas 真人 and.mp3 / tts 预生成 tts-and.mp3
    cn: string;   // 中文释义
    py?: string;  // 中文释义拼音(汉字上标注, pypinyin 预生成进词库)
    art: string;  // 插画词键(归一形态, 也是远程 /sight/imgfile/<art> 的裸词;
                  // 本地兜底 resources/flipart/<art>; 空串=占位圈)
    enc?: string;    // v65 过关专属鼓励句(英文, 预生成随包)
    enc_cn?: string; // v65 鼓励句中文翻译(预生成随包)
    new?: number;    // v177 官方新增关卡旗标(语料序扩词插入关, 1=新增;
                     // 所在关号=词序, 通关记入 flip_new_v1 供补课路由)
}

// 专有名词显示形态: 词库按词典键全小写存储(翻卡配对/进度分档/服务器复习
// 计划对账都以小写 w 为 key, 改数据会拆散存量玩家存档), 所以只在显示层
// 还原正确拼写。多义词按释义定夺: march(三月；行进)收, may(可以)不收,
// turkey(火鸡)/miss(错过)/god(神)/earth/sun/moon/apple 词典惯例小写不收。
const DISPLAY_CAPS: { [k: string]: string } = {
    // 星期
    'monday': 'Monday', 'tuesday': 'Tuesday', 'wednesday': 'Wednesday',
    'thursday': 'Thursday', 'friday': 'Friday', 'saturday': 'Saturday',
    'sunday': 'Sunday',
    // 月份(may 在库是情态动词「可以」)
    'january': 'January', 'february': 'February', 'march': 'March',
    'april': 'April', 'june': 'June', 'july': 'July', 'august': 'August',
    'september': 'September', 'october': 'October', 'november': 'November',
    'december': 'December',
    // 节日
    'christmas': 'Christmas', 'easter': 'Easter', 'halloween': 'Halloween',
    'thanksgiving': 'Thanksgiving', 'new year': 'New Year',
    // 语言/民族/宗教
    'english': 'English', 'chinese': 'Chinese', 'german': 'German',
    'spanish': 'Spanish', 'italian': 'Italian', 'russian': 'Russian',
    'arabic': 'Arabic', 'latin': 'Latin', 'greek': 'Greek', 'roman': 'Roman',
    'african': 'African', 'european': 'European', 'asian': 'Asian',
    'turkish': 'Turkish', 'portuguese': 'Portuguese', 'irish': 'Irish',
    'welsh': 'Welsh', 'danish': 'Danish', 'christian': 'Christian',
    'muslim': 'Muslim', 'islam': 'Islam', 'jewish': 'Jewish', 'jew': 'Jew',
    'hindu': 'Hindu',
    // 大洲/极地
    'africa': 'Africa', 'europe': 'Europe', 'asia': 'Asia',
    'antarctica': 'Antarctica', 'arctic': 'Arctic',
    // 行星
    'mars': 'Mars', 'venus': 'Venus', 'jupiter': 'Jupiter',
    // 品牌/缩写/地标/赛事
    'google': 'Google', 'coca cola': 'Coca-Cola', 'gps': 'GPS', 'atm': 'ATM',
    'x-ray': 'X-ray', 'hollywood': 'Hollywood', 'olympic games': 'Olympic Games',

    // v183 专有名词大写补全(语料库批次: 国家/城市/人名/姓氏/民族/缩写)
    'ireland': 'Ireland',
    'america': 'America',
    'britain': 'Britain',
    'england': 'England',
    'scotland': 'Scotland',
    'wales': 'Wales',
    'uk': 'UK',
    'usa': 'USA',
    'states': 'States',
    'france': 'France',
    'germany': 'Germany',
    'italy': 'Italy',
    'spain': 'Spain',
    'japan': 'Japan',
    'india': 'India',
    'china': 'China',
    'russia': 'Russia',
    'canada': 'Canada',
    'poland': 'Poland',
    'israel': 'Israel',
    'iraq': 'Iraq',
    'iran': 'Iran',
    'egypt': 'Egypt',
    'australia': 'Australia',
    'switzerland': 'Switzerland',
    'sweden': 'Sweden',
    'norway': 'Norway',
    'hungary': 'Hungary',
    'holland': 'Holland',
    'greece': 'Greece',
    'brazil': 'Brazil',
    'mexico': 'Mexico',
    'korea': 'Korea',
    'vietnam': 'Vietnam',
    'pakistan': 'Pakistan',
    'kuwait': 'Kuwait',
    'jordan': 'Jordan',
    'ussr': 'USSR',
    'soviet': 'Soviet',
    'scot': 'Scot',
    'zealand': 'Zealand',
    'hong': 'Hong',
    'san': 'San',
    'ulster': 'Ulster',
    'atlantic': 'Atlantic',
    'pacific': 'Pacific',
    'thames': 'Thames',
    'london': 'London',
    'paris': 'Paris',
    'rome': 'Rome',
    'berlin': 'Berlin',
    'moscow': 'Moscow',
    'washington': 'Washington',
    'oxford': 'Oxford',
    'cambridge': 'Cambridge',
    'york': 'York',
    'edinburgh': 'Edinburgh',
    'glasgow': 'Glasgow',
    'liverpool': 'Liverpool',
    'manchester': 'Manchester',
    'birmingham': 'Birmingham',
    'leeds': 'Leeds',
    'belfast': 'Belfast',
    'bristol': 'Bristol',
    'newcastle': 'Newcastle',
    'nottingham': 'Nottingham',
    'sheffield': 'Sheffield',
    'middlesbrough': 'Middlesbrough',
    'darlington': 'Darlington',
    'swindon': 'Swindon',
    'leicester': 'Leicester',
    'norwich': 'Norwich',
    'brighton': 'Brighton',
    'dublin': 'Dublin',
    'brussels': 'Brussels',
    'cardiff': 'Cardiff',
    'cleveland': 'Cleveland',
    'california': 'California',
    'kent': 'Kent',
    'essex': 'Essex',
    'sussex': 'Sussex',
    'durham': 'Durham',
    'lancashire': 'Lancashire',
    'yorkshire': 'Yorkshire',
    'oxfordshire': 'Oxfordshire',
    'gloucestershire': 'Gloucestershire',
    'gloucester': 'Gloucester',
    'surrey': 'Surrey',
    'westminster': 'Westminster',
    'chelsea': 'Chelsea',
    'david': 'David',
    'john': 'John',
    'james': 'James',
    'richard': 'Richard',
    'michael': 'Michael',
    'charles': 'Charles',
    'william': 'William',
    'robert': 'Robert',
    'henry': 'Henry',
    'thomas': 'Thomas',
    'tom': 'Tom',
    'martin': 'Martin',
    'ian': 'Ian',
    'alan': 'Alan',
    'tony': 'Tony',
    'stephen': 'Stephen',
    'adam': 'Adam',
    'jim': 'Jim',
    'joe': 'Joe',
    'simon': 'Simon',
    'philip': 'Philip',
    'andrew': 'Andrew',
    'brian': 'Brian',
    'chris': 'Chris',
    'steve': 'Steve',
    'mike': 'Mike',
    'harry': 'Harry',
    'patrick': 'Patrick',
    'joseph': 'Joseph',
    'keith': 'Keith',
    'andy': 'Andy',
    'matthew': 'Matthew',
    'alexander': 'Alexander',
    'gordon': 'Gordon',
    'billy': 'Billy',
    'owen': 'Owen',
    'francis': 'Francis',
    'colin': 'Colin',
    'anthony': 'Anthony',
    'nicholas': 'Nicholas',
    'douglas': 'Douglas',
    'gary': 'Gary',
    'fred': 'Fred',
    'louis': 'Louis',
    'bernard': 'Bernard',
    'hugh': 'Hugh',
    'stewart': 'Stewart',
    'kevin': 'Kevin',
    'christopher': 'Christopher',
    'russell': 'Russell',
    'scott': 'Scott',
    'ben': 'Ben',
    'oliver': 'Oliver',
    'peter': 'Peter',
    'paul': 'Paul',
    'george': 'George',
    'arthur': 'Arthur',
    'albert': 'Albert',
    'lawrence': 'Lawrence',
    'stuart': 'Stuart',
    'jonathan': 'Jonathan',
    'donald': 'Donald',
    'johnny': 'Johnny',
    'derek': 'Derek',
    'walter': 'Walter',
    'barry': 'Barry',
    'geoffrey': 'Geoffrey',
    'malcolm': 'Malcolm',
    'bruce': 'Bruce',
    'duncan': 'Duncan',
    'mick': 'Mick',
    'daniel': 'Daniel',
    'roy': 'Roy',
    'alex': 'Alex',
    'tim': 'Tim',
    'nigel': 'Nigel',
    'frank': 'Frank',
    'jimmy': 'Jimmy',
    'terry': 'Terry',
    'ken': 'Ken',
    'ruth': 'Ruth',
    'ross': 'Ross',
    'morgan': 'Morgan',
    'marshall': 'Marshall',
    'clark': 'Clark',
    'kelly': 'Kelly',
    'charlie': 'Charlie',
    'jack': 'Jack',
    'mary': 'Mary',
    'sarah': 'Sarah',
    'anne': 'Anne',
    'jane': 'Jane',
    'anna': 'Anna',
    'margaret': 'Margaret',
    'alice': 'Alice',
    'laura': 'Laura',
    'rachel': 'Rachel',
    'emily': 'Emily',
    'caroline': 'Caroline',
    'julia': 'Julia',
    'barbara': 'Barbara',
    'joan': 'Joan',
    'ann': 'Ann',
    'marie': 'Marie',
    'harriet': 'Harriet',
    'liz': 'Liz',
    'karen': 'Karen',
    'catherine': 'Catherine',
    'elizabeth': 'Elizabeth',
    'victoria': 'Victoria',
    'diana': 'Diana',
    'susan': 'Susan',
    'clare': 'Clare',
    'helen': 'Helen',
    'shakespeare': 'Shakespeare',
    'newton': 'Newton',
    'marx': 'Marx',
    'hitler': 'Hitler',
    'gorbachev': 'Gorbachev',
    'clinton': 'Clinton',
    'hamilton': 'Hamilton',
    'milton': 'Milton',
    'kinnock': 'Kinnock',
    'corbett': 'Corbett',
    'eliot': 'Eliot',
    'jesus': 'Jesus',
    'christ': 'Christ',
    'jones': 'Jones',
    'wilson': 'Wilson',
    'johnson': 'Johnson',
    'taylor': 'Taylor',
    'harris': 'Harris',
    'moore': 'Moore',
    'evans': 'Evans',
    'clarke': 'Clarke',
    'campbell': 'Campbell',
    'davies': 'Davies',
    'jackson': 'Jackson',
    'robinson': 'Robinson',
    'scottish': 'Scottish',
    'british': 'British',
    'japanese': 'Japanese',
    'mexican': 'Mexican',
    'iraqi': 'Iraqi',
    'israeli': 'Israeli',
    'canadian': 'Canadian',
    'australian': 'Australian',
    'palestinian': 'Palestinian',
    'dutch': 'Dutch',
    'indian': 'Indian',
    'french': 'French',
    'victorian': 'Victorian',
    'norman': 'Norman',
    'hispanic': 'Hispanic',
    'cuban': 'Cuban',
    'korean': 'Korean',
    'islamic': 'Islamic',
    'catholic': 'Catholic',
    'jan': 'Jan',
    'feb': 'Feb',
    'aug': 'Aug',
    'oct': 'Oct',
    'nov': 'Nov',
    'dec': 'Dec',
    'sept': 'Sept',
    'mr': 'Mr',
    'mrs': 'Mrs',
    'ms': 'Ms',
    'un': 'UN',
    'bbc': 'BBC',
    'ibm': 'IBM',
    'nhs': 'NHS',
    'raf': 'RAF',
    'nato': 'NATO',
    'gop': 'GOP',
    'hiv': 'HIV',
    'ltd': 'Ltd',
    'inc': 'Inc',
    'corp': 'Corp',
    'pc': 'PC',
    'ai': 'AI',
    'ph': 'pH',
    'iii': 'III',
    'iv': 'IV',

    // v184 补录人像名(v183 漏网)
    'luke': 'Luke',
    'howard': 'Howard',
    'maria': 'Maria',
    'lloyd': 'Lloyd',
    'charlotte': 'Charlotte',
    'morris': 'Morris',

    // v184 补录人像名(v183 漏网)
    'edward': 'Edward',
};
export function dispWord(w: string): string {
    return DISPLAY_CAPS[w] || w;
}

export interface FlipOpts {
    kind?: 'word' | 'pic';  // 正面形态, 缺省 word
    onFront?: () => void;   // 翻到正面动画完成后(宿主做配对统计)
    onBack?: () => void;    // 翻回背面动画完成后
}

export class FlipCard {
    /** 诊断计数: artFail=插画加载失败走占位圈次数(缺图); auFail=本地+远端
     *  两路音频全失败次数(缺声)。宿主提示行轮询显示, 用于真机黑盒排障。
     *  v26: lastArtErr=最近一次插画失败的原因(err.message 截断), 计数只知
     *  「失败了」不知「败在哪层」——分包加载失败/包加载成功但 load 失败/
     *  load 成功但 texture 失败, 三层原因直上屏。 */
    public static artFail = 0;
    public static auFail = 0;
    public static lastArtErr = '';

    readonly node: Node;
    readonly word: FlipWord;
    readonly kind: 'word' | 'pic';
    private readonly frontCb: (() => void) | null;
    private readonly backCb: (() => void) | null;
    private readonly backFace: Node;
    private readonly frontFace: Node;
    private flipped = false;
    private animating = false;
    private locked = false;
    private clip: AudioClip | null = null;

    constructor(word: FlipWord, parent: Node, opts?: FlipOpts) {
        this.word = word;
        this.kind = (opts && opts.kind) || 'word';
        this.frontCb = (opts && opts.onFront) || null;
        this.backCb = (opts && opts.onBack) || null;
        const n = uiNode('flipcard');
        n.addComponent(UITransform).setContentSize(W, H);
        this.node = n;

        // ---- 背面(问题面): 词灵蛋 + ? + 点我翻卡 ----
        this.backFace = panel(W, H, C.card, 24, true);
        this.backFace.name = 'face_back';
        n.addChild(this.backFace);
        const egg = uiNode('egg');
        egg.addComponent(UITransform).setContentSize(140, 202);
        this.drawEgg(egg.addComponent(Graphics));
        egg.setPosition(0, 25, 0);
        this.backFace.addChild(egg);
        const q = label('?', 84, C.en, true);
        q.setPosition(0, 25, 0);
        this.backFace.addChild(q);
        const tip = label('点我翻卡', 26, C.ink2);
        tip.setPosition(0, -152, 0);
        this.backFace.addChild(tip);
        this.backFace.on(Node.EventType.TOUCH_END, () => this.doFlip(true));

        // ---- 正面(答案面), 按 kind 出内容 ----
        this.frontFace = panel(W, H, C.card, 24, true);
        this.frontFace.name = 'face_front';
        this.frontFace.active = false;
        n.addChild(this.frontFace);
        if (this.kind === 'word') {
            // 隐形命中层: 小图+单词+中文区(y -121..189)
            const hit = uiNode('hit');
            hit.addComponent(UITransform).setContentSize(W, 310);
            hit.setPosition(0, 34, 0);
            this.frontFace.addChild(hit);
            hit.on(Node.EventType.TOUCH_END, () => this.frontTap());
            // 单词小图(用户要求): 96px 顶部, 与 pic 卡同源配图同一三级链;
            // quiet=失败只画占位小圈不计数不上报(大图才是缺图主诊断, 防噪音翻倍)
            const mini = uiNode('img');
            mini.addComponent(UITransform).setContentSize(96, 96);
            mini.setPosition(0, 140, 0);
            const miniSp = mini.addComponent(Sprite);
            miniSp.sizeMode = Sprite.SizeMode.CUSTOM;
            this.frontFace.addChild(mini);
            this.addArtInto(miniSp, mini, word.art, 96, 140, true);
            // 大单词: 4 字母词 120px 粗体曾实测超出卡面(用户要求确保都
            // 不超卡), 降 96; 再加 Label SHRINK 兜底——引擎按 264 可用宽盒
            // 自动收缩字号, 任何词长/宽字母(W/m)都绝不出卡。
            const fs = word.w.length >= 5 ? 76 : word.w.length === 4 ? 96 : 120;
            const wlab = label(dispWord(word.w), fs, C.en, true);
            wlab.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
            // v50(用户「go 的 g 下面显示不全」): 盒高 fs+10 太紧——微信端
            // Label 画布=内容盒尺寸, g/y/p/q/j 的下伸部(约 0.2em)画出盒底
            // 被裁; 盒高放 1.5 倍字号(居中锚点不变=视觉位置不动, 上下多
            // 透明余量), SHRINK 宽度行为不变, 全部单词完整显示。
            wlab.getComponent(UITransform)!.setContentSize(264, Math.round(fs * 1.5));
            wlab.setPosition(0, 24, 0);
            this.frontFace.addChild(wlab);
            // 中文小字(拼音已按用户要求去掉 2026-12-06, 中文上移补位);
            // 同样 SHRINK 限宽, 长释义缩号不出卡
            const cn = label(word.cn, 28, C.ink2);
            cn.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
            cn.getComponent(UITransform)!.setContentSize(264, 38);
            cn.setPosition(0, -70, 0);
            this.frontFace.addChild(cn);
        } else {
            // 图片卡: 整卡命中(翻开/锁卡后点按重播), 插画居中
            this.frontFace.on(Node.EventType.TOUCH_END, () => this.frontTap());
            this.addArt(word.art);
        }

        // 预载发音(本地分包优先, 失败回退远端)
        this.loadClip((c) => { this.clip = c || null; });

        parent.addChild(n);
    }

    /** 正面点按: 已上锁(配对留下)=只重播发音; 否则翻回背面 */
    private frontTap(): void {
        if (this.locked) { this.play(); return; }
        this.doFlip(false);
    }

    /** v126 秘密键盘快捷键(PC 微信小游戏数字键直翻卡, 界面零提示):
     *  与点卡同链路——背面翻开/正面翻回/已上锁只重播发音 */
    flipByKey(): void {
        if (this.locked) { this.play(); return; }
        this.doFlip(!this.flipped);
    }

    /** 主动读词: playOneShot 每次开独立声道——同一个词的单词卡与图片卡共享
     *  同一 AudioClip 实例(loadRemote 按 URL 缓存), 旧版连发 clip.play()
     *  第二声被吞 = 「翻第二张不读」根因; clip 未就绪时现拉, 到手即播
     *  (首发翻太快预载还没回的兜底, 用户要求两张翻面必须都出声). */
    play(): void {
        const shoot = (c: AudioClip | null) => {
            if (!c) return;
            try { c.playOneShot(1); } catch (e) {
                try { c.play(); } catch (e2) { /* 忽略 */ }
            }
        };
        if (this.clip) { shoot(this.clip); return; }
        this.loadClip((c) => {
            this.clip = c || null;
            shoot(this.clip);
        });
    }

    /** 发音装载: cards 分包本地 mp3(wordaudio/<au>) 包已就绪才优先(真机
     *  远程 mp3 走 wx.downloadFile 需配 downloadFile 合法域名, 未配时静默
     *  失败——包就绪时本地零域名依赖最稳); v189 包没就绪直接远端(不再排队
     *  等整包下载——12-28 实证弱网首下动辄分钟级, 冷启动翻卡半天没声),
     *  两路全败计缺声。 */
    private loadClip(cb: (c: AudioClip | null) => void): void {
        const bundle = cardsNow();
        if (bundle) {
            bundle.load('wordaudio/' + this.word.au.replace(/\.mp3$/i, ''),
                AudioClip, (err: Error | null, clip: any) => {
                    if (!err && clip) { cb(clip as AudioClip); return; }
                    this.loadRemoteClip(cb);
                });
            return;
        }
        this.loadRemoteClip(cb);
    }

    /** 远端兜底(atlas mp3); 失败=缺声计数+1+远程上报 */
    private loadRemoteClip(cb: (c: AudioClip | null) => void): void {
        loadAudio(audioUrl(this.word.au), (c) => {
            if (!c) {
                FlipCard.auFail += 1;
                mgReport('aufail', {au: this.word.au, n: FlipCard.auFail});
            }
            cb(c);
        });
    }

    /** 配对成功后上锁: 留在正面, 点按只重播 */
    setLocked(v: boolean): void {
        this.locked = v;
    }

    /** 是否翻在正面 */
    isFront(): boolean {
        return this.flipped;
    }

    /** 宿主「下一对」: 解锁并翻回背面(配对态复位) */
    resetBack(): void {
        this.locked = false;
        if (this.flipped) this.doFlip(false);
    }

    /** 翻面: toFront=true 显示答案面 */
    private doFlip(toFront: boolean): void {
        if (this.animating || this.locked || toFront === this.flipped) return;
        this.animating = true;
        this.flipped = toFront;   // 状态即翻: 与点击同步落账(原在动画尾部落账
                                  // 有 0.34s 滞后, 宿主配对竞态读到旧面, 见 onFront)
        sfx('click');
        tween(this.node)
            .to(0.14, { scale: new Vec3(0, 1, 1) })
            .call(() => {
                this.backFace.active = !toFront;
                this.frontFace.active = toFront;
            })
            .to(0.2, { scale: new Vec3(1, 1, 1) }, { easing: 'backOut' })
            .call(() => {
                this.animating = false;
                if (toFront) {
                    pulse(this.node);
                    this.play();
                    if (this.frontCb) this.frontCb();
                } else {
                    if (this.backCb) this.backCb();
                }
            })
            .start();
    }

    /** 插画(MINIPROGRAM-T2 远程优先): 三级链
     *  1) 远程网站最新配图 /sight/imgfile/<art>(裸词, 服务器按归一化词形查
     *     sight_words.img, 用户在 /sight 页换图这里自动跟随免发版; ACAO:* 放
     *     Creator 预览跨域):
     *     - 微信小游戏真机: 弃 assetManager.loadRemote——v26 实证其下载层交给
     *       factory 的数据在真机产出 width/height 全 0 的 ImageAsset(err=null,
     *       「远:空数据」根因), 白白兜一轮本地旧图; 改 wx.createImage 原生
     *       直载 https URL(见 loadArtViaWxImage, 官方文档标准链);
     *     - Creator 预览(浏览器无 wx): 保留 loadRemote(浏览器 XHR→ArrayBuffer
     *       →browser 解码, width/height 真值, 一直正常);
     *  2) 本地 cards 分包 flipart/<art>/spriteFrame(标准 image 导入路线:
     *     meta type=sprite-frame, 构建器真读图生成 ImageAsset; 离线/服务器
     *     不可达时的兜底);
     *  3) 占位圈(hash 色 + 中文)。
     *  artFail 只在远程+本地全败时计 1(真缺图); 远程失败原因先记 lastArtErr
     *  再让位给本地结果。 */
    private addArt(art: string): void {
        const imgN = uiNode('img');
        imgN.addComponent(UITransform).setContentSize(264, 264);
        imgN.setPosition(0, 25, 0);
        const sp = imgN.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        this.frontFace.addChild(imgN);
        this.addArtInto(sp, imgN, art, 264, 25, false);
    }

    /** 装载插画进指定 Sprite(图片卡大图与单词卡小图共用): box=contain-fit
     *  框边长, yPos=节点纵坐标, quiet=true 小图模式(失败不计数不上报,
     *  占位小圈照画——大图才是缺图主诊断, 防每词翻倍噪音)。 */
    private addArtInto(sp: Sprite, imgN: Node, art: string,
                       box: number, yPos: number, quiet: boolean): void {
        if (!art) { this.drawImgPlaceholder(box, yPos, quiet); return; }
        const wxapi = (globalThis as any).wx;
        if (wxapi && typeof wxapi.createImage === 'function') {
            this.loadArtViaWxImage(wxapi, sp, imgN, art, box, yPos, quiet);
            return;
        }
        // v153 浏览器/WKWebView: 原生 Image 直载——loadRemote factory 链在
        // WebKit 产出 err=null/宽高 0 的 ImageAsset(「远:空数据」, 与 v26
        // 微信真机同根因, iOS App 卡面全回退旧插画实证), onload 后宽高真值
        // v196 有效性守卫: 开屏服务器进度续关会同秒重建关卡(2159→2161 实证),
        // 第一批卡的图像回调在销毁后返回——无守卫会一路炸到占位图 addChild
        // (n._children.push 红字钉屏 ×6), 有图也不再落已毁卡
        nativeImageLoad(sightImgUrl(art, 384), (img: any) => {
            if (!sp.isValid || !imgN.isValid) return;
            if (img) {
                try {
                    const tex = new Texture2D();
                    tex.image = new ImageAsset(img);
                    const sf = new SpriteFrame();
                    sf.texture = tex;
                    sp.spriteFrame = sf;
                    // contain-fit: box 框内等比缩放居中
                    const s = Math.min(box / img.width, box / img.height);
                    imgN.getComponent(UITransform)!.setContentSize(
                        Math.round(img.width * s), Math.round(img.height * s));
                    return;
                } catch (e) { /* 转本地兜底 */ }
            }
            FlipCard.lastArtErr = '远:' + (img ? 'tex异常' : 'net/解码');
            if (!quiet) {
                mgReport('imgremote', {w: this.word.w, err: FlipCard.lastArtErr});
            }
            this.loadLocalArt(sp, art, box, yPos, quiet);
        });
    }

    /** 微信小游戏远程直载: wx.createImage 拉 https URL——原生 Image 就是引擎
     *  同款 ImageSource, onload 后 img.width/height 即真值(不经过
     *  loadRemote 的 downloadFile→tempFilePath→factory 问题链, 那条链在真机
     *  产出 width/height 全 0 的 ImageAsset, v26「远:空数据」根因);
     *  new ImageAsset(img)→Texture2D→SpriteFrame 是官方文档「动态创建
     *  ImageAsset」标准链(引擎源码证实: 构造器收原生 ImageSource, reset 后
     *  _nativeData 直指 img, width/height getter 直读真值)。
     *  12s 超时/onerror/尺寸 0/建纹理异常 → 本地 flipart 兜底;
     *  lastArtErr 记 wx: 前缀原因(errStr 序列化防 [object Object] 黑盒)。
     *  v56: 走磁盘缓存层 cachedImageSrc(24h TTL, 384px 缩图变体(与新词页/收集册同键),
     *  冷启动零重下; 命中回本地路径秒开, 全败回退网络 URL 原链路不变)。 */
    private loadArtViaWxImage(wxapi: any, sp: Sprite, imgN: Node, art: string,
                              box: number, yPos: number, quiet: boolean): void {
        let settled = false;
        // v61: 分包 flipart 先上屏(离线零等待, 快速闯关时预下载未完也不空卡),
        // 网络/缓存图到手由下方 onload 热替换; 失败静默(占位由兜底链负责)
        // v189: 包没就绪跳过(不再排队等下载——网络图 12s 兜底链不受影响)
        const lb = cardsNow();
        if (lb && !settled) {
            lb.load('flipart/' + art + '/spriteFrame', SpriteFrame,
                (err: Error | null, sf: any) => {
                    if (!err && sf && !settled && sp.isValid) {
                        sp.spriteFrame = sf as SpriteFrame;
                    }
                });
        }
        const finishErr = (why: string) => {
            if (settled) return;
            settled = true;
            FlipCard.lastArtErr = 'wx:' + why;
            if (!quiet) {
                mgReport('imgremote', {w: this.word.w, err: FlipCard.lastArtErr});
            }
            this.loadLocalArt(sp, art, box, yPos, quiet);
        };
        const timer = setTimeout(() => finishErr('timeout12s'), 12000);
        const img = wxapi.createImage();
        img.onload = () => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (!sp.isValid || !imgN.isValid) return;   // v196 换关已毁: 不落图
            try {
                if (!img.width || !img.height) { finishErr('wxsize0'); return; }
                const imageAsset = new ImageAsset(img);
                const tex = new Texture2D();
                tex.image = imageAsset;
                const sf = new SpriteFrame();
                sf.texture = tex;
                sp.spriteFrame = sf;
                // contain-fit: box 框内等比缩放居中
                const s = Math.min(box / img.width, box / img.height);
                imgN.getComponent(UITransform)!.setContentSize(
                    Math.round(img.width * s), Math.round(img.height * s));
            } catch (e) { finishErr('tex:' + FlipCard.errStr(e)); }
        };
        img.onerror = () => {
            clearTimeout(timer);
            finishErr('imgonerror');
        };
        cachedImageSrc(art, 384, (src) => {
            if (!settled) img.src = src;
        });
    }

    /** 错误安全序列化: 真机 err 常是 Event 对象, String() 出 [object Object]
     *  黑盒(v26 err 上报实证)——优先 JSON.stringify 留下可读线索, 失败回退
     *  message/String。 */
    static errStr(e: any): string {
        if (e == null) return 'null';
        if (typeof e === 'string') return e.slice(0, 60);
        try {
            const s = JSON.stringify(e);
            if (s && s !== '{}') return s.slice(0, 60);
        } catch (_) { /* fallthrough */ }
        try { return String(e && (e as any).message || e).slice(0, 60); }
        catch (_) { return 'unserializable'; }
    }

    /** 本地兜底: cards 分包 flipart/<art>/spriteFrame —— 失败走占位圈。
     *  v189: 包没就绪立刻占位(不再排队等下载——12-28 实证冷启动排队能把
     *  占位圈拖到分钟级, 卡面空白半天; 远端失败本来就该秒落占位)。 */
    private loadLocalArt(sp: Sprite, art: string,
                         box: number, yPos: number, quiet: boolean): void {
        const bundle = cardsNow();
        if (!bundle) {
            FlipCard.lastArtErr = '包:null';
            if (!quiet) mgReport('artpkg', {w: this.word.w, err: FlipCard.lastArtErr});
            this.drawImgPlaceholder(box, yPos, quiet); return;
        }
        bundle.load('flipart/' + art + '/spriteFrame', SpriteFrame,
            (err: Error | null, sf: any) => {
                if (err || !sf) {
                    FlipCard.lastArtErr = '载:' + String(err && err.message || err).slice(0, 50);
                    if (!quiet) mgReport('artload', {w: this.word.w, err: FlipCard.lastArtErr});
                    this.drawImgPlaceholder(box, yPos, quiet); return;
                }
                if (!sp.isValid) return;   // v196 换关已毁: 不落图
                sp.spriteFrame = sf as SpriteFrame;
            });
    }

    /** 词灵蛋剪影: 两圆+中段胶囊并色成蛋形, 同色填充无缝; 蛋斑三粒 */
    private drawEgg(g: Graphics): void {
        g.fillColor = EGG;
        g.circle(0, -42, 70);          // 蛋底(宽)
        g.fill();
        g.circle(0, 34, 56);           // 蛋顶(窄)
        g.fill();
        g.roundRect(-56, -42, 112, 76, 30);   // 中段补齐
        g.fill();
        g.fillColor = EGG_SPOT;
        g.circle(-26, 8, 11);
        g.fill();
        g.circle(23, -24, 8);
        g.fill();
        g.circle(14, 46, 6);
        g.fill();
    }

    /** 无插画占位(round9 升级): 按词哈希取色圆 + 中文释义 ——
     *  真机预览 devtool 会剥 cards 分包内容(5MB->361B), 插画必失败;
     *  同一个词的两张卡哈希同色, 配对仍可玩(看色+看中文都能认对)。 */
    private drawImgPlaceholder(box: number, yPos: number, quiet: boolean): void {
        // v196 换关已毁: 占位不再落已毁 frontFace(异步插画回调撞销毁竞态,
        // n._children.push 红字钉屏的最终抛点), artFail 计数一并跳过
        if (!this.frontFace || !this.frontFace.isValid) return;
        if (!quiet) FlipCard.artFail += 1;
        const k = box / 264;
        const ph = uiNode('imgph');
        ph.addComponent(UITransform).setContentSize(box, box);
        const g = ph.addComponent(Graphics);
        const pal = [C.en, C.green, C.math, C.gold, C.red, C.ink];
        const col = pal[this.hashWord(this.word.w) % pal.length];
        g.fillColor = EGG;
        g.circle(0, 0, Math.round(104 * k));
        g.fill();
        g.fillColor = col;
        g.circle(0, 0, Math.round(84 * k));
        g.fill();
        ph.setPosition(0, yPos, 0);
        this.frontFace.addChild(ph);
        const cn = label(this.word.cn, box >= 200 ? 34 : 20, C.card, true);
        cn.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
        cn.getComponent(UITransform)!.setContentSize(
            box >= 200 ? 180 : 88, box >= 200 ? 44 : 30);
        cn.setPosition(0, yPos, 0);
        this.frontFace.addChild(cn);
    }

    /** 词 -> 稳定哈希(同一词两卡同色) */
    private hashWord(w: string): number {
        let h = 0;
        for (let i = 0; i < w.length; i++) h = (h * 31 + w.charCodeAt(i)) >>> 0;
        return h;
    }
}
