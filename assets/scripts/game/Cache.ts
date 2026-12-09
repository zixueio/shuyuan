/**
 * 英语争霸 — 资源磁盘缓存(v56)
 *
 * 问题: 卡面图走 /sight/imgfile 网络优先, 每 768px~340KB, 引擎 loadRemote/
 * wx.createImage 都只在内存缓存——每次冷启动全部重下, 弱网下卡面空 12 秒、
 * 词行小图挂占位圈, 用户感知「图片加载不出来/没声音」。
 *
 * 方案: wx.request(arraybuffer, request 域名已配 yyzb.maiduide.net) 下载 →
 * FileSystemManager 写 USER_DATA_PATH/mgcache/ 持久缓存 → wx.createImage
 * 直接吃本地路径(原生 Image 支持用户目录路径)。TTL 24h(/sight 换图跟随
 * 语义, 服务端 max_age 一小时, 端侧放宽到一天): 过期先试刷新, 刷新失败
 * 回退旧缓存, 再不行回退网络 URL(现行为), 三级兜底永不阻塞。
 * 浏览器预览(无 wx)直接回网络 URL。
 */
import { sightImgUrl } from '../api/mgapi';

const TTL = 24 * 3600 * 1000;

function fsm(): any {
    const w: any = typeof wx !== 'undefined' ? wx : null;
    return w && w.getFileSystemManager ? w.getFileSystemManager() : null;
}

function baseDir(): string {
    const w: any = typeof wx !== 'undefined' ? wx : null;
    return (w && w.env && w.env.USER_DATA_PATH)
        ? w.env.USER_DATA_PATH + '/mgcache' : '';
}

let dirReady = false;
function ensureDir(fs: any, dir: string): void {
    if (dirReady || !fs || !dir) return;
    try { fs.mkdirSync(dir, true); } catch (e) { /* 已存在/失败皆忽略 */ }
    dirReady = true;
}

/** 文件修改时间(毫秒): 微信 Stats 字段是 lastModifiedTime(秒级时间戳),
 *  没有 DOM 风格的 mtime——v58 用 st.mtime 恒 undefined, 缓存判断恒失败=
 *  每张图每次都全量重下(用户实证「玩了几关等再久还是慢」的根因)。
 *  兼容秒/毫秒两种单位; 字段拿不到返回 -1=存在但时间未知(调用方按命中
 *  处理——牺牲 24h TTL 严格性, 换缓存必然生效)。 */
function fileMtime(st: any): number {
    if (!st) return 0;
    let t = st.lastModifiedTime;
    if (t === undefined || t === null) {
        t = st.mtime;
        if (t instanceof Date) return t.getTime();
    }
    if (typeof t === 'string') t = parseInt(t, 10) || 0;
    if (!t) return -1;   // 字段缺失: 文件存在但时间未知
    if (t < 1e12) t *= 1000;   // 秒级时间戳 → 毫秒
    return t;
}

function cachePath(art: string, w: number): string {
    // art 与服务器词库同构([a-z0-9-]), 文件名安全
    return baseDir() + '/img_' + art + '_w' + w + '.png';
}

/** 下载并落盘(成功回调本地路径, 失败回调网络 URL, 都不阻塞调用方) */
function fetchAndStore(art: string, w: number, path: string,
                       cb: (src: string, cached: boolean) => void): void {
    const fs = fsm();
    const wxx: any = typeof wx !== 'undefined' ? wx : null;
    if (!fs || !wxx || !wxx.request) { cb(sightImgUrl(art, w), false); return; }
    const save = (data: any) => {
        try {
            fs.writeFile({ filePath: path, data: data, encoding: 'binary',
                success: () => cb(path, true),
                fail: () => cb(sightImgUrl(art, w), false) });
        } catch (e) { cb(sightImgUrl(art, w), false); }
    };
    let tries = 0;
    const go = () => {
        tries += 1;
        wxx.request({
            url: sightImgUrl(art, w),
            responseType: 'arraybuffer',
            timeout: 10000,
            success(r: any) {
                if (r.statusCode === 200 && r.data && r.data.byteLength > 0) {
                    save(r.data);
                    return;
                }
                if (tries < 2) { setTimeout(go, 800); return; }
                cb(sightImgUrl(art, w), false);
            },
            fail() {
                if (tries < 2) { setTimeout(go, 800); return; }
                cb(sightImgUrl(art, w), false);
            },
        });
    };
    go();
}

/** 缓存命中遥测(v61): mglog level 信标带出, 服务器可直接看命中率 */
export const cacheStats = { hit: 0, miss: 0 };

/**
 * 卡面图取源: 磁盘缓存命中(24h 内)→本地路径; 未命中→下载落盘;
 * 全败→网络 URL(调用方现有超时/本地兜底链保持不变)。只热身不阻塞:
 * cb 一定会被调且带可用的 src。 */
export function cachedImageSrc(art: string, w: number,
                               cb: (src: string, cached: boolean) => void): void {
    const fs = fsm();
    const dir = baseDir();
    if (!fs || !dir) { cb(sightImgUrl(art, w), false); return; }
    ensureDir(fs, dir);
    const path = cachePath(art, w);
    try {
        const st = fs.statSync(path);
        const mtime = fileMtime(st);
        if (mtime < 0) { cacheStats.hit += 1; cb(path, true); return; }
        if (mtime && Date.now() - mtime < TTL) {
            cacheStats.hit += 1;
            cb(path, true);
            return;
        }
    } catch (e) { /* 不存在=未缓存 */ }
    cacheStats.miss += 1;
    fetchAndStore(art, w, path, cb);
}

/** 预下载热身(开屏/进关时对当前关+下一关调用, 结果静默) */
export function warmImage(art: string, w: number): void {
    cachedImageSrc(art, w, () => { /* 热身忽略 */ });
}
