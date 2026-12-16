/** 引擎视口调试探针: 402x874 视口, 读 cc.view/canvas 实际数据 */
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8099/';
(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    });
    const page = await browser.newPage({ viewport: { width: 402, height: 874 } });
    await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(14000);
    const dbg = await page.evaluate(() => {
        try {
            const v = cc.view;
            const c = document.getElementById('GameCanvas');
            const r = c.getBoundingClientRect();
            const g = document.getElementById('GameDiv');
            const gr = g.getBoundingClientRect();
            return JSON.stringify({
                vis: v.getVisibleSize(),
                design: v.getDesignResolutionSize(),
                rect: { x: r.x, y: r.y, w: r.width, h: r.height },
                aw: c.width, ah: c.height,
                gd: { x: gr.x, y: gr.y, w: gr.width, h: gr.height },
                gstyle: { w: g.style.width, h: g.style.height },
                iw: innerWidth, ih: innerHeight, dpr: devicePixelRatio,
            });
        } catch (e) { return 'ERR ' + e; }
    });
    console.log('DBG:', dbg);
    await browser.close();
    console.log('DBG_OK');
})().catch(e => { console.error('FAIL:', String(e).slice(0, 300)); process.exit(1); });
