# -*- coding: utf-8 -*-
r"""v173 产物断言(注销账号入口, App Store 5.1.1(v)):
①MG_VER 173(旧 172 清零), MG_VER_SLICE 170 不动;
②同步面板底行「注销账号」两分支各 1 处(共 2)+卡面 640x720;
③两步确认臂: 首点置臂+复位两处(重开面板+销号前);
④authReq POST /mgapi/account/delete confirm=true + 本地存档清空双分支;
⑤mgapi.ts authReq 已 export(espbuild import 形态);
⑥v172 层级钉扎/v169 词池/v161 门控零回退。
用法: 先 npx esbuild assets/scripts/game/FlipDemo.ts --bundle --external:cc
      --outfile=temp/probe_v173.js, 再 python tools/check_v173main.py"""
import io, re, sys
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
raw = io.open('temp/probe_v173.js', encoding='utf-8', errors='replace').read()
code = re.sub(r'/\*.*?\*/', '', raw, flags=re.S)
code = re.sub(r'(^|[^:])//[^\n]*', r'\1', code)
flat = re.sub(r'\s+', '', code)


def count(s):
    return flat.count(re.sub(r'\s+', '', s))


# CJK 按大写 \uXXXX 转义形态断言(esbuild 对源码字符串重编码为大写 hex)
DEL = ''.join('\\u%04X' % ord(c) for c in '注销账号')
CONFIRM = ''.join('\\u%04X' % ord(c) for c in '将永久删除进度且不可恢复')

checks = [
    ('MG_VER 173', 'MG_VER=173;', 1),
    ('旧 MG_VER 172 清零', 'MG_VER=172', 0),
    ('MG_VER_SLICE 170 不动', 'MG_VER_SLICE=170;', 1),
    ('注销按钮两分支各 1', 'button(card,200,52,"%s",C.btnSoft,C.red,()=>this.deleteAccount(),22)' % DEL, 2),
    ('卡面 640x720', 'panel(640,720,C.card,28)', 1),
    ('两步确认臂首点', 'if(!this.delArm){this.delArm=true;', 1),
    ('确认提示文案', CONFIRM, 1),
    ('delArm 复位两处', 'this.delArm=false;', 2),
    ('authReq 注销调用', 'authReq("POST","/mgapi/account/delete",{confirm:true})', 1),
    ('本地清理 wx 分支', 'wxa&&wxa.clearStorageSync', 1),
    ('本地清理 H5 分支', 'elselocalStorage.clear()', 1),
    ('销号埋点', 'mgReport("account_deleted",{})', 1),
    ('v172 层级钉扎零回退', 'this.root.addChild(box);box.setSiblingIndex(this.zone.getSiblingIndex()+1);', 1),
    ('v169 词池复习口径零回退', 'constpool=before.length?before:this.curWin', 1),
    ('v161 门控两处零回退', 'this.pickBtn.active=this.prog>=2&&!this.landCur', 2),
]
fails = 0
for name, pat, want in checks:
    got = count(pat)
    ok = got == want
    fails += 0 if ok else 1
    print(('PASS' if ok else 'FAIL') + '  ' + name + f': got={got} want={want}')
print('FAILS=' + str(fails))
sys.exit(1 if fails else 0)
