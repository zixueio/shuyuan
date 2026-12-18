$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
& $cli quit 2>&1 | Out-Null
Start-Sleep -Seconds 3
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\upload_pkg61'
Get-ChildItem $pkg | Remove-Item -Recurse -Force
Copy-Item 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame\*' $pkg -Recurse -Force
Write-Output 'PKG_REFRESHED'
Write-Output '=== UPLOAD ==='
& $cli upload --project $pkg --version '0.0.168' --desc 'v158 A2 段 472 句鼓励句按词义二次重造(消灭制式模板句), enc/enczh 音频服务器重生成+?v=77 缓存突破, MG_VER 158' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
Write-Output '=== PREVIEW ==='
& $cli preview --project $pkg --qr-output 'C:\Users\23569\PycharmProjects\shuyuan\tools\preview_qr_mg158.png' --qr-format image 2>&1 | Out-String
Write-Output ('PREVIEW_RC=' + $LASTEXITCODE)
