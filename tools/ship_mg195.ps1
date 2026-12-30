# 2026-12-30 v195 竖屏日/周/月沉到单词进度列表下方上传:
# 左对齐列表白板(-320)+45px=列表↔翻卡同款边距+行内中文同款字体色
# (17px C.ink2 常规体), 过关双钮亮出时让位; 顺手修无效 anchorX 旧写法
# (恒居中锚 -150 与 ↻/体感符号相叠)换 UITransform 真左锚
# MG_VER 194->195
# 版本 0.0.198, 包指向 fortified3
$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified3'
& $cli upload --project $pkg --version '0.0.198' --desc 'v195 portrait stats row moved below the word progress list: left-aligned with the list cards, same 45px gap as list-to-cards spacing, font/color matched to the Chinese meaning text (17px regular); hidden while level-clear buttons are shown. Also fixed the stale center-anchor that overlapped the rotate/gesture symbols.' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
