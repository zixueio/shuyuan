/**
 * 英语争霸 — 游戏状态管理
 *
 * 持有 /mgapi/state 返回的玩家状态(登录链/铜钱 HUD 数据源), 状态更新后
 * 广播给监听者。
 * 账号: 首次 guestRegister 游客注册, 之后本地 token 直连, 失效自动重登(mgapi.js 内处理)。
 * v1.0.0.501 书院小掌柜退役(游戏主体=英语争霸主线): 经济动作方法
 * (答题/升级/收取/签到)与服务端 math_q/en_q/answer/upgrade/collect/sign 一并删除。
 */
import {
    guestRegister, relogin, getState, savedAccount, hasToken, wxLogin,
    setLoginReady,
} from '../api/mgapi';

/** /mgapi/state 返回的玩家状态 */
export interface MgState {
    coins: number;
    knowledge: number;
    math_lv: number;
    english_lv: number;
    upgrade_cost: {[b: string]: number};   // 服务端按建筑给: {math, english}
    offline_coins: number;
    can_sign: boolean;
}

export type Listener = (s: MgState) => void;

export class Store {
    state: MgState | null = null;
    private listeners: Listener[] = [];

    get ready(): boolean {
        return !!this.state;
    }

    /** 注册状态监听(立即回调一次当前状态) */
    on(l: Listener): void {
        this.listeners.push(l);
        if (this.state) l(this.state);
    }

    private emit(): void {
        const s = this.state;
        if (!s) return;
        this.listeners.forEach(l => l(s));
    }

    /** 启动登录链(v54): 有 token 直连 -> 本地无 token 优先微信 openid 登录
     *  (缓存被清/换设备凭 openid 找回同一账号) -> 有账号重登 -> 都不行游客注册。
     *  v46: token 直连失败且本地无账号可重登(authReq 内置重登已失败)
     *  时降级游客注册——Boot 此前从未调 init(), 全新设备永远无账号,
     *  进度/积分/排行/邀请全部静默 401(排行榜第一个大声报错的口子)。 */
    init(): Promise<MgState> {
        let p: Promise<any>;
        if (hasToken()) {
            p = getState().catch((e: any) => {
                if (!savedAccount()) {
                    // 本地无账号可重登: 先试 openid 找回(可能找回被清前的老号),
                    // openid 链没配好再降级游客注册
                    return wxLogin().catch(() => guestRegister());
                }
                throw e;   // 有账号但重登也失败: 不静默换新号, 上抛由 Boot 上报
            });
        } else {
            p = wxLogin().catch(() => {
                if (savedAccount()) {
                    return relogin().then((j: any) => {
                        if (!j) throw new Error('登录失败');
                        return j;
                    });
                }
                return guestRegister();
            });
        }
        setLoginReady(p);
        return p.then((j: any) => {
            this.state = j.state;
            this.emit();
            return this.state as MgState;
        });
    }
}
