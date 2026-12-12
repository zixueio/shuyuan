/**
 * 英语争霸 — 开始页面(v93·1212 全页 UI 规范定版)
 *
 * 启动/对战退出的模式选择页, 两个入口:
 *   ▶ 开始闯关 -> 常规主线(FlipDemo, 零改动)
 *   👥 亲友对战 -> 同屏对战(Battle: 一部手机中间划线, 左右各一名玩家,
 *      同一个学过的词 + 三选一, 5 秒倒计时先答对得分)
 * 从对战退出回本页; 常规闯关一去不回(主线内无返回入口, 与旧行为一致)。
 *
 * v93 全页规范(用户 UI 规范文档落地, 布局自上而下):
 *   顶部左簇(音效开关+更多游戏, 避开右上微信胶囊) / 品牌标题区(🏆+主标题+
 *   英文副题+卖点胶囊) / 学习进度卡(当前关卡+已收集词卡+真实进度条+对战
 *   词库说明 pill, 数据全部本地存档实读不写死) / 两个主操作钮(墨绿主钮+
 *   橙棕次钮, Theme 厚度钮自带立体阴影+按压回弹) / 玩法三步卡(翻卡学词→
 *   闯关收集→同屏对战) / 底部四入口(词卡库/学习记录/玩法说明/设置, 玩法
 *   说明开弹层, 其余建设中 Toast) / 右下版本角标。
 * 规范色只在定义本页常量(不动全局 C 调色板); emoji 图标是本项目既定惯例。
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

        // 顶部左簇(避开右上微信胶囊): 音效开关 + 更多游戏
        this.buildSoundBtn(page);
        const more = button(page, 220, 60, '🎮 更多游戏', DARK, C.card,
            () => Toast.show('更多游戏 敬请期待'), 24);
        more.setPosition(-120, 576, 0);

        // 品牌标题区: 奖杯 + 主标题 + 英文副题 + 卖点胶囊
        const icon = label('🏆', 80, C.gold, true);
        icon.setPosition(0, 487, 0);
        page.addChild(icon);
        const title = label('英 语 争 霸', 64, C.ink, true);
        title.setPosition(0, 397, 0);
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

        // 学习进度卡: 全部实读本地存档, 不写死示例数
        const saved = loadLocal(PROG_KEY) as { level?: number } | null;
        const lv = saved && typeof saved.level === 'number' && saved.level >= 1
            ? Math.floor(saved.level) : 1;
        const sc = loadLocal(SCORE_KEY) as Record<string, unknown> | null;
        const got = sc ? Object.keys(sc).length : 0;
        const pct = Math.max(0, Math.min(100, Math.round(got / MAX_LEVEL * 100)));

        const card = panel(656, 176, C.card, 30, true);
        card.setPosition(0, 142, 0);
        page.addChild(card);
        const r1 = label('🏆 当前关卡', 24, C.ink2, false);
        r1.setPosition(-180, 204, 0);
        page.addChild(r1);
        const r1v = label('第 ' + lv + ' 关', 30, C.ink, true);
        r1v.setPosition(180, 204, 0);
        page.addChild(r1v);
        const r2 = label('🃏 已收集词卡', 24, C.ink2, false);
        r2.setPosition(-180, 160, 0);
        page.addChild(r2);
        const r2v = label(got + ' 张', 30, C.goldDark, true);
        r2v.setPosition(180, 160, 0);
        page.addChild(r2v);

        // 进度条: 轨道胶囊 + 填充入场动画(0 -> 真实进度), 右侧百分比
        const BAR_W = 500, BAR_H = 16, BAR_X = -40;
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
        const target = Math.max(0, Math.min(BAR_W, BAR_W * got / MAX_LEVEL));
        const st = { w: 0 };
        tween(st).delay(0.35).to(0.8, { w: target }, { onUpdate: () => drawFill(st.w) }).start();
        const pctLb = label(pct + '%', 22, BAR_FILL, true);
        pctLb.setPosition(262, 124, 0);
        page.addChild(pctLb);
        const pill = panel(300, 44, PILL_BG, 22);
        pill.setPosition(0, 88, 0);
        page.addChild(pill);
        const pillTx = label('对战只用学过的词', 22, PILL_TX, true);
        pillTx.setPosition(0, 88, 0);
        page.addChild(pillTx);

        // 主操作区: 墨绿主钮 + 橙棕次钮(Theme 厚度钮=立体阴影+按压回弹+点击音)
        const goBtn = button(page, 600, 116, '▶ 开始闯关', GREEN, C.card,
            () => { this.hide(); this.onRegular(); }, 40);
        goBtn.setPosition(0, -28, 0);
        const goDesc = label('继续闯关收集词卡', 24, C.ink2, false);
        goDesc.setPosition(0, -109, 0);
        page.addChild(goDesc);
        const vsBtn = button(page, 600, 116, '👥 亲友对战', ORANGE, C.card,
            () => { this.hide(); this.onBattle(); }, 40);
        vsBtn.setPosition(0, -200, 0);
        const vsDesc = label('手机平放两人面对面 · 看词选图比反应', 24, C.ink2, false);
        vsDesc.setPosition(0, -280, 0);
        page.addChild(vsDesc);

        // 玩法三步卡: 翻卡学词 → 闯关收集 → 同屏对战
        const steps = panel(656, 140, C.card, 28, true);
        steps.setPosition(0, -378, 0);
        page.addChild(steps);
        const cols = [
            { x: -190, bg: ICON_BG_G, ic: '🃏', t: '翻卡学词', d: '认识新单词' },
            { x: 0, bg: PILL_BG, ic: '🏆', t: '闯关收集', d: '积累词卡' },
            { x: 190, bg: ICON_BG_O, ic: '👥', t: '同屏对战', d: '比拼反应' },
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
        const a1 = label('→', 30, ARROW, true);
        a1.setPosition(-100, -362, 0);
        page.addChild(a1);
        const a2 = label('→', 30, ARROW, true);
        a2.setPosition(100, -362, 0);
        page.addChild(a2);

        // 底部四入口: 玩法说明开弹层, 其余建设中 Toast
        const entries = [
            { x: -240, ic: '📚', t: '词卡库', tap: () => Toast.show('词卡库建设中, 敬请期待') },
            { x: -80, ic: '📊', t: '学习记录', tap: () => Toast.show('学习记录建设中, 敬请期待') },
            { x: 80, ic: '❓', t: '玩法说明', tap: () => this.showGuide() },
            { x: 240, ic: '⚙️', t: '设置', tap: () => Toast.show('设置建设中, 敬请期待') },
        ];
        for (const e of entries) {
            const circ = panel(76, 76, C.band, 38);
            circ.setPosition(e.x, -500, 0);
            page.addChild(circ);
            const ic = label(e.ic, 32, C.ink, false);
            ic.setPosition(e.x, -500, 0);
            page.addChild(ic);
            const hit = panel(110, 110, new Color(0, 0, 0, 0), 40);
            hit.setPosition(e.x, -510, 0);
            hit.on(Node.EventType.TOUCH_END, e.tap);
            page.addChild(hit);
            const tt = label(e.t, 22, ENTRY_TX, false);
            tt.setPosition(e.x, -558, 0);
            page.addChild(tt);
        }

        const ver = label('v91', 20, FAINT, false);
        ver.setPosition(305, -500, 0);
        page.addChild(ver);

        popIn(icon, 0, 0.3);
        popIn(title, 0.05, 0.3);
        floatUp(card, 0.1);
        floatUp(goBtn, 0.16);
        floatUp(vsBtn, 0.24);
        floatUp(goDesc, 0.2);
        floatUp(vsDesc, 0.28);
        floatUp(steps, 0.32);

        this.root.addChild(page);
    }

    /** 音效开关钮(规范: 持久化到本地存储, 开绿关灰) */
    private buildSoundBtn(page: Node): void {
        const wrap = uiNode('sndbtn');
        wrap.setPosition(-296, 576, 0);
        page.addChild(wrap);
        const bg = panel(88, 60, soundOn() ? ICON_BG_G : GREY_BG, 30);
        wrap.addChild(bg);
        const ic = label(soundOn() ? '🔊' : '🔇', 28, soundOn() ? PILL_TX : FAINT, false);
        wrap.addChild(ic);
        const hit = panel(110, 90, new Color(0, 0, 0, 0), 40);
        wrap.addChild(hit);
        hit.on(Node.EventType.TOUCH_END, () => {
            const on = !soundOn();
            setSoundOn(on);
            const gl = bg.getComponent(Graphics);
            if (gl) {
                gl.clear();
                gl.fillColor = on ? ICON_BG_G : GREY_BG;
                gl.roundRect(-44, -30, 88, 60, 30);
                gl.fill();
            }
            const lb = ic.getComponent(Label);
            if (lb) { lb.string = on ? '🔊' : '🔇'; lb.color = on ? PILL_TX : FAINT; }
            Toast.show(on ? '音效已开启' : '音效已关闭');
        });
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
        const card = panel(620, 400, C.card, 30, true);
        card.setPosition(0, -60, 0);
        root.addChild(card);
        popIn(card, 0, 0.25);
        const closeHit = panel(620, 400, new Color(0, 0, 0, 0), 30);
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
