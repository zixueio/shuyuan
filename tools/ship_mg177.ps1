$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified'
Write-Output '=== STEP-2 post_build_wechat (cards 挪分包+resources 清除, 主包超限 code 10 的解) ==='
python 'C:\Users\23569\PycharmProjects\shuyuan\tools\post_build_wechat.py' 2>&1 | Out-String
Write-Output ('POST_RC=' + $LASTEXITCODE)
if ($LASTEXITCODE -ne 0) { Write-Output 'POST_FAIL_ABORT'; exit 1 }
Write-Output '=== STEP-1 fortify (整包重拷 wechatgame, 必须在 post 之后) ==='
Push-Location 'C:\Users\23569\PycharmProjects\shuyuan\tools\fortify'
npm run fortify 2>&1 | Out-String
Write-Output ('FORTIFY_RC=' + $LASTEXITCODE)
Pop-Location
if ($LASTEXITCODE -ne 0) { Write-Output 'FORTIFY_FAIL_ABORT'; exit 1 }
Write-Output '=== STEP0 graceful quit (防 IDE 多进程缓存旧编译包/握产物句柄) ==='
& $cli quit --project $pkg 2>&1 | Out-String
Write-Output ('QUIT_RC=' + $LASTEXITCODE)
Start-Sleep -Seconds 4
Write-Output '=== STEP1 auto-preview ==='
& $cli auto-preview --project $pkg 2>&1 | Out-String
Write-Output ('AUTOPREV_RC=' + $LASTEXITCODE)
Write-Output '=== STEP2 upload ==='
& $cli upload --project $pkg --version '0.0.179' --desc 'v177 corpus-order rebuild: 7614 levels (4926 corpus section + 2688 tail), 1383 inserted levels flagged new with backfill routing (next-level plays earliest uncleared new level first) and red level-picker chips for pending new levels. MG_VER 177' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
Write-Output '=== STEP3 preview ==='
& $cli preview --project $pkg --qr-output 'C:\Users\23569\PycharmProjects\shuyuan\tools\preview_qr_mg177.png' --qr-format image 2>&1 | Out-String
Write-Output ('PREVIEW_RC=' + $LASTEXITCODE)
