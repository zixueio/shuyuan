$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\upload_pkg60'
Write-Output '=== STEP0 graceful quit (防 IDE 多进程缓存旧编译包) ==='
& $cli quit --project $pkg 2>&1 | Out-String
Write-Output ('QUIT_RC=' + $LASTEXITCODE)
Start-Sleep -Seconds 4
Write-Output '=== STEP1 auto-preview ==='
& $cli auto-preview --project $pkg 2>&1 | Out-String
Write-Output ('AUTOPREV_RC=' + $LASTEXITCODE)
Write-Output '=== STEP2 upload ==='
& $cli upload --project $pkg --version '0.0.166' --desc 'v157 wechat login by QR and one-tap: web shows a mini-game QR code, scan to auto-confirm and resume the same progress; sync code kept as fallback. Carries 2113-word pack' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
Write-Output '=== STEP3 preview ==='
& $cli preview --project $pkg --qr-output 'C:\Users\23569\PycharmProjects\shuyuan\tools\preview_qr_mg166.png' --qr-format image 2>&1 | Out-String
Write-Output ('PREVIEW_RC=' + $LASTEXITCODE)
