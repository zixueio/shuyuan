# 2027-01-02 v213 音效固化上传:
# 主包 audio/sfx 6 枚平台原生直连(mgapi.sfxRaw, InnerAudioContext useWebAudioImplement /
# H5 iOS new Audio), 零网络/零分包/零 bundle 注册依赖, 版本更新随主包必带;
# 原生失败落 cards 分包 -> /atlas/audio/sfx 远端兜底(v193 链降级二层)
# MG_VER 212->213 (FruitSlice 同步 213)
# 版本 0.0.205, 包指向 fortified3
$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified3'
& $cli upload --project $pkg --version '0.0.205' --desc 'v213 fix: sound effects now always play. Sounds are packed as main-package files (audio/sfx) played natively on every platform - no network, no subpackage, no bundle dependency, guaranteed present on every version update. Falls back to cards subpackage then remote audio if needed.' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
