/**
 * 体感识别核心(纯逻辑, 零 cc/wx 依赖) — v129
 *
 * 输入: 归一化人体关键点序列(VKBodyAnchor.points, x/y 相对视窗 [0,1],
 * y 自上而下), 输出: 动作计数事件 + 每帧调试中间量(门页 HUD 原样显示,
 * 真机对着真人动作调阈值, 不用改代码)。
 *
 * 首批四个动作覆盖三类特征(2026-12-16 与用户对齐):
 *   挥手 wave = 关节速度(手腕横向速度)
 *   举臂 raise / 深蹲 squat = 关节角度(肩腕相对深度 / 膝角滞回)
 *   跳跃 jump = 全身位移(头顶相对慢速基线)
 */

/** 单个关键点: 归一化坐标 + 置信度 */
export interface KP { x: number; y: number; c: number }

/** COCO17 顺序: 0鼻 1左眼 2右眼 3左耳 4右耳 5左肩 6右肩 7左肘 8右肘
 *  9左腕 10右腕 11左髋 12右髋 13左膝 14右膝 15左踝 16右踝 */
export const SKELETON_LINKS: number[][] = [
    [0, 1], [1, 3], [0, 2], [2, 4],             // 头部
    [5, 6], [5, 7], [7, 9], [6, 8], [8, 10],    // 肩与双臂
    [5, 11], [6, 12], [11, 12],                 // 躯干
    [11, 13], [13, 15], [12, 14], [14, 16],     // 双腿
];

/** 动作阈值(全部是 HUD 可见的调试量, 真机实测后调整) */
export interface Thresholds {
    raise: number;      // 举臂: 手腕高于肩膀的深度(归一化屏高)
    squatDown: number;  // 深蹲: 膝角低于此值=蹲下(度)
    squatUp: number;    // 深蹲: 膝角高于此值=站直(度), 与 squatDown 构成滞回
    jump: number;       // 跳跃: 头顶高出慢速基线的深度(归一化屏高)
    wave: number;       // 挥手: 手腕横向速度(屏宽/秒, EMA 平滑后)
}

export const DEFAULT_TH: Thresholds = {
    raise: 0.12,
    squatDown: 130,
    squatUp: 150,
    jump: 0.06,
    wave: 0.5,
};

/** 每帧调试中间量(门页第二层 HUD 直接显示) */
export interface MotionHud {
    person: boolean;        // 本帧是否检出人体
    score: number;          // 总体置信值(-1=无人)
    raiseVal: number;       // 举臂特征值
    squatVal: number;       // 膝角均值(度, -1=关键点缺失)
    jumpVal: number;        // 跳跃特征值
    waveVal: number;        // 挥手特征值
    counts: { raise: number; squat: number; jump: number; wave: number };
    phases: { raise: number; squat: number; jump: number; wave: number };
}

/** b 为顶点的角 abc(度, 0~180); 任两点重合返 -1(无效) */
export function jointAngle(a: KP, b: KP, c: KP): number {
    const v1x = a.x - b.x, v1y = a.y - b.y;
    const v2x = c.x - b.x, v2y = c.y - b.y;
    const d1 = Math.sqrt(v1x * v1x + v1y * v1y);
    const d2 = Math.sqrt(v2x * v2x + v2y * v2y);
    if (d1 < 1e-6 || d2 < 1e-6) return -1;
    const dot = (v1x * v2x + v1y * v2y) / (d1 * d2);
    const cl = Math.max(-1, Math.min(1, dot));
    return Math.acos(cl) * 180 / Math.PI;
}

const MIN_C = 0.3;              // 关键点置信度低于此值按缺失处理
const COOLDOWN_MS = 900;        // 同一动作两次计数的最小间隔
const SUSTAIN_N = 3;            // 挥手需连续 N 帧超阈值才计数(防单帧毛刺)

export class MotionCore {
    th: Thresholds = { ...DEFAULT_TH };
    counts = { raise: 0, squat: 0, jump: 0, wave: 0 };
    phases = { raise: 0, squat: 0, jump: 0, wave: 0 };
    onAction: ((name: string, total: number) => void) | null = null;
    hud: MotionHud = {
        person: false, score: -1,
        raiseVal: 0, squatVal: -1, jumpVal: 0, waveVal: 0,
        counts: { raise: 0, squat: 0, jump: 0, wave: 0 },
        phases: { raise: 0, squat: 0, jump: 0, wave: 0 },
    };
    // 内部状态
    private lastT = 0;
    private cd: { [k: string]: number } = { raise: 0, squat: 0, jump: 0, wave: 0 };
    private baseY = -1;         // 跳跃基线(慢速 EMA, 秒级 tau)
    private prevWristX = -1;    // 挥手: 所选手腕上一帧 x
    private prevWristArm = -1;  // 挥手: 选中的臂(5 左/6 右, 换臂即重置速度)
    private waveEma = 0;        // 挥手速度 EMA 状态
    private waveHits = 0;       // 挥手连续超阈帧数
    private waveHitT = 0;       // 连续窗口起始时间

    reset(): void {
        this.counts = { raise: 0, squat: 0, jump: 0, wave: 0 };
        this.phases = { raise: 0, squat: 0, jump: 0, wave: 0 };
        this.baseY = -1;
        this.prevWristX = -1;
        this.prevWristArm = -1;
        this.waveEma = 0;
        this.waveHits = 0;
        this.lastT = 0;
    }

    /** 每帧喂入: t=毫秒时间戳, pts=关键点(无人时传 null), score=anchor 总体置信 */
    feed(t: number, pts: KP[] | null, score = -1): MotionHud {
        const dt = this.lastT > 0 && t > this.lastT ? (t - this.lastT) / 1000 : 0;
        this.lastT = t;
        const ok = (i: number): KP | null =>
            pts && pts.length > i && pts[i].c >= MIN_C ? pts[i] : null;
        const h = this.hud;
        h.person = !!pts;
        h.score = pts && pts.length > 0 ? score : -1;

        // ---- 举臂: max(肩y-腕y), 手腕高于肩膀为正 ----
        const lsh = ok(5), rsh = ok(6), lwr = ok(9), rwr = ok(10);
        h.raiseVal = 0;
        if (lsh && lwr) h.raiseVal = Math.max(h.raiseVal, lsh.y - lwr.y);
        if (rsh && rwr) h.raiseVal = Math.max(h.raiseVal, rsh.y - rwr.y);
        if (h.raiseVal > this.th.raise && t - this.cd.raise > COOLDOWN_MS) {
            this.counts.raise += 1;
            this.cd.raise = t;
            this.fire('raise');
        }

        // ---- 深蹲: 膝角(髋-膝-踝)滞回 ----
        const lk = ok(11) && ok(13) && ok(15) ? jointAngle(ok(11)!, ok(13)!, ok(15)!) : -1;
        const rk = ok(12) && ok(14) && ok(16) ? jointAngle(ok(12)!, ok(14)!, ok(16)!) : -1;
        h.squatVal = lk >= 0 && rk >= 0 ? (lk + rk) / 2 : Math.max(lk, rk);
        if (h.squatVal >= 0) {
            if (this.phases.squat === 0 && h.squatVal < this.th.squatDown) {
                this.phases.squat = 1;              // 蹲下
            } else if (this.phases.squat === 1 && h.squatVal > this.th.squatUp) {
                this.phases.squat = 0;              // 站直=完整一次
                this.counts.squat += 1;
                this.fire('squat');
            }
        }

        // ---- 跳跃: 头顶相对慢速基线 ----
        const nose = ok(0);
        if (nose) {
            if (this.baseY < 0) this.baseY = nose.y;
            const tau = 2.0;                        // 基线时间常数(秒), 快动作追不上
            const alpha = dt > 0 ? 1 - Math.exp(-dt / tau) : 0;
            this.baseY += (nose.y - this.baseY) * alpha;
            h.jumpVal = this.baseY - nose.y;        // 头顶高于基线为正
            if (this.phases.jump === 0 && h.jumpVal > this.th.jump) {
                this.phases.jump = 1;
                this.counts.jump += 1;
                this.fire('jump');
            } else if (this.phases.jump === 1 && h.jumpVal < this.th.jump * 0.35) {
                this.phases.jump = 0;               // 落回=重新武装
            }
        } else {
            h.jumpVal = 0;
        }

        // ---- 挥手: 高位手腕横向速度, 连续 N 帧超阈计数 ----
        h.waveVal = 0;
        const pickW = (!lwr && !rwr) ? -1 : (!rwr ? 9 : (!lwr ? 10
            : (lwr.y <= rwr.y ? 9 : 10)));          // 取更高的手腕
        if (pickW >= 0 && nose && pts![pickW].y < nose.y + this.th.raise) {
            const w = pts![pickW];
            if (this.prevWristArm === pickW && this.prevWristX >= 0 && dt > 0) {
                const vx = Math.abs(w.x - this.prevWristX) / dt;    // 屏宽/秒
                const wtau = 0.15;
                this.waveEma += (vx - this.waveEma) * (1 - Math.exp(-dt / wtau));
            } else {
                this.waveEma = 0;
            }
            h.waveVal = this.waveEma;
            this.prevWristX = w.x;
            this.prevWristArm = pickW;
            if (h.waveVal > this.th.wave) {
                if (this.waveHits === 0) this.waveHitT = t;
                this.waveHits += 1;
                if (this.waveHits >= SUSTAIN_N && t - this.waveHitT < 800
                    && t - this.cd.wave > COOLDOWN_MS) {
                    this.counts.wave += 1;
                    this.cd.wave = t;
                    this.waveHits = 0;
                    this.fire('wave');
                }
            } else if (t - this.waveHitT > 800) {
                this.waveHits = 0;                  // 窗口断了重算
            }
        } else {
            this.prevWristX = -1;
            this.prevWristArm = -1;
            this.waveHits = 0;
        }

        h.counts = { ...this.counts };
        h.phases = { ...this.phases };
        return h;
    }

    private fire(name: string): void {
        if (this.onAction) this.onAction(name, this.counts[name]);
    }
}
