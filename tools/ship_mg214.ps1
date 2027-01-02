# 2027-01-02 v214 分包提示纠偏上传:
# 开屏门等包 7s->2.5s(包纯增强, 探针后台继续拉)+⚠副标题文案弱化
# MG_VER 213->214, 版本 0.0.206, 包指向 fortified3
$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified3'
& $cli upload --project $pkg --version '0.0.206' --desc 'v214 fix: subpackage loading feedback - boot gate waits 2.5s instead of 7s (bundle is pure enhancement since v189, probe keeps loading in background); failure subtitle softened to a neutral notice, per-image prefetch channel verified healthy via mglog.' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
