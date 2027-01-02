/**
 * v215→v218 无限大陆 — 无限地图 RPG 模式(英语争霸内嵌, rpg_study/14 设计定稿)
 *
 * 铁律(用户 2027-01-02): ①游戏顺序=语料库序——世界主轴=现役 7614 词关卡序
 * (host.words() 即 WordData 顺序), 大道按序铺开, 走得越远词越难, 零额外词单
 * 数据; ②游戏机制充分用单词围栏——世界围栏栅门立在主线真实进度 prog 对应
 * 的词上: 学过词的地标全开放, 围栏外全是锁住的「???」雾地标, 走不过去(软墙+
 * 提示), 题目干扰项只从已学词表抽(超纲词零出现, corpus fence 口径); 解锁链
 * =主线学新词→围栏后移→新地标解锁→地标战斗复习旧词→词积分+1(接现役 scores
 * /review 链)→主线红钮自愈熄灭。
 * ③单词图片双角色: 单词地标配图(展台立绘)+纯环境布置(按词的特性入景),
 * 点环境物读词音=环境即词库。
 *
 * v218 RPG 化(用户「缺剧情/瞎跑/主角两个点/画面差距大」四连反馈):
 *   剧情任务链=救回七个机器人(Kai 飞船坠落开场, 每 ~1/8 语程一只, 守卫 Boss
 *   战→救出→剧情对话卡→编队跟随); RPG 成长=经验/等级(攻击/血上限随级涨,
 *   打怪升级闭环); 怪物图鉴收集; 主角=PixelLab「Pixel Explorer」四向走路
 *   动画(NEAREST 像素帧); 地图美术全面像素化(词图 64px 像素版
 *   /sight/pixelfile/ + PixelLab 草地 tile 平铺); 罗盘=指向当前任务机器人。
 *
 * 世界生成: 确定性程序生成服务器零存储——路径=单调东进的正弦蜿蜒(x 恒增,
 * 永不自交), 7614 词等距落位; chunk(2048px)按视口懒建懒毁; 全设备同世界。
 * 红线沿用: 无死亡惩罚螺旋/无倒计时逼迫/儿童触点≥56px/失败=重来+提示。
 */
import {
    Node, Label, Graphics, Color, UITransform, Vec3, UIOpacity, tween,
    Sprite, SpriteFrame, Texture2D, ImageAsset, view, Tween,
} from 'cc';
import {
    C, uiNode, label, panel, button, circleButton, fillRect, maskW,
    popIn, burst, sfx, loadAudio, shade, breathing, pulse, drawCoinShape,
    soundOn, setSoundOn, iconSprite,
} from './Theme';
import { Toast } from './Toast';
import { FlipWord, dispWord } from './FlipCard';
import { audioUrl, saveLocal, loadLocal, mgReport, pixelArtUrl } from '../api/mgapi';
import { RpgBattle, rpgLoadArt, rpgLoadPixel, rpgLevelOf, RpgHero } from './RpgBattle';

/** 宿主桥(FlipDemo 注入, 避免循环依赖) */
export interface RpgBridge {
    words(): FlipWord[];                       // 全词表(WordData 顺序=语料库序)
    prog(): number;                            // 主线真实进度关号≈已学词数(围栏)
    rpgWin(words: string[]): void;             // 战胜记账(addScore+uploadScores+reviewDone)
}

const LAND_KEY = 'mg_landmark_v1';   // 已战胜地标 {词:1}
const HINT_KEY = 'mg_rpgmap_hint_v1';
const POS_KEY = 'mg_rpgmap_pos_v1';  // v216 玩家位置续玩 {x,y}
const RPG_KEY = 'mg_rpg_v2';         // v218 RPG 存档 {xp, dex:{art:1}, robots:[7]}
const STORY_KEY = 'mg_rpgmap_story_v1';   // 开场剧情已看
const STEP = 384;                    // 相邻词地标间距(6 格)
const CHUNK = 2048;                  // 8x8 大格
const FENCE_GAP = 280;               // 玩家被挡在栅栏前的距离
const CHAL_DIST = 300;               // 挑战钮出现距离
const SPEED = 300;                   // 走速 px/s

/** v218 任务链: 七机器人(Kai 剧情立绘名), 第 k 只落在语程 (k+1)/8 处 */
const ROBOT_NAMES = ['bolt', 'core', 'echo', 'luna', 'nova', 'rusty', 'zig'];
const ROBOT_LINES: Array<[string, string]> = [
    ['Bolt: You found me! My lightning spark is back! Go east — more friends are waiting!',
     '闪电机器人 Bolt：你找到我啦！我的闪电又亮了！往东走，还有伙伴在等我们！'],
    ['Core: My core is warm again! I will guard our team!',
     '核心机器人 Core：我的核心又暖了！我来守护队伍！'],
    ['Echo: I can repeat any word you say! Listen: apple... apple!',
     '回声机器人 Echo：你说什么我都能复述！听：apple……apple！'],
    ['Luna: I charge under the moon! At night I am the strongest!',
     '月亮机器人 Luna：我在月光下充电！晚上我最厉害！'],
    ['Nova: My star engine is shining! Onward!',
     '新星机器人 Nova：我的星星引擎亮了！出发！'],
    ['Rusty: A little rusty, but still strong! Thank you!',
     '锈锈机器人 Rusty：我有点生锈了，但还是很强壮！谢谢你！'],
    ['Zig: Zig-zag! We are seven again! The ship can fly now!',
     '锯齿机器人 Zig：之字形前进！我们又是七个啦！飞船能飞起来了！'],
];
const STORY_LINES: Array<[string, string]> = [
    ['Pilot Kai\'s ship has crash-landed on the Endless Land!',
     '飞行员 Kai 的飞船坠落在无限大陆！'],
    ['Seven robot friends were blown away along the great road...',
     '七个机器人伙伴被大风吹散，掉在大路的远处……'],
    ['Walk the word road, rescue all seven robots, and fix the ship!',
     '走英语大道，救回全部七个机器人，修好飞船！'],
];

/** 环境布置词表(词→角色; 只用现役词库词, 开局按词表过滤不存在的)——
 *  单词图片双角色之二: 环境布置, 按词的特性入景 */
const DECOR_TBL: Array<[string, string]> = [
    ['tree', 'plant'], ['flower', 'plant'], ['grass', 'plant'],
    ['leaf', 'plant'], ['stone', 'plant'], ['rock', 'plant'],
    ['mushroom', 'plant'], ['pumpkin', 'plant'],
    ['sun', 'sky'], ['cloud', 'sky'], ['star', 'sky'], ['moon', 'sky'],
    ['dog', 'critter'], ['cat', 'critter'], ['bird', 'critter'],
    ['duck', 'critter'], ['pig', 'critter'], ['cow', 'critter'],
    ['horse', 'critter'], ['sheep', 'critter'], ['rabbit', 'critter'],
    ['frog', 'critter'], ['mouse', 'critter'], ['butterfly', 'critter'],
    ['bee', 'critter'], ['hen', 'critter'], ['chicken', 'critter'],
    ['goat', 'critter'],
    ['house', 'building'], ['home', 'building'], ['shop', 'building'],
    ['school', 'building'], ['hotel', 'building'], ['farm', 'building'],
    ['barn', 'building'], ['castle', 'building'], ['church', 'building'],
    ['hospital', 'building'],
    ['car', 'vehicle'], ['bus', 'vehicle'], ['train', 'vehicle'],
    ['bike', 'vehicle'], ['bicycle', 'vehicle'], ['boat', 'vehicle'],
    ['truck', 'vehicle'], ['plane', 'vehicle'], ['taxi', 'vehicle'],
    ['chair', 'object'], ['table', 'object'], ['bed', 'object'],
    ['lamp', 'object'], ['door', 'object'], ['window', 'object'],
    ['bench', 'object'], ['umbrella', 'object'], ['box', 'object'],
];
const ROLE_CFG: { [r: string]: { sz: number; lo: number; hi: number } } = {
    plant: { sz: 112, lo: 5, hi: 8 },
    sky: { sz: 118, lo: 0, hi: 2 },
    critter: { sz: 134, lo: 1, hi: 3 },
    building: { sz: 320, lo: 0, hi: 2 },
    vehicle: { sz: 170, lo: 0, hi: 1 },
    object: { sz: 114, lo: 0, hi: 2 },
};
const MONSTERS = ['dog', 'cat', 'pig', 'duck', 'cow', 'frog', 'bear',
    'wolf', 'fox', 'sheep', 'horse', 'mouse', 'goat', 'hen'];
const TOWNS = ['青青草原', '果园小镇', '面包坊街', '牛奶牧场', '蔬菜园',
    '美食集市', '糖果巷', '森林驿站', '湖泊小镇', '山谷牧场'];
/** v217 分区地貌色板(与 TOWNS 一一对应): 草地三色+战斗页底色——
 *  世界随旅途肉眼换色, 镇区感可视化(存 RGB 三元组, 用时转 Color) */
const PALETTES: Array<{ grass: number[][]; bg: number[] }> = [
    { grass: [[163, 204, 127], [156, 196, 122], [150, 189, 117]],
      bg: [232, 241, 216] },                                   // 青青草原
    { grass: [[173, 208, 120], [166, 200, 114], [158, 192, 108]],
      bg: [238, 243, 210] },                                   // 果园小镇
    { grass: [[206, 200, 130], [198, 192, 122], [190, 184, 116]],
      bg: [243, 240, 214] },                                   // 面包坊街
    { grass: [[186, 214, 138], [178, 206, 132], [170, 198, 126]],
      bg: [236, 244, 218] },                                   // 牛奶牧场
    { grass: [[158, 196, 118], [150, 188, 112], [142, 180, 106]],
      bg: [228, 240, 212] },                                   // 蔬菜园
    { grass: [[198, 202, 120], [190, 194, 114], [182, 186, 108]],
      bg: [242, 242, 212] },                                   // 美食集市
    { grass: [[214, 178, 190], [206, 170, 182], [198, 162, 174]],
      bg: [246, 230, 238] },                                   // 糖果巷
    { grass: [[120, 170, 100], [112, 162, 94], [104, 154, 88]],
      bg: [210, 230, 200] },                                   // 森林驿站
    { grass: [[140, 198, 176], [132, 190, 168], [124, 182, 160]],
      bg: [218, 240, 230] },                                   // 湖泊小镇
    { grass: [[168, 190, 140], [160, 182, 132], [152, 174, 124]],
      bg: [232, 240, 220] },                                   // 山谷牧场
];
const ROAD = new Color(216, 185, 138, 255);
const FLOWERS = [new Color(255, 252, 244, 255), new Color(222, 165, 60, 255),
    new Color(240, 170, 190, 255), new Color(140, 200, 255, 255)];

function hsh(a: number, b: number, c: number, d: number): number {
    let x = (a * 374761393 + b * 668265263 + c * 2246822519 + d * 3266489917) | 0;
    x = ((x ^ (x >>> 13)) * 1274126177) | 0;
    return (x ^ (x >>> 16)) >>> 0;
}

function key2(cx: number, cy: number, k: number): string {
    return cx + '_' + cy + '_' + k;
}

function shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
}

let gOpen = false;

/** 入口(FlipDemo 调): 幂等单例, 关闭时回调复位门控 */
export function openInfiniteMap(root: Node, host: RpgBridge,
                                onExit: () => void): void {
    if (gOpen) return;
    gOpen = true;
    const m = new InfiniteMap(root, host, () => { gOpen = false; onExit(); });
    m.start();
}

/** 像素帧→SpriteFrame(NEAREST, 地图/主角/机器人共用) */
function pixFrame(img: any): SpriteFrame | null {
    try {
        const tex = new Texture2D();
        tex.image = new ImageAsset(img);
        tex.setFilters(9728 as any, 9728 as any);   // NEAREST
        const sf = new SpriteFrame();
        sf.texture = tex;
        return sf;
    } catch (e) { return null; }
}

class InfiniteMap {
    private readonly root: Node;
    private readonly host: RpgBridge;
    private readonly onExit: () => void;
    private page: Node | null = null;
    private worldN: Node | null = null;
    private arrowN: Node | null = null;
    private words: FlipWord[] = [];
    private wordMap: { [w: string]: FlipWord } = {};
    private pts: Vec3[] = [];
    private frontier = 1;                       // 围栏=已学词数(host.prog)
    private clearedMap: { [w: string]: number } = {};
    private tIdx = 0;                           // 目标地标指针
    private band = -1;                          // 当前镇区(Toast 用)
    private px = 0; private py = 0;             // 玩家世界坐标
    private chunks = new Map<string, Node[]>(); // 已建 chunk 节点组
    private lmByChunk = new Map<string, number[]>();   // 地标索引按 chunk 分桶
    private challs = new Map<number, Node>();   // i→挑战钮(动态显隐)
    private lmNodes = new Map<number, { n: Node; hold: Node; badge: Node }>();
    private fenceN: Node | null = null;
    private fenceX = Infinity;
    private keys: { [k: string]: boolean } = {};
    private joyV: Vec3 | null = null;           // 摇杆方向(归一)
    private joyBase: Vec3 | null = null;
    private joyG: Graphics | null = null;
    private kdWx: ((r: any) => void) | null = null;
    private kuWx: ((r: any) => void) | null = null;
    private kdDom: ((e: any) => void) | null = null;
    private kuDom: ((e: any) => void) | null = null;
    private battleOpen = false;
    private tick: any = null;
    private timers: any[] = [];
    private frame = 0;
    private lastBump = 0;
    private decor: Array<{ w: FlipWord; role: string }> = [];
    private playerN: Node | null = null;
    private playerHold: Node | null = null;     // 主角帧容器(v218 像素动画)
    private camX = 0;
    private camY = 0;
    private dustT = 0;
    private stepT = 0;                     // v218b 脚步声节拍
    private lastFace = 1;
    private alive = false;
    // ---- v218 RPG 层 ----
    private rpgXp = 0;                          // 经验(等级=floor(sqrt(xp/40))+1)
    private rpgDex: { [art: string]: number } = {};   // 怪物图鉴
    private rpgRobots: boolean[] = [false, false, false, false, false, false, false];
    private lvLab: Label | null = null;         // HUD 等级徽章文字
    private xpFill: Graphics | null = null;     // HUD 经验条
    private questLab: Label | null = null;      // 任务横幅
    private dexOpen = false;
    private dexPanel: Node | null = null;
    // 任务机器人(当前未救出的第一只)
    private robotN: Node | null = null;         // 机器人+守卫 Boss 世界节点
    private robotChall: Node | null = null;     // 「挑战守卫」钮
    private robotStage = -1;                    // 当前任务序号(0 起)
    private robotPendingRescue = -1;             // 战胜后待救出的序号
    private followers: Node[] = [];             // 已救出机器人跟随队
    private trail: Vec3[] = [];                 // 玩家轨迹(跟随用)
    private trailT = 0;
    // 主角四向走路帧(像素): 0=南 1=东 2=北 3=西; [帧序列]
    private heroWalk: SpriteFrame[][] = [[], [], [], []];
    private heroIdle: SpriteFrame[] = [];
    private heroDir = 0;
    private heroFrameT = 0;
    private heroFrameI = 0;
    private moving = false;
    private autoWalk = false;               // v218 截图调试: 自动向东走
    private topLayer: Node | null = null;   // v218b 玩家/跟随/浮词顶层容器
    // ---- v219 行业标准判定清单 P0 落地 ----
    private gold = 0;                       // 金币(拾取经济伏笔)
    private goldLab: Label | null = null;   // HUD 金币计数
    private slots: Node[] = [];             // 七机器人收集槽位(常驻 HUD)
    private hintN: Node | null = null;      // 摇杆引导提示
    private movedOnce = false;
    private autoWalkT = 0;                  // 开场自动寻路秒数
    private coins = new Map<string, Array<{ n: Node; x: number; y: number }>>();
    private wanderers = new Map<string, { n: Node; btn: Node; wi: number; x: number; y: number }>();

    constructor(root: Node, host: RpgBridge, onExit: () => void) {
        this.root = root;
        this.host = host;
        this.onExit = onExit;
    }

    start(): void {
        this.alive = true;
        this.words = this.host.words() || [];
        if (!this.words.length) {
            Toast.show('词表还没准备好, 稍等再试', C.goldDark);
            this.finish();
            return;
        }
        for (const w of this.words) this.wordMap[w.w] = w;
        const saved = loadLocal(LAND_KEY) as { [w: string]: number } | null;
        if (saved) {
            for (const k of Object.keys(saved)) {
                if (saved[k] === 1) this.clearedMap[k] = 1;
            }
        }
        this.loadRpgSave();
        this.frontier = Math.max(1, Math.min(Math.floor(this.host.prog() || 1),
            this.words.length));
        this.buildPath();
        if (this.frontier < this.pts.length) {
            this.fenceX = this.pts[this.frontier].x;
        }
        const posSaved = loadLocal(POS_KEY) as { x?: number; y?: number } | null;
        if (posSaved && typeof posSaved.x === 'number'
            && typeof posSaved.y === 'number') {
            this.px = posSaved.x;
            this.py = posSaved.y;
        }
        this.tIdx = this.idxByX(Math.max(0, this.px));
        // v218 截图调试参数(H5): &pos=x,y 起始位置 / &walk=1 自动向东走 /
        // &battle=1 进图 1.5s 自动挑战首个地标(无头浏览器自审画面闭环)
        try {
            if (typeof location !== 'undefined' && location.search) {
                const mp = /pos=(-?\d+),(-?\d+)/.exec(location.search);
                if (mp) {
                    this.px = Math.max(0, Number(mp[1]));
                    this.py = Number(mp[2]);
                    this.tIdx = this.idxByX(this.px);
                }
                this.autoWalk = /walk=1/.test(location.search);
                if (/nofence=1/.test(location.search)) this.fenceX = Infinity;
                if (/battle=1/.test(location.search)) {
                    this.later(1500, () => {
                        if (!this.battleOpen && this.tIdx < this.frontier) {
                            this.onChallenge(this.tIdx, -1);
                        }
                    });
                }
            }
        } catch (e) { /* 非浏览器环境静默 */ }
        if (this.px > this.fenceX - FENCE_GAP) {
            this.px = Math.max(0, this.fenceX - FENCE_GAP);
        }
        this.pickDecor();
        this.buildShell();
        this.buildHudExtras();
        this.spawnPlayer();
        this.spawnFollowers();
        this.attachInput();
        this.loadHeroFrames();
        mgReport('rpgmap', { phase: 'open', prog: this.frontier,
            cleared: Object.keys(this.clearedMap).length,
            xp: this.rpgXp, robots: this.rpgRobots.filter(x => x).length });
        if (!loadLocal(STORY_KEY)) {
            saveLocal(STORY_KEY, { on: 1 });
            this.later(600, () => this.showStory());
        } else if (!loadLocal(HINT_KEY)) {
            saveLocal(HINT_KEY, { on: 1 });
            Toast.show('跟着金色箭头走, 去救第一个机器人!', C.green);
        }
        this.lastT = Date.now();
        this.tick = setInterval(() => this.onTick(), 33);
    }

    private lastT = 0;

    /* ---------- v218 RPG 存档/成长 ---------- */

    private loadRpgSave(): void {
        const sv = loadLocal(RPG_KEY) as
            { xp?: number; dex?: { [a: string]: number }; robots?: boolean[];
              gold?: number }
            | null;
        if (sv) {
            if (typeof sv.xp === 'number' && sv.xp > 0) this.rpgXp = Math.floor(sv.xp);
            if (typeof sv.gold === 'number' && sv.gold > 0) {
                this.gold = Math.floor(sv.gold);
            }
            if (sv.dex) {
                for (const k of Object.keys(sv.dex)) {
                    if (sv.dex[k] === 1) this.rpgDex[k] = 1;
                }
            }
            if (Array.isArray(sv.robots)) {
                for (let k = 0; k < 7; k++) {
                    this.rpgRobots[k] = sv.robots[k] === true;
                }
            }
        }
    }

    private saveRpg(): void {
        saveLocal(RPG_KEY, { xp: this.rpgXp, dex: this.rpgDex,
            robots: this.rpgRobots, gold: this.gold });
    }

    private heroStats(): RpgHero {
        const level = rpgLevelOf(this.rpgXp);
        return { xp: this.rpgXp, level: level,
            attack: 6 + 2 * level, maxHp: 20 + 4 * level };
    }

    /** 当前任务序号(第一只未救出的机器人), 全救完=-1 */
    private questStage(): number {
        return this.rpgRobots.indexOf(false);
    }

    /** 第 k 只机器人的地标序号(语程 (k+1)/8 处) */
    private questTargetIdx(k: number): number {
        return Math.min(this.words.length - 1,
            Math.round((k + 1) * this.words.length / 8));
    }

    private buildHudExtras(): void {
        const page = this.page!;
        // 任务横幅(顶部中央)
        const q = label('', 22, C.ink, true);
        q.setPosition(0, 618, 0);   // v219b 顶行移出按钮区(原 596 与 Lv.1 重叠)
        (q.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
        q.getComponent(UITransform)!.setContentSize(440, 34);
        page.addChild(q);
        this.questLab = q.getComponent(Label)!;
        this.refreshQuest();
        // 等级徽章+经验条(左上, 退出钮右侧)
        const lv = label('Lv.' + rpgLevelOf(this.rpgXp), 28, C.ink, true);
        lv.setPosition(-140, 590, 0);
        page.addChild(lv);
        this.lvLab = lv.getComponent(Label)!;
        const barBg = panel(96, 14, new Color(60, 48, 40, 200), 6, false);
        barBg.setPosition(-140, 562, 0);
        page.addChild(barBg);
        const fg = uiNode('xpFill');
        fg.addComponent(UITransform).setContentSize(90, 9);
        const xg = fg.addComponent(Graphics);
        barBg.addChild(fg);
        this.xpFill = xg;
        this.paintXp();
        // 图鉴按钮(右上)
        circleButton(page, 34, 'menu', C.btnSoft, C.ink,
            () => { sfx('click'); this.buildDex(); }, 36, '📖')
            .setPosition(270, 590, 0);
        // v219 静音钮(家长侧安全垫: 脚步声可关, mg_sound_v1 全局闸)
        const mute = circleButton(page, 30, 'notifications', C.btnSoft, C.ink,
            () => {
                const on = soundOn();
                setSoundOn(!on);
                Toast.show(!on ? '音效已开' : '音效已关', C.green);
                this.refreshMuteIcon(mute, !on);
                if (!on) sfx('click');
            }, 30, '🔔');
        mute.setPosition(210, 590, 0);
        this.refreshMuteIcon(mute, soundOn());
        // v219 金币计数器(拾取经济, bounce 反馈)
        const gc = uiNode('goldchip');
        gc.addComponent(UITransform).setContentSize(110, 44);
        const gcg = gc.addComponent(Graphics);
        drawCoinShape(gcg, 30);
        const gl = label(String(this.gold), 26, C.goldDark, true);
        gl.setPosition(26, 0, 0);
        gc.addChild(gl);
        this.goldLab = gl.getComponent(Label)!;
        gc.setPosition(270, 540, 0);
        page.addChild(gc);
        // v219 七机器人编队槽位(收集主线常驻可见)
        for (let k = 0; k < 7; k++) {
            const slot = uiNode('slot' + k);
            slot.addComponent(UITransform).setContentSize(32, 32);
            slot.setPosition(-246 + k * 36, 528, 0);
            page.addChild(slot);
            this.slots[k] = slot;
            this.paintSlot(k);
        }
        // v219 摇杆引导(首次移动前常显)
        const hint = label('☝ 按住屏幕拖动就能走', 22, C.card, true);
        hint.setPosition(0, -560, 0);
        page.addChild(hint);
        this.hintN = hint;
    }

    /** v219 编队槽位: 已救出=像素机器人, 未救出=灰圈问号 */
    private paintSlot(k: number): void {
        const slot = this.slots[k];
        if (!slot || !slot.isValid) return;
        slot.destroyAllChildren();
        if (this.rpgRobots[k]) {
            const hold = uiNode('slotimg');
            hold.addComponent(UITransform).setContentSize(30, 30);
            const sp = hold.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            slot.addChild(hold);
            rpgLoadArt(sp, hold, 'robot_' + ROBOT_NAMES[k], 30, 384, true);
        } else {
            const g = slot.addComponent(Graphics);
            g.fillColor = new Color(120, 112, 104, 200);
            g.circle(0, 0, 14);
            g.fill();
            const q = label('?', 22, C.card, true);
            slot.addChild(q);
        }
    }

    /** v219 静音钮图标换装 */
    private refreshMuteIcon(btn: Node, on: boolean): void {
        const ic = btn.getChildByName('ic');
        if (ic && ic.isValid) ic.destroy();
        iconSprite(btn, 'notifications', 30, on ? C.ink : C.ink2,
            on ? '🔔' : '🔕');
    }

    /** v219 金币计数 bounce */
    private paintGold(): void {
        if (this.goldLab) {
            this.goldLab.string = String(this.gold);
            if (this.goldLab.node.isValid) pulse(this.goldLab.node);
        }
    }

    private paintXp(): void {
        if (!this.xpFill) return;
        const g = this.xpFill.getComponent(Graphics) || this.xpFill;
        const lvl = rpgLevelOf(this.rpgXp);
        const lo = 40 * (lvl - 1) * (lvl - 1);
        const hi = 40 * lvl * lvl;
        const pct = Math.max(0, Math.min(1,
            (this.rpgXp - lo) / Math.max(1, hi - lo)));
        g.clear();
        g.fillColor = C.gold;
        g.roundRect(-45, -4.5, 90 * pct, 9, 4);
        g.fill();
        if (this.lvLab) this.lvLab.string = 'Lv.' + lvl;
    }

    private refreshQuest(): void {
        if (!this.questLab) return;
        const k = this.questStage();
        if (k < 0) {
            this.questLab.string = '七个机器人全部归队! 继续向东探索吧!';
            return;
        }
        const ti = this.questTargetIdx(k);
        const distWords = Math.max(0, ti - this.idxByX(this.px));
        this.questLab.string = '任务 ' + (k + 1) + '/7 · 救回「'
            + ROBOT_NAMES[k] + '」· 向东 ' + distWords + ' 词';
    }

    /** 开场剧情卡(首次进入) */
    private showStory(): void {
        if (this.battleOpen || this.dexOpen) return;
        const card = panel(640, 520, C.card, 24, true);
        card.setPosition(0, 20, 0);
        this.page!.addChild(card);
        const t = label('冒险的开始', 44, C.green, true);
        t.setPosition(0, 208, 0);
        card.addChild(t);
        STORY_LINES.forEach((ln, i) => {
            const en = label(ln[0], 28, C.ink, true);
            en.setPosition(0, 140 - i * 84, 0);
            (en.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
            en.getComponent(UITransform)!.setContentSize(560, 40);
            card.addChild(en);
            const cn = label(ln[1], 26, C.ink2, false);
            cn.setPosition(0, 110 - i * 84, 0);
            (cn.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
            cn.getComponent(UITransform)!.setContentSize(560, 34);
            card.addChild(cn);
        });
        const go = button(card, 300, 88, '开始冒险!', C.green, C.card, () => {
            sfx('rpg_quest.wav');
            card.destroy();
            // v219 治「像在学习」: 10 秒内玩家已在走——自动向东 4 秒,
            // 剧情以 Toast 滴漏, 不再是读字墙
            this.autoWalkT = 4;
            this.later(1000, () => Toast.show(
                'Kai: 先沿大路向东, 救回第一个机器人!', C.ink));
            this.later(4200, () => Toast.show(
                '看到词牌就点 ⚔ 打怪赢经验!', C.green));
        }, 34);
        go.setPosition(0, -206, 0);
        popIn(card, 0.1, 0.3);
    }

    /** 图鉴面板(怪物收集+主角成长一览) */
    private buildDex(): void {
        if (this.dexOpen) return;
        this.dexOpen = true;
        const page = this.dexPanel = uiNode('dex');
        page.addComponent(UITransform).setContentSize(maskW(), 1500);
        page.addChild(fillRect(maskW(), 1500, new Color(30, 22, 16, 170)));
        const card = panel(640, 900, C.card, 24, true);
        card.setPosition(0, 20, 0);
        page.addChild(card);
        const cnt = Object.keys(this.rpgDex).length;
        const t = label('怪物图鉴 ' + cnt + '/' + MONSTERS.length
            + ' · Lv.' + rpgLevelOf(this.rpgXp)
            + ' · 经验 ' + this.rpgXp, 32, C.ink, true);
        t.setPosition(0, 408, 0);
        card.addChild(t);
        const sub = label('打败怪兽就能收进图鉴! 机器人编队 '
            + this.rpgRobots.filter(x => x).length + '/7', 24, C.ink2, false);
        sub.setPosition(0, 366, 0);
        card.addChild(sub);
        MONSTERS.forEach((wd, i) => {
            const col = i % 2;
            const row = Math.floor(i / 2);
            const w = this.wordMap[wd];
            const got = w && this.rpgDex[w.art] === 1;
            const cell = uiNode('dexcell');
            cell.addComponent(UITransform).setContentSize(280, 116);
            cell.setPosition(col * 290 - 145, 296 - row * 122, 0);
            card.addChild(cell);
            const hold = uiNode('deximg');
            hold.addComponent(UITransform).setContentSize(92, 92);
            hold.setPosition(-84, 0, 0);
            const sp = hold.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            cell.addChild(hold);
            if (w && w.art) {
                rpgLoadArt(sp, hold, w.art, 90);   // 图鉴=原图
                if (!got) {
                    const op = hold.addComponent(UIOpacity);
                    op.opacity = 40;
                }
            }
            const nm = label(got ? dispWord(w ? w.w : wd) : '???',
                28, got ? C.ink : C.ink2, true);
            nm.setPosition(40, 16, 0);
            cell.addChild(nm);
            const cn2 = label(got ? (w ? w.cn : '') : '还没打败过',
                22, C.ink2, false);
            cn2.setPosition(40, -20, 0);
            (cn2.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
            cn2.getComponent(UITransform)!.setContentSize(170, 28);
            cell.addChild(cn2);
        });
        const close = button(card, 260, 80, '关闭', C.btnSoft, C.ink, () => {
            sfx('click');
            this.dexOpen = false;
            if (this.dexPanel && this.dexPanel.isValid) this.dexPanel.destroy();
            this.dexPanel = null;
        }, 30);
        close.setPosition(0, -398, 0);
        this.page!.addChild(page);
        popIn(card, 0.05, 0.25);
    }

    /* ---------- 世界生成 ---------- */

    private buildPath(): void {
        let x = 0, y = 0;
        for (let i = 0; i < this.words.length; i++) {
            this.pts.push(new Vec3(x, y, 0));
            const a = 0.30 * Math.sin(i * 0.021 + 1.7)
                + 0.22 * Math.sin(i * 0.0063 + 4.2);
            x += Math.cos(a) * STEP;
            y += Math.sin(a) * STEP;
        }
    }

    /** 环境布置词解析: 只收词库存在的词, 按角色分组(图片双角色之二) */
    private pickDecor(): void {
        const byRole: { [r: string]: FlipWord[] } = {};
        for (const [wd, role] of DECOR_TBL) {
            const w = this.wordMap[wd];
            if (w && w.art) {
                if (!byRole[role]) byRole[role] = [];
                byRole[role].push(w);
            }
        }
        this.decor = [];
        for (const r of Object.keys(ROLE_CFG)) {
            for (const w of (byRole[r] || [])) this.decor.push({ w: w, role: r });
        }
    }

    private buildShell(): void {
        const page = this.page = uiNode('rpgmap');
        page.addComponent(UITransform).setContentSize(maskW(), 1500);
        page.addChild(fillRect(maskW(), 1500, new Color(142, 186, 108, 255)));
        const world = this.worldN = uiNode('world');
        world.addComponent(UITransform);
        page.addChild(world);
        // v218b 玩家/跟随队/尘土顶层容器: chunk 节点后建恒在玩家之上,
        // 玩家层每次建块后抬到最高——「走路看不到主角」的真因就是层序
        const top = this.topLayer = uiNode('toplayer');
        top.addComponent(UITransform);
        world.addChild(top);
        const exit = circleButton(page, 40, 'arrow-back-2', C.btnSoft, C.ink,
            () => { sfx('click'); this.finish(); }, 44, '◁');
        exit.setPosition(-240, 590, 0);
        const arrow = label('➤', 44, C.gold, true);
        arrow.active = false;
        page.addChild(arrow);
        this.arrowN = arrow;
        this.root.addChild(page);
    }

    private chunkKey(cx: number, cy: number): string {
        return cx + ',' + cy;
    }

    /** 建 chunk: 地形块 + 路砖 + 地标 + 环境布置(全确定性) */
    private buildChunk(cx: number, cy: number): void {
        const world = this.worldN!;
        const grp: Node[] = [];
        const key = this.chunkKey(cx, cy);
        // 地形(v218 有机草地: 底色整片+大有机色斑+深色丛影+草叶+花点)
        const terr = uiNode('terr' + key);
        terr.addComponent(UITransform);
        terr.setPosition(cx * CHUNK + CHUNK / 2, cy * CHUNK + CHUNK / 2, 0);
        const tg = terr.addComponent(Graphics);
        const bandIdx = Math.floor(this.idxByX(cx * CHUNK + CHUNK / 2) / 200);
        const pal = PALETTES[bandIdx % PALETTES.length];
        const g0 = new Color(pal.grass[0][0], pal.grass[0][1], pal.grass[0][2], 255);
        const g1 = new Color(pal.grass[1][0], pal.grass[1][1], pal.grass[1][2], 255);
        const g2 = new Color(pal.grass[2][0], pal.grass[2][1], pal.grass[2][2], 255);
        const gDark = new Color(
            Math.round(pal.grass[2][0] * 0.82),
            Math.round(pal.grass[2][1] * 0.82),
            Math.round(pal.grass[2][2] * 0.82), 255);
        // v218b 分层: 底色兜底层(最下)→预平铺草纹理→半透明细节层——
        // 此前不透明底色画在 tile 上层把它整个盖住(截图实证)
        const tb = uiNode('terrbase' + key);
        tb.addComponent(UITransform);
        tb.setPosition(cx * CHUNK + CHUNK / 2, cy * CHUNK + CHUNK / 2, 0);
        const tbg = tb.addComponent(Graphics);
        tbg.fillColor = g0;
        tbg.rect(-CHUNK / 2, -CHUNK / 2, CHUNK, CHUNK);
        tbg.fill();
        world.addChild(tb);
        grp.push(tb);
        // 像素草底(预平铺 1024 纹理, tile 加载失败时底层 g0 兜底)
        const grass = uiNode('grass' + key);
        grass.addComponent(UITransform).setContentSize(CHUNK, CHUNK);
        grass.setPosition(cx * CHUNK + CHUNK / 2, cy * CHUNK + CHUNK / 2, 0);
        const gsp = grass.addComponent(Sprite);
        gsp.sizeMode = Sprite.SizeMode.CUSTOM;
        world.addChild(grass);
        grp.push(grass);
        this.loadTileTo(gsp, 'grass1024');   // v218b 预平铺纹理(TILED 不渲染)
        // 大有机色斑: 4 团圆簇(半透明压在 tile 上保色调分区)
        for (let b = 0; b < 4; b++) {
            const hb = hsh(cx, cy, b * 31 + 7, 101);
            const bx = -CHUNK / 2 + (hb >> 4) % CHUNK;
            const by = -CHUNK / 2 + (hb >> 12) % CHUNK;
            tg.fillColor = new Color(
                b % 2 === 0 ? g1.r : g2.r,
                b % 2 === 0 ? g1.g : g2.g,
                b % 2 === 0 ? g1.b : g2.b, 110);
            for (let c = 0; c < 5; c++) {
                const hc = hsh(cx, cy, b * 17 + c, 211);
                tg.circle(bx + ((hc >> 4) % 340) - 170,
                    by + ((hc >> 12) % 340) - 170, 60 + (hc >> 20) % 110);
                tg.fill();
            }
        }
        // 深色丛影(灌木底): 3 小团深绿圆簇(半透明)
        for (let b = 0; b < 3; b++) {
            const hb = hsh(cx, cy, b * 53 + 3, 307);
            const bx = -CHUNK / 2 + (hb >> 4) % CHUNK;
            const by = -CHUNK / 2 + (hb >> 12) % CHUNK;
            tg.fillColor = new Color(gDark.r, gDark.g, gDark.b, 120);
            for (let c = 0; c < 3; c++) {
                const hc = hsh(cx, cy, b * 19 + c, 401);
                tg.circle(bx + ((hc >> 4) % 160) - 80,
                    by + ((hc >> 12) % 160) - 80, 26 + (hc >> 20) % 34);
                tg.fill();
            }
        }
        // 草叶簇
        tg.strokeColor = new Color(gDark.r, gDark.g, gDark.b, 150);
        tg.lineWidth = 3;
        tg.lineCap = Graphics.LineCap.ROUND;
        for (let t = 0; t < 16; t++) {
            const ht = hsh(cx, cy, t * 71 + 5, 503);
            const tx2 = -CHUNK / 2 + (ht >> 4) % CHUNK;
            const ty2 = -CHUNK / 2 + (ht >> 12) % CHUNK;
            for (let b2 = -1; b2 <= 1; b2++) {
                tg.moveTo(tx2 + b2 * 5, ty2);
                tg.lineTo(tx2 + b2 * 9, ty2 + 12);
            }
            tg.stroke();
        }
        // 花点
        for (let f = 0; f < 22; f++) {
            const hf = hsh(cx, cy, f * 23 + 9, 601);
            tg.fillColor = FLOWERS[hf % FLOWERS.length];
            tg.circle(-CHUNK / 2 + (hf >> 4) % CHUNK,
                -CHUNK / 2 + (hf >> 14) % CHUNK, 5 + (hf >> 22) % 3);
            tg.fill();
        }
        world.addChild(terr);
        grp.push(terr);
        // 池塘(蓝双色+浅边, 有鸭子词就落一只鸭)
        const hp = hsh(cx, cy, 8, 701);
        if (hp % 2 === 0) {
            const px2 = cx * CHUNK + 260 + (hp >> 6) % (CHUNK - 620);
            const py2 = cy * CHUNK + 260 + (hp >> 14) % (CHUNK - 620);
            const nearRoad = Math.abs(this.pts[this.idxByX(px2)].y - py2) < 330;
            if (!nearRoad) {
                const pond = uiNode('pond' + key);
                pond.addComponent(UITransform);
                pond.setPosition(px2, py2, 0);
                const pg = pond.addComponent(Graphics);
                pg.fillColor = shade(new Color(110, 178, 216, 255), 0.8);
                pg.ellipse(0, -8, 460, 300);
                pg.fill();
                pg.fillColor = new Color(126, 190, 226, 255);
                pg.ellipse(0, 0, 430, 264);
                pg.fill();
                pg.fillColor = new Color(170, 214, 238, 255);
                pg.ellipse(-60, 40, 210, 110);
                pg.fill();
                world.addChild(pond);
                grp.push(pond);
                const duckW = this.wordMap['duck'] || this.wordMap['fish'];
                if (duckW && duckW.art) {
                    const dk = uiNode('pondpet');
                    dk.addComponent(UITransform).setContentSize(120, 120);
                    dk.setPosition(px2 - 120, py2 + 60, 0);
                    const dsp = dk.addComponent(Sprite);
                    dsp.sizeMode = Sprite.SizeMode.CUSTOM;
                    rpgLoadArt(dsp, dk, duckW.art, 118);   // v219c 单词图片全用原图(用户拍板)
                    world.addChild(dk);
                    grp.push(dk);
                }
            }
        }
        // 语料库序大道(圆头双描边+路面细节)
        const x0 = cx * CHUNK - STEP, x1 = (cx + 1) * CHUNK + STEP;
        const i0 = this.idxByX(x0), i1 = this.idxByX(x1);
        const road = uiNode('road' + key);
        road.addComponent(UITransform);
        road.setPosition(0, 0, 0);
        const rg = road.addComponent(Graphics);
        rg.lineCap = Graphics.LineCap.ROUND;
        rg.lineJoin = Graphics.LineJoin.ROUND;
        rg.strokeColor = shade(ROAD, 0.78);
        rg.lineWidth = 60;
        const s0 = Math.max(0, i0 - 1);
        const s1 = Math.min(this.pts.length - 2, i1 + 1);
        rg.moveTo(this.pts[s0].x, this.pts[s0].y);
        for (let i = s0 + 1; i <= s1; i++) {
            rg.lineTo(this.pts[i].x, this.pts[i].y);
        }
        rg.stroke();
        rg.strokeColor = ROAD;
        rg.lineWidth = 48;
        rg.moveTo(this.pts[s0].x, this.pts[s0].y);
        for (let i = s0 + 1; i <= s1; i++) {
            rg.lineTo(this.pts[i].x, this.pts[i].y);
        }
        rg.stroke();
        for (let i = s0; i <= s1; i++) {
            const a = this.pts[i], b = this.pts[i + 1];
            const dx2 = b.x - a.x, dy2 = b.y - a.y;
            const len = Math.sqrt(dx2 * dx2 + dy2 * dy2) || 1;
            const ux = dx2 / len, uy = dy2 / len;
            const pxn = -uy, pyn = ux;
            const n2 = Math.max(2, Math.round(len / 52));
            for (let d = 1; d < n2; d++) {
                const mx = a.x + dx2 * d / n2;
                const my = a.y + dy2 * d / n2;
                const hd = hsh(i, d, 3, 809);
                rg.fillColor = shade(ROAD, 1.14);
                rg.circle(mx + pxn * 2, my + pyn * 2, 4);
                rg.fill();
                if (hd % 3 === 0) {
                    rg.fillColor = shade(ROAD, 0.68);
                    const side = (hd >> 5) % 2 ? 1 : -1;
                    rg.circle(mx + pxn * side * 24, my + pyn * side * 24, 5);
                    rg.fill();
                }
            }
        }
        world.addChild(road);
        grp.push(road);
        // 地标(语料库序落位, 围栏外锁定)
        const bucket: number[] = [];
        for (let i = Math.max(0, i0); i <= Math.min(this.pts.length - 1, i1); i++) {
            const p = this.pts[i];
            if (p.x < cx * CHUNK - 200 || p.x > (cx + 1) * CHUNK + 200
                || p.y < cy * CHUNK - 200 || p.y > (cy + 1) * CHUNK + 200) {
                continue;
            }
            bucket.push(i);
            const lm = this.makeLandmark(i);
            world.addChild(lm);
            grp.push(lm);
        }
        this.lmByChunk.set(key, bucket);
        this.buildDecor(cx, cy, world, grp);
        this.buildTownArch(cx, cy, world, grp);
        this.chunks.set(key, grp);
        this.maybeBuildFence(cx, cy, world, grp);
        // v218 任务机器人(当前未救出的第一只, 随所在 chunk 懒建)
        this.maybeBuildRobot(cx, cy, world, grp);
        // v219 金币拾取(治瞎跑: 行走即刻有奖励; 路缘 60px 内 3-5 枚)
        this.spawnCoins(cx, cy, world, grp);
        // v219 游荡旧词怪(复习长在玩法里: 已清地标词 10% 概率刷一只)
        this.spawnWanderer(cx, cy, world, grp);
    }

    /** v219 金币: 程序画铜钱(Theme.drawCoinShape), 路缘散布, 走近自动收 */
    private spawnCoins(cx: number, cy: number, world: Node, grp: Node[]): void {
        const hc = hsh(cx, cy, 91, 1103);
        const cnt = 3 + hc % 3;
        const list: Array<{ n: Node; x: number; y: number }> = [];
        const x0 = cx * CHUNK, x1 = (cx + 1) * CHUNK;
        const i0 = this.idxByX(x0), i1 = this.idxByX(x1);
        for (let k = 0; k < cnt; k++) {
            const hk = hsh(cx, cy, k * 13 + 3, 1201);
            const wx = x0 + (hk >> 4) % CHUNK;
            const ni = Math.min(this.pts.length - 1, Math.max(0, this.idxByX(wx)));
            const side = ((hk >> 8) % 2) ? 1 : -1;
            const wy = this.pts[ni].y + side * (40 + (hk >> 12) % 60);
            if (Math.abs(wy) > 1e7) continue;
            const n = uiNode('coin' + key2(cx, cy, k));
            n.addComponent(UITransform);
            const g = n.addComponent(Graphics);
            drawCoinShape(g, 34);
            n.setPosition(wx, wy, 0);
            tween(n).to(0.5, { y: wy + 8 }, { easing: 'sineInOut' })
                .to(0.5, { y: wy }, { easing: 'sineInOut' })
                .union().repeatForever().start();
            world.addChild(n);
            grp.push(n);
            list.push({ n: n, x: wx, y: wy });
        }
        this.coins.set(this.chunkKey(cx, cy), list);
    }

    /** v219 游荡旧词怪: 已清地标的词+怪组合路边游荡, 走近可挑战(复习) */
    private spawnWanderer(cx: number, cy: number,
                          world: Node, grp: Node[]): void {
        const clearedIdx: number[] = [];
        for (let i = 0; i < Math.min(this.frontier, this.words.length); i++) {
            if (this.clearedMap[this.words[i].w]) clearedIdx.push(i);
        }
        if (clearedIdx.length < 3) return;
        const hw = hsh(cx, cy, 77, 1301);
        if (hw % 10 !== 0) return;   // 10% 每块
        const wi = clearedIdx[hw % clearedIdx.length];
        const wx = cx * CHUNK + (hw >> 6) % CHUNK;
        const ni = Math.min(this.pts.length - 1, Math.max(0, this.idxByX(wx)));
        const side = ((hw >> 10) % 2) ? 1 : -1;
        const wy = this.pts[ni].y + side * (150 + (hw >> 14) % 130);
        const n = uiNode('wand' + key2(cx, cy, wi));
        n.addComponent(UITransform);
        const mon = uiNode('wandm');
        mon.addComponent(UITransform).setContentSize(120, 120);
        const msp = mon.addComponent(Sprite);
        msp.sizeMode = Sprite.SizeMode.CUSTOM;
        n.addChild(mon);
        const mw = this.monsterFor(wi);
        rpgLoadArt(msp, mon, mw.art, 116);   // 游荡怪=原图
        tween(n).to(0.6, { y: wy + 10 }, { easing: 'sineInOut' })
            .to(0.6, { y: wy - 10 }, { easing: 'sineInOut' })
            .union().repeatForever().start();
        const btn = circleButton(n, 38, 'swords', C.gold, C.card,
            () => this.onChallenge(wi, -1), 42, '⚔');
        btn.setPosition(0, 96, 0);
        btn.active = false;
        world.addChild(n);
        grp.push(n);
        this.wanderers.set(this.chunkKey(cx, cy),
            { n: n, btn: btn, wi: wi, x: wx, y: wy });
    }

    /** PixelLab 草 tile 装载到 TILED Sprite(tile_<名>.png) */
    private loadTileTo(sp: Sprite, name: string): void {
        rpgLoadPixel(pixelArtUrl('tile_' + name), (img) => {
            if (!img || !sp.isValid) return;
            const sf = pixFrame(img);
            if (sf) sp.spriteFrame = sf;
        });
    }

    private idxByX(x: number): number {
        let lo = 0, hi = this.pts.length - 1;
        while (lo < hi) {
            const mid = (lo + hi) >> 1;
            if (this.pts[mid].x < x) lo = mid + 1; else hi = mid;
        }
        return lo;
    }

    private makeLandmark(i: number): Node {
        const p = this.pts[i];
        const w = this.words[i];
        const n = uiNode('lm' + i);
        n.addComponent(UITransform);
        n.setPosition(p.x, p.y, 0);
        const g = n.addComponent(Graphics);
        // 场景圈+花点
        g.fillColor = new Color(255, 255, 244, 42);
        g.ellipse(0, -40, 256, 104);
        g.fill();
        for (let d = 0; d < 3; d++) {
            const dh = hsh(i, d * 7 + 3, 11, 29);
            g.fillColor = FLOWERS[dh % FLOWERS.length];
            g.circle(-110 + dh % 220, -30 - (dh >> 7) % 30, 6);
            g.fill();
        }
        g.fillColor = new Color(60, 40, 20, 50);
        g.circle(0, -54, 58);
        g.fill();
        // 石基展台
        g.fillColor = new Color(120, 118, 112, 255);
        g.circle(0, -50, 52);
        g.fill();
        g.fillColor = new Color(150, 148, 142, 255);
        g.circle(0, -44, 48);
        g.fill();
        g.strokeColor = new Color(100, 98, 94, 255);
        g.lineWidth = 2;
        g.circle(0, -44, 48);
        g.stroke();
        const hold = uiNode('imgh');
        hold.addComponent(UITransform).setContentSize(150, 150);
        hold.setPosition(0, 36, 0);
        const sp = hold.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        n.addChild(hold);
        rpgLoadArt(sp, hold, w.art, 148);   // v218 词地标走软图链(全像素只覆盖世界素材)
        const sign = panel(176, 50, new Color(228, 198, 146, 255), 10, true);
        sign.setPosition(0, -82, 0);
        n.addChild(sign);
        const locked = i >= this.frontier;
        const cleared = !!this.clearedMap[w.w];
        const wt = label(locked ? '???' : dispWord(w.w), 30, C.ink, true);
        sign.addChild(wt);
        const badge = label('✔', 40, C.gold, true);
        badge.setPosition(58, 100, 0);
        badge.active = cleared;
        n.addChild(badge);
        if (locked) {
            const op = hold.addComponent(UIOpacity);
            op.opacity = 90;
        } else if (cleared) {
            const op = hold.addComponent(UIOpacity);
            op.opacity = 205;
        }
        const btn = circleButton(n, 42, 'swords', C.green, C.card,
            () => this.onChallenge(i, -1), 46, '⚔');
        btn.setPosition(0, 140, 0);
        btn.active = false;
        this.challs.set(i, btn);
        // 展台两侧伴植
        const plants = this.decor.filter(d => d.role === 'plant');
        if (plants.length) {
            const pL = plants[hsh(i, 1, 5, 907) % plants.length];
            const pR = plants[hsh(i, 2, 9, 911) % plants.length];
            const mkSide = (dw: { w: FlipWord }, sx: number, sy: number,
                            sz: number) => {
                const pn = uiNode('venue');
                pn.addComponent(UITransform).setContentSize(sz, sz);
                pn.setPosition(sx, sy, 0);
                const psp = pn.addComponent(Sprite);
                psp.sizeMode = Sprite.SizeMode.CUSTOM;
                rpgLoadArt(psp, pn, dw.w.art, sz - 4, 192, true);
                n.addChild(pn);
            };
            mkSide(pL, -186, -4, 84);
            mkSide(pR, 188, -16, 92);
        }
        this.lmNodes.set(i, { n: n, hold: hold, badge: badge });
        return n;
    }

    /** 环境布置: 每角色按 chunk hash 决定数量与位置(点它读词, 环境即词库) */
    private buildDecor(cx: number, cy: number, world: Node, grp: Node[]): void {
        if (!this.decor.length) return;
        let placed = 0;
        const roles = Object.keys(ROLE_CFG);
        for (const role of roles) {
            const cfg = ROLE_CFG[role];
            const pool = this.decor.filter(d => d.role === role);
            if (!pool.length) continue;
            const h = hsh(cx, cy, 31, role.length * 977);
            const cnt = cfg.lo + (h % (cfg.hi - cfg.lo + 1));
            for (let k = 0; k < cnt && placed < 20; k++) {
                const w = pool[hsh(cx, cy, k + 5, role.length) % pool.length];
                const hx = hsh(cx, cy, k * 3 + 1, 17);
                const hy = hsh(cx, cy, k * 3 + 2, 29);
                let wx = cx * CHUNK + (hx % (CHUNK - 160)) + 80;
                let wy = cy * CHUNK + (hy % (CHUNK - 160)) + 80;
                const ni = Math.min(this.pts.length - 1, Math.max(0, this.idxByX(wx)));
                if (role === 'building') {
                    const side = ((hx >> 4) % 2) ? 1 : -1;
                    wy = this.pts[ni].y + side * (300 + (hx >> 6) % 120);
                    wy = Math.max(cy * CHUNK + 120,
                        Math.min((cy + 1) * CHUNK - 120, wy));
                } else if (role !== 'sky') {
                    const side = ((hx >> 4) % 2) ? 1 : -1;
                    wy = this.pts[ni].y + side * (110 + (hx >> 6) % 170);
                    wy = Math.max(cy * CHUNK + 80,
                        Math.min((cy + 1) * CHUNK - 80, wy));
                }
                for (let d = -1; d <= 1; d++) {
                    const j = Math.min(this.pts.length - 1,
                        Math.max(0, ni + d));
                    if (Math.abs(this.pts[j].x - wx) < 210
                        && Math.abs(this.pts[j].y - wy) < 190) {
                        wx += 230;
                    }
                }
                const n = uiNode('dc');
                n.addComponent(UITransform).setContentSize(cfg.sz, cfg.sz);
                n.setPosition(wx, wy, 0);
                const sp = n.addComponent(Sprite);
                sp.sizeMode = Sprite.SizeMode.CUSTOM;
                rpgLoadArt(sp, n, w.w.art, cfg.sz);   // v219c 单词图片全用原图
                n.on(Node.EventType.TOUCH_END, () => {
                    if (this.battleOpen) return;
                    loadAudio(audioUrl(w.w.au), (clip) => {
                        if (!clip) return;
                        try { clip.playOneShot(1); }
                        catch (e) { try { clip.play(); } catch (_) { /* 静默 */ } }
                    });
                    burst(this.page!, new Vec3(
                        n.position.x + this.worldN!.position.x,
                        n.position.y + this.worldN!.position.y, 0),
                        [C.gold, C.green], 6);
                    const t = label(dispWord(w.w.w), 30, C.ink, true);
                    t.setPosition(wx, wy + cfg.sz / 2 + 24, 0);
                    this.topLayer!.addChild(t);
                    tween(t).by(0.9, { y: 60 }).start();
                    this.later(900, () => { if (t.isValid) t.destroy(); });
                });
                if (role === 'critter') {
                    tween(n).to(0.55, { y: wy + 14 }, { easing: 'sineInOut' })
                        .to(0.55, { y: wy }, { easing: 'sineInOut' })
                        .union().repeatForever().start();
                } else if (role === 'sky') {
                    const dir = ((hx >> 8) % 2) ? 1 : -1;
                    tween(n).to(7, { x: wx + dir * 56 }, { easing: 'sineInOut' })
                        .to(7, { x: wx }, { easing: 'sineInOut' })
                        .union().repeatForever().start();
                }
                world.addChild(n);
                grp.push(n);
                placed++;
            }
        }
    }

    /** 镇门: 每 200 词一座拱门(镇名+gate 词图+门旁建筑) */
    private buildTownArch(cx: number, cy: number,
                          world: Node, grp: Node[]): void {
        const bands = Math.floor(this.pts.length / 200);
        for (let b = 1; b <= bands; b++) {
            const idx = b * 200;
            if (idx >= this.pts.length) break;
            const p = this.pts[idx];
            if (p.x < cx * CHUNK - 150 || p.x > (cx + 1) * CHUNK + 150
                || p.y < cy * CHUNK - 150 || p.y > (cy + 1) * CHUNK + 150) {
                continue;
            }
            const n = uiNode('arch' + b);
            n.addComponent(UITransform);
            n.setPosition(p.x, p.y, 0);
            const g = n.addComponent(Graphics);
            g.fillColor = new Color(150, 106, 66, 255);
            g.rect(-140, -30, 22, 170);
            g.rect(118, -30, 22, 170);
            g.rect(-152, 118, 304, 24);
            g.fill();
            g.strokeColor = new Color(110, 76, 46, 255);
            g.lineWidth = 2;
            g.rect(-152, 118, 304, 24);
            g.stroke();
            const name = TOWNS[b % TOWNS.length];
            const sign = panel(240, 54, C.card, 12, true);
            sign.setPosition(0, 84, 0);
            n.addChild(sign);
            const st = label('「' + name + '」', 28, C.ink, true);
            sign.addChild(st);
            const gateW = this.wordMap['gate'];
            if (gateW && gateW.art) {
                const hold = uiNode('gateimg');
                hold.addComponent(UITransform).setContentSize(84, 84);
                hold.setPosition(0, 176, 0);
                const sp = hold.addComponent(Sprite);
                sp.sizeMode = Sprite.SizeMode.CUSTOM;
                n.addChild(hold);
                rpgLoadArt(sp, hold, gateW.art, 82);
            }
            const builds = this.decor.filter(d => d.role === 'building');
            if (builds.length) {
                const bw = builds[hsh(b, 3, 13, 1013) % builds.length];
                const bn = uiNode('townbld');
                bn.addComponent(UITransform).setContentSize(250, 250);
                bn.setPosition(-320, 40, 0);
                const bsp = bn.addComponent(Sprite);
                bsp.sizeMode = Sprite.SizeMode.CUSTOM;
                rpgLoadArt(bsp, bn, bw.w.art, 246);
                world.addChild(bn);
                grp.push(bn);
            }
            world.addChild(n);
            grp.push(n);
        }
    }

    /** 围栏栅门(学过词全开放, 围栏外全是雾) */
    private maybeBuildFence(cx: number, cy: number,
                            world: Node, grp: Node[]): void {
        if (this.fenceN || this.frontier >= this.pts.length) return;
        const p = this.pts[this.frontier];
        if (p.x < cx * CHUNK - 200 || p.x > (cx + 1) * CHUNK + 200
            || p.y < cy * CHUNK - 200 || p.y > (cy + 1) * CHUNK + 200) {
            return;
        }
        const n = uiNode('fence');
        n.addComponent(UITransform);
        n.setPosition(p.x, p.y, 0);
        const g = n.addComponent(Graphics);
        g.fillColor = new Color(150, 106, 66, 255);
        g.rect(-96, -40, 18, 110);
        g.rect(78, -40, 18, 110);
        g.rect(-96, 40, 192, 14);
        g.rect(-96, 8, 192, 14);
        g.rect(-96, -24, 192, 14);
        g.fill();
        const gateW = this.wordMap['gate'] || this.wordMap['fence'];
        if (gateW && gateW.art) {
            const hold = uiNode('gateimg');
            hold.addComponent(UITransform).setContentSize(110, 110);
            hold.setPosition(0, 118, 0);
            const sp = hold.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            n.addChild(hold);
            rpgLoadArt(sp, hold, gateW.art, 108);
        }
        const sign = panel(320, 62, C.card, 12, true);
        sign.setPosition(0, -100, 0);
        n.addChild(sign);
        const fw = this.words[this.frontier];
        const st = label('大门锁住了! 去主线闯关学会「' + dispWord(fw.w)
            + ' ' + fw.cn + '」就能打开', 20, C.en, true);
        (st.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
        st.getComponent(UITransform)!.setContentSize(300, 50);
        sign.addChild(st);
        world.addChild(n);
        grp.push(n);
        this.fenceN = n;
    }

    /** v218 任务机器人: 当前未救出的第一只=像素机器人+守卫 Boss+挑战守卫钮 */
    private maybeBuildRobot(cx: number, cy: number,
                            world: Node, grp: Node[]): void {
        if (this.robotN || this.robotStage >= 0) return;
        const k = this.questStage();
        if (k < 0) return;
        const ti = this.questTargetIdx(k);
        if (ti >= this.frontier) return;   // 围栏外(还没学到那里)不出现
        const p = this.pts[ti];
        if (p.x < cx * CHUNK - 200 || p.x > (cx + 1) * CHUNK + 200
            || p.y < cy * CHUNK - 200 || p.y > (cy + 1) * CHUNK + 200) {
            return;
        }
        this.robotStage = k;
        const n = this.robotN = uiNode('robot' + k);
        n.addComponent(UITransform);
        n.setPosition(p.x + 120, p.y + 90, 0);
        // 守卫 Boss(拦在机器人前)
        const mon = uiNode('robotboss');
        mon.addComponent(UITransform).setContentSize(160, 160);
        mon.setPosition(-150, -30, 0);
        const msp = mon.addComponent(Sprite);
        msp.sizeMode = Sprite.SizeMode.CUSTOM;
        n.addChild(mon);
        const mw = this.monsterFor(ti);
        rpgLoadArt(msp, mon, mw.art, 156);   // 守卫怪物=原图
        tween(mon).to(0.6, { y: -22 }, { easing: 'sineInOut' })
            .to(0.6, { y: -38 }, { easing: 'sineInOut' })
            .union().repeatForever().start();
        // 机器人本体(像素立绘)
        const rb = uiNode('robotimg');
        rb.addComponent(UITransform).setContentSize(150, 150);
        rb.setPosition(30, 20, 0);
        const rsp = rb.addComponent(Sprite);
        rsp.sizeMode = Sprite.SizeMode.CUSTOM;
        n.addChild(rb);
        rpgLoadArt(rsp, rb, 'robot_' + ROBOT_NAMES[k], 146, 384, true);
        const name = label('「' + ROBOT_NAMES[k] + '」', 26, C.ink, true);
        name.setPosition(0, -110, 0);
        n.addChild(name);
        // 挑战守卫钮(走近才亮)
        const btn = circleButton(n, 44, 'swords', C.red, C.card,
            () => this.onChallenge(ti, k), 46, '⚔');
        btn.setPosition(0, 150, 0);
        btn.active = false;
        this.robotChall = btn;
        world.addChild(n);
        grp.push(n);
    }

    /* ---------- 玩家/主角动画 ---------- */

    private spawnPlayer(): void {
        const n = this.playerN = uiNode('player');
        n.addComponent(UITransform);
        const g = n.addComponent(Graphics);
        g.fillColor = new Color(60, 40, 20, 50);
        g.circle(0, -30, 30);   // v219b 影子贴脚(此前悬空 ~85px 截图实证)
        g.fill();
        const hold = this.playerHold = uiNode('av');
        hold.addComponent(UITransform).setContentSize(110, 110);
        hold.setPosition(0, -30, 0);   // v219b 归一化帧脚底 y=48/56 对齐影子
        const sp = hold.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        n.addChild(hold);
        this.topLayer!.addChild(n);
        n.setPosition(this.px, this.py, 0);
        this.camX = -this.px;
        this.camY = -this.py - 40;
        this.worldN!.setPosition(this.camX, this.camY, 0);
    }

    /** v218 主角四向像素帧(PixelLab Pixel Explorer): 待机=方向立绘,
     *  行走=4 帧循环; 文件 hero_<dir>.png + hero_<s|e|w|n>_<0..3>.png */
    private loadHeroFrames(): void {
        const dirs = ['south', 'east', 'north', 'west'];
        const keys = ['s', 'e', 'n', 'w'];
        dirs.forEach((d, di) => {
            rpgLoadPixel(pixelArtUrl('hero_' + d), (img) => {
                const sf = img ? pixFrame(img) : null;
                if (sf && this.alive) this.heroIdle[di] = sf;
            });
            for (let f = 1; f <= 4; f++) {
                rpgLoadPixel(pixelArtUrl('hero_' + keys[di] + '_' + f),
                    (img) => {
                        const sf = img ? pixFrame(img) : null;
                        if (sf && this.alive) {
                            this.heroWalk[di].push(sf);
                        }
                    });
            }
        });
    }

    /** 主角帧更新: 行走=方向帧循环 8fps, 静止=待机立绘 */
    private heroAnim(dx: number, dy: number, dt: number): void {
        if (!this.playerHold) return;
        const sp = this.playerHold.getComponent(Sprite);
        if (!sp) return;
        let dir = this.heroDir;
        if (dx || dy) {
            if (Math.abs(dx) > Math.abs(dy)) dir = dx > 0 ? 1 : 3;
            else dir = dy > 0 ? 2 : 0;
            this.heroDir = dir;
        }
        this.moving = !!(dx || dy);
        if (this.moving) {
            this.heroFrameT += dt;
            if (this.heroFrameT > 0.12) {
                this.heroFrameT = 0;
                this.heroFrameI = (this.heroFrameI + 1) % 4;
            }
            const frames = this.heroWalk[dir];
            if (frames.length) {
                sp.spriteFrame = frames[this.heroFrameI % frames.length];
            }
        } else if (this.heroIdle[dir]) {
            sp.spriteFrame = this.heroIdle[dir];
            this.heroFrameI = 0;
        }
    }

    /** v216 走路尘土 */
    private spawnDust(): void {
        if (!this.worldN) return;
        const p = uiNode('dust');
        p.addComponent(UITransform);
        const g = p.addComponent(Graphics);
        g.fillColor = new Color(190, 160, 120, 160);
        g.circle(0, 0, 9);
        g.fill();
        p.setPosition(this.px + (Math.random() - 0.5) * 30,
            this.py - 42 + (Math.random() - 0.5) * 10, 0);
        const op = p.addComponent(UIOpacity);
        op.opacity = 160;
        this.topLayer!.addChild(p);
        tween(p).parallel(
            tween(p).by(0.42, { y: -10 }),
            tween(op).to(0.42, { opacity: 0 }),
        ).call(() => { if (p.isValid) p.destroy(); }).start();
    }

    /** v218 机器人编队跟随: 沿玩家轨迹排队 */
    private spawnFollowers(): void {
        for (let k = 0; k < 7; k++) {
            if (!this.rpgRobots[k]) continue;
            this.spawnFollower(k);
        }
    }

    private spawnFollower(k: number): void {
        if (!this.worldN) return;
        const n = uiNode('fol' + k);
        n.addComponent(UITransform).setContentSize(96, 96);
        const sp = n.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        rpgLoadArt(sp, n, 'robot_' + ROBOT_NAMES[k], 92, 384, true);
        n.setPosition(this.px - 100 - k * 70, this.py, 0);
        this.topLayer!.addChild(n);
        this.followers[k] = n;
    }

    private attachInput(): void {
        const wxx: any = (globalThis as any).wx;
        if (wxx && typeof wxx.onKeyDown === 'function') {
            this.kdWx = (r: any) => { if (r && r.key) this.keys[r.key] = true; };
            this.kuWx = (r: any) => { if (r && r.key) this.keys[r.key] = false; };
            try { wxx.onKeyDown(this.kdWx); wxx.onKeyUp(this.kuWx); } catch (e) { /* 忽略 */ }
        }
        if (typeof window !== 'undefined') {
            this.kdDom = (e: any) => {
                if (e.key === 'Escape') {
                    if (!this.battleOpen) this.finish();
                    return;
                }
                this.keys[e.key] = true;
                if (e.key.indexOf('Arrow') === 0 || e.key === ' ') e.preventDefault();
            };
            this.kuDom = (e: any) => { this.keys[e.key] = false; };
            try {
                window.addEventListener('keydown', this.kdDom);
                window.addEventListener('keyup', this.kuDom);
            } catch (e) { /* 忽略 */ }
        }
        const page = this.page!;
        page.on(Node.EventType.TOUCH_START, (e: any) => {
            if (this.battleOpen || this.dexOpen) return;
            this.joyBase = this.touchLocal(e);
            this.joyV = new Vec3(0, 0, 0);
            this.drawJoy();
        });
        page.on(Node.EventType.TOUCH_MOVE, (e: any) => {
            if (this.battleOpen || this.dexOpen || !this.joyBase) return;
            const p = this.touchLocal(e);
            const dx = p.x - this.joyBase.x, dy = p.y - this.joyBase.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            if (len > 24) {
                const k = Math.min(1, len / 110);
                this.joyV = new Vec3(dx / len * k, dy / len * k, 0);
            } else {
                this.joyV = new Vec3(0, 0, 0);
            }
            this.drawJoy();
        });
        const endJoy = () => {
            this.joyBase = null;
            this.joyV = null;
            if (this.joyG) { this.joyG.clear(); }
        };
        page.on(Node.EventType.TOUCH_END, endJoy);
        page.on(Node.EventType.TOUCH_CANCEL, endJoy);
    }

    private drawJoy(): void {
        if (!this.joyG) {
            this.joyG = this.page!.addComponent(Graphics);
        }
        const g = this.joyG;
        g.clear();
        if (!this.joyBase) return;
        g.strokeColor = new Color(255, 252, 244, 120);
        g.lineWidth = 4;
        g.circle(this.joyBase.x, this.joyBase.y, 56);
        g.stroke();
        if (this.joyV) {
            g.fillColor = new Color(255, 252, 244, 150);
            g.circle(this.joyBase.x + this.joyV.x * 40,
                this.joyBase.y + this.joyV.y * 40, 26);
            g.fill();
        }
    }

    /** 触点→根本地系坐标(FruitSlice 同款反演) */
    private touchLocal(e: any): Vec3 {
        const ui = e.getUILocation();
        const vis = view.getVisibleSize();
        let x = ui.x - vis.width / 2;
        let y = ui.y - vis.height / 2;
        const ang = this.root ? this.root.angle : 0;
        if (ang) {
            const r = -ang * Math.PI / 180;
            const nx = x * Math.cos(r) - y * Math.sin(r);
            const ny = x * Math.sin(r) + y * Math.cos(r);
            x = nx; y = ny;
        }
        const sc = this.root ? this.root.scale.x : 1;
        if (sc && sc !== 1) { x /= sc; y /= sc; }
        return new Vec3(x, y, 0);
    }

    /* ---------- 帧循环 ---------- */

    private onTick(): void {
        if (!this.alive || !this.worldN) return;
        const now = Date.now();
        const dt = Math.min(0.06, (now - this.lastT) / 1000);
        this.lastT = now;
        this.frame++;
        if (this.battleOpen || this.dexOpen) return;
        let dx = 0, dy = 0;
        if (this.joyV) { dx = this.joyV.x; dy = this.joyV.y; }
        if (!dx && !dy) {
            if (this.keys['a'] || this.keys['A'] || this.keys['ArrowLeft']) dx -= 1;
            if (this.keys['d'] || this.keys['D'] || this.keys['ArrowRight']) dx += 1;
            if (this.keys['w'] || this.keys['W'] || this.keys['ArrowUp']) dy += 1;
            if (this.keys['s'] || this.keys['S'] || this.keys['ArrowDown']) dy -= 1;
            const l = Math.sqrt(dx * dx + dy * dy);
            if (l > 1) { dx /= l; dy /= l; }
        }
        if (this.autoWalk) { dx = 1; dy = 0; }   // 截图调试: 一直向东
        // v219 开场自动寻路(剧情卡点开始冒险后向东走 4s, 玩家 10 秒内在玩)
        if (this.autoWalkT > 0) {
            this.autoWalkT -= dt;
            dx = 1; dy = 0;
        }
        if (dx || dy) {
            this.px += dx * SPEED * dt;
            this.py += dy * SPEED * dt;
            // v219b 移除 lastFace 残留(四向像素帧自带朝向, 无需镜像)
            if (!this.movedOnce) {
                this.movedOnce = true;
                if (this.hintN && this.hintN.isValid) this.hintN.active = false;
            }
            this.dustT += dt;
            if (this.dustT > 0.18) {
                this.dustT = 0;
                this.spawnDust();
            }
            // v218b 脚步声节拍(PixelLab rpg_step)
            this.stepT += dt;
            if (this.stepT > 0.4) {
                this.stepT = 0;
                sfx('rpg_step.wav');
            }
            if (this.px > this.fenceX - FENCE_GAP) {
                this.px = this.fenceX - FENCE_GAP;
                if (now - this.lastBump > 4000) {
                    this.lastBump = now;
                    Toast.show('大门锁住了——去主线闯关赢新单词能量!', C.en);
                }
            }
            this.playerN!.setPosition(this.px, this.py, 0);
            // 轨迹(跟随队用)
            this.trailT += dt;
            if (this.trailT > 0.1) {
                this.trailT = 0;
                this.trail.push(new Vec3(this.px, this.py, 0));
                if (this.trail.length > 80) this.trail.shift();
            }
        }
        this.heroAnim(dx, dy, dt);
        // 跟随队落位
        for (let k = 0; k < this.followers.length; k++) {
            const f = this.followers[k];
            if (!f || !f.isValid) continue;
            const ti = this.trail.length - 1 - (k + 1) * 8;
            const tp = ti >= 0 ? this.trail[ti] : null;
            const fx = tp ? tp.x : this.px - 100 - k * 70;
            const fy = tp ? tp.y : this.py;
            f.setPosition(fx, fy - 10, 0);
        }
        // v216 镜头平滑
        {
            const k = Math.min(1, dt * 10);
            this.camX += (-this.px - this.camX) * k;
            this.camY += (-this.py - 40 - this.camY) * k;
            this.worldN.setPosition(this.camX, this.camY, 0);
        }
        if (this.frame % 150 === 0) {
            saveLocal(POS_KEY, { x: Math.round(this.px), y: Math.round(this.py) });
        }
        // v219 金币拾取(走近 90px 自动收, coin sfx+计数 bounce)
        if (this.frame % 4 === 0) {
            for (const list of this.coins.values()) {
                for (const c of list) {
                    if (!c.n || !c.n.isValid) continue;
                    const d2 = (c.x - this.px) * (c.x - this.px)
                        + (c.y - this.py) * (c.y - this.py);
                    if (d2 < 8100) {
                        burst(this.page!, new Vec3(
                            c.x + this.worldN!.position.x,
                            c.y + this.worldN!.position.y, 0),
                            [C.gold, C.goldDark], 8);
                        sfx('coin');
                        this.gold += 1;
                        this.saveRpg();
                        this.paintGold();
                        c.n.destroy();
                        c.n = null as any;
                    }
                }
            }
            // v219 游荡怪挑战钮近距显隐
            const wl = Math.max(this.frontier, 1);
            for (const w of this.wanderers.values()) {
                if (!w.btn || !w.btn.isValid) continue;
                const d2 = (w.x - this.px) * (w.x - this.px)
                    + (w.y - this.py) * (w.y - this.py);
                const want = d2 < (CHAL_DIST - 40) * (CHAL_DIST - 40)
                    && w.wi < wl;
                if (w.btn.active !== want) w.btn.active = want;
            }
        }
        if (this.frame % 8 === 0) {
            this.manageChunks();
            this.updateChallenges();
            this.updateArrow();
            this.updateRobotChallenge();
            this.refreshQuest();
        }
    }

    private manageChunks(): void {
        const halfW = maskW() / 2 + 260;
        const halfH = 780;
        const c0x = Math.floor((this.px - halfW) / CHUNK);
        const c1x = Math.floor((this.px + halfW) / CHUNK);
        const c0y = Math.floor((this.py - halfH) / CHUNK);
        const c1y = Math.floor((this.py + halfH) / CHUNK);
        const need: { [k: string]: boolean } = {};
        for (let cy = c0y; cy <= c1y; cy++) {
            for (let cx = c0x; cx <= c1x; cx++) {
                const k = this.chunkKey(cx, cy);
                need[k] = true;
                if (!this.chunks.has(k)) this.buildChunk(cx, cy);
            }
        }
        for (const k of Array.from(this.chunks.keys())) {
            if (!need[k]) {
                const bucket = this.lmByChunk.get(k);
                for (const n of this.chunks.get(k)!) {
                    if (n.isValid) n.destroy();
                    if (n === this.fenceN) this.fenceN = null;
                    if (n === this.robotN) {
                        // 任务机器人随 chunk 重建(未救出才重建;
                        // robotStage 一并复位, 否则懒建被永久卡死)
                        this.robotN = null;
                        this.robotChall = null;
                        this.robotStage = -1;
                    }
                }
                if (bucket) {
                    for (const i of bucket) {
                        const btn = this.challs.get(i);
                        if (btn) {
                            Tween.stopAllByTarget(btn);
                            this.challs.delete(i);
                        }
                        this.lmNodes.delete(i);
                    }
                }
                this.chunks.delete(k);
                this.lmByChunk.delete(k);
                this.coins.delete(k);
                this.wanderers.delete(k);
            }
        }
        // v218b 玩家层恒在最高(新增 chunk 都在其上渲染会盖住主角)
        if (this.topLayer) {
            this.topLayer.setSiblingIndex(this.worldN!.children.length - 1);
        }
    }

    private updateChallenges(): void {
        const pcx = Math.floor(this.px / CHUNK);
        const pcy = Math.floor(this.py / CHUNK);
        for (const [i, btn] of this.challs) {
            if (!btn.isValid) { this.challs.delete(i); continue; }
            const near = Math.abs(Math.floor(this.pts[i].x / CHUNK) - pcx) <= 1
                && Math.abs(Math.floor(this.pts[i].y / CHUNK) - pcy) <= 1;
            if (!near) { if (btn.active) btn.active = false; continue; }
            const p = this.pts[i];
            const d2 = (p.x - this.px) * (p.x - this.px)
                + (p.y - this.py) * (p.y - this.py);
            const want = d2 < CHAL_DIST * CHAL_DIST && i < this.frontier;
            if (btn.active !== want) {
                btn.active = want;
                if (want) {
                    breathing(btn, 0.1, 0.07, 1.1);
                } else {
                    Tween.stopAllByTarget(btn);
                    btn.setScale(1, 1, 1);
                }
            }
        }
    }

    /** 任务守卫挑战钮显隐 */
    private updateRobotChallenge(): void {
        const btn = this.robotChall;
        if (!btn || !btn.isValid || !this.robotN || !this.robotN.isValid) return;
        const rp = this.robotN.position;
        const wx = rp.x + this.worldN!.position.x;
        const wy = rp.y + this.worldN!.position.y;
        const d2 = (wx - 0) * (wx - 0) + (wy - (-60)) * (wy - (-60));
        const want = d2 < (CHAL_DIST + 80) * (CHAL_DIST + 80);
        if (btn.active !== want) {
            btn.active = want;
            if (want) breathing(btn, 0.1, 0.07, 1.1);
            else { Tween.stopAllByTarget(btn); btn.setScale(1, 1, 1); }
        }
    }

    /** 罗盘: 指向当前任务机器人(全救完=首个未清地标); 围栏外指围栏 */
    private updateArrow(): void {
        const arrow = this.arrowN!;
        let tx = 0, ty = 0;
        let hideDist = CHAL_DIST + 80;
        const k = this.questStage();
        if (k >= 0 && this.questTargetIdx(k) < this.frontier) {
            const rp = this.pts[this.questTargetIdx(k)];
            tx = rp.x; ty = rp.y;
            hideDist = CHAL_DIST + 220;   // 任务点: 走近些才隐(看到机器人)
        } else {
            while (this.tIdx < this.frontier
                && this.clearedMap[this.words[this.tIdx].w]) {
                this.tIdx++;
            }
            const band = Math.floor(this.tIdx / 200);
            if (band !== this.band) {
                const first = this.band >= 0;
                this.band = band;
                if (first) sfx('clear');
                Toast.show('到达「' + TOWNS[band % TOWNS.length] + '」', C.green);
            }
            if (this.tIdx >= this.frontier) {
                if (this.frontier >= this.pts.length) {
                    arrow.active = false;
                    return;
                }
                const fp = this.pts[this.frontier];
                tx = fp.x; ty = fp.y;
            } else {
                const tp = this.pts[this.tIdx];
                tx = tp.x; ty = tp.y;
            }
        }
        const ddx = tx - this.px, ddy = ty - this.py;
        const dist = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
        if (dist < hideDist) {
            arrow.active = false;
            return;
        }
        arrow.active = true;
        const ux = ddx / dist, uy = ddy / dist;
        const r = Math.min(dist * 0.45, maskW() / 2 - 90, 300);
        arrow.setPosition(ux * r, -60 + uy * r * 0.8, 0);
        arrow.angle = Math.atan2(uy, ux) * 180 / Math.PI;
    }

    /* ---------- 战斗 ---------- */

    private onChallenge(i: number, stage: number): void {
        if (this.battleOpen) return;
        const w = this.words[i];
        if (i >= this.frontier) {
            Toast.show('先去主线学会这个单词再来挑战!', C.en);
            return;
        }
        sfx('click');
        this.battleOpen = true;
        const monster = this.monsterFor(i);
        const ds = this.pickDistractors(i);
        const isQuest = stage >= 0;
        const boss = isQuest || (i > 0 && (i % 25) === 24);
        const bandIdx = Math.floor(i / 200);
        const pb = PALETTES[bandIdx % PALETTES.length].bg;
        const bgTint = new Color(pb[0], pb[1], pb[2], 255);
        const replay = !!this.clearedMap[w.w];
        const hero = this.heroStats();
        const b = new RpgBattle(this.root, w, monster, ds, boss, bgTint,
            i + 1, hero, replay, {
                win: (ww: string, xpGain: number, newLevel: number,
                      monsterArt: string) => {
                    this.clearedMap[ww] = 1;
                    saveLocal(LAND_KEY, this.clearedMap);
                    this.host.rpgWin([ww]);
                    // v218 RPG 记账: 经验/图鉴/机器人救援
                    this.rpgXp += xpGain;
                    if (monsterArt) this.rpgDex[monsterArt] = 1;
                    this.saveRpg();
                    this.paintXp();
                    if (newLevel > hero.level) {
                        Toast.show('升级! Lv.' + newLevel
                            + ' · 攻击+2 · 血量上限+4', C.green);
                        if (this.lvLab) pulse(this.lvLab.node);
                        sfx('coin');
                    }
                    mgReport('rpgmap', { phase: 'win', i: i, w: ww,
                        xp: this.rpgXp, quest: isQuest ? stage : -1 });
                    this.refreshLandmark(i);
                    if (isQuest) {
                        this.robotPendingRescue = stage;
                    }
                },
                close: () => {
                    this.battleOpen = false;
                    this.lastT = Date.now();
                    if (this.robotPendingRescue >= 0) {
                        const st = this.robotPendingRescue;
                        this.robotPendingRescue = -1;
                        this.later(200, () => this.showRescue(st));
                    }
                },
            });
        try { b.start(); } catch (e) { b.showErr(e); }
    }

    /** 救出机器人: 剧情对话卡→编队 */
    private showRescue(stage: number): void {
        if (stage < 0 || stage >= 7 || this.rpgRobots[stage]) return;
        this.rpgRobots[stage] = true;
        this.saveRpg();
        this.paintSlot(stage);
        // 守卫节点退场
        if (this.robotN && this.robotN.isValid) this.robotN.destroy();
        this.robotN = null;
        this.robotChall = null;
        this.robotStage = -1;
        const card = panel(640, 560, C.card, 24, true);
        card.setPosition(0, 20, 0);
        this.page!.addChild(card);
        const t = label('救出了「' + ROBOT_NAMES[stage] + '」!', 40, C.green, true);
        t.setPosition(0, 228, 0);
        card.addChild(t);
        const hold = uiNode('rimg');
        hold.addComponent(UITransform).setContentSize(190, 190);
        hold.setPosition(0, 118, 0);
        const sp = hold.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        card.addChild(hold);
        rpgLoadArt(sp, hold, 'robot_' + ROBOT_NAMES[stage], 186, 384, true);
        const en = label(ROBOT_LINES[stage][0], 26, C.ink, true);
        en.setPosition(0, -30, 0);
        (en.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
        en.getComponent(UITransform)!.setContentSize(560, 64);
        card.addChild(en);
        const cn = label(ROBOT_LINES[stage][1], 26, C.ink2, false);
        cn.setPosition(0, -110, 0);
        (cn.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
        cn.getComponent(UITransform)!.setContentSize(560, 64);
        card.addChild(cn);
        const last = this.questStage() < 0;
        const bt = last ? '全员归队! 出发!' : '加入编队! 出发!';
        const go = button(card, 320, 88, bt, C.green, C.card, () => {
            sfx('click');
            card.destroy();
            this.spawnFollower(stage);
            sfx('coin');
            this.refreshQuest();
            if (last) Toast.show('七个机器人修好了飞船——继续向东探索!', C.green);
        }, 32);
        go.setPosition(0, -196, 0);
        popIn(card, 0.1, 0.3);
        sfx('rpg_robot.wav');   // v218b 机器人问候(PixelLab)
        this.later(500, () => sfx('rpg_quest.wav'));   // 任务号角
        this.later(1800, () => sfx('praise_en.mp3'));
        this.later(2600, () => sfx('coin'));
    }

    private monsterFor(i: number): FlipWord {
        for (let k = 0; k < MONSTERS.length; k++) {
            const m = this.wordMap[MONSTERS[(i + k) % MONSTERS.length]];
            if (m && m.art) return m;
        }
        return this.words[i % this.words.length];
    }

    /** 干扰项(围栏内抽词): 优先目标词前 60 词窗口; v218b 不足时允许目标词
     *  后 12 词(同级邻近词——四选一必须有 4 个选项, 出生点已学词只有 1 个,
     *  同级词不是「超纲」而是「正在学的同级内容」) */
    private pickDistractors(i: number): FlipWord[] {
        const lo = Math.max(0, i - 60);
        const hi = Math.min(Math.max(this.frontier, i + 12),
            this.words.length);
        let pool: FlipWord[] = [];
        for (let k = lo; k < hi; k++) {
            const w = this.words[k];
            if (w.w !== this.words[i].w && w.art
                && w.art !== this.words[i].art) {
                pool.push(w);
            }
        }
        if (pool.length < 3) {
            for (let k = 0; k < hi; k++) {
                const w = this.words[k];
                if (pool.indexOf(w) < 0 && w.w !== this.words[i].w && w.art
                    && w.art !== this.words[i].art) {
                    pool.push(w);
                }
            }
        }
        pool = shuffle(pool).slice(0, 3);
        for (let k = 0; pool.length < 3 && k < hi; k++) {
            const w = this.words[k];
            if (w.art && pool.indexOf(w) < 0 && w.w !== this.words[i].w) {
                pool.push(w);
            }
        }
        return pool;
    }

    private refreshLandmark(i: number): void {
        const rec = this.lmNodes.get(i);
        if (!rec || !rec.n.isValid) return;
        rec.badge.active = true;
        const op = rec.hold.getComponent(UIOpacity)
            || rec.hold.addComponent(UIOpacity);
        op.opacity = 205;
    }

    /* ---------- 工具/退出 ---------- */

    private later(ms: number, fn: () => void): void {
        const t = setTimeout(() => { if (this.alive) fn(); }, ms);
        this.timers.push(t);
    }

    finish(): void {
        if (!this.alive) return;
        this.alive = false;
        if (this.tick) { clearInterval(this.tick); this.tick = null; }
        for (const t of this.timers) clearTimeout(t);
        this.timers = [];
        const wxx: any = (globalThis as any).wx;
        if (wxx && this.kdWx) {
            try { wxx.offKeyDown(this.kdWx); wxx.offKeyUp(this.kuWx); } catch (e) { /* 忽略 */ }
        }
        if (typeof window !== 'undefined' && this.kdDom) {
            try {
                window.removeEventListener('keydown', this.kdDom);
                window.removeEventListener('keyup', this.kuDom);
            } catch (e) { /* 忽略 */ }
        }
        mgReport('rpgmap', { phase: 'close', px: Math.round(this.px),
            xp: this.rpgXp });
        saveLocal(POS_KEY, { x: Math.round(this.px), y: Math.round(this.py) });
        if (this.page && this.page.isValid) this.page.destroy();
        this.page = null;
        this.chunks.clear();
        this.challs.clear();
        this.lmNodes.clear();
        this.onExit();
    }
}
