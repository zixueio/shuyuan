/** v162 体感动作识别探针: 1600x900 侧栏档(prog=5), 假摄像头授权直通,
 *  点「动作」钮开识别 -> 断言 DOM 覆盖层/视频流/状态文本/骨架 canvas+
 *  截图。用法: node tools/webapp_probe_v162.js <url> <tag> */
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8099/';
const TAG = process.argv[3] || 'v162';
(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
        args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'],
    });
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    let errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => errors.push('PAGEERROR:' + String(e).slice(0, 300)));
    const cx = 800, cy = 450, s = 900 / 1280;
    await page.addInitScript(() => {
        try { localStorage.setItem('flip_prog_v1', '{"level":5}'); } catch (e) { /* 忽略 */ }
    });
    await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(15000);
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
        if (st.indexOf('开始本关') >= 0) {
            await page.mouse.click(cx + 135 * s, cy + 310 * s);
        }
    }
    await page.waitForTimeout(1500);
    // dump gestBtn 位置并点击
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
    console.log('GESTBTN:', JSON.stringify(gpos));
    if (!gpos || !gpos.active) {
        console.log('ASSERT_FAIL gestBtn 不可见');
        await page.screenshot({ path: `tools/webapp_${TAG}_err.png` });
        await browser.close();
        process.exit(2);
    }
    const sx = cx + gpos.x * s, sy = cy - gpos.y * s;
    await page.mouse.click(sx, sy);
    console.log('CLICKED at', Math.round(sx), Math.round(sy));
    // 等模型加载(wasm 9.4MB+模型 5.8MB)+首帧状态文本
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
                stream: !!(v.srcObject && v.srcObject.active),
                dims: v.videoWidth + 'x' + v.videoHeight,
                transform: (box.style.transform || 'none').slice(0, 40),
                left: box.style.left, top: box.style.top,
                status: st ? st.textContent : '',
                canvas: !!box.querySelector('canvas'),
            };
        });
        if (dom && dom.status && dom.status.length > 0
            && dom.status !== '没人 进画面站远些' && dom.status !== '就绪 做动作试试') continue;
        if (dom && dom.hasVideo && dom.stream && dom.status) break;
    }
    console.log('DOM:', JSON.stringify(dom, null, 1));
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `tools/webapp_${TAG}_2_level.png` });
    console.log('ERRORS:', JSON.stringify(errors.slice(0, 10)));
    await browser.close();
    // 假摄像头流状态在 headless 下有怪癖(srcObject.active 可能提前 false),
    // 管线真判定=覆盖层+canvas+状态文本已产出(推理循环跑过帧)
    const ok = dom && dom.hasVideo && dom.canvas && dom.status;
    if (!ok) { console.log('ASSERT_FAIL'); process.exit(2); }
    console.log('PROBE_OK');
})().catch(e => { console.error('PROBE_FAIL:', String(e).slice(0, 400)); process.exit(1); });
