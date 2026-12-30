# 2026-12-30 v196 开屏红字根治+体感符号对齐上传:
# 开屏服务器进度续关同秒重建关卡(2159->2161), 第一批 6 卡插画异步回调
# (远端 tex异常->分包无图->画占位)返回时卡已毁, drawImgPlaceholder 的
# frontFace.addChild 抛 n._children.push 红字钉屏 x6——FlipCard 插画链
# 四处有效性守卫根治(与体感识别无关, 体感纯 DOM 不触引擎节点)
# 竖屏体感 𓀠 视觉对齐: setScale(0.75)+y-3(圣书体字形比 ◁/↻ 大 ~35%
# 且中心偏上), 中心距 50 不变
# MG_VER 195->196
# 版本 0.0.199, 包指向 fortified3
$d = Get-ChildItem 'C:\Program Files (x86)\Tencent' -Directory | Where-Object { $_.Name -like '*web*' } | Select-Object -First 1
$cli = Join-Path $d.FullName 'cli.bat'
$pkg = 'C:\Users\23569\PycharmProjects\shuyuan\build\wechatgame_fortified3'
& $cli upload --project $pkg --version '0.0.199' --desc 'v196 fix: guarded stale card-art callbacks after the boot progress-jump rebuilds the level within the same second (iOS pinned six red n._children.push errors from placeholder drawing on destroyed cards). Also visually aligned the portrait gesture symbol with the pick/rotate symbols (0.75 scale + 3px lower).' 2>&1 | Out-String
Write-Output ('UPLOAD_RC=' + $LASTEXITCODE)
