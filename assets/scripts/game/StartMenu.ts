/**
 * 英语争霸 — 开始页面(v96·1212 鼓励卡同款设计)
 *
 * v95 曾整页下线(用户「太丑了」)——此前照外部通用规范做的页不属于这个
 * 游戏; 本版照游戏原生设计语言重建: 页面 = 鼓励卡(showEncourageCard)
 * 的静态版, 600x760 奶油白圆角卡 + C.green 标题 + C.en 英文大字 +
 * C.goldDark 金色行 + btnSoft/绿 双钮(250x76 ±135, Theme 厚度钮),
 * 零外来风格, 与游戏内过关卡完全同源。
 * 两入口: ▶ 开始闯关=FlipDemo 主线 / 👥 亲友对战=Battle(退出回本页)。
 * 进度行实读本地存档(flip_prog_v1/flip_score_v1); 音效开关保留(顶部
 * 小钮, mg_sound_v1 持久化); 所有横坐标 ≤±280(FIXED_HEIGHT 窄屏画布
 * 宽 ~594 的安全区教训, v94)。
 */
import { Node, Color, Label, Graphics, view } from 'cc';
import {
    C, uiNode, label, panel, fillRect, skinSprite, button, popIn, floatUp,
    soundOn, setSoundOn,
} from './Theme';
import { loadLocal } from '../api/mgapi';
import { Toast } from './Toast';
import { MAX_LEVEL } from './FlipDemo';

const PROG_KEY = 'flip_prog_v1';   // 与 FlipDemo.ts 同源(当前关卡)
const SCORE_KEY = 'flip_score_v1'; // 与 FlipDemo.ts 同源(词:配对成功次数, 有键=已收集词卡)

const GREY_BG = new Color(224, 220, 212, 255);   // 音效关态底
const ICON_BG_G = new Color(231, 240, 223, 255); // 音效开态底(浅绿)
const PILL_TX = new Color(138, 106, 36, 255);    // 音效开态字(金棕)
const FAINT = new Color(178, 161, 143, 255);     // 版本号弱化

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

        this.buildSoundToggle(page);

        // 卡(鼓励卡同款 600x760 r28)
        const card = panel(600, 760, C.card, 28);
        card.setPosition(0, 20, 0);
        page.addChild(card);
        popIn(card, 0, 0.25);

        // 进度实读存档(不写死)
        const saved = loadLocal(PROG_KEY) as { level?: number } | null;
        const lv = saved && typeof saved.level === 'number' && saved.level >= 1
            ? Math.floor(saved.level) : 1;
        const sc = loadLocal(SCORE_KEY) as Record<string, unknown> | null;
        const got = sc ? Object.keys(sc).length : 0;

        const icon = label('🏆', 60, C.gold, true);
        icon.setPosition(0, 320, 0);
        card.addChild(icon);
        const t = label('英 语 争 霸', 44, C.green, true);
        t.setPosition(0, 212, 0);
        card.addChild(t);
        const en = label('English Battle', 42, C.en, true);
        en.setPosition(0, 132, 0);
        card.addChild(en);
        const gold = label('✨ 翻卡学词 · 同屏对战', 28, C.goldDark, true);
        gold.setPosition(0, 34, 0);
        card.addChild(gold);
        const prog = label('已闯到第 ' + lv + ' 关 · 词卡 ' + got + ' 张',
            26, C.ink, true);
        prog.setPosition(0, -58, 0);
        card.addChild(prog);
        const note = label('对战只用学过的词', 24, C.ink2, false);
        note.setPosition(0, -116, 0);
        card.addChild(note);

        // 双钮(鼓励卡同款几何 250x76 ±135): 软钮=对战(左), 绿钮=闯关(右)
        const ag = button(card, 250, 76, '👥 亲友对战', C.btnSoft, C.ink,
            () => { this.hide(); this.onBattle(); }, 30);
        ag.setPosition(-135, -230, 0);
        floatUp(ag, 0.15);
        const go = button(card, 250, 76, '▶ 开始闯关', C.green, C.card,
            () => { this.hide(); this.onRegular(); }, 30);
        go.setPosition(135, -230, 0);
        floatUp(go, 0.2);

        const ver = label('v94', 18, FAINT, false);
        ver.setPosition(0, -606, 0);
        page.addChild(ver);

        this.root.addChild(page);
    }

    /** 音效开关(顶部小钮, 开绿关灰, 持久化) */
    private buildSoundToggle(page: Node): void {
        const wrap = uiNode('sndbtn');
        wrap.setPosition(-190, 576, 0);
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

    hide(): void {
        if (this.page && this.page.isValid) this.page.destroy();
        this.page = null;
    }
}
