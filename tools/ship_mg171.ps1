$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan_wt171\build\wechatgame_fortified'
Write-Output '=== STEP0 graceful quit (防 IDE 多进程缓存旧编译包) ==='
& $cli quit --project 'C:\Users\23569\PycharmProjects\shuyuan_wt171' 2>&1 | Out-String
Write-Output ('QUIT_RC=' + $LASTEXITCODE)
Start-Sleep -Seconds 4
Write-Output '=== STEP1 auto-preview ==='
& $cli auto-preview --project $pkg 2>&1 | Out-String
Write-Output ('AUTOPREV_RC=' + $LASTEXITCODE)
Write-Output '=== STEP2 upload ==='
& $cli upload --project $pkg --version '0.0.173' --desc 'v171 word pack expansion 1782->3501: pic2 (331 a2 words) + pic3 (1388 b1 words) enter with all artwork+audio done; 9 encouragement sentences rewritten by word meaning; pic4 b2 batch stays out until artwork done; MG_VER 171' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
Write-Output '=== STEP3 preview ==='
& $cli preview --project $pkg --qr-output 'C:\Users\23569\PycharmProjects\shuyuan_wt171\tools\preview_qr_mg171.png' --qr-format image 2>&1 | Out-String
Write-Output ('PREVIEW_RC=' + $LASTEXITCODE)
