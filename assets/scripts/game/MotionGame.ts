/**
 * 英语争霸 — 体感调试门页 v134(2026-12-16, 表情轮)
 *
 * 用户拍板迭代: body 轨道三版无锚点(服务器心跳 a=0/r 洪水/bo=0 帧恒空),
 * 用户「先识别表情试试+做个动画线条」——本版:
 * ①track 换 face:{mode:1}(VKFaceAnchor: 106 点+angle+origin/size 盒,
 *   type=3; base>=2.25.0), 锚点过滤仍按「有 points 数组」(防 plane 混入)
 * ②张嘴表情: 不依赖 106 点布局表, 按人脸盒下 1/4 中带(嘴区)点的纵差/
 *   盒高算 openRatio, 滞回 0.34/0.26+冷却 700ms 计数(index-free, 布局
 *   未知也稳); HUD 直出 ratio/阈值, 真机可调
 * ③动画线条: 无人时全屏金色正弦波待机动画(RAF 相位推进, 页面永远活的);
 *   有人时人脸盒四角脉冲框+106 点阵+嘴区高亮, 张嘴触发 burst
 * ④数据链诊断: 首锚点 sample 采原始 JSON(布局/坐标系/angle 语义定案);
 *   首帧 fkeys 采样 frame 键名; 首次 tex 采样 getCameraTexture(gl) 键名
 *   (bo=0 的替代数据链探查); start beacon 带 wxVer(微信版本); cameraPosition
 *   写后回读 beacon(phase:cam)——config 写入是否生效直接可见
 * ⑤心跳/errno 文案/104 授权重试/🔄 前后置切换全保留
 *
 * 入口判定 supported() 在 FlipDemo 侧先查(不支持 Toast 不进页)。
 */
import {
    Node, Label, UITransform, Graphics, Color, Sprite, SpriteFrame, Texture2D,
    game, Vec3,
} from 'cc';
import { C, uiNode, label, fillRect, button, burst } from './Theme';
import { KP } from './MotionCore';
import { mgReport } from '../api/mgapi';

const MG_VER_MOTION = 135;      // 与主线 MG_VER 同步 bump(埋点识别版本; 130 已被主线 v130 占用跳过)

/** 摄像头帧分辨率(直接决定 uploadData 开销, 9:16 对满屏) */
const BW = 360;
const BH = 640;
/** 前置摄像头镜像(真机若见左右手反了改 true; anchor 是否已镜像待实测) */
const MIRROR = false;
/** 处理节流(ms), VK 相机 30fps 上限, CPU 上屏 12fps 足够 */
const TICK_MS = 80;
/** 张嘴滞回阈值(嘴区纵差/人脸盒高) */
const TH_MOUTH_OPEN = 0.34;
const TH_MOUTH_CLOSE = 0.26;
const COOLDOWN_MS = 700;

/** VKSession.start errno 友好文案(v131; 官方 VKSession.start 错误码表) */
const VK_ERRNO: { [k: number]: string } = {
    104: '摄像头授权被拒绝',
    112: '隐私协议未声明摄像头(管理后台《用户隐私保护指引》加「摄像头」后重试)',
    1025: '隐私接口被封禁',
    1026: '小游戏隐私接口被封禁',
};

export class MotionGame {
    /** 入口前置判定: 设备/微信版本是否支持 v1 face 检测 */
    static supported(): boolean {
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        return !!(wxx && wxx.isVKSupport && wxx.isVKSupport('v1'));
    }

    private root: Node;
    private onExit: () => void;
    private page: Node | null = null;
    private alive = false;
    private session: any = null;
    private tex: Texture2D | null = null;
    private pts: KP[] | null = null;
    private score = -1;
    private box: { ox: number; oy: number; sw: number; sh: number } | null = null;
    private angle: number[] = [];
    private t0 = 0;
    private frames = 0;
    private fps = 0;
    private fpsT0 = 0;
    private everDetected = false;
    private logs: string[] = [];
    private busy = false;
    // v132 排障计数
    private statAnchors = 0;
    private statRemoves = 0;
    private statBufOk = 0;
    private statBufErr = 0;
    private statFrameNull = 0;
    private lastAnchorT = 0;
    private sampleSent = false;
    private fkeysSent = false;
    private texSent = false;
    private lastTickBeacon = 0;
    private lastProc = 0;
    private rafOn = false;
    // v134 表情状态
    private mouthRatio = -1;
    private mouthPhase = 0;         // 0=闭合 1=张开
    private mouthCount = 0;
    private mouthCd = 0;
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

        // ---- 摄像头画面(全屏 Sprite; v134 数据链未通时保持黑底, 锚点/盒
        // 本身就是瞄准反馈; 通了即为预览) ----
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
        camHolder.setScale(1, -1, 1);   // 校正 GL 贴图自下而上行序

        // ---- 叠加层(骨架/人脸/待机动画, RAF 每帧重画) ----
        const skel = uiNode('skel');
        skel.addComponent(UITransform).setContentSize(720, 1280);
        skel.setPosition(0, 0, 0);
        page.addChild(skel);
        this.g = skel.addComponent(Graphics);

        // ---- 顶部标题 + 🔄 切换摄像头 ----
        const t = label('🤸 表情调试 v' + MG_VER_MOTION, 30, C.gold, true);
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

        // ---- ②中间量 HUD(左列) ----
        const hudBg = fillRect(330, 330, new Color(0, 0, 0, 110));
        hudBg.setPosition(-190, 420, 0);
        page.addChild(hudBg);
        const hud = label('', 21, Color.WHITE, false);
        hud.setPosition(-190, 420, 0);
        page.addChild(hud);
        this.hudLab = hud.getComponent(Label);

        // ---- 计数(右列) ----
        const cntBg = fillRect(230, 170, new Color(0, 0, 0, 110));
        cntBg.setPosition(240, 500, 0);
        page.addChild(cntBg);
        const cnt = label('', 24, Color.WHITE, true);
        cnt.setPosition(240, 500, 0);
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

        // ---- 系统相机自检(v135 用户要求: 直接显示拍到的人像证明摄像头正常) ----
        button(page, 250, 76, '📸 相机自检', C.btnSoft, C.ink,
            () => this.sysCamTest(), 28).setPosition(-170, -590, 0);

        // ---- 返回主线 ----
        button(page, 250, 76, '⬅ 返回主线', C.btnSoft, C.ink,
            () => this.exit(), 30).setPosition(170, -590, 0);

        this.root.addChild(page);
        this.log('页面就绪, 正在开摄像头…');

        // ---- VK 会话(v133 官方 demo 同款: plane+检测双 track + version v1) ----
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        if (!wxx || !wxx.createVKSession) {
            this.log('环境无 VKSession');
            return;
        }
        // ---- GL 上下文选择(v135 根因修复): iOS 微信 VKSession 内部调
        // gl.createYUVTexture(微信私有扩展, 标准 WebGL 没有)——v134 tex 采样
        // 实证 Cocos 主画布上下文没有该扩展=VK 相机管线初始化失败(帧对象
        // 空壳/识别永空/画面黑)。改用离屏 wx 画布的 webgl1(微信扩展所在),
        // 按「有 createYUVTexture」探测三路候选并 beacon 来源 ----
        const picked = this.pickGL(wxx);
        const gl = picked.gl;
        this.log(picked.src === 'offscreen' ? 'GL=离屏画布(有微信扩展)'
            : picked.src === 'screen' ? 'GL=主画布(有微信扩展)'
            : picked.src === 'offscreen-noext' ? 'GL=离屏(无扩展, 兜底)'
            : '⚠ 无可用 GL 上下文');
        mgReport('motion', {phase: 'gl', ver: MG_VER_MOTION,
            src: picked.src, hasYUV: !!(gl && gl.createYUVTexture)});
        try {
            this.session = wxx.createVKSession({
                track: {plane: {mode: 1}, face: {mode: 1}},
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
            this.box = null;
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
            // 前置摄像头(官方 demo: config.cameraPosition 0=后置默认/1=前置)
            let camPos = -1;
            let cfgType = 'none';
            try {
                cfgType = typeof this.session.config;
                const cfg = this.session.config || {};
                cfg.cameraPosition = 1;
                this.session.config = cfg;
                camPos = this.session.config && this.session.config.cameraPosition;
            } catch (e) { this.log('切前置失败, 用 🔄 按钮重试'); }
            this.log('摄像头就绪, 正脸对准镜头');
            mgReport('motion', {phase: 'cam', ver: MG_VER_MOTION,
                cfgType, pos: camPos});
            this.startLoop();
        });
        let dev: any = {};
        try {
            const s = wxx.getSystemInfoSync();
            dev = {model: s.model, sys: s.system, sdk: s.SDKVersion,
                wxVer: s.version};
        } catch (e) { /* 排障字段可缺 */ }
        mgReport('motion', {phase: 'start', ver: MG_VER_MOTION,
            vk: true, gl: !!gl, dev});
    }

    private onAnchors(anchors: any[]): void {
        // 双 track 下 updateAnchors 可能混入 plane 等锚点, 按「有 points」过滤
        let a: any = null;
        for (const x of anchors || []) {
            if (x && Array.isArray(x.points) && x.points.length) { a = x; break; }
        }
        if (!a) return;
        this.statAnchors += 1;
        this.lastAnchorT = Date.now();
        // 首锚点原始采样(106 点布局/坐标系/angle 语义一次上服务器定案)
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
        if (a.origin && a.size) {
            this.box = {ox: a.origin.x || 0, oy: a.origin.y || 0,
                sw: a.size.width || 0, sh: a.size.height || 0};
        }
        this.angle = Array.isArray(a.angle) ? a.angle : [];
        if (!this.everDetected) {
            this.everDetected = true;
            this.log('✅ 识别到人脸(' + ps.length + ' 点), 张嘴试试');
            mgReport('motion', {phase: 'detect', ver: MG_VER_MOTION, pts: ps.length});
        }
    }

    /** v133 官方 demo 同款: session.requestAnimationFrame 链驱动, 节流 ~12fps */
    private startLoop(): void {
        if (this.rafOn) return;
        this.rafOn = true;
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
                    // 首帧键名采样(frame 对象到底有什么)
                    if (!this.fkeysSent) {
                        this.fkeysSent = true;
                        try {
                            mgReport('motion', {phase: 'fkeys', ver: MG_VER_MOTION,
                                keys: Object.keys(frame)});
                        } catch (e) { /* 忽略 */ }
                    }
                    // 首次纹理键名采样(getCameraBuffer 恒空的替代链探查)
                    if (!this.texSent) {
                        this.texSent = true;
                        try {
                            const texs = frame.getCameraTexture
                                ? frame.getCameraTexture(this.getGL()) : null;
                            mgReport('motion', {phase: 'tex', ver: MG_VER_MOTION,
                                keys: texs ? Object.keys(texs) : null,
                                hasFn: !!frame.getCameraBuffer});
                        } catch (e: any) {
                            mgReport('motion', {phase: 'tex', ver: MG_VER_MOTION,
                                err: String(e && e.message || e)});
                        }
                    }
                    if (frame.getCameraBuffer) {
                        try {
                            const ab = frame.getCameraBuffer(BW, BH);
                            if (ab) {
                                this.tex.uploadData(new Uint8Array(ab));
                                this.statBufOk += 1;
                            }
                        } catch (e) {
                            this.statBufErr += 1;
                        }
                    }
                } else {
                    this.statFrameNull += 1;
                }
            }
            this.feedFace(now);
            this.frames += 1;
            if (now - this.fpsT0 >= 1000) {
                this.fps = Math.round(this.frames * 1000 / (now - this.fpsT0));
                this.frames = 0;
                this.fpsT0 = now;
            }
            // 心跳(10s): 锚点流健康度上服务器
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
            this.drawScene(now);
        } catch (e: any) {
            this.log('帧错误: ' + (e && e.message || e));
        } finally {
            this.busy = false;
        }
    }

    private getGL(): any {
        try {
            const cv: any = game.canvas;
            return cv && (cv.getContext('webgl2') || cv.getContext('webgl'));
        } catch (e) { return null; }
    }

    /** 张嘴表情: 嘴区(盒下 1/4 中带)点纵差/盒高, 滞回+冷却, 零布局依赖 */
    private feedFace(now: number): void {
        const ps = this.pts;
        const box = this.box;
        this.mouthRatio = -1;
        if (!ps || !box || ps.length < 90 || box.sh <= 0) return;
        const mx0 = box.ox + box.sw * 0.25;
        const mx1 = box.ox + box.sw * 0.75;
        const my0 = box.oy + box.sh * 0.55;
        const my1 = box.oy + box.sh * 0.95;
        let minY = 2;
        let maxY = -1;
        let cnt = 0;
        let cx = 0;
        let cy = 0;
        for (const p of ps) {
            if (p.x >= mx0 && p.x <= mx1 && p.y >= my0 && p.y <= my1) {
                cnt += 1;
                if (p.y < minY) minY = p.y;
                if (p.y > maxY) maxY = p.y;
                cx += p.x;
                cy += p.y;
            }
        }
        if (cnt < 6 || maxY <= minY) return;
        this.mouthRatio = (maxY - minY) / box.sh;
        if (this.mouthPhase === 0 && this.mouthRatio > TH_MOUTH_OPEN) {
            this.mouthPhase = 1;
            if (now - this.mouthCd > COOLDOWN_MS) {
                this.mouthCount += 1;
                this.mouthCd = now;
                this.log('😮 张嘴 × ' + this.mouthCount);
                mgReport('motion', {phase: 'act', ver: MG_VER_MOTION,
                    act: 'mouth', n: this.mouthCount});
                try {
                    if (this.page && this.page.isValid) {
                        burst(this.page, new Vec3(
                            (MIRROR ? 1 - cx / cnt : cx / cnt) * 720 - 360,
                            (0.5 - cy / cnt) * 1280, 0), [C.gold, C.en], 14);
                    }
                } catch (e) { /* 特效失败不主链路 */ }
            }
        } else if (this.mouthPhase === 1 && this.mouthRatio < TH_MOUTH_CLOSE) {
            this.mouthPhase = 0;   // 闭合=重新武装
        }
    }

    private refreshHud(now: number): void {
        if (this.hudLab) {
            const has = !!this.pts;
            this.hudLab.string = '人脸 ' + (has ? '有 ' + Math.round(this.score * 100) + '%' : '无')
                + '\n张嘴 ' + (this.mouthRatio >= 0 ? this.mouthRatio.toFixed(2) : '—')
                + ' / ' + TH_MOUTH_OPEN + '~' + TH_MOUTH_CLOSE
                + '\n角度 ' + (this.angle.length ? this.angle.map(a => Math.round(a)).join(' ') : '—')
                + '\n锚点 ' + this.statAnchors
                + (this.lastAnchorT > 0 ? ' · ' + Math.max(0, Math.round((now - this.lastAnchorT) / 1000)) + 's 前' : '')
                + '\n帧 ok' + this.statBufOk + (this.statBufErr > 0 ? ' 误' + this.statBufErr : '')
                + ' 断' + this.statFrameNull
                + '\nfps ' + this.fps + ' · ' + Math.round((now - this.t0) / 1000) + 's';
        }
        if (this.cntLab) {
            this.cntLab.string = '😮 张嘴 ' + this.mouthCount;
        }
    }

    /** 绘制: 无人=金色正弦波待机动画; 有人=人脸盒四角脉冲框+点阵+嘴区高亮 */
    private drawScene(now: number): void {
        const g = this.g;
        if (!g) return;
        g.clear();
        const ps = this.pts;
        if (!ps || ps.length < 6) {
            this.drawIdle(g, now);
            return;
        }
        const px = (x: number): number => (MIRROR ? 1 - x : x) * 720 - 360;
        const py = (y: number): number => (0.5 - y) * 1280;
        // 人脸盒(呼吸感四角框)
        const box = this.box;
        if (box) {
            const pul = 1 + Math.sin(now / 240) * 0.04;
            const x0 = px(box.ox) - 8, x1 = px(box.ox + box.sw) + 8;
            const y0 = py(box.oy + box.sh) - 8, y1 = py(box.oy) + 8;
            const cxm = (x0 + x1) / 2, cym = (y0 + y1) / 2;
            const hw = Math.min(46, (x1 - x0) * 0.18 * pul);
            const hh = Math.min(46, (y1 - y0) * 0.18 * pul);
            g.lineWidth = 5;
            g.strokeColor = C.gold;
            const L = (ax: number, ay: number, dx: number, dy: number): void => {
                g.moveTo(ax, ay);
                g.lineTo(ax + dx, ay);
                g.moveTo(ax, ay);
                g.lineTo(ax, ay + dy);
                g.stroke();
            };
            L(x0, y1, hw, hh); L(x1, y1, -hw, hh);
            L(x0, y0, hw, -hh); L(x1, y0, -hw, -hh);
            // 嘴区高亮框(张嘴时变金)
            const mx0 = px(box.ox + box.sw * 0.25), mx1 = px(box.ox + box.sw * 0.75);
            const my0 = py(box.oy + box.sh * 0.95), my1 = py(box.oy + box.sh * 0.55);
            g.lineWidth = 2;
            g.strokeColor = this.mouthPhase === 1 ? C.gold : new Color(255, 255, 255, 70);
            g.moveTo(mx0, my0); g.lineTo(mx1, my0);
            g.lineTo(mx1, my1); g.lineTo(mx0, my1);
            g.lineTo(mx0, my0);
            g.stroke();
            void cxm; void cym;
        }
        // 点阵(置信低=红)
        g.fillColor = new Color(120, 220, 255, 255);
        for (const p of ps) {
            if (p.c < 0.3) continue;
            g.circle(px(p.x), py(p.y), 3.5);
            g.fill();
        }
        g.fillColor = new Color(255, 90, 80, 255);
        for (const p of ps) {
            if (p.c >= 0.3) continue;
            g.circle(px(p.x), py(p.y), 3.5);
            g.fill();
        }
    }

    /** 待机动画: 全屏三条流动正弦波(页面活性的直接证明) */
    private drawIdle(g: Graphics, now: number): void {
        const colors = [C.gold, new Color(120, 220, 255, 200), new Color(255, 140, 100, 160)];
        for (let k = 0; k < 3; k++) {
            g.lineWidth = 4 - k;
            g.strokeColor = colors[k];
            const amp = 46 - k * 12;
            const yBase = 60 + k * 130;
            const ph = now / (700 + k * 260);
            for (let x = -330; x <= 330; x += 14) {
                const t = x / 330;
                const y = yBase + Math.sin(t * Math.PI * 2.2 + ph) * amp * (0.55 + 0.45 * Math.cos(t * Math.PI));
                if (x === -330) g.moveTo(x, y);
                else g.lineTo(x, y);
            }
            g.stroke();
        }
    }

    /** v135 GL 三路探测: 离屏 wx 画布 webgl1(微信 YUV 扩展所在)优先,
     *  主画布次之, 离屏无扩展兜底——按 createYUVTexture 存在性判定 */
    private pickGL(wxx: any): { gl: any; src: string } {
        try {
            const oc = wxx.createCanvas();
            const g1 = oc.getContext('webgl') || oc.getContext('experimental-webgl');
            if (g1 && typeof g1.createYUVTexture === 'function') {
                return {gl: g1, src: 'offscreen'};
            }
        } catch (e) { /* 离屏失败走下一路 */ }
        try {
            const cv: any = game.canvas;
            const g2 = cv && (cv.getContext('webgl') || cv.getContext('webgl2'));
            if (g2 && typeof g2.createYUVTexture === 'function') {
                return {gl: g2, src: 'screen'};
            }
        } catch (e) { /* 主画布无扩展走下一路 */ }
        try {
            const oc = wxx.createCanvas();
            const g3 = oc.getContext('webgl') || oc.getContext('experimental-webgl');
            if (g3) return {gl: g3, src: 'offscreen-noext'};
        } catch (e) { /* 全空 */ }
        return {gl: null, src: 'none'};
    }

    /** v135 系统相机自检: 调微信拍照(完全绕开 VK), 拍到即上屏——硬件/
     *  权限是否正常一眼可见; 权限状态同步 log+beacon */
    private sysCamTest(): void {
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        if (!wxx) return;
        wxx.getSetting({
            success: (s: any) => {
                const cam = s && s.authSetting ? s.authSetting['scope.camera'] : undefined;
                this.log('权限: ' + (cam === true ? '已授权' : cam === false ? '被拒绝!' : '未询问'));
                mgReport('motion', {phase: 'auth', ver: MG_VER_MOTION, cam});
                if (cam === false) this.addAuthRetry();
            },
        });
        wxx.chooseImage({
            count: 1,
            sourceType: ['camera'],
            sizeType: ['compressed'],
            success: (res: any) => {
                const p = res && res.tempFilePaths && res.tempFilePaths[0];
                if (!p) { this.log('未返回照片路径'); return; }
                this.log('📸 系统相机拍照成功, 上屏中…');
                mgReport('motion', {phase: 'syscam', ver: MG_VER_MOTION, ok: true});
                const img = wxx.createImage();
                img.onload = () => {
                    try {
                        const c2 = wxx.createCanvas();
                        c2.width = BW;
                        c2.height = BH;
                        const ctx2 = c2.getContext('2d');
                        ctx2.drawImage(img, 0, 0, BW, BH);
                        const data = ctx2.getImageData(0, 0, BW, BH);
                        if (this.tex) this.tex.uploadData(new Uint8Array(data.data));
                        this.log('✅ 照片已上屏=摄像头硬件/权限正常, 问题在 VK 链');
                    } catch (e: any) {
                        this.log('照片上屏失败: ' + (e && e.message || e));
                    }
                };
                img.onerror = () => this.log('照片加载失败');
                img.src = p;
            },
            fail: (e: any) => {
                this.log('系统相机打不开: ' + (e && e.errMsg || ''));
                mgReport('motion', {phase: 'syscam', ver: MG_VER_MOTION,
                    ok: false, err: e && e.errMsg});
            },
        });
    }

    /** v133 前置/后置切换(官方 demo 同款) */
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
                            this.log('摄像头就绪, 正脸对准镜头');
                            this.startLoop();
                        });
                    },
                    fail: () => this.log('打开设置失败'),
                });
            }, 28);
        b.setPosition(170, -480, 0);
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
        this.rafOn = false;
        const secs = this.t0 ? Math.round((Date.now() - this.t0) / 1000) : 0;
        try { if (this.session) this.session.stop(); } catch (e) { /* 忽略 */ }
        try { if (this.session) this.session.destroy(); } catch (e) { /* 忽略 */ }
        this.session = null;
        if (this.page && this.page.isValid) this.page.destroy();
        this.page = null;
        mgReport('motion', {phase: 'end', ver: MG_VER_MOTION, secs,
            c: {mouth: this.mouthCount}});
        if (this.onExit) this.onExit();
    }
}
