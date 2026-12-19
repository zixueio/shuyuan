/** v162 体感旋转横屏探针(iPhone 形态): 402x874 竖屏视口 boot → 点 ↻ 进
 *  旋转侧栏档(rotCur=true, root -90°) → 旋转映射坐标点「动作」钮 → 断言
 *  覆盖层 rotate(90deg)/钉页面底缘。用法: node tools/webapp_probe_v162rot.js <url> <tag> */
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8099/';
const TAG = process.argv[3] || 'v162rot';
(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    });
    // iPhone UA=isPC() 判 false(桌面 UA 含 Windows 无 Mobile 关键字),
    // 手机才走旋转横屏(v143)
    const page = await browser.newPage({ viewport: { width: 402, height: 874 },
        userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) '
            + 'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' });
    let errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => errors.push('PAGEERROR:' + String(e).slice(0, 300)));
    await page.addInitScript(() => {
        try { localStorage.setItem('flip_prog_v1', '{"level":5}'); } catch (e) { /* 忽略 */ }
    });
    await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(15000);
    // 竖屏 boot: 关新词卡
    for (let i = 0; i < 25; i++) {
        await page.waitForTimeout(1000);
        const st = await page.evaluate(() => {
            const ccl = window.cc;
            if (!ccl) return 'nocc';
            let nw = null;
            const find = (n) => { if (n.name === 'nwcard') nw = n; n.children.forEach(find); };
            find(ccl.director.getScene());
            if (!nw) return 'closed';
            return 'open';
        });
        if (st === 'closed') break;
        // 新词卡「开始本关」钮竖屏位(design 135,-310 中心下方)
        const fs = 402 / 720;   // root fitS(visW/720=0.818)x高度折算(402/589)=402/720 复合
        // nwGo 在卡内下排 design y=-310(中心下方), 屏幕位=cy+310·fs
        await page.mouse.click(201 + 135 * fs, 437 + 310 * fs);
    }
    await page.waitForTimeout(1500);
    // 点 ↻ 进横屏(竖屏位 landBtn 设计 (-200,575))
    const lpos = await page.evaluate(() => {
        const ccl = window.cc;
        let out = null;
        const walk = (n) => {
            const L = n.getComponent && n.getComponent(ccl.Label);
            // ↻ 裸符号是 label 直接挂 root, 取自身坐标(不是 button 的 label 子节点)
            if (L && L.string === '↻' && n.children.length === 0) {
                out = { x: Math.round(n.position.x), y: Math.round(n.position.y), active: n.active };
            }
            n.children.forEach(walk);
        };
        walk(ccl.director.getScene());
        return out;
    });
    console.log('LANDBTN(portrait):', JSON.stringify(lpos));
    if (!lpos || !lpos.active) { console.log('ASSERT_FAIL landBtn'); await browser.close(); process.exit(2); }
    const fs = 402 / 720;   // root fitS(visW/720=0.818)x高度折算(402/589)=402/720 复合
    const cx = 201, cy = 437;
    await page.mouse.click(cx + lpos.x * fs, cy - lpos.y * fs);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `tools/webapp_${TAG}_1_after_toggle.png` });
    // 旋转态: 内容(x,y)->可见(y*k, -x*k), css=(vis+half)*cssScale
    const visW = Math.round(1280 * 402 / 874);   // 视口设计宽=FIXED_HEIGHT 折算(=589), landVisW 基于它
    const k = visW / 1280;
    const sxk = 402 / visW, syk = 874 / 1280;
    // 旋转映射: content(x,y)->可见(y·k, -x·k), css_y 用 (640 - y_vis)·s
    const toScreen = (x, y) => ({ sx: (y * k + visW / 2) * sxk, sy: (1280 / 2 + x * k) * syk });
    const gpos = await page.evaluate(() => {
        const ccl = window.cc;
        let out = null;
        const walk = (n) => {
            const L = n.getComponent && n.getComponent(ccl.Label);
            if (L && L.string === '动作' && n.parent) {
                const p = n.parent;
                out = { x: Math.round(p.position.x), y: Math.round(p.position.y), active: p.active };
            }
            n.children.forEach(walk);
        };
        walk(ccl.director.getScene());
        return out;
    });
    console.log('GESTBTN(rotated):', JSON.stringify(gpos));
    if (!gpos || !gpos.active) { console.log('ASSERT_FAIL gestBtn not visible in rotated side'); await page.screenshot({ path: `tools/webapp_${TAG}_err.png` }); await browser.close(); process.exit(2); }
    const sc = toScreen(gpos.x, gpos.y);
    console.log('CLICK rotated screen at', Math.round(sc.sx), Math.round(sc.sy));
    await page.mouse.click(sc.sx, sc.sy);
    let dom = null;
    for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(1000);
        dom = await page.evaluate(() => {
            const v = document.querySelector('video');
            if (!v) return null;
            const box = v.parentElement;
            const st = box.querySelector('div');
            return {
                hasVideo: !!v,
                dims: v.videoWidth + 'x' + v.videoHeight,
                transform: (box.style.transform || 'none').slice(0, 46),
                left: box.style.left, top: box.style.top,
                w: box.style.width, h: box.style.height,
                status: st ? st.textContent : '',
            };
        });
        if (dom && dom.status) break;
    }
    console.log('DOM:', JSON.stringify(dom));
    await page.waitForTimeout(1200);
    await page.screenshot({ path: `tools/webapp_${TAG}_2_land.png` });
    console.log('ERRORS:', JSON.stringify(errors.slice(0, 10)));
    await browser.close();
    const ok = dom && dom.hasVideo && dom.status
        && dom.transform.indexOf('rotate(90deg)') >= 0;
    console.log(ok ? 'PROBE_OK' : 'ASSERT_FAIL');
    process.exit(ok ? 0 : 2);
})().catch(e => { console.error('PROBE_FAIL:', String(e).slice(0, 400)); process.exit(1); });
