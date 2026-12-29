# 2026-12-29 v193 sfx 远端兜底上传: cards 分包下载失败期间激励音效全哑根治
# (mglog 12-28 实证分包持续 rt=3 时图/词音靠远端兜底照常, 唯 sfx 无兜底),
# sfx 包没就绪/本地加载失败走 /atlas/audio/sfx/ 直下, 成功缓存复用失败重试
# MG_VER 192->193
# 版本 0.0.196, 包指向 fortified3
$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified3'
& $cli upload --project $pkg --version '0.0.196' --desc 'v193 sfx remote fallback: incentive sounds (clear/coin/right/click/praise) were silent whenever the cards subpackage download failed; now they fall back to /atlas/audio/sfx/ direct downloads, cached on success and retried on failure, same as word-audio chain.' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
