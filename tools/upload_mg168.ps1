$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
Write-Output ('CLI=' + $cli)
Write-Output '=== UPLOAD ==='
& $cli upload --project 'C:\Users\23569\PycharmProjects\shuyuan\build\upload_pkg61' --version '0.0.168' --desc 'v158 A2 472 sentences rewritten by word meaning, audio regen + ?v=77, MG_VER 158' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
