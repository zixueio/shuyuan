/**
 * v215 无限大陆 — 地标守卫战(怪物逼近制答题战斗, rpg_study/14 设计定稿)
 *
 * 玩法(回应三版被否教训: 答题不是页面本体, 是「武器」):
 *   怪物(动物词图)随时间向主角逼近(紧张源, 无可见倒计时——红线「无倒计时逼迫」
 *   用逼近距离当压力, 数字钟永不上屏); 答对=施法弹道命中+击退+星+1;
 *   答错/被追上=怪物扑击+红心-1(共 3); 3 星全对=战胜(词积分+1 接现役链);
 *   红心扣光=被击退(信息+重试: 结算卡带词卡复习, 首题=错词听音题, 无惩罚螺旋)。
 *
 * 围栏原理(ruci corpus_build fence 下沉): 题目选项的全部词只准来自已学词表
 *   (InfiniteMap 按主线进度 prog 截取), 超纲词一个不出现。
 *
 * 复用链: 配图=Battle.loadBattleArt 同款三级链(rpgLoadArt 导出共用);
 *   判定=phase/locked 三态+paintBtn 亮答案; 音频=audioUrl 真人 uk+audioUrlZh;
 *   音效=Theme.sfx 三层链; 选项=Battle.renderOptions 同款上图下中文卡。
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
import { audioUrl, audioUrlZh, encUrl, encZhUrl, sightImgUrl } from '../api/mgapi';
import { cachedImageSrc, nativeImageLoad } from './Cache';

const MG_VER_RPG = 217;   // 无限大陆侧埋点版本(随主线 bump 保角标可观察)

const APPROACH_SEC = 11;      // 怪物每题逼近全程秒数(答对即重置)
const APPROACH_SEC_BOSS = 9;  // v216 迷你 Boss 逼近更快
const APPROACH_SEC_MERCY = 16;   // v216 怜悯减速: 剩最后一颗红心放慢(红线「无惩罚螺旋」)
const OPT_BOX = 150;       // 选项图盒边长

function shuffle<T>(a: T[]): T[] {
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
}

/** 词图三级加载链(Battle.loadBattleArt 同款, 导出供 InfiniteMap 共用):
 *  cards 分包 flipart 立即上屏(离线零等待)→wx.createImage+磁盘缓存(w 变体
 *  与主线同键)→浏览器/WKWebView 原生 Image 直载→占位圈。
 *  warmW(v217): 下行缩图变体宽——地标 384(与主线同键), 环境物 192(省带宽)。 */
export function rpgLoadArt(sp: Sprite, imgN: Node, art: string, box: number,
                           warmW = 384): void {
    (imgN as any).__w = art;
    if (!art) { drawArtPlaceholder(imgN); return; }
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

type QType = 'audio' | 'img' | 'word';

interface OptNode { node: Node; w: FlipWord; isImg: boolean; }

export class RpgBattle {
    private readonly root: Node;
    private readonly word: FlipWord;
    private readonly monsterW: FlipWord;
    private readonly distractors: FlipWord[];
    private readonly boss: boolean;   // v216 迷你 Boss(体型 1.35x/5 星/9s 逼近)
    private readonly bgTint: Color | null;   // v217 分区底色(随镇色板)
    private readonly cb: { win: (w: string) => void; close: () => void };
    private page: Node | null = null;
    private monsterN: Node | null = null;
    private playerN: Node | null = null;
    private qPanel: Node | null = null;
    private optRow: Node | null = null;
    private heartLabs: Label[] = [];
    private starLab: Label | null = null;
    private tipLab: Label | null = null;
    private phase: 'play' | 'reveal' | 'end' = 'play';
    private hearts = 3;
    private stars = 0;
    private needStars = 3;   // v216 Boss 关 5 星
    private qType: QType = 'audio';
    private opts: OptNode[] = [];
    private approachT = 0;
    private tick: any = null;
    private timers: any[] = [];
    private lastT = 0;
    private alive = false;

    constructor(root: Node, word: FlipWord, monsterW: FlipWord,
                distractors: FlipWord[], boss: boolean, bgTint: Color | null,
                cb: { win: (w: string) => void; close: () => void }) {
        this.root = root;
        this.word = word;
        this.monsterW = monsterW;
        this.distractors = distractors;
        this.boss = !!boss;
        this.bgTint = bgTint || null;
        this.needStars = this.boss ? 5 : 3;
        this.cb = cb;
    }

    start(): void {
        this.alive = true;
        this.buildShell();
        this.buildActors();
        this.nextQuestion(true);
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
        // 红心(左→右) 与 星(中)
        for (let i = 0; i < 3; i++) {
            const h = label('♥', 46, C.red, true);
            h.setPosition(150 + i * 46, 590, 0);
            page.addChild(h);
            this.heartLabs.push(h.getComponent(Label)!);
        }
        const star = label('☆'.repeat(this.needStars), 40, C.gold, true);
        star.setPosition(0, 590, 0);
        page.addChild(star);
        this.starLab = star.getComponent(Label)!;
        const tip = label('', 26, C.ink2, false);
        tip.setPosition(0, 535, 0);
        (tip.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
        tip.getComponent(UITransform)!.setContentSize(620, 36);
        page.addChild(tip);
        this.tipLab = tip.getComponent(Label)!;
        // v218 竞技圈: 怪物/主角脚下草地椭圆(战斗场景感)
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

    private buildActors(): void {
        this.ensurePlayer();
        this.ensureMonster();
    }

    private ensurePlayer(): void {
        if (this.playerN && this.playerN.isValid) return;
        // 主角: 程序画小勇士(词图复用, 后续豆包四向主角替换 M2)
        const pl = uiNode('rpgplayer');
        pl.addComponent(UITransform);
        const pg = pl.addComponent(Graphics);
        pg.fillColor = shade(C.gold, 0.35);
        pg.circle(0, -34, 34);          // 影
        pg.fill();
        pg.fillColor = C.math;
        pg.roundRect(-26, -30, 52, 64, 14);   // 身
        pg.fill();
        pg.fillColor = new Color(255, 224, 196, 255);
        pg.circle(0, 44, 24);           // 头
        pg.fill();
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
        rpgLoadArt(msp, mimg, this.monsterW.art, 190);
        if (this.boss) mn.setScale(1.35, 1.35, 1);   // v216 Boss 体型
        mn.setPosition(0, 250, 0);
        this.page!.addChild(mn);
        this.monsterN = mn;
        // 待机呼吸
        tween(mimg).to(0.7, { y: 18 }, { easing: 'sineInOut' })
            .to(0.7, { y: 2 }, { easing: 'sineInOut' })
            .union().repeatForever().start();
    }

    /* ---------- 出题 ---------- */

    private nextQuestion(first: boolean): void {
        if (!this.alive) return;
        this.phase = 'play';
        this.approachT = 0;
        if (first) {
            // 首题=听音选词(围栏复习入口: 先听见再认)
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
        q.setPosition(0, -30, 0);
        page.addChild(q);
        this.qPanel = q;
        const row = uiNode('ropt');
        row.addComponent(UITransform);
        row.setPosition(0, -430, 0);
        page.addChild(row);
        this.optRow = row;
        const list = this.options();
        if (this.qType === 'word') {
            // 看词选图: 题面=单词+中文+🔊, 选项=纯图卡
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
            // 看图选词: 题面=目标词图(无声), 选项=词胶囊
            const holder = uiNode('qh');
            holder.addComponent(UITransform).setContentSize(250, 250);
            const sp = holder.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            q.addChild(holder);
            rpgLoadArt(sp, holder, this.word.art, 240);
            list.forEach((w, i) => this.addWordOpt(row, w, i));
        } else {
            // 听音选词: 题面=大🔊(自动播), 选项=词胶囊
            const snd = circleButton(q, 62, 'media-output', C.math, C.card,
                () => this.say(), 56, '🔊');
            snd.setPosition(0, 20, 0);
            this.later(250, () => this.say());
            list.forEach((w, i) => this.addWordOpt(row, w, i));
        }
        this.setTip(this.qType === 'audio' ? '听一听, 点出你听到的单词'
            : this.qType === 'img' ? '看图片, 点出它的单词'
            : '点出这张图片');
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
        rpgLoadArt(sp, holder, w.art, 140);
        n.setPosition(-258 + i * 172, 0, 0);
        n.on(Node.EventType.TOUCH_END, () => this.onTap(n, w, true));
        row.addChild(n);
        this.opts.push({ node: n, w: w, isImg: true });
    }

    /** 选项底重绘(选对绿/选错红/亮答案绿, Battle.paintBtn 同款) */
    private paintOpt(o: OptNode, bg: Color): void {
        const g = o.node.getComponent(Graphics);
        const ut = o.node.getComponent(UITransform);
        if (!g || !ut) return;
        if (o.isImg) this.paintCapsule(g, ut.width, ut.height, bg, C.card);
        else this.paintCapsule(g, ut.width, ut.height, bg, C.card);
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

    /* ---------- 判定 ---------- */

    private onTap(btn: Node, w: FlipWord, isImg: boolean): void {
        if (!this.alive || this.phase !== 'play') return;
        const o = this.opts.find(x => x.node === btn);
        if (!o) return;
        if (w.w === this.word.w) {
            this.phase = 'reveal';
            this.paintOpt(o, C.green);
            sfx('right');
            this.stars += 1;
            if (this.starLab) {
                this.starLab.string =
                    '★'.repeat(this.stars) + '☆'.repeat(this.needStars - this.stars);
            }
            this.spell();
            this.later(1000, () => {
                if (!this.alive) return;
                if (this.stars >= this.needStars) this.showWin();
                else this.nextQuestion(false);
            });
        } else {
            this.phase = 'reveal';
            this.paintOpt(o, C.red);
            sfx('wrong');
            this.later(500, () => this.lunge());
            this.later(700, () => this.revealCorrect());
            // v217 答错后自动朗读正确词(听觉强化, 信息+重试)
            this.later(900, () => this.say());
            this.later(1800, () => {
                if (!this.alive) return;
                if (this.hearts <= 0) this.showLose();
                else this.reQuestion();
            });
        }
    }

    private spell(): void {
        if (!this.playerN || !this.monsterN || !this.page) return;
        const b = label('✦', 52, C.gold, true);
        b.setPosition(0, -280, 0);
        this.page.addChild(b);
        const my = this.monsterN.position.y;
        tween(b).to(0.3, { position: new Vec3(0, my, 0) }, { easing: 'sineIn' })
            .call(() => {
                if (this.monsterN && this.monsterN.isValid) {
                    burst(this.page!, this.monsterN.position,
                        [C.gold, C.green, C.math], 14);
                    const m = this.monsterN;
                    tween(m).to(0.12, { y: my + 24 })
                        .to(0.18, { y: 250 }, { easing: 'backOut' }).start();
                }
                if (b.isValid) b.destroy();
            }).start();
    }

    private lunge(): void {
        if (!this.monsterN || !this.monsterN.isValid) return;
        this.hearts -= 1;
        const lost = 3 - this.hearts;
        if (this.heartLabs[lost - 1]) {
            this.heartLabs[lost - 1].color = new Color(150, 140, 130, 255);
            if (this.heartLabs[lost - 1].node.isValid) {
                pulse(this.heartLabs[lost - 1].node);
            }
        }
        this.shake();
        // v216 怪物受击红闪(UIOpacity 闪两下)
        const mimg = this.monsterN.getChildByName('mimg');
        if (mimg && mimg.isValid) {
            const op = mimg.getComponent(UIOpacity) || mimg.addComponent(UIOpacity);
            tween(op).to(0.08, { opacity: 90 }).to(0.08, { opacity: 255 })
                .union().repeat(2).start();
        }
        const m = this.monsterN;
        tween(m).to(0.14, { y: -170 })
            .to(0.2, { y: 250 }, { easing: 'backOut' }).start();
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

    private showWin(): void {
        this.phase = 'end';
        sfx('clear');
        this.later(380, () => sfx('coin'));
        if (this.boss) this.later(900, () => sfx('coin'));   // v216 Boss 双铜钱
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
        const card = panel(560, 500, C.card, 24, true);
        card.setPosition(0, 20, 0);
        this.page!.addChild(card);
        const t = label(this.boss ? 'Boss 战胜了!' : '战胜了!', 44, C.green, true);
        t.setPosition(0, 202, 0);
        card.addChild(t);
        const holder = uiNode('wimg');
        holder.addComponent(UITransform).setContentSize(200, 200);
        holder.setPosition(0, 74, 0);
        const sp = holder.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        card.addChild(holder);
        rpgLoadArt(sp, holder, this.word.art, 190);
        const wt = label(dispWord(this.word.w), 46, C.ink, true);
        wt.setPosition(0, -50, 0);
        card.addChild(wt);
        const ct = label(this.word.cn, 28, C.ink2, false);
        ct.setPosition(0, -100, 0);
        (ct.getComponent(Label)!).overflow = Label.Overflow.SHRINK;
        ct.getComponent(UITransform)!.setContentSize(500, 36);
        card.addChild(ct);
        // v216 胜利卡带鼓励句(v65 enc 词库句, 学以致用反馈)
        if (this.word.enc) {
            const encT = label(this.word.enc, 22, C.math, false);
            encT.setPosition(0, -148, 0);
            const el = encT.getComponent(Label)!;
            el.overflow = Label.Overflow.SHRINK;
            el.lineHeight = 30;
            encT.getComponent(UITransform)!.setContentSize(500, 60);
            card.addChild(encT);
        }
        // v217 有鼓励句的词走「组句领奖」(组句=锻造台支柱, 零新数据);
        // 无 enc 词(极少数)直接 继续探索
        const go = button(card, 300, 88,
            this.word.enc ? '组句领奖' : '继续探索', C.green, C.card,
            () => {
                if (this.word.enc) {
                    card.destroy();
                    this.showForge();
                } else {
                    this.teardown();
                    this.cb.win(this.word.w);
                    this.cb.close();   // 胜/败/✕ 三条路都要复位宿主门控
                }
            }, 34);
        go.setPosition(0, -216, 0);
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
    private forgePos = 0;             // 下一个该拼的词序号
    private forgeCard: Node | null = null;
    private forgeLab: Label | null = null;
    private forgeSkip: Node | null = null;
    private forgeDone = false;

    private showForge(): void {
        this.forgeTokens = (this.word.enc || '').trim().split(/\s+/)
            .filter(t => t.length > 0);
        if (this.forgeTokens.length < 2) {
            this.forgeTokens = [];   // 异常短句退化为直接领奖
        }
        const card = this.forgeCard = panel(660, 560, C.card, 24, true);
        card.setPosition(0, 10, 0);
        this.page!.addChild(card);
        const t = label('把句子拼出来!', 40, C.green, true);
        t.setPosition(0, 232, 0);
        card.addChild(t);
        // 中文提示(拼什么意思的句子)
        const cn = label(this.word.enc_cn || '', 26, C.ink2, false);
        cn.setPosition(0, 180, 0);
        const cnl = cn.getComponent(Label)!;
        cnl.overflow = Label.Overflow.SHRINK;
        cnl.lineHeight = 34;
        cn.getComponent(UITransform)!.setContentSize(580, 44);
        card.addChild(cn);
        // 已拼出的句子(随点词块增长)
        const st = label('', 32, C.ink, true);
        st.setPosition(0, 128, 0);
        const stl = st.getComponent(Label)!;
        stl.overflow = Label.Overflow.SHRINK;
        stl.lineHeight = 40;
        st.getComponent(UITransform)!.setContentSize(600, 52);
        card.addChild(st);
        this.forgeLab = stl;
        // 词块(乱序, 行 5 个)
        const order = this.forgeTokens.slice();
        shuffle(order);
        if (order.length > 1 && order.join(' ') === this.forgeTokens.join(' ')) {
            order.push(order.shift()!);   // 恰好原序时轮转一位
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
        // 跳过(不强制, 完成后换 继续探索)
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
            // 答错: 块抖一下+正确块脉冲提示(信息+重试, 无惩罚)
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
            // 英文句子朗读→中文翻译朗读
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
        this.cb.win(this.word.w);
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
        rpgLoadArt(sp, holder, this.word.art, 190);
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
            this.hearts = 3;
            for (const h of this.heartLabs) h.color = C.red;
            this.stars = 0;
            if (this.starLab) this.starLab.string = '☆'.repeat(this.needStars);
            this.ensureMonster();   // v218 拆分 ensure: 不再重复建主角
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
        // v216 逼近速度分档: Boss 更快 / 剩最后一颗红心怜悯减速
        const sec = this.boss ? APPROACH_SEC_BOSS
            : (this.hearts <= 1 ? APPROACH_SEC_MERCY : APPROACH_SEC);
        const k = Math.min(1, this.approachT / sec);
        if (this.monsterN && this.monsterN.isValid) {
            const base = 250 - k * 400;   // 250 → -150(题面上方停, 不压选项)
            // y 由逼近控制, 呼吸动画挂在子节点 mimg 上不冲突
            const p = this.monsterN.position;
            this.monsterN.setPosition(p.x, base, 0);
            if (k >= 1) {
                // 被追上=等同答错(怪物扑击)
                this.phase = 'reveal';
                sfx('wrong');
                this.later(300, () => this.lunge());
                this.later(600, () => this.revealCorrect());
                this.later(1400, () => {
                    if (!this.alive) return;
                    if (this.hearts <= 0) this.showLose();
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
