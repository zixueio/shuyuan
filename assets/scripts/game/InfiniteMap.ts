/**
 * v215 无限大陆 — 无限地图 RPG 模式(英语争霸内嵌, rpg_study/14 设计定稿)
 *
 * 铁律(用户 2027-01-02): ①游戏顺序=语料库序——世界主轴=现役 7614 词关卡序
 * (host.words() 即 WordData 顺序), 大道按序铺开, 走得越远词越难, 零额外词单
 * 数据; ②游戏机制充分用单词围栏——世界围栏栅门立在主线真实进度 prog 对应
 * 的词上: 学过词的地标全开放, 围栏外全是锁住的「???」雾地标, 走不过去(软墙+
 * 提示), 题目干扰项只从已学词表抽(超纲词零出现, corpus fence 口径); 解锁链
 * =主线学新词→围栏后移→新地标解锁→地标战斗复习旧词→词积分+1(接现役 scores
 * /review 链)→主线红钮自愈熄灭。
 * ③单词图片双角色(用户 2027-01-02): 既做单词地标配图(展台立绘), 也做纯环境
 * 布置——按词的特性归类铺进世界(植物铺草地/动物路边游荡/建筑远景/车辆停靠/
 * 天象散点), 点环境物会读这个词(环境即词库, 充分发挥每个词的特性)。
 *
 * 世界生成: 确定性程序生成服务器零存储——路径=单调东进的正弦蜿蜒(x 恒增,
 * 永不自交), 7614 词等距落位; chunk(2048px)按视口懒建懒毁; 地块色块+路砖
 * 由 hash(cx,cy) 确定, 全设备同世界。
 * 红线沿用: 无死亡惩罚螺旋/无倒计时逼迫/儿童触点≥56px/失败=重来+提示。
 */
import {
    Node, Label, Graphics, Color, UITransform, Vec3, UIOpacity, tween,
    Sprite, view, Tween,
} from 'cc';
import {
    C, uiNode, label, panel, circleButton, fillRect, maskW,
    burst, sfx, loadAudio, shade, breathing,
} from './Theme';
import { Toast } from './Toast';
import { FlipWord, dispWord } from './FlipCard';
import { audioUrl, saveLocal, loadLocal, mgReport } from '../api/mgapi';
import { RpgBattle, rpgLoadArt } from './RpgBattle';

/** 宿主桥(FlipDemo 注入, 避免循环依赖) */
export interface RpgBridge {
    words(): FlipWord[];                       // 全词表(WordData 顺序=语料库序)
    prog(): number;                            // 主线真实进度关号≈已学词数(围栏)
    rpgWin(words: string[]): void;             // 战胜记账(addScore+uploadScores+reviewDone)
}

const LAND_KEY = 'mg_landmark_v1';   // 已战胜地标 {词:1}
const HINT_KEY = 'mg_rpgmap_hint_v1';
const POS_KEY = 'mg_rpgmap_pos_v1';  // v216 玩家位置续玩 {x,y}
const TILE = 64;
const STEP = 384;                    // 相邻词地标间距(6 格)
const CHUNK = 2048;                  // 8x8 大格
const FENCE_GAP = 280;               // 玩家被挡在栅栏前的距离
const CHAL_DIST = 300;               // 挑战钮出现距离
const SPEED = 300;                   // 走速 px/s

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
    plant: { sz: 84, lo: 2, hi: 5 },
    sky: { sz: 92, lo: 0, hi: 2 },
    critter: { sz: 104, lo: 1, hi: 2 },
    building: { sz: 260, lo: 0, hi: 2 },
    vehicle: { sz: 132, lo: 0, hi: 1 },
    object: { sz: 88, lo: 0, hi: 2 },
};
const MONSTERS = ['dog', 'cat', 'pig', 'duck', 'cow', 'frog', 'bear',
    'wolf', 'fox', 'sheep', 'horse', 'mouse', 'goat', 'hen'];
const AVATARS = ['boy', 'girl', 'kid'];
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
const GRASS = [new Color(163, 204, 127, 255), new Color(156, 196, 122, 255),
    new Color(150, 189, 117, 255), new Color(170, 208, 137, 255)];
const ROAD = new Color(216, 185, 138, 255);
const FLOWERS = [new Color(255, 252, 244, 255), new Color(222, 165, 60, 255),
    new Color(240, 170, 190, 255), new Color(140, 200, 255, 255)];

function hsh(a: number, b: number, c: number, d: number): number {
    let x = (a * 374761393 + b * 668265263 + c * 2246822519 + d * 3266489917) | 0;
    x = ((x ^ (x >>> 13)) * 1274126177) | 0;
    return (x ^ (x >>> 16)) >>> 0;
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
    private playerHold: Node | null = null;   // v216 朝向翻转(左右 scale.x)
    private camX = 0;                         // v216 镜头平滑(世界容器实际位置)
    private camY = 0;
    private dustT = 0;                        // v216 走路尘土节拍
    private lastFace = 1;                     // v216 朝向 1=右 -1=左
    private alive = false;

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
        this.frontier = Math.max(1, Math.min(Math.floor(this.host.prog() || 1),
            this.words.length));
        this.buildPath();
        // 围栏数据位先于栅门视觉确立: clamp 全程生效, 视觉随 chunk 懒建
        if (this.frontier < this.pts.length) {
            this.fenceX = this.pts[this.frontier].x;
        }
        // v216 位置续玩: 恢复上次走到的点(围栏内), 首玩出生在原点
        const posSaved = loadLocal(POS_KEY) as { x?: number; y?: number } | null;
        if (posSaved && typeof posSaved.x === 'number'
            && typeof posSaved.y === 'number') {
            this.px = posSaved.x;
            this.py = posSaved.y;
        }
        if (this.px > this.fenceX - FENCE_GAP) {
            this.px = Math.max(0, this.fenceX - FENCE_GAP);
        }
        this.tIdx = this.idxByX(Math.max(0, this.px));
        this.pickDecor();
        this.buildShell();
        this.spawnPlayer();
        this.attachInput();
        mgReport('rpgmap', { phase: 'open', prog: this.frontier,
            cleared: Object.keys(this.clearedMap).length });
        if (!loadLocal(HINT_KEY)) {
            saveLocal(HINT_KEY, { on: 1 });
            Toast.show('沿大路向东走, 点 ⚔ 挑战图片上的单词!', C.green);
        }
        this.lastT = Date.now();
        this.tick = setInterval(() => this.onTick(), 33);
    }

    private lastT = 0;

    /* ---------- 世界生成 ---------- */

    private buildPath(): void {
        // 单调东进蜿蜒: x 恒增(航向限幅 ±0.52rad<90°)永不自交, 全设备一致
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
        // 退出
        const exit = circleButton(page, 40, 'arrow-back-2', C.btnSoft, C.ink,
            () => { sfx('click'); this.finish(); }, 44, '◁');
        exit.setPosition(-240, 590, 0);
        // 目标指引箭头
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
        // 地形(色块大格 256px; v217 按镇区分段换草色板——世界随旅途换貌)
        const terr = uiNode('terr' + key);
        terr.addComponent(UITransform);
        terr.setPosition(cx * CHUNK + CHUNK / 2, cy * CHUNK + CHUNK / 2, 0);
        const tg = terr.addComponent(Graphics);
        const bandIdx = Math.floor(this.idxByX(cx * CHUNK + CHUNK / 2) / 200);
        const pal = PALETTES[bandIdx % PALETTES.length];
        const palC: Color[] = pal.grass.map(
            g2 => new Color(g2[0], g2[1], g2[2], 255));
        for (let iy = 0; iy < 8; iy++) {
            for (let ix = 0; ix < 8; ix++) {
                const h = hsh(cx, cy, ix, iy);
                tg.fillColor = palC[h % palC.length];
                tg.rect(-CHUNK / 2 + ix * 256, -CHUNK / 2 + iy * 256, 256, 256);
                tg.fill();
                if (h % 11 === 0) {
                    tg.fillColor = palC[(h >> 3) % palC.length];
                    tg.circle(-CHUNK / 2 + ix * 256 + (h >> 6) % 256,
                        -CHUNK / 2 + iy * 256 + (h >> 9) % 256, 26);
                    tg.fill();
                }
                // v216 花草点缀: 程序化小花点(白/金/粉/蓝), 零图片成本
                if (h % 5 === 0) {
                    for (let d = 0; d < 3; d++) {
                        const dh = hsh(cx, cy, ix * 7 + d, iy * 13 + d);
                        tg.fillColor = FLOWERS[dh % FLOWERS.length];
                        tg.circle(-CHUNK / 2 + ix * 256 + dh % 256,
                            -CHUNK / 2 + iy * 256 + (dh >> 8) % 256, 5);
                        tg.fill();
                    }
                }
            }
        }
        world.addChild(terr);
        grp.push(terr);
        // 语料库序大道(v218 平滑路: 圆头双描边替代方块路砖——深边+浅面)
        const x0 = cx * CHUNK - STEP, x1 = (cx + 1) * CHUNK + STEP;
        const i0 = this.idxByX(x0), i1 = this.idxByX(x1);
        const road = uiNode('road' + key);
        road.addComponent(UITransform);
        road.setPosition(0, 0, 0);
        const rg = road.addComponent(Graphics);
        rg.lineCap = Graphics.LineCap.ROUND;
        rg.lineJoin = Graphics.LineJoin.ROUND;
        rg.strokeColor = shade(ROAD, 0.78);
        rg.lineWidth = 48;
        let s0 = Math.max(0, i0 - 1);
        const s1 = Math.min(this.pts.length - 2, i1 + 1);
        rg.moveTo(this.pts[s0].x, this.pts[s0].y);
        for (let i = s0 + 1; i <= s1; i++) {
            rg.lineTo(this.pts[i].x, this.pts[i].y);
        }
        rg.stroke();
        rg.strokeColor = ROAD;
        rg.lineWidth = 38;
        rg.moveTo(this.pts[s0].x, this.pts[s0].y);
        for (let i = s0 + 1; i <= s1; i++) {
            rg.lineTo(this.pts[i].x, this.pts[i].y);
        }
        rg.stroke();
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
        // 环境布置(按角色散布, 图片双角色之二)
        this.buildDecor(cx, cy, world, grp);
        // v216 镇门: 每 200 词一座拱门(镇名+gate 词图), 旅程节奏感
        this.buildTownArch(cx, cy, world, grp);
        this.chunks.set(key, grp);
        // 围栏栅门(位于首个未解锁词地标处, 随所在 chunk 懒建)
        this.maybeBuildFence(cx, cy, world, grp);
    }

    private idxByX(x: number): number {
        // pts.x 单调递增: 二分最近索引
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
        // v218 场景圈: 展台脚下淡色草地椭圆+三粒花点(每地标一小景)
        g.fillColor = new Color(255, 255, 244, 42);
        g.ellipse(0, -40, 256, 104);   // 签名=全宽全高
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
        // v216 石基展台: 灰石托盘托词图(画面层次)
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
        rpgLoadArt(sp, hold, w.art, 148);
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
        // 挑战钮(走近才亮, ≥56px 触点)
        const btn = circleButton(n, 42, 'swords', C.green, C.card,
            () => this.onChallenge(i), 46, '⚔');
        btn.setPosition(0, 140, 0);
        btn.active = false;
        this.challs.set(i, btn);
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
            for (let k = 0; k < cnt && placed < 8; k++) {
                const w = pool[hsh(cx, cy, k + 5, role.length) % pool.length];
                const hx = hsh(cx, cy, k * 3 + 1, 17);
                const hy = hsh(cx, cy, k * 3 + 2, 29);
                let wx = cx * CHUNK + (hx % (CHUNK - 160)) + 80;
                let wy = cy * CHUNK + (hy % (CHUNK - 160)) + 80;
                // v218 按词特性定摆位: 建筑(260px)远路而立, 植物/动物/车辆/
                // 物件沿路缘 110-280px 排布(树木夹道), 天象任意散点+漂移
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
                // 避开地标展台(近路摆位可能撞上 ±1 邻点)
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
                rpgLoadArt(sp, n, w.w.art, cfg.sz, 192);   // v217 环境物小图省带宽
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
                    this.worldN!.addChild(t);
                    tween(t).by(0.9, { y: 60 }).start();
                    this.later(900, () => { if (t.isValid) t.destroy(); });
                });
                if (role === 'critter') {
                    // 动物词特性: 原地轻跳
                    tween(n).to(0.55, { y: wy + 14 }, { easing: 'sineInOut' })
                        .to(0.55, { y: wy }, { easing: 'sineInOut' })
                        .union().repeatForever().start();
                } else if (role === 'sky') {
                    // 天象词特性: 云/日缓缓漂移(世界是活的)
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

    /** v216 镇门: 每 200 词(一镇)边界立拱门——两柱+横梁+镇名牌+gate 词图,
     *  确定性随所在 chunk 懒建(纯装饰, 可重复重建无状态) */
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
            g.rect(-140, -30, 22, 170);     // 左柱
            g.rect(118, -30, 22, 170);      // 右柱
            g.rect(-152, 118, 304, 24);     // 顶梁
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
            world.addChild(n);
            grp.push(n);
        }
    }

    /** 围栏栅门: 立在首个未解锁词地标处(学过词全开放, 围栏外全是雾)。
     *  随所在 chunk 懒建(玩家走到附近才出现), chunk 毁时复位待重建。 */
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
        g.rect(-96, -40, 18, 110);      // 左柱
        g.rect(78, -40, 18, 110);       // 右柱
        g.rect(-96, 40, 192, 14);       // 横板 x3
        g.rect(-96, 8, 192, 14);
        g.rect(-96, -24, 192, 14);
        g.fill();
        // 「fence/gate」词图特性: 有图就立在栅门上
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
        // v216 提示具体到词: 学会哪个词就能过来(围栏引导闭环)
        const fw = this.words[this.frontier];
        const st = label('围栏 · 学会「' + dispWord(fw.w) + ' ' + fw.cn
            + '」就能过来', 22, C.en, true);
        (st.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
        st.getComponent(UITransform)!.setContentSize(300, 50);
        sign.addChild(st);
        world.addChild(n);
        grp.push(n);
        this.fenceN = n;
    }

    /* ---------- 玩家 ---------- */

    private spawnPlayer(): void {
        const n = this.playerN = uiNode('player');
        n.addComponent(UITransform);
        const g = n.addComponent(Graphics);
        g.fillColor = new Color(60, 40, 20, 50);
        g.circle(0, -40, 40);
        g.fill();
        const hold = this.playerHold = uiNode('av');
        hold.addComponent(UITransform).setContentSize(120, 120);
        hold.setPosition(0, 10, 0);
        const sp = hold.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        n.addChild(hold);
        let av: FlipWord | null = null;
        for (const a of AVATARS) {
            if (this.wordMap[a] && this.wordMap[a].art) { av = this.wordMap[a]; break; }
        }
        if (av) rpgLoadArt(sp, hold, av.art, 118);
        this.worldN!.addChild(n);
        n.setPosition(this.px, this.py, 0);
        this.camX = -this.px;
        this.camY = -this.py - 40;
        this.worldN!.setPosition(this.camX, this.camY, 0);
    }

    /** v216 走路尘土: 脚下小圆点淡出(世界层), 节流 0.18s */
    private spawnDust(): void {
        if (!this.worldN) return;
        const p = uiNode('dust');
        p.addComponent(UITransform);
        const g = p.addComponent(Graphics);
        g.fillColor = new Color(190, 160, 120, 160);
        g.circle(0, 0, 9);
        g.fill();
        p.setPosition(this.px + (Math.random() - 0.5) * 30,
            this.py - 36 + (Math.random() - 0.5) * 10, 0);
        const op = p.addComponent(UIOpacity);
        op.opacity = 160;
        this.worldN.addChild(p);
        tween(p).parallel(
            tween(p).by(0.42, { y: -10 }),
            tween(op).to(0.42, { opacity: 0 }),
        ).call(() => { if (p.isValid) p.destroy(); }).start();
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
                    if (!this.battleOpen) this.finish();   // 战斗页有自己的 ✕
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
        // 触屏摇杆: 任意处按下拖动=走(FruitSlice touchLocal 同款反演)
        const page = this.page!;
        page.on(Node.EventType.TOUCH_START, (e: any) => {
            if (this.battleOpen) return;
            this.joyBase = this.touchLocal(e);
            this.joyV = new Vec3(0, 0, 0);
            this.drawJoy();
        });
        page.on(Node.EventType.TOUCH_MOVE, (e: any) => {
            if (this.battleOpen || !this.joyBase) return;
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

    /** 触点→根本地系坐标(FruitSlice 同款: getUILocation 平移+根角度反演) */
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
        if (this.battleOpen) return;
        // 方向: 摇杆优先, 键盘次之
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
        if (dx || dy) {
            this.px += dx * SPEED * dt;
            this.py += dy * SPEED * dt;
            // 朝向翻转(图随行走方向左/右)
            if (dx > 0.05) this.lastFace = 1;
            else if (dx < -0.05) this.lastFace = -1;
            if (this.playerHold) this.playerHold.setScale(this.lastFace, 1, 1);
            // 走路尘土节拍
            this.dustT += dt;
            if (this.dustT > 0.18) {
                this.dustT = 0;
                this.spawnDust();
            }
            // 围栏软墙: 挡在栅栏前(语料库序=向东, 栅栏必在东侧)
            if (this.px > this.fenceX - FENCE_GAP) {
                this.px = this.fenceX - FENCE_GAP;
                if (now - this.lastBump > 4000) {
                    this.lastBump = now;
                    Toast.show('围栏挡住了去路——先去主线学会新单词, 它才会打开!', C.en);
                }
            }
            this.playerN!.setPosition(this.px, this.py, 0);
        }
        // v216 镜头平滑: 世界容器位置向目标位指数趋近(移动/停止都柔顺)
        {
            const k = Math.min(1, dt * 10);
            this.camX += (-this.px - this.camX) * k;
            this.camY += (-this.py - 40 - this.camY) * k;
            this.worldN.setPosition(this.camX, this.camY, 0);
        }
        // v216 位置续玩: ~5s 存一次(退出时也存)
        if (this.frame % 150 === 0) {
            saveLocal(POS_KEY, { x: Math.round(this.px), y: Math.round(this.py) });
        }
        if (this.frame % 8 === 0) {
            this.manageChunks();
            this.updateChallenges();
            this.updateArrow();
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
                    if (n === this.fenceN) this.fenceN = null;   // 栅门随 chunk 重建
                }
                // v216 卫生: 随 chunk 清登记表(挑战钮呼吸 tween 一并停)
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
            }
        }
    }

    /** 挑战钮显隐(只扫玩家周边 chunk 的地标, 7614 全量不遍历) */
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
                    breathing(btn, 0.1, 0.07, 1.1);   // v216 循环吸引注意
                } else {
                    Tween.stopAllByTarget(btn);
                    btn.setScale(1, 1, 1);
                }
            }
        }
    }

    /** 目标指引(v216 罗盘针): 首个未战胜的已解锁地标; 全清则指围栏。
     *  进入挑战距离(钮已可见)才隐, 屏内目标针缩短不消失。 */
    private updateArrow(): void {
        const arrow = this.arrowN!;
        while (this.tIdx < this.frontier
            && this.clearedMap[this.words[this.tIdx].w]) {
            this.tIdx++;
        }
        const band = Math.floor(this.tIdx / 200);
        if (band !== this.band) {
            const first = this.band >= 0;
            this.band = band;
            if (first) sfx('clear');   // v217 入镇小号(音效庆祝)
            Toast.show('到达「' + TOWNS[band % TOWNS.length] + '」', C.green);
        }
        let tx: number, ty: number;
        if (this.tIdx >= this.frontier) {
            if (this.frontier >= this.pts.length) { arrow.active = false; return; }
            const fp = this.pts[this.frontier];
            tx = fp.x; ty = fp.y;
        } else {
            const tp = this.pts[this.tIdx];
            tx = tp.x; ty = tp.y;
        }
        const ddx = tx - this.px, ddy = ty - this.py;
        const dist = Math.sqrt(ddx * ddx + ddy * ddy);
        if (dist < CHAL_DIST + 80) {
            arrow.active = false;   // 挑战钮已可见, 指引退场
            return;
        }
        arrow.active = true;
        const ux = ddx / dist, uy = ddy / dist;
        // 针长随距离缩短(近了针变短), 钳屏内
        const r = Math.min(dist * 0.45, maskW() / 2 - 90, 300);
        arrow.setPosition(ux * r, -60 + uy * r * 0.8, 0);
        arrow.angle = Math.atan2(uy, ux) * 180 / Math.PI;
    }

    /* ---------- 战斗 ---------- */

    private onChallenge(i: number): void {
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
        // v216 迷你 Boss: 每 25 个地标一只(体型 1.35x/5 星/逼近更快)
        const boss = i > 0 && (i % 25) === 24;
        // v217 战斗页底色随镇区色板(世界/战斗同一片大地)
        const bandIdx = Math.floor(i / 200);
        const pb = PALETTES[bandIdx % PALETTES.length].bg;
        const bgTint = new Color(pb[0], pb[1], pb[2], 255);
        const b = new RpgBattle(this.root, w, monster, ds, boss, bgTint, {
            win: (ww: string) => {
                this.clearedMap[ww] = 1;
                saveLocal(LAND_KEY, this.clearedMap);
                this.host.rpgWin([ww]);
                mgReport('rpgmap', { phase: 'win', i: i, w: ww });
                this.refreshLandmark(i);
            },
            close: () => {
                this.battleOpen = false;
                this.lastT = Date.now();
            },
        });
        try { b.start(); } catch (e) { b.showErr(e); }
    }

    private monsterFor(i: number): FlipWord {
        for (let k = 0; k < MONSTERS.length; k++) {
            const m = this.wordMap[MONSTERS[(i + k) % MONSTERS.length]];
            if (m && m.art) return m;
        }
        return this.words[i % this.words.length];
    }

    /** 干扰项(围栏内抽词): 优先目标词前 60 词窗口, 不足回退全已学 */
    private pickDistractors(i: number): FlipWord[] {
        const lo = Math.max(0, i - 60);
        const hi = Math.min(this.frontier, this.words.length);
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
        mgReport('rpgmap', { phase: 'close', px: Math.round(this.px) });
        saveLocal(POS_KEY, { x: Math.round(this.px), y: Math.round(this.py) });
        if (this.page && this.page.isValid) this.page.destroy();
        this.page = null;
        this.chunks.clear();
        this.challs.clear();
        this.lmNodes.clear();
        this.onExit();
    }
}
