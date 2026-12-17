$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\upload_pkg48'
Write-Output '=== STEP1 auto-preview ==='
& $cli auto-preview --project $pkg 2>&1 | Out-String
Write-Output ('AUTOPREV_RC=' + $LASTEXITCODE)
Write-Output '=== STEP2 upload ==='
& $cli upload --project $pkg --version '0.0.150' --desc 'v140 rotate button: true 90-degree content rotation for landscape on any window size, narrow-screen refusal removed' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
Write-Output '=== STEP3 preview ==='
& $cli preview --project $pkg --qr-output 'C:\Users\23569\PycharmProjects\shuyuan\tools\preview_qr_mg150.png' --qr-format image 2>&1 | Out-String
Write-Output ('PREVIEW_RC=' + $LASTEXITCODE)
