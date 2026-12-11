/**
 * 英语争霸 — 亲友对战(一部手机同屏双人, v78·1211)
 *
 * 用户定版: 一部手机中间划线, 两侧各一名玩家; 每题双方同看一个「学过的词」
 * + 各自三个中文释义选项(一对一错错, 两侧各自洗牌), 5 秒倒计时, 谁先点对
 * 谁那边得 1 分; 点错的一方本题禁手, 对方可继续作答; 都不中/都错亮绿正确
 * 答案后进下一题; 10 题打完结算胜负, 可再来一局或回开始页。
 * 词源=已学词(本地进度 prog 内的词表前段, 与主线同源 PROG_KEY; 登录后服务
 * 器进度只抬不降, 下一局生效)。干扰项=已学词的中文释义, 不足 3 词从全表借。
 * 主线零改动: 独立页面由 Boot 开始页二选一进入, 退出整体销毁回开始页。
 * 教训沿用: 普通类宿主只用 setTimeout/setInterval + alive 守卫(绝不用
 * Component 生命周期 API, v73 三连炸教训)。
 */
import { Node, Label, Color, UITransform, Graphics, Vec3 } from 'cc';
import {
    C, uiNode, label, panel, fillRect, button, drawButtonShape,
    burst, pulse, floatUp, sfx, loadAudio, popIn,
} from './Theme';
import { FlipWord } from './FlipCard';
import { SIGHT_WORDS } from './WordData';
import { loadLocal, audioUrl, afterLogin, getProgress, mgReport } from '../api/mgapi';

const PROG_KEY = 'flip_prog_v1';   // 与 FlipDemo.ts 同源
const ROUNDS = 10;                 // 每局题数
const ROUND_SEC = 5;               // 每题倒计时秒数
const MG_VER_BATTLE = 78;          // 与 FlipDemo MG_VER 同步 bump(埋点识别版本)

function shuffle(a: any[]): void {
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
    }
}

export class Battle {
    private readonly root: Node;
    private readonly onExit: () => void;
    private page: Node | null = null;
    private alive = false;

    private allWords: FlipWord[] = [];  // 1667 词全表
    private pool: FlipWord[] = [];      // 已学词(答案池)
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

    private sideN: (Node | null)[] = [null, null];   // 两侧每题整容器(换题整体销毁)
    private opts: Node[][] = [[], []];               // 每侧选项按钮(亮答案重绘用)
    private pc: (Node | null)[] = [null, null];      // 玩家卡(pulse 用)
    private sLab: (Label | null)[] = [null, null];   // 分数 Label
    private cdLab: Label | null = null;              // 倒计时
    private roundLab: Label | null = null;           // 第 N/10 题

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

    /** 页面骨架: 背景/顶栏(玩家卡×2+倒计时)/中线/提示/退出 */
    private buildShell(): void {
        this.alive = true;
        const page = this.page = uiNode('battle');
        page.addComponent(UITransform).setContentSize(900, 1500);
        page.addChild(fillRect(900, 1500, C.bg));

        // 中间划线(半透明墨色, 竖贯对战区)
        const dv = fillRect(5, 900, new Color(140, 122, 100, 120));
        dv.setPosition(0, -15, 0);
        page.addChild(dv);
        const vs = label('VS', 34, C.goldDark, true);
        vs.setPosition(0, 448, 0);
        page.addChild(vs);

        // 顶栏: 玩家卡 ×2 + 倒计时 + 局数
        const mkCard = (side: 0 | 1, name: string, col: Color): Node => {
            const card = panel(220, 92, C.card, 18, true);
            card.setPosition(side === 0 ? -185 : 185, 560, 0);
            page.addChild(card);
            const nm = label(name, 24, col, true);
            nm.setPosition(0, 22, 0);
            card.addChild(nm);
            const sc = label('0', 40, C.ink, true);
            sc.setPosition(0, -14, 0);
            card.addChild(sc);
            this.sLab[side] = sc.getComponent(Label);
            return card;
        };
        this.pc[0] = mkCard(0, '玩家1', C.math);
        this.pc[1] = mkCard(1, '玩家2', C.en);

        const cdN = label('5', 68, C.green, true);
        cdN.setPosition(0, 560, 0);
        cdN.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
        cdN.getComponent(UITransform)!.setContentSize(120, 96);
        page.addChild(cdN);
        this.cdLab = cdN.getComponent(Label);

        const rl = label('', 26, C.ink2, false);
        rl.setPosition(0, 490, 0);
        page.addChild(rl);
        this.roundLab = rl.getComponent(Label);

        const hint = label('先点对的得 1 分 · 点错本题禁手', 24, C.ink2, false);
        hint.setPosition(0, -235, 0);
        page.addChild(hint);

        button(page, 200, 64, '退出对战', C.btnSoft, C.ink, () => this.exit(), 26)
            .setPosition(0, -540, 0);

        const ver = label('v' + MG_VER_BATTLE, 20, C.ink2, false);
        ver.setPosition(305, -605, 0);
        page.addChild(ver);

        this.root.addChild(page);
    }

    /* ---------- 对局流程 ---------- */

    private buildOrder(): void {
        this.pool = this.allWords.slice(0, Math.max(1, Math.min(this.prog, this.allWords.length)));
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

    /** 三个选项: 正确释义 + 两个干扰释义(先已学池后全表, 释义去重) */
    private buildOptions(ans: FlipWord): string[] {
        const opts: string[] = [ans.cn];
        const seen = new Set<string>([ans.cn]);
        const take = (src: FlipWord[]) => {
            const sh = src.slice();
            shuffle(sh);
            for (const w of sh) {
                if (opts.length >= 3) break;
                if (w.cn && !seen.has(w.cn)) { opts.push(w.cn); seen.add(w.cn); }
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
        this.renderSide(0, l);
        this.renderSide(1, r);
        if (this.roundLab) {
            this.roundLab.string = '第 ' + this.round + '/' + ROUNDS + ' 题';
        }
        this.cd = ROUND_SEC;
        this.showCd();
        this.startCd();
        this.playWord(this.ans);
        // 下一题发音预热(弱网到题即响)
        const ni = this.oi < this.order.length ? this.order[this.oi] : null;
        if (ni) loadAudio(audioUrl(ni.au), () => { /* 预热静默 */ });
    }

    /** 一侧的题板 + 三个选项(整容器挂 sideN, 换题销毁重建) */
    private renderSide(side: 0 | 1, order: string[]): void {
        const dir = side === 0 ? -1 : 1;
        const x = dir * 172;
        if (this.sideN[side] && this.sideN[side]!.isValid) this.sideN[side]!.destroy();
        const host = this.sideN[side] = uiNode('side' + side);
        this.page!.addChild(host);

        const wp = panel(310, 170, C.card, 20, true);
        wp.setPosition(x, 330, 0);
        host.addChild(wp);
        const wl = label(this.ans!.w, 64, C.en, true);
        wl.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
        wl.getComponent(UITransform)!.setContentSize(270, 110);
        wp.addChild(wl);
        // 点题板重听发音(两侧同词同音)
        wp.on(Node.EventType.TOUCH_END, () => {
            if (this.alive && this.ans) this.playWord(this.ans);
        });

        this.opts[side] = [];
        const ys = [185, 45, -95];
        order.forEach((txt, i) => {
            const b = button(host, 310, 118, txt, C.btnSoft, C.ink,
                () => this.onTap(side, b, txt), 30);
            b.setPosition(x, ys[i], 0);
            const t = b.children[0] && b.children[0].getComponent(Label);
            if (t) {
                t.overflow = Label.Overflow.SHRINK;
                t.node.getComponent(UITransform)!.setContentSize(282, 98);
            }
            this.opts[side].push(b);
        });
    }

    private onTap(side: 0 | 1, btn: Node, txt: string): void {
        if (!this.alive || this.phase !== 'play' || this.locked[side] || !this.ans) return;
        if (txt === this.ans.cn) {
            this.phase = 'reveal';
            this.locked = [true, true];
            this.stopTick();
            if (side === 0) { this.p1 += 1; this.setScore(0); }
            else { this.p2 += 1; this.setScore(1); }
            this.paintBtn(btn, C.green, C.card);
            sfx('right');
            const dir = side === 0 ? -1 : 1;
            burst(this.page!, new Vec3(dir * 172, 330, 0),
                [C.gold, C.green, side === 0 ? C.math : C.en], 14);
            this.floatPlus(dir);
            this.revealCorrect();   // 对方一侧也亮出正确答案(学习)
            this.later(1000, () => this.nextRound());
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

    /** 重绘按钮配色(画对绿/画错红/亮答案绿) */
    private paintBtn(b: Node, bg: Color, fg: Color): void {
        const g = b.getComponent(Graphics);
        const ut = b.getComponent(UITransform);
        if (g && ut) drawButtonShape(g, ut.width, ut.height, bg);
        const t = b.children[0] && b.children[0].getComponent(Label);
        if (t) t.color = fg;
    }

    /** 两侧把正确答案选项点亮成绿色 */
    private revealCorrect(): void {
        if (!this.ans) return;
        for (const side of [0, 1] as (0 | 1)[]) {
            for (const b of this.opts[side]) {
                const t = b.children[0] && b.children[0].getComponent(Label);
                if (t && t.string === this.ans.cn) this.paintBtn(b, C.green, C.card);
            }
        }
    }

    private showCd(): void {
        if (!this.cdLab) return;
        this.cdLab.string = String(Math.max(0, this.cd));
        this.cdLab.color = this.cd >= 4 ? C.green : (this.cd >= 2 ? C.gold : C.red);
        const n = this.cdLab.node;
        if (n && n.isValid) pulse(n);
    }

    private setScore(side: 0 | 1): void {
        const lab = this.sLab[side];
        if (lab) lab.string = String(side === 0 ? this.p1 : this.p2);
        const card = this.pc[side];
        if (card && card.isValid) pulse(card);
    }

    private floatPlus(dir: number): void {
        const f = label('+1', 44, C.goldDark, true);
        f.setPosition(dir * 172, 440, 0);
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

    /* ---------- 结算/退出 ---------- */

    private endBattle(): void {
        this.phase = 'idle';
        mgReport('battle', {phase: 'end', p1: this.p1, p2: this.p2, ver: MG_VER_BATTLE});
        const ov = uiNode('bresult');
        ov.addComponent(UITransform).setContentSize(900, 1500);
        ov.addChild(fillRect(900, 1500, C.mask));
        const card = panel(560, 560, C.card, 24, true);
        ov.addChild(card);
        const t = label('对战结束', 40, C.ink, true);
        t.setPosition(0, 222, 0);
        card.addChild(t);
        const draw = this.p1 === this.p2;
        const win = draw ? '平局!' : (this.p1 > this.p2 ? '玩家1 获胜!' : '玩家2 获胜!');
        const wl = label(win, 52, draw ? C.goldDark : (this.p1 > this.p2 ? C.math : C.en), true);
        wl.setPosition(0, 128, 0);
        card.addChild(wl);
        const sc = label(this.p1 + ' : ' + this.p2, 64, C.ink, true);
        sc.setPosition(0, 26, 0);
        card.addChild(sc);
        const s1 = label('玩家1', 24, C.math, false);
        s1.setPosition(-120, -36, 0);
        card.addChild(s1);
        const s2 = label('玩家2', 24, C.en, false);
        s2.setPosition(120, -36, 0);
        card.addChild(s2);
        button(card, 250, 76, '🔁 再来一局', C.green, C.card, () => this.restart(ov), 30)
            .setPosition(-135, -160, 0);
        button(card, 250, 76, '返回开始页', C.btnSoft, C.ink, () => this.exit(), 30)
            .setPosition(135, -160, 0);
        const hint = label('对战只用学过的词, 不影响闯关进度', 22, C.ink2, false);
        hint.setPosition(0, -242, 0);
        card.addChild(hint);
        this.page!.addChild(ov);
        popIn(card, 0, 0.3);
        if (!draw) {
            burst(this.page!, new Vec3(0, 150, 0), [C.gold, C.green, C.math, C.en], 18);
            sfx('clear');
        } else {
            sfx('coin');
        }
    }

    private restart(ov: Node): void {
        this.clearTimers();
        if (ov.isValid) ov.destroy();
        for (const s of [0, 1] as (0 | 1)[]) {
            if (this.sideN[s] && this.sideN[s]!.isValid) this.sideN[s]!.destroy();
            this.sideN[s] = null;
            this.opts[s] = [];
        }
        this.round = 0;
        this.p1 = 0;
        this.p2 = 0;
        if (this.sLab[0]) this.sLab[0]!.string = '0';
        if (this.sLab[1]) this.sLab[1]!.string = '0';
        if (this.roundLab) this.roundLab.string = '';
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
