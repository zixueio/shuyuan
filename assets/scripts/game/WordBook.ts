/**
 * 英语争霸 — 词图书朗读页(v197, 2026-12-30)
 *
 * 用户需求: 主界面体感钮右边新增 ♫ 入口, 点开「截止当前已经玩过单词」的
 * 朗读页; 布局在语料库 EPUB(每词一页: 单词/释义/例句)基础上加配图; 朗读
 * 支持定时, 微信读书式——点定时按钮弹滑块, 最长 90 分钟; 后期做成 iOS
 * 会员权益(入口闸预留, 见 FlipDemo.onOpenWordBook)。
 *
 * 数据面(零内容请求):
 *   词池 = 词积分>0 的词(服务器同步真源 flip_score_v1, 清缓存不丢)按
 *          allWords 语料库序; 「显示过的单词卡片缓存到本地以备后面再用」
 *          由两处天然满足——①词内容(w/cn/enc/enc_cn)全量内联 WordData
 *          随包常驻; ②卡面图/词音/例句音 URL 与玩法完全同链, 关卡里
 *          显示过的卡片媒体已被缓存层收编(WKWebView HTTP 缓存/微信磁盘
 *          mgcache), 词图书复用同 URL 即本地秒开。
 *   媒体 = 图 /sight/imgfile/<art>?w=512(比卡面 384 高一档, 朗读页大图),
 *          音 = atlas uk 真人单词音 → enc-<art> 英文例句音, 连播完自动
 *          下一词循环; 播放链代际守卫(gen)+15s 看门狗(加载挂死兜底),
 *          下一词媒体提前预热。
 *   定时 = mg_wb_timer_v1 持久化(0=不定时), 播放中每秒倒计时, 到点停播
 *          Toast; 微信读书式底部滑块 0~90 分钟步进 5。
 *   位置 = mg_wb_pos_v1 持久化, 重开续播上次词。
 *
 * 坐标: 滑块触摸走 FruitSlice.touchLocal 同款反演(getUILocation→平移视口
 * 中心→根角度/缩放反演), 不用 convertToNodeSpaceAR(动态节点 worldMatrix
 * 未更新返回恒等的实证坑)。
 */
import { Node, Label, Graphics, Color, UITransform, view, AudioClip } from 'cc';
import { C, uiNode, label, panel, button, fillRect, loadAudio,
         loadSprite, shade, maskW, sfx } from './Theme';
import { audioUrl, encUrl, sightImgUrl, saveLocal, loadLocal, mgReport } from '../api/mgapi';
import { dispWord, FlipWord } from './FlipCard';
import { Toast } from './Toast';

const POS_KEY = 'mg_wb_pos_v1';      // {i: 当前词下标}
const TIMER_KEY = 'mg_wb_timer_v1';  // {min: 定时分钟数(0=不定时)}
const MAX_MIN = 90;                  // 定时上限(用户定: 关到 90 分钟)
const SLIDE_HALF = 240;              // 滑轨半宽(480 全宽, 90 分钟线性映射)

/* ---------- 模块级单例状态(一次一页, 关页全清) ---------- */
let ov: Node | null = null;          // 页面根(非 null=展示中)
let gen = 0;                         // 播放链代际: 暂停/关页/手动切词 ++, 未决回调作废
let pool: FlipWord[] = [];           // 玩过词池(语料库序)
let idx = 0;                         // 当前词下标
let playing = false;                 // 播放中
let timerMin = 0;                    // 定时分钟数(0=不定时)
let remainSec = 0;                   // 剩余秒数(播放中每秒递减)
let tickTimer: any = null;           // 倒计时 interval
let watchdog: any = null;            // 单步看门狗(加载挂死 15s 兜底前进)
let stepTimers: any[] = [];          // 本步链上的 setTimeout(暂停/关页即清)
let sheet: Node | null = null;       // 定时滑块底部面板(非 null=展开)
let slideG: Graphics | null = null;  // 滑轨 Graphics(重绘填充+滑钮)
let slideVal: Label | null = null;   // 滑块值文案
let chipLab: Label | null = null;    // 顶栏定时钮文案(⏱ 定时 / ⏱ 44:59)
let playLab: Label | null = null;    // 播放钮 glyph(▶/⏸)
let imgBox: Node | null = null;      // 词图容器(每词清重挂)
let wordLab: Label | null = null;
let cnLab: Label | null = null;
let encLab: Label | null = null;
let encnLab: Label | null = null;
let progLab: Label | null = null;
let ver = 0;                         // 打点用主版本(FlipDemo 传入)

/** 取 button() 内嵌文案 Label(第一个子节点即文本) */
function btnLabel(n: Node): Label | null {
    const c = n.children[0];
    return c ? c.getComponent(Label) : null;
}

/** 触点→根本地系 x(FruitSlice.touchLocal 同款反演): getUILocation 是左下
 *  原点视图系, 平移视口中心后按 root 角度/缩放反演——词图书页挂在
 *  FlipDemo.root 下, 旋转横屏时 root 已转 -90°+缩放。
 *  ⚠️ 不用 convertToNodeSpaceAR(动态节点 worldMatrix 未更新恒等变换坑) */
function slideX(e: any): number {
    const ui = e.getUILocation();
    const vis = view.getVisibleSize();
    let x = ui.x - vis.width / 2;
    let y = ui.y - vis.height / 2;
    const root = ov ? ov.parent : null;
    const ang = root ? root.angle : 0;
    if (ang) {
        const r = -ang * Math.PI / 180;
        const c = Math.cos(r), sn = Math.sin(r);
        const rx = x * c - y * sn;
        const ry = x * sn + y * c;
        x = rx; y = ry;
    }
    const sc = root ? root.scale.x : 1;
    if (sc && sc !== 1) { x /= sc; y /= sc; }
    return x;
}

/* ---------- 入口 ---------- */

/**
 * 打开词图书朗读页。parent=FlipDemo.root; all=语料库序全词表; scores=词
 * 积分表(>0=玩过); v=主版本号(打点)。重复调用幂等(已展示直接返回)。
 */
export function openWordBook(parent: Node, all: FlipWord[],
                             scores: { [w: string]: number }, v: number): void {
    if (ov) return;
    ver = v;
    pool = all.filter(w => (scores[w.w] || 0) > 0);
    mgReport('wordbook', { phase: 'open', ver: ver, pool: pool.length,
        timer: timerMin });
    const pos = loadLocal(POS_KEY) as { i?: number } | null;
    idx = (pos && pos.i && pos.i > 0)
        ? Math.min(Math.floor(pos.i), Math.max(0, pool.length - 1)) : 0;
    const tm = loadLocal(TIMER_KEY) as { min?: number } | null;
    timerMin = (tm && tm.min && tm.min > 0)
        ? Math.min(MAX_MIN, Math.floor(tm.min)) : 0;
    remainSec = timerMin * 60;
    buildPage(parent);
    if (!pool.length) { buildEmpty(); return; }
    renderWord();
    startPlay();
    tickTimer = setInterval(tick, 1000);
}

function closePage(): void {
    gen += 1;
    playing = false;
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    clearStepTimers();
    if (ov) { ov.destroy(); ov = null; }
    sheet = null; slideG = null; slideVal = null; chipLab = null;
    playLab = null; imgBox = null; wordLab = null; cnLab = null;
    encLab = null; encnLab = null; progLab = null;
    mgReport('wordbook', { phase: 'close', ver: ver, idx: idx,
        min: timerMin });
}

/* ---------- 页面骨架 ---------- */

function buildPage(parent: Node): void {
    const MW = maskW();
    ov = uiNode('wordbook');
    ov.addComponent(UITransform).setContentSize(MW, 1280);
    ov.addChild(fillRect(MW, 1280, C.bg));
    const eat = fillRect(MW, 1280, new Color(0, 0, 0, 0));
    eat.on(Node.EventType.TOUCH_END, () => { /* 整面吞触摸防穿透 */ });
    ov.addChild(eat);
    parent.addChild(ov);

    // 顶栏: 返回 / 标题 / 定时钮
    const back = button(ov, 150, 64, '‹ 返回', C.btnSoft, C.ink, closePage, 28);
    back.setPosition(-MW / 2 + 110, 566, 0);
    const title = label('词图书 · 朗读', 34, C.ink, true);
    title.setPosition(0, 566, 0);
    ov.addChild(title);
    const chip = button(ov, 180, 64, '⏱ 定时', C.btnSoft, C.ink,
        () => toggleSheet(), 26);
    chip.setPosition(MW / 2 - 130, 566, 0);
    chipLab = btnLabel(chip);

    // 词卡(每词一页: 图/单词/中文释义/英文例句/中文翻译, EPUB 布局+配图)
    const card = panel(620, 760, C.card, 28, true);
    card.setPosition(0, -10, 0);
    ov.addChild(card);
    imgBox = uiNode('wbimg');
    imgBox.addComponent(UITransform).setContentSize(300, 300);
    imgBox.setPosition(0, 205, 0);
    card.addChild(imgBox);
    const wordN = label('', 56, C.en, true);
    wordN.setPosition(0, -45, 0);
    card.addChild(wordN);
    wordLab = wordN.getComponent(Label);
    wordN.on(Node.EventType.TOUCH_END, () => replayWord());
    const cnN = label('', 30, C.ink2);
    cnN.setPosition(0, -100, 0);
    card.addChild(cnN);
    cnLab = cnN.getComponent(Label);
    const encN = label('', 28, C.ink);
    encN.getComponent(UITransform)!.setContentSize(520, 130);
    encLab = encN.getComponent(Label);
    encLab!.overflow = (Label as any).Overflow.SHRINK;
    encN.setPosition(0, -175, 0);
    card.addChild(encN);
    encN.on(Node.EventType.TOUCH_END, () => replayEnc());
    const encnN = label('', 24, C.ink2);
    encnN.getComponent(UITransform)!.setContentSize(520, 70);
    encnLab = encnN.getComponent(Label);
    encnLab!.overflow = (Label as any).Overflow.SHRINK;
    encnN.setPosition(0, -262, 0);
    card.addChild(encnN);
    const progN = label('', 24, C.ink2);
    progN.setPosition(0, -330, 0);
    card.addChild(progN);
    progLab = progN.getComponent(Label);

    // 底部控制条: 上一词 / 播放·暂停(圆金钮) / 下一词
    button(ov, 170, 84, '◀ 上一词', C.btnSoft, C.ink, onPrev, 26)
        .setPosition(-225, -560, 0);
    const pb = uiNode('wbplay');
    pb.addComponent(UITransform).setContentSize(130, 130);
    const pg = pb.addComponent(Graphics);
    pg.fillColor = C.gold;
    pg.circle(0, 0, 65);
    pg.fill();
    pg.strokeColor = shade(C.gold, 0.62);
    pg.lineWidth = 3;
    pg.circle(0, 0, 63);
    pg.stroke();
    const pl = label('⏸', 46, C.card, true);
    pb.addChild(pl);
    playLab = pl.getComponent(Label);
    pb.on(Node.EventType.TOUCH_START, () => {
        pb.setScale(0.92, 0.92, 1);
    });
    const pbUp = () => {
        pb.setScale(1, 1, 1);
        sfx('click');
    };
    pb.on(Node.EventType.TOUCH_CANCEL, pbUp);
    pb.on(Node.EventType.TOUCH_END, () => { pbUp(); togglePlay(); });
    pb.setPosition(0, -555, 0);
    ov.addChild(pb);
    button(ov, 170, 84, '下一词 ▶', C.btnSoft, C.ink, onNext, 26)
        .setPosition(225, -560, 0);
}

function buildEmpty(): void {
    if (!ov) return;
    const t = label('词图书', 44, C.en, true);
    t.setPosition(0, 180, 0);
    ov.addChild(t);
    const hint = label('先玩几个关卡, 玩过的单词会收集到这里\n点 ♫ 随时回来听', 28, C.ink2);
    hint.setPosition(0, 40, 0);
    ov.addChild(hint);
    button(ov, 220, 72, '✕ 关闭', C.btnSoft, C.ink, closePage, 30)
        .setPosition(0, -140, 0);
}

/* ---------- 词渲染与播放链 ---------- */

function renderWord(): void {
    if (!ov || !pool.length) return;
    const w = pool[idx];
    if (imgBox) {
        for (const c of imgBox.children.slice()) c.destroy();
        const ring = uiNode('ring');
        ring.addComponent(UITransform).setContentSize(300, 300);
        const gg = ring.addComponent(Graphics);
        gg.fillColor = C.band;
        gg.circle(0, 0, 140);
        gg.fill();
        gg.strokeColor = C.cardLine;
        gg.lineWidth = 4;
        gg.circle(0, 0, 140);
        gg.stroke();
        const rq = label('♫', 56, C.ink2);
        ring.addChild(rq);
        imgBox.addChild(ring);
        if (w.art) {
            const n = loadSprite(sightImgUrl(w.art, 512), (nn) => {
                if (nn && ring.isValid) ring.destroy();
            });
            n.getComponent(UITransform)!.setContentSize(300, 300);
            imgBox.addChild(n);
        }
    }
    if (wordLab) wordLab.string = dispWord(w.w);
    if (cnLab) cnLab.string = w.cn || '';
    if (encLab) {
        encLab.string = w.enc || '';
        encLab.node!.active = !!w.enc;
    }
    if (encnLab) {
        encnLab.string = w.enc_cn || '';
        encnLab.node!.active = !!w.enc_cn;
    }
    if (progLab) progLab.string = '第 ' + (idx + 1) + ' / ' + pool.length + ' 词';
}

function persistPos(): void {
    saveLocal(POS_KEY, { i: idx });
}

/** clip 播放毫秒(时长拿不到兜底 2500, 与新词卡解锁钟同口径) */
function durMs(c: AudioClip | null): number {
    if (!c || !c.isValid) return 2500;
    try {
        const d = c.getDuration();
        if (d && d > 0.2) return Math.round(d * 1000);
    } catch (e) { /* 平台差异兜底 */ }
    return 2500;
}

function shot(c: AudioClip | null): void {
    if (!c) return;
    try { c.playOneShot(1); } catch (e) {
        try { c.play(); } catch (e2) { /* 忽略 */ }
    }
}

function after(ms: number, fn: () => void): void {
    const t = setTimeout(fn, ms);
    stepTimers.push(t);
}

function clearStepTimers(): void {
    for (const t of stepTimers) clearTimeout(t);
    stepTimers = [];
    if (watchdog) { clearTimeout(watchdog); watchdog = null; }
}

function armWatchdog(adv: () => void): void {
    if (watchdog) clearTimeout(watchdog);
    watchdog = setTimeout(adv, 15000);
}

function warmNext(w: FlipWord): void {
    if (!pool.length) return;
    const nw = pool[(idx + 1) % pool.length];
    if (nw.w === w.w) return;
    loadAudio(audioUrl(nw.au), () => { /* 预热静默 */ });
    loadAudio(encUrl(nw.art), () => { /* 预热静默 */ });
}

/** 播一步: 单词音(uk)→英文例句音(enc)→下一词循环; gen 守卫+看门狗 */
function step(): void {
    if (!playing || !pool.length || !ov) return;
    const g = gen;
    const w = pool[idx];
    renderWord();
    let advanced = false;
    const adv = () => {
        if (g !== gen || advanced) return;
        advanced = true;
        idx = (idx + 1) % pool.length;
        persistPos();
        if (playing) step();
    };
    armWatchdog(adv);
    loadAudio(audioUrl(w.au), (c) => {
        if (g !== gen) return;
        armWatchdog(adv);
        if (c && playing) {
            shot(c);
            warmNext(w);
            after(durMs(c) + 350, () => {
                if (g !== gen) return;
                playEnc(w, g, adv);
            });
        } else {
            playEnc(w, g, adv);
        }
    });
}

function playEnc(w: FlipWord, g: number, adv: () => void): void {
    if (g !== gen) return;
    if (!playing || !w.enc) { after(600, adv); return; }
    loadAudio(encUrl(w.art), (sc) => {
        if (g !== gen) return;
        armWatchdog(adv);
        if (sc && playing) {
            shot(sc);
            after(durMs(sc) + 700, adv);
        } else {
            after(1200, adv);
        }
    });
}

function startPlay(): void {
    if (!pool.length || playing) return;
    playing = true;
    if (playLab) playLab.string = '⏸';
    step();
}

function pausePlay(): void {
    playing = false;
    gen += 1;
    clearStepTimers();
    if (playLab) playLab.string = '▶';
}

function togglePlay(): void {
    if (playing) pausePlay();
    else startPlay();
}

function onPrev(): void {
    if (!pool.length) return;
    sfx('click');
    gen += 1;
    clearStepTimers();
    idx = (idx - 1 + pool.length) % pool.length;
    persistPos();
    if (playing) step();
    else renderWord();
}

function onNext(): void {
    if (!pool.length) return;
    sfx('click');
    gen += 1;
    clearStepTimers();
    idx = (idx + 1) % pool.length;
    persistPos();
    if (playing) step();
    else renderWord();
}

/** 手势内重播: 点单词大字重听单词音, 点例句重听例句音(iOS 静默丢弃兜底) */
function replayWord(): void {
    if (!pool.length) return;
    loadAudio(audioUrl(pool[idx].au), (c) => shot(c));
}

function replayEnc(): void {
    if (!pool.length) return;
    const w = pool[idx];
    if (!w.enc) return;
    loadAudio(encUrl(w.art), (c) => shot(c));
}

/* ---------- 定时(微信读书式滑块) ---------- */

function tick(): void {
    if (!playing || remainSec <= 0) return;
    remainSec -= 1;
    updateChip();
    if (remainSec <= 0) {
        pausePlay();
        timerMin = 0;
        saveLocal(TIMER_KEY, { min: 0 });
        updateChip();
        Toast.show('朗读已定时关闭', C.goldDark);
    }
}

function updateChip(): void {
    if (!chipLab) return;
    chipLab.string = remainSec > 0 ? '⏱ ' + mmss(remainSec) : '⏱ 定时';
}

function mmss(s: number): string {
    const m = Math.floor(s / 60);
    const ss = s % 60;
    return m + ':' + (ss < 10 ? '0' : '') + ss;
}

/** 定时面板开/关(重开=重画滑钮位置) */
function toggleSheet(): void {
    sfx('click');
    if (sheet) {
        sheet.destroy();
        sheet = null;
        return;
    }
    if (!ov) return;
    const p = panel(620, 400, C.card, 28, true);
    p.setPosition(0, -430, 0);
    ov.addChild(p);
    sheet = p;
    const t = label('定时关闭', 34, C.ink, true);
    t.setPosition(0, 150, 0);
    p.addChild(t);
    const val = label('', 34, C.goldDark, true);
    val.setPosition(0, 96, 0);
    p.addChild(val);
    slideVal = val.getComponent(Label);
    const track = uiNode('track');
    track.addComponent(UITransform).setContentSize(560, 60);
    slideG = track.addComponent(Graphics);
    track.setPosition(0, 20, 0);
    p.addChild(track);
    for (let i = 0; i <= 6; i++) {
        const tk = label(String(i * 15), 18, C.ink2);
        tk.setPosition(-SLIDE_HALF + i * 80, -22, 0);
        p.addChild(tk);
    }
    const hint = label('拖动滑块选择 · 滑到 0 = 不定时', 20, C.ink2);
    hint.setPosition(0, -62, 0);
    p.addChild(hint);
    button(p, 200, 64, '✓ 完成', C.green, C.card, () => {
        if (sheet) { sheet.destroy(); sheet = null; }
    }, 28).setPosition(0, -142, 0);
    // 触摸热区: 盖住滑轨上下一条带, START/MOVE 实时取值(透明 Graphics 只
    // 为占位视觉, 命中按 UITransform 判定)
    const hit = uiNode('hit');
    hit.addComponent(UITransform).setContentSize(560, 170);
    const hg = hit.addComponent(Graphics);
    hg.fillColor = new Color(0, 0, 0, 0);
    hg.rect(-280, -85, 560, 170);
    hg.fill();
    hit.setPosition(0, 20, 0);
    const apply = (e: any) => {
        const x = slideX(e);
        const ratio = Math.max(0, Math.min(1, (x + SLIDE_HALF) / (SLIDE_HALF * 2)));
        const min = Math.max(0, Math.min(MAX_MIN,
            Math.round(ratio * MAX_MIN / 5) * 5));
        setTimer(min);
    };
    hit.on(Node.EventType.TOUCH_START, apply);
    hit.on(Node.EventType.TOUCH_MOVE, apply);
    p.addChild(hit);
    drawSlider();
    updateValLab();
}

function setTimer(min: number): void {
    timerMin = min;
    saveLocal(TIMER_KEY, { min: min });
    remainSec = min * 60;
    drawSlider();
    updateValLab();
    updateChip();
}

function updateValLab(): void {
    if (!slideVal) return;
    slideVal.string = timerMin > 0 ? timerMin + ' 分钟后关闭' : '不定时';
}

function drawSlider(): void {
    if (!slideG) return;
    const g = slideG;
    g.clear();
    g.strokeColor = C.cardLine;
    g.lineWidth = 8;
    g.moveTo(-SLIDE_HALF, 0);
    g.lineTo(SLIDE_HALF, 0);
    g.stroke();
    const kx = -SLIDE_HALF + (timerMin / MAX_MIN) * SLIDE_HALF * 2;
    if (timerMin > 0) {
        g.strokeColor = C.gold;
        g.lineWidth = 8;
        g.moveTo(-SLIDE_HALF, 0);
        g.lineTo(kx, 0);
        g.stroke();
    }
    for (let i = 0; i <= 6; i++) {
        const tx = -SLIDE_HALF + i * 80;
        g.fillColor = C.cardLine;
        g.circle(tx, 0, 5);
        g.fill();
    }
    g.fillColor = timerMin > 0 ? C.gold : C.ink2;
    g.circle(kx, 0, 18);
    g.fill();
    g.strokeColor = C.card;
    g.lineWidth = 4;
    g.circle(kx, 0, 16);
    g.stroke();
}
