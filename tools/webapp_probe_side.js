/** v149 横屏侧栏档探针(playwright-core + 系统 Edge): 1600x900 宽视口
 *  (visW≈2276 自动横屏侧栏档), localStorage 预置 flip_prog_v1={level:5}
 *  直跳第 5 关, 点掉新词卡后 dump 左列 levelNode/subLab 与右列进度行,
 *  并截图。用法: node tools/webapp_probe_side.js <url> <tag> */
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8099/';
const TAG = process.argv[3] || 'side';
(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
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
    // 轮询关前新词卡 → 点「开始本关」(横屏大屏 root scale=1, 屏幕=设计*s)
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
    // dump 左列标题/副题 + 右列进度行几何
    const dump = await page.evaluate(() => {
        const ccl = window.cc;
        if (!ccl) return null;
        const out = [];
        const walk = (n) => {
            const L = n.getComponent && n.getComponent(ccl.Label);
            if (L && (L.string === '↩' || L.string === '↻'
                || /^第 \d+ 关/.test(L.string) || /^复习 |^新词 |^艾宾浩斯/.test(L.string))) {
                const ut = n.getComponent(ccl.UITransform);
                out.push({
                    str: L.string.replace(/\n/g, '\\n').slice(0, 40),
                    active: n.active,
                    pos: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
                    cw: ut ? Math.round(ut.contentSize.width) : null,
                    fs: L.fontSize,
                });
            }
            if (n.name === 'proglist') {
                out.push({ proglist: true, pos: { x: Math.round(n.position.x), y: Math.round(n.position.y) }, scale: n.scale.x });
            }
            if (n.name === 'prow') {
                const ut = n.getComponent(ccl.UITransform);
                out.push({ prow: true, w: ut ? Math.round(ut.contentSize.width) : null,
                    h: ut ? Math.round(ut.contentSize.height) : null,
                    y: Math.round(n.position.y) });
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
