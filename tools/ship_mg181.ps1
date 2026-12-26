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
& $cli upload --project $pkg --version '0.0.183' --desc 'v181 red-badge fix: v179 number-keyed level records now converted to word keys on load (played levels no longer flash red after upgrade) + backfill routing generalized to every unplayed level within passed range (red-badge same source), next-level button walks unplayed in order then resumes frontier. MG_VER 181' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
Write-Output '=== STEP3 preview ==='
& $cli preview --project $pkg --qr-output 'C:\Users\23569\PycharmProjects\shuyuan\tools\preview_qr_mg181.png' --qr-format image 2>&1 | Out-String
Write-Output ('PREVIEW_RC=' + $LASTEXITCODE)
