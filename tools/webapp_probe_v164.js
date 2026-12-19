/** v163 体感三形态探针: side(PC 宽窗 1600x900, 盒左缘 14/110) /
 *  rot(iPhone 旋转横屏 402x874+iPhone UA, 盒 left:330/top:10 rotate(90°))
 *  port(竖屏 402x874, 𓀠 入口, 盒 14/172)。
 *  用法: node tools/webapp_probe_v163.js <url> <tag> <side|rot|port> */
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8099/';
const TAG = process.argv[3] || 'v164';
const MODE = process.argv[4] || 'side';
(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    });
    const wide = MODE === 'side';
    const page = await browser.newPage({
        viewport: wide ? { width: 1600, height: 900 } : { width: 402, height: 874 },
        userAgent: wide ? undefined
            : 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) '
            + 'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    });
    let errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => errors.push('PAGEERROR:' + String(e).slice(0, 300)));
    const cx = wide ? 800 : 201, cy = wide ? 450 : 437;
    const s = wide ? 900 / 1280 : 402 / 720;
    await page.addInitScript(() => {
        try { localStorage.setItem('flip_prog_v1', '{"level":5}'); } catch (e) { /* 忽略 */ }
    });
    await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(15000);
    // 关新词卡(开始本关 design 135,-310 中心下方)
    for (let i = 0; i < 25; i++) {
        await page.waitForTimeout(1000);
        const st = await page.evaluate(() => {
            const ccl = window.cc;
            if (!ccl) return 'nocc';
            let nw = null;
            const find = (n) => { if (n.name === 'nwcard') nw = n; n.children.forEach(find); };
            find(ccl.director.getScene());
            return nw ? 'open' : 'closed';
        });
        if (st === 'closed') break;
        await page.mouse.click(cx + 135 * s, cy + 310 * s);
    }
    await page.waitForTimeout(1500);
    // rot: 先点 ↻(竖屏裸符号 design -200,575)
    if (MODE === 'rot') {
        const lp = await page.evaluate(() => {
            const ccl = window.cc;
            let out = null;
            const walk = (n) => {
                const L = n.getComponent && n.getComponent(ccl.Label);
                if (L && L.string === '↻' && n.children.length === 0) {
                    out = { x: Math.round(n.position.x), y: Math.round(n.position.y), active: n.active };
                }
                n.children.forEach(walk);
            };
            walk(ccl.director.getScene());
            return out;
        });
        console.log('LANDBTN:', JSON.stringify(lp));
        await page.mouse.click(cx + lp.x * s, cy - lp.y * s);
        await page.waitForTimeout(2500);
    }
    // 找入口: side/rot=动作胶囊(dump label 的 parent), port=𓀠 裸符号(自身)
    const entry = await page.evaluate((mode) => {
        const ccl = window.cc;
        let out = null;
        const walk = (n) => {
            const L = n.getComponent && n.getComponent(ccl.Label);
            if (mode === 'port' && L && L.string === '\u{13020}') {
                out = { x: Math.round(n.position.x), y: Math.round(n.position.y), active: n.active };
            }
            if (mode !== 'port' && L && L.string === '动作' && n.parent
                && n.parent.position && (n.parent.position.x || n.parent.position.y)) {
                out = { x: Math.round(n.parent.position.x), y: Math.round(n.parent.position.y), active: n.parent.active };
            }
            n.children.forEach(walk);
        };
        walk(ccl.director.getScene());
        return out;
    }, MODE);
    console.log('ENTRY(' + MODE + '):', JSON.stringify(entry));
    if (!entry || !entry.active) {
        console.log('ASSERT_FAIL 入口不可见');
        await page.screenshot({ path: `tools/webapp_${TAG}_err.png` });
        await browser.close();
        process.exit(2);
    }
    // 点击坐标: 竖屏/旋转同用 content→css 公式(rot: css_x=(y·k+vw/2)·sx,
    // css_y=(640+x·k)·sy; portrait: cx+x·fs, cy−y·fs)
    let sx, sy;
    if (MODE === 'rot') {
        const visW = Math.round(1280 * 402 / 874);
        const k = visW / 1280;
        sx = (entry.y * k + visW / 2) * (402 / visW);
        sy = (640 + entry.x * k) * (874 / 1280);
    } else {
        sx = cx + entry.x * s;
        sy = cy - entry.y * s;
    }
    console.log('CLICK at', Math.round(sx), Math.round(sy));
    await page.mouse.click(sx, sy);
    let dom = null;
    for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(1000);
        dom = await page.evaluate(() => {
            const v = document.querySelector('video');
            if (!v) return null;
            const box = v.parentElement;
            const st = box.querySelector('div');
            const vd = v.style.transform || '';
            return {
                hasVideo: !!v, dims: v.videoWidth + 'x' + v.videoHeight,
                boxTransform: (box.style.transform || 'none').slice(0, 46),
                videoTransform: vd.slice(0, 46),
                left: box.style.left, top: box.style.top,
                status: st ? st.textContent : '',
            };
        });
        if (dom && dom.status) break;
    }
    console.log('DOM:', JSON.stringify(dom));
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `tools/webapp_${TAG}_3_${MODE}.png` });
    console.log('ERRORS:', JSON.stringify(errors.slice(0, 10)));
    await browser.close();
    const expect = {
        side: { left: '14px', top: '110px', tf: 'none' },
        rot: { left: '388px', top: '125px', tf: 'rotate(90deg)' },
        port: { left: '14px', top: '170px', tf: 'none' },
    }[MODE];
    const vt = MODE === 'side' ? 'scaleX(-1)' : 'scaleX(-1) rotate(90deg)';
    const ok = dom && dom.hasVideo && dom.status
        && dom.left === expect.left && dom.top === expect.top
        && dom.boxTransform.indexOf(expect.tf) >= 0
        && dom.videoTransform.indexOf(vt) >= 0;
    console.log(ok ? 'PROBE_OK' : 'ASSERT_FAIL expect=' + JSON.stringify(expect));
    process.exit(ok ? 0 : 2);
})().catch(e => { console.error('PROBE_FAIL:', String(e).slice(0, 400)); process.exit(1); });
