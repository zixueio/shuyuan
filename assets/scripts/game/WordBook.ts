/**
 * 英语争霸 — 词图书朗读页(v197 首版, v198 释义步+iOS 息屏后台, 2026-12-30)
 *
 * 用户需求: 主界面体感钮右边 ♫ 入口, 点开「截止当前已经玩过单词」的朗读
 * 页; 布局在语料库 EPUB(每词一页: 单词/释义/例句)基础上加配图; 朗读链
 * (v198 用户定版)「读完英文单词要阅读英文释义, 然后再阅读例句」; 定时
 * 微信读书式滑块 0~90 分钟; 息屏后要能后台阅读(仅 iOS 壳原生队列可做到);
 * 后期做成 iOS 会员权益(入口闸预留, 见 FlipDemo.onOpenWordBook)。
 *
 * 数据面(零内容打包, 服务器语料库供释义):
 *   词池 = 词积分>0 的词(flip_score_v1 服务器同步真源, 清缓存不丢)按
 *          allWords 语料库序; 词内容 w/cn/enc/enc_cn 全量内联 WordData。
 *   释义 = 英文释义文本走 POST /mgapi/wordbook/defs 批量拉(corpus_senses
 *          第一义项 def_en, 与 /corpus/export.epub 同源), 本地缓存
 *          mg_wb_defs_v1 逐词合并+负缓存(无释义词记空串不重拉); 释义
 *          音频 = def-<art>.mp3 服务器 edge-tts 预生成(JennyNeural -10%
 *          同 enc 音色), 批量未铺到的词客户端自动跳过释义步。
 *   媒体 = 图 /sight/imgfile/<art>?w=512(比卡面 384 高一档), 音 uk/def/
 *          enc 与玩法同链复用缓存(WKWebView HTTP 缓存/微信 mgcache)。
 *
 * 播放引擎双态:
 *   iOS 壳(NATIVE): window.webkit.messageHandlers.wbPlay 桥在——词单经
 *          wbSpeakItems 交壳内纯本机合成队列(v200 用户拍板「全部都本地
 *          朗读」: 单词/释义/例句三段全 AVSpeechSynthesizer, 零网络音频;
 *          UIBackgroundModes=audio 息屏续读; v55 混合载荷全哑教训=纯文本
 *          小体量+mglog load bytes 可观测),
 *          息屏后台继续(锁屏 JS 挂起也推进); 定时墙钟原生兜底; 事件经
 *          window.__wbEvt 回推同步词下标/播放态。
 *   H5/微信: JS 链前台播放(uk 词音→def 释义音→enc 例句音→下一词循环),
 *          代际守卫(gen)+15s 看门狗+下一词预热; 锁屏后系统行为不承诺。
 *   定时: 墙钟语义(定了 X 分钟到点就关, 暂停照走, 睡眠钟), 双态一致。
 *
 * 坐标: 滑块触摸走 FruitSlice.touchLocal 同款反演, 不用
 * convertToNodeSpaceAR(动态节点 worldMatrix 未更新恒等坑)。
 */
import { Node, Label, Graphics, Color, UITransform, view, AudioClip } from 'cc';
import { C, uiNode, label, panel, button, fillRect, loadAudio,
         loadSprite, shade, maskW, sfx } from './Theme';
import { audioUrl, encUrl, defUrl, wordbookDefs, wbSpeakItems,
         sightImgUrl, saveLocal, loadLocal, mgReport } from '../api/mgapi';
import { dispWord, FlipWord } from './FlipCard';
import { GravityOrient } from './GravityOrient';
import { Toast } from './Toast';

const POS_KEY = 'mg_wb_pos_v1';      // {i: 当前词下标}
const TIMER_KEY = 'mg_wb_timer_v1';  // {min: 定时分钟数(0=不定时)}
const DEFS_KEY = 'mg_wb_defs_v1';    // {词: 英文释义(空串=已确认无释义)}
const RATE_KEY = 'mg_wb_rate_v1';    // {i: 语速档下标}
const RATE_PRESETS = [               // 语速四档(用户定: 0.5/0.6/0.8 倍到正常)
    // utterance rate 0~1, 0.5=系统标准速; 慢速区非线性(0.30 只比正常慢
    // ~15%, v202 的「0.5 倍」名不副实), 按真实听感重标定: 0.15≈真半速
    { label: '0.5 倍', r: 0.15 },
    { label: '0.6 倍', r: 0.25 },
    { label: '0.8 倍', r: 0.38 },
    { label: '正常', r: 0.50 },
];    // {词: 英文释义(空串=已确认无释义)}
const MAX_MIN = 90;                  // 定时上限(用户定: 关到 90 分钟)
const SLIDE_HALF = 240;              // 滑轨半宽(480 全宽, 90 分钟线性映射)

/** iOS 壳原生播放桥: 息屏后台阅读唯一通道(见文件头「播放引擎双态」) */
const NATIVE = typeof window !== 'undefined' && !!(window as any).webkit
    && !!(window as any).webkit.messageHandlers
    && !!(window as any).webkit.messageHandlers.wbPlay;

/* ---------- 模块级单例状态(一次一页, 关页全清) ---------- */
let ov: Node | null = null;          // 页面根(非 null=展示中)
let gen = 0;                         // JS 链代际: 暂停/关页/手动切词 ++, 未决回调作废
let pool: FlipWord[] = [];           // 玩过词池(语料库序)
let idx = 0;                         // 当前词下标
let playing = false;                 // 播放中
let timerMin = 0;                    // 定时分钟数(0=不定时)
let deadline = 0;                    // 定时墙钟 epoch ms(0=无定时; 双态同语义)
let tickTimer: any = null;           // 倒计时 interval(顶栏钮文案)
let watchdog: any = null;            // JS 链单步看门狗(加载挂死 15s 兜底前进)
let stepTimers: any[] = [];          // JS 链本步 setTimeout 们(暂停/关页即清)
let nativeLoaded = false;            // 壳侧队列已 load(resume/goto 直发不重载)
let sheet: Node | null = null;       // 定时滑块底部面板(非 null=展开)
let slideG: Graphics | null = null;  // 滑轨 Graphics(重绘填充+滑钮)
let slideVal: Label | null = null;   // 滑块值文案
let chipLab: Label | null = null;    // 顶栏定时钮文案(⏱ 定时 / ⏱ 44:59)
let playLab: Label | null = null;    // 播放钮 glyph(▶/⏸)
let imgBox: Node | null = null;      // 词图容器(每词清重挂)
let wordLab: Label | null = null;
let defLab: Label | null = null;     // 英文释义行(语料库 def_en)
let cnLab: Label | null = null;
let encLab: Label | null = null;
let encnLab: Label | null = null;
let progLab: Label | null = null;
let defs: { [w: string]: string } = {};  // 释义缓存(空串=已确认无)
let rateIdx = 2;                     // 语速档下标(默认 0.8 倍, 与此前 0.45 同手感)
let rateLab: Label | null = null;    // 语速钮文案(本机合成专属, H5 隐)
let seekG: Graphics | null = null;   // 词间进度条 Graphics(拖拽直达任意词)
let pendingSeek = false;             // 拖动中只更新显示, 松手(TOUCH_END)才下发跳转
let tickN = 0;                       // 对表计数(每 3s 向原生查一次进度)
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

function hasDef(w: FlipWord): boolean {
    return !!(defs[w.w] || '').trim();
}

/* ---------- 原生桥(iOS 壳) ---------- */

function nsend(obj: any): void {
    try {
        (window as any).webkit.messageHandlers.wbPlay.postMessage(JSON.stringify(obj));
    } catch (e) { /* 桥失联静默(回落态由 state 事件兜) */ }
}

/** 壳事件入口: 词边界/播放态/定时到点/前台回同步——Swift WordBookPlayer 推 */
function onNativeEvt(o: any): void {
    if (!ov || !o || typeof o !== 'object') return;
    if (o.type === 'word') {
        if (pendingSeek) return;   // 拖动进行中: 忽略原生前进, 显示跟手不回跳
        idx = Math.min(Math.max(0, o.i | 0), Math.max(0, pool.length - 1));
        persistPos();
        renderWord();
    } else if (o.type === 'state') {
        playing = !!o.p;
        if (playLab) playLab.string = playing ? '⏸' : '▶';
    } else if (o.type === 'sync') {
        idx = Math.min(Math.max(0, o.i | 0), Math.max(0, pool.length - 1));
        playing = !!o.p;
        if (playLab) playLab.string = playing ? '⏸' : '▶';
        if (o.r > 0 && deadline <= 0) deadline = Date.now() + (o.r | 0) * 1000;
        renderWord();
        updateChip();
    } else if (o.type === 'done') {
        nativeLoaded = false;        // 壳已停, 下次 ▶ 重发整单
        deadline = 0;
        timerMin = 0;
        saveLocal(TIMER_KEY, { min: 0 });
        playing = false;
        if (playLab) playLab.string = '▶';
        updateChip();
        if (o.reason === 'timer') Toast.show('朗读已定时关闭', C.goldDark);
    }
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
        timer: timerMin, native: NATIVE });
    const pos = loadLocal(POS_KEY) as { i?: number } | null;
    idx = (pos && pos.i && pos.i > 0)
        ? Math.min(Math.floor(pos.i), Math.max(0, pool.length - 1)) : 0;
    const tm = loadLocal(TIMER_KEY) as { min?: number } | null;
    timerMin = (tm && tm.min && tm.min > 0)
        ? Math.min(MAX_MIN, Math.floor(tm.min)) : 0;
    deadline = timerMin > 0 ? Date.now() + timerMin * 60000 : 0;
    defs = (loadLocal(DEFS_KEY) as { [w: string]: string } | null) || {};
    const rr = loadLocal(RATE_KEY) as { i?: number } | null;
    rateIdx = (rr && rr.i !== undefined && rr.i >= 0
        && rr.i < RATE_PRESETS.length) ? Math.floor(rr.i) : 2;
    buildPage(parent);
    // v208 全屏覆盖层期间挂起重力自动横竖屏(阅读中不旋转防晃), 关页恢复
    GravityOrient.get().suspend(3600);
    if (!pool.length) { buildEmpty(); return; }
    tickTimer = setInterval(tick, 1000);
    renderWord();
    // 释义先到齐再开声(缓存命中几乎瞬时; 首次开池等拉取, 3s 总闸放行)
    void ensureDefs().then(() => {
        if (!ov) return;         // 关页竞态守卫
        renderWord();            // 补渲染释义行
        startPlay();
    });
}

function closePage(): void {
    gen += 1;
    playing = false;
    if (NATIVE && nativeLoaded) nsend({ cmd: 'stop' });
    nativeLoaded = false;
    if (tickTimer) { clearInterval(tickTimer); tickTimer = null; }
    clearStepTimers();
    if (ov) { ov.destroy(); ov = null; }
    // v208 恢复重力自动横竖屏; 阅读期间物理姿态若已变, 立即按当前判定态
    // 同步主场景(onGravityOrient 同态幂等, 不变即零动作)
    GravityOrient.get().suspend(0);
    GravityOrient.get().flush();
    sheet = null; slideG = null; slideVal = null; chipLab = null;
    playLab = null; rateLab = null; seekG = null; pendingSeek = false; imgBox = null;
    wordLab = null; defLab = null;
    cnLab = null; encLab = null; encnLab = null; progLab = null;
    try { (window as any).__wbEvt = null; } catch (e) { /* ignore */ }
    mgReport('wordbook', { phase: 'close', ver: ver, idx: idx,
        min: timerMin });
}

/* ---------- 释义拉取(批量+负缓存) ---------- */

async function ensureDefs(): Promise<void> {
    const missing = pool.filter(w => defs[w.w] === undefined).map(w => w.w);
    if (!missing.length) return;
    let dirty = false;
    const work = (async () => {
        for (let i = 0; i < missing.length; i += 400) {
            const chunk = missing.slice(i, i + 400);
            try {
                const r = await wordbookDefs(chunk);
                if (r && r.defs) {
                    for (const k of Object.keys(r.defs)) {
                        defs[k] = String(r.defs[k] || '');
                    }
                }
                // 负缓存: 本批仍无释义词记空串, 下次开池不再重拉
                for (const w of chunk) {
                    if (defs[w] === undefined) defs[w] = '';
                }
                dirty = true;
            } catch (e) {
                break;               // 网络失败: 用缓存继续, 下次重试缺的
            }
        }
    })();
    await Promise.race([work, new Promise(res => setTimeout(res, 3000))]);
    if (dirty) saveLocal(DEFS_KEY, defs);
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

    // 词卡(每词一页 EPUB 布局: 图/单词/英文释义/中文释义/例句/翻译)
    const card = panel(620, 780, C.card, 28, true);
    card.setPosition(0, 10, 0);
    ov.addChild(card);
    imgBox = uiNode('wbimg');
    imgBox.addComponent(UITransform).setContentSize(260, 260);
    imgBox.setPosition(0, 255, 0);
    card.addChild(imgBox);
    const wordN = label('', 52, C.en, true);
    wordN.setPosition(0, -5, 0);
    card.addChild(wordN);
    wordLab = wordN.getComponent(Label);
    wordN.on(Node.EventType.TOUCH_END, () => replayWord());
    const defN = label('', 26, C.ink);
    defN.getComponent(UITransform)!.setContentSize(540, 84);
    defLab = defN.getComponent(Label);
    defLab!.overflow = (Label as any).Overflow.SHRINK;
    defLab!.lineHeight = 38;   // 多行释义行距放大(用户「行间距优化」)
    defN.setPosition(0, -85, 0);
    card.addChild(defN);
    defN.on(Node.EventType.TOUCH_END, () => replayDef());
    const cnN = label('', 22, C.ink2);
    cnN.getComponent(UITransform)!.setContentSize(540, 34);
    cnLab = cnN.getComponent(Label);
    cnLab!.overflow = (Label as any).Overflow.SHRINK;
    cnN.setPosition(0, -160, 0);
    card.addChild(cnN);
    const encN = label('', 26, C.ink);
    encN.getComponent(UITransform)!.setContentSize(540, 84);
    encLab = encN.getComponent(Label);
    encLab!.overflow = (Label as any).Overflow.SHRINK;
    encLab!.lineHeight = 38;   // 例句行距同释义
    encN.setPosition(0, -235, 0);
    card.addChild(encN);
    encN.on(Node.EventType.TOUCH_END, () => replayEnc());
    const encnN = label('', 22, C.ink2);
    encnN.getComponent(UITransform)!.setContentSize(540, 60);
    encnLab = encnN.getComponent(Label);
    encnLab!.overflow = (Label as any).Overflow.SHRINK;
    encnLab!.lineHeight = 30;
    encnN.setPosition(0, -310, 0);
    card.addChild(encnN);
    const progN = label('', 22, C.ink2);
    progN.setPosition(0, -355, 0);
    card.addChild(progN);
    progLab = progN.getComponent(Label);

    // 底部控制条: 上一词 / 播放·暂停(圆金钮) / 下一词
    button(ov, 170, 84, '◀ 上一词', C.btnSoft, C.ink, onPrev, 26)
        .setPosition(-225, -485, 0);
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
    pb.setPosition(0, -490, 0);
    ov.addChild(pb);
    button(ov, 170, 84, '下一词 ▶', C.btnSoft, C.ink, onNext, 26)
        .setPosition(225, -485, 0);
    if (NATIVE) {
        // v202 语速调节(本机合成专属): 底部胶囊循环切档(0.5/0.6/0.8/正常),
        // 当句按原速读完下一句即新速; H5/微信 JS 链走预生成 mp3 无语速概念
        const rp = button(ov, 200, 56, '语速：' + RATE_PRESETS[rateIdx].label,
            C.btnSoft, C.ink, () => cycleRate(), 26);
        rp.setPosition(0, -610, 0);
        rateLab = btnLabel(rp);
    }
    // v202 词间进度条(用户「单词给我一个进度条拖拽」): 拖拽直达任意已读词,
    // 与定时滑块同构(slideX 反演), 播放中自动前进时滑钮跟随
    const seekTrack = uiNode('seektrack');
    seekTrack.addComponent(UITransform).setContentSize(560, 40);
    seekG = seekTrack.addComponent(Graphics);
    seekTrack.setPosition(0, -572, 0);
    ov.addChild(seekTrack);
    const seekHit = uiNode('seekhit');
    seekHit.addComponent(UITransform).setContentSize(560, 56);
    const shg = seekHit.addComponent(Graphics);
    shg.fillColor = new Color(0, 0, 0, 0);
    shg.rect(-280, -28, 560, 56);
    shg.fill();
    seekHit.setPosition(0, -572, 0);
    // 拖动中只更新显示(不发跳转——TOUCH_MOVE 每帧一发会把原生推成读一串
    // 乱词的指令风暴), 松手(TOUCH_END/CANCEL)一次到位下发 goto
    const applySeek = (e: any) => {
        if (pool.length < 2) return;
        const x = slideX(e);
        const ratio = Math.max(0, Math.min(1, (x + 260) / 520));
        const ni = Math.min(pool.length - 1, Math.round(ratio * (pool.length - 1)));
        if (ni !== idx) {
            idx = ni;
            persistPos();
            renderWord();
            if (NATIVE && nativeLoaded) {
                pendingSeek = true;
            } else {
                gen += 1;
                clearStepTimers();
                if (playing) step();
            }
        }
    };
    const flushSeek = () => {
        if (!pendingSeek) return;
        pendingSeek = false;
        if (NATIVE && nativeLoaded) nsend({ cmd: 'goto', idx: idx });
    };
    seekHit.on(Node.EventType.TOUCH_START, applySeek);
    seekHit.on(Node.EventType.TOUCH_MOVE, applySeek);
    seekHit.on(Node.EventType.TOUCH_END, flushSeek);
    seekHit.on(Node.EventType.TOUCH_CANCEL, flushSeek);
    ov.addChild(seekHit);
    drawSeek();

    (window as any).__wbEvt = onNativeEvt;   // 壳事件入口(见 onNativeEvt)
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

/* ---------- 词渲染 ---------- */

function renderWord(): void {
    if (!ov || !pool.length) return;
    const w = pool[idx];
    if (imgBox) {
        for (const c of imgBox.children.slice()) c.destroy();
        const ring = uiNode('ring');
        ring.addComponent(UITransform).setContentSize(260, 260);
        const gg = ring.addComponent(Graphics);
        gg.fillColor = C.band;
        gg.circle(0, 0, 125);
        gg.fill();
        gg.strokeColor = C.cardLine;
        gg.lineWidth = 4;
        gg.circle(0, 0, 125);
        gg.stroke();
        const rq = label('♫', 48, C.ink2);
        ring.addChild(rq);
        imgBox.addChild(ring);
        if (w.art) {
            const n = loadSprite(sightImgUrl(w.art, 512), (nn) => {
                if (nn && ring.isValid) ring.destroy();
            });
            n.getComponent(UITransform)!.setContentSize(260, 260);
            imgBox.addChild(n);
        }
    }
    if (wordLab) wordLab.string = dispWord(w.w);
    if (defLab) {
        defLab.string = defs[w.w] || '';
        defLab.node!.active = hasDef(w);
    }
    if (cnLab) {
        cnLab.string = w.cn || '';
        cnLab.node!.active = !!w.cn;
    }
    if (encLab) {
        encLab.string = w.enc || '';
        encLab.node!.active = !!w.enc;
    }
    if (encnLab) {
        encnLab.string = w.enc_cn || '';
        encnLab.node!.active = !!w.enc_cn;
    }
    if (progLab) progLab.string = '第 ' + (idx + 1) + ' / ' + pool.length + ' 词';
    drawSeek();
}

function persistPos(): void {
    saveLocal(POS_KEY, { i: idx });
}

/* ---------- 播放引擎 ---------- */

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
    if (hasDef(nw)) loadAudio(defUrl(nw.art), () => { /* 预热静默 */ });
    if (nw.enc) loadAudio(encUrl(nw.art), () => { /* 预热静默 */ });
}

/**
 * JS 链播一步(前台态): 单词音(uk)→释义音(def)→例句音(enc)→下一词循环;
 * gen 守卫+15s 看门狗; 无释义词/音频未铺到的词自动跳释义步。
 */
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
                playDef(w, g, adv);
            });
        } else {
            playDef(w, g, adv);
        }
    });
}

function playDef(w: FlipWord, g: number, adv: () => void): void {
    if (g !== gen) return;
    if (!playing || !hasDef(w)) { after(300, adv); return; }
    loadAudio(defUrl(w.art), (dc) => {
        if (g !== gen) return;
        armWatchdog(adv);
        if (dc && playing) {
            shot(dc);
            after(durMs(dc) + 450, adv);
        } else {
            after(400, adv);         // 音频未铺到: 短顿跳例句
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
    if (NATIVE && nativeLoaded) {
        nsend({ cmd: 'resume' });
    } else if (NATIVE) {
        nativeLoaded = true;
        // v200 纯本机合成: 三段全文本(单词显示形/I 特判/释义/例句),
        // 载荷纯文本小体量 + mglog 带 bytes 远程可观测载荷体积
        const items = pool.map(w => wbSpeakItems(
            w.w === 'i' ? 'I' : dispWord(w.w), defs[w.w] || '', w.enc || ''));
        mgReport('wordbook', { phase: 'load', ver: ver, start: idx,
            bytes: JSON.stringify(items).length });
        nsend({
            cmd: 'load',
            items: items,
            start: idx,
            rate: RATE_PRESETS[rateIdx].r,
            timer: Math.max(0, Math.round((deadline - Date.now()) / 60000)),
        });
    } else {
        step();
    }
}

function pausePlay(): void {
    playing = false;
    gen += 1;
    clearStepTimers();
    if (NATIVE && nativeLoaded) nsend({ cmd: 'pause' });
    if (playLab) playLab.string = '▶';
}

/** 语速循环切档: 存档+顶文案+壳即时下发(当句读完下一句即新速) */
function cycleRate(): void {
    rateIdx = (rateIdx + 1) % RATE_PRESETS.length;
    saveLocal(RATE_KEY, { i: rateIdx });
    if (rateLab) rateLab.string = '语速：' + RATE_PRESETS[rateIdx].label;
    if (NATIVE && nativeLoaded) nsend({ cmd: 'rate', r: RATE_PRESETS[rateIdx].r });
    mgReport('wordbook', { phase: 'rate', ver: ver, idx: rateIdx });
}

function togglePlay(): void {
    if (playing) pausePlay();
    else startPlay();
}

function onPrev(): void {
    if (!pool.length) return;
    sfx('click');
    if (NATIVE && nativeLoaded) {
        idx = (idx - 1 + pool.length) % pool.length;
        persistPos();
        renderWord();
        nsend({ cmd: 'goto', idx: idx });
        return;
    }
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
    if (NATIVE && nativeLoaded) {
        idx = (idx + 1) % pool.length;
        persistPos();
        renderWord();
        nsend({ cmd: 'goto', idx: idx });
        return;
    }
    gen += 1;
    clearStepTimers();
    idx = (idx + 1) % pool.length;
    persistPos();
    if (playing) step();
    else renderWord();
}

/** 手势内重播(iOS 静默丢弃兜底): 点单词/释义/例句各重听自己的音 */
function replayWord(): void {
    if (!pool.length) return;
    loadAudio(audioUrl(pool[idx].au), (c) => shot(c));
}

function replayDef(): void {
    if (!pool.length || !hasDef(pool[idx])) return;
    loadAudio(defUrl(pool[idx].art), (c) => shot(c));
}

function replayEnc(): void {
    if (!pool.length) return;
    const w = pool[idx];
    if (!w.enc) return;
    loadAudio(encUrl(w.art), (c) => shot(c));
}

/** 词间进度条重绘: 轨道+已读段金色+滑钮(与定时滑块同视觉语言) */
function drawSeek(): void {
    if (!seekG) return;
    const g = seekG;
    g.clear();
    if (pool.length < 2) return;
    const kx = -260 + (idx / (pool.length - 1)) * 520;
    g.strokeColor = C.cardLine;
    g.lineWidth = 6;
    g.moveTo(-260, 0);
    g.lineTo(260, 0);
    g.stroke();
    if (idx > 0) {
        g.strokeColor = C.gold;
        g.moveTo(-260, 0);
        g.lineTo(kx, 0);
        g.stroke();
    }
    g.fillColor = C.gold;
    g.circle(kx, 0, 14);
    g.fill();
    g.strokeColor = C.card;
    g.lineWidth = 3;
    g.circle(kx, 0, 13);
    g.stroke();
}

/* ---------- 定时(微信读书式滑块, 墙钟双态一致) ---------- */

function remainSecs(): number {
    return deadline > 0 ? Math.max(0, Math.round((deadline - Date.now()) / 1000)) : 0;
}

function tick(): void {
    tickN += 1;
    // 对表(自动纠偏): 每 3s 向原生查当前词, 丢过 word 事件也会被拉回同步
    if (NATIVE && nativeLoaded && tickN % 3 === 0 && !pendingSeek) {
        nsend({ cmd: 'pos' });
    }
    if (deadline <= 0) return;
    const r = remainSecs();
    updateChip();
    if (r <= 0) stopByTimer();
}

function stopByTimer(): void {
    if (deadline <= 0) return;
    deadline = 0;
    timerMin = 0;
    saveLocal(TIMER_KEY, { min: 0 });
    if (NATIVE && nativeLoaded) nsend({ cmd: 'timer', min: 0 });
    pausePlay();
    updateChip();
    mgReport('wordbook', { phase: 'timerdone', ver: ver });
    Toast.show('朗读已定时关闭', C.goldDark);
}

function updateChip(): void {
    if (!chipLab) return;
    const r = remainSecs();
    chipLab.string = r > 0 ? '⏱ ' + mmss(r) : '⏱ 定时';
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
    deadline = min > 0 ? Date.now() + min * 60000 : 0;
    if (NATIVE && nativeLoaded) nsend({ cmd: 'timer', min: min });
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
