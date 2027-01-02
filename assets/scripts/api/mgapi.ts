/**
 * 英语争霸 — ruci /mgapi 后端封装
 *
 * 构建到微信小游戏后 wx 全局可用(wx.request / wx.setStorageSync)。
 * 认证: Bearer token(180 天), 游客一键注册的账号密码只返回一次,
 * 本地双存(token + account), 丢 token 可用账号密码重登。
 *
 * 后端契约详见 docs/api.md; 域名 https://yyzb.maiduide.net 需在
 * 小游戏后台「开发管理→开发设置→服务器域名→request 合法域名」配置
 * (2026-12-04 换已备案的 maiduide.net 子域, mweb.cn 备案未下)。
 */
/**
 * API 基址: 微信端绝对地址; web 端按宿主分流——iOS App 内置包跑在
 * http://127.0.0.1 固定端口上(壳内反代 /mgapi /sight /atlas 到 yyzb,
 * 同源零 CORS, 固定端口保 localStorage 登录态稳定), 服务器 /app/ 同源
 * 托管副本绝对地址本就同源, 其余(localhost:7456 Creator 预览)服务器
 * 无 CORS 头反正不通, 维持绝对地址。
 */
const BASE_URL = (typeof wx === 'undefined' && location.hostname === '127.0.0.1')
    ? '' : 'https://yyzb.maiduide.net';
const TOK_KEY = 'mg_token';
const ACC_KEY = 'mg_account';

/**
 * 平台适配: 微信小游戏用全局 wx; 浏览器预览(localhost:7456)没有 wx,
 * 兜底 shim 用 localStorage + fetch 模拟同名三个接口(getStorageSync /
 * setStorageSync / request), 让预览也能跑通完整登录链(2026-11-16)。
 */
const WebShim = {
    getStorageSync(key: string): string {
        try { return localStorage.getItem(key) || ''; } catch (e) { return ''; }
    },
    setStorageSync(key: string, v: any): void {
        try { localStorage.setItem(key, String(v)); } catch (e) { /* 忽略 */ }
    },
    request(opt: any): void {
        const init: any = { method: opt.method || 'GET', headers: opt.header || {} };
        if (opt.data !== undefined && opt.data !== null) init.body = JSON.stringify(opt.data);
        fetch(opt.url, init).then(async (r) => {
            let data: any = null;
            try { data = JSON.parse(await r.text()); } catch (e) { /* 非 JSON 置 null */ }
            if (opt.success) opt.success({ statusCode: r.status, data: data });
        }).catch((e) => {
            if (opt.fail) opt.fail({ errMsg: 'request:fail ' + ((e && e.message) || '') });
        });
    },
};
const plat: any = typeof wx !== 'undefined' ? wx : WebShim;

function req(method: string, path: string, data: any): Promise<any> {
    return new Promise((resolve, reject) => {
        const header: {[k: string]: string} = {'content-type': 'application/json'};
        const tok = plat.getStorageSync(TOK_KEY);
        if (tok) header.Authorization = 'Bearer ' + tok;
        plat.request({
            url: BASE_URL + path,
            method: method,
            data: data,
            header: header,
            success(r: any) {
                if (r.statusCode >= 200 && r.statusCode < 300) {
                    resolve(r.data);
                } else {
                    reject(new Error((r.data && r.data.error) || ('HTTP ' + r.statusCode)));
                }
            },
            fail(e: any) {
                reject(new Error(e.errMsg || 'network fail'));
            },
        });
    });
}

export function hasToken(): boolean {
    return !!plat.getStorageSync(TOK_KEY);
}

export function savedAccount(): any {
    return plat.getStorageSync(ACC_KEY) || null;
}

/** 登录态失效时用本地存的账号密码静默重登, 失败返回 null */
export function relogin(): Promise<any> {
    const acc = savedAccount();
    if (!acc) return Promise.resolve(null);
    return login(acc.username, acc.password).catch(() => null);
}

/** 带自动重登的请求: 401 重登一次再试, 仍失败才抛错(路径含 /mgapi 前缀) */
export function authReq(method: string, path: string, data: any): Promise<any> {
    return req(method, path, data).catch((err: Error) => {
        if (String(err.message).indexOf('unauthorized') === -1) throw err;
        return relogin().then((acc: any) => {
            if (!acc) throw err;
            return req(method, path, data);
        });
    });
}

// 登录就绪门闩(v55): 缓存被清的设备开屏瞬间既无 token 也无账号缓存,
// startInit 若立即发 getProgress/uploadScores 会 401 空枪静默死掉, 服务器
// 进度抬升永远不发生(实证: 库里 44 关, 13:07 开屏仍从 1 开始, 登录比开屏
// 晚 1 秒)。Store.init 落闩, 需要登录态的启动期请求改走 afterLogin()。
let _loginReady: Promise<any> | null = null;

/** Store.init 落闩(内部用) */
export function setLoginReady(p: Promise<any>): void {
    _loginReady = p;
}

/** 登录链完成(或失败)后再继续; 未初始化时立即放行 */
export function afterLogin(): Promise<any> {
    return (_loginReady || Promise.resolve(null)).catch(() => null);
}

/** 游客一键注册(空 body): 服务端随机账号密码, 返回含 token/state */
export function guestRegister(): Promise<any> {
    return req('POST', '/mgapi/register', {}).then((j: any) => {
        plat.setStorageSync(TOK_KEY, j.token);
        plat.setStorageSync(ACC_KEY, {username: j.username, password: j.password});
        return j;
    });
}

/** 显式注册: {username, password, confirm} */
export function register(username: string, password: string, confirm?: string): Promise<any> {
    return req('POST', '/mgapi/register',
        {username: username, password: password, confirm: confirm || password})
        .then((j: any) => {
            plat.setStorageSync(TOK_KEY, j.token);
            plat.setStorageSync(ACC_KEY, {username: j.username, password: password});
            return j;
        });
}

/** 登录: {username, password} → token/me/state */
export function login(username: string, password: string): Promise<any> {
    return req('POST', '/mgapi/login', {username: username, password: password})
        .then((j: any) => {
            plat.setStorageSync(TOK_KEY, j.token);
            plat.setStorageSync(ACC_KEY, {username: username, password: password});
            return j;
        });
}

/** 微信 openid 登录(v54): wx.login 拿 code → /mgapi/wxlogin 按 openid 找回
 *  同一账号。设备缓存被清(预览包更新/清缓存/换设备)也能回到同一号, 进度不丢。
 *  浏览器预览无 wx.login 直接 reject; 服务端未配 secret(404)同样 reject,
 *  调用方回退旧登录链(token/账号密码/游客注册)。 */
export function wxLogin(): Promise<any> {
    return new Promise((resolve, reject) => {
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        if (!wxx || !wxx.login) { reject(new Error('no wx.login')); return; }
        wxx.login({
            success(r: any) {
                if (!r || !r.code) { reject(new Error('wx.login 无 code')); return; }
                req('POST', '/mgapi/wxlogin', {code: r.code}).then((j: any) => {
                    plat.setStorageSync(TOK_KEY, j.token);
                    if (j.username && j.password) {
                        plat.setStorageSync(ACC_KEY,
                            {username: j.username, password: j.password});
                    }
                    resolve(j);
                }).catch(reject);
            },
            fail(e: any) { reject(new Error((e && e.errMsg) || 'wx.login fail')); },
        });
    });
}

// ---- v156 跨端同步码(2026-12-18): 微信小游戏出码, App/网页版输码切换到
// 微信同款进度。H5(WKWebView/浏览器)没有 wx.login, 微信开放平台网站应用
// 又要企业认证, 一次性短码配对(8 位无易混淆字符, 10 分钟单次有效)是免
// 认证跨端登录的唯一路。合并语义服务端单调取大(关卡/词积分/复习/铜钱)。

/** 出码(微信端调用): 10 分钟有效, 重生成顶旧码。返回 {code, expires_in}。 */
export function syncCode(): Promise<any> {
    return authReq('POST', '/mgapi/sync/code', {});
}

/** 输码核销(H5/App 端调用): 切到码主账号, 当前游客进度服务端单调并入。
 *  成功存新 token 并清账号密码缓存(旧账号缓存会在 token 失效时静默顶回
 *  旧号), 调用方随后整页刷新走全新登录链。 */
export function syncRedeem(code: string): Promise<any> {
    return req('POST', '/mgapi/sync/redeem', {code: code}).then((j: any) => {
        plat.setStorageSync(TOK_KEY, j.token);
        plat.setStorageSync(ACC_KEY, '');
        return j;
    });
}

// ---- v157 微信扫码/一键登录(2026-12-18, 用户「同步码太麻烦/iOS 应支持
// 微信一键登录」): 网页出票 → 微信一键拉起小游戏(URL Scheme)或扫码(小
// 程序码) → 小游戏自动确认(query.scene=L<ticket> / query.lt=<ticket>) →
// 网页轮询切号。全用小游戏自带 AppSecret, 不需要微信开放平台企业认证。
// 一键按钮依赖 openlink(小游戏正式发布后才有, 未发布为 null 客户端自动
// 隐藏); iOS App 壳需放行 weixin:// scheme(ruciapp App.swift), 手机浏览器
// 与 PC 扫码无需壳改动。

/** 出票(网页/App 端): {ticket, qr_url, openlink(可 null), expires_in} */
export function qrStart(): Promise<any> {
    return req('POST', '/mgapi/qrlogin/start', {});
}

/** 轮询(约 2s 一次): pending/expired | confirmed{token,me,state}——
 *  confirmed 时存 token 清账号缓存(与 syncRedeem 同规), 调用方随后整页
 *  刷新走全新登录链。 */
export function qrPoll(ticket: string): Promise<any> {
    return authReq('GET',
        '/mgapi/qrlogin/poll?ticket=' + encodeURIComponent(ticket), undefined)
        .then((j: any) => {
            if (j && j.status === 'confirmed' && j.token) {
                plat.setStorageSync(TOK_KEY, j.token);
                plat.setStorageSync(ACC_KEY, '');
            }
            return j;
        });
}

/** 小游戏端确认(扫码/一键打开小游戏后自动调): 幂等。 */
export function qrConfirm(ticket: string): Promise<any> {
    return authReq('POST', '/mgapi/qrlogin/confirm', {ticket: ticket});
}

/** 游戏全状态: coins/knowledge/math_lv/english_lv/upgrade_cost/offline_coins/can_sign */
export function getState(): Promise<any> {
    return authReq('GET', '/mgapi/state', undefined);
}

/** 游戏全局配置(匿名下发): {word_count 每关词数, order 卡片顺序(default|shuffle)} */
export function gameCfg(): Promise<any> {
    return req('GET', '/mgapi/gamecfg', undefined);
}

// ---- v212 词文本手工覆盖(游戏配置室 ruci /gamecfg 修订下发): 开屏拉取,
// 对内联词表原地补丁, 改词免发版全端生效(新词卡/鼓励卡/词图书共用)。

/** 词文本覆盖(匿名下发): {ok, words={词: {cn, enc, enc_cn, av}}}。
 *  av=该词音频版本号(配置室重生成即+1), 未覆盖词不在表里走包内 baked。 */
export function wordText(): Promise<any> {
    return req('GET', '/mgapi/wordtext', undefined);
}

/** 词音频版本号表(art→av, WordData.applyWordText 落表): 音频 URL 构造时
 *  覆盖词用 av 破 Cocos loadRemote 本机缓存(同 ?v=76/77/78 历史坑),
 *  其余词走包内 baked 默认。 */
const ART_AV: {[art: string]: number} = {};
export function setArtAv(m: {[art: string]: number}): void {
    for (const k in m) ART_AV[k] = m[k];
}
function avQ(art: string, dflt: number): string {
    const v = ART_AV[(art || '').toLowerCase()];
    return '?v=' + (v || dflt);
}

/** 读关卡进度: {max_cleared 已通关最大关号(0=未通关)}, 续玩起始=max_cleared+1 */
export function getProgress(): Promise<any> {
    return authReq('GET', '/mgapi/progress', undefined);
}

/** 上报通关进度(level=已通关关号): 服务端 GREATEST 单调只进不退 */
export function saveProgress(level: number): Promise<any> {
    return authReq('POST', '/mgapi/progress', {level: level});
}

// ---- v66 单词艾宾浩斯复习(2026-12-09): 配对满 100 毕业前按遗忘曲线循环复习 ----

/** 每日复习计划: {ok, show_choice 当日首开且有到期词, due[{word,pairs,stage}]
 *  (<=3 词, next_due 升序), due_count, pairs{词: 累计配对次数(校准本地×N/100,
 *  缓存被清也不丢)}}。调用即服务端记账当日首开, 同日第二次调用 show_choice=0。 */
export function reviewPlan(): Promise<any> {
    return authReq('GET', '/mgapi/review/plan', undefined);
}

/** 上报一次配对(任意关卡通关调用, words=本关词表): 每词累计配对+1(封顶100,
 *  满100=毕业收集词卡), 到期词顺延艾宾浩斯档期(提前复习不白做)。
 *  level(v186 可选): 本次通关关号, 选关层日/周/月游玩计数器的数据源;
 *  复习关不传(复习不是关卡), 旧包不带字段服务端不记账。 */
export function reviewDone(words: string[], level?: number): Promise<any> {
    const body: any = {words: words};
    if (level && level >= 1) body.level = level;
    return authReq('POST', '/mgapi/review/done', body);
}

/** v186 关卡游玩计数(选关层计数器): {ok, day, week, month}——当天/本周
 *  (周一起)/本月各玩过多少个**不同的**关(同关多次算一关), 通关记账在
 *  服务端(跨设备不漂移), 离线拉不到就空着。 */
export function levelStats(): Promise<any> {
    return authReq('GET', '/mgapi/level/stats', undefined);
}

// ---- v45 好友邀请与单词积分排行榜(2026-12-09) ----

/** 全量上报单词积分 map{词:次数1..100}: 服务端逐词取最大合并(单调),
 *  返回 {ok, points 总积分, words 学过词数}。开屏+每关通关各一次。 */
export function flipScore(scores: {[w: string]: number}): Promise<any> {
    return authReq('POST', '/mgapi/flip/score', {scores: scores});
}

/** 拉取服务器单词积分 map(v1.0.0.380): {ok, scores, points, words}——
 *  本地缓存被清后启动拉取合并, 词卡积分不再随缓存丢失 */
export function getFlipScore(): Promise<any> {
    return authReq('GET', '/mgapi/flip/score', undefined);
}

/** 我的邀请码(终身一枚, 无则服务端生成): {ok, invite_code} */
export function myInvite(): Promise<any> {
    return authReq('GET', '/mgapi/me/invite', undefined);
}

/** 邀请码加好友(幂等双向): {ok, created, friend{id,name}}; 404=码不存在 */
export function friendsAdd(inv: string): Promise<any> {
    return authReq('POST', '/mgapi/friends/add', {inv: inv});
}

/** 好友排行榜(含自己): {ok, me 自己uid, has_nickname 自己是否已设昵称,
 *  list=[{rank,name,avatar,points,words,user_id,is_me}]} */
export function friendsLeaderboard(): Promise<any> {
    return authReq('GET', '/mgapi/friends/leaderboard', undefined);
}

/** 保存玩家资料(UserInfoButton 授权的昵称头像): {ok, nickname, avatar} */
export function saveProfile(nickname: string, avatar: string): Promise<any> {
    return authReq('POST', '/mgapi/profile',
        {nickname: nickname, avatar: avatar});
}

// ---- 本地存档(JSON 序列化)与静态音频地址 ----

/** 存本地 JSON 存档(跨平台走 wx storage / localStorage) */
export function saveLocal(key: string, v: any): void {
    plat.setStorageSync(key, JSON.stringify(v));
}

/** 读本地 JSON 存档, 无/损坏返回 null */
export function loadLocal(key: string): any {
    const s = plat.getStorageSync(key);
    if (!s) return null;
    try { return JSON.parse(s); } catch (e) { return null; }
}

/** atlas 音频目录匿名直链(词光真人发音 + tts-*.mp3 预生成都在这) */
export function audioUrl(au: string): string {
    return BASE_URL + '/atlas/audio/uk/' + au;
}

/** sight 卡面图匿名直链: /sight/imgfile/<裸词>(MINIPROGRAM-T2)。
 *  服务器按归一化词形解析 sight_words.img(don't→dont / I→i), 每次都回
 *  网站当前最新配图——/sight 页换图, 游戏卡面自动跟随免发版(裸词无扩展名)。
 *  w(v56 手机适配): 下行缩图变体 /sight/imgfile/<art>?w=N——服务器 LANCZOS
 *  缩宽+量化缓存(_small/), 原 768px~340KB 缩到 320px 约 ~90KB, 弱网出图快
 *  4 倍; 缺省不带 w 走原图(收集册大图等需要高清的调用方可自选)。 */
export function sightImgUrl(art: string, w?: number): string {
    return BASE_URL + '/sight/imgfile/' + art
        + (w ? ('?w=' + Math.max(64, Math.min(768, Math.floor(w)))) : '');
}

/** v218 无限大陆像素词图直链: /sight/pixelfile/<art>.png——64px 像素版
 *  透明底(本地 PIL 批量转换, 与 32px word_pixels 同管线 CONTENT_PX=64
 *  重产), 地图世界专用(主线卡面不动)。走 /sight 前缀=iOS 壳反代白名单内。 */
export function pixelArtUrl(art: string): string {
    return BASE_URL + '/sight/pixelfile/' + art.toLowerCase() + '.png';
}

/** v218 像素地形 tile 块直链: /sight/pixelfile/tile_<名>.png(PixelLab
 *  topdown tileset 逐块裁出, NEAREST 平铺)。 */
export function pixelTileUrl(name: string): string {
    return BASE_URL + '/sight/pixelfile/tile_' + name + '.png';
}

/** v209 UI 图标直链: /sight/icons/<名>.png——material-symbols-light 白色
 *  透明底 PNG(deploy/gen_game_icons.py 服务器预生成, 用户指定 iconify
 *  清单), Theme.iconSprite 按 tint 染色。?v=N 换图标时 bump 穿透缓存。
 *  走 /sight 前缀=iOS 壳 LocalServer 反代白名单内, 三端同链。 */
export function iconUrl(name: string): string {
    return BASE_URL + '/sight/icons/' + name + '.png?v=1';
}

/** 中文含义朗读直链: /atlas/audio/zh/cn-<art>.mp3(v33 关前新词卡, 服务器
 *  edge-tts 预生成, 与 uk 真人发音同一条 atlas 白名单链)。art 与词库一致
 *  但服务端文件名强制小写(_ATLAS_NAME_RE 只收 [a-z0-9-]), I→cn-i.mp3。
 *  v212: 覆盖词用配置室下发的 av 破缓存, 其余词 baked 78。 */
export function audioUrlZh(art: string): string {
    return BASE_URL + '/atlas/audio/zh/cn-' + art.toLowerCase() + '.mp3'
        + avQ(art, 78);
}

/** atlas zh 目录音频文件直链(预生成引导音等, 名含扩展名) */
export function audioZhFile(name: string): string {
    return BASE_URL + '/atlas/audio/zh/' + name;
}

/** v65 过关专属鼓励句朗读直链: /atlas/audio/enc/enc-<art>.mp3(英文句,
 *  服务器 edge-tts 预生成, atlas_audio variant 白名单放行 "enc")。
 *  v77: 句子重造后音频文件换内容不换名, ?v=76 突破 Cocos loadRemote
 *  本机缓存(旧包期间下载的旧句 mp3 同 URL 命中旧缓存=新文字旧语音)。
 *  v158: A2 段 472 句二次重造, 同坑 ?v=77 再突破一次。
 *  v212: 覆盖词用配置室下发的 av 破缓存, 其余词 baked 78。 */
export function encUrl(art: string): string {
    return BASE_URL + '/atlas/audio/enc/enc-' + art.toLowerCase() + '.mp3'
        + avQ(art, 78);
}

/** v65 鼓励句中文翻译朗读直链: /atlas/audio/enc/enczh-<art>.mp3。 */
export function encZhUrl(art: string): string {
    return BASE_URL + '/atlas/audio/enc/enczh-' + art.toLowerCase() + '.mp3'
        + avQ(art, 78);
}

/** v198 词图书英文释义朗读直链: /atlas/audio/def/def-<art>.mp3(语料库
 *  第一义项英文释义 edge-tts 预生成, JennyNeural -10% 同 enc 音色, ruci
 *  v1.0.0.502 atlas_audio variant 白名单放行 "def")。?v=79 供日后释义
 *  修订同坑破缓存(与 enc/encZh 同规)。 */
export function defUrl(art: string): string {
    return BASE_URL + '/atlas/audio/def/def-' + art.toLowerCase() + '.mp3?v=79';
}

/** v198 词图书英文释义批量: POST /mgapi/wordbook/defs {words<=400} →
 *  {ok, defs={词: 第一义项英文释义}}(与 /corpus/export.epub 同源口径)。
 *  客户端本地缓存(mg_wb_defs_v1)逐词合并; 功能词等无释义词不在 defs 里。 */
export function wordbookDefs(words: string[]): Promise<any> {
    return authReq('POST', '/mgapi/wordbook/defs', {words: words});
}

/** v200 词图书本机朗读文本组(iOS 壳**纯合成**, 用户拍板「全部都本地
 *  朗读」): [单词显示形, 英文释义?, 英文例句?] 纯文本——零网络音频零
 *  AVPlayer, 单词用 dispWord 专有名词大写形(Monday/I 等 TTS 读得对),
 *  释义=语料库 def_en, 例句=enc 文本; 载荷纯文本小体量(v55 教训:
 *  ~1MB 混合载荷疑似 WKScriptMessage 大载荷静默丢=全哑)。 */
export function wbSpeakItems(wordText: string, defText: string,
                             encText: string): string[] {
    const out = [wordText];
    const d = (defText || '').trim();
    if (d) out.push(d);
    const e = (encText || '').trim();
    if (e) out.push(e);
    return out;
}

/** v193 内置音效远端兜底直链: /atlas/audio/sfx/<name>(clear/coin/right/
 *  click/wrong.wav + praise_en.mp3, atlas_audio variant 白名单放行 "sfx",
 *  与词音同一条 atlas 链)。cards 分包没就绪或本地加载失败时 sfx() 走此链
 *  (mglog 12-28 实证分包持续 rt=3 期间音效曾全哑)。 */
export function sfxUrl(name: string): string {
    return BASE_URL + '/atlas/audio/sfx/' + name;
}

/** v213 音效固化主路径: 主包根 audio/sfx/<name> 平台原生直连——包内物理
 *  文件随版本更新必带, 零网络/零分包/零 bundle 注册依赖(微信构建曾剔
 *  resources bundle(round8 教训)且 cards 分包弱网首下动辄分钟级, 音效
 *  不再押任何资源链; 文件由构建后处理从 assets/cards/sfx 复制进产物)。
 *  微信 InnerAudioContext({useWebAudioImplement:true}) 短音效低延迟,
 *  每次 new 实例播完销毁(高频连点可重叠); H5/iOS 壳 new Audio 直播
 *  (相对路径相对 index.html, 三端包根一致)。onFail 单发, 失败落原链
 *  (cards 分包 -> /atlas/audio/sfx 远端)兜底。 */
export function sfxRaw(name: string, onFail?: () => void): void {
    let fired = false;
    const fail = () => { if (!fired) { fired = true; if (onFail) onFail(); } };
    try {
        if (typeof wx !== 'undefined' && (wx as any).createInnerAudioContext) {
            const ctx = (wx as any).createInnerAudioContext({ useWebAudioImplement: true });
            ctx.onError(() => { try { ctx.destroy(); } catch (e) { /* ignore */ } fail(); });
            ctx.onEnded(() => { try { ctx.destroy(); } catch (e) { /* ignore */ } });
            ctx.src = 'audio/sfx/' + name;
            ctx.play();
        } else {
            const a = new Audio('audio/sfx/' + name);
            a.onerror = () => fail();
            const p = a.play();
            if (p && p.catch) p.catch(() => fail());
        }
    } catch (e) {
        fail();
    }
}

/**
 * 远程诊断上报(v27 真机排障): POST /mgapi/mglog 落服务器 mglog.jsonl。
 * 真机黑盒崩溃栈/分包失败原因直接进服务器日志, 不再依赖扫码人读屏转录;
 * v138(web 版): 走平台适配层(plat=wx|WebShim), H5/iOS App(WKWebView) 环境
 * 同样上报——iOS 排障与微信真机同等待遇; localhost 预览跨域发不出去也
 * 静默无妨。fire-and-forget, 失败静默, 永不影响游戏逻辑。
 */
export function mgReport(tag: string, extra?: any): void {
    try {
        plat.request({
            url: BASE_URL + '/mgapi/mglog',
            method: 'POST',
            data: { tag: tag, extra: extra || {} },
            header: {'content-type': 'application/json'},
            success() { /* 忽略 */ },
            fail() { /* 忽略 */ },
        });
    } catch (e) { /* 忽略 */ }
}
