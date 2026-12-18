$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
& $cli quit 2>&1 | Out-Null
Start-Sleep -Seconds 3
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\upload_pkg57'
Get-ChildItem $pkg | Remove-Item -Recurse -Force
Copy-Item 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame\*' $pkg -Recurse -Force
Write-Output 'PKG_REFRESHED'
Write-Output '=== UPLOAD ==='
& $cli upload --project $pkg --version '0.0.163' --desc 'v154 image chain fix: load images via native Image onload instead of loadRemote factory (WebKit produced zero-size ImageAsset, iOS app cards fell back to bundled art)' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
