/** v161 侧栏档裸符号复显修复探针: 1600x900 宽视口(visW≈2276 侧栏档),
 *  localStorage 预置 flip_prog_v1={level:5}(prog=5>=2), boot startLevel 即
 *  走 v161 修复行——dump 断言: 28px ◁ 裸符号(pickBtn)必须 active=false
 *  (旧码在此场景复显于 (-250,575)=首卡右上角漂浮), ◁ 选关/↻ 竖屏胶囊
 *  active=true 落右列进度条下方。用法: node tools/webapp_probe_v161.js <url> <tag> */
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8099/';
const TAG = process.argv[3] || 'v161';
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
    const dump = await page.evaluate(() => {
        const ccl = window.cc;
        if (!ccl) return null;
        const out = [];
        const walk = (n) => {
            const L = n.getComponent && n.getComponent(ccl.Label);
            if (L && (L.string === '◁' || L.string === '↻'
                || L.string === '◁ 选关' || L.string === '↻ 竖屏')) {
                const ut = n.getComponent(ccl.UITransform);
                const par = n.parent;
                out.push({
                    str: L.string, fs: L.fontSize, active: n.active,
                    pos: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
                    par: par ? { x: Math.round(par.position.x), y: Math.round(par.position.y), active: par.active } : null,
                    pw: ut ? Math.round(ut.contentSize.width) : null,
                    ph: ut ? Math.round(ut.contentSize.height) : null,
                });
            }
            if (n.name === 'proglist') {
                out.push({ proglist: true, pos: { x: Math.round(n.position.x), y: Math.round(n.position.y) } });
            }
            n.children.forEach(walk);
        };
        walk(ccl.director.getScene());
        return out;
    });
    console.log('DUMP:', JSON.stringify(dump, null, 1));
    // 断言: 28px ◁/↻ 裸符号 active=false; 胶囊 active=true
    const bare = (dump || []).filter(d => d.str === '◁' || d.str === '↻');
    const caps = (dump || []).filter(d => d.str === '◁ 选关' || d.str === '↻ 竖屏');
    const bareOff = bare.length === 2 && bare.every(d => d.active === false);
    const capsOn = caps.length === 2 && caps.every(d => d.active === true);
    const pickX = (caps.find(d => d.str === '◁ 选关') || {}).pos;
    const prog = (dump || []).find(d => d.proglist);
    console.log('ASSERT bare_off:', bareOff, 'capsules_on:', capsOn,
        'capsule_pos:', JSON.stringify(pickX), 'proglist:', JSON.stringify(prog));
    await page.screenshot({ path: `tools/webapp_${TAG}_2_level.png` });
    console.log('ERRORS:', JSON.stringify(errors.slice(0, 10)));
    await browser.close();
    if (!bareOff || !capsOn) { console.log('ASSERT_FAIL'); process.exit(2); }
    console.log('PROBE_OK');
})().catch(e => { console.error('PROBE_FAIL:', String(e).slice(0, 400)); process.exit(1); });
