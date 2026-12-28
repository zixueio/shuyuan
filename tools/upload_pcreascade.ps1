# 2026-12-28 PC 微信最大化不自适应修复上传: game.json 声明 resizable=true
# (加固流水线 run_fortify.js patchResizable 注入, 游戏代码与 v189 零差异)
# 版本 0.0.192(MG_VER 不动=189, 无游戏逻辑改动), 上传后 PC 微信体验版
# 重进游戏即按窗口尺寸 reflow, 最大化自动全屏恢复
$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified3'
& $cli upload --project $pkg --version '0.0.194' --desc 'v191 PC displayMode=desktop per official pc-adapter guide (resizable:true proven ignored on device; unadapted games lock to 414x736). Maximizing now reflows to auto-landscape. Game logic unchanged from v189.' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
