# -*- coding: utf-8 -*-
"""v189: assets/cards/flipart 220 张 PNG(挂 .jpg 名, RGBA 384px)统一调色板
量化重存(P mode + optimize)。 Flat 卡通画 256 色无损观感, 11.4MB→1.6MB,
cards 分包 native 从 ~15MB 降到 ~4.3MB, 弱网首下失败面大幅收窄。
幂等: 已是 P mode 的文件跳过。"""
import glob
import os

from PIL import Image

d = r'C:/Users/23569/PycharmProjects/shuyuan/assets/cards/flipart'
fs = sorted(glob.glob(d + '/*.jpg'))
done = skip = 0
tot = 0
for f in fs:
    im = Image.open(f)
    if im.mode == 'P':
        skip += 1
        tot += os.path.getsize(f)
        continue
    q = im.quantize(colors=256, method=2, dither=Image.Dither.NONE)
    q.save(f, 'PNG', optimize=True)
    done += 1
    tot += os.path.getsize(f)
print('converted:', done, 'skipped(P):', skip, 'total now: %.1fMB'
      % (tot / 1048576))
