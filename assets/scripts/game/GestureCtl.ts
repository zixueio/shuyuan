/** v162(2026-12-19): H5 体感动作识别(iOS App WKWebView + Mac/PC 浏览器, 微信端零影响)。
 * 本文件零 'cc' 依赖(纯 DOM/浏览器 API), 与 FlipDemo 只经 start/stop/setRotated/
 * sink 回调四条线交互; 判定逻辑逐行移植 ruci gesture_keys/pose_keys.py detect_action
 * (同阈值/同优先级/同去抖冷却), 动作→数字键映射与 Windows 版完全一致:
 *     左臂举过肩=4  双臂上举=5  右臂举过肩=6
 *     抬左脚=1  双手合十=2  抬右脚=3
 * 触发规则: 同一动作连续 HOLD_FRAMES 帧 → 发一次键 → 冷却 COOLDOWN_S;
 * 触发后该动作需离开(换动作/无动作)才能再次触发。原始帧推理(左右标签=真人
 * 左右), 镜像只做在显示层(照镜子观感), 与 Windows 版同款。
 * 推理引擎: @mediapipe/tasks-vision PoseLandmarker(lite, float16), wasm+模型
 * 从 gesture/ 目录同源加载(build/web-mobile/gesture/ → 服务器 /app/gesture/
 * 与 iOS App 内置包 Game/gesture/ 同一份, 零 CORS 零外网依赖); 画面纯本地
 * 处理零上传。
 * 横屏左侧实时画面: DOM 覆盖层(v156 同步码输入行先例), 镜像视频+骨架点+
 * 动作名/进度条/触发闪烁, pointer-events:none 不挡游戏触摸; iOS 旋转横屏
 * (root -90°)下整体 CSS rotate(90deg) 钉页面底缘=玩家视角左缘(内容顶边朝
 * 屏幕右, CSS 顺时针 90° 与游戏旋转同向, 竖版视频转进盒子即正立)。
 * ⚠️ 与 v143 uib skip:rotated 的区别: 那是微信原生按钮坐标换算不含旋转,
 * DOM 层自控 CSS 变换无此限制。
 */
import { mgReport } from '../api/mgapi';

/** MediaPipe 归一化关键点(33 点, x/y ∈ [0,1] 原始帧坐标, y 向下) */
export interface Landmark {
    x: number;
    y: number;
    visibility?: number;
}

/** 动作 id('1'~'6') -> 数字键(与 pose_keys.py MAPPING 一字不差) */
export const GEST_MAPPING: Record<string, number> = {
    '1': 4, '2': 6, '3': 5,
    '4': 1, '5': 3, '6': 2,
};

/** 动作中文名(覆盖层显示用) */
const ACTION_CN: Record<string, string> = {
    '1': '左臂→4', '2': '右臂→6', '3': '双臂→5',
    '4': '左脚→1', '5': '右脚→3', '6': '合十→2',
};

// ---- 判定阈值(= pose_keys.py 配置区原值) ----
const HOLD_FRAMES = 4;       // 去抖: 同一动作连续 N 帧才触发
const COOLDOWN_S = 1.2;      // 触发后冷却秒
const RAISE_MARGIN = 0.04;   // 手腕比肩膀高这么多(归一化)才算举起
const NEUTRAL_BUF = 0.06;    // 单臂动作另一手须低于肩这么多=「明确放下」
const PALM_X_MAX = 0.12;     // 双手合十: 两腕横向收拢距离
const FOOT_DELTA = 0.10;     // 抬脚: 两脚踝高度差阈值
const MIN_VIS = 0.5;         // 相关关键点最低 visibility

const vis = (p: Landmark): number =>
    typeof p.visibility === 'number' ? p.visibility : 1;

/** 33 关键点 -> 动作 id 或 null(= pose_keys.py detect_action 逐行移植:
 *  优先级 手臂三态 > 合十 > 抬脚, 与 Windows 版一致)。 */
export function detectPoseAction(lm: Landmark[] | null): string | null {
    if (!lm || lm.length < 33) return null;
    const ls = lm[11], rs = lm[12];     // 肩
    const lw = lm[15], rw = lm[16];     // 腕
    const lhip = lm[23], rhip = lm[24];
    const la = lm[27], ra = lm[28];     // 脚踝
    const arms_ok = Math.min(vis(ls), vis(rs), vis(lw), vis(rw)) >= MIN_VIS;
    if (arms_ok) {
        const up_l = lw.y < ls.y - RAISE_MARGIN;
        const up_r = rw.y < rs.y - RAISE_MARGIN;
        const down_l = lw.y > ls.y + NEUTRAL_BUF;
        const down_r = rw.y > rs.y + NEUTRAL_BUF;
        if (up_l && up_r) return '3';
        if (up_l && down_r) return '1';
        if (up_r && down_l) return '2';
    }
    const palms_ok = arms_ok
        && Math.min(vis(lhip), vis(rhip)) >= MIN_VIS;
    if (palms_ok) {
        const hip_y = (lhip.y + rhip.y) / 2;
        const in_zone = (ls.y + 0.04 < lw.y && lw.y < hip_y - 0.10
            && rs.y + 0.04 < rw.y && rw.y < hip_y - 0.10);
        const converged = Math.abs(lw.x - rw.x) < PALM_X_MAX;
        if (in_zone && converged) return '6';
    }
    const feet_ok = Math.min(vis(la), vis(ra)) >= MIN_VIS;
    if (feet_ok) {
        if (ra.y - la.y > FOOT_DELTA) return '4';
        if (la.y - ra.y > FOOT_DELTA) return '5';
    }
    return null;
}

/** 骨架连线(关键点对, 展示用主干链) */
const BONES: Array<[number, number]> = [
    [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
    [11, 23], [12, 24], [23, 24],
    [23, 25], [25, 27], [24, 26], [26, 28],
    [27, 31], [28, 32],
];

/** 动态 import 逃过 Cocos/esbuild 静态打包(wasm 加载器要求运行时 URL) */
const dynImport = new Function('u', 'return import(u)');

/** 覆盖层摆位模式: portrait=竖屏(左侧字幕下方窄条) / land=PC 宽窗横屏
 *  (左缘浮动窗) / rotated=手机旋转横屏(玩家视角左缘, page 顶带)。 */
export type GestMode = 'portrait' | 'land' | 'rotated';

/** H5 体感控制器(单例): 前置摄像头 + PoseLandmarker + 判定状态机 +
 * 左侧实时画面。微信端不要调用(supported() 为 false)。 */
export class GestureCtl {
    private static inst: GestureCtl | null = null;
    static get(): GestureCtl {
        if (!GestureCtl.inst) GestureCtl.inst = new GestureCtl();
        return GestureCtl.inst;
    }

    /** H5 前验: 微信小游戏端无 navigator.mediaDevices, 直接判不支持 */
    static supported(): boolean {
        return typeof wx === 'undefined'
            && typeof navigator !== 'undefined'
            && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    }

    /** v166 视频朝向按模式定案(真机 A/B 实证): 竖屏 θ=0 纯镜像直立
     *  (v165 验收); 旋转横屏 θ=90 镜像+90°直立(v164 横屏无方向投诉=
     *  隐性验收, v165 统一纯镜像后横屏破功用户即报「向左转 90°」——
     *  盒子 rotate(90deg) 会把盒内朝向一并转走, 两模式必须差 90°)。
     *  PC 宽窗盒无旋转=纯镜像。 */
    static videoTransform(mode: GestMode): string {
        return mode === 'rotated'
            ? 'scaleX(-1) rotate(90deg)'
            : 'scaleX(-1)';
    }

    running = false;
    private sink: ((digit: number) => void) | null = null;
    private mode: GestMode = 'portrait';
    private video: HTMLVideoElement | null = null;
    private box: HTMLDivElement | null = null;
    private canvas: HTMLCanvasElement | null = null;
    private stName: HTMLDivElement | null = null;
    private stBar: HTMLDivElement | null = null;
    private stFps: HTMLDivElement | null = null;
    private landmarker: any = null;
    private stream: MediaStream | null = null;
    private raf = 0;
    private lastT = -1;
    private frames = 0;
    private fpsT = 0;
    // 去抖/冷却状态机(= pose_keys.py 主循环变量)
    private stableId: string | null = null;
    private stableN = 0;
    private lastSent: string | null = null;
    private cooldownUntil = 0;
    private flashUntil = 0;
    private flashKey = 0;
    private snapDone = false;

    /** 启动: 授权摄像头 -> 加载模型 -> 建 DOM -> 跑识别循环。
     *  失败抛错由调用方 Toast(授权拒绝/模型缺失等, gest err 埋点带原因)。 */
    async start(sink: (digit: number) => void, mode: GestMode): Promise<void> {
        if (this.running) return;
        if (!GestureCtl.supported()) throw new Error('此设备不支持摄像头识别');
        this.sink = sink;
        this.mode = mode;
        const base = this.assetBase();
        mgReport('gest', {ev: 'start', base: base, mode: mode,
            tr: GestureCtl.videoTransform(mode)});
        this.stream = await navigator.mediaDevices.getUserMedia({
            video: {facingMode: 'user', width: {ideal: 640}, height: {ideal: 480}},
            audio: false,
        });
        this.buildDom();
        this.video!.srcObject = this.stream;
        await this.video!.play();
        const vision: any = await dynImport(base + '/vision_bundle.mjs');
        const fileset = await vision.FilesetResolver.forVisionTasks(base);
        const mk = (delegate: string) => vision.PoseLandmarker.createFromOptions(
            fileset, {
                baseOptions: {
                    modelAssetPath: base + '/pose_landmarker_lite.task',
                    delegate: delegate,
                },
                runningMode: 'VIDEO',
                numPoses: 1,
                minPoseDetectionConfidence: 0.6,
                minPoseTrackingConfidence: 0.6,
            });
        try {
            this.landmarker = await mk('GPU');
        } catch (e) {
            mgReport('gest', {ev: 'gpu_fallback'});
            this.landmarker = await mk('CPU');
        }
        this.running = true;
        this.stableId = null;
        this.stableN = 0;
        this.lastSent = null;
        this.cooldownUntil = 0;
        this.frames = 0;
        this.fpsT = performance.now();
        this.lastT = -1;
        this.snapDone = false;
        this.loop();
        mgReport('gest', {ev: 'ready'});
    }

    stop(): void {
        if (this.raf) { cancelAnimationFrame(this.raf); this.raf = 0; }
        if (this.landmarker) { try { this.landmarker.close(); } catch (e) { /* 忽略 */ } this.landmarker = null; }
        if (this.stream) {
            for (const t of this.stream.getTracks()) t.stop();
            this.stream = null;
        }
        if (this.box && this.box.parentNode) this.box.parentNode.removeChild(this.box);
        this.box = null;
        this.video = null;
        this.canvas = null;
        this.running = false;
        this.sink = null;
    }

    /** 布局切换(↻ 横竖屏/转屏后调): 按模式重排覆盖层 */
    setMode(mode: GestMode): void {
        this.mode = mode;
        if (this.box) this.placeBox();
    }

    /** 素材基址: 浏览器走 /app/gesture/, App 内置 LocalServer 根路径走
     *  /gesture/; 其余(本地调试页等)按 /app/ 前缀兜底判断。 */
    private assetBase(): string {
        const p = location.pathname;
        return (p === '/app' || p.indexOf('/app/') === 0)
            ? '/app/gesture' : '/gesture';
    }

    /** 建覆盖层 DOM: box(视频+骨架 canvas+状态) pointer-events:none */
    private buildDom(): void {
        const doc = document;
        const box = doc.createElement('div');
        box.style.cssText = 'position:fixed;z-index:2147483000;overflow:hidden;'
            + 'background:#1b1b1b;border-radius:12px;pointer-events:none;'
            + 'box-shadow:0 4px 16px rgba(0,0,0,.35);';
        const video = doc.createElement('video') as HTMLVideoElement;
        video.setAttribute('muted', 'muted');
        video.setAttribute('playsinline', 'playsinline');
        // 镜像显示=照镜子(与 Windows 版同款); 旋转横屏追加 90°(模式差,
        // 见 videoTransform 注释)
        video.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;'
            + 'object-fit:cover;transform:' + GestureCtl.videoTransform(this.mode) + ';';
        const cv = doc.createElement('canvas') as HTMLCanvasElement;
        cv.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;';
        const st = doc.createElement('div');
        st.style.cssText = 'position:absolute;left:8px;top:6px;right:8px;'
            + 'font:600 13px/18px sans-serif;color:#c8c8c8;white-space:nowrap;'
            + 'text-shadow:0 1px 2px rgba(0,0,0,.8);';
        const bar = doc.createElement('div');
        bar.style.cssText = 'position:absolute;left:8px;top:26px;width:0;height:5px;'
            + 'background:#ffc84d;border-radius:3px;';
        const fps = doc.createElement('div');
        fps.style.cssText = 'position:absolute;left:8px;bottom:4px;'
            + 'font:500 11px/14px sans-serif;color:#ffe680;'
            + 'text-shadow:0 1px 2px rgba(0,0,0,.8);';
        box.appendChild(video);
        box.appendChild(cv);
        box.appendChild(st);
        box.appendChild(bar);
        box.appendChild(fps);
        doc.body.appendChild(box);
        this.box = box;
        this.video = video;
        this.canvas = cv;
        this.stName = st;
        this.stBar = bar;
        this.stFps = fps;
        this.placeBox();
    }

    /** 摆位(v167 竖长盒角落化, 用户「视频得是竖屏的不能变, 竖屏模式放到
     *  右上角, 横屏模式放到左上角」——竖长优先+角落化避让, 遮挡关系旋转
     *  不变按 page 坐标避让): 竖屏=右上角 122x196(右贴边 14, top:14——
     *  该角仅字幕长尾可能伸入 x≤342 区, 盒左缘=innerWidth-136≈266 避开
     *  常规字幕文本宽, 卡阵 y≥287 盒 y≤210 零接触); 旋转横屏=玩家视角
     *  左上角 95x240(盒 rotate(90deg) 落 page px∈[left-240,left] py∈
     *  [125,220]: 上让关卡信息 py≤120 下让开卡阵 py≥225, left=innerWidth
     *  -20 右贴边; viewer 左上=page px 大 py 小段); PC 宽窗=左缘浮动窗
     *  维持 240x180。 */
    private placeBox(): void {
        if (!this.box) return;
        const base = 'position:fixed;z-index:2147483000;overflow:hidden;'
            + 'background:#1b1b1b;border-radius:12px;pointer-events:none;'
            + 'box-shadow:0 4px 16px rgba(0,0,0,.35);';
        if (this.mode === 'rotated') {
            const left = Math.max(300, window.innerWidth - 20);
            this.box.style.cssText = base
                + 'left:' + left + 'px;top:125px;width:95px;height:240px;'
                + 'transform:rotate(90deg);transform-origin:0 0;';
        } else if (this.mode === 'portrait') {
            const left = Math.max(150, window.innerWidth - 136);
            this.box.style.cssText = base
                + 'left:' + left + 'px;top:14px;width:122px;height:196px;';
        } else {
            this.box.style.cssText = base
                + 'left:14px;top:110px;width:240px;height:180px;';
        }
    }

    /** 识别主循环(RAF): 取帧推理 -> 判定状态机 -> 骨架/状态上屏 */
    private loop = (): void => {
        if (!this.running) return;
        this.raf = requestAnimationFrame(this.loop);
        const v = this.video;
        if (!v || v.readyState < 2 || v.currentTime === this.lastT) return;
        this.lastT = v.currentTime;
        let lm: Landmark[] | null = null;
        try {
            const res = this.landmarker.detectForVideo(v, performance.now());
            lm = (res && res.landmarks && res.landmarks[0]) || null;
        } catch (e) { return; }
        const act = detectPoseAction(lm);
        // v164 首帧快照诊断: 方向问题两轮盲修后, 上报一帧真实画面
        // (160px JPEG 到用户自家服务器 mglog, 仅诊断用一次即停)——
        // 人像原始朝向直接看帧定案, 不再盲猜 ±90
        if (!this.snapDone) {
            this.snapDone = true;
            setTimeout(() => this.sendFrameSample(), 2000);
        }
        // 状态机(= pose_keys.py: 同动作连续 HOLD_FRAMES 帧触发一次, 冷却
        // COOLDOWN_S, 触发后须离开才可再触发)
        const now = performance.now();
        if (act === this.stableId) this.stableN += 1;
        else { this.stableId = act; this.stableN = 1; }
        if (act !== this.lastSent) this.lastSent = null;
        let fired = 0;
        if (act && this.stableN >= HOLD_FRAMES && act !== this.lastSent
            && now >= this.cooldownUntil) {
            fired = GEST_MAPPING[act] || 0;
            if (fired && this.sink) {
                this.sink(fired);
                this.flashUntil = now + 600;
                this.flashKey = fired;
            }
            this.lastSent = act;
            this.cooldownUntil = now + COOLDOWN_S * 1000;
        }
        this.drawOverlay(lm, act, now);
    };

    /** 首帧快照(诊断): 160px JPEG dataURL 上报 gest frame 埋点。
     *  v164 首版 800ms 定时在 iOS 拍到黑帧(视频未出真实像素)——改为
     *  就绪重试: videoWidth>=100 才拍, 2s 起每 1.5s 重试至多 6 次。 */
    private sendFrameSample(attempt = 0): void {
        try {
            const v = this.video;
            if (!this.running) return;
            if ((!v || v.videoWidth < 100) && attempt < 6) {
                setTimeout(() => this.sendFrameSample(attempt + 1), 1500);
                return;
            }
            if (!v || !v.videoWidth) return;
            const c = document.createElement('canvas');
            const sc = 160 / Math.max(v.videoWidth, 1);
            c.width = Math.max(1, Math.round(v.videoWidth * sc));
            c.height = Math.max(1, Math.round(v.videoHeight * sc));
            c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height);
            mgReport('gest', {ev: 'frame', d: c.toDataURL('image/jpeg', 0.45)});
        } catch (e) { /* 诊断失败忽略 */ }
    }

    /** 上屏: 状态行/进度条/闪烁 + 骨架点(镜像绘制与视频对齐) */
    private drawOverlay(lm: Landmark[] | null, act: string | null, now: number): void {
        if (!this.box || !this.canvas || !this.stName || !this.stBar || !this.stFps) return;
        const cw = this.video ? this.video.videoWidth : 0;
        const ch = this.video ? this.video.videoHeight : 0;
        if (cw && (this.canvas.width !== cw || this.canvas.height !== ch)) {
            this.canvas.width = cw;
            this.canvas.height = ch;
        }
        const ctx = this.canvas.getContext('2d');
        if (ctx && cw) {
            ctx.clearRect(0, 0, cw, ch);
            if (lm) {
                // 镜像绘制(x->1-x)与 scaleX(-1) 视频对齐, 骨架=照镜子观感
                const px = (p: Landmark) => (1 - p.x) * cw;
                const py = (p: Landmark) => p.y * ch;
                ctx.strokeStyle = 'rgba(120,255,120,.75)';
                ctx.lineWidth = Math.max(2, cw / 200);
                ctx.beginPath();
                for (const b of BONES) {
                    const a = lm[b[0]], c = lm[b[1]];
                    if (!a || !c) continue;
                    if (vis(a) < 0.4 || vis(c) < 0.4) continue;
                    ctx.moveTo(px(a), py(a));
                    ctx.lineTo(px(c), py(c));
                }
                ctx.stroke();
                ctx.fillStyle = '#eaffea';
                for (const p of lm) {
                    if (vis(p) < 0.4) continue;
                    ctx.beginPath();
                    ctx.arc(px(p), py(p), Math.max(2, cw / 140), 0, 6.2832);
                    ctx.fill();
                }
            }
        }
        // 状态行(绿=动作/灰=无动作/红=没人, = Windows 覆盖层三态)
        if (this.stName) {
            if (act) {
                this.stName.textContent = ACTION_CN[act] || act;
                this.stName.style.color = '#4dff4d';
            } else if (lm) {
                this.stName.textContent = '就绪 做动作试试';
                this.stName.style.color = '#c8c8c8';
            } else {
                this.stName.textContent = '没人 进画面站远些';
                this.stName.style.color = '#ff7878';
            }
        }
        if (this.stBar) {
            const frac = Math.min(this.stableN / HOLD_FRAMES, 1);
            const bw = (this.box.clientWidth - 16) * frac;
            this.stBar.style.width = Math.max(0, Math.round(bw)) + 'px';
        }
        if (this.stFps) {
            this.frames += 1;
            const dt = now - this.fpsT;
            if (dt >= 1000) {
                this.stFps.textContent = Math.round(this.frames * 1000 / dt) + ' fps';
                this.frames = 0;
                this.fpsT = now;
            }
            if (now < this.flashUntil) {
                this.stFps.textContent = '>>> 键 ' + this.flashKey + ' <<<';
            }
        }
    }
}
