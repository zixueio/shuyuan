/** v140 旋转横屏探针(playwright-core + 系统 Edge): 720x1280 竖长窗口
 *  (visW=720<1280, 模拟 PC 微信小游戏默认窗口)——解锁新词卡→进关→点 🔄
 *  旋转→验证 root.angle=-90+旋转态点击翻卡→点 🔄 转回竖屏。
 *  用法: node tools/webapp_probe_rot.js <url> <tag> */
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8099/';
const TAG = process.argv[3] || 'rot';
(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    });
    const page = await browser.newPage({ viewport: { width: 720, height: 1280 } });
    let errors = [];
    page.on('pageerror', e => errors.push('PAGEERROR:' + String(e).slice(0, 300)));
    await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(11000);
    const cx = 360, cy = 640;   // s = 1 (1280 高视口)
    // 轮询新词卡解锁(开始本关绿钮)再点
    for (let i = 0; i < 25; i++) {
        await page.waitForTimeout(1000);
        const st = await page.evaluate(() => {
            const ccl = window.cc;
            if (!ccl) return 'nocc';
            let nw = null;
            const find = (n) => { if (n.name === 'nwcard') nw = n; n.children.forEach(find); };
            find(ccl.director.getScene());
            if (!nw) return 'closed';
            let lab = '';
            const walk = (n) => {
                const L = n.getComponent(ccl.Label);
                if (L && /开始|听完/.test(L.string)) lab = L.string;
                n.children.forEach(walk);
            };
            walk(nw);
            return 'open:' + lab;
        });
        if (st === 'closed') break;
        if (st.indexOf('开始本关') >= 0) { await page.mouse.click(cx + 135, cy + 310); }
    }
    await page.waitForTimeout(1500);
    // 点 🔄(竖屏位 design(-255,-605) -> screen(105,1245)) → 旋转横屏
    await page.mouse.click(105, 1245);
    await page.waitForTimeout(1500);
    const angle = await page.evaluate(() => {
        const ccl = window.cc;
        let rootN = null;
        const find = (n) => { if (n.name === 'root' && n.parent && n.parent.name === 'Canvas') rootN = n; n.children.forEach(find); };
        find(ccl.director.getScene());
        return rootN ? { angle: rootN.angle, scale: rootN.scale.x } : null;
    });
    console.log('ROOT_AFTER_TOGGLE:', JSON.stringify(angle));
    await page.screenshot({ path: `tools/webapp_${TAG}_1_rotated.png` });
    // 旋转态像素换算: pixel=(cx+oy*k, cy+ox*k)(内容顶边朝屏幕右)。
    // 卡世界设计(160,-78)/(500,-78) → (316,730)/(316,921); 点第一张
    await page.mouse.click(316, 730);
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `tools/webapp_${TAG}_2_flip.png` });
    // 点 🔄 转回: 旋转态按钮 design(-(effW/2-88),-605)=-1050 ->
    // pixel=(360+(-605)*k, 640+(-1050)*k) = (20,50)(屏幕左上角)
    await page.mouse.click(20, 50);
    await page.waitForTimeout(1500);
    const angle2 = await page.evaluate(() => {
        const ccl = window.cc;
        let rootN = null;
        const find = (n) => { if (n.name === 'root' && n.parent && n.parent.name === 'Canvas') rootN = n; n.children.forEach(find); };
        find(ccl.director.getScene());
        return rootN ? { angle: rootN.angle, scale: rootN.scale.x } : null;
    });
    console.log('ROOT_AFTER_TOGGLE_BACK:', JSON.stringify(angle2));
    await page.screenshot({ path: `tools/webapp_${TAG}_3_back.png` });
    console.log('ERRORS:', JSON.stringify(errors.slice(0, 5)));
    await browser.close();
    console.log('ROT_PROBE_OK');
})().catch(e => { console.error('ROT_PROBE_FAIL:', String(e).slice(0, 400)); process.exit(1); });
