$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
& $cli preview --project 'C:\Users\23569\PycharmProjects\shuyuan\build\upload_pkg61' --qr-output 'C:\Users\23569\PycharmProjects\shuyuan\tools\preview_qr_mg158.png' --qr-format image 2>&1 | Out-String
Write-Output ('PREVIEW_RC=' + $LASTEXITCODE)
