/**
 * 切水果(FruitSlice) — 🥷 入口单词切碎小游戏(v168, v169 词池改复习口径,
 * v170 结算右钮改「▷ 玩下一关」)
 *
 * 用户(2026-12-19): 「微信小游戏增加一个切水果效果的小游戏, 入口先给到玩家
 * 玩到的最高关卡, 用一个🥷符号作为入口, 放到双剑旁边, 看现有的单词图片可以
 * 做出切碎的特效吗?」——入口在过关鼓励卡 ⚔ 双剑旁(⚔/✨ 定版同款裸符号:
 * 无底板无边框、只点符号本身); 鼓励卡只在通关处出现, 玩家玩到哪关就在哪关
 * 的过关卡看到入口(零额外门槛)。词池=当前关之前的全部已学词, 每局混洗
 * 随机取样 12 个便于复习以往单词(v169 用户拍板; 首关无旧词回落本关词)。
 * v170(2026-12-20): 结算卡右钮「返 回」改「▷ 玩下一关」(用户「右边的按钮
 * 应该是对应的翻卡牌游戏的下一关, 而不是返回」)——onNext 回调走 FlipDemo.
 * advance()(与 ⚔ 对战退出同款: 下一关+存档+开局); ✕ 关闭仍是纯返回。
 *
 * 切碎特效=单词配图真切: 划动线段与果实圆相交时, 用原图 SpriteFrame 建两个
 * 半片节点(Mask GRAPHICS_STENCIL + Graphics 画「图片矩形∩切线半平面」多边形,
 * 子节点全图 Sprite 被模板裁剪), 两半沿切线法线反向分离+重力+自旋+渐隐;
 * 配白色刀光拖尾(短命 Graphics 线)+burst 果汁粒子+词音播放+词义上浮。
 * 无图(加载中/失败)果实退化为纯色半圆两片, 特效链路不分叉。
 *
 * 结构照 Battle(v110 外部词池/exit 回调先例): 全屏页盖主线, 宿主只用
 * setTimeout/setInterval + alive 守卫; 触摸全走页节点(子节点事件冒泡),
 * 坐标 getUILocation(左下原点视图系)→平移视口中心+根角度/缩放反演
 * (convertToNodeSpaceAR 对动态节点 worldMatrix 未更新返回恒等, 不可用,
 * 竖屏/横屏/旋转三形态同式通用)。
 */
import { Node, Vec3, Vec2, Label, Color, UITransform, Graphics, Sprite,
         SpriteFrame, Texture2D, ImageAsset, UIOpacity, Mask, tween, view } from 'cc';
import {
    C, uiNode, label, fillRect, panel, burst, popIn, pulse, sfx,
    loadAudio, cardsNow, maskW, circleButton,
} from './Theme';
import { FlipWord, dispWord } from './FlipCard';
import { cachedImageSrc, warmImage, nativeImageLoad } from './Cache';
import { audioUrl, sightImgUrl, mgReport } from '../api/mgapi';

const MG_VER_SLICE = 219;   // 切水果侧埋点版本(随主线 bump 保角标可观察; v219=行业标准 P0: 金币拾取+战斗 juice+游荡旧词怪)
const FRUIT_N = 12;         // 每局果实数
const TOSS_MS = 1150;       // 抛掷间隔(±150ms 抖动)
const SIZE = 116;           // 果实图框边长(contain-fit)
const HIT_R = 72;           // 切中判定半径(含词标签带)
const GRAV = 1350;          // 重力 px/s^2
const MISS_Y = -830;        // 坠出下界(漏切, 不惩罚)

/** 飞行体: fruit=true 未切果实(可切) / false=已切开的半片(纯物理) */
interface Flyer {
    n: Node;
    img: Node | null;         // 果实图节点(自旋用, 半片无)
    rot: number;              // 果实图当前自旋角(度)
    vx: number; vy: number; spin: number;
    word: FlipWord;
    fruit: boolean;
    iw: number; ih: number;   // 图片实际 contain-fit 尺寸(半片裁剪矩形)
    r: number;                // 命中半径
    hit: boolean;             // 已切/已坠毁
}

function shuffle(a: any[]): void {
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
    }
}

/** 矩形/圆(22 边近似)多边形 */
function rectPoly(w: number, h: number): Vec2[] {
    return [new Vec2(-w / 2, -h / 2), new Vec2(w / 2, -h / 2),
            new Vec2(w / 2, h / 2), new Vec2(-w / 2, h / 2)];
}
function discPoly(r: number): Vec2[] {
    const pts: Vec2[] = [];
    for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2;
        pts.push(new Vec2(Math.cos(a) * r, Math.sin(a) * r));
    }
    return pts;
}

/** 多边形半平面裁剪(Sutherland–Hodgman 单刀): 保留 cross(d,p)*side>=0 一侧 */
function clipHalf(poly: Vec2[], dx: number, dy: number, side: number): Vec2[] {
    const out: Vec2[] = [];
    const n = poly.length;
    for (let i = 0; i < n; i++) {
        const a = poly[i], b = poly[(i + 1) % n];
        const da = side * (dx * a.y - dy * a.x);
        const db = side * (dx * b.y - dy * b.x);
        if (da >= 0) out.push(a);
        if ((da > 0 && db < 0) || (da < 0 && db > 0)) {
            const t = da / (da - db);
            out.push(new Vec2(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t));
        }
    }
    return out;
}

function drawPoly(g: Graphics, poly: Vec2[], color: Color): void {
    g.clear();
    g.fillColor = color;
    g.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) g.lineTo(poly[i].x, poly[i].y);
    g.close();
    g.fill();
}

export class FruitSlice {
    private readonly root: Node;
    private readonly onExit: () => void;
    private readonly onNext: () => void;
    private readonly pool: FlipWord[];
    private readonly levelNo: number;
    private page: Node | null = null;
    private dyn: Node | null = null;        // 果实/半片/刀光/弹词层
    private trail: Node | null = null;
    private trailOp: UIOpacity | null = null;
    private trailDieAt = 0;
    private scoreLab: Label | null = null;
    private endOv: Node | null = null;
    private alive = false;
    private done = false;
    private timers: any[] = [];
    private tick: any = null;
    private lastT = 0;
    private queue: FlipWord[] = [];
    private tossed = 0;
    private hitCnt = 0;
    private phase: 'idle' | 'play' | 'end' = 'idle';
    private flyers: Flyer[] = [];
    private lastPt: Vec3 | null = null;

    constructor(root: Node, onExit: () => void, onNext: () => void,
                words: FlipWord[], levelNo: number) {
        this.root = root;
        this.onExit = onExit;
        this.onNext = onNext;
        this.pool = words && words.length ? words.slice() : [];
        this.levelNo = levelNo;
    }

    /** FlipDemo ⥷ 入口调: 建页 + 开局 */
    start(): void {
        this.alive = true;
        this.buildShell();
        mgReport('slice', {phase: 'start', ver: MG_VER_SLICE,
            level: this.levelNo, pool: this.pool.length});
        this.beginRound();
    }

    /* ---------- 页面骨架与输入 ---------- */

    private buildShell(): void {
        const page = this.page = uiNode('fruit');
        page.addComponent(UITransform).setContentSize(maskW(), 1500);
        page.addChild(fillRect(maskW(), 1500, C.bg));

        // 摆位全部落在 ±620 内(竖排设计高 1280 可视 ±640, 656/660 曾全部
        // 出屏——探针截图标题被顶边裁掉实证); ✕ 钉 x=-240 竖屏安全区内
        const title = label('🥷 切水果 · 第' + this.levelNo + '关', 40, C.ink, true);
        title.setPosition(0, 590, 0);
        page.addChild(title);

        const sc = label('切中 0 / ' + FRUIT_N, 30, C.ink2, false);
        sc.setPosition(0, 535, 0);
        page.addChild(sc);
        this.scoreLab = sc.getComponent(Label);

        const close = label('✕', 44, C.ink2, true);
        close.setPosition(-240, 590, 0);
        page.addChild(close);
        close.on(Node.EventType.TOUCH_END, () => this.exit());

        const dyn = this.dyn = uiNode('fruitdyn');
        dyn.addComponent(UITransform).setContentSize(maskW(), 1500);
        page.addChild(dyn);

        const trail = this.trail = uiNode('trail');
        trail.addComponent(UITransform).setContentSize(maskW(), 1500);
        this.trailOp = trail.addComponent(UIOpacity);
        trail.addComponent(Graphics);
        page.addChild(trail);

        // 触摸全走页节点(命中子节点事件冒泡上来), 坐标转页本地再判定
        page.on(Node.EventType.TOUCH_START, (e: any) => {
            if (this.phase !== 'play') return;
            this.lastPt = this.touchLocal(e);
        });
        page.on(Node.EventType.TOUCH_MOVE, (e: any) => {
            if (this.phase !== 'play') return;
            const p = this.touchLocal(e);
            if (this.lastPt) this.swipe(this.lastPt, p);
            this.lastPt = p;
        });
        page.on(Node.EventType.TOUCH_END, () => { this.lastPt = null; });
        page.on(Node.EventType.TOUCH_CANCEL, () => { this.lastPt = null; });

        this.root.addChild(page);
    }

    /** 触点→根本地系坐标: getUILocation 是左下原点视图系(design px), 先平移
     *  视口中心转中心原点; 旋转横屏下 root 已转 90°+缩放(v143), 按根角度/
     *  缩放反演回根本地系——果实坐标全在根本地系, 挥砍线段与它们同系判定。
     *  ⚠️ 不用 convertToNodeSpaceAR: 实证对运行时动态 addChild 的节点其
     *  worldMatrix 可能未更新, 返回恒等变换(探针 local==ui 踩坑 2026-12-19) */
    private touchLocal(e: any): Vec3 {
        const ui = e.getUILocation();
        const vis = view.getVisibleSize();
        let x = ui.x - vis.width / 2;
        let y = ui.y - vis.height / 2;
        const ang = this.root ? this.root.angle : 0;
        if (ang) {
            const r = -ang * Math.PI / 180;
            const c = Math.cos(r), sn = Math.sin(r);
            const rx = x * c - y * sn;
            const ry = x * sn + y * c;
            x = rx; y = ry;
        }
        const sc = this.root ? this.root.scale.x : 1;
        if (sc && sc !== 1) { x /= sc; y /= sc; }
        return new Vec3(x, y, 0);
    }

    /* ---------- 局内流程 ---------- */

    private beginRound(): void {
        if (this.endOv && this.endOv.isValid) this.endOv.destroy();
        this.endOv = null;
        for (const f of this.flyers) { if (f.n.isValid) f.n.destroy(); }
        this.flyers = [];
        this.hitCnt = 0;
        this.tossed = 0;
        if (this.scoreLab) this.scoreLab.string = '切中 0 / ' + FRUIT_N;
        // 词序: 词池(当前关之前全部已学词)混洗取样, 词数 ≥12 时 12 个全
        // 不重复随机覆盖以往单词, 不足 12 循环复用
        const bag = this.pool.slice();
        shuffle(bag);
        this.queue = [];
        for (let i = 0; i < FRUIT_N; i++) {
            this.queue.push(bag.length ? bag[i % bag.length] : bag[0]);
        }
        // 预热图缓存(与卡面同键 384 变体, 磁盘缓存层去重)
        const seen = new Set<string>();
        for (const w of this.queue) {
            if (w && w.art && !seen.has(w.art)) {
                seen.add(w.art);
                warmImage(w.art, 384);
            }
        }
        this.phase = 'play';
        for (let i = 0; i < FRUIT_N; i++) {
            this.later(650 + i * TOSS_MS + Math.round(Math.random() * 150),
                () => this.tossOne());
        }
        this.startTick();
    }

    private tossOne(): void {
        if (!this.alive || this.phase !== 'play') return;
        const w = this.queue[this.tossed];
        if (!w) return;
        this.tossed += 1;
        const n = uiNode('fruit');
        n.addComponent(UITransform).setContentSize(SIZE, SIZE + 36);
        const img = uiNode('img');
        img.addComponent(UITransform).setContentSize(SIZE, SIZE);
        const sp = img.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        n.addChild(img);
        const lab = label(dispWord(w.w), 22, C.ink2, true);
        lab.setPosition(0, -(SIZE / 2) - 24, 0);
        n.addChild(lab);

        const x = Math.round(-230 + Math.random() * 460);
        n.setPosition(x, -760, 0);
        this.dyn!.addChild(n);
        const f: Flyer = {
            n, img, rot: 0,
            vx: (0 - x) * 0.22 + (Math.random() - 0.5) * 90,
            vy: 1450 + Math.random() * 230,
            spin: (Math.random() < 0.5 ? -1 : 1) * (50 + Math.random() * 90),
            word: w, fruit: true, iw: SIZE, ih: SIZE, r: HIT_R, hit: false,
        };
        this.flyers.push(f);
        this.loadFruitArt(f, sp);
    }

    /** 三级链照搬 Battle.loadBattleArt(分包 flipart 先上屏→wx.createImage 磁盘
     *  缓存 384 变体→浏览器原生 Image 直载→占位圈), 附带记录实际适配尺寸
     *  (iw/ih)供切开时按真实矩形裁半。 */
    private loadFruitArt(f: Flyer, sp: Sprite): void {
        const art = f.word.art || '';
        if (!art) { this.drawPlaceholder(f); return; }
        let settled = false;
        // v189: cardsNow 直取(包没就绪跳过本地, 不排队等下载)
        const lb = cardsNow();
        if (lb) {
            lb.load('flipart/' + art + '/spriteFrame', SpriteFrame,
                (err: Error | null, sf: any) => {
                    if (!err && sf && !settled && f.n.isValid
                        && !sp.spriteFrame) {
                        sp.spriteFrame = sf as SpriteFrame;
                    }
                });
        }
        const wxapi: any = (globalThis as any).wx;
        const fitAndSet = (src: any, iw: number, ih: number): boolean => {
            try {
                const imageAsset = src instanceof ImageAsset ? src : new ImageAsset(src);
                const tex = new Texture2D();
                tex.image = imageAsset;
                const sf = new SpriteFrame();
                sf.texture = tex;
                sp.spriteFrame = sf;
                const s = Math.min(SIZE / iw, SIZE / ih);
                f.iw = Math.max(2, Math.round(iw * s));
                f.ih = Math.max(2, Math.round(ih * s));
                f.img!.getComponent(UITransform)!.setContentSize(f.iw, f.ih);
                return true;
            } catch (e) { return false; }
        };
        if (wxapi && typeof wxapi.createImage === 'function') {
            const finishErr = () => {
                if (settled) return;
                settled = true;
                this.drawPlaceholder(f);
            };
            const timer = setTimeout(finishErr, 12000);
            const img = wxapi.createImage();
            img.onload = () => {
                if (settled || !f.n.isValid) return;
                settled = true;
                clearTimeout(timer);
                if (!img.width || !img.height) { this.drawPlaceholder(f); return; }
                if (!fitAndSet(img, img.width, img.height)) this.drawPlaceholder(f);
            };
            img.onerror = () => {
                clearTimeout(timer);
                finishErr();
            };
            cachedImageSrc(art, 384, (src) => {
                if (!settled) img.src = src;
            });
            return;
        }
        // 浏览器/WKWebView: 原生 Image 直载(loadRemote factory 链 WebKit 0 尺寸坑,
        // 与主线卡面 v153 同注)
        nativeImageLoad(sightImgUrl(art, 384), (img: any) => {
            if (settled || !f.n.isValid) return;
            settled = true;
            if (img && fitAndSet(img, img.width, img.height)) return;
            this.drawPlaceholder(f);
        });
    }

    /** 占位圈(缺图兜底, 静默)——切开时退化为纯色半圆两片 */
    private drawPlaceholder(f: Flyer): void {
        if (!f.n.isValid || !f.img) return;
        const g = f.img.getComponent(Graphics) || f.img.addComponent(Graphics);
        g.clear();
        g.fillColor = C.band;
        g.circle(0, 0, 46);
        g.fill();
        g.strokeColor = C.cardLine;
        g.lineWidth = 3;
        g.circle(0, 0, 46);
        g.stroke();
    }

    /* ---------- 切中判定与切碎特效 ---------- */

    /** 划动线段: 淡出拖尾 + 逐果实圆相交判定 */
    private swipe(a: Vec3, b: Vec3): void {
        if (this.phase !== 'play') return;
        const dx = b.x - a.x, dy = b.y - a.y;
        const len2 = dx * dx + dy * dy;
        if (len2 < 64) return;
        this.paintTrail(a, b);
        const theta = Math.atan2(dy, dx);
        for (const f of this.flyers) {
            if (!f.fruit || f.hit || !f.n.isValid) continue;
            const c = f.n.position;
            const t = Math.max(0, Math.min(1,
                ((c.x - a.x) * dx + (c.y - a.y) * dy) / len2));
            const px = a.x + dx * t - c.x, py = a.y + dy * t - c.y;
            if (px * px + py * py <= f.r * f.r) this.sliceFlyer(f, theta);
        }
    }

    private paintTrail(a: Vec3, b: Vec3): void {
        if (!this.trail || !this.trail.isValid) return;
        const g = this.trail.getComponent(Graphics)!;
        g.clear();
        g.strokeColor = new Color(255, 255, 255, 215);
        g.lineWidth = 9;
        g.moveTo(a.x, a.y);
        g.lineTo(b.x, b.y);
        g.stroke();
        if (this.trailOp) this.trailOp.opacity = 255;
        this.trailDieAt = Date.now() + 90;
    }

    /** 切碎: 果实拆两半片(Mask 模板裁剪)沿切线法线分离, 刀光+果汁+词音+弹词 */
    private sliceFlyer(f: Flyer, theta: number): void {
        f.hit = true;
        this.hitCnt += 1;
        const c = f.n.position.clone();
        const rot = f.rot * Math.PI / 180;          // 图已自旋, 切线转图本地
        const dx = Math.cos(theta - rot), dy = Math.sin(theta - rot);
        const sf: SpriteFrame | null = f.img
            ? (f.img.getComponent(Sprite) as Sprite | null)?.spriteFrame ?? null
            : null;
        const useImg = !!(sf && f.iw > 2 && f.ih > 2);
        const mnx = -Math.sin(theta), mny = Math.cos(theta);   // 页面系法线
        for (const side of [1, -1] as const) {
            const poly = useImg
                ? clipHalf(rectPoly(f.iw, f.ih), dx, dy, side)
                : clipHalf(discPoly(46), dx, dy, side);
            if (poly.length < 3) continue;
            const half = uiNode('half');
            half.addComponent(UITransform).setContentSize(
                useImg ? f.iw : 100, useImg ? f.ih : 100);
            half.setPosition(c.x, c.y, 0);
            half.angle = f.rot;
            if (useImg) {
                // 模板裁剪: Graphics 画半面多边形(stencil), 子节点全图被裁
                const mask = half.addComponent(Mask);
                mask.type = Mask.Type.GRAPHICS_STENCIL;
                const g = half.getComponent(Graphics) ||
                    half.addComponent(Graphics);
                drawPoly(g, poly, Color.WHITE);
                const kid = uiNode('kid');
                kid.addComponent(UITransform).setContentSize(f.iw, f.ih);
                const ksp = kid.addComponent(Sprite);
                ksp.sizeMode = Sprite.SizeMode.CUSTOM;
                ksp.spriteFrame = sf;
                half.addChild(kid);
            } else {
                drawPoly(half.addComponent(Graphics), poly, C.band);
            }
            this.dyn!.addChild(half);
            const k = 165 + Math.random() * 85;
            const hf: Flyer = {
                n: half, img: null, rot: f.rot,
                vx: f.vx * 0.85 + mnx * k * side,
                vy: f.vy * 0.85 + mny * k * side,
                spin: side * (140 + Math.random() * 120),
                word: f.word, fruit: false,
                iw: 0, ih: 0, r: 0, hit: false,
            };
            this.flyers.push(hf);
            const op = half.addComponent(UIOpacity);
            tween(op).delay(0.34).to(0.4, {opacity: 0})
                .call(() => { if (half.isValid) half.destroy(); }).start();
        }
        // 果汁粒子 + 刀光 + 词音 + 词义上浮(学习点)
        burst(this.dyn!, c, [C.red, C.gold, C.green, C.en], 10);
        const sl = uiNode('slash');
        sl.addComponent(UITransform).setContentSize(maskW(), 1500);
        const sg = sl.addComponent(Graphics);
        sg.strokeColor = new Color(255, 255, 255, 235);
        sg.lineWidth = 10;
        const ex = Math.cos(theta) * 74, ey = Math.sin(theta) * 74;
        sg.moveTo(c.x - ex, c.y - ey);
        sg.lineTo(c.x + ex, c.y + ey);
        sg.stroke();
        const sop = sl.addComponent(UIOpacity);
        this.dyn!.addChild(sl);
        tween(sop).delay(0.03).to(0.16, {opacity: 0})
            .call(() => { if (sl.isValid) sl.destroy(); }).start();
        sfx('coin');
        loadAudio(audioUrl(f.word.au), (clip) => {
            if (!this.alive || !clip) return;
            try { clip.playOneShot(1); }
            catch (e) { try { clip.play(); } catch (_) { /* 静默 */ } }
        });
        const txt = f.word.w + (f.word.cn ? ' · ' + f.word.cn : '');
        const pop = label(txt, 30, C.en, true);
        pop.setPosition(c.x, c.y + 42, 0);
        this.dyn!.addChild(pop);
        tween(pop).by(0.8, {position: new Vec3(0, 90, 0)}).start();
        const popOp = pop.addComponent(UIOpacity);
        tween(popOp).delay(0.35).to(0.45, {opacity: 0})
            .call(() => { if (pop.isValid) pop.destroy(); }).start();
        if (this.scoreLab) {
            this.scoreLab.string = '切中 ' + this.hitCnt + ' / ' + FRUIT_N;
            pulse(this.scoreLab.node);
        }
        if (f.n.isValid) f.n.destroy();   // 果实本体退场, 两半片接管
    }

    /* ---------- 物理 ---------- */

    private startTick(): void {
        if (this.tick) return;
        this.lastT = Date.now();
        this.tick = setInterval(() => this.step(), 16);
    }

    private stopTick(): void {
        if (this.tick) { clearInterval(this.tick); this.tick = null; }
    }

    private step(): void {
        if (!this.alive) return;
        const now = Date.now();
        let dt = (now - this.lastT) / 1000;
        this.lastT = now;
        if (dt > 0.05) dt = 0.05;
        if (dt <= 0) return;
        for (const f of this.flyers) {
            if (!f.n.isValid) continue;
            f.vy -= GRAV * dt;
            const p = f.n.position;
            f.n.setPosition(p.x + f.vx * dt, p.y + f.vy * dt, 0);
            f.n.angle += f.spin * dt;
            if (f.fruit && !f.hit && f.img && f.img.isValid) {
                f.rot += f.spin * dt;
                f.img.angle = f.rot;
            }
            if (f.fruit && !f.hit && p.y < MISS_Y) {
                f.hit = true;              // 漏切坠出: 静默退场不惩罚
                f.n.destroy();
            }
        }
        this.flyers = this.flyers.filter(f => f.n.isValid);
        if (this.trailDieAt) {
            const k = (this.trailDieAt - now) / 90;
            if (k <= 0) {
                this.trailDieAt = 0;
                if (this.trail && this.trail.isValid) {
                    if (this.trailOp) this.trailOp.opacity = 0;
                    this.trail.getComponent(Graphics)!.clear();
                }
            } else if (this.trailOp) {
                this.trailOp.opacity = Math.round(255 * k);
            }
        }
        if (this.phase === 'play' && this.tossed >= this.queue.length
            && this.flyers.length === 0) {
            this.phase = 'end';
            this.stopTick();
            this.later(500, () => this.showEnd());
        }
    }

    /* ---------- 结算与生命周期 ---------- */

    private showEnd(): void {
        if (!this.alive) return;
        mgReport('slice', {phase: 'end', ver: MG_VER_SLICE,
            hit: this.hitCnt, total: FRUIT_N});
        const ov = this.endOv = uiNode('fruitend');
        ov.addComponent(UITransform).setContentSize(maskW(), 1500);
        ov.addChild(fillRect(maskW(), 1500, C.mask));
        const card = panel(560, 390, C.card, 24, true);
        card.setPosition(0, 0, 0);
        ov.addChild(card);
        const ttl = label('🥷', 64, C.ink, true);
        ttl.setPosition(0, 128, 0);
        card.addChild(ttl);
        const r = label('切中 ' + this.hitCnt + ' / ' + FRUIT_N, 44, C.goldDark, true);
        r.setPosition(0, 36, 0);
        card.addChild(r);
        const k = this.hitCnt / FRUIT_N;
        const msg = k >= 1 ? '全部切中！太神了！'
            : k >= 0.67 ? '刀法好快！'
            : k >= 0.34 ? '不错！再练一把！' : '看准了再切，再来！';
        const sub = label(msg, 28, C.ink2, false);
        sub.setPosition(0, -30, 0);
        card.addChild(sub);
        // v209 图标化(用户「按钮不显示中文, 用 material-symbols-light 符号」):
        // 再玩一次=replay 绿圆钮 / 右钮=play-arrow-rounded 绿圆钮
        circleButton(card, 44, 'replay', C.green, C.card,
            () => this.beginRound(), 44, '⟲').setPosition(-120, -122, 0);
        // v170 右钮改「▷ 玩下一关」(用户「右边的按钮应该是对应的翻卡牌
        // 游戏的下一关, 而不是返回」)——走 onNext=FlipDemo.advance() 与
        // ⚔ 对战退出同款(下一关+存档+开局); ✕ 关闭仍是纯返回不进位
        circleButton(card, 44, 'play-arrow-rounded', C.green, C.card,
            () => this.exit(true), 44, '▷').setPosition(120, -122, 0);
        popIn(card, 0, 0.3);
        this.page!.addChild(ov);
    }

    private later(ms: number, fn: () => void): void {
        const t = setTimeout(() => {
            if (!this.alive) return;
            fn();
        }, ms);
        this.timers.push(t);
    }

    private clearTimers(): void {
        for (const t of this.timers) clearTimeout(t);
        this.timers = [];
        this.stopTick();
    }

    /** FlipDemo 入口 catch 调: start 半途抛错时兜底报错不白屏(照 Battle.showErr) */
    showErr(e: unknown): void {
        const msg = e instanceof Error ? e.message
            : JSON.stringify(e) || String(e);
        mgReport('slice', {phase: 'err', msg: String(msg).slice(0, 400)});
        try {
            if (!this.page || !this.page.isValid) {
                this.alive = true;
                this.buildShell();
            }
            const l = label('ERR ' + String(msg).slice(0, 80), 28, C.red, true);
            l.setPosition(0, -300, 0);
            this.page!.addChild(l);
        } catch (_) { /* 页面已拆则忽略 */ }
    }

    private exit(next = false): void {
        if (this.done) return;
        this.done = true;
        this.alive = false;
        this.clearTimers();
        this.flyers = [];
        if (this.page && this.page.isValid) this.page.destroy();
        this.page = null;
        if (next && this.onNext) this.onNext();
        else if (this.onExit) this.onExit();
    }
}
