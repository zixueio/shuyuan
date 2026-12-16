# 体感游戏可行性收口报告（微信平台判定 × 跨平台移交）

> 2026-12-16 · 飞书版: https://feishu.cn/docx/DCGOdRWeqoQBwTx0sKmc2YN2nnc
> 实测环境: iPhone 14 Pro Max / iOS 27.2.1 / 微信 8.0.81 / 基础库 3.18.2 / Cocos Creator 3.8.8 小游戏

## 一、项目背景与目标

体感游戏立项设想（2026-12-16 讨论定版）：玩家用身体动作驱动游戏——两条路线：
①摄像头动作识别（挥手/举臂/深蹲/跳跃）触发游戏事件；②Apple Watch 识别无氧运动触发。
目标形态：手机当主机（摄像头+识别算力），电视投屏当大屏；手机竖屏/横屏与电视三场景共用识别。

体验载体先行落地在微信小游戏「英语争霸」（shuyuan 仓）内做可行性验证：
入口 = 最高进度关卡通关页 🤸 裸符号（⚔ 槽位右侧成组居中），天然只对进度最快玩家可见。
识别核心 MotionCore.ts 独立成纯逻辑模块（零引擎/平台依赖），适配层按平台切换。

## 二、最终结论

**微信小程序/小游戏平台当前无法做摄像头人体/人脸识别体感游戏**（实测定案）。

- VKSession（VisionKit）2D 实时检测（body mode1 / face mode1）在 Cocos 小游戏环境：
  会话能启动、检测循环在跑（30 帧/秒），但**相机纹理管线初始化即失败**——识别锚点恒为零、
  帧对象为空壳、画面黑屏。
- **根因**：iOS 微信 VKSession 内部调用 `gl.createYUVTexture`（微信小游戏私有 GL 扩展，
  标准 WebGL 没有）建相机纹理；该扩展只在微信原生小游戏环境（官方 demo 的 wx.createCanvas
  首屏画布上下文）存在，Cocos 引擎环境的主画布/离屏画布上下文都拿不到。
- gl 绑定**四态全试尽**（主画布 webgl2/webgl1、离屏画布 webgl1、完全不传）均死路；
  完全不传 gl（官方 body 检测指南示例形态）也不出锚点——平台级不可用，非代码问题。
- 系统级摄像头链路完全正常（同机实测）：后台隐私声明补齐后 wx.chooseImage 调微信拍照
  正常打开——问题只在 VK 识别链。

## 三、判定过程完整档案（可复现的证据链）

### 3.1 平台配置关（先后踩平）

1. `errno=112`「接口未在隐私协议中声明」：小游戏后台《用户隐私保护指引》缺「摄像头」项，
   后台补声明后 VKSession.start 即成功。
2. chooseImage 报「api scope is not declared in the privacy agreement」：相机自检按钮
   （微信拍照上屏自检）需要「相册（仅写入）」+「选中的照片或视频信息」类目，补齐后系统
   相机 UI 正常打开。

### 3.2 识别管线关（逐层定位）

1. **第一层（入口/门槛）**：体感入口挂通关页、锚点归一化坐标系、摄像头前后置
   （`config.cameraPosition` 0=后置默认/1=前置）、官方 demo 三差异（plane+检测双 track /
   version v1 / session.requestAnimationFrame 驱动循环）——全部对齐后仍 a=0。
2. **第二层（数据链）**：服务端埋点心跳实证 fn=0（每帧都能拿到 VKFrame 对象）+ bo=0
   （getCameraBuffer 永远返回空）+ be=0（无异常）+ a=0（零识别锚点）+ r 洪水
   （removeAnchors 每分析帧一报，约 30 次/秒）——帧对象是空壳，相机数据从未进 VK 管线。
3. **第三层（根因）**：采样 VKSession 内部调用栈报错 `s.createYUVTexture is not a function`，
   锁定私有 GL 扩展缺失；探测三路上下文（主画布 webgl2/webgl1、离屏 wx 画布 webgl1）
   均无该扩展（hasYUV=false）。
4. **第四层（排除）**：不传 gl 让 VK 自建绑定——仍 a=0；至此四态全试尽，平台级结论成立。

### 3.3 一次偶发命中说明

12:35 会话曾出现一次 body 检测命中（pts=23，腾讯 23 点布局，前 17 点与 COCO17 同序，
17+ 为头顶/颈/指尖/脚尖类扩展点）——偶发扫到人形即丢，不影响「管线已死」结论；但证明了
锚点数据结构：points 归一化 [0,1] y 向下 + confidence 数组 + score 总置信 + origin/size
识别框，该结构跨 face/body 通用。

## 四、平台配置要求清单（将来复活/移植微信系都要）

- 小游戏后台《用户隐私保护指引》必须含：「摄像头」「相册（仅写入）」「选中的照片或视频
  信息」（已配好）。
- VKSession.start 错误码速查：104=用户取消授权（页面出「去开摄像头权限」按钮
  wx.openSetting 引导）；112=接口未在隐私协议中声明；1025/1026=隐私接口被封禁。
- `wx.isVKSupport("v1")` 设备前验；VKFrame.getCameraBuffer 需微信 iOS>=8.0.20 /
  Android>=8.0.30 且创建会话必须传 gl；上屏官方推荐 getCameraTexture（需微信扩展上下文）。

## 五、可复用资产（换平台直接带走）

- **MotionCore.ts**（纯逻辑，零 cc/wx 依赖，TypeScript，存档 `docs/MotionCore.ts`，原路径随 v137 清理已删、git 历史 v129~v136 提交可取回）：
  四动作状态机——挥手=高位腕横向速度 EMA 连续 3 帧超阈 / 举臂=肩腕相对深度冷却计数 /
  深蹲=膝角 130~150 度滞回完整一次 / 跳跃=头顶相对 2 秒慢速基线落回重武装；
  张嘴表情=嘴区几何纵差比滞回（零关键点布局表依赖）；阈值集中在 DEFAULT_TH。
- **调试方法论**（三层埋点，任何平台照抄）：①首锚点原始 JSON 采样上服务器（坐标系/字段名/
  点布局一次定案）②10 秒心跳（锚点数/移除数/帧成功数/帧失败数/末锚点距今/fps）
  ③HUD 直出中间量+阈值（特征值 vs 阈值并排显示，真机对着真人调参不用改代码）。
- **入口设计规格**：通关页 🤸 裸符号（无边框不加纯热区，只点符号本身），双剑槽位右侧一格
  成组居中；门槛=打到/重打自己最前沿关的通关页（level >= prog-1）。
- **错误码/权限引导交互**：errno 文案表 + 授权被拒一键 wx.openSetting + 授权成功自动重启会话。
- **调试页全量代码**：`MotionGame.ts`（v134 表情轮+自检+动画），含 VK 会话管理/骨架渲染/
  待机动画（三条流动正弦波）/事件日志/动作计数，移植时只换适配层。

## 六、下一平台选型参考（供新会话评估）

- **Web/浏览器**：MediaPipe Pose/Face（开源，端侧推理，Chrome/Safari 全平台），PC+手机
  浏览器都能跑，与投屏电视形态天然兼容，零上架审核；弱网/首载模型文件较大需预热。
- **原生 App（iOS/Android）**：iOS Vision framework / ARKit BodyTracking，Android
  MediaPipe / ML Kit，能力最强、延迟最低；代价=双端开发与分发。
- **Unity/其他引擎**：MediaPipe 有 Unity 插件；若走微信生态外的小游戏平台（抖音小游戏等）
  需先验证该平台是否提供摄像头帧与端侧推理通道。
- **Apple Watch 无氧路线（原设想②）**：watchOS 不向三方暴露无氧标签，需 HKLiveWorkoutSession
  实时心率近似或 CoreMotion 自训活动分类模型；与游戏触发链必须走服务器中转，适合「达标解锁」
  不适合即时操控。

注：以上为已知事实汇总，平台最终选型以新会话调研为准。

## 七、微信侧复活路径（将来版本修复扩展后）

- 调试页仍在线上小游戏内：通关页 🤸 进体感调试门页（仅最前沿关可见），打开即自动跑 VK
  会话+心跳埋点，服务器 `mglog.jsonl` 可查各设备 VK 支持面（motion tag:
  start/detect/tick/sample 等相位）。
- 复活判定：任一设备 tick 心跳 a（锚点数）>0 即管线复活；届时按 MotionCore.ts 动作集直接接玩法。
- 若走小程序载体复活：VisionKit+camera 组件为官方成熟路线（官方 miniprogram-demo
  body-detect 全套示例），入口从小游戏 navigateToMiniProgram 跳转。

## 附：版本与代码位置

| 资产 | 位置 |
|------|------|
| 识别核心 | `assets/scripts/game/MotionCore.ts`（v129 起） |
| 调试门页 | `assets/scripts/game/MotionGame.ts`（v134 表情轮形态） |
| 通关页入口 | `FlipDemo.ts` showEncourageCard（v130 门槛 / v129 布局） |
| 发版 | upload 0.0.139~0.0.146（MG_VER 129~130 主线 / MG_VER_MOTION 129~136 体感侧） |
| 探针/断言 | `tools/check_v129main.py`~`check_v136main.py` + `check_v129_art.py`~`check_v136_art.py` |
| 服务端埋点 | ruci 服务器 `/home/ubuntu/ruci/mglog.jsonl`（motion tag） |
| 飞书报告 | https://feishu.cn/docx/DCGOdRWeqoQBwTx0sKmc2YN2nnc |
