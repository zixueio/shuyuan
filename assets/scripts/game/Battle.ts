/**
 * 英语争霸 — 亲友对战(一部手机面对面双人, v84·1211)
 *
 * v123(2026-12-13): 用户「胜利方还要能看到一个奖杯」——结算卡胜方比分旁
 * 加 🏆(46px, 比分右侧, 与比分同行易对位; 平局两边都没有), 两张卡内容
 * 同构(v121 朝向锁死不受影响), 双方都能看到奖杯落在谁的比分旁。版本号
 * 跳过 122(主线 MG_VER=122 已占用, 避免 ver:122 grep 判据混淆)。
 * MG_VER_BATTLE 121→123。
 * v121(2026-12-12): 用户定版「对战成绩一个是给玩家一看的, 文字方向要和玩家
 * 一玩的都一样, 一个是给玩家二看的要和玩家二视角都一样」——战绩卡/结算卡
 * 整卡单一朝向: 玩家1 的卡(下半屏侧)全卡正立, 玩家2 的卡(上半屏侧)整卡
 * 180°, 每张卡里所有文字(标题/总场次/双方成绩/最近战绩/按钮)都在持卡人
 * 视角正立可读; 拆 v118/v120 卡内分区混排(左正右倒对谁都有一半是倒的,
 * v86 整卡镜像先例: 按钮放翻转卡内真机可点)。MG_VER_BATTLE 120→121。
 * v120(2026-12-12): 用户「玩家二的对战成绩需要调转方向, 与玩家二看字的方向
 * 一致」——战绩卡(buildRecordCard)与结算卡同款补分区朝向: 左区=玩家1(卡内
 * 正立)/右区=玩家2(区内再转 180°), 各自的胜场+累计比分都在自己视角正立可读;
 * 原混排的「玩家1胜 a · 玩家2胜 b · 平 c」与「p1sum : p2sum」两行拆除, 平局
 * 计数并入「总场次 N 局」行; 共享内容(标题/总场次/最近战绩/按钮)维持 v116
 * 同侧正读不动; 结算卡 v118 分区零回退。MG_VER_BATTLE 119→120。
 * v86(2026-12-11): 用户「比赛成绩看怎么弄让两个方向的人都方便看到」——
 * 打满 10 题的结算卡与红色结束钮的战绩通晒面板都改成双朝向镜像卡:
 * 上下两张同构卡(560 宽, 中心 ±270), 下卡整卡 angle=180, 面对面两人
 * 各自正读; 每张卡都带 🔁再来一局/返回开始页 双按钮(功能相同谁够到谁点);
 * 结算卡=胜负横幅+比分+双方名, 战绩卡=标题/总场次/胜场行/累计比分/
 * 最近三局; recOv 战绩覆盖层跟踪(结束钮重按先拆旧面板防叠层)。MG_VER 85→86。
 * v85(2026-12-11): 用户验收反馈「玩家 2 这几个字转过去给玩家 2 看,
 * 中间用一个大的 emoji 的圆形结束表情, 不要用文字」——①玩家2 中线标识
 * 整卡 angle=180(名字+分数转过去给对面玩家读; 纯展示节点旋转安全);
 * ②红色文字结束钮改大号 🛑 停止表情(84px, 150x150 隐形命中区, 无文字),
 * 点按=结束通晒战绩(战绩面板含 返回开始页 承接退出语义)。MG_VER 84→85。
 * 用户定版(v83→v84 布局重排): ①选词卡片放到最下面=每半屏最外端(各自玩家
 * 视角的屏幕底边); ②玩家 1/2 标识放到中线, 一左一右(玩家1 左/玩家2 右,
 * 屏幕正立方向); ③中间改红色「结束」按钮; ④按下通晒累计对战成绩——战绩
 * 本地累计存档(battle_record_v1: 总场次/双方胜场/平局/累计比分/最近五局),
 * 对局正常打完也自动记入; 结束面板给 再来一局/返回开始页。
 * 规则不变: 位置=玩家1 线下/玩家2 线上; 文字方向=线下正放/线上倒置;
 * 同一个学过的词三张「前面学过的词」配图+中文三选一(两侧各自洗牌),
 * 5 秒倒计时先点对的一方得 1 分且只亮自己一侧, 点错本题禁手, 超时/双错
 * 两侧亮绿正确卡后进下一题; 10 题结算胜负。
 * 词池=已学词(有配图优先, PROG_KEY 与主线同源, 服务器进度只抬不降下一局
 * 生效); 配图走 /sight/imgfile 磁盘缓存 384 变体与主线卡面同键, 加载链照搬
 * FlipCard 三级(分包 flipart 先上屏→wx.createImage→浏览器 loadRemote→占位圈)。
 * 触摸加固(v81 保留): 带触摸处理器的节点全部不旋转, 仅纯内容节点按各自
 * flip 倒置, 摆位镜像到绝对坐标, 命中区轴对齐。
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
import { loadLocal, saveLocal, audioUrl, sightImgUrl,
         afterLogin, getProgress, mgReport } from '../api/mgapi';

const PROG_KEY = 'flip_prog_v1';   // 与 FlipDemo.ts 同源
const REC_KEY = 'battle_record_v1';// 累计对战战绩存档
const ROUNDS = 10;                 // 每局题数
const ROUND_SEC = 5;               // 每题倒计时秒数
const OPT_BOX = 150;               // 选项图 contain-fit 框边长(选项卡 220 高上图下中文)
const MG_VER_BATTLE = 123;          // 与 FlipDemo MG_VER 同步 bump(埋点识别版本; 跳过 122=主线占用)

function shuffle(a: any[]): void {
    for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const t = a[i]; a[i] = a[j]; a[j] = t;
    }
}

/** 累计对战战绩(本地存档) */
interface BattleRecord {
    games: number;   // 打完的总局数
    p1w: number;     // 玩家1 胜场
    p2w: number;     // 玩家2 胜场
    draws: number;   // 平局场
    p1sum: number;   // 玩家1 累计得分
    p2sum: number;   // 玩家2 累计得分
    last: { p1: number; p2: number }[];   // 最近五局比分
}

/** 半屏 UI 句柄(上下两块结构同构, 下块内容正放/上块倒置——v83) */
interface HalfUI {
    chip: Node | null;      // 中线玩家标识卡(pulse 用)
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
    private resOv: Node | null = null;      // 结算覆盖层(结束按钮按下时要拆)
    private recOv: Node | null = null;      // 战绩通晒覆盖层
    private timers: any[] = [];
    private tick: any = null;

    private extPool: FlipWord[] | null = null;  // v110 外部传入词池(过关卡 ⚔️ 入口=本关之前的词汇)
    private onNext: (() => void) | null = null;  // v115 「挑战下一关」回调(回主线直接进下一关)

    constructor(root: Node, onExit: () => void, poolWords?: FlipWord[],
                onNext?: () => void) {
        this.root = root;
        this.onExit = onExit;
        this.extPool = poolWords && poolWords.length ? poolWords : null;
        this.onNext = onNext || null;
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

    /** 页面骨架: 背景 + 中线横割 + 中线一排(玩家1标识|红色结束钮|玩家2标识) */
    private buildShell(): void {
        this.alive = true;
        const page = this.page = uiNode('battle');
        page.addComponent(UITransform).setContentSize(900, 1500);
        page.addChild(fillRect(900, 1500, C.bg));

        // 中间划线(横贯, 半透明墨色)
        const dv = fillRect(900, 5, new Color(140, 122, 100, 120));
        dv.setPosition(0, 0, 0);
        page.addChild(dv);

        const ver = label('v' + MG_VER_BATTLE, 20, C.ink2, false);
        ver.setPosition(305, -620, 0);
        page.addChild(ver);

        // 中线一排(v85): 玩家1 标识(左, 正立) | 大号🛑结束表情(中, 无文字) |
        // 玩家2 标识(右, 整卡转 180° 给对面玩家看——纯展示节点旋转安全)
        const mkBadge = (side: 0 | 1, x: number, flipped: boolean): void => {
            const badge = panel(200, 64, C.card, 16, true);
            badge.name = 'chip';
            badge.setPosition(x, 0, 0);
            if (flipped) badge.angle = 180;   // 玩家2: 转过去给对面玩家读
            page.addChild(badge);
            const nm = label(side === 0 ? '玩家1' : '玩家2', 22,
                side === 0 ? C.math : C.en, true);
            nm.setPosition(-48, 0, 0);
            badge.addChild(nm);
            const sc = label('0', 32, C.ink, true);
            sc.setPosition(56, 0, 0);
            badge.addChild(sc);
            const ui = this.halves[side] || ({ opts: [] } as HalfUI);
            ui.chip = badge;
            ui.sLab = sc.getComponent(Label);
            this.halves[side] = ui;
        };
        mkBadge(0, -185, false);
        const endHit = uiNode('endbtn');
        endHit.addComponent(UITransform).setContentSize(150, 150);
        endHit.setPosition(0, 0, 0);
        const endEm = label('🛑', 84, C.ink, true);
        endHit.addChild(endEm);
        endHit.on(Node.EventType.TOUCH_END, () => this.pressEnd());
        page.addChild(endHit);
        mkBadge(1, 185, true);

        this.halves[0] = Object.assign(this.halves[0] || { opts: [] } as HalfUI,
            this.buildHalf(0));
        this.halves[1] = Object.assign(this.halves[1] || { opts: [] } as HalfUI,
            this.buildHalf(1));

        this.root.addChild(page);
    }

    /** 一块半屏(640 高近似正方形): 位置与文字方向解耦(v83)——玩家1 线下
     *  内容正放, 玩家2 线上倒置。v84 布局: 选词卡片挪到最外端(各自玩家视角
     *  的屏幕底边), 词板靠中, 倒计时在词板与中线之间。v81 触摸加固保留:
     *  带触摸处理器的节点全部不旋转, 仅纯内容节点单独倒置。 */
    private buildHalf(side: 0 | 1): Partial<HalfUI> {
        const page = this.page!;
        const below = side === 0;           // 玩家1 线下(位置 v80 定版不动)
        const py = (y: number): number => below ? -320 - y : 320 + y;
        const flip = below ? 0 : 180;       // v83: 文字方向(线下正放/线上倒置)
        const ui: Partial<HalfUI> = {};

        // 题号(靠中线上方小字)
        const rl = label('', 22, C.ink2, false);
        rl.setPosition(0, py(-270), 0);
        rl.angle = flip;
        page.addChild(rl);
        ui.roundLab = rl.getComponent(Label);

        // 词板: 学过的词大字(点板重听发音); 板不旋转, 字随半屏方向
        const wp = panel(440, 150, C.card, 20, true);
        wp.setPosition(0, py(-70), 0);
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

        // 倒计时(词板与选词卡之间)
        const cd = label('', 56, C.green, true);
        cd.setPosition(0, py(-200), 0);
        cd.angle = flip;
        cd.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
        cd.getComponent(UITransform)!.setContentSize(100, 80);
        page.addChild(cd);
        ui.cdLab = cd.getComponent(Label);

        return ui;
    }

    /* ---------- 对局流程 ---------- */

    private buildOrder(): void {
        // v110 外部传入词池优先(过关卡 ⚔️ 入口=本关之前的词汇); 有配图优先同款
        if (this.extPool && this.extPool.length) {
            const art = this.extPool.filter(w => !!w.art);
            this.pool = art.length ? art : this.extPool.slice();
            this.order = this.pool.slice();
            shuffle(this.order);
            this.oi = 0;
            return;
        }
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
     *  v84 卡挪到半屏最外端(各自玩家视角的屏幕底边) local +130; 卡 180x220
     *  上图下中文, 内容随半屏方向, 按钮本体不旋转(触摸区轴对齐)。 */
    private renderOptions(side: 0 | 1, words: FlipWord[]): void {
        const ui = this.halves[side]!;
        for (const b of ui.opts) {
            if (b.isValid) b.destroy();
        }
        ui.opts = [];
        const below = side === 0;
        const py = (y: number): number => below ? -320 - y : 320 + y;
        const flip = below ? 0 : 180;
        const xs = [-240, 0, 240];
        words.forEach((w, i) => {
            const b = button(this.page!, 180, 220, '', C.card, C.ink,
                () => this.onTap(side, b, w), 20);
            b.setPosition(xs[i], py(130), 0);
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
            // 谁先选出谁赢: 只亮选定者自己一侧的卡(v81)
            this.phase = 'reveal';
            this.locked = [true, true];
            this.stopTick();
            if (side === 0) { this.p1 += 1; this.setScore(0); }
            else { this.p2 += 1; this.setScore(1); }
            this.paintBtn(btn, C.green, C.card);
            sfx('right');
            burst(this.page!, new Vec3(0, side === 0 ? -250 : 250, 0),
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
        f.setPosition(0, side === 0 ? -250 : 250, 0);
        if (side === 1) f.angle = 180;   // 面对面: 玩家2(线上)浮字倒置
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

    /* ---------- 战绩累计与结算/结束(v84) ---------- */

    /** 读累计战绩(无/坏档给零档) */
    private loadRecord(): BattleRecord {
        const d = loadLocal(REC_KEY) as BattleRecord | null;
        if (d && typeof d.games === 'number' && d.last) {
            return { games: d.games || 0, p1w: d.p1w || 0, p2w: d.p2w || 0,
                draws: d.draws || 0, p1sum: d.p1sum || 0, p2sum: d.p2sum || 0,
                last: d.last || [] };
        }
        return { games: 0, p1w: 0, p2w: 0, draws: 0,
            p1sum: 0, p2sum: 0, last: [] };
    }

    /** 一局打完自动记入累计战绩 */
    private recordBattle(): void {
        const r = this.loadRecord();
        r.games += 1;
        if (this.p1 > this.p2) r.p1w += 1;
        else if (this.p2 > this.p1) r.p2w += 1;
        else r.draws += 1;
        r.p1sum += this.p1;
        r.p2sum += this.p2;
        r.last.push({p1: this.p1, p2: this.p2});
        if (r.last.length > 5) r.last = r.last.slice(-5);
        saveLocal(REC_KEY, r);
    }

    /** 红色结束钮(v84): 冻结当前局(不计成绩), 通晒累计对战成绩。
     *  v86: 面板改双朝向镜像卡(面对面两人各自正读, 按钮两卡各一份谁都能点)。 */
    private pressEnd(): void {
        if (!this.alive) return;
        this.clearTimers();          // 停倒计时+未决回调(当前局作废不记档)
        this.phase = 'idle';
        if (this.resOv && this.resOv.isValid) this.resOv.destroy();
        this.resOv = null;
        if (this.recOv && this.recOv.isValid) this.recOv.destroy();
        this.showRecordPanel();
    }

    /** 累计战绩通晒面板(v121 整卡单一朝向): 上下两张同构卡, 上卡=玩家2 的
     *  (整卡 180°)/下卡=玩家1 的(正立), 按钮两卡各一份(谁读自己那张谁点)。 */
    private showRecordPanel(): void {
        const r = this.loadRecord();
        const ov = uiNode('brecord');
        ov.addComponent(UITransform).setContentSize(900, 1500);
        ov.addChild(fillRect(900, 1500, C.mask));
        this.buildRecordCard(ov, 270, true, r);
        this.buildRecordCard(ov, -270, false, r);
        this.page!.addChild(ov);
        this.recOv = ov;
    }

    /** 一张战绩卡(内容: 标题/总场次/双方成绩区/最近三局/双按钮)。
     *  v121 整卡单一朝向: flipped 卡整卡 180°, 卡内全部内容(含对方成绩区)
     *  随卡同向——持卡人读整卡都正立, 拆 v120 左正右倒的分区混排。 */
    private buildRecordCard(ov: Node, y: number, flipped: boolean,
                            r: BattleRecord): void {
        const card = panel(560, 500, C.card, 24, true);
        card.setPosition(0, y, 0);
        if (flipped) card.angle = 180;   // 玩家2 卡: 整卡朝向对面(v86 先例)
        ov.addChild(card);
        popIn(card, flipped ? 0.08 : 0, 0.3);
        const t = label('对战战绩', 36, C.ink, true);
        t.setPosition(0, 210, 0);
        card.addChild(t);
        const g = label('总场次 ' + r.games + ' 局'
            + (r.draws ? ' · 平 ' + r.draws + ' 局' : ''), 28, C.ink, true);
        g.setPosition(0, 150, 0);
        card.addChild(g);
        const zone = (side: number, who: string, w: number, s: number): void => {
            const holder = uiNode('rz');
            holder.addComponent(UITransform).setContentSize(250, 150);
            holder.setPosition(side * 133, 55, 0);
            card.addChild(holder);
            const nl = label(who, 24, C.ink2, false);
            nl.setPosition(0, 52, 0);
            holder.addChild(nl);
            const wl = label('胜 ' + w + ' 局', 26, side === 0 ? C.math : C.en, true);
            wl.setPosition(0, 8, 0);
            holder.addChild(wl);
            const sl = label('累计 ' + s + ' 分', 32, C.ink, true);
            sl.setPosition(0, -38, 0);
            holder.addChild(sl);
            // v121 区不再单独转向: 整卡已按持卡人朝向, 区随卡同向
        };
        zone(-1, '玩家1', r.p1w, r.p1sum);
        zone(1, '玩家2', r.p2w, r.p2sum);
        const his = label('最近战绩', 20, C.ink2, true);
        his.setPosition(0, -58, 0);
        card.addChild(his);
        if (r.last.length === 0) {
            const e = label('还没打完过一局', 24, C.ink2, false);
            e.setPosition(0, -96, 0);
            card.addChild(e);
        } else {
            const start = Math.max(1, r.games - r.last.length + 1);
            const show = r.last.slice(-3);
            show.forEach((it, i) => {
                const w = it.p1 > it.p2 ? '玩家1胜'
                    : (it.p2 > it.p1 ? '玩家2胜' : '平局');
                const l = label('第 ' + (start + i) + ' 局 ' + it.p1 + ':'
                    + it.p2 + ' ' + w, 22, C.ink, false);
                l.setPosition(0, -96 - i * 30, 0);
                card.addChild(l);
            });
        }
        button(card, 240, 72, '🔁 再来一局', C.green, C.card,
            () => {
                if (ov.isValid) ov.destroy();
                this.recOv = null;
                this.restartBattle();
            }, 26)
            .setPosition(-128, -206, 0);
        button(card, 240, 72, '▶ 挑战下一关', C.btnSoft, C.ink,
            () => this.next(), 26)
            .setPosition(128, -206, 0);
    }

    /** 打满 10 题结算(v121 整卡单一朝向): 胜负横幅+比分+双按钮上下两张,
     *  上卡=玩家2 的(整卡 180°)/下卡=玩家1 的(正立), 各自正读各自操作。 */
    private endBattle(): void {
        this.phase = 'idle';
        this.recordBattle();
        mgReport('battle', {phase: 'end', p1: this.p1, p2: this.p2, ver: MG_VER_BATTLE});
        const ov = uiNode('bresult');
        ov.addComponent(UITransform).setContentSize(900, 1500);
        ov.addChild(fillRect(900, 1500, C.mask));
        this.buildResultCard(ov, 270, true);
        this.buildResultCard(ov, -270, false);
        this.page!.addChild(ov);
        this.resOv = ov;
        if (this.p1 !== this.p2) {
            burst(this.page!, new Vec3(0, 0, 0), [C.gold, C.green, C.math, C.en], 18);
            sfx('clear');
        } else {
            sfx('coin');
        }
    }

    /** 一张结算卡(内容: 胜负横幅/比分+胜方奖杯/双方名/双按钮)。
     *  v121 整卡单一朝向: flipped 卡整卡 180°, 拆 v118 左正右倒分区混排。 */
    private buildResultCard(ov: Node, y: number, flipped: boolean): void {
        const draw = this.p1 === this.p2;
        const win = draw ? '平局!' : (this.p1 > this.p2 ? '玩家1 获胜!' : '玩家2 获胜!');
        const col = draw ? C.goldDark : (this.p1 > this.p2 ? C.math : C.en);
        const card = panel(560, 460, C.card, 24, true);
        card.setPosition(0, y, 0);
        if (flipped) card.angle = 180;   // 玩家2 卡: 整卡朝向对面(v86 先例)
        ov.addChild(card);
        popIn(card, flipped ? 0.08 : 0, 0.3);
        const b = label(win, 44, col, true);
        b.setPosition(0, 175, 0);
        card.addChild(b);
        // v121 区不再单独转向: 整卡已按持卡人朝向, 双方比分区随卡同向
        const zone = (side: number, who: string, v: number, zc: Color, won: boolean) => {
            const holder = uiNode('rz');
            holder.addComponent(UITransform).setContentSize(250, 150);
            holder.setPosition(side * 133, 60, 0);
            card.addChild(holder);
            const nl = label(who, 24, C.ink2, false);
            nl.setPosition(0, 52, 0);
            holder.addChild(nl);
            const vl = label(String(v), 64, zc, true);
            vl.setPosition(0, -14, 0);
            holder.addChild(vl);
            if (won) {   // v123 胜方奖杯: 比分右侧(x=72 容「10」两位数不压字)
                const tr = label('🏆', 46, C.gold, true);
                tr.setPosition(72, -16, 0);
                holder.addChild(tr);
            }
            return holder;
        };
        zone(-1, '玩家1', this.p1, C.math, !draw && this.p1 > this.p2);
        zone(1, '玩家2', this.p2, C.en, !draw && this.p2 > this.p1);
        button(card, 240, 72, '🔁 再来一局', C.green, C.card,
            () => {
                if (ov.isValid) ov.destroy();
                this.resOv = null;
                this.restartBattle();
            }, 26)
            .setPosition(-128, -160, 0);
        button(card, 240, 72, '▶ 挑战下一关', C.btnSoft, C.ink, () => this.next(), 26)
            .setPosition(128, -160, 0);
    }

    /** v119 挑战下一关: 完整拆对战层(主页/结算/战绩+清计时器)再 onNext
     *  回主线进下一关——v115 只清计时器时结算遮罩/对战页残留压在新关卡上
     *  拦截触摸(用户实证); v117a 曾在此调 this.hideCollection()(方法定义在
     *  FlipDemo, Battle 类没有), 点按钮在 onNext 前必抛 undefined is not a
     *  function: 异常逃出 try→wx.onError 钉 ERR [object Object] 且 advance
     *  永不执行(mglog 12-12 四次 err 铁证), v119 删除, 收集册属 FlipDemo
     *  且对战期间不可能展开, 无需拆 */
    private next(): void {
        this.alive = false;
        this.clearTimers();
        if (this.page && this.page.isValid) this.page.destroy();
        this.page = null;
        if (this.resOv && this.resOv.isValid) this.resOv.destroy();
        this.resOv = null;
        if (this.recOv && this.recOv.isValid) this.recOv.destroy();
        this.recOv = null;
        if (this.onNext) {
            try { this.onNext(); } catch (e) { this.showErr(e); }
        }
    }

    /** 重开一局: 清结算/战绩覆盖层与每题残留, 分数清零重新发题 */
    private restartBattle(): void {
        this.clearTimers();
        if (this.resOv && this.resOv.isValid) this.resOv.destroy();
        this.resOv = null;
        if (this.recOv && this.recOv.isValid) this.recOv.destroy();
        this.recOv = null;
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
    /** v118 错误诊断: 对象型异常 String 后是 [object Object] 无信息,
     *  JSON.stringify 展开真实内容, 红字直显+服务器留痕 */
    showErr(e: unknown): void {
        const msg = e instanceof Error ? e.message
            : JSON.stringify(e) || String(e);
        mgReport('battle', {phase: 'err', msg: String(msg).slice(0, 400)});
        try {
            const l = label('ERR ' + String(msg).slice(0, 80), 28, C.red, true);
            l.setPosition(0, -420, 0);
            this.page!.addChild(l);
        } catch (_) { /* 页面已拆则忽略 */ }
    }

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
