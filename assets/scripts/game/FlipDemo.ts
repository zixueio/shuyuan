/**
 * 英语争霸 — 关卡宿主(滑动窗口制, 用户定版 2026-11-17;
 * v126(2026-12-16) 秘密键盘快捷键: PC 微信小游戏 wx.onKeyDown 数字键
 * 1~9 直翻卡(与点卡同链路 flipByKey), 数字小键盘布局——3 词 6 卡场景
 * 下排卡=1/2/3 上排卡=4/5/6 行内左->右(用户定版), 1 词单行 2 卡整行吃
 * 1/2, 2 词 2x2 对角场景 下排 1/2 上排 4/5; 手机端无该 API 自动失效,
 * 界面零变化零提示(用户要求纯隐藏); 对战页(battleOpen 门控)/新词卡/
 * 鼓励卡/排行榜/选关/收集册/复习弹层打开时不响应; MG_VER 122→126
 * (123~125 已被对战侧占用跳过)。
 * v127(2026-12-16): 过关按钮快捷键(用户: 再玩一次快捷键为1、玩下一关2,
 * v126 已真机验收通过)——键 1/2 优先指过关按钮态: 鼓励卡开着时=卡内
 * 🔁再玩一次(同款 拆卡+重开)/encGo 原按钮 emit(TOUCH_END) 听完解锁门
 * Toast 照旧, 主页底部双钮可见时=reset/advance; 末关只有再玩一次 2 无键;
 * 其余键位行为零变化; MG_VER 126→127。
 * v128(2026-12-16): 关前新词卡快捷键(用户: 本关新词卡 再听一遍对应快捷键
 * 1、开始本关对应快捷键 2)——键 1/2 优先级再插一层: 新词卡开着(overlay)
 * 时键1=nwReplay 原按钮 emit(重播不重锁)、键2=nwGo 原按钮 emit(「先听完
 * 中文解释哦」解锁门 Toast 照旧); 优先序=鼓励卡>新词卡>主页双钮>翻卡
 * (三态互斥); MG_VER 127→128。
 * v129~v130(2026-12-16): 体感调试入口+门页(可行性验证, 槽位 ⚔ 右侧/
 * 门槛 level>=prog-1, MG_VER 128→130)。
 * v137(2026-12-16): 体感入口+门页整删(用户拍板)——VK 视觉识别在 Cocos
 * 小游戏环境平台级不可用(iOS 微信 VKSession 内部调 createYUVTexture
 * 私有 GL 扩展建相机纹理, Cocos 三路上下文全拿不到, gl 四态实验全灭,
 * 识别锚点恒零); 删 🤸 入口/motionOn 门槛/motionOpen 键位门控/
 * MotionGame.ts+MotionCore.ts 及引用, ⚔ 回归 x=0 单符号居中, 键位
 * 1~9 优先序回归 鼓励卡>新词卡>主页双钮>翻卡; 可移植资产 MotionCore.ts
 * 存档 docs/MotionCore.ts + git 历史, 判定档案 docs/motion-feasibility.md
 * + 飞书报告 feishu.cn/docx/DCGOdRWeqoQBwTx0sKmc2YN2nnc; MG_VER 130→137
 * (131~136 已被体感侧 MG_VER_MOTION 占用按惯例跳过)。
 * 2026-12-08 用户定版修订: 每关最多 3 词 6 卡(卡阵每行最多 4 张最多 3 行):
 * 每一关新增一个单词, 每个词入关后保留 3 关退出 ——
 * 第 N 关 = 3501 词表第 max(1,N-2)..N 个词(共 min(N,3) 词, 最多 6 卡),
 * 全程 3501 关; 进度存档 mgapi.saveLocal('flip_prog_v1'){level}, 启动续玩;
 * 过关后「下一关」+「再玩一次」并排(第 3501 关只留「再玩一次」)。
 * 全部盖着, 点哪张翻面都读词(FlipCard playOneShot, 连翻两张都出声);
 * 翻开两卡是同一个词 = 配对成功, 上锁「留下」+ 横幅 + 粒子;
 * 不是一对 = 900ms 后两卡自动翻回再试;
 * 本关对数全配齐 = 过关。
 * 布局(720x1280): 副题(496, 词多时折两行) + 卡区容器
 * (LAYOUTS[nW].zoom 缩放) + 横幅(+385 卡上方 v41, SHRINK 680 限宽) +
 * 本关词进度列表(-322..-500 v41 每行 图+词+含义+×N/100 进度条,
 * 词多时行距字号自适应) + 下一关/再玩一次(-545)
 * (标题与底部玩法提示已按用户要求去掉 2026-12-06)。缩放挂容器而
 * 不挂卡片: FlipCard 翻面 tween/pulse 都以卡片 scale 1 为基准,
 * 容器统一缩放互不打架。
 * 每档布局进 LAYOUTS 表(卡位人工审): 1=单行 2 卡(0.85); 2=对角 2x2(0.7);
 * 3=2x3(0.62); 4=2x4(0.48); 5=3 行 4/3/3(0.46); 6=3 行 4/4/4(0.44) ——
 * 每行最多 4 卡最多 3 行(2026-12-06 定版, 原 2x5/2x6/2x7 布局废止删除);
 * 5/6 档世界校验: 宽 (547+150)*zoom<360(0.46=321 / 0.44=307),
 * 高 (460+200)*zoom<360(0.46=304 / 0.44=290, 横幅 -360 之上不压);
 * 5/6 档逐列人工验: 同词两卡全不同列(防同列一眼看穿)。
 * 数据 = WordData.ts 内联词表(源 resources/data/sight_words.json, 353 级
 * 展平 = 3501; CLI 构建稳定跳过 resources bundle, 内联随脚本直出);
 * 插画 = cards 分包 flipart/{art}.webp(word_prompts.py 220 条批量生成)。
 * v33(2026-12-07): 每关发卡后先弹「本关新词」卡——插画+拼写+中文含义,
 * 自动连播 英音→中文朗读, 点「开始本关」才进关(避免小朋友不认识字)。
 * v34(2026-12-07): 回玩已过关卡——右下角常驻「选关回玩」打开选关层,
 * 分页 chips 列出全部已过关卡点选直进; level(屏上关)与 prog(真实进度)
 * 分离, 回玩不回退存档: PROG_KEY 存档/通关上报/续关跳转全部只走 prog,
 * 回玩中选关层附「去第 N 关」一键回真实进度关。
 * v38(2026-12-08): 单词积分+词卡收集——每个词配对成功一次 +1 分(新关
 * 回玩都计, 上限 100, 存档 SCORE_KEY 'flip_score_v1'), 满分=收集到该词
 * 的单词卡(Toast 报喜), 左下角「词卡收集」打开收集册分页展示; 选关层
 * 每个关卡 chip 整钮按词窗配对合计向绿色渐变, 表现刷词进度(满 100 次=全绿)。
 * v40(2026-12-08): 选关 chip 进度改「每关学习遍数」口径——learns=词窗各词
 * 积分最小值(=该关完整学过的遍数), 每 10 遍整钮向绿跳一档(10 档, 满 100 遍
 * 全绿), chip 右下角「×N」实时显示学习遍数, 每过一关立即可见 +1(v39 连续
 * 渐变每关只变 1% 肉眼不可辨, 用户反馈体现不出); 同版删按钮顶部半透明
 * 白高光条(Theme.ts drawButtonShape, 用户反馈白线丑)。
 * v41(2026-12-08): 横幅(配对成功/过关消息)移到卡区上方(原 -360 下方,
 * 用户要求上方可见性更好; 加 SHRINK 680 限宽防长横幅出屏); 底部改常驻
 * 「本关词学习进度」列表——本关词窗每词一行(小图 + 单词 + 中文含义 +
 * 学习次数进度条 ×N/100), 配对成功即时 +1 刷新, 满分行金色; 小图走
 * sight 直链→cards 分包三级链(与卡面同源)带 SpriteFrame 缓存; 词窗
 * 4~6 词时行距/字号/进度条自动收紧不溢出; 下一关/再玩一次 -445→-545。
 * v42(2026-12-08): 两处验收修复——①底部进度列表配对成功后小图突然变大
 * (根因=loadRowArt artCache 缓存命中分支直接用原图宽高 setContentSize,
 * 无 contain-fit; 首载异步分支有等比缩放 ≤imgS, 缓存分支漏抄 → 首次配对
 * rebuildProgList 重建行时命中缓存即撑爆; 修复=缓存分支复制 ok() 的
 * Math.min(imgS/iw, imgS/ih) 等比缩放, 与首载完全一致); ②每关副标题删
 * 「· N 词 M 卡」字样(用户要求不显示), 只留「第 N 关 · 复习…+新词…」。
 * v43(2026-12-08, 头注释漏记补一行): 进度条真实比例/词卡收集挪右上角/
 * 选关回玩挪左上角/通关撒花+praise_en 语音夸奖/新词卡金边「新」徽章。
 * v44(2026-12-09): 用户「每一关开始读完中文解释才能点击开始按钮」——
 * 关前新词卡「开始本关」改两态: 灰锁「听完再开始」(未解锁点按 Toast
 * 提示), 中文朗读播完(clip 时长+400ms 余量)才换绿「开始本关 ▶」放行;
 * 时长不可得(动态加载 duration=0)或音频缺失兜底 2500ms 解锁, 卡面中文
 * 大字始终可见绝不锁死; 「🔊 再听一遍」是用户主动重听不重锁。
 * v45(2026-12-09): 用户「好友排行榜+好友邀请」——①顶部状态栏中位新增
 * 「好友排行」入口, 覆盖层列 自己+好友 按 总积分→学过词数 排名(服务端
 * mg_flip_score 聚合), 前三 🥇🥈🥉 奖牌, 自己行金色, 8 行/页 ‹› 翻页;
 * ②「邀请好友」按钮拉 wx.shareAppMessage 分享卡片(query inv=邀请码);
 * ③邀请落地: 冷启动 getLaunchOptionsSync().query.inv + 回前台 onShow
 * query.inv 自动 friendsAdd 建交(幂等; 未登录=游客注册未完成时 8 秒
 * 重试 ≤3 次), 成功 Toast「已和 XX 成为好友」; ④积分链路上服务器:
 * 开屏+每关通关各全量上报 flipScore(本地 scores 为真源, 服务端逐词
 * 取最大合并单调只进不退), 离线静默不打扰。
 * v47(2026-12-09): 用户「好友排行可以用头像和昵称吗? Id看不出来是谁」
 * ——①榜单行内加圆形头像(微信头像 URL, wx.createImage 直载+avCache
 * 缓存, 无图占位圆+昵称首字); ②未设昵称的玩家(has_nickname=false)
 * 榜单头部提示「点自己那一行设置头像昵称」, 原生 wx.createUserInfoButton
 * 透明铺在自己行上(设计坐标→屏幕 px: X=vw/2+x·fitS·vh/1280, Y=vh/2-
 * y·fitS·vh/1280), 点按弹微信授权拿 nickName/avatarUrl → POST
 * /mgapi/profile(users.nickname+新 mg_profile.avatar)→拉新重画。
 * v48(2026-12-09): 用户「点击自己那一行没有反应」——点按失败分诊:
 * 授权弹窗拒绝会被微信缓存, 之后点按直接返回 auth deny 无弹窗(v47
 * 对失败静默 return=用户看到的「没反应」); 修复=deny 时 Toast 指引并
 * 直接拉起 wx.openSetting(设置里打开「用户信息」), 其余失败 Toast
 * 可重试; 创建包 try/catch; mounted/fail/save 全程 mglog('uib') 埋点。
 * v49(2026-12-09): mglog 实锤 errMsg='getUserInfo:fail please go
 * to mp to announce your privacy usage'——小游戏后台未配置《用户
 * 隐私保护指引》, 微信 2023-09 起不声明收集用户信息(头像昵称)就
 * 禁止获取; 点按失败分诊补 privacy 分支明示平台配置要求(管理员在
 * mp.weixin.qq.com 设置-服务内容声明里勾选用户信息), 配置生效后
 * 现有版本直接成功无需发版。
 * v51(2026-12-09): 用户「6 卡片模式单词卡片对应顺序不是随机的,有
 * 固定顺序, 尤其紧挨着的两关」——v30 洗牌只在后台 order=shuffle 才
 * 生效, 生产配置 default=LAYOUTS 固定排布, 滑窗相邻两关 2 词重叠
 * +排布相同=看起来一模一样; 改为每次进关无条件随机洗牌(任何档位,
 * 回玩同关也重新随机, word/pic 配对关系不破坏), 后台卡序设置同步
 * 移除(ruci 端)。
 * v52(2026-12-09): 用户「六卡的顺序, 还是13、24、56的固定顺序」——
 * v51 是无效洗牌: perm 只换「单词编号→固定配对轨道」的映射, 每对卡
 * 的位置组合(1-3/2-4/5-6)是 LAYOUTS 写死的, 换词不换位。真修=词卡
 * 槽位与图卡槽位各自独立 perm 随机分配, 配对位置组合彻底随机;
 * mgReport('start') 加 ver 版本号, 邀请落地失败补 mglog 不再静默。
 * v53(2026-12-09): 用户「第二关的单词进度条离上面的卡片过于近了,
 * 参考第三关的间距离一些」——第 2 关(4 卡 2x2, zoom 0.7)卡底 -305,
 * 第 3 关(6 卡, zoom 0.62)卡底 -267, 首行统一 -340 时两关间距 35px
 * vs 73px; n=2 首行单独下移 -378, 间距对齐第 3 关 ~73px, 不碰底部
 * 按钮(-545 顶缘 -510)。
 * v65(2026-12-09): 用户「每完成一关, 用这一关的新单词造一个鼓励的
 * 专属的句子, 替换现有的鼓励语言, 鼓励完再显示下一关按钮」(方案评估
 * 见飞书文档 UOc5dLBZ7ob7nlxIabicou3Bnlc, 220 句用户已定稿)——
 * 过关瞬间弹「鼓励卡」全屏覆盖层: 英文专属句大字 + 中文翻译, 自动
 * 连播 英句→中文(服务器 edge-tts 预生成 enc/enczh-<art>.mp3, atlas
 * enc 变体直链, 进关时 prefetchLevel 已预下); 「下一关 ▶」灰锁
 * 「听完再走」, 中文播完解锁(clip 时长+400ms, 兜底 2500ms, v44 同款
 * 绝不锁死), 另有 🔊 再听一遍(不重锁)与 再玩一次; 第 220 关无下一关
 * 只留再玩一次居中。通用横幅文案降为单行「第 N 关完成！」(兜底可见),
 * praise_en.mp3 通用夸奖只在鼓励卡构建异常的兜底分支保留。句子文本
 * 内联词表(FlipWord.enc/enc_cn, inject_enc.py 注入), 过关瞬间零网络。
 * v67(2026-12-10): 词表扩容 220→961 关——新增 Dolch 95 名词(221~315,
 * 动物→食物→身体→家庭→衣饰→家居→玩具→学习→场所出行→自然→时间→其他主题)
 * + 官方 Oxford 3000 A1 非重合词 646 个(316~961, 日常名词→自然→城市→旅行
 * →教育→健康→运动→艺术→社会→经济→媒体→科技→科学→历史→环境→政府→工作
 * →思维→情感→数字时间→功能词收尾), 滑窗/积分/收集/艾宾浩斯机制零改动
 * (全部按 allWords 展平序自适应); 新词配图=用户网站配图(sight_imgs 直链
 * /sight/imgfile/<art> 自动跟随), 发音=词光真人+edge-tts 预生成, 鼓励句
 * 741 句逐词定制/模板生成已预生成 enc/enczh 双语朗读; 老玩家进度 prog
 * 天然续接(220 关通关后 advance 直进 221)。
 * v84(2026-12-11): 用户对战布局定版(仅对战侧, 主线零逻辑改动)——
 * 「选词卡片放到最下面, 玩家12标识放到中线一个左一个右, 中间改成红色
 * 结束按钮, 按下后通晒累计对战成绩」: ①选词卡挪半屏最外端(各自玩家视角
 * 的屏幕底边 local +130); ②玩家1/2 标识卡移中线一左一右(±185, 正立);
 * ③中线中央换红色「结束」钮; ④战绩本地累计存档 battle_record_v1(总局数/
 * 双方胜场/平局/累计比分/最近五局, 打完一局自动记入), 按结束钮冻结当前局
 * (不计成绩)弹战绩通晒面板(再来一局/返回开始页)。MG_VER 83→84。
 * v83(2026-12-11): 用户澄清「我说的是文字方向不是位置」(v82 位置换位
 * 撤销)——位置维持 v80(玩家1 线下/玩家2 线上), 只换文字图片方向: 线下
 * 半屏(玩家1)内容正放(flip=0), 线上半屏(玩家2)内容倒置(flip=180),
 * flip 与位置解耦, 其余 v81 独立选择+触摸加固保留。MG_VER 82→83。
 * v82(2026-12-11): 用户 v81 验收反馈「玩家 1 应该是 2 现在的文字图片
 * 方向, 2 应该是 1 的文字方向」——玩家1(青蓝)换回线上正放半屏,
 * 玩家2(赭红)线下倒置半屏(v80 的换位再反过来, v81 独立选择与触摸结构
 * 加固保留); burst/浮字位置同步换位。MG_VER 81→82。
 * v81(2026-12-11): 用户 v80 真机验收三条(仅对战侧, 主线零逻辑改动)——
 * 「两边是 2 个玩家单独选择, 目前一个选了什么另一个也选什么」「谁先选出
 * 谁赢」「文字和图片方向全部倒过来一人在手机一侧, 目前是无法操作的」:
 * ①答对不再两侧连带亮绿(只亮选定者自己一侧的卡+粒子+浮字, 对方侧不再
 * 显正确答案, 消除「共享选择」观感; 超时/双错仍两侧亮绿=学习); ②倒置
 * 半屏结构加固: 容器不再整体 angle=180, 词板/选项按钮等带触摸处理器节点
 * 全部不旋转摆位镜像到绝对坐标, 仅纯内容(文字/图/玩家卡)单独倒置——
 * 触摸命中区全部轴对齐, 根除倒置半屏点不了的隐患; ③MG_VER 80→81。
 * v80(2026-12-11): 用户 v79 验收反馈两点(仅对战侧, 主线零逻辑改动)——
 * ①「线的下面应该是玩家 1, 上面是玩家 2, 现有文字方向不变互换位置」:
 * 玩家1(青蓝)换到线下倒置半屏(angle=180), 玩家2(赭红)线上正放, 文字方向
 * 不动只换位(burst/浮字/结算配色同步换位); ②「选项还要有中文」: 选项卡
 * 180x220 上图(OPT_BOX 150)下中文释义(26px SHRINK 防溢出)。MG_VER 79→80。
 * v79(2026-12-11): 用户 v78 验收反馈改版(仅对战侧, 主线仍零逻辑改动)——
 * ①分割线改横切: 屏幕长方形割成上下两个近似正方形, 下半屏整体 angle=180,
 * 手机平放两人面对面各自半屏都是正的; ②选项从中文文字改图片=前面学过的词
 * 的配图示意三选一(看词选图, 配图走 /sight/imgfile 磁盘缓存 384 变体与
 * 主线卡面同键, 加载链照搬 FlipCard 三级: 分包 flipart 先上屏→wx.createImage
 * →占位圈); 词池改「有配图的已学词」优先(答案没图=没法答); 结算胜负横幅
 * 双朝向。MG_VER 78→79。
 * v78(2026-12-11): 用户「设计一个对战模式, 对于学习过的词在一部手机上中间
 * 划线两边各显示这个单词倒计时5秒, 两边都会显示这个单词的三个选项其中有一
 * 个是对的, 这条线两边分别是两个玩家, 谁先选对的那边得分」+「做一个开始页
 * 面进入常规游戏模式或亲友对战模式, 不影响主线」——新增 StartMenu(开始页:
 * ⏩ 开始闯关=主线原样 / 👥 亲友对战) + Battle(同屏对战: 中间划线两侧各一名
 * 玩家, 同一个已学词+三个中文释义选项两侧各自洗牌, 5 秒倒计时先点对得分,
 * 点错本题禁手, 都不中亮绿正确答案进下一题, 10 题结算胜负/再来一局/回开始
 * 页; 词池=本地进度 prog 内已学词, 干扰项先已学池后全表借, 服务器进度只抬
 * 不降下一局生效)。Boot 装配改走开始页二选一, FlipDemo 主线零改动,
 * MG_VER 77→78。
 * v77(2026-12-11): 修「通关卡文字与语音不一致」——根因=用户手机跑体验版
 * 0.0.73(旧包内联旧句文本), 服务器音频已重生成=旧文字新语音; 另一处隐患=
 * 旧版期间下载的旧句 mp3 以同 URL 缓存在本机(loadRemote 缓存跨版本持久),
 * 切新版后会新文字旧语音——encUrl/encZhUrl 加 ?v=76 突破缓存。MG_VER 76→77。
 * v76(2026-12-11): 221~961 关(741 词)鼓励句全量重造——用户报「猫说狗说这样的
 * 句子太懒, 没有利用单词本身的含义」(223 猫/226 狗实证: The cat says/High five!
 * You mastered the cat 等模板池句)。741 句逐词按词义手写(EN+CN): 名词锚定语义
 * 场景(squirrel→collect nuts/sheep→counting sheep/cake→a piece of cake), 动词/形
 * 容词/功能词按含义造句, 校验=词边界(允许规则复数 legs/stars)。MG_VER 75→76。
 * v74(2026-12-10): 词表二次扩容 961→1667 关——新增 A2 词 706 个(962~1667,
 * 用户提供的 A2 词表, 与现役 961 词去重后 706: sure 已在 A1 段剔除), 滑窗/
 * 积分/收集/艾宾浩斯机制零改动自适应; 每词素材与 v67 同构: cn 释义(词光
 * +ECDICT 清洗+53 词手工)/py pypinyin/enc+enc_cn 鼓励句(约 235 句逐词手工
 * +词性模板池, 词边界校验全过)/au=词光真人+edge-tts 兜底 37 词, 服务器
 * enc/enczh/cn/tts 音频全量预生成(_images 本轮未配, /sight/imgfile 404 走
 * 占位圈, 后补图即显); MAX_LEVEL 961→1667, MG_VER 73→74。
 * v75(2026-12-10): 修「换图后大小图不一致」(用户 180 关 about 实报: 卡面
 * 已是新图, 底部进度条词行小图还是旧图)——同一配图四个展示面(图片卡大图/
 * 单词卡小图/进度行小图/新词卡)缓存层过期节奏不同: 卡面每轮重建查磁盘缓存
 * (24h TTL 过期即重下新图), 进度行第一次装载后进 artCache 会话内存整会话
 * 不复查→卡面新图/进度行旧图。版本贯通解决这一类: ①服务器 /mgapi/gamecfg
 * 下发 img_epoch(sight_imgs 目录 mtime+文件数指纹, /sight 换图/删图即变),
 * 开屏接进 Cache.setImgEpoch——版本变整批作废 mgcache/img_* 重取(文件名
 * 不带 epoch: Cache 被 main/cards 两包各打一份, 版本进名=两份拷贝缓存永不
 * 共享, wipe 走同一目录两份都能作废), 换图秒级跟随; ②loadRowArt 删
 * artCache(磁盘缓存命中=本地路径
 * 解码零网络, 该内存层只留不一致风险无收益), 进度行与卡面同源同拍;
 * ③Cache.ts 同图并发去重(warmImage/卡面/进度行同拍 miss 只下一次, 免重复
 * 下载+并发写同路径互踩); MG_VER 74→75。
 * v68(2026-12-10): 用户「过关后再玩一次和下一关按钮过于离页面两边近,
 * 需要居中一些」——①底部横幅按钮 300@±170→270@±150(外缘 320→285,
 * 距屏边 40→75px, 按钮间距 40→30; 下一关右手位语义保留 v62);
 * ②鼓励卡三按钮 170@±205→160@±190(距卡边 10→30px, 间距 35→30);
 * win 分支 again 重定位同步 -150(v63 重叠教训: 该处坐标必须与
 * constructor 同步)。纯视觉零逻辑改动。
 * v69(2026-12-10): 用户「按钮大小以及样式建议参考本关新词和开始本关的
 * 按钮, 保持一致性」——过关按钮全部对齐关前新词卡规格 250x76/字号 30:
 * ①底部横幅 下一关/再玩一次 270x70@±150,-545→250x76@±140,-548(距屏边
 * 95px; y 微调保住 v53「进度列表不碰按钮顶缘 -510」约束); ②鼓励卡按钮
 * 改两行排布做到同规格: 上排 再听一遍|再玩一次(±135, y-210), 下排
 * 「听完再走」居中主钮位(解锁换绿「下一关 ▶」, 与新词卡「开始本关 ▶」
 * 同款; releaseEncGo 重绘同步 250x76); 末关双钮一行 ±135 落 y=-310 与
 * 新词卡完全同几何; ③MG_VER 68→69。纯视觉零逻辑改动。
 * v70(2026-12-10): 用户定版过关页——「过关之后的页面还是只留再玩一次
 * 以及玩下一关按钮, 再玩一次前面加一个循环的表情, 位置大小和本关新词
 * 中的再听一次以及开始本关按钮一样, 再听一遍的喇叭图标放到中文解释
 * 右边, 只留一个图标」+ 追加「喇叭和中文紧挨着」「全游戏图标统一
 * emoji 风格」: ①鼓励卡删「🔊 再听一遍」按钮, 只留两钮
 * 「🔁 再玩一次(-135) | 听完再走(→下一关 ▶️)(+135)」y=-310, 与新词卡
 * 再听一遍/开始本关完全同几何(250x76/号30); 末关只留 🔁 再玩一次居中;
 * ②重播入口=🔊 内联中文译文行尾紧挨文字(随长度自适应, 整行可点重播
 * 不重锁, 只此一个喇叭图标); ③鼓励卡弹出成功时隐藏底部横幅双钮(页面
 * 只留一套按钮, 卡构建失败仍走横幅钮兜底); ④底部横幅再玩一次文案同步
 * 加 🔁 前缀; ⑤全游戏图标统一 emoji 形态(带 VS16): 下一关 ▶/开始本关
 * ▶→▶️, 翻页 ‹ 上一页/下一页 ›→◀️/▶️(选关+词卡册+排行榜六处), 异常
 * 提示 ⚠→⚠️(两处); ×N/100 计数保留(语义非图标); ⑥MG_VER 69→70。
 * 发版纪律: IDE 进程全杀后冷构建再出码, mglog 验 ver(16:34:44 实证
 * v69 已到机)。
 * v71(2026-12-10): 用户验收 v70 后三处修正——①「下一关」按钮文字改
 * 「玩下一关」(底部横幅+鼓励卡解锁态两处); ②▶️/◀️/⚠️ 右侧出现小方块
 * bug: VS16 变体选择符(U+FE0F)在这套渲染器上显示为豆腐块, 全部改用
 * 天然 emoji 箭头(无需 VS16 直接彩色渲染): 下一关 ▶️→玩下一关 ⏩、
 * 开始本关 ▶️→开始本关 ⏩、翻页 ◀️/▶️→⏪/⏩ 六处; ⚠️ 回退纯 ⚠(仅
 * 资源异常诊断行出现, 原始形态无方块); ③喇叭与中文贴合 v70 最终版已
 * 内联实现, 不再改。MG_VER 70→71。
 * 开始本关 ▶️→开始本关 ⏩、翻页 ◀️/▶️→⏪/⏩ 六处; ⚠️ 回退纯 ⚠(仅
 * 资源异常诊断行出现, 原始形态无方块); ③喇叭与中文贴合 v70 最终版已
 * 内联实现, 不再改。MG_VER 70→71。
 * v72(2026-12-10): 用户继续精调喇叭与译文——「首先是翻译先居中, 不是
 * 加上喇叭居中。其次翻译和喇叭还是又留空, 没有紧挨着」: ①译文文字
 * 先居中=改自然宽 Label(overflow NONE 锚点居中=文字正中, 不再把
 * 「译文+🔊」整体居中顶偏), 长译文按长度缩号(len>=16→26/>=12→30/
 * 其余 34)替代 SHRINK 盒; ②喇叭零间隙=渲染完成后读译文 UITransform
 * 实宽, 把 🔊 子节点钉到 tw/2+0.6×字号 处(贴末字右缘); ③点译文或
 * 喇叭都触发重播。MG_VER 71→72。
 * v73(2026-12-10): 修复 v72 致命回归「过关后鼓励卡整卡消失, 直接下一
 * 关/鼓励句和翻译都没了」——根因=喇叭定位用了 this.scheduleOnce,
 * 而 FlipDemo 是普通类不是 Component(esbuild 不做类型检查编译期拦
 * 不住), 运行时 TypeError 被 showEncourageCard 的 try/catch 吞掉,
 * 且抛点在 root.addChild(ov) 之前=整卡未上屏, mglog 'enc' 埋点实锤
 * this.scheduleOnce is not a function ×3。修复=改 setTimeout(50ms)
 * 轮询等 Label 首帧量出实宽再钉喇叭(tries=10 兜底, isValid+encOv
 * 守卫防销毁后回调)。教训: 普通类宿主里只用 setTimeout+守卫, 别用
 * Component 生命周期 API。MG_VER 72→73。
 * v138(2026-12-17): 横屏模式(用户「调整为横屏后利用好所有屏幕空间放大
 * 现有的词卡, 便于在 PC 场景玩儿」)——①横屏判定=可见设计宽>1800
 * (FIXED_HEIGHT 高恒 1280, 宽随屏幕比例; 16:9 全屏 ≈2276, 手机 ≈590
 * 不误伤); ②卡阵重排: 2 行 x N 列(N=词窗词数, 1 词单行 2 卡), 槽位
 * 间隔 340x440, 缩放=可用宽/需要宽 与 横幅下缘~按钮顶缘 830px 竖向
 * 预算取 min 再封顶 1.15——3 词 6 卡从竖屏 0.62 放大到 ~0.99(卡面
 * 296x396, 面积 2.5 倍), 卡区中心右移 x=330 给左侧栏让位; ③本关词
 * 学习进度列表移到屏幕左侧竖排栏(列中心 x=-visW/2+340, 恒舒适档
 * 行距 88 竖向居中于卡带), 副题/横幅/双钮/选关钮/版本角标跟随卡区
 * 或屏幕边缘重摆; ④窗口 resize 实时重排(view.setResizeCallback):
 * 模式切换=按 kind+词序把现有卡重映射到新槽位(不洗牌不重置, 翻开/
 * 锁定状态全保留), 同模式变宽只重算列位与缩放; ⑤全部覆盖层遮罩
 * 加宽到 maskW()(Theme 新助手)=盖满横屏全宽, 防两侧点击穿透到底下
 * 卡区(新词卡/鼓励卡/选关/收集册/排行/复习弹层/加载页/对战页同款);
 * 对战页版式不动(面对面双人竖屏玩法, 横屏下居中可玩)。数字键位
 * cardForKey 按行分组自适应(2 行 x 3 列与竖屏同构 1/2/3+4/5/6 全通)。
 * MG_VER 137→138。
 * v139(2026-12-17): 横屏手动切换钮(用户反馈 v138 只有自动判定没有
 * 入口可切)——左下角常驻「🖥 横屏模式/📱 竖屏模式」双态钮: 点击立即
 * 切换布局并记忆(saveLocal flip_land_v1, 手动选择优先于自动判定,
 * resize 重排时仍优先; 自动判定只做未手动选择时的初始默认); 窄屏
 * (visW<1500, 手机竖屏)点按只 Toast 指引不切换——手机微信小游戏系统
 * 锁竖屏物理放不下横屏布局, 手机横屏走浏览器开网页版转屏(自动判定
 * 已覆盖)。MG_VER 138→139。
 * v140(2026-12-17): 切换钮改真旋转(用户 PC 微信小游戏默认手机比例
 * 窗口 visW<1500 被 v139 窄屏守卫拒绝, 「我电脑上点按钮提示要在电脑
 * 上用」+点名要「旋转按钮」)——按钮改 🔄 图标钮(96x96 左下角), 点击
 * 整个 root 旋转 90°(angle=-90, 内容顶边朝屏幕右=转设备顺时针向)
 * +等比缩放 k=visW/1280 铺满窗口: 竖长窗口/手机微信竖屏全都可以
 * 旋转到横屏玩(用户横着拿设备/显示器物理竖放即得横向画面), 窄屏
 * 守卫整个删除; 旋转后有效视口=设计宽 1280/k(横屏布局全代码按
 * landVisW() 取宽), Theme.landState 同步给 maskW() 让全部覆盖层
 * 遮罩按旋转视口加宽; 模式选择: 手动开+visW>=1280=自然横屏(不旋转,
 * 宽窗口大卡阵), 手动开+visW<1280=旋转横屏, 手动关=竖屏, 未选择=
 * visW>1800 自动自然横屏; root 缩放由 FlipDemo 接管(旋转态 k 覆盖
 * Boot 的 fitS, 退出旋转恢复 fitS=min(1,visW/720)); 旋转态跳过
 * 排行榜原生用户信息按钮挂载(设计→屏幕 px 换算不含旋转变换)。
 * MG_VER 139→140。
 * v141(2026-12-17): PC 全屏自动横屏修复(用户 v140 实测「旋转过来了, 但
 * PC 全屏模式下成竖着的了, 是不是应该通过 PC 全屏按钮触发」)——①宽屏
 * 无条件自然横屏: visW>1800 时 landEff 恒 true, 手动选择(含存档 pref=0)
 * 只在窄窗口生效——全屏/拖宽窗口必然进自然大卡阵, 竖屏列不再出现在宽
 * 屏里; ②resize 双保险: view.setResizeCallback 之外直挂 wx.onWindowResize
 * (PC 微信小游戏全屏切换可能不透传引擎回调)+1.5s 轮询对比可视尺寸变化
 * 兜底(任何原因丢事件的转屏/全屏/拖拽 1.5s 内补重排), lastVw/Vh 记
 * 上次尺寸避免空转。MG_VER 140→141。
 * v142(2026-12-17): 旋转机制整拆, 横屏=纯布局适配(用户「设备不应该
 * 旋转, 旋转后没法玩了视角不能变, 只是调整的是布局」——设备/显示器
 * 物理转不了, v140 的内容旋转 90° 在用户处不可用)——🔄 按钮保留但
 * 行为改为: 画面始终正立, 只换横排布局。删 landRot/landVisW/
 * applyRootTransform/root.angle/root 缩放接管/Theme.landState(uib
 * 旋转守卫随之删, 排行榜原生按钮恢复), LAND_ROT_MAX 换 LAND_SIDE_MIN
 * =1500(横屏且 visW 高于此=侧栏大卡阵布局, 否则=紧凑布局: 卡阵 2 行
 * 放大居中 zoom=min((visW-40)/需要宽, 580/需要高, 1.15), 进度列表回
 * 底部竖屏位, 家具全部正立竖屏坐标)。模式表: visW>1800 自动横屏(侧
 * 栏), 手动开+visW>1500 侧栏横屏, 手动开+visW<=1500 紧凑横屏(用户
 * PC 手机比例窗口 ~720 即此档: 3 词 6 卡 0.62→~0.69, 1 词 2 卡到
 * ~1.06), 手动关/未选择=竖屏; resize 三重保险照旧(v141)。MG_VER
 * 141→142。
 * v145(2026-12-17): 横屏极简化+🔄 裸符号(用户「手机上旋转按钮只保留
 * 符号不要周边按钮; 横屏、PC 全屏模式下只显示六张卡片, 尽量使用好
 * 屏幕」)——①🔄 改裸符号(label 无底板无边框, 只点符号本身, 同 ⚔/✨
 * 入口定版惯例, 48px 左下角); ②横屏(手机旋转/PC 全屏自动/手动切)统一
 * 为全屏只有卡片: 副题/进度列表/玩下一关/再玩一次/选关回玩全部隐藏,
 * 横幅移顶部 y=600 过关提示不压卡, 卡阵 2 行居中缩放=min(1.45,
 * (W-80)/需要宽, 1160/需要高)——预算从侧栏档 830/紧凑档 580 放开到
 * 全屏 1160, 封顶 1.15→1.45(卡面图框 264*1.45=383px 仍不超 384 图源
 * 不糊): 3 词 6 卡卡面 414x552 几乎占满全高; ③过关双钮/选关钮的激活
 * 点全部加 !landCur 门(完成关时不再把钮点亮到卡区底下), 竖屏恢复时
 * 选关钮按 prog 还原; ④侧栏布局/紧凑布局两档删除(LAND_SIDE_MIN/
 * LAND_COL_HW/LAND_ROW_H/LAND_ZONE_X/Y 清除), 横屏只有一种形态。
 * MG_VER 143→145(144 已被 game.json displayMode 补丁提交名占用跳过)。
 * v148(2026-12-17): 竖屏左上角紧凑化(用户「竖屏模式左上角两个按钮间距
 * 太远不美观, 选关按钮和下面的其他元素一样左对齐, 和第XX关的'第'字
 * 对齐; 切换横屏按钮间距整体布局有些稀疏」)——竖屏分支照 v147 横屏
 * 左列同构: ①副题(第 N 关·…)从屏中居中改左对齐, 锚点左+LEFT+520 宽
 * SHRINK 盒, 左缘 x=-266 对齐 ↩ 符号左缘, y 496→515 贴符号行下方;
 * ②↻ 中心距 ↩ 72→50 收紧(-178→-200), ↩ 位置不动。仅动 applyLandFrame
 * 竖屏分支 4 处摆位, 横屏两档与全部交互零变化。MG_VER 147→148。
 * v149(2026-12-17): 横屏侧栏档左列分行放大+右列进度改柱状(用户「横屏
 * 左上角关卡信息被左上角卡牌挡住, 第XX关以及复习词新词分多行展示,
 * 字体放大; 右上角单词进度条横向显示单词比较小, 要不取消进度条要不
 * 横屏下改柱状; 左右两边字体大小要一致美观」)——①关卡信息拆两行:
 * 新增 levelNode(40px 粗体「第 N 关/艾宾浩斯复习」)@左列行1(lx,525),
 * subLab 变行2 只装复习+新词(30px, 350 宽 SHRINK @(lx,478))——左列
 * 净宽恒 360(卡阵 maxHalf=W/2-420 让位), 350 盒宽留呼吸永不碰卡
 * (原 460 盒右缘在 1707 窗伸进卡区 100px=挡卡根因); subtitle 拆
 * subtitleHead/subtitleTail, 竖屏仍用组合串(subtitle)不受影响;
 * ②右列进度行改柱状板: 380x76 行(不再整盒缩放, 字号真实渲染)——
 * 图 48+词 30px/义 20px 两行堆叠+右端竖向学习柱 14x56 自底向上填充
 * (满档金色), ×N/100 数字随横条一并去掉; 行距 84 盒中心 y=340(6 词顶
 * 588 不碰横幅 615), 列中心=卡阵右缘+40+半宽钳屏右安全边; 词 30px=
 * 左列行2 30px 左右字体一致。竖屏(v148)/窄横屏(v145)零变化。
 * MG_VER 148→149。
 * v151(2026-12-17): 用户「小游戏只需要在翻卡的页面右下角显示版本号, 其他
 * 位置不需要都去掉, 尤其开始关卡位置, 那么大不好看」——版本号显示收敛到
 * 游戏页右下角 verLab(v60 角标)单点: ①开始加载页标题「英语争霸 v150」
 * 去掉版本号只留「英语争霸」(34px 大字带版本确实突兀); ②对战页右下角
 * v125 角标删除(翻卡页保留即可覆盖排查需求)。mglog 埋点 ver 字段与
 * MG_VER/MG_VER_BATTLE 常量不动(埋点识别版本能力零回退)。MG_VER
 * 150→151。
 * v152(2026-12-18): 按钮图标去 emoji 换裸符号(用户「iOS 返回选关是个 emoji
 * 表情, 和 PC 上打开的符号不一样, 都用符号」+ 追加「再玩一次/玩下一关/
 * 再听一遍/开始本关按钮中的 emoji 也找合适的裸符号代替」)——根因=iOS
 * 文本栈对 emoji-data 表内码位默认给彩色 emoji 呈现(↩ U+21A9 无 VS16 也
 * 强制 emoji), PC 走单色文本符号=两端不一致且染不了主题墨色; 全换表外
 * 码位(Emoji=No)保证两端同为单色文本形态: ①返回选关 ↩→←(U+2190);
 * ②再玩一次 🔁→↺(U+21BA, 与横竖屏 ↻ 同族反向, 底部横幅+鼓励卡两处);
 * ③开始本关/玩下一关 ⏩→→(U+2192, 新词卡/鼓励卡解锁重绘两处); ④再听一遍
 * 🔊→♪(U+266A)。⚔/✨ 定版锁死不动; 翻页 ⏪/⏩、对战页 🔁/▶、开始页 ⏩
 * 不在本次范围维持原样。MG_VER 151→152。
 * v153(2026-12-18): 用户四组选型调整 v152 符号(预览页候选实选)——①返回
 * 选关 ←→◁(U+25C3 空心左三角, 与 ▷ 镜像成对); ②再玩一次 ↺→⟲(U+27F2
 * 细线开口循环); ③开始本关/玩下一关 →→▷(U+25B7 空心播放三角, 恢复 v69
 * ▶ 的播放意象文本形态); ④再听一遍 ♪→Graphics 矢量喇叭(C.ink 墨色,
 * 按钮文字右移 16px 视觉组居中)——Unicode 喇叭只有 U+1F50X 纯 emoji 码位
 * 平台强制配色染不了主题色(v147 实证), 矢量绘制是「喇叭形态+主题色+
 * 双端一致」唯一解。MG_VER 152→153。
 * v155(2026-12-18): 词表三次扩容 1667→1782 关——新增图解词典词 115 个
 * (1668~1782, 用户提供的图解词典词表: 语法术语+家庭称谓+场所交通+短语
 * 动词, 与现役 1667 词按 art 归一形去重零撞车; hello/colour/grey/centre/
 * grandmother/mum 的变体拼写 hallo/hullo/color/gray/center/town centre/
 * grandma/mom 系词典既有词条保留), 滑窗/积分/收集/艾宾浩斯机制零改动
 * 自适应; 每词素材: cn/py/enc/enc_cn 全手工(ruci deploy/pic_game_content.py
 * 词边界校验全过)/au=词光真人 28 词+edge-tts 兜底 87 词, 服务器 enc/enczh/
 * cn/tts 音频全量预生成(432 个零失败); 配图用户已全部传完(/sight/imgfile
 * 实时出图); 工作室 word_tags 打 pic 标签。MAX_LEVEL 1667→1782。
 * (v154=并发会话 7e24a7d WebKit 卡面图修复, 本版含其修复; MG_VER 154→155
 * 防两笔不同构建同报 ver:154 污染 mglog 版本埋点)
 * v156(2026-12-18): 微信同步登录——用户「增加微信登录入口, 让游戏进度和
 * 小游戏可以同步」: H5(iOS App WKWebView/浏览器 /app/)没有 wx.login,
 * 微信开放平台网站应用又需企业认证, 一次性短码配对是免认证跨端登录唯一
 * 路——排行榜底行新增「微信同步」: 微信端出码(8 位无易混淆字符 10 分钟
 * 单次有效, 服务端 mg_sync_code 一号一码重生成顶旧), H5 端 DOM 原生输入
 * 行输码 /mgapi/sync/redeem 切到微信同款账号, 当前游客进度服务端单调
 * 并入(铜钱学识建筑/关卡/词积分逐词/复习排程全取大), 成功清账号缓存后
 * 整页刷新走全新登录链; 键位守卫与覆盖层同口径。MG_VER 155→156。
 * 词表四次扩容(2026-12-18, 数据预备未进游戏——素材配齐才发版): 1782→2113
 * 关——新增图解词典词 331 个(1783~2113, 第二批图解词典词表: 动词短语/
 * 学科术语/职业身份/食品运动, 与现役 1782 词 art 归一形零撞车), 机制零
 * 改动自适应; 每词素材: cn/py/enc/enc_cn 全手工(ruci deploy/
 * pic2_game_content.py 词边界校验全过)/au=词光真人 147 词+edge-tts 兜底
 * 184 词, 服务器 enc/enczh/cn/tts 四路音频全量预生成; 配图用户稍后上传
 * (/sight/imgfile 实时出图, 未传图先显示占位圈); 工作室 word_tags 同打
 * pic 标签。MAX_LEVEL 维持 1782(素材未齐包不进游戏, 2026-12-18 用户定版)。
 * 词表五次扩容(2026-12-18, 数据预备未进游戏——素材配齐后随下次发版带入): 2113→3501
 * 关——新增图解词典词 1388 个(2114~3501, 第三批图解词典词表: 缩写/学科
 * 术语/职业/媒介科技/环保能源等, 与现役 2113 词 art 归一形零撞车), 机制
 * 零改动自适应; 每词素材: cn/py/enc/enc_cn 全手工(ruci deploy/
 * pic3_game_content.py 真源, 词边界校验全过)/au=词光真人 800 词+edge-tts
 * 兜底 598 词(四路音频预生成中); 配图待传(占位圈过渡); pic 标签。
 * MAX_LEVEL 维持 1782(游戏端)。
 * v157(2026-12-18): 微信登录改扫码/一键(用户「我要的是微信登录, 同步码
 * 太麻烦」+「iOS 应该是支持微信一键登录」)——网页/App 出票(5 分钟)后:
 * ①微信一键登录=服务端 generatescheme 出 weixin://dl/business 链接, 点按
 * 直接拉起微信进小游戏(需小游戏正式发布后 errcode 85079 才通, 未发布
 * openlink=null 自动隐藏按钮走扫码); ②二维码=getwxacodeunlimit 小程序码
 * (240x240 Sprite, nativeImageLoad 直载), env_version=trial(体验版通道,
 * 正式发布后 config_local 切 release); ③同步码降级为底部 DOM 兜底输入行
 * (openlink 为空才显示)。小游戏端冷启动/onShow 解析 query.scene=L<ticket>
 * 或 URL Scheme query lt=<ticket>, afterLogin 门后自动确认(幂等+重试≤3,
 * 与邀请建交同款竞速窗口); H5 轮询 2s 一次 confirmed 切号整页刷新。
 * MG_VER 156→157。
 * v159(2026-12-19): 侧栏档双钮挪右列单词进度条下方并放大成胶囊钮(用户
 * 「小游戏和 iOS 横屏模式两个按钮都调整到进度条下面」「两个按钮尺寸太小
 * 了...放大按钮尺寸方便点选」)——◁选关/↻横竖切换原为左上角 28px 裸符号,
 * 手机旋转横屏(root -90°)下实际渲染仅 ~9pt 难点中, 且物理位随旋转落到
 * 系统状态栏图标角(iOS 壳电量/时间遮挡); 改 170x96 号 30 胶囊钮(◁ 选关/
 * ↻ 竖屏)置于右列进度列表底缘下 46px 并排(列中心±97), 竖屏/窄横屏仍用
 * 裸符号零变化; 右列几何抽 progColGeom 进度列表与双钮共用(同源同拍防
 * 两处各算各的漂移)。配 iOS 壳同期状态栏隐藏(build 8 全屏沉浸)。竖屏/
 * PC 宽窗/紧凑横屏布局零回退。MG_VER 158→159。
 * v159b 探针修正(同版第二笔构建, MG_VER 159→160 防 v159 已随 iOS build 8
 * 上船后两笔构建同报 ver:159 污染埋点): playwright 探针实证 PC boot 自动
 * 横屏链上双钮停在空窗几何(applyLandFrame 在 curWin/zoom 终值之前跑,
 * Math.max(0,2) 守卫落位后无人补摆; 手机 ↻ 切换链 reflow→frame→rebuild
 * 顺序正确不受影响)——落位抽 placeSideBtns(n), rebuildProgList 侧栏档
 * 分支拿到终值几何后补摆(applyLandFrame 只管显隐+门控)。
 * v161(2026-12-19): 修侧栏档旧裸符号选关钮复显(用户报 iOS build 9 横屏
 * 「开始新的一关后, 第一个卡牌右上角漂浮一个选关按钮」)——startLevel 与
 * 登录进度跳关两处遗留赋值 pickBtn.active=!landNarrow()/prog>=2 只排除了
 * 窄横屏, 侧栏档会重新点亮 v159 已隐藏的 28px ◁ 裸符号; v159 侧栏分支
 * 已不再给它摆位, 复显后停在构造位 (-250,575)=旋转横屏下首卡右上角漂浮
 * 残影。修=两处门控改 !landCur(侧栏档/窄横屏一律不亮裸符号, 侧栏档选关
 * 走 sidePick 胶囊其显隐由 applyLandFrame 门控)。竖屏/窄横屏行为零变化。
 * MG_VER 160→161。
 * v162(2026-12-19): H5 体感动作识别(用户「在 iOS 以及 Mac 版本上的横屏
 * 模式下增加动作识别功能, 调出前置摄像头, 根据 Windows 上的脚本, 不同
 * 动作触发 123456 和 Windows 版本一致, 用这些动作操作游戏, 横屏模式
 * 左侧类似 Windows 做一个实时画面显示动作点」)——新模块 GestureCtl.ts
 * (零 cc 依赖纯 DOM): MediaPipe PoseLandmarker lite 同源加载
 * (build/web-mobile/gesture/ → /app/gesture/ 与 App 内置包同份, 零 CORS
 * 零外网), detectPoseAction 逐行移植 ruci gesture_keys/pose_keys.py
 * (同阈值 RAISE 0.04/NEUTRAL 0.06/PALM_X 0.12/FOOT 0.10/VIS 0.5+同
 * 优先级+同去抖 4 帧/冷却 1.2s/动作离开再武装), 映射一字不差 左臂=4
 * 双臂=5 右臂=6 左脚=1 合十=2 右脚=3, 触发走 onKeyDigit({key})=键盘
 * 完全同权(鼓励卡/新词卡/翻卡全场景等效)。入口=侧栏档双胶囊下第二行
 * 「动作」钮(H5-only, 微信端 supported()=false 自动隐), 开=前置摄像头
 * +左侧实时画面(镜像视频+骨架点+动作名/进度条/键闪烁, pointer-events
 * :none), iOS 旋转横屏整体 CSS rotate(90°) 钉页面底缘=玩家视角左缘;
 * 竖屏/窄横屏自动停(applyLandFrame choke point)。MG_VER 161→162。
 * v163(2026-12-19) 体感三项修正(用户真机反馈): ①竖屏也支持动作——
 * 竖屏 𓀠 裸符号入口(用户指定符号, ◁/↻ 同款 28px 排一行中心距 50,
 * 表外码位单色渲染), 识别不再随切竖屏中断(只有窄横屏停); ②横屏视频
 * 挪玩家视角左侧——v162 钉页面底缘实测落玩家视角右下压一张卡(视角
 * 映射校准: 旋转内容阅读方向→page +y, 玩家左缘=page 顶带), 放 page
 * 顶带左段(left:330/top:10)避开左列关卡信息与卡阵; ③iOS 人像倒置
 * 修复——WKWebView getUserMedia 流无方向元数据相对竖屏观看 180° 倒,
 * iOS UA 端视频在镜像上追加 rotate(180deg)(桌面/安卓方向正确不加),
 * gest start 埋点带 flip180 字段可远程核对。MG_VER 162→163。
 * v164(2026-12-19) 体感竖屏形态修正(用户「竖屏模式下视频改成竖长的,
 * 现在显示人像是上下颠倒的需要翻转过来」): 两轮真机反馈合并推演唯一
 * 自洽模型=iOS 竖屏锁定壳里前置流为横向帧且人像横躺(v162 横屏纯镜像
 * 「倒着」=横躺一侧, v163 竖屏镜像+180°「上下颠倒」=另一侧)——①竖屏
 * 盒改竖长 132x196 @14/170(用户要求形态, 与转正后人像竖构图配套);
 * ②视频修正在镜像之上转 90°(头从画面左右边缘转到顶部)替代 180°,
 * 横屏盒同步改玩家视角左缘竖长 140x176(left=innerWidth-14/top:125);
 * ③gest 首帧快照埋点(160px JPEG 到自家 mglog, 一次即停)——方向若仍
 * 不对直接看真实帧定 ±90 号, 终结盲猜; gest start 埋点带 tr 全串。
 * MG_VER 163→164。
 * v165(2026-12-19) 体感方向定案(用户「人像需要向右旋转 90 度, 横屏
 * 竖屏都要调」+mglog 真机快照 beacon 首次回传): θ 序列闭环——v163
 * θ=180 竖屏头朝下、v164 θ=90 两模式头朝左需向右转 90°, θ 每减 90
 * 人像顺时针 90 ⇒ θ=0 头朝上=镜像即可, iOS 不加任何旋转(与桌面统一,
 * videoTransform 恒 'scaleX(-1)')。快照黑帧修复: 800ms 定时 iOS 未出
 * 真实像素, 改就绪重试(videoWidth>=100 才拍, 2s 起每 1.5s 至多 6 次)。
 * MG_VER 164→165。
 * v166(2026-12-19) 体感摆位零遮挡回归+横屏方向恢复(用户「横屏模式向左
 * 旋转 90 度。现在横竖屏模式视频都会遮挡一部分卡牌, 不让视频遮挡卡牌
 * 或其他元素」): ①横屏方向——真机 A/B 实证定案: v164 横屏镜像+90°无
 * 方向投诉(隐性验收), v165 统一纯镜像横屏即破功, videoTransform 改按
 * 模式: rotated=镜像+90°/portrait·land=纯镜像(盒子 rotate(90deg) 会把
 * 盒内朝向转走, 两模式必须差 90°); ②摆位零遮挡回归 v163 实证位——遮挡
 * 关系旋转不变, 按 page 坐标避让即可: 旋转横屏 page 顶带左段 330/10
 * 200x150(避开卡阵 py≥225 与左列关卡信息 px 340-400, v164 右贴边竖长
 * 压卡角), 竖屏字幕与卡阵间横条加宽 240x115 @14/172(竖屏该带仅 115 高,
 * 竖长必遮卡, 按用户最新「不遮挡」优先, 竖长暂缓)。
 * MG_VER 165→166。
 * v167(2026-12-19) 体感竖长盒角落化(用户「视频得是竖屏的不能变, 竖屏
 * 模式放到右上角, 横屏模式放到左上角」——竖长是硬要求, 角落化避让):
 * 竖屏=右上角 122x196(右贴边 14/top 14, 左缘=innerWidth-136 避开常规
 * 字幕文本宽, 卡阵 y≥287 零接触); 旋转横屏=玩家视角左上角 95x240
 * (rotate(90deg) 落 page px∈[left-240,left] py∈[125,220], 上让关卡
 * 信息 py≤120 下让卡阵 py≥225, left=innerWidth-20 右贴边); PC 宽窗
 * 维持。视频朝向按模式不变(rotated=M+90°/其余=M)。
 * MG_VER 166→167。
 * v171(2026-12-22) 词表四次+五次扩容 1782→3501——图解词典 pic2 批 331 词
 * (1783~2113, a2 段)+pic3 批 1388 词(2114~3501, b1 段)整批入场(两批配图
 * 用户已 100% 传完; pic4 批 2658 词=b2 段配图进行中按门控留库待齐)。
 * 每词素材 cn/py/enc/enc_cn 全手工, 服务器 enc/enczh/cn/tts 音频全量
 * 预生成; 9 句「like a champion」制式尾巴句按词义重造(v158 同款审查)。
 * v172(2026-12-23) 单词进度条层级钉扎(用户「启动时还没有开始游戏单词进度
 * 条会遮盖住正常的其他元素」): progList 曾在 rebuildProgList 里以 root
 * 末位子节点插入=永远渲染最上层, 两个真实受害场景——①启动竞态: 复习双
 * 选项弹窗(afterLogin→getProgress→reviewPlan 链)在分包未就绪时先入树,
 * 随后 tryStart→startLevel 的进度行把弹窗压在下面,「复习/继续新关卡」
 * 按钮被进度行盖住(「有时候」=API 快于分包下载才触发); ②新词门卡显示中
 * onViewportResize(1.5s 视口轮询/转屏)触发重建, 进度行浮在门卡全屏遮罩
 * 之上。修复=rebuildProgList 建盒后 setSiblingIndex 钉在卡区之上一位——
 * 进度行保持压卡区, 但恒低于其后创建的一切覆盖层(复习弹窗/新词门卡/
 * 鼓励卡/选关层); 构造器家具(双底钮/角标符号/侧栏胶囊)与进度条带几何零
 * 重叠(v53/v159 约束), 常规画面零变化。MG_VER 171→172。
 * v173(2026-12-23) 注销账号入口(App Store 5.1.1(v) 上架合规, 用户拍板
 * 「开始做吧」): 同步面板(排行榜→微信同步)底部加「注销账号」——两步确认
 * (首点红 Toast 提示, 再点同钮才销号防误触)→POST /mgapi/account/delete
 * (confirm=true, 服务器 users 行级联清全部个人数据)→清本地存档(wx 端
 * clearStorageSync/H5 端 localStorage.clear)→整页刷新回游客态。卡面
 * 640x640→720 腾出底行; mgapi.ts authReq 加 export(注销是新调用方)。
 * 服务端配套=ruci mgapi.py account_delete+deploy/test_account_delete.py
 * 15 断言+全量回归; 隐私政策页 https://yyzb.maiduide.net/privacy(ASC
 * privacyPolicyUrl)。MG_VER 172→173。
 * v175(2026-12-25) 长词溢出修复(用户「本关新词存在超出单词卡页面的情况,
 * 比如1674关」——词 #1674=association football 21 字符): v174 词表扩容
 * 6231 词引入大量多词词组/长词(32 字符最长, 旧缩号规则 len>=6→72px 只按
 * 字符数分档, 全库 715 词按 0.62em 估宽超出 560 新词卡), 两处漏网全部
 * Label.Overflow.SHRINK 限宽盒兜底(手法同 FlipCard v50 成熟方案):
 * ①关前新词卡 showNewWordCard 词行 500 宽盒+释义行 500 宽盒(盒高 1.5 倍
 * 字号防 g/y 下伸部裁切, 尺寸启发式保留 SHRINK 只兜底); ②收集册 mini 词卡
 * makeMiniCard 词行 120/释义行 120 宽盒(136 卡面)。鼓励卡金行本就按实测
 * 量宽折行、翻卡面/进度行早有 SHRINK 不动。MG_VER 174→175。
 * v176(2026-12-25, 用户「本关新词单词存在首字母该大写没有大写的情况」):
 * 词库按词典键全小写存储(6231 词只有 I 相关 4 词大写), 星期/月份/节日/
 * 语言民族宗教/大洲/行星/品牌缩写等专有名词词头照小写直出卡面。修复=
 * FlipCard 新增 dispWord() 显示形态映射层(62 词显式清单, 多义词按释义
 * 定夺: march=三月；行进 收, may=可以/turkey=火鸡/miss=错过/god=神/
 * earth/sun/moon/apple 词典惯例小写不收), 数据层 w 保持小写零改动——
 * 翻卡配对(a.word.w===b.word.w)/进度分档 scores/服务器复习计划对账
 * (x.w===d.word)全部以小写为 key, 改数据会拆散存量玩家存档与复习计划。
 * 13 处显示点全量套用: 翻卡正面/关前新词卡/收集册 mini 卡/收集卡行/
 * 侧栏进度行/鼓励卡金行/配对 banner/结算文案/100 分 Toast/复习弹窗词表
 * (FlipDemo)+切水果词标(FruitSlice, MG_VER_SLICE 170→176)+跳一跳石头
 * 词标与词灵宠物卡(SightJump, 内部套用保 petColor 哈希入参不变)。
 * MG_VER 175→176。
 * v177(2026-12-26) 新增关卡机制(用户「官方新增的关卡, 玩下一关要先按关卡
 * 顺序切到前面最先新增的关卡, 点下一关继续切换到没玩过的关卡, 所有关卡
 * 补完再继续后面; 新增没玩过的关卡按钮要和玩过的颜色区分」): 配套语料序
 * 扩词插入关——①FlipWord 新增 new 旗标(词带 new:1=官方插入关, 关号=词序;
 * 语料序重排发版时由重排脚本打标, 无旗标数据=NEW_SET 空集机制全休眠行为
 * 同旧版); ②补课路由 advance(): 真实进度关通关照常先抬 prog, 有未补新关
 * (关序最先且 <prog)则进补课模式回头补——补课中「玩下一关」按关序继续切
 * 下一个未补关, 全部补完回返回点(真实进度关)继续往后, 补课不偷跑 prog;
 * 选关层手动点进未补新关同进补课态; 通关记本地 flip_new_v1(设备维度,
 * 服务器只存单一 prog 不漫游); ③选关层未补新关红色钮(与玩过的软白/绿阶
 * 区分, 红底白字), 有待补时标题加「红色=待补新关」提示; 结算卡/鼓励卡/
 * 底部横幅三处「玩下一关」同走 advance 零额外改。MG_VER 发版时跟随
 * (当前值 176, 本机制随语料序重排版一起上, 预定 MG_VER=177)。
 */
import { Node, Vec3, Label, Color, UITransform, Graphics, Sprite, SpriteFrame,
         Texture2D, ImageAsset, assetManager, AudioClip, UIOpacity, tween,
         view } from 'cc';
import { C, uiNode, label, burst, button, getCards, sfx,
         panel, fillRect, loadAudio, drawButtonShape, pulse,
         popIn, floatUp, coinFly, maskW, landState } from './Theme';
import { FlipCard, FlipWord, dispWord } from './FlipCard';
import { Battle } from './Battle';
import { FruitSlice } from './FruitSlice';
import { cachedImageSrc, warmImage, cacheStats, setImgEpoch, nativeImageLoad } from './Cache';
import { SIGHT_WORDS } from './WordData';
import { saveLocal, loadLocal, mgReport, gameCfg, getProgress, saveProgress,
         audioUrl, audioUrlZh, audioZhFile, sightImgUrl, encUrl, encZhUrl, flipScore, getFlipScore, myInvite,
         afterLogin, friendsAdd, friendsLeaderboard, saveProfile,
         reviewPlan, reviewDone, syncCode, syncRedeem,
         qrStart, qrPoll, qrConfirm, authReq } from '../api/mgapi';
import { Toast } from './Toast';
import { GestureCtl } from './GestureCtl';

const PROG_KEY = 'flip_prog_v1';   // 进度存档键: {level: 真实进度关(v34 起与屏上关分离)}
const NEW_KEY = 'flip_new_v1';     // v177 新增关卡已补存档键: {done: 关号[]}(设备本地;
                                   // 服务器只存单一 prog, 补课态跨设备不漫游)
const NEW_SET = new Set<number>(); // v177 官方新增关号集合(startInit 建词表时填充,
                                   // 升序; 选关红钮与补课路由的数据源)
export const MAX_LEVEL = 7614;            // 7614 词全表(v177 语料序重排: 语料段 4926=存量 3543+插入新词 1383(带 new 旗标补课)+尾段存量 2688; 220 sight + 95 Dolch名词 + 646 A1 + 706 A2 + 图解扩词 4564 + 语料序扩词 1383)
const WINDOW = 3;                  // 每词保留 3 关(服务器未配置时的默认每关词数)
const CFG_KEY = 'flip_cfg_v1';     // 服务器配置本地缓存键: {wc 每关词数, order 卡片顺序}

const SCORE_KEY = 'flip_score_v1'; // v38 单词积分存档键: {词: 配对成功次数(1..100)}
const SCORE_CAP = 100;             // v38 每词积分上限, 满 100 = 收集到该词的单词卡
const MG_VER = 177;                 // v57 构建版本号(mglog start 埋点识别真机跑的哪版; 123~125 已被对战侧占用跳过); v177=语料序重排 7614 词+新增关卡补课机制

/** 每档布局(卡本体 300x400, zoom=卡区容器缩放, 槽位=容器内局部坐标):
 *  kind=word 单词卡 / pic 图片卡, idx=窗口内词序号(0 起)。 */
interface Slot { x: number; y: number; kind: 'word' | 'pic'; idx: number }
const LAYOUTS: Record<number, { zoom: number; slots: Slot[] }> = {
    1: {   // 单行 2 卡: 词 | 图
        zoom: 0.85,
        slots: [
            { x: -200, y: 0, kind: 'word', idx: 0 },
            { x: 200, y: 0, kind: 'pic', idx: 0 },
        ],
    },
    2: {   // 已过目确认的对角 2x2, 保持不动
        zoom: 0.7,
        slots: [
            { x: -231, y: 236, kind: 'word', idx: 0 },
            { x: 231, y: 236, kind: 'pic', idx: 1 },
            { x: -231, y: -236, kind: 'word', idx: 1 },
            { x: 231, y: -236, kind: 'pic', idx: 0 },
        ],
    },
    3: {   // 2 行 3 列: 上排 图and 词a 词and / 下排 图a 词away 图away
        zoom: 0.62,
        slots: [
            { x: -365, y: 230, kind: 'pic', idx: 1 },
            { x: 0, y: 230, kind: 'word', idx: 0 },
            { x: 365, y: 230, kind: 'word', idx: 1 },
            { x: -365, y: -230, kind: 'pic', idx: 0 },
            { x: 0, y: -230, kind: 'word', idx: 2 },
            { x: 365, y: -230, kind: 'pic', idx: 2 },
        ],
    },
    4: {   // 2 行 4 列: 上排 词a 图big 词away 图and / 下排 图away 词and 图a 词big
        zoom: 0.48,
        slots: [
            { x: -547, y: 230, kind: 'word', idx: 0 },
            { x: -183, y: 230, kind: 'pic', idx: 3 },
            { x: 183, y: 230, kind: 'word', idx: 2 },
            { x: 547, y: 230, kind: 'pic', idx: 1 },
            { x: -547, y: -230, kind: 'pic', idx: 2 },
            { x: -183, y: -230, kind: 'word', idx: 1 },
            { x: 183, y: -230, kind: 'pic', idx: 0 },
            { x: 547, y: -230, kind: 'word', idx: 3 },
        ],
    },
    5: {   // 3 行 4/3/3(每行 <=4 卡 <=3 行, 2026-12-06 定版):
        // 上排 词0 图3 词1 图2 / 中排 图1 图0 词3 / 下排 词4 词2 图4
        // 逐列验: c0:词0/图1/词4 c1:图3/图0/词2 c2:词1/词3/图4 c3:图2
        // —— 同词两卡全不同列; 宽 (547+150)*0.46=321<360, 高 660*0.46=304<360
        zoom: 0.46,
        slots: [
            { x: -547, y: 460, kind: 'word', idx: 0 },
            { x: -183, y: 460, kind: 'pic', idx: 3 },
            { x: 183, y: 460, kind: 'word', idx: 1 },
            { x: 547, y: 460, kind: 'pic', idx: 2 },
            { x: -547, y: 0, kind: 'pic', idx: 1 },
            { x: 0, y: 0, kind: 'pic', idx: 0 },
            { x: 547, y: 0, kind: 'word', idx: 3 },
            { x: -547, y: -460, kind: 'word', idx: 4 },
            { x: 0, y: -460, kind: 'word', idx: 2 },
            { x: 547, y: -460, kind: 'pic', idx: 4 },
        ],
    },
    6: {   // 3 行 4 列 = 12 卡(每行 4 卡每行 3 行, 2026-12-06 定版):
        // 上排 词0 图3 词2 图1 / 中排 图2 词1 图0 词3 / 下排 图5 词4 词5 图4
        // 逐列验: c0:词0/图2/图5 c1:图3/词1/词4 c2:词2/图0/词5 c3:图1/词3/图4
        // —— 同词两卡全不同列; 宽 (547+150)*0.44=307<360, 高 660*0.44=290<360
        zoom: 0.44,
        slots: [
            { x: -547, y: 460, kind: 'word', idx: 0 },
            { x: -183, y: 460, kind: 'pic', idx: 3 },
            { x: 183, y: 460, kind: 'word', idx: 2 },
            { x: 547, y: 460, kind: 'pic', idx: 1 },
            { x: -547, y: 0, kind: 'pic', idx: 2 },
            { x: -183, y: 0, kind: 'word', idx: 1 },
            { x: 183, y: 0, kind: 'pic', idx: 0 },
            { x: 547, y: 0, kind: 'word', idx: 3 },
            { x: -547, y: -460, kind: 'pic', idx: 5 },
            { x: -183, y: -460, kind: 'word', idx: 4 },
            { x: 183, y: -460, kind: 'word', idx: 5 },
            { x: 547, y: -460, kind: 'pic', idx: 4 },
        ],
    },
    // 7 档已删(2026-12-06): 滑窗最多 6 词, LAYOUTS[7] 永不可达
};

// ---- v138 横屏模式(PC 宽屏) ----
const LAND_MIN_W = 1800;    // 可见设计宽超过此值=横屏(16:9 全屏≈2276; 手机≈590 不误伤)
const LAND_GAP = 40;        // 横屏卡间距
const LAND_ZOOM_CAP = 1.45; // 放大上限(384px 缩图在卡面 264px 图框内仍有余量, 不糊)
const LAND_ROT_MAX = 1280;  // v143 手机专用: 手动横屏且 visW 低于此值=旋转内容 90°(PC 永不旋转)
const LAND_SIDE_MIN = 1600; // v146 侧栏档阈值(PC 默认窗 1024x768→visW 1707 必须入档), 侧栏净宽不足时卡阵微缩让位(v147)
const LAND_MARGIN = 80;     // v145 横屏全屏卡阵左右安全边
const LAND_BUDGET_H = 1160; // v145 横屏全屏卡阵竖向预算(设计高 1280-上下 2x60)
const LAND_KEY = 'flip_land_v1'; // v139 手动横竖屏选择存档键: {on: 0|1}

/** 横屏卡阵: 2 行 x N 列(N=词窗词数; 1 词单行 2 卡), 全部正立。
 *  词/图槽交替排布(idx 占位 0, startLevel 的词/图独立洗牌负责随机),
 *  缩放=可用宽/需要宽 与 竖向预算/需要高 取 min 再封顶 1.45(v145 全屏
 *  卡阵: availW=W-LAND_MARGIN 预算 LAND_BUDGET_H, 只显示卡片无别的)。 */
function landSlots(n: number, availW: number, budgetH: number,
    maxHalf?: number): { slots: Slot[]; zoom: number } {
    const cols = n === 1 ? 2 : n;
    const rows = n === 1 ? 1 : 2;
    const slots: Slot[] = [];
    const dx = 300 + LAND_GAP;
    const dy = 400 + LAND_GAP;
    for (let k = 0; k < rows * cols; k++) {
        const r = Math.floor(k / cols);
        const c = k % cols;
        slots.push({
            x: (c - (cols - 1) / 2) * dx,
            y: rows === 1 ? 0 : (r === 0 ? dy / 2 : -dy / 2),
            kind: k % 2 === 0 ? 'word' : 'pic',
            idx: 0,
        });
    }
    const needW = cols * 300 + (cols - 1) * LAND_GAP;
    const needH = rows * 400 + (rows - 1) * LAND_GAP;
    let zoom = Math.min(LAND_ZOOM_CAP, availW / needW, budgetH / needH);
    if (maxHalf !== undefined) {
        // v147 侧栏档: 卡阵半宽让位家具净宽(两侧各留 ~420 设计宽),
        // 默认 1024x768 窗(visW 1707)也能摆下侧栏家具
        zoom = Math.min(zoom, maxHalf / (needW / 2));
    }
    return { slots, zoom };
}

export class FlipDemo {
    private readonly root: Node;
    private readonly zone: Node;
    private readonly subLab: Label;
    private readonly banner: Node;
    private readonly bannerLab: Label;
    private readonly again: Node;
    private readonly next: Node;
    private readonly pickBtn: Node;         // v34 右下角「选关回玩」常驻按钮
    private readonly levelNode: Node;       // v149 侧栏档关卡大标题(第 N 关, 左列行1)
    private readonly verLabN: Node;         // v60 版本角标(横屏跟随屏幕右下角)
    private readonly landBtn: Node;         // v139 横屏手动切换钮(v140 改 🔄 图标钮)
    private readonly sidePick: Node;        // v159 侧栏档「◁ 选关」大钮(右列进度条下方)
    private readonly sideLand: Node;        // v159 侧栏档「↻ 竖屏」大钮(与 sidePick 并排)
    private readonly gestBtn: Node;         // v162 H5 体感「动作」钮(侧栏档双胶囊下第二行)
    private readonly gestSym: Node;         // v163 H5 竖屏体感𓀠入口(裸符号行 ◁↻ 并排)
    private landCur = false;                // v138 当前横屏态(手动选择优先+宽屏兜底)
    private rotCur = false;                 // v143 当前旋转横屏态(仅手机: root 已转 90°+缩放)
    private readonly pcCur: boolean;        // v143 平台缓存(PC=windows/mac/桌面浏览器, 永不旋转)
    private landPref: number | null = null; // v139 手动选择(null=跟随自动, 1=横屏, 0=竖屏; 存档)
    private lastVw = 0;                     // v141 轮询兜底: 上次可视宽(round)
    private lastVh = 0;                     // v141 轮询兜底: 上次可视高(round)
    private allWords: FlipWord[] = [];      // 3501 词全表(353 级展平)
    private level = 1;                      // 屏上第几关(1 起; v34 回玩时可与真实进度不同)
    private prog = 1;                       // 真实进度关(下一关该玩的关号): 存档/上报/续关全走它
    private newDone = new Set<number>();    // v177 已补新增关集合(词带 new 旗标的官方插入关,
                                            // 通关即记; 选关红钮熄灭+补课路由跳过)
    private backfillMode = false;           // v177 补课模式: 正按关序回补官方新增关
                                            // (通关后下一关继续切下一个未补关, 补完回返回点)
    private backfillReturn = 1;             // v177 补课结束的返回关(进入补课前的自然去向)
    private zoom = 1;
    private slots: Slot[] = [];
    private cards: FlipCard[] = [];
    private first: FlipCard | null = null;  // 当前翻开待配的第一张
    private busy = false;                   // 配错回翻等待期, 拦新判对
    private readonly done = new Set<string>();  // 本关已配对词
    private total = 1;                      // 本关对数(=窗口词数)
    private cfgWin = WINDOW;                // 每关词数(服务器配置, 默认 WINDOW)
    private cfgOrder = 'default';           // 卡片顺序: v51 起布局固定随机不再消费, 仅留上报
    private overlay: Node | null = null;    // v33 关前新词卡覆盖层(非 null=展示中)
    private nwSeq = 0;                      // 新词卡播放代际: 关卡切换++, 未决回调作废
    private nwGo: Node | null = null;       // v44 新词卡「开始本关」按钮(解锁前灰锁)
    private nwReplay: Node | null = null;   // v128 新词卡「再听一遍」按钮(键盘 1 直达)
    private nwGoLab: Label | null = null;   // v44 按钮文案 Label(解锁换字换色)
    private nwGoReady = false;              // v44 中文朗读播完才 true, 开始按钮放行
    private nwGoTimer: any = null;          // v44 解锁定时(时长+余量; 关卡切换即清)
    private lb: Node | null = null;         // v45 排行榜覆盖层(非 null=展示中)
    private lbPage = 1;                     // v45 排行榜当前页(翻页重画保持)
    private lbData: any[] = [];             // v45 排行榜数据(rank 升序)
    private sync: Node | null = null;       // v156 微信同步覆盖层(非 null=展示中)
    private syncDom: any = null;            // v156 H5 端 DOM 输入行(仅 web 存在)
    private syncCodeLab: Label | null = null;  // v156 微信端同步码大字
    private qrOpenlink = '';                // v157 一键拉起链接(可空串=未发布降级)
    private qrStatusLab: Node | null = null;   // v157 H5 轮询状态行
    private qrTimer: any = null;            // v157 轮询定时器(拆面板必清)
    private delArm = false;                 // v173 注销二次确认臂(重开面板复位)
    private qrPending = '';                 // v157 小游戏端待确认票据
    private qrDone = '';                    // v157 小游戏端已确认票据(幂等)
    private qrTried = 0;                    // v157 确认重试计数
    private invDone = '';                   // v45 已建交邀请码(防重复弹)
    private invPending = '';                // v45 待建交邀请码(未登录重试链)
    private invTried = 0;                   // v45 当前码已试次数(≤3)
    private invCode: string | null = null;  // v45 我的邀请码缓存(分享用)
    private avCache: { [u: string]: SpriteFrame } = {}; // v47 榜单头像缓存(按 URL)
    private meNeedsProfile = false;         // v47 自己还没设过昵称(服务器下发)
    private lbUib: any = null;              // v47 原生用户信息按钮(铺自己行上)
    private picker: Node | null = null;     // v34 选关回玩覆盖层(非 null=展示中)
    private pickerPage = 1;                 // 选关层当前页(1 起, 翻页重画保持)
    private encOv: Node | null = null;      // v65 过关鼓励卡覆盖层(非 null=展示中)
    private encSeq = 0;                     // v65 鼓励卡播放代际: 拆卡++, 未决回调作废
    private encGo: Node | null = null;      // v65 「听完再走」按钮(解锁前灰锁)
    private encGoLab: Label | null = null;  // v65 按钮文案 Label(解锁换字换色)
    private encGoReady = false;             // v65 中文翻译播完才 true, 下一关放行
    private encGoTimer: any = null;         // v65 解锁定时(时长+余量; 拆卡即清)
    private wrongCnt = 0;                   // v98 本关错配次数(过关页正确率统计)
    private flipCnt = 0;                    // v108a 本关翻卡次数(每次翻面+1, 过关计分)
    private revMode = false;                // v66 当前关是艾宾浩斯复习关(不推进进度)
    private revDlg: Node | null = null;     // v66 每日复习双选项覆盖层(非 null=展示中)
    private battleOpen = false;             // v126 对战中键盘快捷键静默(对战页全屏盖住主线卡)
    private keyHandler: ((res: any) => void) | null = null; // v126 键盘监听句柄(微信 PC 小游戏)

    private coll: Node | null = null;       // v38 词卡收集册覆盖层(非 null=展示中)
    private collPage = 1;                   // 收集册当前页(1 起, 翻页重画保持)
    private scores: { [w: string]: number } = {}; // v38 词积分表
    private curWin: FlipWord[] = [];        // v41 当前关词窗(进度列表数据源)
    private progList: Node | null = null;   // v41 底部本关词学习进度列表
    // v75 artCache(词行小图会话内存缓存)已删: 它整会话不复查, /sight 换图后
    // 卡面新图/进度行旧图不一致的根因; 词行现与卡面同走磁盘缓存(命中=本地
    // 路径解码零网络, 无性能损失), 版本 epoch 变化自动跟随新图

    constructor(root: Node) {
        this.root = root;
        this.pcCur = FlipDemo.isPC();   // v143 平台缓存(会话内不变)
        const saved = loadLocal(PROG_KEY) as { level?: number } | null;
        const lv = saved && typeof saved.level === 'number'
            ? Math.floor(saved.level) : 1;
        this.level = lv >= 1 && lv <= MAX_LEVEL ? lv : 1;
        this.prog = this.level;             // v34: 真实进度起点=存档值(后续只被通关/getProgress 抬升)
        const ndSaved = loadLocal(NEW_KEY) as { done?: number[] } | null;
        if (ndSaved && Array.isArray(ndSaved.done)) {
            for (const x of ndSaved.done) {
                if (typeof x === 'number') this.newDone.add(Math.floor(x));
            }
        }
        const cfgSaved = loadLocal(CFG_KEY) as { wc?: number; order?: string } | null;
        if (cfgSaved && typeof cfgSaved.wc === 'number') {
            this.cfgWin = Math.min(3, Math.max(1, Math.floor(cfgSaved.wc)));
        }
        if (cfgSaved && (cfgSaved.order === 'default' || cfgSaved.order === 'shuffle')) {
            this.cfgOrder = cfgSaved.order;
        }

        // v139 手动横竖屏选择(脏值丢弃; 存档只可能是点按钮时写的 0/1)
        const lp = loadLocal(LAND_KEY) as { on?: number } | null;
        this.landPref = lp && (lp.on === 0 || lp.on === 1) ? lp.on : null;

        // v38 载入词积分表(只认 1..CAP 的整数, 脏值丢弃)
        const sc = loadLocal(SCORE_KEY) as Record<string, unknown> | null;
        if (sc) {
            for (const k of Object.keys(sc)) {
                const v = sc[k];
                if (typeof v === 'number' && v >= 1) {
                    this.scores[k] = Math.min(SCORE_CAP, Math.floor(v));
                }
            }
        }

        const sub = label('', 28, C.ink2);
        sub.setPosition(0, 496, 0);
        root.addChild(sub);
        this.subLab = sub.getComponent(Label) as Label;

        // v149 侧栏档关卡大标题(第 N 关/艾宾浩斯复习, 40px 行1): 横屏左列
        // 分行展示(用户「第XX关以及复习词新词分多行展示, 字体放大」),
        // 竖屏/窄横屏隐藏(applyLandFrame 按档切)
        const lvN = label('', 40, C.ink, true);
        lvN.active = false;
        lvN.setPosition(-266, 525, 0);
        root.addChild(lvN);
        this.levelNode = lvN;

        // 卡区容器: 统一缩放, 卡片本体保持 scale 1(缩放随关卡档位换)
        this.zone = uiNode('flipzone');
        this.zone.addComponent(UITransform);
        root.addChild(this.zone);

        this.banner = label('', 40, C.green, true);
        this.banner.setPosition(0, 385, 0);   // v41: 配对/过关消息移卡区上方
        this.banner.active = false;
        root.addChild(this.banner);
        this.bannerLab = this.banner.getComponent(Label) as Label;
        this.bannerLab.overflow = Label.Overflow.SHRINK; // 长横幅限宽防出屏
        this.banner.getComponent(UITransform)!.setContentSize(680, 60);

        this.next = button(
            root, 250, 76, '玩下一关', C.green, C.card, () => this.advance(), 30,
        );
        // v62: 下一关挪右手位(用户要求过关后直接连下一关, 右手拇指惯性位);
        // v68: 300@±170→270@±150 收窄内移(距屏边 40→75 不再贴边);
        // v69: 尺寸样式对齐关前新词卡按钮 250x76/号30(用户要求保持一致),
        // ±140 距屏边 95px, y=-548 保住 v53「列表不碰按钮顶缘 -510」约束
        this.next.setPosition(140, -548, 0);
        this.next.active = false;

        this.again = button(
            root, 250, 76, '⟲ 再玩一次', C.btnSoft, C.ink, () => this.reset(), 30,
        );
        this.again.setPosition(-140, -548, 0);
        this.again.active = false;

        // v43 选关回玩入口: 挪到左上角(原右下角压着「再玩一次」易误触);
        // v146 改裸符号 ↩(28px=⚔/✨ 同号, 无底板只点符号); v152 换 ←(U+2190)
        // ——↩ 在 emoji-data 表内, iOS 文本栈默认给彩色 emoji 呈现与 PC 不一致;
        // v153 用户选型定版 ◁(U+25C3 空心左三角, 与 ▷ 镜像成对)。
        // ↻ 与它并排(见下方 landBtn), 已过关(prog>=2)才显示
        this.pickBtn = label('◁', 28, C.ink, false);
        this.pickBtn.on(Node.EventType.TOUCH_END, () => {
            sfx('click');
            this.showLevelPicker();
        });
        this.pickBtn.setPosition(-250, 575, 0);
        this.root.addChild(this.pickBtn);
        this.pickBtn.active = this.prog >= 2;

        // v108: 好友排行/词卡收集两入口按钮撤除(页面整洁), 入口迁移到
        // 过关卡图标——点 🏆=好友排行, 点词汇金行 ✨=我的单词卡

        // v60 版本角标(常驻右下角): 群里多版预览码并存, 误扫旧版排查三轮
        // 才靠 mglog ver 定位——画面直显版本后「扫的哪版」一眼闭环
        const verLab = label('v' + MG_VER, 20, C.ink2, false);
        verLab.setPosition(250, -605, 0);
        this.root.addChild(verLab);
        this.verLabN = verLab;

        // v138 横屏模式: PC 宽屏窗口拖动/缩放实时重排(手机竖屏该回调不触发,
        // H5 浏览器 window resize 同链路); 引擎无此 API 的老版本静默跳过
        const v: any = view;
        if (typeof v.setResizeCallback === 'function') {
            v.setResizeCallback(() => this.onViewportResize());
        }
        // v141 resize 双保险: PC 微信小游戏全屏切换可能不透传引擎回调——
        // ①直挂 wx.onWindowResize ②1.5s 轮询可视尺寸变化兜底(任何原因丢
        // 事件的全屏/转屏/拖拽 1.5s 内补重排)
        const sz = view.getVisibleSize();
        this.lastVw = Math.round(sz.width);
        this.lastVh = Math.round(sz.height);
        const wxx2: any = typeof wx !== 'undefined' ? wx : null;
        if (wxx2 && typeof wxx2.onWindowResize === 'function') {
            try { wxx2.onWindowResize(() => this.onViewportResize()); } catch (e) { /* 忽略 */ }
        }
        setInterval(() => {
            if (!this.root || !this.root.isValid) return;
            const vs = view.getVisibleSize();
            const w = Math.round(vs.width);
            const h = Math.round(vs.height);
            if (w !== this.lastVw || h !== this.lastVh) {
                this.lastVw = w;
                this.lastVh = h;
                this.onViewportResize();
            }
        }, 1500);

        // v145 横竖屏切换钮改裸符号(用户「只保留符号不要周边按钮」, 与
        // ⚔/✨ 入口定版同款: 无底板无边框只点符号本身), 左下角与右下角
        // 版本角标对称; 点击在竖屏⇄横屏间切换并记忆(见 onLandToggle)
        this.landBtn = label('↻', 28, C.ink, false);
        this.landBtn.on(Node.EventType.TOUCH_END, () => this.onLandToggle());
        this.landBtn.setPosition(-255, -605, 0);
        this.root.addChild(this.landBtn);

        // v159 侧栏档大钮(◁ 选关 / ↻ 竖屏): 旋转横屏下 28px 裸符号实际渲染
        // 仅 ~9pt 且物理位随 root -90° 旋转落进系统状态栏角(用户「两个按钮
        // 尺寸太小了, 放到单词进度条下面, 放大按钮尺寸方便点选」)——侧栏档
        // 显示这两个胶囊钮于右列单词进度条下方并排, 竖屏/窄横屏仍用裸符号
        // (applyLandFrame 按档切换显隐, 裸符号位置与门控不动)
        this.sidePick = button(this.root, 170, 96, '◁ 选关', C.btnSoft, C.ink,
            () => this.showLevelPicker(), 30);
        this.sidePick.setPosition(0, 0, 0);
        this.sidePick.active = false;
        this.sideLand = button(this.root, 170, 96, '↻ 竖屏', C.btnSoft, C.ink,
            () => this.onLandToggle(), 30);
        this.sideLand.setPosition(0, 0, 0);
        this.sideLand.active = false;

        // v162 H5 体感开关钮(仅侧栏档, 双胶囊下第二行): 前置摄像头动作识别
        // 触发数字键 123456(判定/映射与 Windows gesture_keys 版一致), 微信端
        // GestureCtl.supported()=false 自动隐藏
        this.gestBtn = button(this.root, 170, 96, '动作', C.btnSoft, C.ink,
            () => this.onGestureToggle(), 30);
        this.gestBtn.setPosition(0, 0, 0);
        this.gestBtn.active = false;

        // v163 竖屏体感入口(用户指定 𓀠 符号): 与 ◁/↻ 同款 28px 裸符号
        // 排成一行(中心距 50), 表外码位=单色文本渲染无 emoji 强迫
        this.gestSym = label('𓀠', 28, C.ink, false);
        this.gestSym.on(Node.EventType.TOUCH_END, () => this.onGestureToggle());
        this.gestSym.setPosition(-150, 575, 0);
        this.root.addChild(this.gestSym);
        this.gestSym.active = false;
    }

    // ---- v138 横屏模式 ----

    /** 横屏自动判定: FIXED_HEIGHT 下可见设计宽随屏幕比例变化, >1800 即 PC 宽屏 */
    private static isLand(): boolean {
        return view.getVisibleSize().width > LAND_MIN_W;
    }

    /** v139 有效横屏态; v141 宽屏无条件自然横屏(visW>1800 手动选择也不
     *  拦——PC 全屏/拖宽窗口必然自动大卡阵), 手动选择只管窄窗口旋转与
     *  竖屏, 未选择时窄窗口默认竖屏。 */
    private landEff(): boolean {
        if (FlipDemo.isLand()) return true;
        if (this.landPref !== null) return this.landPref === 1;
        return false;
    }

    /** v143 平台判定(PC 永不旋转, 只切布局): 微信 platform=windows/mac
     *  =PC 微信小游戏; 无 wx 走 H5, UA 无 Mobile 关键字=桌面浏览器。
     *  手机(ios/android+移动 UA)旋转横屏可用(用户真机验证)。 */
    private static isPC(): boolean {
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        if (wxx && wxx.getSystemInfoSync) {
            try {
                const plat = wxx.getSystemInfoSync().platform;
                return plat === 'windows' || plat === 'mac';
            } catch (e) { return false; }
        }
        try {
            const nav: any = globalThis.navigator;
            const ua = (nav && nav.userAgent) || '';
            return !/Android|iPhone|iPad|iPod|Mobile/i.test(ua);
        } catch (e) { return false; }
    }

    /** v143 旋转横屏态(仅手机): 手动横屏+非 PC+visW<1280 时整个画面旋转
     *  90°+缩放铺满(用户横着拿设备即得横向画面, 方向已真机验证); PC 恒
     *  false(显示器转不了, 只切布局)。旋转后横屏视口有效设计宽=1280/k
     *  (landVisW)。 */
    private landRot(): boolean {
        return this.landEff() && !this.pcCur
            && view.getVisibleSize().width < LAND_ROT_MAX;
    }

    /** v143 横屏布局用视口宽: PC=可见宽; 手机旋转态=1280/k(k=visW/1280
     *  缩放铺满后设计宽 1280/k 恰好映射满窗口高)。 */
    private landVisW(): number {
        if (!this.rotCur) return view.getVisibleSize().width;
        return Math.round(1280 * 1280 / view.getVisibleSize().width);
    }

    /** v143 root 变换(手机旋转态): angle=-90(内容顶边朝屏幕右, 设备顺时针
     *  转 90° 观看)+缩放 k=visW/1280 铺满; 退出旋转恢复 Boot 的 fitS;
     *  同步 Theme.landState 让 maskW() 按旋转视口加宽覆盖层遮罩。 */
    private applyRootTransform(): void {
        const visW = view.getVisibleSize().width;
        const rot = this.rotCur;
        const k = rot ? visW / 1280 : 1;
        const sc = rot ? k : Math.min(1, visW / 720);
        const rn: any = this.root;
        rn.angle = rot ? -90 : 0;
        this.root.setScale(sc, sc, 1);
        landState.rotated = rot;
        landState.effW = this.landVisW();
    }

    /** v142 切换钮(🔄): 任何窗口宽度都可切, 画面始终正立只换布局——
     *  宽窗口=侧栏大卡阵, 窄窗口=紧凑横排(卡阵居中放大+进度回底部),
     *  竖屏=原版。存档+全量重排(不洗牌保进度)。 */
    private onLandToggle(): void {
        sfx('click');   // v145 裸符号不带 button 自带音, 手动补
        const visW = view.getVisibleSize().width;
        const goingLand = !this.landEff();
        this.landPref = goingLand ? 1 : 0;
        saveLocal(LAND_KEY, { on: this.landPref });
        this.landCur = goingLand;
        this.rotCur = this.landRot();
        this.reflowSlots();
        this.applyLandFrame();
        this.rebuildProgList();
        if (GestureCtl.get().running) GestureCtl.get().setMode(this.gestMode());
        if (!goingLand && visW > LAND_MIN_W) {
            Toast.show('宽屏已自动横屏; 竖屏选择会在窄窗口生效', C.goldDark);
            return;
        }
        Toast.show(goingLand
            ? (this.rotCur ? '已旋转到横屏, 横着拿设备即可' : '已切换横屏模式')
            : '已切换竖屏模式', C.green);
    }

    /** v146 侧栏档判定: 横屏且有效宽≥2100(卡阵半宽 ~677 + 两侧家具
     *  净宽), 手机旋转态用 landVisW 有效宽自动参与。 */
    private landSide(): boolean {
        return this.landCur && this.landVisW() >= LAND_SIDE_MIN;
    }

    /** v146 窄横屏判定: 横屏但侧栏净宽不够(两侧放不下家具)——维持 v145
     *  全屏卡片形态, 家具全隐, 两符号左下角。 */
    private landNarrow(): boolean {
        return this.landCur && !this.landSide();
    }

    /** v146 过关双钮摆放: 侧栏档=左下纵叠(玩下一关上/再玩一次下, 列
     *  中心 x=-(W/2-160)); 末关只剩再玩一次时居中该列(-430); 竖屏=
     *  原版右手左手位(±140, -548, 末关再玩一次居中 0)。完成关/换档后
     *  都要走这里统一落位。 */
    private placeLevelBtns(): void {
        const W = this.landVisW();
        if (this.landSide()) {
            const bx = -(W / 2 - 60) + 125;   // v147 左缘+125 对齐列
            if (this.next.active) {
                this.next.setPosition(bx, -380, 0);
                this.again.setPosition(bx, -480, 0);
            } else {
                this.again.setPosition(bx, -430, 0);
            }
        } else {
            this.next.setPosition(140, -548, 0);
            this.again.setPosition(this.level < MAX_LEVEL ? -140 : 0, -548, 0);
        }
    }

    /** 摆位框架: 手机旋转态(root 变换) + 三态家具(v146): 侧栏档=卡片
     *  居中不动, 左上 ↩/🔄 双符号, 左下过关双钮纵叠, 右上副题, 右侧
     *  进度列表(rebuildProgList), 横幅顶部; 窄横屏=v145 全屏卡片家具
     *  全隐(两符号左下角); 竖屏=原版坐标(↩/🔄 并排左上)。 */
    private applyLandFrame(): void {
        this.rotCur = this.landRot();
        this.applyRootTransform();
        const W = this.landVisW();
        if (this.landSide()) {
            this.zone.setPosition(0, 0, 0);
            // v147 左列左对齐: 左缘=-(W/2-60), ↩/↻ 一行, 副题锚点左
            // 移到符号下方同左缘, 过关双钮左缘对齐列(bx=左缘+125)
            // v149 分行放大(用户「关卡信息被左上角卡牌挡住, 第XX关以及
            //  复习词新词分多行展示, 字体放大」): 行1=关卡大标题(levelNode
            //  40px 粗体), 行2=复习+新词(subLab 30px); 左列净宽恒 360
            //  (卡阵 maxHalf=W/2-420 让位), 盒宽 350 留呼吸永不碰卡
            const lx = -(W / 2 - 60);
            this.levelNode.active = true;
            this.levelNode.setPosition(lx, 525, 0);
            (this.levelNode.getComponent(UITransform) as any).anchorX = 0;
            this.subLab.node.active = true;
            (this.subLab.node as any).anchorX = 0;
            // v147 注意: 引擎 Label 静态枚举名是 HorizontalAlign(不是
            // HorizontalTextAlignment, 后者 undefined 取 LEFT 直接抛
            // TypeError 且被触摸派发静默吞掉 → startLevel 中断黑屏)
            // (头注释里的 HorizontalTextAlignment 字样仅为历史记录)
            (this.subLab as any).horizontalAlign =
                (Label as any).HorizontalAlign.LEFT;
            (this.subLab as any).overflow = (Label as any).Overflow.SHRINK;
            (this.subLab as any).fontSize = 30;
            (this.subLab as any).lineHeight = 38;
            this.subLab.node.getComponent(UITransform)!.setContentSize(350, 40);
            this.subLab.node.setPosition(lx, 478, 0);
            this.banner.setPosition(0, 615, 0);
            // v159 双钮换大胶囊挪右列单词进度条下方并排(几何与
            // rebuildProgList 同源走 progColGeom/placeSideBtns):
            // 裸符号 28px 旋转横屏 ~9pt 点不中且物理位落系统状态栏角
            this.pickBtn.active = false;
            this.landBtn.active = false;
            this.sidePick.active = this.prog >= 2;
            this.sideLand.active = true;
            this.gestSym.active = false;
            this.gestBtn.active = GestureCtl.supported();   // v162 仅 H5(微信端自动隐)
            this.placeSideBtns();
            this.placeLevelBtns();
            this.verLabN.setPosition(W / 2 - 70, -605, 0);
        } else if (this.landNarrow()) {
            this.zone.setPosition(0, 0, 0);
            this.subLab.node.active = false;
            this.levelNode.active = false;
            this.banner.setPosition(0, 615, 0);
            this.next.active = false;
            this.again.active = false;
            this.sidePick.active = false;
            this.sideLand.active = false;
            this.pickBtn.active = false;
            this.verLabN.setPosition(W / 2 - 70, -605, 0);
            this.landBtn.active = true;
            this.landBtn.setPosition(-(W / 2 - 68), -605, 0);
            this.gestSym.active = false;
            this.gestBtn.active = false;
            this.stopGestureIfRunning();
        } else {
            this.zone.setPosition(0, 0, 0);
            this.subLab.node.active = true;
            this.levelNode.active = false;
            // v148 竖屏左上角与横屏左列同构(用户「选关按钮和第XX关的
            //  '第'字对齐, 两按钮间距太远整体稀疏」): 副题从居中改左对齐,
            //  左缘对齐 ↩ 符号左缘(-266), y 贴符号行下方; ↻ 中心距
            //  72→50 收紧; 副题 520 宽 SHRINK 防长词溢出屏
            (this.subLab.node as any).anchorX = 0;
            (this.subLab as any).horizontalAlign =
                (Label as any).HorizontalAlign.LEFT;
            (this.subLab as any).overflow = (Label as any).Overflow.SHRINK;
            (this.subLab as any).fontSize = 28;
            (this.subLab as any).lineHeight = 36;
            this.subLab.node.getComponent(UITransform)!.setContentSize(520, 40);
            this.subLab.node.setPosition(-266, 515, 0);
            this.banner.setPosition(0, 385, 0);
            this.placeLevelBtns();
            this.sidePick.active = false;
            this.sideLand.active = false;
            this.pickBtn.setPosition(-250, 575, 0);
            this.pickBtn.active = this.prog >= 2;
            this.landBtn.active = true;
            this.landBtn.setPosition(-200, 575, 0);
            this.verLabN.setPosition(250, -605, 0);
            this.gestBtn.active = false;
            // v163 竖屏也支持体感(用户需求): 𓀠 入口显示+识别不中断, 视频盒
            // 切竖屏摆位(之前竖屏=自动停, v163 起只有窄横屏停)
            this.gestSym.active = GestureCtl.supported();
        }
        if (GestureCtl.get().running) GestureCtl.get().setMode(this.gestMode());
    }

    /** v163 覆盖层摆位模式: 旋转横屏(rotated)/PC 宽窗横屏(land)/竖屏
     *  (portrait), 与 GestureCtl 三套摆位一一对应 */
    private gestMode(): 'rotated' | 'land' | 'portrait' {
        return this.landCur ? (this.rotCur ? 'rotated' : 'land') : 'portrait';
    }

    /** v162 体感运行中但当前档位不支持(竖屏/窄横屏)时停掉(摄像头+画面+键)
     *  ——applyLandFrame 是 toggle/resize/进关所有路径的公共 choke point */
    private stopGestureIfRunning(): void {
        if (GestureCtl.get().running) {
            GestureCtl.get().stop();
            Toast.show('已退出横屏, 动作识别关闭', C.goldDark);
        }
    }

    /** v162 H5 体感开关: 开=前置摄像头+左侧实时画面+动作触发数字键(与
     *  键盘完全同权走 onKeyDigit); 关=停摄像头拆画面。 */
    private onGestureToggle(): void {
        sfx('click');
        const g = GestureCtl.get();
        if (g.running) {
            g.stop();
            mgReport('gest', {ev: 'off'});
            Toast.show('动作识别已关闭', C.green);
            return;
        }
        g.start((d: number) => this.onKeyDigit({key: String(d)}), this.gestMode())
            .then(() => Toast.show('动作识别已开启: 左臂→4 双臂→5 右臂→6 '
                + '抬左脚→1 合十→2 抬右脚→3', C.green))
            .catch((e: any) => {
                const msg = e && e.message ? e.message : String(e);
                mgReport('gest', {ev: 'err', msg: String(msg).slice(0, 120)});
                Toast.show('摄像头启动失败: ' + msg, C.red);
                g.stop();
            });
    }

    /** 现有卡重映射到当前模式的槽位(不洗牌不重置): 槽位按 kind 出现顺序
     *  编号, 卡按(自身词在词窗中序号, kind)对号入座——翻开/锁定/配对进度
     *  全保留, 仅位置与缩放变。无卡(未开屏)只更新 slots/zoom。 */
    private reflowSlots(): void {
        const n = this.curWin.length;
        if (!n) return;
        let slots: Slot[];
        let zoom: number;
        if (this.landCur) {
            const visW = view.getVisibleSize().width;
            const effW = this.rotCur ? Math.round(1280 * 1280 / visW) : visW;
            const cap = this.landSide() ? effW / 2 - 420 : undefined;
            const ls = landSlots(n, effW - LAND_MARGIN, LAND_BUDGET_H, cap);
            slots = ls.slots;
            zoom = ls.zoom;
        } else {
            const lay = LAYOUTS[n];
            if (!lay) return;
            slots = lay.slots.map((s: Slot) => ({ ...s }));
            zoom = lay.zoom;
        }
        let wi = 0;
        let pi = 0;
        for (const s of slots) {
            if (s.kind === 'word') { s.idx = wi; wi += 1; }
            else { s.idx = pi; pi += 1; }
        }
        this.zoom = zoom;
        this.zone.setScale(zoom, zoom, 1);
        for (const c of this.cards) {
            const wIdx = this.curWin.indexOf(c.word);
            const s = slots.find(t => t.kind === c.kind && t.idx === wIdx);
            if (s) c.node.setPosition(s.x, s.y, 0);
        }
        this.slots = slots;
    }

    /** 窗口 resize(PC 拖拽窗口/模拟器转屏): 横竖态变化或横屏宽度变化都
     *  全量重排(卡位重映射+框架摆位+进度栏重建); 竖屏态尺寸变化无布局
     *  影响(设计高恒 1280), 重排是幂等无害的。 */
    private onViewportResize(): void {
        if (!this.root || !this.root.isValid) return;
        this.landCur = this.landEff();
        this.reflowSlots();
        this.applyLandFrame();
        this.rebuildProgList();
    }

    // ---- v56 开始加载页 ----
    private loadRoot: Node | null = null;   // 全屏覆盖层(配置+分包双门期间遮罩)
    private loadBarN: Node | null = null;   // 进度条( scaleX+左锚补偿 )
    private loadLabN: Node | null = null;   // 百分比
    private loadHintN: Node | null = null;  // v59 等待提示(分包下载中不再像死机)

    /** 半透明遮罩+标题+进度条; 进度只有两段含义: 配置到位 0.2→分包就绪 1 */
    private showLoading(): void {
        if (this.loadRoot) return;
        const root = uiNode('loading');
        root.addComponent(UITransform).setContentSize(Math.max(900, maskW()), 1500);
        root.addChild(fillRect(Math.max(900, maskW()), 1500, C.mask));
        const card = panel(420, 250, C.card, 24, true);
        card.setPosition(0, 20, 0);
        root.addChild(card);
        const title = label('英语争霸', 34, C.ink, true);
        title.setPosition(0, 62, 0);
        card.addChild(title);
        const track = fillRect(340, 26, C.band);
        track.setPosition(0, 0, 0);
        card.addChild(track);
        const bar = fillRect(328, 16, C.green);
        bar.setScale(0.02, 1, 1);
        bar.setPosition(-164, 0, 0);
        track.addChild(bar);
        const lab = label('0%', 26, C.ink2, false);
        lab.setPosition(0, -72, 0);
        card.addChild(lab);
        const hint = label('', 24, C.ink2, false);
        hint.setPosition(0, -110, 0);
        card.addChild(hint);
        this.root.addChild(root);
        this.loadRoot = root;
        this.loadBarN = bar;
        this.loadLabN = lab;
        this.loadHintN = hint;
        this.loadingProg(0.1);
    }

    /** v59 等待提示: 分包就绪超过 2 秒时说明在现下资源包, 文案安抚 */
    private loadingHint(msg: string): void {
        if (!this.loadHintN || !this.loadHintN.isValid) return;
        const lab = this.loadHintN.getComponent(Label);
        if (lab) lab.string = msg;
    }

    private loadingProg(f: number): void {
        if (!this.loadBarN || !this.loadLabN || !this.loadBarN.isValid) return;
        const p = Math.max(0.02, Math.min(1, f));
        this.loadBarN.setScale(p, 1, 1);
        this.loadBarN.setPosition(-164 + 164 * p, 0, 0);
        const lab = this.loadLabN.getComponent(Label);
        if (lab) lab.string = Math.round(p * 100) + '%';
    }

    private hideLoading(): void {
        if (this.loadRoot && this.loadRoot.isValid) this.loadRoot.destroy();
        this.loadRoot = null;
        this.loadBarN = null;
        this.loadLabN = null;
        this.loadHintN = null;
    }

    /** v56 资源热身: 当前关+下一关卡面图(磁盘缓存, 384px 缩图)与
     *  关前中文发音(引擎内存缓存)——全部静默, 到用时本地秒开/内存命中,
     *  弱网不再空卡/无声。v65: 窗口末位=本关新词, 顺带预下它的过关
     *  鼓励句双语发音(过完关秒响, 不在过关瞬间才拉网络)。 */
    private prefetchLevel(words: FlipWord[]): void {
        for (const w of words) {
            if (!w.art) continue;
            warmImage(w.art, 384);
            loadAudio(audioUrlZh(w.art), () => { /* 热身静默 */ });
        }
        const nw = words[words.length - 1];
        if (nw && nw.enc && nw.art) {
            loadAudio(encUrl(nw.art), () => { /* 热身静默 */ });
            loadAudio(encZhUrl(nw.art), () => { /* 热身静默 */ });
        }
    }

    /** Boot 调: 词表已内联(WordData.ts), 22 级展平进池, 进当前关发卡。
     *  round9: 词表异常时屏显诊断(真机黑盒唯一可见窗口), 不再静默断链。
     *  v26: cards 分包探针——启动即 loadBundle 一次(loadBundle 内部缓存,
     *  卡片 addArt/loadClip 复用同一结果), 失败原因写副标题; 此前缺图只
     *  出「⚠缺图N」计数, 分包加载失败与包内缺文件在屏上无法区分。 */
    startInit(): void {
        const lvls = SIGHT_WORDS && SIGHT_WORDS.levels;
        if (!lvls || !lvls.length) {
            const msg = '词表加载失败 levels=' + (lvls ? lvls.length : 'undefined');
            this.subLab.string = msg;
            Toast.show(msg, C.red);
            return;
        }
        for (const lv of lvls) this.allWords.push(...lv.words);
        // v177 新增关集合: 词带 new 旗标=官方插入关, 关号=词下标+1(Set 按
        // 插入序天然升序); 无旗标数据=空集, 补课机制全休眠行为同旧版
        this.allWords.forEach((wd, i) => {
            if (wd.new === 1) NEW_SET.add(i + 1);
        });

        this.refreshCollBtn(); // v38 词表就绪后刷新收集按钮张数
        mgReport('start', {words: this.allWords.length, level: this.level,
                           wc: this.cfgWin, order: this.cfgOrder, ver: MG_VER});
        // v56 开始加载页: cards 分包(卡面图+发音 ~12MB)每次发版后首进要现下,
        // 期间卡面/发音全靠弱网兜底=「图片加载不出来/没声音」主因; 全屏加载
        // 页等分包就绪再进关(7 秒兜底超时不卡死, 失败照旧走本地兜底链)。
        this.showLoading();
        // v30: 配置竞速开屏——本地缓存的配置先行 startLevel(零等待), 服务器
        // /mgapi/gamecfg 1.5s 内回来则用最新值再开(先到先开不重入); 晚到只
        // 更新字段下一关生效。离线/慢网都不卡启动
        // v56: go 改为双门(配置+分包), 见 tryStart
        let cfgOk = false;
        let bundleOk = false;
        let timedOut = false;
        let started = false;
        const tryStart = () => {
            if (started) return;
            if (!cfgOk) { this.loadingProg(0.2); return; }
            if (!bundleOk && !timedOut) { this.loadingProg(0.4); return; }
            started = true;
            this.hideLoading();
            this.startLevel();
        };
        const go = () => { cfgOk = true; tryStart(); };
        gameCfg().then((c: any) => {
            if (c && typeof c.word_count === 'number') {
                this.cfgWin = Math.min(3, Math.max(1, Math.floor(c.word_count)));
                if (c.order === 'default' || c.order === 'shuffle') {
                    this.cfgOrder = c.order;
                }
                saveLocal(CFG_KEY, {wc: this.cfgWin, order: this.cfgOrder});
            }
            // v75: 服务器卡面图版本(img_epoch)接进缓存层——版本变=整批作废
            // 重取, /sight 换图秒级跟随; 旧服务器无此字段=清一次旧版遗留文件
            setImgEpoch(c && c.img_epoch);
            go();
        }).catch(() => go());
        setTimeout(go, 1500);
        // v56: 分包探针提前到开屏门(getCards 单例幂等, 下方 v29 诊断探针
        // 照旧)——分包就绪才进关, 卡面图/单词发音全离线可用
        getCards((b: any) => {
            bundleOk = true;
            this.loadingProg(1);
            tryStart();
        });
        setTimeout(() => {
            timedOut = true;
            this.loadingProg(1);
            tryStart();
        }, 7000);
        // v59: 分包 2 秒还没就绪=在现下资源包(~12MB, 每次发版后首次), 文案
        // 安抚代替一动不动的进度条
        setTimeout(() => {
            if (!bundleOk) this.loadingHint('首次下载资源包，请稍候…');
        }, 2000);
        // v32: 服务器进度续关——本地先行零等待(构造函数已读 PROG_KEY),
        // /mgapi/progress 晚到时只在服务器严格领先(已通关+1 > 本地进度关)
        // 才抬进度换关(换设备/重装续玩); 相等或落后不动(不回退本地进行中的
        // 关), 拉取失败静默走本地。
        // v34: 只抬 prog; 屏上正停在真实进度关才跳屏, 回玩旧关时不拽走玩家
        // v55: 等 Store.init 落幕后才发 getProgress/uploadScores——缓存被清的
        // 设备开屏瞬间无 token, 立即发 401 空枪静默死掉, 服务器进度永远抬不上
        // (实证: 库里 44 关, 13:07 开屏仍从 1 开始, 登录比开屏晚 1 秒)
        afterLogin().then(() => {
            // v112a 服务器积分回传合并: 本地缓存被清(删小游戏/清缓存)后
            // 从服务器拉回词卡积分, 逐词取最大合并(单调只进不退), 词卡
            // 收集册与积分不再随缓存丢失; 合并后再全量上报
            getFlipScore().then((r: any) => {
                if (r && r.scores && typeof r.scores === 'object') {
                    let changed = false;
                    for (const w2 of Object.keys(r.scores as Record<string, number>)) {
                        const nv = Number(r.scores[w2]) || 0;
                        if (nv > (this.scores[w2] || 0)) {
                            this.scores[w2] = nv;
                            changed = true;
                        }
                    }
                    if (changed) {
                        saveLocal(SCORE_KEY, this.scores);
                        this.rebuildProgList();
                    }
                }
            }).catch(() => { /* 离线静默 */ });
            this.uploadScores();   // v45 本地积分全量上报(合并后=双向 max 单调)
            return getProgress().then((p: any) => {
                const mc = p && typeof p.max_cleared === 'number'
                    ? Math.floor(p.max_cleared) : 0;
                // v114 过关即备份: 本地进度高于服务器(离线通关未及上报)时
                // 登录瞬间补传, 服务器 GREATEST 只进不退
                if (this.prog > mc) {
                    saveProgress(this.prog).catch(() => { /* 离线静默 */ });
                }
                const want = mc + 1;
                if (want > this.prog && want <= MAX_LEVEL) {
                    const onProg = this.level === this.prog;
                    this.prog = want;
                    saveLocal(PROG_KEY, { level: this.prog });
                    // v161 侧栏档不亮裸符号(v159 起选关走 sidePick 胶囊,
                    // 旧口径复显已隐藏的裸符号=首卡右上角浮钮残影)
                    this.pickBtn.active = this.prog >= 2 && !this.landCur;
                    if (onProg) {
                        this.level = want;
                        if (started) this.startLevel();   // 已开屏: 立即换到服务器进度关
                        else go();                        // 未开屏: 正常开屏(以新关)
                    }
                }
                // v66 复习计划: 服务器配对数校准本地积分表 + 当日首开双选项
                return reviewPlan().then((rp: any) => this.applyReviewPlan(rp));
            });
        }).catch(() => { /* 离线/未登录: 走本地进度(复习计划一并静默) */ });
        // v45 邀请落地: 冷启动 query.inv(分享卡片进来的新玩家) + 回前台
        // onShow query.inv(游戏开着时从分享卡片再进)都尝试自动建交;
        // v157 扫码登录落地: 小游戏码 scene=L<ticket>/URL Scheme query lt=
        // <ticket>(网页微信登录拉起进来)同两路自动确认
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        if (wxx && wxx.getLaunchOptionsSync) {
            try { this.handleInviteQuery(wxx.getLaunchOptionsSync().query); }
            catch (e) { /* 忽略 */ }
            try { this.handleQrLoginQuery(wxx.getLaunchOptionsSync().query); }
            catch (e) { /* 忽略 */ }
        }
        if (wxx && wxx.onShow) {
            wxx.onShow((res: any) => {
                try { this.handleInviteQuery(res && res.query); }
                catch (e) { /* 忽略 */ }
                try { this.handleQrLoginQuery(res && res.query); }
                catch (e) { /* 忽略 */ }
            });
        }
        // v126 秘密功能: PC 微信小游戏键盘数字键直翻卡(数字小键盘布局:
        // 3 词 6 卡场景 下排卡=1/2/3 上排卡=4/5/6 行内从左到右; 1 词单行
        // 2 卡整行吃 1/2, 2 词 2x2 对角场景 下排 1/2 上排 4/5)。手机端无
        // wx.onKeyDown 自动失效, 界面零变化零提示(用户要求纯隐藏);
        // 对战页/任一覆盖层打开时不响应, 见 onKeyDigit。
        if (wxx && typeof wxx.onKeyDown === 'function') {
            this.keyHandler = (res: any) => this.onKeyDigit(res);
            wxx.onKeyDown(this.keyHandler);
        }
        // v29: 探针改走 getCards 单例(与 addArt/loadClip/sfx 同一条加载链,
        // 只发一次 loadBundle, 成功缓存); 直接 assetManager.loadBundle 会与
        // 并发 addArt 各开一趟, 空桩 game.js 时代挂 17s 的失败态被 SystemJS
        // 缓存后整包全爆——统一入口后游戏代码永不重入加载链。
        getCards((bundle: any) => {
            mgReport('bundle', {ok: !!bundle});
            if (!bundle) {
                const msg = 'cards包失败 null';
                this.subLab.string += '  ⚠' + msg;
                Toast.show(msg, C.red);
            }
            // 成功不占屏: 卡翻开后图直接出 = 分包健康, 不打扰
        });
    }

    /** 进关发卡: 第 N 关词窗 = slice(max(0,N-cfgWin), N), 布局按窗口词数选档,
     *  order=shuffle 时槽位词序洗牌(词↔图配对关系不变);
     *  换关先清上一关的卡, 容器换缩放, 副题/按钮/横幅全部复位。
     *  v66: force={words,review:true} 进艾宾浩斯复习关(词窗=今日到期词,
     *  不推进进度关号); 无 force 的一律复位复习态(选关/下一关都走正常关)。 */
    private startLevel(force?: { words: FlipWord[]; review: boolean }): void {
        this.hidePicker();                  // v34: 换关先拆选关层(直进关卡也走这)
        this.hideEncourageCard();           // v65: 换关先拆鼓励卡(回玩直进也走这)
        this.revMode = !!(force && force.review);
        if (this.revMode) this.hideNewWordCard();   // v66: 复习关全是旧词, 拆残留新词门卡
        const n = this.level;
        const win = force ? force.words
            : this.allWords.slice(Math.max(0, n - this.cfgWin), n);
        this.total = win.length;
        // v138 横屏(PC 宽屏)走生成式 2 行布局, 竖屏走人工审过的 LAYOUTS 表;
        // v139 手动选择优先于自动判定
        this.landCur = this.landEff();
        let baseSlots: Slot[];
        if (this.landCur) {
            const visW = view.getVisibleSize().width;
            const effW = this.rotCur ? Math.round(1280 * 1280 / visW) : visW;
            const cap = this.landSide() ? effW / 2 - 420 : undefined;
            const ls = landSlots(win.length, effW - LAND_MARGIN,
                LAND_BUDGET_H, cap);
            baseSlots = ls.slots;
            this.zoom = ls.zoom;
        } else {
            const lay = LAYOUTS[win.length];
            if (!lay) {
                const msg = '布局缺失 win=' + win.length + ' level=' + n
                    + ' pool=' + this.allWords.length;
                this.subLab.string = msg;
                Toast.show(msg, C.red);
                return;
            }
            baseSlots = lay.slots;
            this.zoom = lay.zoom;
        }
        // v52(用户「六卡的顺序还是13、24、56固定顺序」): v51 的 perm 只换
        // 「单词编号→固定配对轨道」的映射, 每对卡的位置组合(1-3/2-4/5-6)
        // 是 LAYOUTS 写死的——换词不换位=无效洗牌。真修=词卡槽位与图卡
        // 槽位各自独立 Fisher-Yates perm: 词 w 的文字随机落在一个词卡位、
        // 图片随机落在一个图卡位, 配对位置组合彻底随机(回玩同关也重洗)。
        // 代价: 同词两卡可能同列(原布局逐列验防作弊让位于随机性, 用户
        // 明确要求随机优先)。后台卡序设置已移除(ruci v1.0.0.346)。
        const permOf = (n: number): number[] => {
            const a: number[] = [];
            for (let i = 0; i < n; i++) a.push(i);
            for (let i = a.length - 1; i > 0; i--) {
                const j = Math.floor(Math.random() * (i + 1));
                const t = a[i]; a[i] = a[j]; a[j] = t;
            }
            return a;
        };
        const pw = permOf(win.length);
        const pp = permOf(win.length);
        this.slots = baseSlots.map((s: Slot) => ({ ...s }));
        let wi = 0;
        let pi = 0;
        for (const s of this.slots) {
            if (s.kind === 'word') { s.idx = pw[wi]; wi += 1; }
            else { s.idx = pp[pi]; pi += 1; }
        }
        this.zone.setScale(this.zoom, this.zoom, 1);
        this.applyLandFrame();
        // v149 侧栏档分行: subLab 只装 Tail(复习+新词), Head 进 levelNode;
        // 其余档 subLab 装组合串(竖屏单行/5 词折行), levelNode 隐藏
        this.subLab.string = this.landSide()
            ? this.subtitleTail(win) : this.subtitle(win);
        this.levelNode.getComponent(Label)!.string = this.subtitleHead(win);
        this.first = null;
        this.busy = false;
        this.done.clear();
        this.wrongCnt = 0;
        this.flipCnt = 0;
        this.banner.active = false;
        this.again.active = false;
        this.next.active = false;
        for (const c of this.cards) c.node.destroy();
        this.cards.length = 0;
        // v25 硬化: 单卡建失败不炸整关——一张卡构造抛错(引擎建节点异常)
        // 只损失该卡, 其余照常出, 失败数红字上屏; 此前一张卡炸 = 整关白屏
        // + 微信原生报错浮层, 真机黑盒读不出哪步死的
        let bad = 0;
        this.slots.forEach((s, i) => {
            try {
                const c = new FlipCard(win[s.idx], this.zone, {
                    kind: s.kind,
                    onFront: () => this.onFront(c),
                });
                c.node.setPosition(s.x, s.y, 0);
                // round10: 卡牌出生即全显, 彻底删掉入场动画依赖——round9 的
                // popIn+1.5s 强制 opacity 保险下真机仍全黑且零 ERR, 说明保险
                // 链路(tween/setTimeout)本身在真机不可靠, 不再赌
                c.node.setScale(1, 1, 1);
                this.cards.push(c);
            } catch (err: any) {
                bad += 1;
                console.error('[FlipDemo] card#' + i + ' build fail', err);
            }
        });
        if (bad) {
            const msg = '建卡失败 ' + bad + '/' + this.slots.length;
            this.subLab.string += '  ⚠' + msg;
            Toast.show(msg, C.red);
        }
        // v27 每关收尾上报: 卡建了几个/缺图缺声计数/最近失败原因——扫码后
        // 服务器一眼看出卡区是真没建出来还是建了渲染丢
        mgReport('level', {level: this.level, prog: this.prog, total: this.total,
            cards: this.cards.length, bad: bad,
            artFail: FlipCard.artFail, auFail: FlipCard.auFail,
            artErr: FlipCard.lastArtErr,
            artHit: cacheStats.hit, artMiss: cacheStats.miss});
        // v161 门控改 !landCur: 侧栏档/窄横屏一律不亮裸符号(旧 !landNarrow
        // 只排窄横屏, 侧栏档进关后把 v159 已隐藏的 ◁ 复显在构造旧位
        // (-250,575)=旋转横屏下首卡右上角漂浮残影; 选关走 sidePick 胶囊)
        this.pickBtn.active = this.prog >= 2 && !this.landCur;   // v34+v146+v161
        // v41 底部本关词学习进度列表(每词一行 图+词+含义+进度条)
        this.curWin = win;
        // v56: 当前关热身 + 下一关预下(弱网卡面/发音空窗的主修)
        this.prefetchLevel(win);
        const nxt = this.allWords.slice(n, n + this.cfgWin);
        if (nxt.length) this.prefetchLevel(nxt);
        this.rebuildProgList();
        // v33 关前新词卡: 本关新词(窗口末位)先看读音+含义, 点「开始本关」进关
        // v61: 页面立即开不再等图——loadNwArt 改本地 flipart 先上屏、网络图
        // (磁盘缓存)到手热替换, 永不空窗(v58 的 3 秒开页门移除)
        // v66: 复习关全是旧词, 不出新词门卡直接开玩
        if (!this.revMode) this.showNewWordCard(win[win.length - 1]);
    }

    /** 副题: 词多(>=5)折两行防溢出 —— 行1 关卡信息, 行2 复习+新词
     *  (v42 按用户要求删「N 词 M 卡」字样); v66 复习关显示复习标识;
     *  v149 拆 Head/Tail: 侧栏档分行放大(Head 进 levelNode 40px 大标题,
     *  Tail 进 subLab 30px), 竖屏仍用组合串 */
    private subtitleHead(win: FlipWord[]): string {
        return this.revMode ? '艾宾浩斯复习' : '第 ' + this.level + ' 关';
    }

    private subtitleTail(win: FlipWord[]): string {
        if (this.revMode) return win.map(x => dispWord(x.w)).join(' ');
        if (win.length === 1) return '新词 ' + dispWord(win[0].w);
        return '复习 ' + win.slice(0, -1).map(x => dispWord(x.w)).join(' ')
            + ' + 新词 ' + dispWord(win[win.length - 1].w);
    }

    private subtitle(win: FlipWord[]): string {
        if (this.revMode) {
            return this.subtitleHead(win) + ' · ' + this.subtitleTail(win);
        }
        const head = this.subtitleHead(win);
        const tail = this.subtitleTail(win);
        return win.length >= 5 ? head + '\n' + tail : head + ' · ' + tail;
    }

    // ---- v126 秘密键盘快捷键(PC 微信小游戏, 界面零提示) ----
    /** 键盘按下: 解析数字 1~9 -> 找对应卡 -> 与点卡同链路翻面。
     *  v127: 过关按钮态优先——再玩一次=1, 玩下一关=2: 鼓励卡开着时键位指
     *  卡内双钮(下一关走 encGo 原按钮=「先听完鼓励句哦」解锁门 Toast 照旧;
     *  再玩一次=卡钮同款 先拆卡再重开), 主页底部双钮可见时键位指横幅钮;
     *  v128: 关前新词卡开着时 再听一遍=1(不重锁)/开始本关=2(解锁门照旧)。
     *  末关只有再玩一次, 2 无键可按。其余键走卡片。
     *  对战页/新词卡/排行榜/选关层/收集册/复习弹层任一打开时不响应
     *  (与触摸遮挡同口径), 其余态与点卡完全同权。 */
    private onKeyDigit(res: any): void {
        if (!this.root || !this.root.isValid) return;
        const d = FlipDemo.keyDigit(res);
        if (!d) return;
        if (d === 1 || d === 2) {
            if (this.encOv && this.encOv.isValid) {
                if (d === 1) { this.hideEncourageCard(); this.reset(); }
                else if (this.encGo && this.encGo.isValid) {
                    this.encGo.emit(Node.EventType.TOUCH_END);
                }
                return;
            }
            // v128 关前新词卡: 再听一遍=1(原按钮 emit, 不重锁), 开始本关=2
            // (nwGo 原按钮 emit, 「先听完中文解释哦」解锁门 Toast 照旧)
            if (this.overlay && this.overlay.isValid) {
                if (d === 1) {
                    if (this.nwReplay && this.nwReplay.isValid) {
                        this.nwReplay.emit(Node.EventType.TOUCH_END);
                    }
                } else if (this.nwGo && this.nwGo.isValid) {
                    this.nwGo.emit(Node.EventType.TOUCH_END);
                }
                return;
            }
            if (!this.battleOpen && (this.again.active || this.next.active)) {
                if (d === 1 && this.again.active) this.reset();
                else if (d === 2 && this.next.active) this.advance();
                return;
            }
        }
        if (this.battleOpen) return;
        if (this.overlay || this.encOv || this.lb || this.picker
            || this.coll || this.revDlg || this.sync) return;
        const c = this.cardForKey(d);
        if (c) c.flipByKey();
    }

    /** 事件 -> 数字 1~9: 优先 res.key 字符(官方文档: 与 Web KeyEvent 同构),
     *  兜底 code(Digit4/Numpad4)与 keyCode(主键盘 49~57, 小键盘 97~105) */
    private static keyDigit(res: any): number {
        if (!res) return 0;
        if (typeof res.key === 'string' && /^[1-9]$/.test(res.key)) {
            return Number(res.key);
        }
        if (typeof res.code === 'string') {
            const m = /^(?:Digit|Numpad)([1-9])$/.exec(res.code);
            if (m) return Number(m[1]);
        }
        const kc = typeof res.keyCode === 'number' ? res.keyCode : 0;
        if (kc >= 49 && kc <= 57) return kc - 48;
        if (kc >= 97 && kc <= 105) return kc - 96;
        return 0;
    }

    /** 数字 -> 卡: 按卡位行分组(y 去重升序=从下往上), 数字小键盘布局——
     *  下排行=1/2/3, 上排行=4/5/6(用户定版), 行内按 x 升序左->右;
     *  当前定版每关最多 3 词 6 卡两行, 7~9 永不命中(留作三行布局预留)。 */
    private cardForKey(d: number): FlipCard | null {
        const ys: number[] = [];
        for (const c of this.cards) {
            const y = Math.round(c.node.position.y);
            if (ys.indexOf(y) < 0) ys.push(y);
        }
        ys.sort((a, b) => a - b);
        const row = Math.floor((d - 1) / 3);
        if (row >= ys.length) return null;
        const rowY = ys[row];
        const rowCards = this.cards
            .filter(c => Math.round(c.node.position.y) === rowY)
            .sort((a, b) => a.node.position.x - b.node.position.x);
        return rowCards[(d - 1) % 3] || null;
    }

    /** 一张卡翻到正面: 两张齐 -> 同词配对上锁 / 异词 900ms 回翻 */
    private onFront(c: FlipCard): void {
        this.flipCnt += 1;   // v108a 翻一次卡算一次(过关计分)
        if (this.busy) { c.resetBack(); return; }
        if (this.first === c) return;
        // 首卡已被玩家翻回(点两次同卡/翻回先于次卡动画完成): 视作无首卡,
        // 本卡当首翻——否则拿背面卡配对, 同词会上锁出「背面锁定卡」
        if (this.first && !this.first.isFront()) this.first = null;
        if (!this.first) { this.first = c; return; }
        const a = this.first;
        const b = c;
        this.first = null;
        if (a.word.w === b.word.w) {
            a.setLocked(true);
            b.setLocked(true);
            this.done.add(a.word.w);

            // v38 每词配对成功一次 +1 分(新关回玩都计), 恰满 100 报喜收卡
            if (this.addScore(a.word.w)) {
                Toast.show('集齐 100 分, 收下单词卡「' + dispWord(a.word.w) + '」!', C.goldDark);
            }
            this.rebuildProgList();   // v41 进度条即时 +1

            // 庆祝粒子落在两卡中点(局部坐标乘 zoom 加 zone 偏移还原到世界;
            // v138 横屏卡区中心不再是原点)
            const mx = this.zone.position.x +
                (a.node.position.x + b.node.position.x) / 2 * this.zoom;
            const my = this.zone.position.y +
                (a.node.position.y + b.node.position.y) / 2 * this.zoom;
            burst(this.root, new Vec3(mx, my, 0), [C.gold, C.green, C.en], 14);
            if (this.done.size >= this.total) {
                // v109 音效分级: 3 分=号角+铜钱叠加 / 2 分=号角 / 1 分=答对音
                // v120 计分梯度放宽(用户定版): 8 次及以内=3 分(8 次与 7 次同享
                // 全套最高激励) / 9~10 次=2 分 / 11 次及以上=1 分
                // v121 满分档: 6 次及以内=5 分(号角+双铜钱)
                const cScore = this.flipCnt <= 6 ? 5 : this.flipCnt <= 8 ? 3 : this.flipCnt <= 10 ? 2 : 1;
                if (cScore === 5) {
                    sfx('clear');
                    setTimeout(() => sfx('coin'), 380);
                    setTimeout(() => sfx('coin'), 900);
                } else if (cScore === 3) {
                    sfx('clear');
                    setTimeout(() => sfx('coin'), 380);
                } else if (cScore === 2) {
                    sfx('clear');
                } else {
                    sfx('right');
                }
                // v32 通关上报: level=已通关关号, fire-and-forget,
                // 服务端 GREATEST 单调只进不退, 离线静默。
                // v34: 报 prog 而非屏上关——回玩旧关不再回退服务器进度
                saveProgress(this.prog).catch(() => { /* 离线静默 */ });
                this.uploadScores();   // v45 通关即上报积分(好友榜实时性)
                // v66 艾宾浩斯配对记账(任意关卡通关都算): 每词累计+1(封顶100
                // 毕业), 到期词顺延档期——复习关与正常关同一条上报, 离线静默
                reviewDone(this.curWin.map(x => x.w)).catch(() => { /* 离线静默 */ });
                // v65 横幅降为单行兜底文案(词表专属鼓励句由鼓励卡展示)
                this.bannerLab.fontSize = 40;
                this.bannerLab.string = this.revMode
                    ? '复习完成！' : '第 ' + this.level + ' 关完成！';
                if (this.level < MAX_LEVEL) {
                    this.next.active = !this.landNarrow();
                }
                // v62: 下一关=右手(+140), 再玩一次=左手(-140); 末关只剩
                // 再玩一次时居中(0)——历史重定位坐标必须与 constructor
                // 保持同步(v63 重叠教训), v69 同步 -140/-548
                this.again.active = !this.landNarrow();
                this.placeLevelBtns();
                this.banner.active = true;
                // v43 通关庆祝: 撒花/星星五点爆开
                const spots: [number, number][] =
                    [[-180, 180], [170, -120], [-70, -230], [200, 240], [-220, -40]];
                for (let i = 0; i < spots.length; i++) {
                    setTimeout(() => {
                        if (this.root && this.root.isValid) {
                            burst(this.root, new Vec3(spots[i][0], spots[i][1], 0),
                                [C.gold, C.green, C.en], 16);
                        }
                    }, 120 + i * 80);
                }
                // v65 过关专属鼓励卡: 本关新词的专属句替换通用夸奖(praise_en
                // 只在卡片构建异常的兜底分支保留)。卡片盖住下方的 横幅+按钮,
                // 「下一关」由卡片内听完解锁放行(见 showEncourageCard)。
                let encOk = false;
                const nw2 = this.curWin[this.curWin.length - 1];
                try {
                    if (nw2 && nw2.enc) {
                        this.showEncourageCard(nw2);
                        encOk = true;
                    }
                } catch (e: any) {
                    console.error('[FlipDemo] encourage card fail', e);
                    mgReport('enc', {fail: String((e && (e.message || e)) || e).slice(0, 80)});
                }
                if (!encOk) {
                    setTimeout(() => {
                        if (this.root && this.root.isValid) sfx('praise_en');
                    }, 800);
                } else {
                    // v70: 鼓励卡接管过关页——底部横幅双钮隐藏(卡内已有同款
                    // 两钮, 页面只留一套; 卡构建失败时保留横幅钮兜底)
                    this.next.active = false;
                    this.again.active = false;
                }
            } else {
                sfx('right');   // 配对成功音
                this.bannerLab.fontSize = 40;
                this.bannerLab.string = '配对成功！ ' + dispWord(a.word.w) + ' · ' + a.word.cn;
                this.banner.active = true;
            }
        } else {
            sfx('wrong');   // 配对失败音
            this.wrongCnt += 1;   // v98 过关页正确率统计
            this.busy = true;
            setTimeout(() => {
                // v34: 等待期可经选关层换关销毁卡片——节点已毁直接免回翻
                // (busy 已被 startLevel 复位, 提前 return 不会卡死判对)
                if (!a.node.isValid || !b.node.isValid) return;
                a.resetBack();
                b.resetBack();
                this.busy = false;
            }, 900);
        }
    }

    /** v177 官方新增关? (startInit 建集合, 数据无旗标=恒 false 机制休眠) */
    private isNewLv(lv: number): boolean {
        return NEW_SET.has(lv);
    }

    /** v177 最先一个未补的官方新增关(<prog 的已越过区间; 无则 0)。
     *  >prog 的新增关属自然路线不抢跑, 由正常顺序推进到达。 */
    private nextBackfill(): number {
        for (const n of NEW_SET) {
            if (n >= this.prog) break;
            if (!this.newDone.has(n)) return n;
        }
        return 0;
    }

    /** v177 记已补新增关(幂等, 本地存档; 选关红钮熄灭+路由跳过) */
    private markNewCleared(lv: number): void {
        if (!this.isNewLv(lv) || this.newDone.has(lv)) return;
        this.newDone.add(lv);
        saveLocal(NEW_KEY, { done: [...this.newDone] });
    }

    /** 下一关: 关号 +1 存档重开(第 220 关按钮不出现, 双保险拦)。
     *  v34: 只在越过真实进度时抬 prog——正常推进(level==prog)顺带进新关;
     *  回玩旧关按「下一关」继续往回玩路上走, prog 不动(回玩不偷跑进度)。
     *  v66: 复习关收尾退出复习态, 回真实进度关(鼓励卡「听完再走」同走这)。
     *  v177 新增关卡机制(官方插入关=词带 new 旗标): 真实进度关通关后先按
     *  关序回最前面未补的新关进补课模式——「玩下一关」继续切下一个未补
     *  关, 全部补完回返回点(prog, 即继续后面新增/往后推进); 补课中 prog
     *  不动(补课不偷跑进度), 前进关通关照常先抬 prog 再回头补。 */
    private advance(): void {
        if (this.revMode) {
            this.revMode = false;
            this.level = this.prog;
            this.startLevel();
            return;
        }
        if (this.level >= MAX_LEVEL) {
            this.markNewCleared(this.level);   // 末关无下一关, 只补记旗标
            return;
        }
        const atFrontier = this.level >= this.prog;
        this.markNewCleared(this.level);
        if (this.backfillMode) {
            const bf = this.nextBackfill();
            if (bf) {
                this.level = bf;
                this.startLevel();
                return;
            }
            this.backfillMode = false;         // 全部补完回返回点继续
            this.level = this.backfillReturn;
            if (this.level > this.prog) this.prog = this.level;
            saveLocal(PROG_KEY, { level: this.prog });
            this.startLevel();
            return;
        }
        if (atFrontier) {
            this.level += 1;                   // 真实进度关通关照常先抬
            if (this.level > this.prog) this.prog = this.level;
            const bf = this.nextBackfill();
            if (bf) {                          // 有未补新关: 先回头补
                this.backfillMode = true;
                this.backfillReturn = this.level;
                this.level = bf;
                saveLocal(PROG_KEY, { level: this.prog });
                this.startLevel();
                return;
            }
            saveLocal(PROG_KEY, { level: this.prog });
            this.startLevel();
            return;
        }
        this.level += 1;                       // 回玩旧关: 原语义顺序走
        if (this.level > this.prog) this.prog = this.level;
        saveLocal(PROG_KEY, { level: this.prog });
        this.startLevel();
    }

    /** 再玩一次: 全卡回背面 + 清配对态(同一关重开) */
    private reset(): void {
        this.first = null;
        this.busy = false;
        this.done.clear();
        this.wrongCnt = 0;
        this.flipCnt = 0;
        this.banner.active = false;
        this.again.active = false;
        this.next.active = false;
        for (const k of this.cards) k.resetBack();
    }

    // ---- v34 选关回玩(2026-12-07 飞书表格任务): 右下角「选关回玩」打开
    //  分页关卡层, 点已过关卡直进重玩——回玩不写存档/不上报进度(level 与
    //  prog 分离), 回玩中服务器进度晚到也只抬 prog 不拽屏。防护: 选关层
    //  换关会销毁卡片, 900ms 回翻 setTimeout 已补 isValid 守卫(见 onFront)。

    /** 拆选关层(幂等): 节点整个销毁, 配对态由 startLevel 统一复位 */
    private hidePicker(): void {
        if (this.picker) { this.picker.destroy(); this.picker = null; }
    }

    /** 直进第 lv 关: 同关=原地重开(reset), 异关=换屏发卡(不动存档/不上报)。
     *  v177: 手动点进未补新增关=同进补课模式(通关后按关序继续补, 补完回
     *  进关前屏上关); 已补关/普通关不进补课态(回玩原语义)。 */
    private playLevel(lv: number): void {
        this.hidePicker();
        if (lv === this.level) { this.reset(); return; }
        this.backfillMode = this.isNewLv(lv) && !this.newDone.has(lv);
        if (this.backfillMode) this.backfillReturn = this.level;
        this.level = lv;
        this.startLevel();
    }

    /** 分页选关层: 7 列 x 5 行=35 chips/页, 列出 1..prog-1 全部已过关卡;
     *  屏上关金色高亮, ‹ › 翻页(整层重画, 状态都在字段里幂等), 底行
     *  ✕ 关闭 + 回玩中(level<prog)附「去第 N 关」一键回真实进度关。
     *  遮罩吞触摸, 防误触底下卡区。 */
    private showLevelPicker(): void {
        const PER = 35;                      // 每页关数(7 列 x 5 行)
        const maxLv = Math.min(MAX_LEVEL, this.prog - 1);
        if (maxLv < 1) return;               // 无已过关卡(双保险, 按钮 active 已拦)
        const pages = Math.ceil(maxLv / PER);
        const reopen = !!this.picker;        // 翻页重画(保留页码) vs 首次打开(定位)
        this.hidePicker();
        if (!reopen) {
            this.pickerPage = Math.min(pages,
                Math.max(1, Math.floor((this.level - 1) / PER) + 1));
        } else {
            this.pickerPage = Math.min(pages, Math.max(1, this.pickerPage));
        }
        const ov = uiNode('picker');
        ov.addComponent(UITransform).setContentSize(maskW(), 1280);
        const mask = fillRect(maskW(), 1280, C.mask);
        // 空监听让 hit test 命中最顶层遮罩, 下层卡区收不到任何触摸
        mask.on(Node.EventType.TOUCH_END, () => { /* 拦截 */ });
        ov.addChild(mask);
        const card = panel(640, 760, C.card, 28);
        ov.addChild(card);
        // v177 待补新关数(选关层标题提示+红钮来源): 官方插入关已越过未补
        let nPending = 0;
        for (const n of NEW_SET) {
            if (n >= this.prog) break;
            if (!this.newDone.has(n)) nPending++;
        }
        const t = label(nPending > 0 ? '回玩关卡 · 红色=待补新关'
                                     : '回玩已过关卡', 40, C.green, true);
        t.setPosition(0, 320, 0);
        card.addChild(t);
        // 当前页 chips: k=0..34 -> 关号 lv=(pickerPage-1)*PER + k + 1
        const base = (this.pickerPage - 1) * PER;
        for (let k = 0; k < PER; k++) {
            const lv = base + k + 1;
            if (lv > maxLv) break;
            // v40 学习遍数档位色: learns=词窗各词积分最小值(=该关完整学过
            //  的遍数, 每通关一遍 +1), 每 10 遍整钮向绿跳一档(10 档满绿,
            //  满 100 遍=全绿收原始愿景); chip 右下角「×N」实时显示遍数,
            //  每过一关立即可见 +1——v39 的连续渐变每关只变 1% 肉眼不可辨,
            //  用户改口径「每过一关体现一下学习次数进度」。颜色走按钮自身
            //  绘制, 无叠加层圆角天然吻合绝不出界。
            const learns = this.levelLearns(lv);
            // v177 未补官方新增关红钮(与玩过的颜色区分, 点玩即进补课模式);
            // 屏上关金色优先, 已补新关按遍数档位正常走绿阶
            const pendingNew = this.isNewLv(lv) && !this.newDone.has(lv);
            const baseCol = lv === this.level ? C.gold
                : pendingNew ? C.red : C.btnSoft;
            const tier = Math.min(10, Math.floor(learns / 10));
            const chipCol = tier > 0 && !pendingNew
                ? mix(baseCol, C.green, tier / 10) : baseCol;
            const chip = button(card, 70, 70, String(lv),
                chipCol, pendingNew ? C.card : C.ink,
                () => this.playLevel(lv), 28);
            chip.setPosition(-234 + (k % 7) * 78, 210 - Math.floor(k / 7) * 80, 0);
            if (learns > 0) {
                const tag = label('×' + Math.min(learns, 100), 15, C.ink, true);
                tag.setPosition(18, -24, 0);
                chip.addChild(tag);
            }
        }
        if (pages > 1) {
            const prev = button(card, 150, 60, '⏪ 上一页', C.btnSoft, C.ink, () => {
                this.pickerPage = this.pickerPage > 1 ? this.pickerPage - 1 : pages;
                this.showLevelPicker();
            }, 26);
            prev.setPosition(-220, -210, 0);
            const pg = label('第 ' + this.pickerPage + '/' + pages + ' 页', 26, C.ink2);
            pg.setPosition(0, -210, 0);
            card.addChild(pg);
            const nx = button(card, 150, 60, '下一页 ⏩', C.btnSoft, C.ink, () => {
                this.pickerPage = this.pickerPage < pages ? this.pickerPage + 1 : 1;
                this.showLevelPicker();
            }, 26);
            nx.setPosition(220, -210, 0);
        } else {
            const only = label('共 ' + maxLv + ' 关已过关', 26, C.ink2);
            only.setPosition(0, -210, 0);
            card.addChild(only);
        }
        // 底行: ✕ 关闭; 回玩中(level<prog)附「去第 N 关」一键回真实进度
        if (this.level < this.prog) {
            const close = button(card, 220, 64, '✕ 关闭', C.btnSoft, C.ink,
                () => this.hidePicker(), 28);
            close.setPosition(-140, -300, 0);
            const gt = button(card, 220, 64,
                '去第 ' + this.prog + ' 关', C.green, C.card,
                () => this.playLevel(this.prog), 28);
            gt.setPosition(140, -300, 0);
        } else {
            const close = button(card, 280, 64, '✕ 关闭', C.btnSoft, C.ink,
                () => this.hidePicker(), 28);
            close.setPosition(0, -300, 0);
        }
        this.picker = ov;
        this.root.addChild(ov);
    }

    // ---- v66 艾宾浩斯每日复习(2026-12-09 用户定稿): 单词配对满 100 次毕业前
    //  一直按遗忘曲线循环复习(档位随配对次数变长), 每天第一次打开且有到期词
    //  时弹双选项(复习旧单词/继续新关卡), 每日复习上限 3 词(服务端 plan 下发);
    //  任意关卡通关都算配对并顺延到期词档期(复习不白做), 复习关不推进进度。

    /** 拆每日复习双选项层(幂等) */
    private hideRevDlg(): void {
        if (this.revDlg) { this.revDlg.destroy(); this.revDlg = null; }
    }

    /** v66 处理复习计划: 服务器累计配对数校准本地积分表(取大者, 设备缓存被清
     *  不丢 ×N/100 进度), 当日首开且有到期词则弹双选项覆盖层 */
    private applyReviewPlan(rp: any): void {
        if (!rp || rp.ok !== 1) return;
        const pairs = rp.pairs && typeof rp.pairs === 'object' ? rp.pairs : {};
        let adopted = false;
        for (const w of Object.keys(pairs)) {
            const v = typeof pairs[w] === 'number' ? Math.floor(pairs[w]) : 0;
            if (v >= 1 && v > (this.scores[w] || 0)) {
                this.scores[w] = Math.min(SCORE_CAP, v);
                adopted = true;
            }
        }
        if (adopted) {
            saveLocal(SCORE_KEY, this.scores);
            this.rebuildProgList();
            this.refreshCollBtn();
        }
        if (rp.show_choice === 1 && Array.isArray(rp.due) && rp.due.length) {
            const words = rp.due
                .map((d: any) => this.allWords.find(x => x.w === d.word))
                .filter(Boolean);
            if (words.length) this.showReviewChoice(words);
        }
    }

    /** 每日首开双选项覆盖层: 「复习这 N 个词」/「继续新关卡」, 遮罩吞触摸 */
    private showReviewChoice(words: FlipWord[]): void {
        this.hideRevDlg();
        const ov = uiNode('revchoice');
        ov.addComponent(UITransform).setContentSize(maskW(), 1280);
        const mask = fillRect(maskW(), 1280, C.mask);
        mask.on(Node.EventType.TOUCH_END, () => { /* 拦截 */ });
        ov.addChild(mask);
        const card = panel(600, 560, C.card, 28);
        ov.addChild(card);
        const t = label('今日单词复习', 44, C.green, true);
        t.setPosition(0, 200, 0);
        card.addChild(t);
        const desc = label('有 ' + words.length + ' 个单词到了艾宾浩斯复习时间:\n'
            + words.map(x => dispWord(x.w)).join('  '), 30, C.ink2);
        desc.setPosition(0, 80, 0);
        card.addChild(desc);
        const go = button(card, 460, 84, '复习这 ' + words.length + ' 个词',
            C.green, C.card, () => this.startReview(words), 32);
        go.setPosition(0, -70, 0);
        const skip = button(card, 460, 84, '继续新关卡', C.btnSoft, C.ink,
            () => this.hideRevDlg(), 32);
        skip.setPosition(0, -190, 0);
        this.revDlg = ov;
        this.root.addChild(ov);
    }

    /** 进入复习关: 今日到期词作为词窗发卡(布局按词数选档), 不动进度关号 */
    private startReview(words: FlipWord[]): void {
        this.hideRevDlg();
        this.startLevel({words: words, review: true});
    }

    // ---- v38 单词积分与词卡收集(2026-12-08 用户要求): 每词配对成功一次
    //  +1 分(新关回玩都计, 上限 100 存本地 SCORE_KEY), 满 100 = 收集到该
    //  词的单词卡(Toast 报喜); 左下角「词卡收集」打开分页收集册; 选关层
    //  chip 整钮按词窗配对合计向绿渐变表现刷词进度(v39 改色, 无叠加层;
    //  v40 改「每关学习遍数」口径: 每 10 遍跳一档 + 角标 ×N 显遍数)。
    //  数据全在本地存档, 服务端零改动。

    /** 加一分: 已满上限静默忽略; 返回「恰满上限」(true=刚收下新卡) */
    private addScore(w: string): boolean {
        const before = this.scores[w] || 0;
        if (before >= SCORE_CAP) return false;
        const now = Math.min(SCORE_CAP, before + 1);
        this.scores[w] = now;
        saveLocal(SCORE_KEY, this.scores);
        if (now >= SCORE_CAP) {
            this.refreshCollBtn();
            return true;
        }
        return false;
    }

    /** 已收集词表(积分满 100 的词, 按词表顺序稳定展示) */
    private collected(): FlipWord[] {
        return this.allWords.filter(w => (this.scores[w.w] || 0) >= SCORE_CAP);
    }

    /** 关卡学习遍数(0..CAP): 第 lv 关词 = 词表 slice(max(0, lv-win), lv),
     *  取窗内各词积分的最小值 —— 一次通关=窗内每词各配对一遍(各 +1),
     *  最小值即「该关完整学过的遍数」; v40 用户口径改「每过一关体现学习
     *  次数进度」: 每 10 遍色跳一档 + chip 角标 ×N 实时显遍数(替换 v39
     *  合计百分比连续渐变——每关只变 1% 肉眼不可辨)。 */
    private levelLearns(lv: number): number {
        const n0 = Math.max(0, lv - this.cfgWin);
        let m = -1;
        for (let i = n0; i < lv; i++) {
            const w = this.allWords[i];
            if (!w) continue;
            const v = this.scores[w.w] || 0;
            m = m < 0 ? v : Math.min(m, v);
        }
        return m < 0 ? 0 : m;
    }

    /** v159 侧栏档双钮落位(◁ 选关/↻ 竖屏): 右列进度列表底缘下 46 并排。
     *  applyLandFrame 与 rebuildProgList 都要调——boot 链上 applyLandFrame
     *  先于 curWin/zoom 终值跑(空窗守卫 n=2 的几何落位后不再更新),
     *  进度列表重建时才是最终几何, 以它为准补摆(显式传 n 保口径一致)。 */
    private placeSideBtns(n = Math.max(this.curWin.length, 2)): void {
        const g = this.progColGeom(Math.max(n, 2));
        const byy = Math.max(g.botY - 46 - 48, -570);
        this.sidePick.setPosition(g.colX - 97, byy, 0);
        this.sideLand.setPosition(g.colX + 97, byy, 0);
        // v162 体感钮第二行(与双胶囊同列心, 钳底缘不沉出屏)
        this.gestBtn.setPosition(g.colX, Math.max(byy - 110, -586), 0);
    }

    /** v159 侧栏档右列几何(进度列表与选关/竖屏双钮共用同源同拍):
     *  colX=列中心, listH=列表总高, botY=列表底缘。n=本关词数。 */
    private progColGeom(n: number): { colX: number; botY: number; listH: number } {
        const W = this.landVisW();
        const cols = Math.max(2, n);
        const cardsHalf = (cols * 300 + (cols - 1) * LAND_GAP) * this.zoom / 2;
        const colX = Math.min(cardsHalf + 40 + 190, W / 2 - 30 - 190);
        const listH = (n - 1) * 84 + 76;
        const cardsTopY = (n === 1 ? 200 : 420) * this.zoom;
        return { colX, botY: cardsTopY - listH, listH };
    }

    /** v41 本关词学习进度列表(底部, 用户要求): 本关词窗每词一行——
     *  插画小图 + 单词 + 中文含义 + 学习次数进度条(×N/100), 配对成功
     *  即时刷新; 词多时(4~6)行距/字号自动收紧不溢出, 词≤3 用舒适档。 */
    private rebuildProgList(): void {
        if (this.progList) { this.progList.destroy(); this.progList = null; }
        if (!this.curWin.length || this.landNarrow()) {
            return;   // v146 窄横屏只显示卡片, 进度列表不建
        }
        const n = this.curWin.length;
        // v53(用户「第二关进度条离卡片过近」): 第 2 关(4 卡 2x2 zoom
        // 0.7)卡底 -305, 第 3 关(6 卡 zoom 0.62)卡底 -267, 首行统一
        // -340 时间距 35px vs 73px; n=2 单独下移 -378 对齐 ~73px,
        // 次行 -438(底缘 -466)不碰底部按钮(-545 顶缘 -510); n=1 卡底
        // -170 间距 170 不动, n>=3 不动。(v145 横屏整表不建, 见函数头)
        const gap = n <= 3 ? 60 : (n === 4 ? 44 : (n === 5 ? 40 : 34));
        const y0 = n === 2 ? -378 : (n <= 3 ? -340 : -322);
        const box = uiNode('proglist');
        box.addComponent(UITransform).setContentSize(640, 200);
        const side = this.landSide();
        if (side) {
            // v149 侧栏档: 右侧柱状行板 380 宽(不再整盒缩放——字号真实
            // 渲染 30px 与左列 Tail 一致, 用户「左右两边字体大小一致美观」);
            // 列中心=卡阵右缘+40+半宽, 钳屏右安全边; 行距 84
            // v150 顶对齐(用户「进度卡没有跟最上一排卡片的上方对齐」):
            // 盒顶=卡阵顶行卡顶——卡阵 zone 在原点, 顶行卡中心 y=dy/2=220
            // (n>=2 两行)/单行 0, 卡高 400, 卡顶=(220+200)*zoom=(420*zoom)
            // 或 200*zoom; 盒中心=卡顶-列表总高/2
            // v159 几何抽 progColGeom(与选关/竖屏双钮同源, 不再各算各的);
            // 列表落位后补摆双钮(此处 curWin/zoom 已是终值, 防 boot 链
            // applyLandFrame 早跑导致的空窗几何残留)
            const g = this.progColGeom(n);
            box.getComponent(UITransform)!.setContentSize(380, 560);
            box.setPosition(g.colX, g.botY + g.listH / 2, 0);
            this.placeSideBtns(n);
        }
        this.root.addChild(box);
        // v172 层级钉扎: 只压卡区, 恒低于其后创建的覆盖层(复习弹窗/新词门卡
        // 等)——曾以 root 末位插入, 启动竞态先入树的复习弹窗被进度行反盖
        box.setSiblingIndex(this.zone.getSiblingIndex() + 1);
        this.progList = box;
        for (let i = 0; i < n; i++) {
            const row = this.makeWordRow(this.curWin[i], side);
            row.setPosition(0, side ? (n - 1) / 2 * 84 - i * 84
                                    : y0 - i * gap, 0);
            box.addChild(row);
        }
    }

    /** 一行词进度: 白卡圆角底板 + 插画小图 + 单词 + 含义 + 进度条 + ×N/100。
     *  行内几何按当前关词数自适应(≤3 舒适档 / 4~6 紧凑档)。
     *  v118: 词/义 label 各锁限盒 SHRINK——长单词(334 关实证)原按原字号
     *  渲染越过含义起点压上去; 现词槽=wX→cX-6/义槽=cX→进度条左缘-6,
     *  引擎实测自动缩号两槽永不相压, cX 右移 18~24px 给词槽让位。
     *  v149 side=侧栏档柱状行(横屏右列): 380x76 板, 图 48+词 30/义 20
     *  两行堆叠+右端竖向学习柱(自底向上填充, 满档金色; 用户「进度条横向
     *  显示单词会比较小, 要不取消要不改柱状」——柱状保留信息, ×N/100
     *  数字随横条一并去掉, 满档颜色表达), 字号与左列行2 同 30px。 */
    private makeWordRow(w: FlipWord, side = false): Node {
        if (side) {
            const rn = uiNode('prow');
            rn.addComponent(UITransform).setContentSize(380, 76);
            const g = rn.addComponent(Graphics);
            g.fillColor = C.card;
            g.roundRect(-190, -38, 380, 76, 14);
            g.fill();
            g.strokeColor = C.btnSoft;
            g.lineWidth = 2;
            g.roundRect(-190, -38, 380, 76, 14);
            g.stroke();
            const imgS = 48;
            const imgN = uiNode('pimg');
            imgN.addComponent(UITransform).setContentSize(imgS, imgS);
            imgN.setPosition(-152, 0, 0);
            rn.addChild(imgN);
            const phN = uiNode('pph');
            phN.addComponent(UITransform).setContentSize(imgS, imgS);
            imgN.addChild(phN);
            const phg = phN.addComponent(Graphics);
            phg.fillColor = C.gold;
            phg.circle(0, 0, imgS * 0.42);
            phg.fill();
            const sp = imgN.addComponent(Sprite);
            sp.sizeMode = Sprite.SizeMode.CUSTOM;
            this.loadRowArt(phN, imgN, sp, w.art, imgS);
            const wl = label(dispWord(w.w), 30, C.en, true);
            wl.getComponent(UITransform)!.setContentSize(150, 40);
            (wl.getComponent(Label) as Label).overflow = Label.Overflow.SHRINK;
            wl.getComponent(UITransform)!.anchorX = 0;
            wl.setPosition(-118, 13, 0);
            rn.addChild(wl);
            const cl = label(w.cn || '', 20, C.ink2);
            cl.getComponent(UITransform)!.setContentSize(150, 26);
            (cl.getComponent(Label) as Label).overflow = Label.Overflow.SHRINK;
            cl.getComponent(UITransform)!.anchorX = 0;
            cl.setPosition(-118, -15, 0);
            rn.addChild(cl);
            const v = this.scores[w.w] || 0;
            const ratio = Math.max(0, Math.min(1, v / SCORE_CAP));
            const bw = 14;
            const bh = 56;
            const bg = uiNode('pbar');
            bg.addComponent(UITransform).setContentSize(bw, bh);
            const bgg = bg.addComponent(Graphics);
            bgg.fillColor = C.btnSoft;
            bgg.roundRect(-bw / 2, -bh / 2, bw, bh, bw / 2);
            bgg.fill();
            bg.setPosition(165, 0, 0);
            rn.addChild(bg);
            if (ratio > 0) {
                const fh = Math.max(4, Math.round(bh * ratio));
                const fgn = uiNode('pfill');
                fgn.addComponent(UITransform).setContentSize(bw, fh);
                const fg = fgn.addComponent(Graphics);
                fg.fillColor = v >= SCORE_CAP ? C.gold : C.green;
                fg.roundRect(-bw / 2, -fh / 2, bw, fh, Math.min(bw, fh) / 2);
                fg.fill();
                fgn.setPosition(165, -(bh - fh) / 2, 0);
                rn.addChild(fgn);
            }
            return rn;
        }
        const n = this.curWin.length;
        const small = n <= 3;
        const rowH = small ? 56 : (n === 4 ? 40 : (n === 5 ? 36 : 30));
        const imgS = small ? 48 : (n === 4 ? 32 : (n === 5 ? 28 : 24));
        const wFs = small ? 20 : (n === 4 ? 17 : (n === 5 ? 15 : 14));
        const cFs = small ? 17 : (n === 4 ? 14 : (n === 5 ? 13 : 12));
        const barW = small ? 230 : (n === 4 ? 200 : (n === 5 ? 170 : 150));
        const barH = small ? 16 : (n === 4 ? 13 : (n === 5 ? 12 : 10));
        const numFs = small ? 16 : (n === 4 ? 14 : (n === 5 ? 13 : 12));
        const hw = 320;                          // 行半宽(底板 640)
        const rn = uiNode('prow');
        rn.addComponent(UITransform).setContentSize(640, rowH);
        const g = rn.addComponent(Graphics);
        g.fillColor = C.card;
        g.roundRect(-hw, -rowH / 2, 640, rowH, 12);
        g.fill();
        g.strokeColor = C.btnSoft;
        g.lineWidth = 2;
        g.roundRect(-hw, -rowH / 2, 640, rowH, 12);
        g.stroke();
        const imgX = small ? -288 : -300;
        const wX = small ? -258 : -276;
        const cX = small ? -156 : -196;   // v118 右移 18~24px 给词槽让位
        const barX = small ? 120 : 96;
        const numX = small ? 282 : 268;
        const imgN = uiNode('pimg');
        imgN.addComponent(UITransform).setContentSize(imgS, imgS);
        imgN.setPosition(imgX, 0, 0);
        rn.addChild(imgN);
        const phN = uiNode('pph');
        phN.addComponent(UITransform).setContentSize(imgS, imgS);
        imgN.addChild(phN);
        const phg = phN.addComponent(Graphics);
        phg.fillColor = C.gold;
        phg.circle(0, 0, imgS * 0.42);
        phg.fill();
        const sp = imgN.addComponent(Sprite);
        sp.sizeMode = Sprite.SizeMode.CUSTOM;
        this.loadRowArt(phN, imgN, sp, w.art, imgS);
        // v118: 词/义各锁限盒 SHRINK(引擎实测缩号)——原两 label 固定起点
        // 左锚定无盒, 长单词(334 关实证)按原字号渲染越过含义起点直接压住;
        // 词槽=wX→cX-6, 义槽=cX→进度条左缘-6, 两槽不相交即永不相压
        // (v117 鼓励卡英句/译文限盒同款)。
        const wl = label(dispWord(w.w), wFs, C.en, true);
        wl.getComponent(UITransform)!.setContentSize(cX - 6 - wX, wFs + 10);
        (wl.getComponent(Label) as Label).overflow = Label.Overflow.SHRINK;
        wl.getComponent(UITransform)!.anchorX = 0;
        wl.setPosition(wX, 0, 0);
        rn.addChild(wl);
        const cl = label(w.cn || '', cFs, C.ink2);
        cl.getComponent(UITransform)!.setContentSize(
            barX - barW / 2 - 6 - cX, cFs + 10);
        (cl.getComponent(Label) as Label).overflow = Label.Overflow.SHRINK;
        cl.getComponent(UITransform)!.anchorX = 0;
        cl.setPosition(cX, 0, 0);
        rn.addChild(cl);
        const v = this.scores[w.w] || 0;
        const ratio = Math.max(0, Math.min(1, v / SCORE_CAP));
        const bg = uiNode('pbar');
        bg.addComponent(UITransform).setContentSize(barW, barH);
        const bgg = bg.addComponent(Graphics);
        bgg.fillColor = C.btnSoft;
        bgg.roundRect(-barW / 2, -barH / 2, barW, barH, barH / 2);
        bgg.fill();
        bg.setPosition(barX, 0, 0);
        rn.addChild(bg);
        if (ratio > 0) {
            const fgn = uiNode('pfill');
            fgn.addComponent(UITransform).setContentSize(barW, barH);
            const fg = fgn.addComponent(Graphics);
            fg.fillColor = v >= SCORE_CAP ? C.gold : C.green;
            fg.roundRect(-barW / 2, -barH / 2,
                Math.max(2, Math.round(barW * ratio)), barH,
                Math.min(barH / 2, Math.round(barW * ratio) / 2));
            fg.fill();
            fgn.setPosition(barX, 0, 0);
            rn.addChild(fgn);
        }
        const num = label('×' + v + '/100', numFs,
            v >= SCORE_CAP ? C.goldDark : C.ink2, true);
        num.setPosition(numX, 0, 0);
        rn.addChild(num);
        return rn;
    }

    /** 词行小图: wx.createImage 直载(真机)→loadRemote(浏览器)→分包兜底,
     *  imgS 盒 contain-fit; 失败留占位金圆(行内已有词+含义)。
     *  imgN.isValid 守卫: 换关重建列表后旧回调不得触碰已毁节点。
     *  v75: artCache 会话内存缓存已删——配对刷新重建行走磁盘缓存命中
     *  (本地路径解码零网络, 无重复下载), 且换图后与卡面同源同拍跟随新图。 */
    private loadRowArt(phN: Node, imgN: Node, sp: Sprite,
        art: string, imgS: number): void {
        if (!art) return;
        const ok = (iw: number, ih: number, sf: SpriteFrame) => {
            if (!imgN.isValid || !this.progList || !this.progList.isValid) return;
            phN.destroy();
            sp.spriteFrame = sf;
            // contain-fit ≤imgS: 漏缩放会按原图宽高 setContentSize 图撑爆(v42)
            const sc = Math.min(imgS / iw, imgS / ih);
            imgN.getComponent(UITransform)!.setContentSize(
                Math.round(iw * sc), Math.round(ih * sc));
        };
        const finish = () => {
            getCards((bundle: any) => {
                if (!bundle || !imgN.isValid) return;
                bundle.load('flipart/' + art + '/spriteFrame', SpriteFrame,
                    (err: Error | null, sf: any) => {
                        if (!err && sf && imgN.isValid) {
                            ok(sf.width || imgS, sf.height || imgS,
                                sf as SpriteFrame);
                        }
                    });
            });
        };
        const wxapi: any = typeof wx !== 'undefined' ? wx : null;
        if (wxapi && wxapi.createImage) {
            let settled = false;
            const toBundle = () => { if (!settled) { settled = true; finish(); } };
            const timer = setTimeout(toBundle, 8000);
            const img = wxapi.createImage();
            img.onload = () => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                try {
                    if (!img.width || !img.height) { finish(); return; }
                    const ia = new ImageAsset(img);
                    const tex = new Texture2D();
                    tex.image = ia;
                    const sf = new SpriteFrame();
                    sf.texture = tex;
                    ok(img.width, img.height, sf);
                } catch (e) { finish(); }
            };
            img.onerror = () => {
                if (settled) return;
                settled = true;
                clearTimeout(timer);
                finish();
            };
            // v56: 磁盘缓存层(本地路径秒开/下载落盘/全败回退网络 URL)
            cachedImageSrc(art, 384, (src) => {
                if (!settled) img.src = src;
            });
            return;
        }
        // v153 浏览器/WKWebView: 原生 Image 直载(loadRemote WebKit 0 尺寸坑)
        nativeImageLoad(sightImgUrl(art, 384), (img: any) => {
            if (!img) { finish(); return; }
            try {
                const tex = new Texture2D();
                tex.image = new ImageAsset(img);
                const sf = new SpriteFrame();
                sf.texture = tex;
                ok(img.width, img.height, sf);
            } catch (e) { finish(); }
        });
    }

    /** 收集按钮文案: 词卡收集 N(词表未就绪时 N=0) */
    private collLabel(): string {
        return '词卡收集 ' + this.collected().length;
    }

    /** 刷新收集按钮张数(v108 按钮已撤, 入口迁移过关卡 ✨; 空实现保调用点) */
    private refreshCollBtn(): void {
    }

    /** 拆收集册(幂等) */
    private hideCollection(): void {
        if (this.coll) { this.coll.destroy(); this.coll = null; }
    }

    /** 词卡收集册: 4 列 x 3 行=12 张/页, mini 卡(词+中文+⭐100), ‹ › 翻页
     *  (整层重画幂等), 遮罩吞触摸, 底行 ✕ 关闭; 空态提示怎么收集。 */
    private showCollection(): void {
        const PER = 12;
        const got = this.collected();
        const pages = Math.max(1, Math.ceil(got.length / PER));
        const reopen = !!this.coll;
        this.hideCollection();
        this.collPage = Math.min(pages, Math.max(1, reopen ? this.collPage : 1));
        const ov = uiNode('coll');
        ov.addComponent(UITransform).setContentSize(maskW(), 1280);
        const mask = fillRect(maskW(), 1280, C.mask);
        mask.on(Node.EventType.TOUCH_END, () => { /* 拦截 */ });
        ov.addChild(mask);
        const card = panel(640, 860, C.card, 28);
        ov.addChild(card);
        const t = label('我的单词卡 · ' + got.length + ' 张', 40, C.green, true);
        t.setPosition(0, 380, 0);
        card.addChild(t);
        if (!got.length) {
            const tip = label('配对成功一次 +1 分, 集满 100 分收一张词卡', 26, C.ink2);
            tip.setPosition(0, 120, 0);
            card.addChild(tip);
            const tip2 = label('去关卡里刷词吧!', 26, C.ink2);
            tip2.setPosition(0, 70, 0);
            card.addChild(tip2);
            // v107a 进入空态自动朗读引导(预生成 zh 引导音, 与 /chars/tts 同音色)
            loadAudio(audioZhFile('guide-collect.mp3'), (gc) => {
                if (!gc) return;
                try { gc.playOneShot(1); } catch (e) {
                    try { gc.play(); } catch (e2) { /* 忽略 */ }
                }
            });
        } else {
            const start = (this.collPage - 1) * PER;
            for (let k = 0; k < PER && start + k < got.length; k++) {
                const col = k % 4;
                const row = Math.floor(k / 4);
                const mc = this.makeMiniCard(got[start + k], start + k);
                mc.setPosition(-228 + col * 152, 240 - row * 180, 0);
                card.addChild(mc);
            }
            if (pages > 1) {
                const prev = button(card, 150, 60, '⏪ 上一页', C.btnSoft, C.ink, () => {
                    this.collPage = this.collPage > 1 ? this.collPage - 1 : pages;
                    this.showCollection();
                }, 26);
                prev.setPosition(-220, -280, 0);
                const pg = label('第 ' + this.collPage + '/' + pages + ' 页', 26, C.ink2);
                pg.setPosition(0, -280, 0);
                card.addChild(pg);
                const nx = button(card, 150, 60, '下一页 ⏩', C.btnSoft, C.ink, () => {
                    this.collPage = this.collPage < pages ? this.collPage + 1 : 1;
                    this.showCollection();
                }, 26);
                nx.setPosition(220, -280, 0);
            }
        }
        const close = button(card, 280, 64, '✕ 关闭', C.btnSoft, C.ink,
            () => this.hideCollection(), 28);
        close.setPosition(0, -360, 0);
        this.coll = ov;
        this.root.addChild(ov);
    }

    /** 一张 mini 词卡: 四色轮换描边 + 词大字 + 中文 + ⭐100 收集章 */
    private makeMiniCard(w: FlipWord, idx: number): Node {
        const colors = [C.math, C.en, C.gold, C.green];
        const bg = colors[Math.abs(idx) % 4];
        const n = uiNode('mini');
        n.addComponent(UITransform).setContentSize(136, 150);
        const g = n.addComponent(Graphics);
        g.fillColor = C.card;
        g.roundRect(-68, -75, 136, 150, 14);
        g.fill();
        g.strokeColor = bg;
        g.lineWidth = 4;
        g.roundRect(-68, -75, 136, 150, 14);
        g.stroke();
        // v175 词/义 SHRINK 限宽盒: 长词/长释义绝不出 136 卡面(同新词卡 v175)
        const wd = label(dispWord(w.w), 26, C.ink, true);
        wd.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
        wd.getComponent(UITransform)!.setContentSize(120, 40);
        wd.setPosition(0, 34, 0);
        n.addChild(wd);
        const cn = label(w.cn, 20, C.ink2);
        cn.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
        cn.getComponent(UITransform)!.setContentSize(120, 30);
        cn.setPosition(0, -6, 0);
        n.addChild(cn);
        const star = label('⭐ 100', 20, C.goldDark, true);
        star.setPosition(0, -44, 0);
        n.addChild(star);
        return n;
    }

    // ---- v45 好友排行榜与邀请(2026-12-09 用户要求): 排名=总积分→学过词数
    //  (服务端 mg_flip_score 聚合, 本地 scores 全量上报逐词取最大合并);
    //  邀请=分享卡片 query inv=邀请码, 落地自动建交(幂等+未登录重试链)。

    /** v45 全量上报单词积分: 本地 SCORE_KEY 为真源, 服务端逐词取最大合并
     *  (单调只进不退); 开屏+每关通关各一次, 离线/未登录静默不打扰。 */
    private uploadScores(): void {
        flipScore(this.scores).catch(() => { /* 离线静默 */ });
    }

    /** v45 打开排行榜: 先拉数据再画(失败 Toast, 不开空面板)。
     *  v47: has_nickname=false 时显示「点自己行设置头像昵称」提示+铺原生
     *  UserInfoButton(见 mountProfileBtn)。 */
    private openLeaderboard(): void {
        friendsLeaderboard().then((j: any) => {
            this.lbData = (j && j.list) || [];
            this.meNeedsProfile = !(j && j.has_nickname);
            this.showLeaderboard();
        }).catch(() => Toast.show('排行榜加载失败, 请稍后再试', C.red));
    }

    /** 拆排行榜覆盖层(幂等); 原生用户信息按钮一起拆(它盖在 canvas 上,
     *  留着会挡住整个排行榜区域的触摸) */
    private hideLeaderboard(): void {
        this.destroyProfileBtn();
        if (this.lb) { this.lb.destroy(); this.lb = null; }
    }

    /** v45 好友排行榜覆盖层: 640x820 白卡, 8 行/页 ‹› 翻页(整层重画幂等),
     *  前三 🥇🥈🥉, 自己行金色, 空态引导邀请; 底行 邀请好友+✕ 关闭。 */
    private showLeaderboard(): void {
        const PER = 8;
        const pages = Math.max(1, Math.ceil(this.lbData.length / PER));
        const reopen = !!this.lb;
        this.hideLeaderboard();
        this.lbPage = Math.min(pages, Math.max(1, reopen ? this.lbPage : 1));
        const ov = uiNode('lb');
        ov.addComponent(UITransform).setContentSize(maskW(), 1280);
        const mask = fillRect(maskW(), 1280, C.mask);
        // 空监听让 hit test 命中最顶层遮罩, 下层卡区收不到任何触摸
        mask.on(Node.EventType.TOUCH_END, () => { /* 拦截 */ });
        ov.addChild(mask);
        const card = panel(640, 820, C.card, 28);
        ov.addChild(card);
        const t = label('好友排行榜', 40, C.green, true);
        t.setPosition(0, 340, 0);
        card.addChild(t);
        const head = label('总积分 · 学过词数', 20, C.ink2);
        head.setPosition(0, 286, 0);
        card.addChild(head);
        // v47 未设昵称: 头部下加提示, 行区整体下移一格让出提示位
        if (this.meNeedsProfile) {
            const hint = label('👆 点自己那一行, 设置头像昵称', 24, C.goldDark, true);
            hint.setPosition(0, 252, 0);
            card.addChild(hint);
        }
        const y0 = this.meNeedsProfile ? 220 : 238;
        const start = (this.lbPage - 1) * PER;
        for (let k = 0; k < PER && start + k < this.lbData.length; k++) {
            const row = this.makeLbRow(this.lbData[start + k]);
            row.setPosition(0, y0 - k * 56, 0);
            card.addChild(row);
        }
        if (!this.lbData.length) {
            const tip = label('还没有好友', 28, C.ink2);
            tip.setPosition(0, 120, 0);
            card.addChild(tip);
            const tip2 = label('点「邀请好友」一起闯关吧!', 26, C.ink2);
            tip2.setPosition(0, 70, 0);
            card.addChild(tip2);
        }
        if (pages > 1) {
            const prev = button(card, 150, 56, '⏪ 上一页', C.btnSoft, C.ink, () => {
                this.lbPage = this.lbPage > 1 ? this.lbPage - 1 : pages;
                this.showLeaderboard();
            }, 24);
            prev.setPosition(-220, -296, 0);
            const pg = label('第 ' + this.lbPage + '/' + pages + ' 页', 24, C.ink2);
            pg.setPosition(0, -296, 0);
            card.addChild(pg);
            const nx = button(card, 150, 56, '下一页 ⏩', C.btnSoft, C.ink, () => {
                this.lbPage = this.lbPage < pages ? this.lbPage + 1 : 1;
                this.showLeaderboard();
            }, 24);
            nx.setPosition(220, -296, 0);
        }
        const inv = button(card, 180, 64, '邀请好友', C.green, C.card,
            () => this.inviteShare(), 26);
        inv.setPosition(-210, -368, 0);
        const sy = button(card, 180, 64, '微信同步', C.btnSoft, C.ink,
            () => this.openSync(), 26);
        sy.setPosition(0, -368, 0);
        const close = button(card, 180, 64, '✕ 关闭', C.btnSoft, C.ink,
            () => this.hideLeaderboard(), 26);
        close.setPosition(210, -368, 0);
        this.lb = ov;
        this.root.addChild(ov);
        this.mountProfileBtn();   // v47 未设昵称时铺原生授权按钮在自己行上
    }

    // ---- v156 微信同步登录(2026-12-18): 微信小游戏出码 / App与网页版输码
    //  切到微信同款进度。H5(WKWebView/浏览器)没有 wx.login, 微信开放平台
    //  网站应用又要企业认证, 一次性短码配对是免认证跨端登录唯一路; 合并
    //  语义服务端单调取大(铜钱学识建筑/关卡/词积分逐词/复习排程)。

    /** 打开同步面板(先关排行榜, 避免双层覆盖与原生资料按钮压字) */
    private openSync(): void {
        if (this.lb) this.hideLeaderboard();
        this.showSync();
    }

    /** 拆同步面板(幂等): DOM 输入行一起拆(它悬在 canvas 之上, 留着挡全屏),
     *  轮询定时器必清 */
    private hideSync(): void {
        if (this.qrTimer) { clearInterval(this.qrTimer); this.qrTimer = null; }
        if (this.syncDom) {
            try {
                const p = this.syncDom.parentNode || document.body;
                p.removeChild(this.syncDom);
            } catch (e) { /* 忽略 */ }
            this.syncDom = null;
        }
        if (this.sync) { this.sync.destroy(); this.sync = null; }
    }

    /** v157 微信登录面板 640x640 白卡: 微信端=出码大字+重新取码(给网页端
     *  同步码兜底输); H5 端=微信一键按钮(openlink 非空时)+二维码+轮询状态
     *  (+openlink 为空时底部 DOM 同步码兜底输入行) */
    private showSync(): void {
        this.hideSync();
        this.delArm = false;
        const ov = uiNode('sync');
        ov.addComponent(UITransform).setContentSize(maskW(), 1280);
        const mask = fillRect(maskW(), 1280, C.mask);
        // 空监听让 hit test 命中最顶层遮罩, 下层卡区收不到任何触摸
        mask.on(Node.EventType.TOUCH_END, () => { /* 拦截 */ });
        ov.addChild(mask);
        // v173 卡 640x640→720: 底部腾一行放「注销账号」(App Store 5.1.1(v))
        const card = panel(640, 720, C.card, 28);
        ov.addChild(card);
        const t = label('微信登录', 40, C.green, true);
        t.setPosition(0, 258, 0);
        card.addChild(t);
        if (typeof wx !== 'undefined') {
            const tip = label('手机 App / 电脑网页版打开英语争霸', 26, C.ink);
            tip.setPosition(0, 196, 0);
            card.addChild(tip);
            const tip2 = label('微信登录 → 输入此码(兜底)', 26, C.ink);
            tip2.setPosition(0, 150, 0);
            card.addChild(tip2);
            const cd = label('……', 64, C.goldDark, true);
            cd.setPosition(0, 40, 0);
            card.addChild(cd);
            this.syncCodeLab = cd.getComponent(Label)!;
            const hint = label('10 分钟内有效 · 过期点「重新取码」', 22, C.ink2);
            hint.setPosition(0, -30, 0);
            card.addChild(hint);
            const rf = button(card, 180, 64, '重新取码', C.btnSoft, C.ink,
                () => this.fetchSyncCode(), 26);
            rf.setPosition(-110, -110, 0);
            const close = button(card, 180, 64, '✕ 关闭', C.btnSoft, C.ink,
                () => this.hideSync(), 26);
            close.setPosition(110, -110, 0);
            this.fetchSyncCode();
            const del = button(card, 200, 52, '注销账号', C.btnSoft, C.red,
                () => this.deleteAccount(), 22);
            del.setPosition(0, -320, 0);
        } else {
            const tip = label('登录微信同款进度, 关卡词积分全合并', 24, C.ink);
            tip.setPosition(0, 208, 0);
            card.addChild(tip);
            // 出票先行: ticket+openlink(+码图)齐活再画; 失败降级同步码输入
            qrStart().then((j: any) => {
                if (!this.root || !this.root.isValid) return;
                const ok = j && j.ticket;
                if (!ok) {
                    const st = label('微信登录暂不可用, 请稍后再试', 26, C.red);
                    st.setPosition(0, 60, 0);
                    card.addChild(st);
                    const cl = button(card, 200, 64, '✕ 关闭', C.btnSoft, C.ink,
                        () => this.hideSync(), 26);
                    cl.setPosition(0, -40, 0);
                    return;
                }
                this.qrOpenlink = String(j.openlink || '');
                const qrUrl = String(j.qr_url || '');   // 相对路径: /app/ 同源
                if (this.qrOpenlink) {                  // 直出, App 壳同源反代
                    const one = button(card, 320, 68, '微信一键登录', C.green,
                        C.card, () => {
                            if (this.qrOpenlink) {
                                mgReport('qr_tap', {});
                                location.href = this.qrOpenlink;
                            }
                        }, 28);
                    one.setPosition(0, 150, 0);
                }
                const qn = uiNode('syncqr');
                qn.addComponent(UITransform).setContentSize(240, 240);
                qn.setPosition(0, this.qrOpenlink ? -50 : 20, 0);
                card.addChild(qn);
                this.mountQrSprite(qn, qrUrl);
                const st = label(this.qrOpenlink
                    ? '点击一键登录, 或微信扫码' : '请用微信扫一扫', 24, C.ink2);
                st.setPosition(0, this.qrOpenlink ? -200 : -130, 0);
                card.addChild(st);
                this.qrStatusLab = st;
                const cl = button(card, 200, 64, '✕ 关闭', C.btnSoft, C.ink,
                    () => this.hideSync(), 26);
                cl.setPosition(0, this.qrOpenlink ? -280 : -260, 0);
                const del = button(card, 200, 52, '注销账号', C.btnSoft, C.red,
                    () => this.deleteAccount(), 22);
                del.setPosition(0, -320, 0);
                if (!this.qrOpenlink) {
                    this.mountSyncDom();   // 一键未开放(未正式发布): 同步码兜底
                }
                this.startQrPoll(String(j.ticket));
            }).catch((e: any) => {
                const m = String((e && e.message) || e);
                const st = label(m.indexOf('未配置') >= 0 ? '微信登录未配置'
                    : '网络失败, 请稍后再试', 26, C.red);
                st.setPosition(0, 60, 0);
                card.addChild(st);
                const cl = button(card, 200, 64, '✕ 关闭', C.btnSoft, C.ink,
                    () => this.hideSync(), 26);
                cl.setPosition(0, -40, 0);
            });
        }
        this.sync = ov;
        this.root.addChild(ov);
    }

    /** v157 轮询扫码结果: pending 静默; confirmed 清面板→提示→整页刷新;
     *  expired 停轮询提示重开。2 秒一次, 拆面板即停。 */
    private startQrPoll(ticket: string): void {
        if (this.qrTimer) clearInterval(this.qrTimer);
        this.qrTimer = setInterval(() => {
            qrPoll(ticket).then((j: any) => {
                if (!this.sync || !this.sync.isValid) return;
                if (j && j.status === 'confirmed') {
                    this.hideSync();
                    mgReport('qr_login_ok', {});
                    Toast.show('登录成功, 即将刷新', C.green);
                    setTimeout(() => { location.reload(); }, 800);
                } else if (j && j.status === 'expired') {
                    this.hideSync();
                    Toast.show('二维码已过期, 请重新打开', C.red);
                }
            }).catch(() => { /* 单次失败静默, 下轮再试 */ });
        }, 2000);
    }

    /** v173 注销账号(App Store 5.1.1(v)): 两步确认→POST /account/delete
     *  (服务器 users 行级联清全部个人数据)→清本地存档→整页刷新回游客态。
     *  首次点击只置臂+红 Toast 提示, 再点同钮才真正销号(防误触)。 */
    private deleteAccount(): void {
        if (!this.delArm) {
            this.delArm = true;
            Toast.show('再次点击「注销账号」确认, 将永久删除进度且不可恢复', C.red);
            return;
        }
        this.delArm = false;
        authReq('POST', '/mgapi/account/delete', {confirm: true}).then(() => {
            mgReport('account_deleted', {});
            try {
                const wxa: any = typeof wx !== 'undefined' ? wx : null;
                if (wxa && wxa.clearStorageSync) wxa.clearStorageSync();
                else localStorage.clear();
            } catch (e) { /* 清理失败不影响销号 */ }
            this.hideSync();
            Toast.show('账号已注销', C.green);
            setTimeout(() => { location.reload(); }, 800);
        }).catch((e: any) => {
            Toast.show(String((e && e.message) || e || '注销失败'), C.red);
        });
    }

    /** v157 二维码渲染: 240x240 Sprite(占位圆角底), H5 走 nativeImageLoad
     *  (v154 WebKit 直载链), 加载失败占位不动 */
    private mountQrSprite(qn: Node, url: string): void {
        const ph = uiNode('qrph');
        ph.addComponent(UITransform).setContentSize(240, 240);
        qn.addChild(ph);
        const pg = ph.addComponent(Graphics);
        pg.fillColor = C.band;
        pg.roundRect(-120, -120, 240, 240, 12);
        pg.fill();
        ph.addChild(label('生成中…', 22, C.ink2));
        const imgN = uiNode('qrimg');
        imgN.addComponent(UITransform).setContentSize(240, 240);
        qn.addChild(imgN);
        const asp = imgN.addComponent(Sprite);
        asp.sizeMode = Sprite.SizeMode.CUSTOM;
        nativeImageLoad(url, (img: any) => {
            if (!imgN.isValid) return;
            if (!img) { return; }
            try {
                const tex = new Texture2D();
                tex.image = img;
                const sf = new SpriteFrame();
                sf.texture = tex;
                ph.destroy();
                asp.spriteFrame = sf;
            } catch (e) { /* 占位保留 */ }
        });
    }

    /** 微信端取码: 码位先显「……」, 成功换真码, 失败显提示并埋点 */
    private fetchSyncCode(): void {
        const lab = this.syncCodeLab;
        if (!lab || !lab.node || !lab.node.isValid) return;
        lab.string = '……';
        syncCode().then((j: any) => {
            if (lab.node && lab.node.isValid) {
                lab.string = String(j && j.code) || '……';
            }
        }).catch((e: any) => {
            if (lab.node && lab.node.isValid) {
                lab.string = '取码失败';
            }
            mgReport('sync_code_fail',
                {msg: String((e && e.message) || e).slice(0, 120)});
        });
    }

    /** H5 端 DOM 输入行(一键登录未开放时的同步码兜底): Cocos 无输入框
     *  先例, web/WKWebView 环境用原生 input 最稳; 钉屏幕中下方(卡面底部,
     *  避开二维码区), 横竖屏旋转都落卡内。核销成功拆面板后整页刷新。 */
    private mountSyncDom(): void {
        if (typeof document === 'undefined') return;
        const doc: any = document;
        const wrap = doc.createElement('div');
        wrap.style.cssText = 'position:fixed;left:50%;top:calc(50% + 190px);'
            + 'transform:translate(-50%,-50%);display:flex;gap:10px;'
            + 'align-items:center;z-index:99999;';
        const lab = doc.createElement('span');
        lab.textContent = '或输同步码:';
        lab.style.cssText = 'font-size:16px;color:#555;';
        const inp = doc.createElement('input');
        inp.placeholder = '同步码';
        inp.maxLength = 8;
        inp.style.cssText = 'width:170px;padding:10px 12px;font-size:18px;'
            + 'text-transform:uppercase;letter-spacing:2px;'
            + 'border:2px solid #2e7d32;border-radius:10px;outline:none;';
        const btn = doc.createElement('button');
        btn.textContent = '同步';
        btn.style.cssText = 'padding:10px 18px;font-size:18px;border:none;'
            + 'border-radius:10px;background:#2e7d32;color:#fff;';
        btn.onclick = () => {
            const code = String(inp.value || '').trim().toUpperCase();
            if (!code) return;
            btn.disabled = true;
            btn.textContent = '同步中…';
            syncRedeem(code).then(() => {
                mgReport('sync_redeem_ok', {});
                Toast.show('同步成功, 即将刷新', C.green);
                this.hideSync();
                setTimeout(() => { location.reload(); }, 900);
            }).catch((e: any) => {
                btn.disabled = false;
                btn.textContent = '同步登录';
                const m = String((e && e.message) || e);
                mgReport('sync_redeem_fail', {msg: m.slice(0, 120)});
                Toast.show(m.indexOf('无效') >= 0 ? '同步码无效或已过期'
                    : '同步失败, 请稍后再试', C.red);
            });
        };
        wrap.appendChild(lab);
        wrap.appendChild(inp);
        wrap.appendChild(btn);
        doc.body.appendChild(wrap);
        this.syncDom = wrap;
    }

    /** 一行排行: 底板 + 名次(前三奖牌色) + 圆形头像 + 昵称(自己金色)
     *  + 积分·词数(v47 加头像, 用户「Id看不出来是谁」) */
    private makeLbRow(r: any): Node {
        const rank = (r && typeof r.rank === 'number' && r.rank > 0)
            ? r.rank : 0;
        const name = String((r && r.name) || '?');
        const pts = (r && typeof r.points === 'number') ? r.points : 0;
        const wrd = (r && typeof r.words === 'number') ? r.words : 0;
        const isMe = !!(r && r.is_me);
        const medals = ['🥇', '🥈', '🥉'];
        const rn = uiNode('lbrow');
        rn.addComponent(UITransform).setContentSize(560, 48);
        const g = rn.addComponent(Graphics);
        g.fillColor = C.band;
        g.roundRect(-280, -24, 560, 48, 10);
        g.fill();
        const rk = label(rank >= 1 && rank <= 3 ? medals[rank - 1]
            : String(rank || '-'), 24,
            rank === 1 ? C.goldDark : C.ink2, true);
        rk.setPosition(-262, 0, 0);
        rn.addChild(rk);
        // v47 圆形头像 40x40: 先画占位圆+昵称首字, 远程头像到了异步换图
        const avN = uiNode('lbav');
        avN.addComponent(UITransform).setContentSize(40, 40);
        avN.setPosition(-214, 0, 0);
        rn.addChild(avN);
        const phN = uiNode('lbavph');
        phN.addComponent(UITransform).setContentSize(40, 40);
        avN.addChild(phN);
        const phg = phN.addComponent(Graphics);
        phg.fillColor = C.btnSoft;
        phg.circle(0, 0, 20);
        phg.fill();
        phN.addChild(label(name.charAt(0) || '?', 18, C.ink2));
        const imgN = uiNode('lbavimg');
        imgN.addComponent(UITransform).setContentSize(40, 40);
        avN.addChild(imgN);
        const asp = imgN.addComponent(Sprite);
        asp.sizeMode = Sprite.SizeMode.CUSTOM;
        const avUrl = (r && r.avatar) || '';
        if (avUrl) this.loadLbAvatar(phN, imgN, asp, avUrl);
        const short = name.length > 8 ? name.slice(0, 8) + '…' : name;
        const nm = label(short, 22, isMe ? C.goldDark : C.ink, true);
        nm.getComponent(UITransform)!.anchorX = 0;
        nm.setPosition(-188, 0, 0);
        rn.addChild(nm);
        const st = label(pts + '分·' + wrd + '词', 20,
            isMe ? C.goldDark : C.ink2);
        st.getComponent(UITransform)!.anchorX = 1;
        st.setPosition(268, 0, 0);
        rn.addChild(st);
        return rn;
    }

    /** v47 榜单头像装载: wx.createImage 直载微信头像 URL(不校验合法域名)
     *  →avCache 按 URL 缓存; 浏览器预览走 loadRemote。加载成功异步换图拆占位,
     *  失败/榜单已关(imgN 失效)保留占位圆。 */
    private loadLbAvatar(phN: Node, imgN: Node, sp: Sprite, url: string): void {
        const cached = this.avCache[url];
        if (cached) {
            phN.destroy();
            sp.spriteFrame = cached;
            return;
        }
        const okf = (ia: any) => {
            try {
                const tex = new Texture2D();
                tex.image = ia;
                const sf = new SpriteFrame();
                sf.texture = tex;
                this.avCache[url] = sf;
                if (!imgN.isValid || !this.lb || !this.lb.isValid) return;
                phN.destroy();
                sp.spriteFrame = sf;
            } catch (e) { /* 占位保留 */ }
        };
        const wxapi: any = typeof wx !== 'undefined' ? wx : null;
        if (wxapi && wxapi.createImage) {
            const img = wxapi.createImage();
            img.onload = () => {
                if (img.width && img.height) okf(img);
            };
            img.onerror = () => { /* 占位保留 */ };
            img.src = url;
            return;
        }
        // v153 浏览器/WKWebView: 原生 Image 直载(loadRemote WebKit 0 尺寸坑)
        nativeImageLoad(url, (img: any) => {
            if (img) okf(img);
        });
    }

    /** v47 原生用户信息按钮(铺在榜单自己行上): 微信规定昵称头像必须走
     *  wx.createUserInfoButton 授权获取。style 用屏幕 px 绝对坐标, 从设计
     *  坐标换算: X=vw/2 + x·fitS·(vh/1280), Y=vh/2 - y·fitS·(vh/1280)
     *  (FIXED_HEIGHT 设计高 1280 恒定, px_scale=vh/1280; fitS=root 缩放)。
     *  点按首次弹微信授权弹窗, 同意后 res.userInfo{nickName, avatarUrl}
     *  →POST /mgapi/profile→拉新重画。
     *  v48(用户「点自己那行没反应」): 失败不再静默——授权拒绝会被微信缓存
     *  (之后点按直接 auth deny 无弹窗, v47 静默 return 就是「没反应」的
     *  根因), deny 时 Toast 指引并直接拉起 wx.openSetting(设置里打开
     *  「用户信息」); 其余失败 Toast 可重试; 创建包 try/catch; 全程
     *  mglog('uib') 埋点(mounted 带坐标, fail 带 errMsg), 真机问题下次
     *  直接在服务器日志定位。 */
    private mountProfileBtn(): void {
        this.destroyProfileBtn();
        if (!this.meNeedsProfile || !this.lb || !this.lb.isValid) return;
        // v143 手机旋转横屏态不挂原生按钮: 设计→屏幕 px 换算不含旋转
        // 变换, 铺上去位置必错(mglog uib skip:rotated 留痕)
        if (this.rotCur) {
            mgReport('uib', {skip: 'rotated'});
            return;
        }
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        if (!wxx || !wxx.createUserInfoButton || !wxx.getSystemInfoSync) {
            mgReport('uib', {skip: 'no api'});
            return;
        }
        const PER = 8;
        const y0 = this.meNeedsProfile ? 220 : 238;
        const start = (this.lbPage - 1) * PER;
        let yRow: number | null = null;
        for (let k = 0; k < PER && start + k < this.lbData.length; k++) {
            if (this.lbData[start + k] && this.lbData[start + k].is_me) {
                yRow = y0 - k * 56;
                break;
            }
        }
        if (yRow === null) return;   // 自己行不在当前页: 翻页重画时再铺
        const si = wxx.getSystemInfoSync();
        const vw = si.windowWidth || 375;
        const vh = si.windowHeight || 667;
        const kpx = vh / 1280;
        const fs = (this.root && this.root.scale) ? this.root.scale.x : 1;
        const rowW = Math.round(560 * fs * kpx);
        const rowH = Math.round(48 * fs * kpx);
        const left = Math.round(vw / 2 - rowW / 2);
        const top = Math.round(vh / 2 - yRow * fs * kpx - rowH / 2);
        try {
            this.lbUib = wxx.createUserInfoButton({
                type: 'text', text: ' ',
                style: {
                    left: left, top: top, width: rowW, height: rowH,
                    backgroundColor: '#00000000', color: '#00000000',
                    textAlign: 'center', fontSize: 12, lineHeight: rowH,
                },
            });
        } catch (e: any) {
            mgReport('uib', {err: String((e && (e.message || e)) || e).slice(0, 80)});
            Toast.show('授权组件创建失败, 请重启小游戏再试', C.red);
            return;
        }
        mgReport('uib', {mounted: 1, left: left, top: top, w: rowW, h: rowH});
        this.lbUib.onTap((res: any) => {
            const ui = res && res.userInfo;
            if (!ui || !ui.nickName) {
                // v48 失败分诊: 拒绝会缓存(无弹窗直接 deny), 指引去设置重开
                const em = String((res && res.errMsg) || 'unknown');
                mgReport('uib', {fail: em.slice(0, 80)});
                if (em.indexOf('privacy') !== -1) {
                    // v49: 平台未配置《用户隐私保护指引》, 微信禁止获取
                    // 用户信息(管理员在 mp.weixin.qq.com 设置-服务内容
                    // 声明里勾选「用户信息」提交审核, 生效后无需发新版)
                    Toast.show('小游戏后台未配置用户隐私保护指引, 需管理员在微信公众平台配置后才能获取头像昵称', C.red);
                } else if (em.indexOf('deny') !== -1) {
                    Toast.show('曾拒绝授权, 已打开设置, 请开启「用户信息」后再点自己那行', C.goldDark);
                    try { wxx.openSetting({}); } catch (e2) { /* 忽略 */ }
                } else {
                    Toast.show('未完成授权, 可再点一次自己那行', C.goldDark);
                }
                return;
            }
            const nick = String(ui.nickName).slice(0, 24);
            const av = String(ui.avatarUrl || '');
            saveProfile(nick, av).then(() => {
                mgReport('profile', {ok: true, len: nick.length});
                this.openLeaderboard();   // has_nickname 翻真, 重画显昵称头像
            }).catch(() => {
                mgReport('uib', {save: 'fail'});
                Toast.show('保存失败, 可再点一次自己那行', C.red);
            });
        });
    }

    /** 拆原生用户信息按钮(幂等) */
    private destroyProfileBtn(): void {
        if (this.lbUib) {
            try { this.lbUib.destroy(); } catch (e) { /* 忽略 */ }
            this.lbUib = null;
        }
    }

    /** 我的邀请码(缓存; 无则服务端生成一枚, 终身不变) */
    private myInvCode(): Promise<string> {
        if (this.invCode) return Promise.resolve(this.invCode);
        return myInvite().then((j: any) => {
            this.invCode = (j && j.invite_code) || '';
            if (!this.invCode) throw new Error('no invite code');
            return this.invCode;
        });
    }

    /** v45 邀请好友: 微信分享卡片(标题+query inv=我的邀请码);
     *  对方打开小游戏即自动建交(见 handleInviteQuery)。 */
    private inviteShare(): void {
        const wxx: any = typeof wx !== 'undefined' ? wx : null;
        if (!wxx || !wxx.shareAppMessage) {
            Toast.show('在微信里才能分享邀请哦', C.goldDark);
            return;
        }
        this.myInvCode().then((code) => {
            wxx.shareAppMessage({
                title: '一起来「英语争霸」闯关学单词吧!',
                query: 'inv=' + code,
            });
        }).catch(() => Toast.show('邀请码获取失败', C.red));
    }

    /** v45 分享落地(query.inv)处理: 幂等建交; 未登录(游客注册未完成)时
     *  friendsAdd 会 401, 8 秒后重试最多 3 次——覆盖「新玩家点分享卡片
     *  首次进游戏」的登录竞速窗口; 同一码只弹一次成功 Toast。 */
    private handleInviteQuery(q: any): void {
        const inv = q && typeof q.inv === 'string'
            ? q.inv.trim().toUpperCase() : '';
        if (!inv || inv === this.invDone) return;
        if (inv !== this.invPending) { this.invPending = inv; this.invTried = 0; }
        this.tryAddInv();
    }

    private tryAddInv(): void {
        const inv = this.invPending;
        if (!inv || this.invTried >= 3) return;
        this.invTried += 1;
        friendsAdd(inv).then((j: any) => {
            if (this.invPending !== inv) return;
            this.invDone = inv;
            this.invPending = '';
            const f = j && j.friend;
            if (f && f.name) {
                Toast.show('已和 ' + f.name + ' 成为好友', C.green);
                mgReport('invite', {ok: true, friend: f.id});
            }
        }).catch((e: any) => {
            mgReport('invite', {fail: String((e && (e.message || e)) || e).slice(0, 80),
                inv: inv.slice(0, 8)});
            setTimeout(() => {
                if (this.invPending === inv && this.root && this.root.isValid) {
                    this.tryAddInv();
                }
            }, 8000);
        });
    }

    // ---- v157 微信扫码/一键登录落地(2026-12-18): 网页出票后用户被微信
    // 拉起进小游戏(扫码 scene=L<ticket> 或 URL Scheme query lt=<ticket>),
    // 这里自动确认——幂等(重复确认服务端 ok), 未登录时 afterLogin 门后
    // 重试 ≤3 次(与邀请建交同款竞速窗口)。

    /** 扫码登录落地解析(query.scene=L<ticket> / query.lt=<ticket>) */
    private handleQrLoginQuery(q: any): void {
        let t = '';
        try {
            const sc = (q && typeof q.scene === 'string')
                ? decodeURIComponent(q.scene) : '';
            if (sc.length > 1 && sc.charAt(0) === 'L'
                && /^[A-Za-z0-9]{6,12}$/.test(sc.slice(1))) {
                t = sc.slice(1).toUpperCase();
            } else if (q && typeof q.lt === 'string'
                       && /^[A-Za-z0-9]{6,12}$/.test(q.lt)) {
                t = q.lt.toUpperCase();
            }
        } catch (e) { t = ''; }
        if (!t || t === this.qrDone) return;
        if (t !== this.qrPending) { this.qrPending = t; this.qrTried = 0; }
        this.tryConfirmQr();
    }

    private tryConfirmQr(): void {
        const t = this.qrPending;
        if (!t || this.qrTried >= 3) return;
        this.qrTried += 1;
        afterLogin().then(() => {
            qrConfirm(t).then(() => {
                if (this.qrPending !== t) return;
                this.qrDone = t;
                this.qrPending = '';
                Toast.show('已确认网页登录', C.green);
                mgReport('qr_confirm', {ok: true, ticket: t.slice(0, 4)});
            }).catch((e: any) => {
                mgReport('qr_confirm', {fail: String((e && (e.message || e)) || e)
                    .slice(0, 80)});
                setTimeout(() => {
                    if (this.qrPending === t && this.root && this.root.isValid) {
                        this.tryConfirmQr();
                    }
                }, 4000);
            });
        });
    }

    // ---- v33 关前新词卡(2026-12-07 用户要求): 每关发卡后先全屏覆盖展示
    //  本关新词(插画+拼写+中文含义), 自动连播 英音→中文朗读, 点「开始本关」
    //  才放行——避免小朋友不认识字不知道词义。iOS 开机首关无手势自动播可能
    //  被系统静默丢弃, 「🔊 再听一遍」按钮手势内重播兜底; advance 进来的关
    //  有点击手势必有声。中文朗读走服务器 edge-tts 预生成 cn-<art>.mp3
    //  (mgapi.audioUrlZh, 与 uk 真人发音同一条 atlas 白名单链), 失败静默——
    //  卡面中文大字始终可见, 不卡流程。
    //  v44: 「开始本关」听完中文解释(中文朗读播完)才放行, 防没读完就开始。

    /** 拆覆盖层: 代际 +1 让未决的读音回统统作废, 节点整个销毁 */
    private hideNewWordCard(): void {
        this.nwSeq += 1;
        if (this.nwGoTimer !== null) { clearTimeout(this.nwGoTimer); this.nwGoTimer = null; }
        if (this.overlay) { this.overlay.destroy(); this.overlay = null; }
    }

    /** 连播 英音(分包本地优先→远端兜底)→1.2s 后中文含义; nwSeq 代际守卫
     *  防关卡连切/重入时旧 setTimeout 把上一关的读音串进新卡。
     *  v44 gate=true(首播)时中文朗读开播即挂解锁钟, 播完放行「开始本关」。
     *  「再听一遍」走 gate=false 不重锁——用户主动重听不应把按钮再锁回去。 */
    private playNwAudio(w: FlipWord, gate = false): void {
        const seq = this.nwSeq;
        const shoot = (c: AudioClip | null) => {
            if (!c) return;
            try { c.playOneShot(1); } catch (e) {
                try { c.play(); } catch (e2) { /* 忽略 */ }
            }
        };
        const remote = (cb: (c: AudioClip | null) => void) =>
            loadAudio(audioUrl(w.au), (rc) => cb(rc));
        const local = (cb: (c: AudioClip | null) => void) => {
            getCards((bundle: any) => {
                if (bundle) {
                    bundle.load('wordaudio/' + w.au.replace(/\.mp3$/i, ''),
                        AudioClip, (err: Error | null, clip: any) => {
                            if (!err && clip) { cb(clip as AudioClip); return; }
                            remote(cb);
                        });
                    return;
                }
                remote(cb);
            });
        };
        local((c) => {
            if (seq !== this.nwSeq || !this.overlay) return;
            shoot(c);
            // 中文含义中文朗读: 失败(null)静默, 卡面中文大字始终可见
            setTimeout(() => {
                if (seq !== this.nwSeq || !this.overlay) return;
                loadAudio(audioUrlZh(w.art), (zc) => {
                    if (seq !== this.nwSeq) return;
                    shoot(zc);
                    if (gate) this.armNwUnlock(zc);   // v44 首播才挂解锁钟
                });
            }, 1200);
        });
    }

    /** v44 中文朗读播完解锁「开始本关」: 按 clip 时长+400ms 余量定时(定时起点=
     *  中文朗读开播那一刻); 时长拿不到(动态加载 duration=0 的平台差异)或音频
     *  加载失败(null)兜底 2500ms——卡面中文大字始终可见, 绝不永久锁死流程。 */
    private armNwUnlock(zc: AudioClip | null): void {
        let ms = 2500;
        if (zc && zc.isValid) {
            const d = zc.getDuration();
            if (d && d > 0.2) ms = Math.round(d * 1000) + 400;
        }
        if (this.nwGoTimer !== null) clearTimeout(this.nwGoTimer);
        this.nwGoTimer = setTimeout(() => {
            this.nwGoTimer = null;
            this.releaseNwGo();
        }, ms);
    }

    /** v44 放行: 灰锁钮重绘绿底 + 文案换「开始本关 ▶」白字 + 脉冲提示可点 */
    private releaseNwGo(): void {
        if (this.nwGoReady || !this.overlay) return;
        this.nwGoReady = true;
        if (this.nwGo && this.nwGo.isValid) {
            const g = this.nwGo.getComponent(Graphics);
            if (g) drawButtonShape(g, 250, 76, C.green);
            pulse(this.nwGo);
        }
        if (this.nwGoLab && this.nwGoLab.isValid) {
            this.nwGoLab.string = '开始本关 ▷';
            this.nwGoLab.color = C.card;
        }
    }

    /** 全屏覆盖层: 遮罩吞触摸 + 560x800 白卡(标题/插画/单词/中文/双按钮) */
    private showNewWordCard(w: FlipWord): void {
        this.hideNewWordCard();
        this.nwGoReady = false;   // v44 每次展示重置: 重新听完才放行
        const ov = uiNode('nwcard');
        ov.addComponent(UITransform).setContentSize(maskW(), 1280);
        const mask = fillRect(maskW(), 1280, C.mask);
        // 空监听让 hit test 命中最顶层遮罩, 下层卡区收不到任何触摸
        mask.on(Node.EventType.TOUCH_END, () => { /* 拦截 */ });
        ov.addChild(mask);
        const card = panel(560, 800, C.card, 28);
        ov.addChild(card);
        const t = label('本关新词', 42, C.green, true);
        t.setPosition(0, 350, 0);
        card.addChild(t);
        // 插画: 容器 300x300(y=150); v57 占位圆不再先画(黄圆闪一下再出图
        // 的 bug), 加载期留白, loadNwArt 三级链全败才画占位
        const artN = uiNode('nwart');
        artN.addComponent(UITransform).setContentSize(300, 300);
        artN.setPosition(0, 150, 0);
        card.addChild(artN);
        const phN = uiNode('nwph');
        phN.addComponent(UITransform).setContentSize(300, 300);
        artN.addChild(phN);
        phN.addComponent(Graphics);
        const imgN = uiNode('nwimg');
        imgN.addComponent(UITransform).setContentSize(300, 300);
        artN.addChild(imgN);
        const sp = imgN.addComponent(Sprite);
        this.loadNwArt(phN, imgN, sp, w.art);
        const fs = w.w.length >= 6 ? 72 : 96;      // 长词缩号防溢出 560 宽
        const wl = label(dispWord(w.w), fs, C.en, true);
        // v175 SHRINK 限宽盒兜底(1674 关 association football 等词组 21~32
        // 字符按旧规则 72px 直出卡外, 全库 715 词实证; 手法同 FlipCard v50):
        // 盒高 1.5 倍字号防 g/y 下伸部裁切, 任何词长绝不出卡
        wl.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
        wl.getComponent(UITransform)!.setContentSize(500, Math.round(fs * 1.5));
        wl.setPosition(0, -60, 0);
        card.addChild(wl);
        const cfs = w.cn.length > 10 ? 36 : 44;    // 长释义缩号
        const cl = label(w.cn, cfs, C.ink, true);
        cl.getComponent(Label)!.overflow = Label.Overflow.SHRINK;
        cl.getComponent(UITransform)!.setContentSize(500, Math.round(cfs * 1.5));
        cl.setPosition(0, -170, 0);
        card.addChild(cl);
        const re = button(card, 250, 76, '再听一遍', C.btnSoft, C.ink,
            () => this.playNwAudio(w), 30);
        re.setPosition(-135, -310, 0);
        // v153 喇叭图标: Unicode 喇叭只有 U+1F50X 纯 emoji 码位(平台强制配色
        // 染不了主题色, v147 实证), Graphics 矢量喇叭 C.ink 墨色双端一致
        const spk = uiNode('nwspk');
        spk.addComponent(UITransform).setContentSize(28, 28);
        const sg = spk.addComponent(Graphics);
        sg.strokeColor = C.ink;
        sg.fillColor = C.ink;
        sg.lineWidth = 2.5;
        sg.moveTo(-13, -5);
        sg.lineTo(-7, -5);
        sg.lineTo(-1, -11);
        sg.lineTo(-1, 11);
        sg.lineTo(-7, 5);
        sg.lineTo(-13, 5);
        sg.close();
        sg.fill();
        sg.arc(0, 0, 5, -0.9, 0.9, false);
        sg.stroke();
        sg.arc(0, 0, 9, -0.9, 0.9, false);
        sg.stroke();
        spk.setPosition(-68, 0);
        re.addChild(spk);
        re.children[0].setPosition(16, 0);   // 文字右移让位喇叭(视觉组居中)
        this.nwReplay = re;   // v128 键盘 1 直达(秘密快捷键, 界面零提示)
        // v44(用户要求「读完中文解释才能点击开始」): 先灰锁「听完再开始」,
        // 中文朗读播完(releaseNwGo)才重绘绿底换字放行; 未解锁点按不进关
        // 只 Toast 提示。再听一遍按钮不重锁(见 playNwAudio gate 注释)。
        const go = button(card, 250, 76, '听完再开始', C.btnSoft, C.ink2,
            () => {
                if (!this.nwGoReady) {
                    Toast.show('先听完中文解释哦', C.goldDark);
                    return;
                }
                this.hideNewWordCard();
            }, 30);
        go.setPosition(135, -310, 0);
        this.nwGo = go;
        this.nwGoLab = go.children[0] ? go.children[0].getComponent(Label) : null;
        this.overlay = ov;
        this.root.addChild(ov);
        this.playNwAudio(w, true);   // v44 首播: 中文朗读播完解锁开始按钮
    }

    /** 新词卡插画(v61 本地优先): ①cards 分包 flipart 立即上屏(离线零等待,
     *  永不空窗) ②网络图(磁盘缓存优先, 384 缩图)到手后热替换为服务器最新
     *  配图(/sight 换图跟随语义不变) ③两路全败才画金色占位圆。
     *  历史: v57 前 金色占位圆先画图后到=黄圈闪现 bug; v58 改整页等图
     *  (快速闯关时预下载未完=进关等待); v61 本地先上屏彻底消灭等待。 */
    private loadNwArt(phN: Node, imgN: Node, sp: Sprite, art: string): void {
        const BOX = 300;
        const drawPh = () => {
            if (!phN.isValid || !this.overlay) return;
            const phg = phN.getComponent(Graphics);
            if (!phg) return;
            phg.fillColor = C.gold;
            phg.circle(0, 0, 120);
            phg.fill();
        };
        const ok = (iw: number, ih: number, sf: SpriteFrame) => {
            if (!imgN.isValid || !this.overlay) return;   // 关已切走: 别碰已毁节点
            if (phN.isValid) phN.destroy();
            sp.spriteFrame = sf;
            const s = Math.min(BOX / iw, BOX / ih);
            imgN.getComponent(UITransform)!.setContentSize(
                Math.round(iw * s), Math.round(ih * s));
        };
        let haveNet = false;   // 网络图已定: 迟到的 flipart 回调不得覆盖
        getCards((bundle: any) => {
            if (!bundle || haveNet || !imgN.isValid) return;
            bundle.load('flipart/' + art + '/spriteFrame', SpriteFrame,
                (err: Error | null, sf: any) => {
                    if (!err && sf && !haveNet && imgN.isValid) {
                        ok(sf.width || BOX, sf.height || BOX,
                           sf as SpriteFrame);
                    } else if (err && !haveNet) {
                        drawPh();   // 分包也没有: 先占位, 网络到了 ok 会替换
                    }
                });
        });
        const wxapi: any = typeof wx !== 'undefined' ? wx : null;
        if (wxapi && wxapi.createImage) {
            cachedImageSrc(art, 384, (src) => {
                if (!imgN.isValid) return;
                const img = wxapi.createImage();
                const timer = setTimeout(() => { /* 网络慢: 留 flipart */ }, 12000);
                img.onload = () => {
                    clearTimeout(timer);
                    try {
                        if (!img.width || !img.height) return;
                        haveNet = true;
                        const ia = new ImageAsset(img);
                        const tex = new Texture2D();
                        tex.image = ia;
                        const sf = new SpriteFrame();
                        sf.texture = tex;
                        ok(img.width, img.height, sf);
                    } catch (e) { /* 留 flipart/占位 */ }
                };
                img.onerror = () => clearTimeout(timer);
                img.src = src;
            });
            return;
        }
        // v153 浏览器/WKWebView: 原生 Image 直载(loadRemote WebKit 0 尺寸坑)
        nativeImageLoad(sightImgUrl(art, 384), (img: any) => {
            if (!img) return;   // 留 flipart/占位
            try {
                haveNet = true;
                const tex = new Texture2D();
                tex.image = new ImageAsset(img);
                const sf = new SpriteFrame();
                sf.texture = tex;
                ok(img.width, img.height, sf);
            } catch (e) { /* 留 flipart/占位 */ }
        });
    }

    // ---- v65 过关专属鼓励卡(2026-12-09 用户定稿, 方案飞书
    //  UOc5dLBZ7ob7nlxIabicou3Bnlc): 过关弹全屏卡——英文专属句大字+中文翻译,
    //  自动连播 英→中(服务器 edge-tts 预生成 enc/enczh-<art>.mp3, atlas enc
    //  变体直链, 进关已预取); 「下一关 ▶」听完解锁(v44 同款: clip 时长+400ms,
    //  兜底 2500ms 绝不锁死), 🔊 再听一遍不重锁, 再玩一次即时重开; 第 220 关
    //  无下一关只留再玩一次居中。句子文本内联词表(FlipWord.enc/enc_cn),
    //  过关瞬间零网络请求。构建异常由 onFront 的 try/catch 兜底回旧版夸奖。

    /** 拆鼓励卡(幂等): 代际+1 作废未决读音回调, 节点整个销毁 */
    private hideEncourageCard(): void {
        this.encSeq += 1;
        if (this.encGoTimer !== null) { clearTimeout(this.encGoTimer); this.encGoTimer = null; }
        if (this.encOv) { this.encOv.destroy(); this.encOv = null; }
        this.encGo = null;
        this.encGoLab = null;
        this.encGoReady = false;
    }

    /** 连播 英句→1.4s→中文翻译; encSeq 代际守卫防拆卡后旧回调串音。
     *  gate=true(首播)时中文开播即挂解锁钟, 播完放行「下一关」;
     *  「再听一遍」走 gate=false 不重锁(用户主动重听不应锁回)。 */
    private playEncAudio(w: FlipWord, gate = false): void {
        const seq = this.encSeq;
        const shoot = (c: AudioClip | null) => {
            if (!c) return;
            try { c.playOneShot(1); } catch (e) {
                try { c.play(); } catch (e2) { /* 忽略 */ }
            }
        };
        loadAudio(encUrl(w.art), (c) => {
            if (seq !== this.encSeq || !this.encOv) return;
            shoot(c);
            setTimeout(() => {
                if (seq !== this.encSeq || !this.encOv) return;
                loadAudio(encZhUrl(w.art), (zc) => {
                    if (seq !== this.encSeq) return;
                    shoot(zc);
                    if (gate) this.armEncUnlock(zc);
                });
            }, 1400);
        });
    }

    /** v65 中文翻译播完解锁「下一关」: clip 时长+400ms 余量(定时起点=中文
     *  开播那一刻); 时长不可得(动态加载 duration=0)或音频加载失败(null)
     *  兜底 2500ms——卡面文字始终可见, 绝不永久锁死流程。 */
    private armEncUnlock(zc: AudioClip | null): void {
        let ms = 2500;
        if (zc && zc.isValid) {
            const d = zc.getDuration();
            if (d && d > 0.2) ms = Math.round(d * 1000) + 400;
        }
        if (this.encGoTimer !== null) clearTimeout(this.encGoTimer);
        this.encGoTimer = setTimeout(() => {
            this.encGoTimer = null;
            this.releaseEncGo();
        }, ms);
    }

    /** v65 放行: 灰锁钮重绘绿底 + 文案换「下一关 ▶」白字 + 脉冲提示可点
     *  (v69 重绘尺寸同步 250x76, 与 releaseNwGo 同规格) */
    private releaseEncGo(): void {
        if (this.encGoReady || !this.encOv) return;
        this.encGoReady = true;
        if (this.encGo && this.encGo.isValid) {
            const g = this.encGo.getComponent(Graphics);
            if (g) drawButtonShape(g, 250, 76, C.green);
            pulse(this.encGo);
        }
        if (this.encGoLab && this.encGoLab.isValid) {
            this.encGoLab.string = '玩下一关 ▷';
            this.encGoLab.color = C.card;
        }
    }

    /** 全屏鼓励卡: 遮罩吞触摸 + 600x760 白卡(标题/英句/中文+🔊重播/新词行/两钮)。
     *  v70 按钮区只有「🔁 再玩一次 | 听完再走(解锁换「玩下一关 ⏩」→ advance
     *  进下关)」两钮, ±135 y=-310 与关前新词卡完全同几何; 重播=中文解释行
     *  右侧 🔊 图标(不重锁); 末关无下一关: 只留 🔁 再玩一次居中。
     *  卡弹出成功时底部横幅双钮隐藏(v70), 页面只留一套按钮。 */
    /** 全屏过关页(v105 定稿, v119 加高 840): 暖棕低透明遮罩透出游戏板 + 600x840 白卡
     *  (回归原版鼓励卡构图: 🏆/绿标题/英句(SHRINK)/中文+🔊重播(v72 贴合)/
     *  词汇金行 ✨词 义·… 点词发词音/点义发翻译音/双钮 解锁门 v70 原样)。
     *  v98~v104 的副标题/统计条/词卡行按用户要求全部移除。
     *  v117(2026-12-12): 用户「过关卡本关闯关词有时候比较长会超出页面」
     *  ——词汇金行单行排布, 词窗 6 词时实宽 ~1400px 远超 600 卡面/720 屏;
     *  改按 540 上限以「词 义·」词对为单位折行、每行居中(单行保持 y=-42
     *  原构图, 行尾悬空「·」不渲染), 估宽 >1100 再降 20px 字号; 顺给中文
     *  译文行补 540 限盒 SHRINK 同款防溢出。MG_VER 116→117。
     *  v119(2026-12-13): 用户「鼓励句子英文、翻译以及下面的闯关词有上下
     *  挨着很近的情况」——英句盒(520x130@y118)与译文盒(540x84@y28)边缘
     *  重叠 17px, 多行金行首行 y=-14 恰好贴死译文盒底, 下延还撞得分行
     *  (y=-100)与 ⚔(y=-165); 卡加高 760→840(中心 y 20→-10), 中段整排
     *  拉开: 英句 520x120@146/译文 540x70@30/金行单行 -44 多行 -38 起
     *  步进 -44/得分行 -190/⚔ -262/双钮 -335(金币 coinFly 终点同步
     *  -200), 盒边间隙全部 ≥15px。MG_VER 118→119。
     *  v120(2026-12-13): 用户定版计分梯度放宽+2 分档加强——「翻 10 次
     *  卡以上是 1 分, 10 次两分改成现有 8 次的激励效果再加强一些记为
     *  2 分, 8 次记 3 分激励效果改成和 7 次一样的」: 3 分线 6→8 次(8 次
     *  与 7 次同享全套最高激励: 变金得分行+两轮五点撒花+铜钱雨+号角
     *  铜钱音), 2 分线 8→10 次(9~10 次=普通得分行+五点撒花 24 粒一轮,
     *  即原 8 次档三点 16 粒的加强版, 号角), 11 次及以上=1 分不变;
     *  音效档 onFront cScore 同步放宽。⚔ 入口维持 ≤8 次(与新 3 分线
     *  重合)。MG_VER 119→120。
     *  v121(2026-12-13): 用户「翻 6 次成功得 5 分, 激励动画进一步加强,
     *  做成区别」——新增满分档: 6 次及以内=5 分, 激励在 3 分全套之上
     *  再加满分专属三件套(与 3 分明确区分): ①金色冲击波双环
     *  (Theme.shockwave 新动画, 卡中心扩散, 3 分没有) ②⭐上升星雨 6 颗
     *  (卡底升到卡顶渐隐) ③撒花加码三轮六点 30 粒(3 分两轮五点 24 粒)
     *  +铜钱雨 10 枚两波(3 分 5 枚一波); 得分行 38px 金字+脉冲(3 分 32px
     *  不脉冲); 音效号角+双铜钱(3 分号角+单铜钱)。3 分=7~8 次(全套最高
     *  激励原样), 2 分=9~10 次, 1 分=11 次及以上均不动; 音效档 onFront
     *  cScore 同步加 5 分档。⚔ 入口维持 ≤8 次。v120 与 v121 同包首发
     *  (v120 未独立出码)。MG_VER 120→121(与对战侧 MG_VER_BATTLE 121
     *  数字巧合非同物, 主线鉴别看开始页标题)。
     *  v122(2026-12-13): 用户「轮廓那个特效太夸张, 看用小火箭🚀图标
     *  一类的怎么实现」——满分三件套里的金色冲击波双环(整卡扩散轮廓)
     *  换成 🚀 火箭雨: 3 枚 🚀(46px)自卡底 -430 错峰 0/220/440ms 点火
     *  升空到 +430(sineIn 加速感), 鼻锥朝上 angle≈-35~-45, 尾焰=
     *  onUpdate 每 5 帧在尾点撒 3 粒小 burst; Theme.shockwave 随之删除
     *  (全站唯一调用点即此处)。其余满分激励(星雨/三轮撒花/铜钱雨双波/
     *  38px 金字脉冲/号角双铜钱音)不动。⚔ 对战入口解锁 ≤8→≤10 次
     *  (用户「翻 10 次牌以内成功就可以解锁」, 9~10 次 2 分档也能进对战)。
     *  MG_VER 121→122。 */
    private showEncourageCard(w: FlipWord): void {
        this.hideEncourageCard();
        const ov = uiNode('enccard');
        ov.addComponent(UITransform).setContentSize(maskW(), 1280);
        const bgf = fillRect(maskW(), 1280, new Color(122, 88, 45, 80));   // v102 暖棕低透明遮罩(替代深灰 C.mask)
        // 空监听让 hit test 命中最顶层整页, 下层游戏板收不到任何触摸
        bgf.on(Node.EventType.TOUCH_END, () => { /* 拦截 */ });
        ov.addChild(bgf);
        const card = panel(600, 840, C.card, 28);
        card.setPosition(0, -10, 0);
        ov.addChild(card);
        popIn(card, 0, 0.25);
        const icon = label('🏆', 60, C.gold, true);
        icon.setPosition(0, 320, 0);
        card.addChild(icon);
        // v108 点 🏆 进好友排行(游戏页按钮已撤, 入口迁移至此)
        icon.on(Node.EventType.TOUCH_END, () => this.openLeaderboard());
        const t = label(this.revMode ? '复习完成！' : '第 ' + this.level + ' 关完成！',
            44, C.green, true);
        t.setPosition(0, 252, 0);
        card.addChild(t);
        // 英文专属句大字(SHRINK 限盒自动缩号折行, 长句不溢出 600 宽;
        // v119 盒 130→120 且 y 上移, 与译文盒留出 ≥20px 边距不再重叠)
        const en = label(w.enc || '', 42, C.en, true);
        en.getComponent(UITransform)!.setContentSize(520, 120);
        (en.getComponent(Label) as Label).overflow = Label.Overflow.SHRINK;
        en.setPosition(0, 146, 0);
        card.addChild(en);
        // 中文翻译(v72 定版文字居中; v117 补 540 限盒 SHRINK——超长译文缩号
        // 折行兜底, 不再溢出卡面; v106 起喇叭已省去, 无实宽依赖)
        const cnStr = w.enc_cn || '';
        const cnFs = cnStr.length >= 16 ? 26 : cnStr.length >= 12 ? 30 : 34;
        const cn = label(cnStr, cnFs, C.ink, true);
        cn.getComponent(UITransform)!.setContentSize(540, 70);
        (cn.getComponent(Label) as Label).overflow = Label.Overflow.SHRINK;
        cn.setPosition(0, 30, 0);
        card.addChild(cn);
        // 点击句子发音(v106): 点英文句=英句音, 点中文翻译=中文句音;
        // 🔊 喇叭按用户要求省去(v72 贴合逻辑随之退役)
        cn.on(Node.EventType.TOUCH_END, () => loadAudio(encZhUrl(w.art), (c) => {
            if (!c) return;
            try { c.playOneShot(1); } catch (e) {
                try { c.play(); } catch (e2) { /* 忽略 */ }
            }
        }));
        en.on(Node.EventType.TOUCH_END, () => loadAudio(encUrl(w.art), (c) => {
            if (!c) return;
            try { c.playOneShot(1); } catch (e) {
                try { c.play(); } catch (e2) { /* 忽略 */ }
            }
        }));
        // 词汇金行(v105 照原版鼓励卡样式回归): ✨ + 逐词「词 义」对;
        // 通过点击文字触发: 点词=发该词发音, 点义=发该词翻译句音(encZh);
        // v117: 词多时单行实测超卡面甚至超屏——按 540 上限以「词 义·」
        // 词对为单位折行、每行居中(单行仍保持 y=-42 原构图), 估宽特别大
        // 再降一档字号
        const glFs = (() => {
            let est = 1.4 * 28;
            for (const wi of this.curWin) {
                est += wi.w.length * 28 * 0.62 + (wi.cn || '').length * 28 + 28 * 1.2;
            }
            est += (this.curWin.length * 3 - 1) * 15;   // 段间隙防误触(v106a)
            return est > 1100 ? 20 : est > 560 ? 24 : 28;
        })();
        const gsegs: any[] = [];
        const star = label('✨', glFs, C.goldDark, true);
        star.on(Node.EventType.TOUCH_END, () => this.showCollection());   // v108 点 ✨ 进我的单词卡
        gsegs.push(star);
        for (const wi of this.curWin) {
            const gl1 = label(dispWord(wi.w), glFs, C.goldDark, true);
            gl1.on(Node.EventType.TOUCH_END, () => loadAudio(audioUrl(wi.au), (c) => {
                if (!c) return;
                try { c.playOneShot(1); } catch (e) {
                    try { c.play(); } catch (e2) { /* 忽略 */ }
                }
            }));
            gsegs.push(gl1);
            const gl2 = label(wi.cn || '', glFs, C.goldDark, true);
            gl2.on(Node.EventType.TOUCH_END, () => loadAudio(audioUrlZh(wi.art), (c) => {
                if (!c) return;
                try { c.playOneShot(1); } catch (e) {
                    try { c.play(); } catch (e2) { /* 忽略 */ }
                }
            }));
            gsegs.push(gl2);
            gsegs.push(label(' · ', glFs, C.goldDark, true));
        }
        gsegs.pop();
        for (const n of gsegs) {
            n.setPosition(0, -42, 0);
            card.addChild(n);
        }
        // 首帧量宽后折行居中排布(pin 轮询, 全段就绪才定位): 词对不拆行,
        // 行尾悬空「·」不渲染; 单行=y-42 原构图, 多行自 -14 起每行 -44
        const gapOf = (gi: number) => gi === 0 ? 16 : (gi % 4 === 1 ? 16 : 14);
        const glay = (tries: number) => {
            setTimeout(() => {
                if (!this.encOv) return;
                const ws = gsegs.map(n => n.getComponent(UITransform)!.contentSize.width);
                if (ws.some(x => x <= 0)) {
                    if (tries > 0) glay(tries - 1);
                    return;
                }
                const P = this.curWin.length;
                const chunks: number[][] = [[0]];
                for (let p = 0; p < P; p++) {
                    const ck = [1 + 3 * p, 2 + 3 * p];
                    if (3 + 3 * p < gsegs.length) ck.push(3 + 3 * p);
                    chunks.push(ck);
                }
                const lines: number[][] = [];
                let cur: number[] = [];
                let curW = 0;
                for (const ck of chunks) {
                    let ckW = 0;
                    for (let k = 0; k < ck.length; k++) {
                        ckW += ws[ck[k]] + (k > 0 ? gapOf(ck[k - 1]) : 0);
                    }
                    if (cur.length && curW + gapOf(cur[cur.length - 1]) + ckW > 540) {
                        const last = cur[cur.length - 1];
                        if (last > 0 && last % 4 === 3) {   // 行尾悬空「·」收掉
                            curW -= ws[last] + gapOf(cur[cur.length - 2]);
                            cur.pop();
                        }
                        lines.push(cur);
                        cur = [];
                        curW = 0;
                    }
                    for (let k = 0; k < ck.length; k++) {
                        curW += ws[ck[k]] + (k > 0 ? gapOf(ck[k - 1])
                            : (cur.length ? gapOf(cur[cur.length - 1]) : 0));
                    }
                    for (const gi of ck) cur.push(gi);
                }
                if (cur.length) lines.push(cur);
                const y0 = lines.length === 1 ? -44 : -38;
                const dy = lines.length === 1 ? 0 : -44;
                for (let li = 0; li < lines.length; li++) {
                    const ln = lines[li];
                    let lw = 0;
                    for (let k = 0; k < ln.length; k++) {
                        lw += ws[ln[k]] + (k > 0 ? gapOf(ln[k - 1]) : 0);
                    }
                    let x = -lw / 2;
                    for (let k = 0; k < ln.length; k++) {
                        if (k > 0) x += gapOf(ln[k - 1]);
                        gsegs[ln[k]].setPosition(x + ws[ln[k]] / 2, y0 + li * dy, 0);
                        x += ws[ln[k]];
                    }
                }
            }, 50);
        };
        glay(10);
        // 双钮(鼓励卡同款几何 ±135): 解锁门 v70 原样
        const last = this.level >= MAX_LEVEL;
        const ag = button(card, 250, 76, '⟲ 再玩一次', C.btnSoft, C.ink,
            () => { this.hideEncourageCard(); this.reset(); }, 30);
        ag.setPosition(last ? 0 : -135, -335, 0);
        if (!last) {
            const go = button(card, 250, 76, '听完再走', C.btnSoft, C.ink2,
                () => {
                    if (!this.encGoReady) {
                        Toast.show('先听完鼓励句哦', C.goldDark);
                        return;
                    }
                    this.hideEncourageCard();
                    this.advance();
                }, 30);
            go.setPosition(135, -335, 0);
            this.encGo = go;
            this.encGoLab = go.children[0] ? go.children[0].getComponent(Label) : null;
        }
        // v110b 奖励分级(看得见听得着); v120 用户定版放宽+加强: 8 次及以内
        // =3 分(8 次与 7 次一样拿全套最高激励)=得分行变大变金+两轮五点撒花
        // (24 粒)+铜钱雨 5 枚+号角铜钱音 / 9~10 次=2 分=普通得分行+五点撒花
        // (24 粒一轮, 原 8 次档三点 16 粒加强)+号角 / 11 次及以上=1 分=
        // 普通得分行+无撒花+答对音
        // v121 满分档: 6 次及以内=5 分=全场最强激励且与 3 分明确区分——
        // 得分行 38px 金字+脉冲 / 金色冲击波双环(Theme.shockwave) /
        // ⭐上升星雨 6 颗 / 撒花三轮六点 30 粒 / 铜钱雨 10 枚两波 /
        // 号角+双铜钱音
        const flips = this.flipCnt;
        const score = flips <= 6 ? 5 : flips <= 8 ? 3 : flips <= 10 ? 2 : 1;
        const scoreLab = score === 5
            ? label('翻卡 ' + flips + ' 次 · 得 ' + score + ' 分！', 38, C.goldDark, true)
            : score === 3
                ? label('翻卡 ' + flips + ' 次 · 得 ' + score + ' 分！', 32, C.goldDark, true)
                : label('翻卡 ' + flips + ' 次 · 得 ' + score + ' 分', 26, C.ink2, false);
        scoreLab.setPosition(0, -190, 0);
        card.addChild(scoreLab);
        if (score === 5) {
            setTimeout(() => { if (scoreLab.isValid) pulse(scoreLab); }, 450);
        }
        // v110 翻 8 次牌及以内完成: 闯关词下显示 ⚔ 双剑交叉(裸码位防 VS16
        // 豆腐), 点击用「本关之前的词汇」进入对战(拆鼓励卡, 返回回主线);
        // v122 按用户要求放宽为 10 次及以内(9~10 次 2 分档也能解锁对战)
        if (flips <= 10) {
            // v116 按用户定稿收口: ⚔ 与金行 ✨ 同款裸符号(同字号 glFs、
            // 无底板无边框、touch 只挂符号本身不扩热区), 点击用「本关之前
            // 的词汇」进对战, 对战内「挑战下一关」回主线直接进下一关;
            const sv = label('⚔', glFs, C.ink, false);
            sv.setPosition(0, -262, 0);
            card.addChild(sv);
            sv.on(Node.EventType.TOUCH_END, () => {
                const startIdx = this.allWords.indexOf(this.curWin[0]);
                const before = startIdx > 0
                    ? this.allWords.slice(0, startIdx)
                    : this.allWords.slice(0, Math.max(1, this.level - 1));
                this.hideEncourageCard();
                // v126 对战期间键盘快捷键静默(对战页全屏盖住主线卡), 两条
                // 退出路(exit->onExit / next->onNext)都会把门控复位
                this.battleOpen = true;
                const b = new Battle(this.root, () => {
                    this.battleOpen = false;
                    this.hideEncourageCard();
                }, before, () => {
                    this.battleOpen = false;
                    this.hideEncourageCard();
                    this.advance();
                });
                try { b.start(); } catch (e) { b.showErr(e); }
            });
        }
        // v168 🥷 切水果入口(⚔ 旁, ⚔/✨ 定版同款: 裸符号无底板无边框、只点
        // 符号本身); ⚔ 解锁时排双剑右侧, 未解锁(>10 次)时独占居中该行——
        // 入口不设新门槛, 现有玩家玩到哪关就在哪关的过关卡上看到(鼓励卡只在
        // 通关处出现)。配图切碎特效见 FruitSlice.ts(用户 2026-12-19 定需求)。
        // v169 词池改「当前关之前的随机 12 个已学词」便于复习以往单词(用户
        // 同日拍板): 传当前关之前的全部词, FruitSlice 内混洗取样 12 个;
        // 首关之前无词回落本关词。
        const nj = label('🥷', glFs, C.ink, true);
        nj.setPosition(flips <= 10 ? 95 : 0, -262, 0);
        card.addChild(nj);
        nj.on(Node.EventType.TOUCH_END, () => {
            const sIdx = this.allWords.indexOf(this.curWin[0]);
            const before = sIdx > 0 ? this.allWords.slice(0, sIdx) : [];
            const pool = before.length ? before : this.curWin;
            const lvNo = this.level;
            this.hideEncourageCard();
            this.battleOpen = true;
            const sl = new FruitSlice(this.root, () => {
                this.battleOpen = false;
                this.hideEncourageCard();
            }, () => {
                // v170 结算卡「▷ 玩下一关」: 与 ⚔ 对战退出同款进下一关
                this.battleOpen = false;
                this.hideEncourageCard();
                this.advance();
            }, pool, lvNo);
            try { sl.start(); } catch (e) { sl.showErr(e); }
        });
        if (score === 5) {
            // v121 满分专属三件套(3 分全套之上再加, 梯度不混淆);
            // v122 冲击波环按用户反馈换成火箭雨:
            // ①🚀火箭雨 3 枚(卡底 -430 错峰点火升空穿卡到 +430, 鼻锥朝上,
            // 尾焰=onUpdate 每 5 帧撒 3 粒小 burst)
            for (let ri = 0; ri < 3; ri++) {
                setTimeout(() => {
                    if (!this.encOv || !this.encOv.isValid) return;
                    const rk = label('🚀', 46, C.gold, true);
                    const sx = -170 + ri * 170;
                    rk.setPosition(sx, -430, 0);
                    rk.angle = -35 - ri * 5;
                    this.encOv.addChild(rk);
                    let tc = 0;
                    tween(rk).to(1.05 + ri * 0.08, {
                        position: new Vec3(sx + (ri - 1) * 40, 430, 0),
                    }, {
                        easing: 'sineIn',
                        onUpdate: () => {
                            tc += 1;
                            if (tc % 5 === 0 && this.encOv && this.encOv.isValid) {
                                burst(this.encOv,
                                    new Vec3(rk.position.x, rk.position.y - 20, 0),
                                    [C.gold, C.en], 3);
                            }
                        },
                    }).call(() => rk.destroy()).start();
                }, ri * 220);
            }
            // ②⭐上升星雨 6 颗(卡底升起穿过卡面渐隐)
            for (let si = 0; si < 6; si++) {
                setTimeout(() => {
                    if (!this.encOv || !this.encOv.isValid) return;
                    const st = label('⭐', 34 + (si % 2) * 10, C.gold, true);
                    const sx = -230 + si * 92 + (Math.random() - 0.5) * 30;
                    const op = st.addComponent(UIOpacity);
                    op.opacity = 255;
                    st.setPosition(sx, -400, 0);
                    this.encOv.addChild(st);
                    tween(st).to(1.1 + Math.random() * 0.3, {
                        position: new Vec3(sx + (Math.random() - 0.5) * 60, 430, 0),
                    }, { easing: 'sineOut' }).call(() => st.destroy()).start();
                    tween(op).delay(0.5).to(0.6, { opacity: 0 }).start();
                }, 350 + si * 110);
            }
            // ③撒花加码三轮六点 30 粒(3 分两轮五点 24 粒)
            const waves5 = [
                [[-220, 280], [220, 280], [-220, -260], [220, -260], [0, 60], [0, 320]],
                [[-180, 60], [180, -180], [0, 300], [-240, -120], [240, 20], [-120, 200]],
                [[-220, 280], [220, 280], [-220, -260], [220, -260], [0, 60], [0, 320]],
            ];
            for (let wv = 0; wv < waves5.length; wv++) {
                for (let ci = 0; ci < waves5[wv].length; ci++) {
                    const sx = waves5[wv][ci][0], sy = waves5[wv][ci][1];
                    setTimeout(() => {
                        if (this.encOv && this.encOv.isValid) {
                            burst(this.encOv, new Vec3(sx, sy, 0),
                                [C.gold, C.green, C.en], 30);
                        }
                    }, 250 + wv * 700 + ci * 120);
                }
            }
            // ④铜钱雨 10 枚两波(3 分 5 枚一波)
            for (let ci = 0; ci < 10; ci++) {
                const wvi = ci < 5 ? 0 : 1;
                setTimeout(() => {
                    if (this.encOv && this.encOv.isValid) {
                        coinFly(this.encOv, new Vec3(-240 + (ci % 5) * 120, 380, 0),
                            new Vec3(0, -200, 0), 1);
                    }
                }, 300 + wvi * 900 + (ci % 5) * 260);
            }
        } else if (score === 3) {
            const waves = [
                [[-220, 280], [220, 280], [-220, -260], [220, -260], [0, 60]],
                [[-180, 60], [180, -180], [0, 300], [-240, -120], [240, 20]],
            ];
            for (let wv = 0; wv < waves.length; wv++) {
                for (let ci = 0; ci < waves[wv].length; ci++) {
                    const sx = waves[wv][ci][0], sy = waves[wv][ci][1];
                    setTimeout(() => {
                        if (this.encOv && this.encOv.isValid) {
                            burst(this.encOv, new Vec3(sx, sy, 0),
                                [C.gold, C.green, C.en], 24);
                        }
                    }, 250 + wv * 900 + ci * 120);
                }
            }
            for (let ci = 0; ci < 5; ci++) {
                setTimeout(() => {
                    if (this.encOv && this.encOv.isValid) {
                        coinFly(this.encOv, new Vec3(-240 + ci * 120, 380, 0),
                            new Vec3(0, -200, 0), 1);
                    }
                }, 300 + ci * 260);
            }
        } else if (score === 2) {
            // v120 加强: 原 8 次档三点 16 粒 → 五点 24 粒一轮(3 分第一轮同款
            // 布局; 铜钱雨/第二轮撒花/得分行变金仍为 3 分专属, 梯度不混淆)
            const spots = [[-220, 280], [220, 280], [-220, -260], [220, -260], [0, 60]];
            for (let ci = 0; ci < spots.length; ci++) {
                const sx = spots[ci][0], sy = spots[ci][1];
                setTimeout(() => {
                    if (this.encOv && this.encOv.isValid) {
                        burst(this.encOv, new Vec3(sx, sy, 0),
                            [C.gold, C.green, C.en], 24);
                    }
                }, 250 + ci * 150);
            }
        }
        // 1 分: 无撒花, 只得分行+答对音
        this.encOv = ov;
        this.root.addChild(ov);
        this.playEncAudio(w, true);
    }
}

/** 颜色插值: t=0 返回 a, t=1 返回 b(选关钮学习遍数档位色, 每 10 遍一档满 10 档全变绿) */
function mix(a: Color, b: Color, t: number): Color {
    return new Color(
        Math.round(a.r + (b.r - a.r) * t),
        Math.round(a.g + (b.g - a.g) * t),
        Math.round(a.b + (b.b - a.b) * t),
        Math.round(a.a + (b.a - a.a) * t),
    );
}
