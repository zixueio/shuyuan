# -*- coding: utf-8 -*-
"""v162 GestureCtl.detectPoseAction 判定单元测试(合成 33 关键点):
验证与 Windows gesture_keys/pose_keys.py detect_action 判定完全一致——
优先级 手臂三态>合十>抬脚, 阈值 RAISE 0.04/NEUTRAL 0.06/PALM_X 0.12/
FOOT 0.10/VIS 0.5, MAPPING 与 Windows 一字不差(1→4/2→6/3→5/4→1/5→3/6→2)。
用法: 先 node temp/esbuild_gest_test.js 出 temp/gest_test_bundle.cjs,
      再 python tools/check_v162gest.py"""
import io
import json
import os
import re
import subprocess
import sys

sys.stdout.reconfigure(encoding='utf-8', errors='replace')
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BUNDLE = os.path.join(ROOT, 'temp', 'gest_test_bundle.cjs')

# 从 TS 源码断言阈值常量(防移植漂移)
ts = io.open(os.path.join(ROOT, 'assets', 'scripts', 'game', 'GestureCtl.ts'),
             encoding='utf-8').read()
for name, want in [('HOLD_FRAMES = 4', 'HOLD_FRAMES'),
                   ('COOLDOWN_S = 1.2', 'COOLDOWN_S'),
                   ('RAISE_MARGIN = 0.04', 'RAISE_MARGIN'),
                   ('NEUTRAL_BUF = 0.06', 'NEUTRAL_BUF'),
                   ('PALM_X_MAX = 0.12', 'PALM_X_MAX'),
                   ('FOOT_DELTA = 0.10', 'FOOT_DELTA'),
                   ('MIN_VIS = 0.5', 'MIN_VIS')]:
    assert name in ts, 'THRESHOLD_MISSING: ' + name
mapping_src = re.search(r'GEST_MAPPING[^=]*=\s*\{(.*?)\}', ts, re.S).group(1)
assert "'1': 4" in mapping_src and "'2': 6" in mapping_src, 'MAPPING_TS'
print('TS_THRESHOLDS_OK (7 常量+MAPPING 与 pose_keys.py 一致)')

js = io.open(BUNDLE, encoding='utf-8').read()
res = subprocess.run(['node', '-e', '''
const m = require(process.env.GEST_BUNDLE);
const mk = (o) => Object.assign({x:0.5, y:0.5, visibility:1}, o);
const pose33 = (pts) => {
    const lm = Array.from({length:33}, () => mk({}));
    // 11/12 肩, 15/16 腕, 23/24 髋, 27/28 踝
    lm[11] = mk({x:0.40, y:0.35}); lm[12] = mk({x:0.60, y:0.35});
    lm[13] = mk({x:0.38, y:0.50}); lm[14] = mk({x:0.62, y:0.50});
    lm[15] = mk({x:0.36, y:0.65}); lm[16] = mk({x:0.64, y:0.65});
    lm[23] = mk({x:0.44, y:0.60}); lm[24] = mk({x:0.56, y:0.60});
    lm[27] = mk({x:0.43, y:0.90}); lm[28] = mk({x:0.57, y:0.90});
    for (const k of Object.keys(pts || {})) {
        const i = Number(k);
        for (const f of Object.keys(pts[k])) lm[i][f] = pts[k][f];
    }
    return lm;
};
const d = m.detectPoseAction;
const M = m.GEST_MAPPING;
const out = [];
const eq = (name, got, want) => out.push([name, got, want, got === want]);
eq('中立无动作', d(pose33({})), null);
eq('null/空', d(null), null);
eq('双臂上举=3', d(pose33({15:{y:0.25}, 16:{y:0.25}})), '3');
eq('左臂举右放下=1', d(pose33({15:{y:0.25}})), '1');
eq('右臂举左放下=2', d(pose33({16:{y:0.25}})), '2');
eq('双手合十=6', d(pose33({15:{x:0.45,y:0.45}, 16:{x:0.55,y:0.45}})), '6');
eq('合十但腕距宽=不合', d(pose33({15:{x:0.30,y:0.45}, 16:{x:0.70,y:0.45}})), null);
eq('合十但位置高=臂态', d(pose33({15:{x:0.48,y:0.25}, 16:{x:0.52,y:0.25}})), '3');
eq('抬左脚=4', d(pose33({27:{y:0.72}})), '4');
eq('抬右脚=5', d(pose33({28:{y:0.72}})), '5');
eq('脚差不足=无', d(pose33({27:{y:0.83}})), null);
eq('腕可见度低=无', d(pose33({15:{visibility:0.3}, 16:{visibility:0.3}})), null);
eq('边界: 腕恰高 0.04=不算举', d(pose33({15:{y:0.32}, 16:{y:0.32}})), null);
eq('边界: 腕低 0.06=放下', d(pose33({15:{y:0.41}})), null);
eq('映射1->4', M['1'], 4);
eq('映射2->6', M['2'], 6);
eq('映射3->5', M['3'], 5);
eq('映射4->1', M['4'], 1);
eq('映射5->3', M['5'], 3);
eq('映射6->2', M['6'], 2);
let bad = 0;
for (const [name, got, want, ok] of out) {
    if (!ok) bad += 1;
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + name + ' got=' + got + ' want=' + want);
}
console.log('GEST_DETECT_' + (bad ? 'FAIL_' + bad : 'ALL_PASS') + ' (N checks)'.replace('N', out.length));
process.exit(bad ? 1 : 0);
'''], capture_output=True, text=True, env=dict(os.environ, GEST_BUNDLE=BUNDLE), encoding='utf-8', errors='replace')
sys.stdout.write(res.stdout)
if res.returncode != 0:
    sys.stdout.write(res.stderr[-800:])
sys.exit(res.returncode)
