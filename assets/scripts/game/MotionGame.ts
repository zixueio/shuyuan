/**
 * 英语争霸 — 体感调试门页(v129, 2026-12-16)
 *
 * 用户拍板: 体感游戏入口挂在「最高关通关页」(鼓励卡 🤸 裸符号, ⚔ 槽位
 * 右侧一格, 双剑在场两符号成组居中/不在场单独落右侧), 本页为可行性验证
 * 第一片——三层调试:
 *   ①骨架叠加: 摄像头画面 + 17 关键点连线(置信度低的点红色)
 *   ②中间量 HUD: 四动作特征值/阈值/计数/相位 + fps, 真机对着真人调阈值
 *   ③事件日志: 识别/动作触发/错误 链路屏上直出 + mgReport 服务端留痕
 *
 * 链路: wx.createVKSession({track:{body:{mode:1}}}) 摄像头实时人体检测,
 * updateAnchors 每帧推 VKBodyAnchor(points 归一化 [0,1] y 向下 + confidence
 * + score); getVKFrame().getCameraBuffer(w,h) 拿 aspect-fill RGBA 帧直接
 * uploadData 进 Texture2D(CPU 上屏, 调试页 10fps 足够, 零 GL 状态污染;
 * 真机要求微信 iOS>=8.0.20/Android>=8.0.30)。识别核心在 MotionCore.ts
 * (纯逻辑零引擎依赖, 将来网页 MediaPipe 适配层同吃这个核心)。
 *
 * 入口判定 supported() 在 FlipDemo 侧先查(不支持 Toast 不进页)。
 */
import {
    Node, Label, UITransform, Graphics, Color, Sprite, SpriteFrame, Texture2D,
    game,
} from 'cc';
import { C, uiNode, label, fillRect, button } from './Theme';
import { MotionCore, KP, SKELETON_LINKS } from './MotionCore';

/** 前 17 个关键点有连线表(腾讯 23 点布局前 17 与 COCO17 同序), 17+ 画白点 */
const SKELETON_LINKED_N = 17;
import { mgReport } from '../api/mgapi';

const MG_VER_MOTION = 133;      // 与主线 MG_VER 同步 bump(埋点识别版本; 130 已被主线 v130 占用跳过)

/** VKSession.start errno 友好文案(v131; 官方 VKSession.start 错误码表) */
const VK_ERRNO: { [k: number]: string } = {
    104: '摄像头授权被拒绝',
    112: '隐私协议未声明摄像头(管理后台《用户隐私保护指引》加「摄像头」后重试)',
    1025: '隐私接口被封禁',
    1026: '小游戏隐私接口被封禁',
};

/** 摄像头帧分辨率(直接决定 uploadData 开销, 9:16 对满屏) */
const BW = 360;
const BH = 640;
/** 前置摄像头镜像(真机若见左右手反了改 true; anchor 是否已镜像待实测) */
const MIRROR = false;
/** 骨架渲染帧率上限(主循环 tick 间隔 ms) */
const TICK_MS = 90;

export class MotionGame {
    /** 入口前置判定: 设备/微信版本是否支持 v1 body 检测 */
    static supported(): boolean {
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        return !!(wxx && wxx.isVKSupport && wxx.isVKSupport('v1'));
    }

    private root: Node;
    private onExit: () => void;
    private page: Node | null = null;
    private alive = false;
    private session: any = null;
    private core = new MotionCore();
    private tex: Texture2D | null = null;
    private pts: KP[] | null = null;
    private score = -1;
    private t0 = 0;
    private frames = 0;
    private fps = 0;
    private fpsT0 = 0;
    private everDetected = false;
    // v132 排障计数: 锚点流健康度(服务端心跳+HUD 直出)
    private statAnchors = 0;
    private statRemoves = 0;
    private statBufOk = 0;
    private statBufErr = 0;
    private lastAnchorT = 0;
    private sampleSent = false;
    private lastTickBeacon = 0;
    private statFrameNull = 0;
    private lastProc = 0;
    private rafOn = false;
    private logs: string[] = [];
    private busy = false;
    // HUD 引用
    private hudLab: Label | null = null;
    private cntLab: Label | null = null;
    private logLab: Label | null = null;
    private g: Graphics | null = null;

    constructor(root: Node, onExit: () => void) {
        this.root = root;
        this.onExit = onExit;
    }

    start(): void {
        this.alive = true;
        const page = this.page = uiNode('motion');
        page.addComponent(UITransform).setContentSize(720, 1280);
        page.addChild(fillRect(720, 1280, Color.BLACK));

        // ---- ①摄像头画面(全屏 Sprite, CPU RGBA 直灌; scaleY=-1 校正 GL
        // 贴图自下而上的行序) ----
        const camHolder = uiNode('cam');
        camHolder.addComponent(UITransform).setContentSize(720, 1280);
        camHolder.setPosition(0, 0, 0);
        page.addChild(camHolder);
        this.tex = new Texture2D();
        this.tex.reset({ width: BW, height: BH });
        const sf = new SpriteFrame();
        sf.texture = this.tex;
        const sp = camHolder.addComponent(Sprite);
        sp.type = Sprite.Type.SIMPLE;
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        sp.spriteFrame = sf;
        camHolder.setScale(1, -1, 1);

        // ---- ①骨架叠加层 ----
        const skel = uiNode('skel');
        skel.addComponent(UITransform).setContentSize(720, 1280);
        skel.setPosition(0, 0, 0);
        page.addChild(skel);
        this.g = skel.addComponent(Graphics);

        // ---- 顶部标题 + 🔄 切换摄像头(v133 前置/后置, 官方 config 法) ----
        const t = label('🤸 体感调试 v' + MG_VER_MOTION, 30, C.gold, true);
        t.setPosition(-60, 610, 0);
        page.addChild(t);
        const flip = uiNode('flipcam');
        flip.addComponent(UITransform).setContentSize(64, 64);
        flip.setPosition(320, 610, 0);
        flip.addChild(label('🔄', 34, C.gold, true));
        flip.on(Node.EventType.TOUCH_END, () => this.flipCamera());
        page.addChild(flip);
        const ver = label('v' + MG_VER_MOTION, 20, C.ink2, false);
        ver.setPosition(305, -620, 0);
        page.addChild(ver);

        // ---- ②中间量 HUD(左列: 特征值/阈值) ----
        const hudBg = fillRect(300, 360, new Color(0, 0, 0, 110));
        hudBg.setPosition(-200, 400, 0);
        page.addChild(hudBg);
        const hud = label('', 21, Color.WHITE, false);
        hud.setPosition(-200, 400, 0);
        page.addChild(hud);
        this.hudLab = hud.getComponent(Label);

        // ---- ②动作计数(右列) ----
        const cntBg = fillRect(300, 250, new Color(0, 0, 0, 110));
        cntBg.setPosition(200, 475, 0);
        page.addChild(cntBg);
        const cnt = label('', 24, Color.WHITE, true);
        cnt.setPosition(200, 475, 0);
        page.addChild(cnt);
        this.cntLab = cnt.getComponent(Label);

        // ---- ③事件日志(左下, 最近 5 条) ----
        const logBg = fillRect(420, 170, new Color(0, 0, 0, 110));
        logBg.setPosition(-140, -450, 0);
        page.addChild(logBg);
        const lg = label('', 19, new Color(255, 236, 180, 255), false);
        lg.setPosition(-140, -450, 0);
        page.addChild(lg);
        this.logLab = lg.getComponent(Label);

        // ---- 返回主线 ----
        button(page, 250, 76, '⬅ 返回主线', C.btnSoft, C.ink,
            () => this.exit(), 30).setPosition(0, -590, 0);

        this.root.addChild(page);
        this.log('页面就绪, 正在开摄像头…');

        // ---- VK 会话 ----
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        if (!wxx || !wxx.createVKSession) {
            this.log('环境无 VKSession');
            return;
        }
        let gl: any = null;
        try {
            const cv: any = game.canvas;
            gl = cv && (cv.getContext('webgl2') || cv.getContext('webgl'));
        } catch (e) { /* gl 取不到走 null, getCameraBuffer 会报缺 gl */ }
        if (!gl) this.log('⚠ 主画布 GL 上下文未取到');
        try {
            // v133 照官方 body-detect demo: plane+body 双 track + version v1
            // (body 单 track 时 VKFrame 管线可能不供帧; plane 锚点用 type/points 过滤)
            this.session = wxx.createVKSession({
                track: {plane: {mode: 1}, body: {mode: 1}},
                gl,
                version: 'v1',
            });
        } catch (e: any) {
            this.log('建会话失败: ' + (e && e.message || e));
            return;
        }
        this.session.on('updateAnchors', (anchors: any[]) => this.onAnchors(anchors));
        this.session.on('removeAnchors', () => {
            this.pts = null;
            this.score = -1;
            this.statRemoves += 1;
        });
        this.session.start((errno: any) => {
            if (!this.alive) return;
            if (errno) {
                this.log('启动失败: ' + (VK_ERRNO[errno] || 'errno=' + errno));
                mgReport('motion', {phase: 'err', ver: MG_VER_MOTION, errno});
                if (errno === 104) this.addAuthRetry();   // 授权被拒→给一键去开权限
                return;
            }
            // v133 前置摄像头(官方 demo: config.cameraPosition 0=后置默认/1=前置)
            try {
                const cfg = this.session.config || {};
                cfg.cameraPosition = 1;
                this.session.config = cfg;
            } catch (e) { this.log('切前置失败, 用 🔄 按钮重试'); }
            this.log('摄像头就绪, 站远一点让全身入镜');
            this.startLoop();
        });
        let dev: any = {};
        try {
            const s = wxx.getSystemInfoSync();
            dev = {model: s.model, sys: s.system, sdk: s.SDKVersion};
        } catch (e) { /* 排障字段可缺 */ }
        mgReport('motion', {phase: 'start', ver: MG_VER_MOTION,
            vk: true, gl: !!gl, dev});
    }

    /** 入口前置判定为否时的兜底说明(FlipDemo 已 Toast, 这里只留日志路径) */
    private onAnchors(anchors: any[]): void {
        // v133 双 track 后 updateAnchors 可能混入 plane 等非人体锚点, 按
        // 「有 points 数组」过滤取第一个(VKBodyAnchor type=5 独有 points)
        let a: any = null;
        for (const x of anchors || []) {
            if (x && Array.isArray(x.points) && x.points.length) { a = x; break; }
        }
        if (!a) return;
        this.statAnchors += 1;
        this.lastAnchorT = Date.now();
        // v132 首锚点原始采样(坐标系/字段名/点布局一次性上服务器定案)
        if (!this.sampleSent) {
            this.sampleSent = true;
            try {
                mgReport('motion', {phase: 'sample', ver: MG_VER_MOTION,
                    anchor: JSON.parse(JSON.stringify(a))});
            } catch (e) { /* 采样失败不影响主链路 */ }
        }
        const ps: KP[] = [];
        const pp: any[] = a.points || [];
        const cf: number[] = a.confidence || [];
        for (let i = 0; i < pp.length; i++) {
            ps.push({x: pp[i].x, y: pp[i].y, c: cf.length > i ? (cf[i] || 0) : 1});
        }
        this.pts = ps.length ? ps : null;
        this.score = typeof a.score === 'number' ? a.score : 0;
        if (!this.everDetected) {
            this.everDetected = true;
            this.log('✅ 识别到人体(' + ps.length + ' 点), 做动作试试');
            mgReport('motion', {phase: 'detect', ver: MG_VER_MOTION, pts: ps.length});
        }
    }

    /** v133 前置/后置切换(官方 demo 同款: 改写 session.config.cameraPosition
     *  0=后置 1=前置, 会话运行中直接生效) */
    private flipCamera(): void {
        if (!this.session) return;
        try {
            const cfg = this.session.config || {};
            cfg.cameraPosition = cfg.cameraPosition === 1 ? 0 : 1;
            this.session.config = cfg;
            this.log('摄像头已切' + (cfg.cameraPosition === 1 ? '前置' : '后置'));
            mgReport('motion', {phase: 'flip', ver: MG_VER_MOTION,
                cam: cfg.cameraPosition});
        } catch (e) {
            this.log('切换失败: ' + (e && e.message || e));
        }
    }

    /** errno 104 兜底: 一键去开摄像头权限, 授权成功自动重启会话(v131) */
    private addAuthRetry(): void {
        if (!this.page || !this.page.isValid) return;
        const b = button(this.page, 320, 76, '去开摄像头权限', C.btnSoft, C.ink,
            () => {
                const wxx: any = typeof wx !== 'undefined' ? wx : null;
                if (!wxx || !wxx.openSetting) return;
                wxx.openSetting({
                    success: (s: any) => {
                        const ok = s && s.authSetting && s.authSetting['scope.camera'];
                        if (!ok) { this.log('仍未授权摄像头'); return; }
                        this.log('权限已开, 重新启动…');
                        b.destroy();
                        this.session.start((errno2: any) => {
                            if (!this.alive) return;
                            if (errno2) {
                                this.log('重启失败: '
                                    + (VK_ERRNO[errno2] || 'errno=' + errno2));
                                mgReport('motion', {phase: 'err',
                                    ver: MG_VER_MOTION, errno: errno2, retry: true});
                                return;
                            }
                            this.log('摄像头就绪, 站到镜头前');
                            this.startLoop();
                        });
                    },
                    fail: () => this.log('打开设置失败'),
                });
            }, 28);
        b.setPosition(0, -480, 0);
    }

    /** v133 循环照官方 demo 用 session.requestAnimationFrame 驱动(VK 管线
     *  的 sanctioned 泵; setInterval 会饿死相机帧), 内部节流到 ~12fps 控制
     *  CPU 上屏开销, RAF 本身每帧都要重新挂 */
    private startLoop(): void {
        if (this.rafOn) return;
        this.rafOn = true;
        this.core.onAction = (name, total) => this.log('🎯 ' + name + ' × ' + total);
        this.t0 = Date.now();
        this.fpsT0 = this.t0;
        const onFrame = () => {
            if (!this.alive) return;
            const now = Date.now();
            if (now - this.lastProc >= TICK_MS) {
                this.lastProc = now;
                this.tick(now);
            }
            if (this.session) this.session.requestAnimationFrame(onFrame);
        };
        this.session.requestAnimationFrame(onFrame);
    }

    private tick(now: number): void {
        if (!this.alive) return;
        this.busy = true;
        try {
            if (this.session && this.tex) {
                const cv: any = game.canvas;
                const fw = cv && cv.width ? cv.width : 720;
                const fh = cv && cv.height ? cv.height : 1280;
                const frame = this.session.getVKFrame(fw, fh);
                if (frame) {
                    if (frame.getCameraBuffer) {
                        try {
                            const ab = frame.getCameraBuffer(BW, BH);
                            if (ab) {
                                this.tex.uploadData(new Uint8Array(ab));
                                this.statBufOk += 1;
                            }
                        } catch (e) {
                            this.statBufErr += 1;   // 帧取数异常单独计, 不打断锚点链
                        }
                    }
                } else {
                    this.statFrameNull += 1;        // v133 VKFrame 供帧断流计数
                }
            }
            this.core.feed(now, this.pts, this.score);
            this.frames += 1;
            if (now - this.fpsT0 >= 1000) {
                this.fps = Math.round(this.frames * 1000 / (now - this.fpsT0));
                this.frames = 0;
                this.fpsT0 = now;
            }
            // v132 心跳(10s): 锚点流健康度上服务器
            if (now - this.lastTickBeacon >= 10000) {
                this.lastTickBeacon = now;
                mgReport('motion', {phase: 'tick', ver: MG_VER_MOTION,
                    a: this.statAnchors, r: this.statRemoves,
                    bo: this.statBufOk, be: this.statBufErr,
                    fn: this.statFrameNull,
                    la: this.lastAnchorT > 0 ? Math.round((now - this.lastAnchorT) / 1000) : -1,
                    fps: this.fps});
            }
            this.refreshHud(now);
            this.drawSkeleton();
        } catch (e: any) {
            this.log('帧错误: ' + (e && e.message || e));
        } finally {
            this.busy = false;
        }
    }

    private refreshHud(now: number): void {
        const h = this.core.hud;
        const th = this.core.th;
        if (this.hudLab) {
            this.hudLab.string = '人体 ' + (h.person ? '有 ' + Math.round(h.score * 100) + '%' : '无')
                + '\n举臂 ' + h.raiseVal.toFixed(2) + ' / ' + th.raise
                + '\n膝角 ' + (h.squatVal >= 0 ? Math.round(h.squatVal) + '°' : '—')
                + ' / ' + th.squatDown + '~' + th.squatUp
                + '\n跳跃 ' + h.jumpVal.toFixed(2) + ' / ' + th.jump
                + '\n挥手 ' + h.waveVal.toFixed(2) + ' / ' + th.wave
                + '\nfps ' + this.fps + ' · 锚点 ' + this.statAnchors
                + (this.lastAnchorT > 0 ? ' · ' + Math.max(0, Math.round((now - this.lastAnchorT) / 1000)) + 's 前' : '')
                + '\n帧 ' + this.statBufOk + (this.statBufErr > 0 ? ' / 误' + this.statBufErr : '')
                + ' · ' + Math.round((now - this.t0) / 1000) + 's';
        }
        if (this.cntLab) {
            this.cntLab.string = '🙌 举臂 ' + h.counts.raise
                + '\n🏋 深蹲 ' + h.counts.squat
                + '\n⬆ 跳跃 ' + h.counts.jump
                + '\n👋 挥手 ' + h.counts.wave;
        }
    }

    /** 骨架叠加: 归一化点 -> 页面坐标(y 翻转; MIRROR 控制左右) */
    private drawSkeleton(): void {
        const g = this.g;
        if (!g) return;
        g.clear();
        const ps = this.pts;
        if (!ps || ps.length < 5) return;
        const px = (p: KP): number =>
            (MIRROR ? 1 - p.x : p.x) * 720 - 360;
        const py = (p: KP): number => (0.5 - p.y) * 1280;
        g.lineWidth = 5;
        g.strokeColor = new Color(120, 220, 255, 255);
        for (const ln of SKELETON_LINKS) {
            const a = ps[ln[0]], b = ps[ln[1]];
            if (!a || !b || a.c < 0.3 || b.c < 0.3) continue;
            g.moveTo(px(a), py(a));
            g.lineTo(px(b), py(b));
            g.stroke();
        }
        g.fillColor = new Color(140, 255, 160, 255);
        for (const p of ps) {
            if (p.c < 0.3) continue;
            g.circle(px(p), py(p), 6);
            g.fill();
        }
        g.fillColor = new Color(255, 90, 80, 255);
        for (const p of ps) {
            if (p.c >= 0.3) continue;
            g.circle(px(p), py(p), 6);
            g.fill();
        }
        // v132 扩展点(17+): VK 实测 23 点布局, 先全画白点便于辨认布局
        g.fillColor = new Color(255, 255, 255, 200);
        for (let i = SKELETON_LINKED_N; i < ps.length; i++) {
            g.circle(px(ps[i]), py(ps[i]), 4);
            g.fill();
        }
    }

    private log(s: string): void {
        const t = new Date();
        const hh = ('0' + t.getMinutes()).slice(-2) + ':' + ('0' + t.getSeconds()).slice(-2);
        this.logs.push(hh + ' ' + s);
        if (this.logs.length > 5) this.logs.shift();
        if (this.logLab) this.logLab.string = this.logs.join('\n');
    }

    /** 退出: 停循环/停会话/拆页, 回调主线 */
    exit(): void {
        if (!this.alive) return;
        this.alive = false;
        this.rafOn = false;   // v133 RAF 链自断(会话销毁后不再重挂)
        const secs = this.t0 ? Math.round((Date.now() - this.t0) / 1000) : 0;
        try { if (this.session) this.session.stop(); } catch (e) { /* 忽略 */ }
        try { if (this.session) this.session.destroy(); } catch (e) { /* 忽略 */ }
        this.session = null;
        if (this.page && this.page.isValid) this.page.destroy();
        this.page = null;
        mgReport('motion', {phase: 'end', ver: MG_VER_MOTION, secs,
            c: this.core.counts});
        if (this.onExit) this.onExit();
    }
}
