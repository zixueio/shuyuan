/** 竖屏左上角布局探针(playwright-core + 系统 Edge): 402x874 手机竖屏,
 *  localStorage 预置 flip_prog_v1={level:5} 直跳第 5 关(prog=5 选关钮
 *  显示), 点掉新词卡后 dump ↩/↻/副题 设计坐标与内容宽, 并截图。
 *  用法: node tools/webapp_probe_port.js <url> <tag> */
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8099/';
const TAG = process.argv[3] || 'port';
(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    });
    const page = await browser.newPage({ viewport: { width: 402, height: 874 } });
    let errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => errors.push('PAGEERROR:' + String(e).slice(0, 300)));
    const cx = 201, cy = 437, s = 874 / 1280;
    // 预置进度第 5 关(构造时 prog=level=存档值; 云端 max_cleared 低于本地不合并)
    await page.addInitScript(() => {
        try { localStorage.setItem('flip_prog_v1', '{"level":5}'); } catch (e) { /* 忽略 */ }
    });
    await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(15000);
    // 轮询关前新词卡 → 点「开始本关」(解锁门=朗读完, 轮询绿钮)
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
            await page.mouse.click(cx + 135 * s * 0.818, cy + 310 * s * 0.818);
        }
    }
    await page.waitForTimeout(1500);
    // dump ↩/↻/副题 节点
    const dump = await page.evaluate(() => {
        const ccl = window.cc;
        if (!ccl) return null;
        const out = [];
        const walk = (n) => {
            const L = n.getComponent && n.getComponent(ccl.Label);
            if (L && (L.string === '↩' || L.string === '↻' || /^第 \d+ 关/.test(L.string))) {
                const ut = n.getComponent(ccl.UITransform);
                out.push({
                    str: L.string.replace(/\n/g, '\\n'),
                    active: n.active,
                    pos: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
                    wp: { x: Math.round(n.worldPosition.x), y: Math.round(n.worldPosition.y) },
                    cw: ut ? Math.round(ut.contentSize.width) : null,
                    ch: ut ? Math.round(ut.contentSize.height) : null,
                    wsx: n.worldScale ? Number(n.worldScale.x.toFixed(3)) : null,
                    anchorX: ut ? ut.anchorX : null,
                });
            }
            n.children.forEach(walk);
        };
        walk(ccl.director.getScene());
        return out;
    });
    console.log('DUMP:', JSON.stringify(dump, null, 1));
    await page.screenshot({ path: `tools/webapp_${TAG}_2_level.png` });
    console.log('ERRORS:', JSON.stringify(errors.slice(0, 10)));
    await browser.close();
    console.log('PROBE_OK');
})().catch(e => { console.error('PROBE_FAIL:', String(e).slice(0, 400)); process.exit(1); });
