# 2026-12-31 v208 重力感应自动横竖屏上传:
# 手机端物理横持稳定 1.2s 自动切横屏/竖持回竖屏(微信加速度计/H5 deviceorientation/
# iOS 壳 CoreMotion 桥 window.__wbOrient 三源); 手动 ↻ 后暂停 30s 不打架;
# 词图书页打开挂起重力, 关页 flush 同步; PC 无重力源不启用, ↻ 全平台保留
# MG_VER 207->208
# 版本 0.0.200, 包指向 fortified3
$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified3'
& $cli upload --project $pkg --version '0.0.200' --desc 'v208 feat: gravity-sensing auto orientation on phones - hold the device sideways steadily for 1.2s and the game rotates to landscape automatically (portrait switches back). Manual rotate button still works and suspends gravity for 30s. Word-book page pauses gravity while reading. PC unchanged.' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
