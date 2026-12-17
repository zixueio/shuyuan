/** v143 平台分流探针 v2(playwright-core + 系统 Edge): 点击全部走「节点
 *  worldPosition→屏幕像素」换算(对 fitS/旋转/视口都稳, 固定坐标在
 *  fitS≠1 的视口会点偏)。①桌面 UA 720x1280: 🔄→不旋转(angle=0)+
 *  紧凑布局(zone 缩放 1.06≠竖屏 0.85); ②手机 UA 402x874: 🔄→angle=-90。
 *  用法: node tools/webapp_probe_v143.js <url> <tag> */
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8099/';
const TAG = process.argv[3] || 'v143';
const MOBILE_UA = 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Mobile Safari/537.36';

/** 节点世界坐标→屏幕像素(画布高 1280 设计单位映射) */
async function clickNode(page, finder) {
    const pt = await page.evaluate((src) => {
        const ccl = window.cc;
        let target = null;
        const walk = (n) => {
            if (!target && src === 'landBtn' && n.name === '🔄'
                && n.parent && (n.parent.name === 'root'
                    || (n.parent.parent && n.parent.parent.name === 'root'))) target = n;
            if (!target && src === 'nwGo' && n.getComponent
                && n.getComponent(ccl.Label)
                && /开始本关|听完再开始/.test(n.getComponent(ccl.Label).string)) target = n;
            n.children.forEach(walk);
        };
        walk(ccl.director.getScene());
        if (!target) return null;
        const rect = document.querySelector('canvas').getBoundingClientRect();
        const ppd = rect.height / 1280;
        const wp = target.worldPosition;
        return {
            x: rect.x + rect.width / 2 + wp.x * ppd,
            y: rect.y + rect.height / 2 - wp.y * ppd,
            lab: target.getComponent(ccl.Label) ? target.getComponent(ccl.Label).string : '',
        };
    }, finder);
    if (!pt) return null;
    await page.mouse.click(pt.x, pt.y);
    return pt;
}

async function rootState(page) {
    return await page.evaluate(() => {
        const ccl = window.cc;
        if (!ccl) return null;
        let rootN = null;
        let zoneN = null;
        const find = (n) => {
            if (n.name === 'root' && n.parent && n.parent.name === 'Canvas') rootN = n;
            if (n.name === 'flipzone') zoneN = n;
            n.children.forEach(find);
        };
        find(ccl.director.getScene());
        return {
            angle: rootN ? rootN.angle : null,
            scale: rootN ? Math.round(rootN.scale.x * 1000) / 1000 : null,
            zoneScale: zoneN ? Math.round(zoneN.scale.x * 100) / 100 : null,
            pref: (() => { try { return localStorage.getItem('flip_land_v1'); } catch (e) { return '?'; } })(),
        };
    });
}

async function runCase(browser, name, opts, vp) {
    const page = await browser.newPage({ viewport: vp, ...opts });
    const errors = [];
    page.on('pageerror', e => errors.push(String(e).slice(0, 150)));
    await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(11000);
    // 轮询新词卡解锁(开始本关绿钮)再点——节点定位不受 fitS 影响
    for (let i = 0; i < 25; i++) {
        await page.waitForTimeout(1000);
        const st = await page.evaluate(() => {
            const ccl = window.cc;
            if (!ccl) return 'nocc';
            let nw = null;
            let lab = '';
            const walk = (n) => {
                if (n.name === 'nwcard') nw = 1;
                const L = n.getComponent ? n.getComponent(ccl.Label) : null;
                if (L && /开始|听完/.test(L.string)) lab = L.string;
                n.children.forEach(walk);
            };
            walk(ccl.director.getScene());
            if (!nw) return 'closed';
            return 'open:' + lab;
        });
        if (st === 'closed') break;
        if (st.indexOf('开始本关') >= 0) { await clickNode(page, 'nwGo'); }
    }
    await page.waitForTimeout(1500);
    await clickNode(page, 'landBtn');
    await page.waitForTimeout(1500);
    const st = await rootState(page);
    console.log(name + '_AFTER_TOGGLE:', JSON.stringify(st));
    await page.screenshot({ path: `tools/webapp_${TAG}_${name}.png` });
    await page.close();
    return st;
}

(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    });
    const pc = await runCase(browser, 'PC', {}, { width: 720, height: 1280 });
    const mob = await runCase(browser, 'MOBILE', { userAgent: MOBILE_UA }, { width: 402, height: 874 });
    const okPc = pc && pc.angle === 0 && pc.pref && pc.pref.indexOf('"on":1') >= 0;
    const okMob = mob && mob.angle === -90;
    console.log('EXPECT: PC angle=0+pref on:1(布局切换不旋转) / MOBILE angle=-90(旋转)');
    console.log('VERDICT_PC=' + (okPc ? 'PASS' : 'FAIL') + ' VERDICT_MOBILE=' + (okMob ? 'PASS' : 'FAIL'));
    await browser.close();
    console.log('V143_PROBE_OK');
})().catch(e => { console.error('V143_PROBE_FAIL:', String(e).slice(0, 400)); process.exit(1); });
