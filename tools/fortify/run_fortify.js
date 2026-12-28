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
  patchCardsSubpackage(DST);
  patchResizable(DST);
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

// v190(2026-12-28): PC 微信最大化不再自动全屏——用户「微信小游戏电脑上,
// 点击最大化, 不能自动全屏了」。本工程 game.json 从未声明 resizable(全仓
// git 历史零命中), 早年 PC 拖拽/最大化重排(v138~v146 resize 三重保险时代)
// 一直能用=旧版 PC 微信客户端不强制该校验; 用户机器客户端升级后按默认
// false 收紧——OS 窗口照常最大化, 但平台不再 reflow 游戏视口/canvas,
// 引擎 visibleSize 不变, 三重保险全部空转。修复=game.json 声明
// resizable:true(官方字段, 仅 PC 微信生效, 声明后拖拽/最大化且引擎收到
// 窗口尺寸变化; 手机端零影响)。Cocos 构建器每次重新生成 game.json 且无
// 此项配置入口, 故与 cards 分包声明同点在加固流水线补, 上传/预览必经。
function patchResizable(dir) {
  const gj = path.join(dir, 'game.json');
  const g = JSON.parse(fs.readFileSync(gj, 'utf-8'));
  if (g.resizable !== true) {
    g.resizable = true;
    fs.writeFileSync(gj, JSON.stringify(g, null, 2));
    console.log('[patch] game.json resizable=true (PC 最大化/拖拽窗口)');
  }
}
