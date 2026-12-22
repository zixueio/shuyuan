const path = require('path');
const fs = require('fs');
const { protect } = require('minigame-code-fortify-cli');

const ROOT = path.resolve(__dirname, '..', '..');
const SRC = path.join(ROOT, 'build', 'wechatgame');
const DST = path.join(ROOT, 'build', 'wechatgame_fortified');

async function main() {
  if (!fs.existsSync(path.join(SRC, 'game.json'))) {
    throw new Error('workDir 不是有效小游戏包(缺 game.json): ' + SRC);
  }
  // CLI 只往 outputDir 写加固 js+map, 不整包拷贝 → 先整包复制再被加固产物覆盖
  fs.rmSync(DST, { recursive: true, force: true });
  fs.cpSync(SRC, DST, { recursive: true });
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
