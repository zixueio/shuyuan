/** v138 横屏探针(playwright-core + 系统 Edge): 1600x900 宽视口(visW≈2276
 *  触发横屏) 截图验证 横屏卡阵放大+进度栏左移+新词卡遮罩全宽; 附 402x874
 *  竖屏回归(不触发横屏)。用法: node tools/webapp_probe_land.js <url> <tag> */
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8099/';
const TAG = process.argv[3] || 'land';
(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    });
    let errors = [];
    const mk = async (w, h, tag, doFlip) => {
        const page = await browser.newPage({ viewport: { width: w, height: h } });
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
        page.on('pageerror', e => errors.push('PAGEERROR:' + String(e).slice(0, 300)));
        await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
        await page.waitForTimeout(12000);
        await page.screenshot({ path: `tools/webapp_${tag}_1_boot.png` });
        // 关前新词卡居中, 开始本关钮设计(135,-310): 屏幕 y=中心-design*(h/1280)
        // (Cocos 设计 y 向上, 屏幕 y 向下); v44 解锁门=中文朗读播完(离线兜底
        // 2500ms, 线上=音频时长+400ms)——轮询到绿钮「开始本关」再点
        const cx = w / 2, cy = h / 2, s = h / 1280;
        for (let i = 0; i < 25; i++) {
            await page.waitForTimeout(1000);
            const st = await page.evaluate(() => {
                const ccl = window.cc;
                if (!ccl) return 'nocc';
                let nw = null;
                const find = (n) => {
                    if (n.name === 'nwcard') nw = n;
                    n.children.forEach(find);
                };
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
            if (st.indexOf('开始本关') >= 0) {
                await page.mouse.click(cx + 135 * s, cy + 310 * s);
            }
        }
        await page.screenshot({ path: `tools/webapp_${tag}_2_level.png` });
        if (doFlip) {
            // 横屏: 卡区中心设计(330,-78), 2 卡局部 ±200 → 世界 x 132/528
            await page.mouse.click(cx + 132 * s, cy + 78 * s);
            await page.waitForTimeout(1500);
            await page.mouse.click(cx + 528 * s, cy + 78 * s);
            await page.waitForTimeout(2000);
            await page.screenshot({ path: `tools/webapp_${tag}_3_match.png` });
            // 缩窗口(1536x800)验证 resize 重排
            await page.setViewportSize({ width: 1536, height: 800 });
            await page.waitForTimeout(2500);
            await page.screenshot({ path: `tools/webapp_${tag}_4_resize.png` });
        }
        await page.close();
    };
    await mk(1600, 900, `${TAG}_L`, true);      // 16:9 宽屏=横屏模式
    await mk(402, 874, `${TAG}_P`, false);      // 手机比例=竖屏回归
    console.log('ERRORS:', JSON.stringify(errors.slice(0, 10)));
    await browser.close();
    console.log('PROBE_OK');
})().catch(e => { console.error('PROBE_FAIL:', String(e).slice(0, 400)); process.exit(1); });
