/** v208(2026-12-31): 重力感应自动横竖屏(用户「微信小游戏手机端、以及IOS手机端,
 * 能不能把旋转屏幕调整为重力感应, 根据屏幕方向自动调整为横屏模式」)。
 * 本文件零 'cc' 依赖(纯平台 API, GestureCtl 先例), 与 FlipDemo 只经
 * start(cb)/suspend(sec)/stop 三条线交互。
 * 数据源按平台择一:
 *   ①微信小游戏手机端: wx.startAccelerometer('normal' 200ms 节流省电)
 *     + wx.onAccelerometerChange → {x,y,z} 单位 g(x=屏幕右 y=屏幕上);
 *   ②H5 移动浏览器: deviceorientation 事件 → |sin(gamma)|/|sin(beta)|
 *     (iOS Safari 13+ 需手势内 requestPermission, 首次触摸静默申请);
 *   ③iOS 壳(WKWebView 不派发 deviceorientation): 原生 CoreMotion 桥,
 *     壳只报变化态 window.__wbOrient('landscape'|'portrait')。
 * 判定口径统一=重力在屏幕面内的两轴分量: 横轴进入 0.65g 且压倒竖轴 1.25
 * 倍=横持, 反之=竖持; 两轴都压不倒对方(斜 45°)/平放(面内投影小)=不出
 * 候选维持现状。候选须连续驻留 HOLD_MS 才上报(翻转过程/斜持不误切),
 * 同态不重复上报。suspend() 由手动 ↻ 调用(30s 内重力不夺权, 不与手动打架)。
 * PC(微信 windows/mac/桌面 UA)天然无重力源→supported()=false, FlipDemo
 * 不 start, 手动 ↻ 照旧。
 */
type OriCb = (land: boolean) => void;

export class GravityOrient {
    private static inst: GravityOrient | null = null;
    static get(): GravityOrient {
        if (!GravityOrient.inst) GravityOrient.inst = new GravityOrient();
        return GravityOrient.inst;
    }

    private static readonly HOLD_MS = 1200;   // 候选态驻留时长(防翻转过程误切)
    private static readonly ENTER = 0.65;     // 轴分量进入阈值(单位 g)
    private static readonly DOMINATE = 1.25;  // 压倒对方轴的倍数(滞回)

    private cb: OriCb | null = null;
    private running = false;
    private suspendUntil = 0;
    private cand: boolean | null = null;      // 当前候选(null=无候选)
    private candSince = 0;
    private reported: boolean | null = null;  // 上次上报态(同态不重复)
    private permAsked = false;

    /** 微信加速度计回调(只取面内两轴) */
    private onWxAcc = (res: { x: number; y: number; z: number }): void => {
        GravityOrient.inst?.feed(res.x, res.y);
    };

    /** H5 deviceorientation → 面内分量(|sin(gamma)| 横 / |sin(beta)| 竖)
     *  (事件名不在本工程 TS lib 的 DocumentEventMap, 参数用 any 兼容) */
    private onDo = (e: any): void => {
        const rad = Math.PI / 180;
        const b = typeof e.beta === 'number' ? e.beta : 0;
        const g = typeof e.gamma === 'number' ? e.gamma : 0;
        GravityOrient.get().feed(
            Math.abs(Math.sin(g * rad)), Math.abs(Math.sin(b * rad)));
    };

    /** iOS Safari: 权限必须在用户手势里申请, 首次触摸静默申请一次 */
    private reqPerm = (): void => {
        if (this.permAsked) return;
        this.permAsked = true;
        try { document.removeEventListener('touchend', this.reqPerm); } catch (e) { /* 忽略 */ }
        const DOE: any = (globalThis as any).DeviceOrientationEvent;
        if (DOE && typeof DOE.requestPermission === 'function') {
            DOE.requestPermission().then(() => { /* 批准后事件自然流入 */ }).catch(() => { /* 拒绝=无重力, 手动 ↻ 兜底 */ });
        }
    };

    /** 手机端才有重力源(微信 ios/android; H5 移动 UA; PC=false) */
    static supported(): boolean {
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        if (wxx && wxx.getSystemInfoSync) {
            try {
                const p = wxx.getSystemInfoSync().platform;
                return p === 'ios' || p === 'android';
            } catch (e) { return false; }
        }
        try {
            const nav: any = globalThis.navigator;
            const ua = (nav && nav.userAgent) || '';
            return /Android|iPhone|iPod|Mobile/i.test(ua);
        } catch (e) { return false; }
    }

    start(cb: OriCb): void {
        if (this.running || !GravityOrient.supported()) return;
        this.cb = cb;
        this.running = true;
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        if (wxx && wxx.onAccelerometerChange) {
            try {
                wxx.onAccelerometerChange(this.onWxAcc);
                wxx.startAccelerometer({
                    interval: 'normal',
                    fail: () => { this.running = false; },
                });
            } catch (e) { this.running = false; }
            return;
        }
        // iOS 壳原生桥: 壳侧 CoreMotion 滞回后只报变化态, JS 侧仍走驻留去抖
        (globalThis as any).window.__wbOrient = (ori: string) => {
            GravityOrient.get().feed(
                ori === 'landscape' ? 1 : 0, ori === 'landscape' ? 0 : 1);
        };
        try {
            document.addEventListener('touchend', this.reqPerm, { passive: true });
            document.addEventListener('deviceorientation', this.onDo, true);
        } catch (e) { this.running = false; }
    }

    stop(): void {
        if (!this.running) return;
        this.running = false;
        this.cb = null;
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        if (wxx && wxx.offAccelerometerChange) {
            try {
                wxx.offAccelerometerChange(this.onWxAcc);
                wxx.stopAccelerometer({});
            } catch (e) { /* 忽略 */ }
            return;
        }
        try {
            document.removeEventListener('deviceorientation', this.onDo, true);
            document.removeEventListener('touchend', this.reqPerm);
            delete (globalThis as any).window.__wbOrient;
        } catch (e) { /* 忽略 */ }
    }

    /** 手动切换后暂停自动 N 秒(手动与重力不打架) */
    suspend(sec: number): void {
        this.suspendUntil = Date.now() + sec * 1000;
    }

    /** 立即按当前判定态同步一次(词图书关页恢复主场景用; 挂起期间 reported
     *  一直在静默跟踪, flush 上报后由调用方幂等收敛) */
    flush(): void {
        if (!this.running || this.reported === null) return;
        const cb = this.cb;
        if (cb) cb(this.reported);
    }

    /** 统一判定入口: 两轴面内分量(g) → 滞回候选 → 驻留 → 上报 */
    private feed(x: number, y: number): void {
        if (!this.running) return;
        const ax = Math.abs(x);
        const ay = Math.abs(y);
        let cand: boolean | null = null;
        if (ax >= GravityOrient.ENTER && ax > ay * GravityOrient.DOMINATE) cand = true;
        else if (ay >= GravityOrient.ENTER && ay > ax * GravityOrient.DOMINATE) cand = false;
        const now = Date.now();
        if (cand !== this.cand) {           // 候选变化重置驻留计时
            this.cand = cand;
            this.candSince = now;
            return;
        }
        if (cand === null || cand === this.reported) return;
        if (now - this.candSince < GravityOrient.HOLD_MS) return;
        this.reported = cand;
        if (now < this.suspendUntil) return;
        const cb = this.cb;
        if (cb) cb(cand);
    }
}
