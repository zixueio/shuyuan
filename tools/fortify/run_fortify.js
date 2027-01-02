const path = require('path');
const fs = require('fs');
const { protect } = require('minigame-code-fortify-cli');

const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, 'build', 'wechatgame');
// v186: 原 wechatgame_fortified 目录被残留 IDE 进程占住删不掉(EPERM),
// 输出目录临时换 fortified2——目录句柄释放后可改回
// v190: fortified2 又被握住(疑似 upload CLI 的 IDE 服务进程残留句柄,
// 用户 WeChatAppEx 在跑不能杀)——输出目录再换 fortified3, ship $pkg 同步
const DST = path.join(ROOT, 'build', 'wechatgame_fortified3');

async function main() {
  if (!fs.existsSync(path.join(SRC, 'game.json'))) {
    throw new Error('workDir 不是有效小游戏包(缺 game.json): ' + SRC);
  }
  // CLI 只往 outputDir 写加固 js+map, 不整包拷贝 → 先整包复制再被加固产物覆盖
  fs.rmSync(DST, { recursive: true, force: true });
  fs.cpSync(SRC, DST, { recursive: true });
  patchSfxBackup(DST);
  patchCardsSubpackage(DST);
  patchPcDisplayMode(DST);
  const ok = await protect(SRC, DST, {
    secretConfigPath: path.join(__dirname, 'id_rsa.conf'),
    protectConfigPath: path.join(__dirname, 'code.fortify.config.json'),
    networkOptions: { timeout_minute: 30 },
  });
  if (!ok) process.exit(1);
  // CLI 把原始未混淆备份写成 <file>.bak 留在产物目录里——绝不能随包上传
  const stripBak = dir => {
    for (const name of fs.readdirSync(dir)) {
      const p = path.join(dir, name);
      if (fs.statSync(p).isDirectory()) stripBak(p);
      else if (name.endsWith('.bak')) fs.rmSync(p);
    }
  };
  stripBak(DST);
  console.log('[fortify] DONE -> ' + DST);
}

main().catch(e => { console.error(e); process.exit(1); });

// v186(2026-12-28): 微信平台收紧主包 4MB 源码校验——同构包 11:14 upload
// 0.0.187 成功, 11:53 起被服务端拒「main package source size 17459KB
// exceed max limit 4096KB」。cards bundle(13.5MB 图解词典资源)按构建配置
// compressionType=subpackage 本该是分包, 但 Cocos 3.8.8 构建器恒把它发在
// 主包 assets/cards 且 game.json/settings.json 从不声明。这里把三件补齐:
// ①game.json subpackages += {name:cards, root:assets/cards/}
// ②src/settings.json assets.subpackages 列表 += cards(引擎据此走
//   wx.loadSubpackage 路由)
// ③assets/cards/game.js 注释存根——微信分包 root 必须含 game.js 文件
//   否则编译报「未找到 /assets/cards/game.js」; bundle 真入口是构建器
//   发的 index.js, 存根不被引擎执行
// 主包随之 17459KB→~3.6MB(<4MB); 预览包 devtool 会剥 cards 内容属既有
// 已知行为(FlipCard.ts 预览剥包注释), 体验版/正式版完整。
function patchCardsSubpackage(dir) {
  const gj = path.join(dir, 'game.json');
  const g = JSON.parse(fs.readFileSync(gj, 'utf-8'));
  // v193: post_build_wechat.py 已原生重构(cards 移 subpackages/cards/+
  // 注册 game.json/settings.json+分包根 game.js)——已声明则只校验不再硬补;
  // 旧结构(assets/cards)仍走 legacy 三件补齐
  const declared = (g.subpackages || []).find(s => s.name === 'cards');
  if (declared) {
    const rootDir = path.join(dir, declared.root);
    if (!fs.existsSync(path.join(rootDir, 'game.js'))) {
      throw new Error('cards 分包根缺 game.js: ' + declared.root);
    }
    console.log('[patch] cards subpackage already native (' + declared.root + ')');
    return;
  }
  if (!g.subpackages.some(s => s.name === 'cards')) {
    g.subpackages.push({ name: 'cards', root: 'assets/cards/' });
    fs.writeFileSync(gj, JSON.stringify(g, null, 2));
  }
  const sj = path.join(dir, 'src', 'settings.json');
  const s = JSON.parse(fs.readFileSync(sj, 'utf-8'));
  const lst = s.assets && s.assets.subpackages;
  if (Array.isArray(lst) && !lst.includes('cards')) {
    lst.splice(1, 0, 'cards');   // internal 之后 main 之前
    fs.writeFileSync(sj, JSON.stringify(s));
  }
  const stub = path.join(dir, 'assets', 'cards', 'game.js');
  if (!fs.existsSync(stub)) {
    fs.writeFileSync(stub,
      '// cards bundle subpackage stub (engine loads index.js via bundle config)\n');
  }
  console.log('[patch] cards subpackage declared (game.json+settings+game.js stub)');
}

// v213(2027-01-02) 音效固化: 主包根 audio/sfx/ 6 枚——mgapi.sfxRaw 平台
// 原生直连播放的物理文件(与 assets/cards/sfx 同源), 主包文件=版本更新
// 必带, 音效与分包/网络彻底解耦(此前「有时候没有音效」根因: 声音只押
// cards 分包+远端两条都可能失败的路)。源=仓库 assets/cards/sfx, Cocos
// 构建器不带非 assets 目录, 构建后补拷; 少于 6 枚直接 fail 防哑包上传。
function patchSfxBackup(dir) {
  const src = path.join(ROOT, 'assets', 'cards', 'sfx');
  const dst = path.join(dir, 'audio', 'sfx');
  fs.mkdirSync(dst, { recursive: true });
  let n = 0;
  for (const f of fs.readdirSync(src)) {
    if (!/\.(wav|mp3)$/i.test(f)) continue;
    fs.copyFileSync(path.join(src, f), path.join(dst, f));
    n += 1;
  }
  if (n < 6) throw new Error('[patch] audio/sfx 固化不全: ' + n + '/6 (检查 assets/cards/sfx)');
  console.log('[patch] audio/sfx backup files: ' + n);
}

// v191(2026-12-28): PC 微信最大化不再自动全屏(二轮修正)——官方 PC 适配
// 指南(minigame/dev/guide/open-ability/pc-adapter.html)明载: 未适配小游戏
// 「无法在 PC 端切换窗口尺寸, 总是以手机尺寸 414x736 显示」, 适配=game.json
// 声明 displayMode 字段(mobile=736x414 不拉伸/pad=1024x768 不拉伸/
// desktop=1024x768 可等比例拉伸)。mglog 实证 0.0.193(ver=190, resizable:
// true)已到用户机器(16:46~16:49 四次 boot)而视口仍 411x730/430x932=
// resizable 被平台无视——小游戏适配不走 resizable(那是小程序 app.json
// 的字段), 正解是 displayMode:"desktop"(基础库要求 2.26.1+, 用户 3.18.3
// 达标)。desktop 模式下 PC 初始窗 1024x768(FIXED_HEIGHT 可见设计宽
// ~1707), 最大化 1920x1080 视窗→可见 ~2286>LAND_MIN_W 自动横屏大卡阵,
// 引擎侧 wx.onWindowResize 注册已在(cc.js 实证)+游戏侧 v141 三重保险
// 兜底全就绪。resizable:true 保留(小程序字段, 小游戏侧未知字段被忽略,
// 无害)。Cocos 构建器每次重新生成 game.json 且无此项配置入口, 故与
// cards 分包声明同点在加固流水线补, 上传/预览必经。
function patchPcDisplayMode(dir) {
  const gj = path.join(dir, 'game.json');
  const g = JSON.parse(fs.readFileSync(gj, 'utf-8'));
  let changed = false;
  if (g.displayMode !== 'desktop') {
    g.displayMode = 'desktop';
    changed = true;
  }
  if (g.resizable !== true) {
    g.resizable = true;
    changed = true;
  }
  if (changed) {
    fs.writeFileSync(gj, JSON.stringify(g, null, 2));
    console.log('[patch] game.json displayMode=desktop+resizable=true (PC 大屏适配)');
  }
}
