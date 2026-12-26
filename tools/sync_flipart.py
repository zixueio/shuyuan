# -*- coding: utf-8 -*-
"""同步 assets/cards/flipart 分包图 = 服务器 /sight/imgfile 现行图。

背景(v180, 用户「新关开始闪一下旧的第一批图片再换成新的」): 分包 flipart
440 张是早期批次构建快照, v177 语料序重排后服务器换新图(用户 8 批次自画),
loadNwArt/loadArtViaWxImage 的「分包先上屏→网络热替换」模式先闪旧图再换新。
修复=分包图与服务器现行图对齐, 先上屏即新图不再闪跳; 保留离线兜底价值。

规则:
- 清单=assets/cards/flipart/*.jpg(词名=文件名去扩展, URL 用小写 art)
- 远端 https://yyzb.maiduide.net/sight/imgfile/<art>?w=384 与游戏
  cachedImageSrc 同键; md5 与本地不同才覆盖(文件名/meta 不动, uuid 稳定)
- 远端 404/失败=保留本地(本地是唯一图源, 删了变缺图)
- 用法: python tools/sync_flipart.py [--dry]
"""
import hashlib
import io
import json
import os
import sys
import urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIR = os.path.join(ROOT, 'assets', 'cards', 'flipart')
BASE = 'https://yyzb.maiduide.net/sight/imgfile/'
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) flipart-sync'

def fetch(art):
    url = BASE + art + '?w=384'
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            if r.status != 200:
                return None, 'http%d' % r.status
            data = r.read()
            return (data if data else None), 'ok'
    except urllib.error.HTTPError as e:
        return None, 'http%d' % e.code
    except Exception as e:
        return None, str(e)[:40]

def main():
    dry = '--dry' in sys.argv
    names = sorted(f for f in os.listdir(DIR) if f.lower().endswith('.jpg'))
    changed = kept = remote404 = failed = 0
    diff_bytes = 0
    report = []
    for i, fn in enumerate(names):
        art = os.path.splitext(fn)[0].lower()
        local = os.path.join(DIR, fn)
        with io.open(local, 'rb') as f:
            ldata = f.read()
        data, why = fetch(art)
        if data is None:
            if why.startswith('http404'):
                remote404 += 1
            else:
                failed += 1
                report.append('FAIL %s: %s' % (fn, why))
            continue
        lh = hashlib.md5(ldata).hexdigest()
        rh = hashlib.md5(data).hexdigest()
        if lh == rh:
            kept += 1
            continue
        if not dry:
            with io.open(local, 'wb') as f:
                f.write(data)
        changed += 1
        diff_bytes += len(data) - len(ldata)
        if changed <= 12:
            report.append('CHG %s: %d->%d bytes' % (fn, len(ldata), len(data)))
    print('total=%d changed=%d kept=%d remote404=%d failed=%d bytes_delta=%+d'
          % (len(names), changed, kept, remote404, failed, diff_bytes))
    for line in report:
        print(line)
    io.open(os.path.join(ROOT, 'temp', 'sync_flipart_last.json'), 'w',
            encoding='utf-8').write(json.dumps(
                {'total': len(names), 'changed': changed, 'kept': kept,
                 'remote404': remote404, 'failed': failed}, ensure_ascii=False))

if __name__ == '__main__':
    main()
