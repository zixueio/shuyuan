/**
 * 英语争霸 — 亲友对战(一部手机面对面双人, v79·1211)
 *
 * 用户定版(v78 验收反馈两处改版): ①分割线=把屏幕长方形横割成上下两个
 * 近似正方形, 下半屏整体旋转 180°——手机平放两人面对面, 各自半屏都是正的;
 * ②选项要有图, 且是前面学过的词的示意——同一个学过的词, 三张已学词配图
 * 三选一(一对二错, 两侧各自洗牌), 看词选图。
 * 规则不变: 5 秒倒计时先点对的一方得 1 分; 点错本题禁手对方可继续答;
 * 超时/双错两侧亮绿正确图后进下一题; 10 题结算胜负, 再来一局/回开始页。
 * 词池=已学词(有配图优先, 与主线同源 PROG_KEY; 登录后服务器进度只抬不降
 * 下一局生效)。配图走 /sight/imgfile 磁盘缓存链(cachedImageSrc 384px 变体
 * 与主线卡面同键——主线玩过的词全部缓存命中零下载), 加载链照搬 FlipCard
 * 成熟三级: 分包 flipart 先上屏→wx.createImage 直载(浏览器预览 loadRemote)
 * →占位圈兜底。
 * 主线零改动: 独立页面由 Boot 开始页二选一进入, 退出整体销毁回开始页。
 * 教训沿用: 普通类宿主只用 setTimeout/setInterval + alive 守卫(v73)。
 */
import { Node, Label, Color, UITransform, Graphics, Vec3,
         Sprite, SpriteFrame, Texture2D, ImageAsset, assetManager } from 'cc';
import {
    C, uiNode, label, panel, fillRect, button, drawButtonShape,
    burst, pulse, floatUp, sfx, loadAudio, popIn, getCards,
} from './Theme';
import { FlipWord } from './FlipCard';
import { SIGHT_WORDS } from './WordData';
import { cachedImageSrc, warmImage } from './Cache';
import { loadLocal, audioUrl, sightImgUrl, afterLogin, getProgress, mgReport } from '../api/mgapi';

const PROG_KEY = 'flip_prog_v1';   // 与 FlipDemo.ts 同源
const ROUNDS = 10;                 // 每局题数
const ROUND_SEC = 5;               // 每题倒计时秒数
const OPT_BOX = 150;               // 选项图 contain-fit 框边长(选项卡 220 高上图下中文)
const MG_VER_BATTLE = 81;          // 与 FlipDemo MG_VER 同步 bump(埋点识别版本)

function shuffle(a: any[]): void {
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
    }
}

/** 半屏 UI 句柄(上下两块结构同构, 下块各元素镜像摆位+内容单独倒置) */
interface HalfUI {
    chip: Node | null;
    wordLab: Label | null;
    opts: Node[];
    cdLab: Label | null;
    roundLab: Label | null;
    sLab: Label | null;
}

export class Battle {
    private readonly root: Node;
    private readonly onExit: () => void;
    private page: Node | null = null;
    private alive = false;

    private allWords: FlipWord[] = [];  // 1667 词全表
    private pool: FlipWord[] = [];      // 已学词(答案池, 有配图优先)
    private order: FlipWord[] = [];     // 本局出题顺序(洗牌循环)
    private oi = 0;
    private lastW: string | null = null;
    private prog = 1;

    private round = 0;                  // 已出题数(1 起)
    private p1 = 0;
    private p2 = 0;
    private phase: 'idle' | 'play' | 'reveal' = 'idle';
    private locked: boolean[] = [false, false];
    private cd = ROUND_SEC;
    private ans: FlipWord | null = null;

    private halves: (HalfUI | null)[] = [null, null];
    private timers: any[] = [];
    private tick: any = null;

    constructor(root: Node, onExit: () => void) {
        this.root = root;
        this.onExit = onExit;
    }

    /** Boot/开始页调: 词表展平 + 本地进度出池 + 建页 + 开局 */
    start(): void {
        const lvls = SIGHT_WORDS && SIGHT_WORDS.levels;
        if (!lvls || !lvls.length || !lvls[0].words) {
            this.buildShell();
            const t = label('词表加载失败', 36, C.red, true);
            t.setPosition(0, 0, 0);
            this.page!.addChild(t);
            return;
        }
        for (const lv of lvls) this.allWords.push(...lv.words);
        const saved = loadLocal(PROG_KEY) as { level?: number } | null;
        const lv = saved && typeof saved.level === 'number' ? Math.floor(saved.level) : 1;
        this.prog = Math.min(Math.max(lv, 1), this.allWords.length);
        this.buildOrder();
        this.buildShell();
        mgReport('battle', {phase: 'start', prog: this.prog,
            pool: this.pool.length, ver: MG_VER_BATTLE});
        // 服务器进度只抬不降: 更新已学词池(本局进行中不动, 再来一局生效)
        afterLogin().then(() => getProgress().then((p: any) => {
            if (!this.alive) return;
            const mc = p && typeof p.max_cleared === 'number' ? Math.floor(p.max_cleared) : 0;
            const want = Math.min(mc + 1, this.allWords.length);
            if (want > this.prog) { this.prog = want; this.buildOrder(); }
        }).catch(() => { /* 静默 */ })).catch(() => { /* 静默 */ });
        this.later(600, () => this.nextRound());
    }

    /** 页面骨架: 背景 + 中线横割两个近似正方形(下半旋转 180 面对面) + 中缝退出 */
    private buildShell(): void {
        this.alive = true;
        const page = this.page = uiNode('battle');
        page.addComponent(UITransform).setContentSize(900, 1500);
        page.addChild(fillRect(900, 1500, C.bg));

        // 中间划线(横贯, 半透明墨色)
        const dv = fillRect(900, 5, new Color(140, 122, 100, 120));
        dv.setPosition(0, 0, 0);
        page.addChild(dv);

        // 中缝退出按钮(骑在线上, 两人都够得着)
        button(page, 150, 54, '退出', C.btnSoft, C.ink, () => this.exit(), 26)
            .setPosition(0, 0, 0);

        const ver = label('v' + MG_VER_BATTLE, 20, C.ink2, false);
        ver.setPosition(305, -620, 0);
        page.addChild(ver);

        this.halves[0] = this.buildHalf(0);
        this.halves[1] = this.buildHalf(1);

        this.root.addChild(page);
    }

    /** 一块半屏(640 高近似正方形): 玩家1(side 0)=线下, 玩家2(side 1)=线上
     *  (v80 用户定版)。v81 结构加固: 容器不再整体旋转——两半屏的**带触摸
     *  处理器的节点全部保持不旋转**(词板/选项按钮), 只把无触摸的装饰节点
     *  (玩家卡)与纯内容节点(文字/图片 label/sprite)单独 angle=180 倒置,
     *  摆位镜像到绝对坐标——触摸命中区全部轴对齐, 从根上排除倒置半屏
     *  点不了的可能(用户报「目前是无法操作的」)。 */
    private buildHalf(side: 0 | 1): HalfUI {
        const page = this.page!;
        const top = side === 1;             // 玩家2 上半正放; 玩家1 下半倒置
        const py = (y: number): number => top ? 320 + y : -320 - y;
        const flip = top ? 0 : 180;         // 该玩家内容的倒置角
        const col = side === 0 ? C.math : C.en;
        const name = side === 0 ? '玩家1' : '玩家2';
        const ui: HalfUI = { chip: null, wordLab: null, opts: [], cdLab: null,
            roundLab: null, sLab: null };

        // 玩家卡(半屏远端居中): 无触摸处理器, 整卡旋转安全
        const chip = panel(240, 70, C.card, 16, true);
        chip.name = 'chip';
        chip.setPosition(0, py(272), 0);
        if (!top) chip.angle = 180;
        page.addChild(chip);
        const nm = label(name, 24, col, true);
        nm.setPosition(-58, 0, 0);
        chip.addChild(nm);
        const sc = label('0', 38, C.ink, true);
        sc.setPosition(70, 0, 0);
        chip.addChild(sc);
        ui.sLab = sc.getComponent(Label);
        ui.chip = chip;

        // 词板: 学过的词大字(点板重听发音); 板不旋转, 字倒置
        const wp = panel(440, 150, C.card, 20, true);
        wp.setPosition(0, py(140), 0);
        page.addChild(wp);
        const wl = label('', 76, C.en, true);
        wl.angle = flip;
        wl.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
        wl.getComponent(UITransform)!.setContentSize(400, 110);
        wp.addChild(wl);
        ui.wordLab = wl.getComponent(Label);
        wp.on(Node.EventType.TOUCH_END, () => {
            if (this.alive && this.ans) this.playWord(this.ans);
        });

        // 三个选项卡槽位(每题重建, 见 renderOptions): 180x220 @x ±240/0

        // 倒计时+题号(靠中线, 该玩家视角读数; 纯 label 直接倒置)
        const cd = label('', 56, C.green, true);
        cd.setPosition(0, py(-225), 0);
        cd.angle = flip;
        cd.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
        cd.getComponent(UITransform)!.setContentSize(100, 80);
        page.addChild(cd);
        ui.cdLab = cd.getComponent(Label);
        const rl = label('', 22, C.ink2, false);
        rl.setPosition(0, py(-285), 0);
        rl.angle = flip;
        page.addChild(rl);
        ui.roundLab = rl.getComponent(Label);

        return ui;
    }

    /* ---------- 对局流程 ---------- */

    private buildOrder(): void {
        // 有配图的词优先做答案(选项是图, 答案没图=没法答)
        const artPool = this.allWords.slice(0, Math.max(1, Math.min(this.prog, this.allWords.length)))
            .filter(w => !!w.art);
        this.pool = artPool.length ? artPool
            : this.allWords.slice(0, Math.max(1, Math.min(this.prog, this.allWords.length)));
        this.order = this.pool.slice();
        shuffle(this.order);
        this.oi = 0;
    }

    /** 出题循环: 池耗尽重洗, 换局边界避免与上一题重复 */
    private nextAnswer(): FlipWord {
        if (this.oi >= this.order.length) {
            this.order = this.pool.slice();
            shuffle(this.order);
            this.oi = 0;
            if (this.order.length > 1 && this.lastW
                && this.order[0].w === this.lastW) {
                const t = this.order[0];
                this.order[0] = this.order[this.order.length - 1];
                this.order[this.order.length - 1] = t;
            }
        }
        const w = this.order[this.oi++];
        this.lastW = w.w;
        return w;
    }

    /** 三个选项词: 正确词 + 两个有配图的其他已学词(词与图键都不同) */
    private buildOptions(ans: FlipWord): FlipWord[] {
        const opts: FlipWord[] = [ans];
        const seenW = new Set<string>([ans.w]);
        const seenArt = new Set<string>([ans.art]);
        const take = (src: FlipWord[]) => {
            const sh = src.slice();
            shuffle(sh);
            for (const w of sh) {
                if (opts.length >= 3) break;
                if (w.art && !seenW.has(w.w) && !seenArt.has(w.art)) {
                    opts.push(w); seenW.add(w.w); seenArt.add(w.art);
                }
            }
        };
        take(this.pool);
        if (opts.length < 3) take(this.allWords);
        return opts;
    }

    private nextRound(): void {
        if (!this.alive) return;
        if (this.round >= ROUNDS) { this.endBattle(); return; }
        this.round += 1;
        this.renderRound();
    }

    private renderRound(): void {
        if (!this.page || !this.page.isValid) return;
        this.ans = this.nextAnswer();
        const base = this.buildOptions(this.ans);
        const l = base.slice(); shuffle(l);
        const r = base.slice(); shuffle(r);
        this.locked = [false, false];
        this.phase = 'play';
        for (const side of [0, 1] as (0 | 1)[]) {
            const ui = this.halves[side]!;
            if (ui.wordLab) ui.wordLab.string = this.ans.w;
            this.renderOptions(side, side === 0 ? l : r);
            if (ui.roundLab) {
                ui.roundLab.string = '第 ' + this.round + '/' + ROUNDS + ' 题';
            }
        }
        this.cd = ROUND_SEC;
        this.showCd();
        this.startCd();
        this.playWord(this.ans);
        // 下一题资源预热(发音+配图, 弱网到题即响/即显)
        const ni = this.oi < this.order.length ? this.order[this.oi] : null;
        if (ni) {
            loadAudio(audioUrl(ni.au), () => { /* 预热静默 */ });
            if (ni.art) warmImage(ni.art, 384);
        }
    }

    /** 一侧的三个选项卡(配图+中文释义, 直挂 page, 每题销毁重建):
     *  卡 180x220: 图 contain-fit 150 在上半(局部 +20), 中文在下方(局部 -78,
     *  SHRINK 防长释义溢出); 下半屏的图/中文内容节点各自 angle=180 倒置,
     *  按钮本体不旋转(触摸区轴对齐)。 */
    private renderOptions(side: 0 | 1, words: FlipWord[]): void {
        const ui = this.halves[side]!;
        for (const b of ui.opts) {
            if (b.isValid) b.destroy();
        }
        ui.opts = [];
        const top = side === 1;
        const py = (y: number): number => top ? 320 + y : -320 - y;
        const flip = top ? 0 : 180;
        const xs = [-240, 0, 240];
        words.forEach((w, i) => {
            const b = button(this.page!, 180, 220, '', C.card, C.ink,
                () => this.onTap(side, b, w), 20);
            b.setPosition(xs[i], py(-70), 0);
            const imgN = uiNode('art');
            imgN.angle = flip;
            imgN.addComponent(UITransform).setContentSize(OPT_BOX, OPT_BOX);
            imgN.setPosition(0, 20, 0);
            const sp = imgN.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            b.addChild(imgN);
            this.loadBattleArt(sp, imgN, w.art);
            const cn = label(w.cn, 26, C.ink, true);
            cn.angle = flip;
            cn.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
            cn.getComponent(UITransform)!.setContentSize(164, 44);
            cn.setPosition(0, -78, 0);
            b.addChild(cn);
            ui.opts.push(b);
        });
    }

    private onTap(side: 0 | 1, btn: Node, w: FlipWord): void {
        if (!this.alive || this.phase !== 'play' || this.locked[side] || !this.ans) return;
        if (w.w === this.ans.w) {
            // 谁先选出谁赢(v81): 只亮选定者自己一侧的卡, 对方侧不再连带点亮
            // (v79 的两侧亮绿被用户看成「一个选了什么另一个也选什么」)
            this.phase = 'reveal';
            this.locked = [true, true];
            this.stopTick();
            if (side === 0) { this.p1 += 1; this.setScore(0); }
            else { this.p2 += 1; this.setScore(1); }
            this.paintBtn(btn, C.green, C.card);
            sfx('right');
            burst(this.page!, new Vec3(0, side === 0 ? -60 : 60, 0),
                [C.gold, C.green, side === 0 ? C.math : C.en], 14);
            this.floatPlus(side);
            this.later(1100, () => this.nextRound());
        } else {
            this.locked[side] = true;
            this.paintBtn(btn, C.red, C.card);
            sfx('wrong');
            if (this.locked[0] && this.locked[1]) {
                this.phase = 'reveal';
                this.stopTick();
                this.revealCorrect();
                this.later(1200, () => this.nextRound());
            }
        }
    }

    private onTimeout(): void {
        if (!this.alive || this.phase !== 'play') return;
        this.phase = 'reveal';
        this.locked = [true, true];
        this.revealCorrect();
        this.later(1200, () => this.nextRound());
    }

    /* ---------- 渲染小件 ---------- */

    /** 重绘按钮配色(选对绿/选错红/亮答案绿) */
    private paintBtn(b: Node, bg: Color, fg: Color): void {
        const g = b.getComponent(Graphics);
        const ut = b.getComponent(UITransform);
        if (g && ut) drawButtonShape(g, ut.width, ut.height, bg);
        const t = b.children[0] && b.children[0].getComponent(Label);
        if (t) t.color = fg;
    }

    /** 两侧把正确答案选项点亮成绿色(选项图节点带 __w=art 归一形标记) */
    private revealCorrect(): void {
        if (!this.ans) return;
        for (const side of [0, 1] as (0 | 1)[]) {
            for (const b of this.halves[side]!.opts) {
                const hit = b.children.find(ch =>
                    ch.name === 'art' && (ch as any).__w === this.ans!.art);
                if (hit) this.paintBtn(b, C.green, C.card);
            }
        }
    }

    private showCd(): void {
        for (const side of [0, 1] as (0 | 1)[]) {
            const lab = this.halves[side] && this.halves[side]!.cdLab;
            if (!lab) continue;
            lab.string = String(Math.max(0, this.cd));
            lab.color = this.cd >= 4 ? C.green : (this.cd >= 2 ? C.gold : C.red);
            const n = lab.node;
            if (n && n.isValid) pulse(n);
        }
    }

    private setScore(side: 0 | 1): void {
        const ui = this.halves[side];
        if (!ui) return;
        if (ui.sLab) ui.sLab.string = String(side === 0 ? this.p1 : this.p2);
        const chip = ui.chip;
        if (chip && chip.isValid) pulse(chip);
    }

    private floatPlus(side: 0 | 1): void {
        const f = label('+1', 44, C.goldDark, true);
        f.setPosition(0, side === 0 ? -40 : 40, 0);
        if (side === 0) f.angle = 180;   // 面对面: 玩家1(下侧)浮字倒置
        this.page!.addChild(f);
        floatUp(f, 0, 26);
        this.later(700, () => { if (f.isValid) f.destroy(); });
    }

    private playWord(w: FlipWord): void {
        loadAudio(audioUrl(w.au), (clip) => {
            if (!this.alive || !clip || !this.ans || this.ans.w !== w.w) return;
            try { clip.playOneShot(1); }
            catch (e) { try { clip.play(); } catch (_) { /* 静默 */ } }
        });
    }

    /* ---------- 配图加载(照搬 FlipCard 成熟链, 静默占位版) ---------- */

    /** 三级链: 分包 flipart 先上屏(离线零等待)→wx.createImage 直载磁盘缓存
     *  384 变体(与主线卡面同键, 主线玩过的词全命中)→浏览器 loadRemote→占位圈。 */
    private loadBattleArt(sp: Sprite, imgN: Node, art: string): void {
        (imgN as any).__w = art;   // revealCorrect 用(词键同 art 归一形)
        if (!art) { this.drawPlaceholder(imgN); return; }
        let settled = false;
        // 分包 flipart 立即兜底上屏(与卡面同源, 离线也有图)
        getCards((bundle: any) => {
            if (!bundle || settled || !imgN.isValid) return;
            bundle.load('flipart/' + art + '/spriteFrame', SpriteFrame,
                (err: Error | null, sf: any) => {
                    if (!err && sf && !settled && imgN.isValid
                        && !sp.spriteFrame) {
                        sp.spriteFrame = sf as SpriteFrame;
                    }
                });
        });
        const wxapi: any = (globalThis as any).wx;
        const fitAndSet = (src: any, iw: number, ih: number): boolean => {
            try {
                const imageAsset = src instanceof ImageAsset ? src : new ImageAsset(src);
                const tex = new Texture2D();
                tex.image = imageAsset;
                const sf = new SpriteFrame();
                sf.texture = tex;
                sp.spriteFrame = sf;
                const s = Math.min(OPT_BOX / iw, OPT_BOX / ih);
                imgN.getComponent(UITransform)!.setContentSize(
                    Math.round(iw * s), Math.round(ih * s));
                return true;
            } catch (e) { return false; }
        };
        if (wxapi && typeof wxapi.createImage === 'function') {
            const finishErr = () => {
                if (settled) return;
                settled = true;
                this.drawPlaceholder(imgN);
            };
            const timer = setTimeout(finishErr, 12000);
            const img = wxapi.createImage();
            img.onload = () => {
                if (settled || !imgN.isValid) return;
                settled = true;
                clearTimeout(timer);
                if (!img.width || !img.height) { this.drawPlaceholder(imgN); return; }
                if (!fitAndSet(img, img.width, img.height)) this.drawPlaceholder(imgN);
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
        // 浏览器预览(Creator 无 wx): loadRemote XHR 链
        assetManager.loadRemote<ImageAsset>(sightImgUrl(art, 384), { extname: '.png' },
            (err: Error | null, asset: ImageAsset) => {
                if (settled || !imgN.isValid) return;
                settled = true;
                if (!err && asset && asset.width && asset.height) {
                    if (!fitAndSet(asset, asset.width, asset.height)) {
                        this.drawPlaceholder(imgN);
                    }
                    return;
                }
                this.drawPlaceholder(imgN);
            });
    }

    /** 占位圈(缺图兜底, 静默不计数) */
    private drawPlaceholder(imgN: Node): void {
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
        const q = label('?', 44, C.ink2, true);
        imgN.addChild(q);
    }

    /* ---------- 结算/退出 ---------- */

    private endBattle(): void {
        this.phase = 'idle';
        mgReport('battle', {phase: 'end', p1: this.p1, p2: this.p2, ver: MG_VER_BATTLE});
        const ov = uiNode('bresult');
        ov.addComponent(UITransform).setContentSize(900, 1500);
        ov.addChild(fillRect(900, 1500, C.mask));
        const card = panel(560, 520, C.card, 24, true);
        ov.addChild(card);
        const draw = this.p1 === this.p2;
        const win = draw ? '平局!' : (this.p1 > this.p2 ? '玩家1 获胜!' : '玩家2 获胜!');
        const col = draw ? C.goldDark : (this.p1 > this.p2 ? C.math : C.en);
        // 胜负横幅双朝向(面对面两人各自正读); 比分/按钮居中
        const mkBanner = (y: number, flipped: boolean): void => {
            const b = label(win, 46, col, true);
            b.setPosition(0, y, 0);
            if (flipped) b.angle = 180;
            card.addChild(b);
        };
        mkBanner(150, false);
        mkBanner(-150, true);
        const sc = label(this.p1 + ' : ' + this.p2, 60, C.ink, true);
        sc.setPosition(0, 0, 0);
        card.addChild(sc);
        button(card, 250, 76, '🔁 再来一局', C.green, C.card, () => this.restart(ov), 30)
            .setPosition(-135, -195, 0);
        button(card, 250, 76, '返回开始页', C.btnSoft, C.ink, () => this.exit(), 30)
            .setPosition(135, -195, 0);
        this.page!.addChild(ov);
        popIn(card, 0, 0.3);
        if (!draw) {
            burst(this.page!, new Vec3(0, 0, 0), [C.gold, C.green, C.math, C.en], 18);
            sfx('clear');
        } else {
            sfx('coin');
        }
    }

    private restart(ov: Node): void {
        this.clearTimers();
        if (ov.isValid) ov.destroy();
        for (const s of [0, 1] as (0 | 1)[]) {
            const ui = this.halves[s];
            if (ui) {
                for (const b of ui.opts) {
                    if (b.isValid) b.destroy();
                }
                ui.opts = [];
                if (ui.wordLab) ui.wordLab.string = '';
                if (ui.roundLab) ui.roundLab.string = '';
                if (ui.cdLab) ui.cdLab.string = '';
            }
        }
        this.round = 0;
        this.p1 = 0;
        this.p2 = 0;
        for (const s of [0, 1] as (0 | 1)[]) {
            const ui = this.halves[s];
            if (ui && ui.sLab) ui.sLab.string = '0';
        }
        this.buildOrder();
        this.later(400, () => this.nextRound());
    }

    /** 退出对战: 清定时器/毁页/回开始页 */
    private exit(): void {
        this.alive = false;
        this.clearTimers();
        if (this.page && this.page.isValid) this.page.destroy();
        this.page = null;
        if (this.onExit) this.onExit();
    }

    /* ---------- 定时器(普通类宿主只用 setTimeout/interval + alive 守卫) ---------- */

    /** 倒计时节拍(每题重建, reveal/退出即停; cd 到 0 判超时) */
    private startCd(): void {
        this.stopTick();
        this.tick = setInterval(() => {
            if (!this.alive) { this.stopTick(); return; }
            this.cd -= 1;
            this.showCd();
            if (this.cd <= 0) {
                this.stopTick();
                this.onTimeout();
            }
        }, 1000);
    }

    private later(ms: number, fn: () => void): void {
        const id = setTimeout(() => {
            if (!this.alive) return;
            fn();
        }, ms);
        this.timers.push(id);
    }

    private stopTick(): void {
        if (this.tick) { clearInterval(this.tick); this.tick = null; }
    }

    private clearTimers(): void {
        for (const id of this.timers) clearTimeout(id);
        this.timers.length = 0;
        this.stopTick();
    }
}
