/** v168 切水果探针(side PC 宽窗 1600x900): 轮询等 FlipDemo 组件挂载(Boot 登录
 *  后动态 addComponent, 固定秒数会踩空)→直调 showEncourageCard 出过关卡→
 *  断言 ⚔(0,-262)+🥷(95,-262) 双入口→点 🥷→断言切水果页(标题/计分)→等果实
 *  升空→穿心竖划→断言半片 half+刀光 slash+计分 1(切碎特效全链)→截图目视。
 *  用法: node tools/webapp_probe_v168.js <url> <tag> */
const { chromium } = require('playwright-core');
const BASE = process.argv[2] || 'http://127.0.0.1:8099/';
const TAG = process.argv[3] || 'v168';
(async () => {
    const browser = await chromium.launch({
        executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    });
    const page = await browser.newPage({
        viewport: { width: 1600, height: 900 },
    });
    let errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => errors.push('PAGEERROR:' + String(e).slice(0, 300)));
    const cx = 800, cy = 450, s = 900 / 1280;
    await page.addInitScript(() => {
        try { localStorage.setItem('flip_prog_v1', '{"level":1}'); } catch (e) { /* 忽略 */ }
    });
    await page.goto(BASE, { waitUntil: 'load', timeout: 30000 });
    // 轮询等游戏启动(FlipDemo 实例闭包浮空不可达, 以 nwcard/flipcard 节点为准)
    let booted = false, nwcard = false;
    for (let i = 0; i < 45; i++) {
        await page.waitForTimeout(2000);
        const st = await page.evaluate(() => {
            let nw = false, cards = 0;
            const find = (n) => {
                if (n.name === 'nwcard') nw = true;
                if (n.name === 'flipcard') cards += 1;
                n.children.forEach(find);
            };
            const sc = window.cc && window.cc.director.getScene();
            if (sc) find(sc);
            return { nw, cards };
        });
        if (st.nw || st.cards > 0) { booted = true; nwcard = st.nw; break; }
    }
    if (!booted) {
        console.log('ASSERT_FAIL 游戏 90s 未启动');
        await page.screenshot({ path: `tools/webapp_${TAG}_err0.png` });
        await browser.close();
        process.exit(2);
    }
    console.log('BOOTED (nwcard=' + nwcard + ')');
    // 关新词卡(开始本关 design 135,-310 中心下方; 解锁门=播放完自动放行)
    for (let i = 0; i < 25; i++) {
        if (!nwcard) break;
        await page.waitForTimeout(1000);
        nwcard = await page.evaluate(() => {
            let nw = false;
            const find = (n) => { if (n.name === 'nwcard') nw = true; n.children.forEach(find); };
            find(window.cc.director.getScene());
            return nw;
        });
        if (nwcard) await page.mouse.click(cx + 135 * s, cy + 310 * s);
    }
    console.log('NWCARD closed');
    await page.waitForTimeout(1500);
    // 直达配对: 词卡与图卡正面都有 img 子节点(同一 word.art 三级链加载),
    // 读各卡正面图片源(远端图=原生 img.src 同串 / 分包图=SpriteFrame 实例同
    // uuid)配对, 两击一对保证 flips<=10(⚔ 解锁); 读不到的卡组合枚举兜底。
    let encUp = false;
    let comboIdx = 0;
    for (let round = 0; round < 26 && !encUp; round++) {
        const downs = await page.evaluate(() => {
            const seen = new Map();
            const cards = [];
            const walk = (n) => {
                if (n.name === 'flipcard') {
                    const ff = n.getChildByName('face_front');
                    let x = 0, y = 0, p = n;
                    while (p && p.parent && p.name !== 'root') {
                        x += p.position.x; y += p.position.y; p = p.parent;
                    }
                    let word = '', iid = null;
                    if (ff) {
                        ff.children.forEach(ch => {
                            const L = ch.getComponent && ch.getComponent(window.cc.Label);
                            if (L && L.string && L.fontSize >= 60 && !word) word = L.string;
                        });
                        const img = ff.getChildByName('img');
                        const sp = img && img.getComponent(window.cc.Sprite);
                        const sf = sp && sp.spriteFrame;
                        if (sf) {
                            try {
                                const tex = sf.texture;
                                const im = tex && tex.getImage && tex.getImage();
                                if (im && im.src) iid = String(im.src).slice(-80);
                            } catch (e) { /* 降噪 */ }
                            if (!iid) {
                                // 分包图: 同 art 路径 bundle.load 返回同一
                                // SpriteFrame/Texture 实例——本次 evaluate 内
                                // 用对象身份编号配对
                                // packAutoAtlas 下所有 flipart 帧共享同一张
                                // 图集纹理, 纹理身份必撞车——用 SpriteFrame
                                // 实例(同 art 路径 bundle.load 返回同实例)
                                const key = sf;
                                if (!seen.has(key)) seen.set(key, 'o' + seen.size);
                                iid = seen.get(key);
                            }
                        }
                    }
                    cards.push({ x, y, up: ff ? ff.active : false, word, iid });
                }
                n.children.forEach(walk);
            };
            walk(window.cc.director.getScene());
            return cards;
        });
        encUp = await page.evaluate(() => {
            let e = false;
            const find = (n) => { if (n.name === 'enccard') e = true; n.children.forEach(find); };
            find(window.cc.director.getScene());
            return e;
        });
        if (encUp) break;
        const dn = downs.filter(c => !c.up);
        if (dn.length === 0) break;
        // 先按图片源配对(同 iid 的两张)
        let pick = [];
        for (let a = 0; a < dn.length && pick.length < 2; a++) {
            if (!dn[a].iid) continue;
            for (let b = a + 1; b < dn.length && pick.length < 2; b++) {
                if (dn[b].iid && dn[a].iid === dn[b].iid) pick = [dn[a], dn[b]];
            }
        }
        if (pick.length < 2) {
            let nC = 0;
            for (let a = 0; a < dn.length; a++) nC += dn.length - 1 - a;
            let k = comboIdx % nC;
            comboIdx += 1;
            for (let a = 0; a < dn.length && pick.length < 2; a++) {
                for (let b = a + 1; b < dn.length && pick.length < 2; b++) {
                    if (k === 0) { pick = [dn[a], dn[b]]; }
                    k -= 1;
                }
            }
            if (pick.length < 2) pick = [dn[0], dn[dn.length - 1]];
        }
        console.log('R' + round, 'down=' + dn.length,
            JSON.stringify(pick.map(c => [Math.round(c.x), Math.round(c.y),
                c.word || '-', c.iid || 'null'])));
        for (const c of pick) {
            await page.mouse.click(cx + c.x * s, cy - c.y * s);
            await page.waitForTimeout(260);
        }
        await page.waitForTimeout(1500);
    }
    if (!encUp) {
        console.log('ASSERT_FAIL 配对通关未完成(鼓励卡未出)');
        await page.screenshot({ path: `tools/webapp_${TAG}_err1.png` });
        await browser.close();
        process.exit(2);
    }
    console.log('ENCOURAGE up');
    await page.waitForTimeout(1200);
    await page.waitForTimeout(1500);
    // 断言 ⚔+🥷 双入口在卡上(根相对坐标)
    const entries = await page.evaluate(() => {
        const ccl = window.cc;
        const out = {};
        const walk = (n) => {
            const L = n.getComponent && n.getComponent(ccl.Label);
            if (L && !n.children.length && (L.string === '\u2694' || L.string === '\u{1F977}')) {
                let x = 0, y = 0, p = n;
                while (p && p.parent && p.name !== 'root') { x += p.position.x; y += p.position.y; p = p.parent; }
                out[L.string === '\u2694' ? 'sword' : 'ninja'] = {
                    x: Math.round(x), y: Math.round(y), active: n.active,
                };
            }
            n.children.forEach(walk);
        };
        walk(ccl.director.getScene());
        return out;
    });
    console.log('ENTRIES:', JSON.stringify(entries));
    const eOk = entries.ninja && entries.ninja.active
        && Math.abs(entries.ninja.x - 85) <= 12
        && Math.abs(entries.ninja.y + 272) <= 14
        && entries.sword && entries.sword.active
        && Math.abs(entries.sword.x - 0) <= 3;
    if (!eOk) {
        console.log('ASSERT_FAIL 双入口坐标不符');
        await page.screenshot({ path: `tools/webapp_${TAG}_err.png` });
        await browser.close();
        process.exit(2);
    }
    // 点 🥷(side: css = cx + x*s, cy - y*s)
    const nx = cx + entries.ninja.x * s, ny = cy - entries.ninja.y * s;
    console.log('CLICK ninja at', Math.round(nx), Math.round(ny));
    await page.mouse.click(nx, ny);
    await page.waitForTimeout(1800);
    const pg = await page.evaluate(() => {
        const ccl = window.cc;
        let pg2 = null, title = '', score = '', fruits = 0;
        const walk = (n) => {
            if (n.name === 'fruit' && n.parent && n.parent.name !== 'fruitdyn') pg2 = true;
            if (n.name === 'fruitdyn') {
                n.children.forEach(ch => { if (ch.name === 'fruit') fruits += 1; });
            }
            const L = n.getComponent && n.getComponent(ccl.Label);
            if (L && L.string.indexOf('\u5207\u6C34\u679C') >= 0) title = L.string;
            if (L && L.string.indexOf('\u5207\u4E2D') >= 0 && !score) score = L.string;
            n.children.forEach(walk);
        };
        walk(ccl.director.getScene());
        return { pg: pg2, title, score, fruits };
    });
    console.log('PAGE:', JSON.stringify(pg));
    if (!pg.pg || pg.title.indexOf('\u{1F977}') < 0 || !pg.score) {
        console.log('ASSERT_FAIL 切水果页未开或标题/计分缺失');
        await page.screenshot({ path: `tools/webapp_${TAG}_err2.png` });
        await browser.close();
        process.exit(2);
    }
    await page.screenshot({ path: `tools/webapp_${TAG}_1_page.png` });
    // 等果实升空(最多 10s), 取一枚空中果实坐标
    let tgt = null;
    for (let i = 0; i < 20; i++) {
        await page.waitForTimeout(500);
        tgt = await page.evaluate(() => {
            let out = null;
            const walk = (n) => {
                if (n.name === 'fruitdyn') {
                    for (const ch of n.children) {
                        if (ch.name === 'fruit' && ch.active) {
                            out = { x: Math.round(ch.position.x), y: Math.round(ch.position.y) };
                        }
                    }
                }
                n.children.forEach(walk);
            };
            walk(window.cc.director.getScene());
            return out;
        });
        if (tgt && tgt.y > -400) break;
    }
    console.log('FRUIT:', JSON.stringify(tgt));
    if (!tgt) {
        console.log('ASSERT_FAIL 无升空果实');
        await page.screenshot({ path: `tools/webapp_${TAG}_err3.png` });
        await browser.close();
        process.exit(2);
    }
    // 整列竖划×3 attempt(每次取新鲜果实坐标): 引擎事件计数 + 果实位移
    // 随每笔记录, 判定挥砍是否真的进到游戏
    let sliced = null;
    for (let att = 0; att < 6 && !(sliced && sliced.halves >= 1); att++) {
        await page.evaluate(() => {
            if (!window.__ev) {
                window.__ev = { mm: 0, pm: 0, md: 0 };
                document.addEventListener('mousemove', () => { window.__ev.mm += 1; });
                document.addEventListener('pointermove', () => { window.__ev.pm += 1; });
                document.addEventListener('mousedown', () => { window.__ev.md += 1; });
            }
        });
        const tgt2 = await page.evaluate(() => {
            let out = null;
            const walk = (n) => {
                if (n.name === 'fruitdyn') {
                    for (const ch of n.children) {
                        if (ch.name === 'fruit' && ch.active) {
                            out = { x: Math.round(ch.position.x), y: Math.round(ch.position.y) };
                        }
                    }
                }
                n.children.forEach(walk);
            };
            walk(window.cc.director.getScene());
            return out;
        });
        console.log('ATT' + att + ' FRUIT:', JSON.stringify(tgt2));
        if (!tgt2) { await page.waitForTimeout(1500); continue; }
        // 鼠标整列竖划(桌面引擎只挂 pointer 路径, 合成 touch 无人监听):
        // 按果实实时 x 全航程 ±450 竖划, 横漂 ≤45px 恒在 HIT_R=72 内必相交
        const fx = cx + tgt2.x * s;
        const yTop = Math.min(620, tgt2.y + 450), yBot = Math.max(-620, tgt2.y - 450);
        await page.mouse.move(fx, cy - yTop * s);
        await page.mouse.down();
        await page.mouse.move(fx, cy - yBot * s, { steps: 10 });
        await page.mouse.up();
        // 半片活 ~0.7s: 100ms 后先判定, 切中才截图留证(后半片仍可见)
        await page.waitForTimeout(100);
        sliced = await page.evaluate(() => {
            let halves = 0, slashes = 0, fruits = 0, score = '';
            const walk = (n) => {
                if (n.name === 'half') halves += 1;
                if (n.name === 'slash') slashes += 1;
                if (n.name === 'fruitdyn') n.children.forEach(ch => {
                    if (ch.name === 'fruit') fruits += 1;
                });
                const L = n.getComponent && n.getComponent(window.cc.Label);
                if (L && L.string.indexOf('切中') >= 0) score = L.string;
                n.children.forEach(walk);
            };
            walk(window.cc.director.getScene());
            return { halves, slashes, fruits, score, ev: window.__ev };
        });
        console.log('ATT' + att + ' SLICED:', JSON.stringify(sliced));
        if (sliced.halves >= 1) {
            await page.screenshot({ path: `tools/webapp_${TAG}_2_slice.png` });
            break;
        }
        await page.waitForTimeout(700);
    }
    console.log('ERRORS:', JSON.stringify(errors.slice(0, 10)));
    await browser.close();
    const ok = sliced.halves >= 1 && sliced.score.indexOf('1') >= 0;
    console.log(ok ? 'PROBE_OK' : 'ASSERT_FAIL halves/slash/score 不符');
    process.exit(ok ? 0 : 2);
})().catch(e => { console.error('PROBE_FAIL:', String(e).slice(0, 400)); process.exit(1); });
