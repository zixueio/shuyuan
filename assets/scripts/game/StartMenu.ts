/**
 * 英语争霸 — 开始页面(v78·1211 亲友对战配套)
 *
 * 启动/对战退出的模式选择页, 两个入口:
 *   ⏩ 开始闯关 -> 常规主线(FlipDemo, 零改动)
 *   👥 亲友对战 -> 同屏对战(Battle: 一部手机中间划线, 左右各一名玩家,
 *      同一个学过的词 + 三选一, 5 秒倒计时先答对得分)
 * 从对战退出回本页; 常规闯关一去不回(主线内无返回入口, 与旧行为一致)。
 * 进度只读本地存档(与 FlipDemo 同源 PROG_KEY 'flip_prog_v1'), 零网络零阻塞。
 */
import { Node, view } from 'cc';
import {
    C, uiNode, label, panel, fillRect, skinSprite, button, popIn, floatUp,
} from './Theme';
import { loadLocal } from '../api/mgapi';

const PROG_KEY = 'flip_prog_v1';   // 与 FlipDemo.ts 同源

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

        // 图标+双语标题(v92 层级收紧: 标题组整体下移, 间距与 v90 同拍)
        const icon = label('🏆', 60, C.gold, true);
        icon.setPosition(0, 470, 0);
        page.addChild(icon);

        const title = label('英 语 争 霸', 64, C.ink, true);
        title.setPosition(0, 390, 0);
        page.addChild(title);

        const enSub = label('English Battle', 30, C.goldDark, true);
        enSub.setPosition(0, 322, 0);
        page.addChild(enSub);

        // 中文副题做成圆角小标签(capsule pill)
        const tag = panel(340, 56, C.band, 28);
        tag.setPosition(0, 258, 0);
        page.addChild(tag);
        const sub = label('翻卡学词 · 同屏对战', 24, C.ink2, false);
        sub.setPosition(0, 258, 0);
        page.addChild(sub);

        // 进度卡片(v92): 进度行装进圆角白卡, 不再悬在按钮边缘
        // (卡片底 y=144 与按钮顶 y=119 净距 25px); 本地进度关=已学到的词位(对战出题池)
        const saved = loadLocal(PROG_KEY) as { level?: number } | null;
        const lv = saved && typeof saved.level === 'number' && saved.level >= 1
            ? Math.floor(saved.level) : 1;
        const progCard = panel(520, 76, C.card, 24, true);
        progCard.setPosition(0, 182, 0);
        page.addChild(progCard);
        const prog = label('已闯到第 ' + lv + ' 关 · 对战只用学过的词', 26, C.goldDark, true);
        prog.setPosition(0, 182, 0);
        page.addChild(prog);

        // 按钮簇整体下移(v92): 填充下半屏留白, 上下入口间距拉开
        const goBtn = button(page, 440, 110, '⏩ 开始闯关', C.green, C.card,
            () => { this.hide(); this.onRegular(); }, 40);
        goBtn.setPosition(0, 64, 0);
        const goDesc = label('继续闯关收集词卡', 24, C.ink2, false);
        goDesc.setPosition(0, -16, 0);
        page.addChild(goDesc);

        const vsBtn = button(page, 440, 110, '👥 亲友对战', C.en, C.card,
            () => { this.hide(); this.onBattle(); }, 40);
        vsBtn.setPosition(0, -136, 0);
        const vsDesc = label('手机平放两人面对面 · 看词选图比反应', 24, C.ink2, false);
        vsDesc.setPosition(0, -200, 0);
        page.addChild(vsDesc);

        const ver = label('v90', 20, C.ink2, false);
        ver.setPosition(305, -605, 0);
        page.addChild(ver);

        popIn(icon, 0, 0.3);
        popIn(title, 0.05, 0.3);
        floatUp(progCard, 0.12);
        floatUp(goBtn, 0.1);
        floatUp(vsBtn, 0.18);
        floatUp(goDesc, 0.14);
        floatUp(vsDesc, 0.22);

        this.root.addChild(page);
    }

    hide(): void {
        if (this.page && this.page.isValid) this.page.destroy();
        this.page = null;
    }
}
