# 2026-12-31 v209 按钮图标化上传:
# 按钮 material-symbols-light 图标化(听书/再玩一次/玩下一关/返回选关/动作识别,
# 点击符号本身, 不显示中文, 离线回落原符号); 手动 ↻ 旋转钮删除(手机重力/PC 宽窗自动);
# 词图书页极简重构(点屏幕唤出菜单: 返回/目录/进度条/播放暂停同位切换/定时+确认)
# MG_VER 208->209, 词图书图标五枚新增(服务器 /sight/icons/)
# 版本 0.0.201, 包指向 fortified3
$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified3'
& $cli upload --project $pkg --version '0.0.201' --desc 'v209 feat: material-symbols-light icon buttons (listen/replay/next/back/gesture) with no Chinese labels; manual rotate button removed (gravity on phones, auto landscape on wide PC windows); word-book page redesigned - tap screen to show menus (back/catalog/progress/play-pause/timer with confirm).' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
