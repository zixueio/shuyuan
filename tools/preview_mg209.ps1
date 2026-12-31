# 2026-12-31 v209 preview QR
$cli = 'C:\Program Files (x86)\Tencent\' + [char]24494 + [char]20449 + 'web' + [char]24320 + [char]21457 + [char]32773 + [char]24037 + [char]20855 + '\cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified3'
& $cli preview --project $pkg --qr-output 'C:\Users\23569\PycharmProjects\shuyuan\preview_qr_mg209.png' --qr-format image 2>&1 | Out-String
Write-Output ('PREVIEW_RC=' + $LASTEXITCODE)
