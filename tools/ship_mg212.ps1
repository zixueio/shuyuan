# 2027-01-02 v212 游戏配置室改版配套上传:
# 开屏拉 /mgapi/wordtext 对内联词表原地补丁(改词免发版)+覆盖词音频 per-word av 破缓存
# MG_VER 211->212, 版本 0.0.204, 包指向 fortified3
$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified3'
& $cli upload --project $pkg --version '0.0.204' --desc 'v212 feat: game config room rework - word-level content overrides fetched at boot and patched into the inline word table (no repack needed); per-word audio version busts cache for regenerated TTS.' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
