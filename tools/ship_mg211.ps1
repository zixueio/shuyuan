# 2026-12-31 v211 听书iOS门控+壳v3.6翻页根治+文字再放大上传:
# 拆掉白卡外框, 图 430/单词 88/释义例句 36 号满宽 660 直铺米黄底,
# 进度信息挪顶栏, 词间进度条改浮动半透明胶囊
# MG_VER 209->210, 版本 0.0.203, 包指向 fortified3
$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified3'
& $cli upload --project $pkg --version '0.0.203' --desc 'v210 feat: word-book page full-bleed enlargement - removed the card frame, image 430px, word 88pt, definition/example 36pt full-width directly on the page background, progress info moved to the top bar, seek bar as floating translucent pill.' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
