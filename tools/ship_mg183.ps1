$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified'
Write-Output '=== STEP0 graceful quit (防 IDE 多进程缓存旧编译包/握产物句柄) ==='
& $cli quit --project $pkg 2>&1 | Out-String
Write-Output ('QUIT_RC=' + $LASTEXITCODE)
Start-Sleep -Seconds 4
Write-Output '=== STEP1 auto-preview ==='
& $cli auto-preview --project $pkg 2>&1 | Out-String
Write-Output ('AUTOPREV_RC=' + $LASTEXITCODE)
Write-Output '=== STEP2 upload ==='
& $cli upload --project $pkg --version '0.0.185' --desc 'v183 proper-noun card fix: 274 corpus-batch words got direct CN translations matching their hand-drawn art (ireland=爱尔兰, john=约翰, harry=哈利; art-verified common-word senses like smith=铁匠 kept), pinyin regenerated, DISPLAY_CAPS proper-noun capitalization map expanded 62 to 336 words. Encouragement sentences untouched. MG_VER 183' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
Write-Output '=== STEP3 preview ==='
& $cli preview --project $pkg --qr-output 'C:\Users\23569\PycharmProjects\shuyuan\tools\preview_qr_mg183.png' --qr-format image 2>&1 | Out-String
Write-Output ('PREVIEW_RC=' + $LASTEXITCODE)
