/** web-mobile H5 探针(playwright-core + 系统 Edge): 打开本地/线上构建,
 *  截图验证主界面/翻卡/登录链。用法: node tools/webapp_probe.js <url> <tag> */
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8099/';
const TAG = process.argv[3] || 'local';
(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    });
    const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
    let errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => errors.push('PAGEERROR: ' + String(e).slice(0, 300)));
    await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(15000);                       // 等游戏加载+登录链+发卡
    await page.screenshot({ path: `tools/webapp_${TAG}_1_main.png` });
    console.log(`SHOT1_DONE`);
    // v128 关前新词卡: 点「开始本关」绿钮(右下 ~(490,948)) 关卡才发牌
    await page.mouse.click(490, 948);
    await page.waitForTimeout(2000);
    // 第 1 关 2 卡: 词卡(-200,0) 图卡(200,0), 画布中心=屏幕(360,640)
    await page.mouse.click(160, 640);
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `tools/webapp_${TAG}_2_flip.png` });
    console.log(`SHOT2_DONE`);
    await page.mouse.click(560, 640);                       // 右图卡尝试配对
    await page.waitForTimeout(1800);
    await page.screenshot({ path: `tools/webapp_${TAG}_3_match.png` });
    console.log(`SHOT3_DONE`);
    console.log('ERRORS:', JSON.stringify(errors.slice(0, 10)));
    await browser.close();
    console.log('PROBE_OK');
})().catch(e => { console.error('PROBE_FAIL:', String(e).slice(0, 400)); process.exit(1); });
