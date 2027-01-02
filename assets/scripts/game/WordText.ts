/**
 * 英语争霸 — 词文本手工覆盖补丁(v212, 配套 ruci 游戏配置室改版)。
 *
 * 词文本(cn/enc/enc_cn)内联在 WordData.ts(生成物, gen_word_data.py 重生成
 * 会整文件重写), 所以补丁逻辑独立成本文件不被冲掉。配置室在服务器改词
 * → /mgapi/wordtext 开屏匿名下发 → 本模块对 SIGHT_WORDS 原地补丁——
 * 全部消费点(新词卡/鼓励卡/收集册/词图书)持有同一对象引用, 补丁即全端
 * 生效, 改词免发版。音频版本号(av)随补丁落 mgapi.setArtAv, 配套音频
 * URL 破 Cocos 本机缓存(同 ?v=76~78 历史坑: 文件换内容不换名)。
 */
import { SIGHT_WORDS } from './WordData';
import { setArtAv } from '../api/mgapi';

/** 一词覆盖载荷(/mgapi/wordtext words 值) */
export interface WordTextOverride {
    cn?: string;
    enc?: string;
    enc_cn?: string;
    av?: number;
}

/**
 * 对内联词表原地应用覆盖: {词: 覆盖载荷}。字符串字段只在 string 类型时
 * 替换(av 等非法载荷不碰文本), 并收集 art→av 表落 setArtAv(供音频 URL)。
 * 返回补丁词数(0=无覆盖, 调用方可跳过存档)。
 */
export function applyWordText(map: {[w: string]: WordTextOverride}): number {
    if (!map || typeof map !== 'object') return 0;
    const av: {[art: string]: number} = {};
    let n = 0;
    for (const lv of SIGHT_WORDS.levels) {
        for (const wd of lv.words) {
            const o = map[wd.w];
            if (!o) continue;
            if (typeof o.cn === 'string') wd.cn = o.cn;
            if (typeof o.enc === 'string') wd.enc = o.enc;
            if (typeof o.enc_cn === 'string') wd.enc_cn = o.enc_cn;
            if (typeof o.av === 'number' && o.av > 0 && wd.art) {
                av[wd.art.toLowerCase()] = o.av;
            }
            n++;
        }
    }
    setArtAv(av);
    return n;
}
