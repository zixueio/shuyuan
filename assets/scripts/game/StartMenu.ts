/**
 * 英语争霸 — 开始页面(v94·1212 规范精修)
 *
 * 启动/对战退出的模式选择页, 两个入口:
 *   ▶ 开始闯关 -> 常规主线(FlipDemo, 零改动)
 *   👥 亲友对战 -> 同屏对战(Battle: 一部手机中间划线, 左右各一名玩家,
 *      同一个学过的词 + 三选一, 5 秒倒计时先答对得分)
 * 从对战退出回本页; 常规闯关一去不回(主线内无返回入口, 与旧行为一致)。
 *
 * v94 精修(用户截图验收清单逐条, 不推翻 v93 结构):
 *   ①音效钮撤出页中, 与「更多游戏」同排顶部(与微信胶囊同一水平带, 右侧
 *     留 60px 安全间距); ②全部内容收进 ±280 安全区——FIXED_HEIGHT 下
 *     19.5:9 手机画布宽仅 ~594, v93 的 656 卡/600 钮/x=±296 元素被裁边
 *     (音效钮卡左缘成浮块的真根因), 统一卡 560/钮 560/最外元素 ≤±235;
 *   ③进度卡四行统一: 标签列 x=-235 左对齐/数值列 x=+185, 进度条轨道常显
 *     +0% 文案清晰, 进度=已收集/总量实算不写死; ④按钮说明字缩小弱化
 *     (22px FAINT); ⑤三步图标容器统一 56px/箭头轻量化 24px; ⑥底部入口
 *     图标统一 30px, 设置齿轮用 ⚙ 裸码位(带 FE0F 变体选择符在
 *     iOS Label 里渲染成豆腐块); ⑦版本角标移页底居中(不贴设置入口);
 *   ⑧组件化: top-bar/home-header/progress-card/primary-action/
 *     battle-action/how-to-play/bottom-entry 各一个私有构建方法。
 * 数据全部实读本地存档(flip_prog_v1/flip_score_v1), 零写死示例数。
 */
import { Node, Color, Label, Graphics, UITransform, view, tween, BlockInputEvents } from 'cc';
import {
    C, uiNode, label, panel, fillRect, skinSprite, button, popIn, floatUp,
    soundOn, setSoundOn,
} from './Theme';
import { loadLocal } from '../api/mgapi';
import { Toast } from './Toast';
import { MAX_LEVEL } from './FlipDemo';

const PROG_KEY = 'flip_prog_v1';   // 与 FlipDemo.ts 同源(当前关卡)
const SCORE_KEY = 'flip_score_v1'; // 与 FlipDemo.ts 同源(词:配对成功次数, 有键=已收集词卡)

// v93 规范色(用户 UI 规范给定色值, 仅本页使用)
const GREEN = new Color(91, 154, 87, 255);       // 主按钮墨绿 #5B9A57
const ORANGE = new Color(196, 119, 69, 255);     // 次按钮橙棕 #C47745
const BAR_TRACK = new Color(232, 223, 207, 255); // 进度条轨道 #E8DFCF
const BAR_FILL = new Color(107, 168, 95, 255);   // 进度条填充 #6BA85F
const PILL_BG = new Color(248, 233, 198, 255);   // 浅金标签底 #F8E9C6
const PILL_TX = new Color(138, 106, 36, 255);    // 金标签文字 #8A6A24
const ICON_BG_G = new Color(231, 240, 223, 255); // 浅绿图标底 #E7F0DF
const ICON_BG_O = new Color(248, 229, 214, 255); // 浅橙图标底 #F8E5D6
const ARROW = new Color(216, 203, 184, 255);     // 步骤箭头 #D8CBB8
const FAINT = new Color(178, 161, 143, 255);     // 弱化文字 #B2A18F
const ENTRY_TX = new Color(111, 91, 72, 255);    // 底部入口文字 #6F5B48
const DARK = new Color(74, 53, 38, 255);         // 深棕(更多游戏钮) #4A3526
const GREY_BG = new Color(224, 220, 212, 255);   // 音效关态底
const GEAR = '⚙';                           // 齿轮裸码位(无 FE0F, 防 iOS 豆腐块)

export class StartMenu {
    private page: Node | null = null;

    constructor(
        private readonly root: Node,
        private readonly onRegular: () => void,
        private readonly onBattle: () => void,
    ) {}

    show(): void {
        this.hide();
        const page = this.page = uiNode('startmenu');
        const bgf = fillRect(2000, 3000, C.bg);
        page.addChild(bgf);
        const vs = view.getVisibleSize();
        const cov = Math.max(vs.width / 720, vs.height / 1280);
        skinSprite(bgf, 'bg_main', Math.ceil(720 * cov), Math.ceil(1280 * cov));

        // 真实进度数据(不写死示例数)
        const saved = loadLocal(PROG_KEY) as { level?: number } | null;
        const lv = saved && typeof saved.level === 'number' && saved.level >= 1
            ? Math.floor(saved.level) : 1;
        const sc = loadLocal(SCORE_KEY) as Record<string, unknown> | null;
        const got = sc ? Object.keys(sc).length : 0;
        const pct = Math.max(0, Math.min(100, Math.round(got / MAX_LEVEL * 100)));
        const data = { level: lv, collected: got, total: MAX_LEVEL, pct: pct };

        this.buildTopBar(page);          // sound-toggle + more-games
        this.buildHomeHeader(page);      // 奖杯 + 主标题 + 英文副题 + 卖点胶囊
        this.buildProgressCard(page, data); // 学习进度卡
        this.buildPrimaryAction(page);   // ▶ 开始闯关
        this.buildBattleAction(page);    // 👥 亲友对战
        this.buildHowToPlay(page);       // 玩法三步卡
        this.buildBottomEntry(page);     // 底部四入口 + 页底居中版本角标

        popIn(page.getChildByName('trophy')!, 0, 0.3);
        popIn(page.getChildByName('title')!, 0.05, 0.3);
        const card = page.getChildByName('progress-card');
        if (card) floatUp(card, 0.1);
        floatUp(page.getChildByName('primary-btn')!, 0.16);
        floatUp(page.getChildByName('battle-btn')!, 0.24);
        floatUp(page.getChildByName('steps-card')!, 0.32);

        this.root.addChild(page);
    }

    /** top-bar: 音效开关 + 更多游戏(与微信胶囊同一水平带 y=584, 右侧留安全间距) */
    private buildTopBar(page: Node): void {
        this.buildSoundToggle(page);
        const more = button(page, 220, 60, '🎮 更多游戏', DARK, C.card,
            () => Toast.show('更多游戏 敬请期待'), 24);
        more.setPosition(-20, 584, 0);
    }

    /** sound-toggle: 开绿关灰胶囊, 持久化(规范: 音效功能放顶部) */
    private buildSoundToggle(page: Node): void {
        const wrap = uiNode('sndbtn');
        wrap.setPosition(-190, 584, 0);
        page.addChild(wrap);
        const paint = (g: Graphics, on: boolean): void => {
            g.clear();
            g.fillColor = on ? ICON_BG_G : GREY_BG;
            g.roundRect(-44, -30, 88, 60, 30);
            g.fill();
        };
        const bg = panel(88, 60, soundOn() ? ICON_BG_G : GREY_BG, 30);
        wrap.addChild(bg);
        const ic = label(soundOn() ? '🔊' : '🔇', 26, soundOn() ? PILL_TX : FAINT, false);
        wrap.addChild(ic);
        const hit = panel(110, 90, new Color(0, 0, 0, 0), 40);
        wrap.addChild(hit);
        hit.on(Node.EventType.TOUCH_END, () => {
            const on = !soundOn();
            setSoundOn(on);
            const gl = bg.getComponent(Graphics);
            if (gl) paint(gl, on);
            const lb = ic.getComponent(Label);
            if (lb) { lb.string = on ? '🔊' : '🔇'; lb.color = on ? PILL_TX : FAINT; }
            Toast.show(on ? '音效已开启' : '音效已关闭');
        });
    }

    /** home-header: 🏆 + 主标题 + English Battle + 卖点胶囊 */
    private buildHomeHeader(page: Node): void {
        const icon = label('🏆', 80, C.gold, true);
        icon.setPosition(0, 487, 0);
        icon.name = 'trophy';
        page.addChild(icon);
        const title = label('英 语 争 霸', 64, C.ink, true);
        title.setPosition(0, 397, 0);
        title.name = 'title';
        page.addChild(title);
        const enSub = label('English Battle', 32, C.goldDark, true);
        enSub.setPosition(0, 331, 0);
        page.addChild(enSub);
        const tag = panel(340, 50, C.band, 25);
        tag.setPosition(0, 271, 0);
        page.addChild(tag);
        const sub = label('翻卡学词 · 同屏对战', 24, C.ink2, false);
        sub.setPosition(0, 271, 0);
        page.addChild(sub);
    }

    /** progress-card: 四行(关卡/词卡/进度条+百分比/pill), 全部实读存档 */
    private buildProgressCard(page: Node, data: { level: number; collected: number; total: number; pct: number }): void {
        const card = panel(560, 176, C.card, 30, true);
        card.setPosition(0, 142, 0);
        card.name = 'progress-card';
        page.addChild(card);
        const r1 = label('🏆 当前关卡', 24, C.ink2, false);
        r1.setPosition(-235, 204, 0);
        page.addChild(r1);
        const r1v = label('第 ' + data.level + ' 关', 30, C.ink, true);
        r1v.setPosition(185, 204, 0);
        page.addChild(r1v);
        const r2 = label('🃏 已收集词卡', 24, C.ink2, false);
        r2.setPosition(-235, 160, 0);
        page.addChild(r2);
        const r2v = label(data.collected + ' 张', 30, C.goldDark, true);
        r2v.setPosition(185, 160, 0);
        page.addChild(r2v);

        // 进度条: 轨道常显(0% 也有完整轨道), 填充=collected/total 实算, 入场 tween
        const BAR_W = 400, BAR_H = 16, BAR_X = -85;
        const track = panel(BAR_W, BAR_H, BAR_TRACK, 8);
        track.setPosition(BAR_X, 124, 0);
        page.addChild(track);
        const fillN = uiNode('barfill');
        const fut = fillN.addComponent(UITransform);
        fut.setContentSize(BAR_W, BAR_H);
        const fg = fillN.addComponent(Graphics);
        const drawFill = (w: number): void => {
            fg.clear();
            if (w < 3) return;
            fg.fillColor = BAR_FILL;
            fg.roundRect(-BAR_W / 2, -BAR_H / 2, w, BAR_H, 8);
            fg.fill();
        };
        drawFill(0);
        fillN.setPosition(BAR_X, 124, 0);
        page.addChild(fillN);
        const target = Math.max(0, Math.min(BAR_W, BAR_W * data.collected / data.total));
        const st = { w: 0 };
        tween(st).delay(0.35).to(0.8, { w: target }, { onUpdate: () => drawFill(st.w) }).start();
        const pctLb = label(data.pct + '%', 22, BAR_FILL, true);
        pctLb.setPosition(175, 124, 0);
        page.addChild(pctLb);
        const pill = panel(300, 44, PILL_BG, 22);
        pill.setPosition(0, 88, 0);
        page.addChild(pill);
        const pillTx = label('对战只用学过的词', 22, PILL_TX, true);
        pillTx.setPosition(0, 88, 0);
        page.addChild(pillTx);
    }

    /** primary-action: 墨绿主钮(Theme 厚度钮=立体阴影+按压回弹+点击音) */
    private buildPrimaryAction(page: Node): void {
        const goBtn = button(page, 560, 116, '▶ 开始闯关', GREEN, C.card,
            () => { this.hide(); this.onRegular(); }, 40);
        goBtn.setPosition(0, -28, 0);
        goBtn.name = 'primary-btn';
        const goDesc = label('继续闯关收集词卡', 22, FAINT, false);
        goDesc.setPosition(0, -101, 0);
        page.addChild(goDesc);
    }

    /** battle-action: 橙棕次钮(说明 22px 弱化, 560 宽内单行不溢出) */
    private buildBattleAction(page: Node): void {
        const vsBtn = button(page, 560, 116, '👥 亲友对战', ORANGE, C.card,
            () => { this.hide(); this.onBattle(); }, 40);
        vsBtn.setPosition(0, -200, 0);
        vsBtn.name = 'battle-btn';
        const vsDesc = label('手机平放两人面对面 · 看词选图比反应', 22, FAINT, false);
        vsDesc.setPosition(0, -280, 0);
        page.addChild(vsDesc);
    }

    /** how-to-play: 三等分(浅绿/浅金/浅橙图标底 56px), 箭头轻量化 24px */
    private buildHowToPlay(page: Node): void {
        const steps = panel(560, 140, C.card, 28, true);
        steps.setPosition(0, -378, 0);
        steps.name = 'steps-card';
        page.addChild(steps);
        const cols = [
            { x: -160, bg: ICON_BG_G, ic: '🃏', t: '翻卡学词', d: '认识新单词' },
            { x: 0, bg: PILL_BG, ic: '🏆', t: '闯关收集', d: '积累词卡' },
            { x: 160, bg: ICON_BG_O, ic: '👥', t: '同屏对战', d: '比拼反应' },
        ];
        for (const c of cols) {
            const icBg = panel(56, 56, c.bg, 28);
            icBg.setPosition(c.x, -362, 0);
            page.addChild(icBg);
            const ic = label(c.ic, 28, C.ink, false);
            ic.setPosition(c.x, -362, 0);
            page.addChild(ic);
            const tt = label(c.t, 26, C.ink, true);
            tt.setPosition(c.x, -406, 0);
            page.addChild(tt);
            const dd = label(c.d, 18, FAINT, false);
            dd.setPosition(c.x, -432, 0);
            page.addChild(dd);
        }
        const a1 = label('→', 24, ARROW, true);
        a1.setPosition(-88, -362, 0);
        page.addChild(a1);
        const a2 = label('→', 24, ARROW, true);
        a2.setPosition(88, -362, 0);
        page.addChild(a2);
    }

    /** bottom-entry: 四入口(统一 72px 圆底/30px 图标/110px 命中区) + 页底居中版本号 */
    private buildBottomEntry(page: Node): void {
        const entries = [
            { x: -200, ic: '📚', t: '词卡库', tap: () => Toast.show('词卡库建设中, 敬请期待') },
            { x: -68, ic: '📊', t: '学习记录', tap: () => Toast.show('学习记录建设中, 敬请期待') },
            { x: 68, ic: '❓', t: '玩法说明', tap: () => this.showGuide() },
            { x: 200, ic: GEAR, t: '设置', tap: () => Toast.show('设置建设中, 敬请期待') },
        ];
        for (const e of entries) {
            const circ = panel(72, 72, C.band, 36);
            circ.setPosition(e.x, -500, 0);
            page.addChild(circ);
            const ic = label(e.ic, 30, C.ink, false);
            ic.setPosition(e.x, -500, 0);
            page.addChild(ic);
            const hit = panel(110, 110, new Color(0, 0, 0, 0), 40);
            hit.setPosition(e.x, -508, 0);
            hit.on(Node.EventType.TOUCH_END, e.tap);
            page.addChild(hit);
            const tt = label(e.t, 22, ENTRY_TX, false);
            tt.setPosition(e.x, -556, 0);
            page.addChild(tt);
        }
        const ver = label('v92', 20, FAINT, false);
        ver.setPosition(0, -602, 0);
        page.addChild(ver);
    }

    /** 玩法说明弹层: 深遮罩+白卡四行规则, 点卡关闭 */
    private showGuide(): void {
        if (!this.page || !this.page.isValid) return;
        const root = uiNode('guide');
        const g = root.addComponent(Graphics);
        g.fillColor = C.mask;
        g.rect(-700, -1200, 1400, 2400);
        g.fill();
        root.addComponent(BlockInputEvents);
        const card = panel(560, 400, C.card, 30, true);
        card.setPosition(0, -60, 0);
        root.addChild(card);
        popIn(card, 0, 0.25);
        const closeHit = panel(560, 400, new Color(0, 0, 0, 0), 30);
        card.addChild(closeHit);
        closeHit.on(Node.EventType.TOUCH_END, () => root.destroy());
        const title = label('📖 玩法说明', 34, C.ink, true);
        title.setPosition(0, 150, 0);
        card.addChild(title);
        const lines = [
            '① 翻卡学词：单词卡和图片卡配成一对',
            '② 闯关收集：配对积分满 100 收进词卡库',
            '③ 亲友对战：手机平放两人面对面比反应',
            '④ 对战出题只用已经学过的词',
        ];
        let y = 88;
        for (const ln of lines) {
            const t = label(ln, 24, C.ink, false);
            t.setPosition(0, y, 0);
            card.addChild(t);
            y -= 56;
        }
        const hint = label('点此关闭', 22, FAINT, false);
        hint.setPosition(0, -152, 0);
        card.addChild(hint);
        this.page.addChild(root);
    }

    hide(): void {
        if (this.page && this.page.isValid) this.page.destroy();
        this.page = null;
    }
}
