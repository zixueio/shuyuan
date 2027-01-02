/**
 * v215→v218 无限大陆 — 地标守卫战(RPG 化: 双方血条+伤害数字+连击+经验升级)
 *
 * 玩法(回应三版被否教训+「缺乏 RPG 基本元素」):
 *   答题=出招: 答对→施法弹道命中, 伤害=主角攻击力(连击 ×3 起翻倍), 怪物血条
 *   掉血(伤害数字上浮); 血条打空=战胜(经验+图鉴+词积分)。答错/被追上→怪物
 *   扑击, 主角掉血(伤害数字红色)。主角血条打空=被击退(信息+重试, 无惩罚螺旋;
 *   血量≤30% 时怪物伤害减半=怜悯)。逼近制保留当压力, 可见倒计时永不上屏。
 *
 * RPG 数值: 主角 攻击=6+2×等级 / 血上限=20+4×等级(等级=floor(sqrt(xp/40))+1);
 *   怪物 血=16+词级/40×8(Boss+24) 攻=3+词级/60(Boss+2); 经验: 首胜+10 复习+3
 *   Boss+15——成长闭环: 打怪→升级→打更强的怪。
 *
 * 围栏原理(ruci corpus_build fence 下沉): 选项词只准来自已学词表(InfiniteMap
 *   按主线进度 prog 截取), 超纲词零出现。
 */
import {
    Node, Label, Graphics, Color, UITransform, Vec3, UIOpacity, tween,
    Sprite, SpriteFrame, Texture2D, ImageAsset,
} from 'cc';
import {
    C, uiNode, label, panel, button, circleButton, fillRect, maskW,
    popIn, burst, pulse, sfx, loadAudio, shade, cardsNow, floatUp,
} from './Theme';
import { FlipWord, dispWord } from './FlipCard';
import { audioUrl, audioUrlZh, encUrl, encZhUrl, sightImgUrl,
         pixelArtUrl } from '../api/mgapi';
import { cachedImageSrc, nativeImageLoad } from './Cache';

const MG_VER_RPG = 220;   // 无限大陆侧埋点版本(随主线 bump 保角标可观察)

const APPROACH_SEC = 11;      // 怪物每题逼近全程秒数(答对即重置)
const APPROACH_SEC_BOSS = 9;  // Boss 逼近更快
const OPT_BOX = 150;          // 选项图盒边长

export interface RpgHero { xp: number; level: number; attack: number; maxHp: number; }

function shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
}

/** 主角成长公式(与 InfiniteMap 共用): 等级=floor(sqrt(xp/40))+1 */
export function rpgLevelOf(xp: number): number {
    return Math.floor(Math.sqrt(Math.max(0, xp) / 40)) + 1;
}

/** 词图加载链(导出供 InfiniteMap 共用)。
 *  pixel=true(v218 像素世界): 直连 /sight/pixelfile/<art>.png 64px 像素版
 *  +NEAREST 过滤保留硬边(不经 cards/mgcache, 浏览器缓存即可); 图缺回落
 *  占位圈。
 *  pixel=false(软图三级链, Battle.loadBattleArt 同款): cards 分包 flipart
 *  立即上屏→wx.createImage+磁盘缓存→浏览器原生 Image→占位圈。
 *  warmW: 下行缩图变体宽(软图链用)。 */
export function rpgLoadArt(sp: Sprite, imgN: Node, art: string, box: number,
                           warmW = 384, pixel = false): void {
    (imgN as any).__w = art;
    if (!art) { drawArtPlaceholder(imgN); return; }
    if (pixel) {
        nativeImageLoad(pixelArtUrl(art), (img: any) => {
            if (!imgN.isValid) return;
            if (!img || !img.width || !img.height) {
                drawArtPlaceholder(imgN);
                return;
            }
            try {
                const tex = new Texture2D();
                tex.image = new ImageAsset(img);
                tex.setFilters(9728 as any, 9728 as any);   // NEAREST(声明文件未导出枚举)
                const sf = new SpriteFrame();
                sf.texture = tex;
                sp.spriteFrame = sf;
                const s = Math.min(box / img.width, box / img.height);
                imgN.getComponent(UITransform)!.setContentSize(
                    Math.round(img.width * s), Math.round(img.height * s));
            } catch (e) { drawArtPlaceholder(imgN); }
        });
        return;
    }
    let settled = false;
    const lb = cardsNow();
    if (lb) {
        lb.load('flipart/' + art + '/spriteFrame', SpriteFrame,
            (err: Error | null, sf: any) => {
                if (!err && sf && !settled && imgN.isValid && !sp.spriteFrame) {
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
            const s = Math.min(box / iw, box / ih);
            imgN.getComponent(UITransform)!.setContentSize(
                Math.round(iw * s), Math.round(ih * s));
            return true;
        } catch (e) { return false; }
    };
    if (wxapi && typeof wxapi.createImage === 'function') {
        const finishErr = () => {
            if (settled) return;
            settled = true;
            drawArtPlaceholder(imgN);
        };
        const timer = setTimeout(finishErr, 12000);
        const img = wxapi.createImage();
        img.onload = () => {
            if (settled || !imgN.isValid) return;
            settled = true;
            clearTimeout(timer);
            if (!img.width || !img.height) { drawArtPlaceholder(imgN); return; }
            if (!fitAndSet(img, img.width, img.height)) drawArtPlaceholder(imgN);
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
    nativeImageLoad(sightImgUrl(art, 384), (img: any) => {
        if (settled || !imgN.isValid) return;
        settled = true;
        if (img && fitAndSet(img, img.width, img.height)) return;
        drawArtPlaceholder(imgN);
    });
}

/** 占位圈(缺图兜底, 静默) */
export function drawArtPlaceholder(imgN: Node): void {
    if (!imgN.isValid) return;
    const g = imgN.getComponent(Graphics) || imgN.addComponent(Graphics);
    g.clear();
    g.fillColor = C.band;
    g.circle(0, 0, 40);
    g.fill();
    g.strokeColor = C.cardLine;
    g.lineWidth = 3;
    g.circle(0, 0, 40);
    g.stroke();
}

/** 像素图直载(Map/战斗共用): NEAREST 硬边, 失败回落 cb(null) */
export function rpgLoadPixel(url: string, cb: (img: any) => void): void {
    nativeImageLoad(url, (img: any) => cb(img && img.width ? img : null));
}

type QType = 'audio' | 'img' | 'word';

interface OptNode { node: Node; w: FlipWord; isImg: boolean; }

export class RpgBattle {
    private readonly root: Node;
    private readonly word: FlipWord;
    private readonly monsterW: FlipWord;
    private readonly distractors: FlipWord[];
    private readonly boss: boolean;         // Boss(迷你 Boss/机器人守卫)
    private readonly bgTint: Color | null;
    private readonly lvl: number;           // 词级(1 起)=难度基准
    private readonly hero: RpgHero;
    private readonly replay: boolean;       // 已战胜地标重打(经验减半)
    private readonly cb: {
        win: (w: string, xpGain: number, newLevel: number,
              monsterArt: string) => void;
        close: () => void;
    };
    private page: Node | null = null;
    private monsterN: Node | null = null;
    private playerN: Node | null = null;
    private qPanel: Node | null = null;
    private optRow: Node | null = null;
    private tipLab: Label | null = null;
    private phase: 'play' | 'reveal' | 'end' = 'play';
    private qType: QType = 'audio';
    private opts: OptNode[] = [];
    private approachT = 0;
    private tick: any = null;
    private timers: any[] = [];
    private lastT = 0;
    private alive = false;
    // v218 RPG 数值
    private hp = 24;            // 主角当前血
    private streak = 0;         // 连击数
    private mHp = 16;           // 怪物当前血
    private mHpMax = 16;
    private mHpFill: Graphics | null = null;
    private mHpLab: Label | null = null;
    private pHpFill: Graphics | null = null;
    private pHpLab: Label | null = null;
    private streakLab: Label | null = null;

    constructor(root: Node, word: FlipWord, monsterW: FlipWord,
                distractors: FlipWord[], boss: boolean, bgTint: Color | null,
                lvl: number, hero: RpgHero, replay: boolean,
                cb: {
                    win: (w: string, xpGain: number, newLevel: number,
                          monsterArt: string) => void;
                    close: () => void;
                }) {
        this.root = root;
        this.word = word;
        this.monsterW = monsterW;
        this.distractors = distractors;
        this.boss = !!boss;
        this.bgTint = bgTint || null;
        this.lvl = Math.max(1, lvl);
        this.hero = hero;
        this.replay = !!replay;
        this.cb = cb;
        this.hp = hero.maxHp;
        this.mHpMax = 16 + Math.floor(this.lvl / 40) * 8 + (this.boss ? 24 : 0);
        this.mHp = this.mHpMax;
    }

    /** 怪物攻击力 */
    private get mAtk(): number {
        const base = 3 + Math.floor(this.lvl / 60) + (this.boss ? 2 : 0);
        // v218 怜悯: 主角血≤30% 伤害减半(红线「无死亡惩罚螺旋」)
        return this.hp <= this.hero.maxHp * 0.3 ? Math.max(1, Math.ceil(base / 2)) : base;
    }

    start(): void {
        this.alive = true;
        this.buildShell();
        this.buildActors();
        this.nextQuestion(true);
        sfx('rpg_growl.wav');   // v218b 开战怪兽低吼(PixelLab 音效)
        this.lastT = Date.now();
        this.tick = setInterval(() => this.onTick(), 33);
    }

    showErr(e: unknown): void {
        console.error('rpgbattle', e);
        this.teardown();
        this.cb.close();
    }

    /* ---------- 骨架 ---------- */

    private buildShell(): void {
        const page = this.page = uiNode('rpgbattle');
        page.addComponent(UITransform).setContentSize(maskW(), 1500);
        page.addChild(fillRect(maskW(), 1500, this.bgTint || C.bg));
        const close = label('✕', 44, C.ink2, true);
        close.setPosition(-240, 590, 0);
        page.addChild(close);
        close.on(Node.EventType.TOUCH_END, () => {
            sfx('click');
            this.teardown();
            this.cb.close();
        });
        // v218 怪物血条(顶部) + 主角血条(底部)
        this.mHpFill = this.makeHpBar(0, 415, 340, 'm');
        this.pHpFill = this.makeHpBar(0, -372, 260, 'p');
        const tip = label('', 26, C.ink2, false);
        tip.setPosition(0, 500, 0);
        (tip.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
        tip.getComponent(UITransform)!.setContentSize(620, 36);
        page.addChild(tip);
        this.tipLab = tip.getComponent(Label)!;
        // 竞技圈
        const arena = uiNode('arena');
        arena.addComponent(UITransform);
        const ag = arena.addComponent(Graphics);
        ag.fillColor = new Color(255, 255, 244, 46);
        ag.ellipse(0, 260, 380, 96);
        ag.fill();
        ag.fillColor = new Color(60, 40, 20, 34);
        ag.ellipse(0, -290, 280, 70);
        ag.fill();
        page.addChild(arena);
        this.root.addChild(page);
    }

    /** 血条: 底板+填充(Graphics 名 barFill)+文字, 返回填充 Graphics */
    private makeHpBar(x: number, y: number, w: number,
                      who: 'm' | 'p'): Graphics | null {
        const page = this.page!;
        const bg = panel(w, 30, new Color(60, 48, 40, 235), 10, false);
        bg.setPosition(x, y, 0);
        page.addChild(bg);
        const fg = uiNode('barFill');
        fg.addComponent(UITransform).setContentSize(w - 8, 20);
        fg.setPosition(-2, 0, 0);
        const g = fg.addComponent(Graphics);
        bg.addChild(fg);
        const lab = label('', 20, C.card, true);
        lab.setPosition(0, 0, 0);
        bg.addChild(lab);
        if (who === 'm') this.mHpLab = lab.getComponent(Label)!;
        else this.pHpLab = lab.getComponent(Label)!;
        return g;
    }

    private paintHp(g: Graphics | null, w: number, cur: number, max: number,
                    lab: Label | null): void {
        if (!g) return;
        g.clear();
        const pct = Math.max(0, Math.min(1, cur / Math.max(1, max)));
        g.fillColor = pct > 0.5 ? C.green : (pct > 0.25 ? C.gold : C.red);
        g.roundRect(-(w - 8) / 2, -10, (w - 8) * pct, 20, 8);
        g.fill();
        if (lab) lab.string = ' ' + Math.max(0, cur) + ' / ' + max;
    }

    private buildActors(): void {
        this.ensurePlayer();
        this.ensureMonster();
    }

    private ensurePlayer(): void {
        if (this.playerN && this.playerN.isValid) return;
        // v218 主角立绘(PixelLab Pixel Explorer 正面, 像素世界统一)
        const pl = uiNode('rpgplayer');
        pl.addComponent(UITransform);
        const g = pl.addComponent(Graphics);
        g.fillColor = new Color(60, 40, 20, 60);
        g.circle(0, -40, 30);
        g.fill();
        const hold = uiNode('ph');
        hold.addComponent(UITransform).setContentSize(110, 110);
        hold.setPosition(0, 6, 0);
        const sp = hold.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        pl.addChild(hold);
        rpgLoadPixel(pixelArtUrl('hero_south'), (img) => {
            if (!pl.isValid || !img) return;
            try {
                const tex = new Texture2D();
                tex.image = new ImageAsset(img);
                tex.setFilters(9728 as any, 9728 as any);   // NEAREST
                const sf = new SpriteFrame();
                sf.texture = tex;
                sp.spriteFrame = sf;
                const s = Math.min(110 / img.width, 110 / img.height);
                hold.getComponent(UITransform)!.setContentSize(
                    Math.round(img.width * s), Math.round(img.height * s));
            } catch (e) { /* 占位 */ }
        });
        pl.setPosition(0, -300, 0);
        this.page!.addChild(pl);
        this.playerN = pl;
    }

    private ensureMonster(): void {
        if (this.monsterN && this.monsterN.isValid) return;
        const mn = uiNode('rpgmonster');
        mn.addComponent(UITransform);
        const mshadow = mn.addComponent(Graphics);
        mshadow.fillColor = new Color(60, 40, 20, 60);
        mshadow.circle(0, -46, 44);
        mshadow.fill();
        const mimg = uiNode('mimg');
        mimg.addComponent(UITransform).setContentSize(190, 190);
        const msp = mimg.addComponent(Sprite);
        msp.sizeMode = Sprite.SizeMode.CUSTOM;
        mimg.setPosition(0, 10, 0);
        mn.addChild(mimg);
        rpgLoadArt(msp, mimg, this.monsterW.art, 190);   // v219c 怪物=原图
        if (this.boss) mn.setScale(1.35, 1.35, 1);
        mn.setPosition(0, 640, 0);
        this.page!.addChild(mn);
        this.monsterN = mn;
        tween(mn).to(0.4, { y: 250 }, { easing: 'backOut' }).start();   // v219 入场滑入
        tween(mimg).to(0.7, { y: 18 }, { easing: 'sineInOut' })
            .to(0.7, { y: 2 }, { easing: 'sineInOut' })
            .union().repeatForever().start();
        this.paintHp(this.mHpFill, 340, this.mHp, this.mHpMax, this.mHpLab);
    }

    /* ---------- 出题 ---------- */

    private nextQuestion(first: boolean): void {
        if (!this.alive) return;
        this.phase = 'play';
        this.approachT = 0;
        if (first) {
            this.qType = 'audio';
        } else {
            const order: QType[] = shuffle(['audio', 'img', 'word'] as QType[]);
            this.qType = order[0];
        }
        this.clearQ();
        this.renderQuestion();
    }

    private clearQ(): void {
        if (this.qPanel && this.qPanel.isValid) this.qPanel.destroy();
        if (this.optRow && this.optRow.isValid) this.optRow.destroy();
        this.qPanel = null;
        this.optRow = null;
        this.opts = [];
    }

    private options(): FlipWord[] {
        const ds = this.distractors.slice(0, 3);
        return shuffle([this.word].concat(ds));
    }

    private renderQuestion(): void {
        const page = this.page!;
        const q = uiNode('rq');
        q.addComponent(UITransform);
        q.setPosition(0, -60, 0);
        page.addChild(q);
        this.qPanel = q;
        const row = uiNode('ropt');
        row.addComponent(UITransform);
        row.setPosition(0, -460, 0);
        page.addChild(row);
        this.optRow = row;
        const list = this.options();
        if (this.qType === 'word') {
            const card = panel(420, 190, C.card, 20, true);
            q.addChild(card);
            const wt = label(dispWord(this.word.w), 54, C.ink, true);
            wt.setPosition(0, 42, 0);
            card.addChild(wt);
            const ct = label(this.word.cn, 28, C.ink2, false);
            ct.setPosition(0, -14, 0);
            (ct.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
            ct.getComponent(UITransform)!.setContentSize(380, 36);
            card.addChild(ct);
            const snd = label('🔊', 40, C.ink, false);
            snd.setPosition(160, -62, 0);
            card.addChild(snd);
            snd.on(Node.EventType.TOUCH_END, () => this.say());
            list.forEach((w, i) => this.addImgOpt(row, w, i));
        } else if (this.qType === 'img') {
            const holder = uiNode('qh');
            holder.addComponent(UITransform).setContentSize(250, 250);
            const sp = holder.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            q.addChild(holder);
            rpgLoadArt(sp, holder, this.word.art, 240);   // 词条内容走软图链
            list.forEach((w, i) => this.addWordOpt(row, w, i));
        } else {
            const snd = circleButton(q, 62, 'media-output', C.math, C.card,
                () => this.say(), 56, '🔊');
            snd.setPosition(0, 20, 0);
            this.later(250, () => this.say());
            list.forEach((w, i) => this.addWordOpt(row, w, i));
        }
        // v218b 文案去学习味: 答题=放魔法咒语(主线是玩, 玩中学)
        this.setTip(this.qType === 'audio' ? '听! 点出你听到的咒语词!'
            : this.qType === 'img' ? '瞄准! 点出这幅画的名字!'
            : '念咒! 点出对应的图画!');
        popIn(q, 0, 0.25);
        popIn(row, 0.06, 0.25);
    }

    private setTip(t: string): void {
        if (this.tipLab) this.tipLab.string = t;
    }

    private say(): void {
        loadAudio(audioUrl(this.word.au), (clip) => {
            if (!this.alive || !clip) return;
            try { clip.playOneShot(1); }
            catch (e) { try { clip.play(); } catch (_) { /* 静默 */ } }
        });
    }

    private addWordOpt(row: Node, w: FlipWord, i: number): void {
        const wd = 162;
        const n = uiNode('wopt');
        const ut = n.addComponent(UITransform);
        ut.setContentSize(wd, 104);
        const g = n.addComponent(Graphics);
        this.paintCapsule(g, wd, 104, C.card, C.ink);
        const t = label(dispWord(w.w), 30, C.ink, true);
        t.setPosition(0, 16, 0);
        n.addChild(t);
        const cn = label(w.cn, 20, C.ink2, false);
        cn.setPosition(0, -20, 0);
        (cn.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
        cn.getComponent(UITransform)!.setContentSize(146, 28);
        n.addChild(cn);
        n.setPosition(-258 + i * 172, 0, 0);
        n.on(Node.EventType.TOUCH_END, () => this.onTap(n, w, false));
        row.addChild(n);
        this.opts.push({ node: n, w: w, isImg: false });
    }

    private addImgOpt(row: Node, w: FlipWord, i: number): void {
        const n = uiNode('iopt');
        const ut = n.addComponent(UITransform);
        ut.setContentSize(168, 212);
        const bgG = n.addComponent(Graphics);
        this.paintCapsule(bgG, 168, 212, C.card, C.ink);
        const holder = uiNode('ih');
        holder.addComponent(UITransform).setContentSize(140, 140);
        holder.setPosition(0, 22, 0);
        const sp = holder.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        n.addChild(holder);
        rpgLoadArt(sp, holder, w.art, 140);   // 词条内容走软图链
        n.setPosition(-258 + i * 172, 0, 0);
        n.on(Node.EventType.TOUCH_END, () => this.onTap(n, w, true));
        row.addChild(n);
        this.opts.push({ node: n, w: w, isImg: true });
    }

    private paintOpt(o: OptNode, bg: Color): void {
        const g = o.node.getComponent(Graphics);
        const ut = o.node.getComponent(UITransform);
        if (!g || !ut) return;
        this.paintCapsule(g, ut.width, ut.height, bg, C.card);
        for (const ch of o.node.children) {
            const lb2 = ch.getComponent(Label);
            if (lb2) lb2.color = bg === C.card ? C.ink : C.card;
        }
    }

    private paintCapsule(g: Graphics, w: number, h: number,
                         bg: Color, _fg: Color): void {
        g.clear();
        g.fillColor = shade(bg, 0.78);
        g.roundRect(-w / 2, -h / 2 - 4, w, h, 14);
        g.fill();
        g.fillColor = bg;
        g.roundRect(-w / 2, -h / 2, w, h, 14);
        g.fill();
        g.strokeColor = shade(bg, 0.6);
        g.lineWidth = 2;
        g.roundRect(-w / 2, -h / 2, w, h, 14);
        g.stroke();
    }

    /* ---------- 判定(RPG 战斗: 答对=出招, 答错=挨打) ---------- */

    private onTap(btn: Node, w: FlipWord, isImg: boolean): void {
        if (!this.alive || this.phase !== 'play') return;
        const o = this.opts.find(x => x.node === btn);
        if (!o) return;
        if (w.w === this.word.w) {
            this.phase = 'reveal';
            this.paintOpt(o, C.green);
            sfx('right');
            this.streak += 1;
            this.showStreak();
            this.later(150, () => this.say());   // v219 答对念词(音形绑定)
            this.spell();
            // v218 伤害=主角攻击(连击 ≥3 翻倍), 伤害数字上浮
            const dmg = this.hero.attack * (this.streak >= 3 ? 2 : 1);
            this.later(320, () => this.hitMonster(dmg));
            this.later(1000, () => {
                if (!this.alive) return;
                if (this.mHp <= 0) this.showWin();
                else this.nextQuestion(false);
            });
        } else {
            this.phase = 'reveal';
            this.paintOpt(o, C.red);
            sfx('wrong');
            this.streak = 0;
            this.showStreak();
            this.later(300, () => this.telegraph());
            this.later(800, () => this.monsterStrike());
            this.later(900, () => this.revealCorrect());
            this.later(900, () => this.say());
            this.later(1800, () => {
                if (!this.alive) return;
                if (this.hp <= 0) this.showLose();
                else this.reQuestion();
            });
        }
    }

    /** v218 连击提示(≥2 显示, ≥3 预告伤害翻倍) */
    private showStreak(): void {
        if (!this.page) return;
        if (this.streakLab && this.streakLab.node.isValid) {
            this.streakLab.node.destroy();
        }
        this.streakLab = null;
        if (this.streak < 2) return;
        const f = label(this.streak >= 3
            ? '连击 ×' + this.streak + '! 伤害翻倍' : '连击 ×' + this.streak,
            30, C.goldDark, true);
        f.setPosition(0, 330, 0);
        this.page.addChild(f);
        this.streakLab = f.getComponent(Label)!;
        floatUp(f, 0, 14);
        this.later(900, () => {
            if (f.isValid) f.destroy();
        });
    }

    /** v219 怪物出手预警: 蓄力放大+红色感叹(玩家自责原则: 失败前必有预警) */
    private telegraph(): void {
        if (!this.monsterN || !this.monsterN.isValid || !this.page) return;
        const m = this.monsterN;
        tween(m).to(0.14, { scale: this.boss ? new Vec3(1.48, 1.48, 1)
            : new Vec3(1.12, 1.12, 1) }).start();
        const ex = label('!', 52, C.red, true);
        ex.setPosition(m.position.x, m.position.y + 130, 0);
        this.page.addChild(ex);
        pulse(ex);
        this.later(600, () => { if (ex.isValid) ex.destroy(); });
        this.later(650, () => {
            if (m.isValid) m.setScale(this.boss ? 1.35 : 1, this.boss ? 1.35 : 1, 1);
        });
    }

    /** 主角出招命中: 怪物掉血+hit-stop 蓄力挤压+伤害数字+血条刷新+受击红闪 */
    private hitMonster(dmg: number): void {
        if (!this.alive) return;
        this.mHp = Math.max(0, this.mHp - dmg);
        this.paintHp(this.mHpFill, 340, this.mHp, this.mHpMax, this.mHpLab);
        if (this.monsterN && this.monsterN.isValid) {
            burst(this.page!, this.monsterN.position, [C.gold, C.green, C.math], 14);
            const my = this.monsterN.position.y;
            // v219 hit-stop: 命中瞬间 squash-stretch(60ms 冻结感)
            const bs = this.boss ? 1.35 : 1;
            this.monsterN.setScale(bs * 1.18, bs * 0.82, 1);
            tween(this.monsterN).to(0.16, { scale: new Vec3(bs, bs, 1) },
                { easing: 'backOut' }).start();
            tween(this.monsterN).to(0.12, { y: my + 24 })
                .to(0.18, { y: 250 }, { easing: 'backOut' }).start();
            const mimg = this.monsterN.getChildByName('mimg');
            if (mimg && mimg.isValid) {
                const op = mimg.getComponent(UIOpacity)
                    || mimg.addComponent(UIOpacity);
                tween(op).to(0.08, { opacity: 90 }).to(0.08, { opacity: 255 })
                    .union().repeat(2).start();
            }
            const d = label('-' + dmg + (this.streak >= 3 ? ' 连击!' : ''),
                44, C.goldDark, true);
            d.setPosition(this.monsterN.position.x, my - 90, 0);
            this.page!.addChild(d);
            floatUp(d, 0, 30);
            this.later(800, () => { if (d.isValid) d.destroy(); });
        }
    }

    /** 怪物扑击: 主角掉血+红色伤害数字+震屏 */
    private monsterStrike(): void {
        if (!this.alive) return;
        const atk = this.mAtk;
        this.hp = Math.max(0, this.hp - atk);
        this.paintHp(this.pHpFill, 260, this.hp, this.hero.maxHp, this.pHpLab);
        this.shake();
        if (this.playerN && this.playerN.isValid) {
            const d = label('-' + atk, 40, C.red, true);
            d.setPosition(this.playerN.position.x, this.playerN.position.y - 60, 0);
            this.page!.addChild(d);
            floatUp(d, 0, 26);
            this.later(700, () => { if (d.isValid) d.destroy(); });
        }
    }

    private spell(): void {
        if (!this.playerN || !this.monsterN || !this.page) return;
        const b = label('✦', 52, C.gold, true);
        b.setPosition(0, -260, 0);
        this.page.addChild(b);
        const my = this.monsterN.position.y;
        tween(b).to(0.3, { position: new Vec3(0, my, 0) }, { easing: 'sineIn' })
            .call(() => {
                if (b.isValid) b.destroy();
            }).start();
    }

    /** v216 扑击震屏: 页面短抖四下(无位移残留) */
    private shake(): void {
        const page = this.page;
        if (!page || !page.isValid) return;
        tween(page)
            .to(0.03, { position: new Vec3(9, 0, 0) })
            .to(0.03, { position: new Vec3(-9, 0, 0) })
            .to(0.03, { position: new Vec3(7, 3, 0) })
            .to(0.03, { position: new Vec3(0, 0, 0) })
            .start();
    }

    private revealCorrect(): void {
        for (const o of this.opts) {
            if (o.w.w === this.word.w) this.paintOpt(o, C.green);
        }
    }

    /** 答错重问同词(重洗选项位置, 信息+重试) */
    private reQuestion(): void {
        if (!this.alive) return;
        this.phase = 'play';
        this.approachT = 0;
        this.clearQ();
        this.renderQuestion();
    }

    /* ---------- 结算 ---------- */

    /** 经验: 首胜 10 / 复习 3 / Boss +15; 升级在胜利卡展示 */
    private xpGain(): number {
        return (this.replay ? 3 : 10) + (this.boss ? 15 : 0);
    }

    private showWin(): void {
        this.phase = 'end';
        sfx('clear');
        this.later(380, () => sfx('coin'));
        if (this.boss) this.later(900, () => sfx('coin'));
        if (this.monsterN && this.monsterN.isValid) {
            burst(this.page!, this.monsterN.position, [C.gold, C.green], 20);
            if (this.boss) {
                this.later(200, () => {
                    if (this.monsterN && this.monsterN.isValid) {
                        burst(this.page!, this.monsterN.position,
                            [C.gold, C.math], 16);
                    }
                });
            }
            this.monsterN.destroy();
            this.monsterN = null;
        }
        this.clearQ();
        const gain = this.xpGain();
        const newLevel = rpgLevelOf(this.hero.xp + gain);
        const card = panel(560, 540, C.card, 24, true);
        card.setPosition(0, 20, 0);
        this.page!.addChild(card);
        const t = label(this.boss ? 'Boss 战胜了!' : '战胜了!', 44, C.green, true);
        t.setPosition(0, 222, 0);
        card.addChild(t);
        // v218 经验/升级行(RPG 成长反馈)
        const xr = label('经验 +' + gain, 30, C.math, true);
        xr.setPosition(0, 176, 0);
        card.addChild(xr);
        if (newLevel > this.hero.level) {
            const lv = label('升级! Lv.' + newLevel
                + ' · 攻击+2 · 血量上限+4', 32, C.green, true);
            lv.setPosition(0, 140, 0);
            card.addChild(lv);
            pulse(lv);
        }
        const holder = uiNode('wimg');
        holder.addComponent(UITransform).setContentSize(200, 200);
        holder.setPosition(0, 20, 0);
        const sp = holder.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        card.addChild(holder);
        rpgLoadArt(sp, holder, this.word.art, 190);   // 词条内容走软图链
        const wt = label(dispWord(this.word.w), 46, C.ink, true);
        wt.setPosition(0, -102, 0);
        card.addChild(wt);
        const ct = label(this.word.cn, 28, C.ink2, false);
        ct.setPosition(0, -148, 0);
        (ct.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
        ct.getComponent(UITransform)!.setContentSize(500, 36);
        card.addChild(ct);
        if (this.word.enc) {
            const encT = label(this.word.enc, 22, C.math, false);
            encT.setPosition(0, -192, 0);
            const el = encT.getComponent(Label)!;
            el.overflow = Label.Overflow.SHRINK;
            el.lineHeight = 30;
            encT.getComponent(UITransform)!.setContentSize(500, 56);
            card.addChild(encT);
        }
        const go = button(card, 300, 88,
            this.word.enc ? '组句领奖' : '继续探索', C.green, C.card,
            () => {
                if (this.word.enc) {
                    card.destroy();
                    this.showForge(gain, newLevel);
                } else {
                    this.teardown();
                    this.cb.win(this.word.w, gain, newLevel,
                        this.monsterW.art);
                    this.cb.close();
                }
            }, 34);
        go.setPosition(0, -236, 0);
        popIn(card, 0.1, 0.3);
        this.later(600, () => this.say());
        this.later(1500, () => {
            loadAudio(audioUrlZh(this.word.art), (clip) => {
                if (!this.alive || !clip) return;
                try { clip.playOneShot(1); }
                catch (e) { try { clip.play(); } catch (_) { /* 静默 */ } }
            });
        });
    }

    /* ---------- v217 组句领奖(锻造台: enc 鼓励句打碎重拼) ---------- */

    private forgeTokens: string[] = [];
    private forgePos = 0;
    private forgeCard: Node | null = null;
    private forgeLab: Label | null = null;
    private forgeSkip: Node | null = null;
    private forgeDone = false;
    private forgeXp = 0;
    private forgeLv = 1;

    private showForge(gain: number, newLevel: number): void {
        this.forgeXp = gain;
        this.forgeLv = newLevel;
        this.forgeTokens = (this.word.enc || '').trim().split(/\s+/)
            .filter(t => t.length > 0);
        if (this.forgeTokens.length < 2) {
            this.forgeTokens = [];
        }
        const card = this.forgeCard = panel(660, 560, C.card, 24, true);
        card.setPosition(0, 10, 0);
        this.page!.addChild(card);
        const t = label('把句子拼出来!', 40, C.green, true);
        t.setPosition(0, 232, 0);
        card.addChild(t);
        const cn = label(this.word.enc_cn || '', 26, C.ink2, false);
        cn.setPosition(0, 180, 0);
        const cnl = cn.getComponent(Label)!;
        cnl.overflow = Label.Overflow.SHRINK;
        cnl.lineHeight = 34;
        cn.getComponent(UITransform)!.setContentSize(580, 44);
        card.addChild(cn);
        const st = label('', 32, C.ink, true);
        st.setPosition(0, 128, 0);
        const stl = st.getComponent(Label)!;
        stl.overflow = Label.Overflow.SHRINK;
        stl.lineHeight = 40;
        st.getComponent(UITransform)!.setContentSize(600, 52);
        card.addChild(st);
        this.forgeLab = stl;
        const order = this.forgeTokens.slice();
        shuffle(order);
        if (order.length > 1 && order.join(' ') === this.forgeTokens.join(' ')) {
            order.push(order.shift()!);
        }
        order.forEach((tok, i) => {
            const row = Math.floor(i / 5);
            const col = i % 5;
            const chip = uiNode('chip');
            const ut = chip.addComponent(UITransform);
            ut.setContentSize(122, 58);
            const g = chip.addComponent(Graphics);
            this.paintCapsule(g, 122, 58, C.btnSoft, C.ink);
            const tt = label(tok, 26, C.ink, true);
            chip.addChild(tt);
            chip.setPosition(-244 + col * 122, 56 - row * 74, 0);
            chip.on(Node.EventType.TOUCH_END, () => this.onChip(chip, tok));
            card.addChild(chip);
        });
        const skip = this.forgeSkip = button(card, 220, 72, '跳过组句',
            C.btnSoft, C.ink2, () => this.finishForge(), 26);
        skip.setPosition(-110, -226, 0);
        popIn(card, 0.05, 0.3);
    }

    private onChip(chip: Node, tok: string): void {
        if (!this.alive || this.forgeDone || !this.forgeLab) return;
        const expected = this.forgeTokens[this.forgePos];
        if (tok === expected) {
            this.forgePos += 1;
            this.forgeLab.string =
                this.forgeTokens.slice(0, this.forgePos).join(' ');
            sfx('click');
            if (this.forgeLab.node.isValid) pulse(this.forgeLab.node);
            if (chip.isValid) chip.destroy();
            if (this.forgePos >= this.forgeTokens.length) this.forgeComplete();
        } else {
            sfx('wrong');
            if (chip.isValid) {
                tween(chip).to(0.05, { x: chip.position.x - 8 })
                    .to(0.05, { x: chip.position.x + 8 })
                    .to(0.05, { x: chip.position.x }).start();
            }
            const hint = this.forgeCard ? this.forgeCard.children.find(ch =>
                ch.name === 'chip' && ch.children.length
                && ch.children[0].getComponent(Label)
                && ch.children[0].getComponent(Label)!.string === expected) : null;
            if (hint && hint.isValid) pulse(hint);
        }
    }

    private forgeComplete(): void {
        this.forgeDone = true;
        if (this.forgeLab) this.forgeLab.color = C.green;
        sfx('clear');
        this.later(300, () => sfx('coin'));
        if (this.forgeCard && this.forgeCard.isValid) {
            burst(this.page!, new Vec3(0, 40, 0), [C.gold, C.green, C.math], 16);
            this.later(500, () => {
                loadAudio(encUrl(this.word.art), (clip) => {
                    if (!this.alive || !clip) return;
                    try { clip.playOneShot(1); }
                    catch (e) { try { clip.play(); } catch (_) { /* 静默 */ } }
                });
            });
            this.later(3200, () => {
                loadAudio(encZhUrl(this.word.art), (clip) => {
                    if (!this.alive || !clip) return;
                    try { clip.playOneShot(1); }
                    catch (e) { try { clip.play(); } catch (_) { /* 静默 */ } }
                });
            });
            if (this.forgeSkip && this.forgeSkip.isValid) this.forgeSkip.destroy();
            this.forgeSkip = null;
            const go = button(this.forgeCard, 300, 88, '继续探索', C.green,
                C.card, () => this.finishForge(), 34);
            go.setPosition(110, -226, 0);
            popIn(go, 0.05, 0.3);
            const fl = label('句子拼对了!', 30, C.green, true);
            fl.setPosition(0, -168, 0);
            this.forgeCard.addChild(fl);
            floatUp(fl, 0, 16);
        }
    }

    /** 组句面板退场(完成/跳过同一口): 记账+关闭 */
    private finishForge(): void {
        if (this.forgeCard && this.forgeCard.isValid) this.forgeCard.destroy();
        this.forgeCard = null;
        this.teardown();
        this.cb.win(this.word.w, this.forgeXp, this.forgeLv,
            this.monsterW.art);
        this.cb.close();
    }

    private showLose(): void {
        this.phase = 'end';
        this.clearQ();
        const card = panel(560, 430, C.card, 24, true);
        card.setPosition(0, 20, 0);
        this.page!.addChild(card);
        const t = label('被击退了, 加油再战!', 38, C.en, true);
        t.setPosition(0, 172, 0);
        card.addChild(t);
        const holder = uiNode('wimg');
        holder.addComponent(UITransform).setContentSize(200, 200);
        holder.setPosition(0, 48, 0);
        const sp = holder.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        card.addChild(holder);
        rpgLoadArt(sp, holder, this.word.art, 190);   // 词条内容走软图链
        const wt = label(dispWord(this.word.w), 44, C.ink, true);
        wt.setPosition(0, -76, 0);
        card.addChild(wt);
        const ct = label(this.word.cn, 28, C.ink2, false);
        ct.setPosition(0, -122, 0);
        (ct.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
        ct.getComponent(UITransform)!.setContentSize(500, 36);
        card.addChild(ct);
        const retry = button(card, 250, 84, '再试一次', C.green, C.card, () => {
            sfx('click');
            card.destroy();
            this.hp = this.hero.maxHp;
            this.streak = 0;
            this.mHp = this.mHpMax;
            this.paintHp(this.pHpFill, 260, this.hp, this.hero.maxHp,
                this.pHpLab);
            this.paintHp(this.mHpFill, 340, this.mHp, this.mHpMax, this.mHpLab);
            this.ensureMonster();
            this.nextQuestion(true);   // 首题=错词听音题(信息+重试)
        }, 30);
        retry.setPosition(-140, -178, 0);
        const leave = button(card, 250, 84, '离开', C.btnSoft, C.ink, () => {
            this.teardown();
            this.cb.close();
        }, 30);
        leave.setPosition(140, -178, 0);
        popIn(card, 0.1, 0.3);
        this.later(500, () => this.say());
    }

    /* ---------- 帧/工具 ---------- */

    private onTick(): void {
        if (!this.alive || this.phase !== 'play') return;
        const now = Date.now();
        const dt = Math.min(0.06, (now - this.lastT) / 1000);
        this.lastT = now;
        this.approachT += dt;
        const sec = this.boss ? APPROACH_SEC_BOSS : APPROACH_SEC;
        const k = Math.min(1, this.approachT / sec);
        if (this.monsterN && this.monsterN.isValid) {
            const base = 250 - k * 400;
            const p = this.monsterN.position;
            this.monsterN.setPosition(p.x, base, 0);
            if (k >= 1) {
                // 被追上=怪物扑击(不消耗回合, 重置逼近)
                this.phase = 'reveal';
                sfx('wrong');
                this.streak = 0;
                this.showStreak();
                this.later(200, () => this.telegraph());
                this.later(700, () => this.monsterStrike());
                this.later(800, () => this.revealCorrect());
                this.later(1500, () => {
                    if (!this.alive) return;
                    if (this.hp <= 0) this.showLose();
                    else this.reQuestion();
                });
            }
        }
    }

    private later(ms: number, fn: () => void): void {
        const t = setTimeout(() => {
            if (this.alive) fn();
        }, ms);
        this.timers.push(t);
    }

    teardown(): void {
        this.alive = false;
        if (this.tick) { clearInterval(this.tick); this.tick = null; }
        for (const t of this.timers) clearTimeout(t);
        this.timers = [];
        if (this.page && this.page.isValid) this.page.destroy();
        this.page = null;
    }
}
