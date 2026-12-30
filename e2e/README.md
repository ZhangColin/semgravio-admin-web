# E2E 测试 seam（#57 落地，#56 六域共用；#61 扩成本域、#62 扩单价表域、#63 扩素材域、#64 契约增量、#67 扩技能域（#68 指派）、#87 扩合同域、#88 扩供应商账号域（#123 改名：叶 270 新路由键／路径／权限码＋全链 /provider-accounts；#124 余额提醒六操作＋账号行 8 余额字段）、#89 扩付款核验域、#90 扩模型档位域、#91 扩智能体配置档位化、#92 扩生产承接域与订单范围录入、#125 扩能力配置域（叶 350：两能力卡片＋候选队列编排＋留痕）、#126 扩审核计数域（叶 360：按周／类型聚合计数）、#127 扩智能体配置（23 件读面／8 件全量写／20 件留痕／工具双槽位＋槽位写口）、#128 扩模型配置输入模态＋远端清单预填、#129 扩单价表计费项四件＋改价单位数、#130 扩成本页按计费项 byBillingItem＋unpriced 八件、#131 收口（harness 菜单种子 20 叶与真实 /menus/my 逐字段对齐＋权限 86 码）、#132 保持运行开关（项目清单列＋三态筛选＋详情开关与备注＋沙箱所属项目标记，权限 87 码）、#134 工作台页＋默认首页切换（登录默认落 /workbench、旧 /home 404、六块按响应存在渲染＋降级/未采样/子块语义＋快捷入口）、#135 菜单重组＋46 权限码换挂＋动态二级目录路由适配（AI 平台 5 个二级目录分组、面包屑三级、目录路径 404／`/aiplatform` 重定向首叶、全站换挂 46 新码）、#136 退役三叶并入页签（技能管理／单价表／知识观测各 `?tab=` 直达＋刷新保留＋旧深链 404、harness 移除退役三叶、三份旧域 E2E 并入宿主页）、#137 平台用户页＋用户详情独立页＋三账户动账写口（新叶 380、详情本地非菜单路由 `/aiplatform/user/:accountId` 四页签、`IDN_004` 原文、三动账写口元转分／二次确认／必填拦截／回执刷新／`BILL_*` 原文透传、读码与三写码门控）、#138 项目与沙箱追平（项目七维筛选＋详情独立页 `/aiplatform/project/:projectId` 七页签／资金签只读＋扣减源新路径／保持运行动作记录新读口／沙箱 `projectId` 筛选）、#139 余额与流水页（新叶 381：余额池切换／搜索／分页＋点池流水抽屉＋操作记录页签＋计费参数枚举改参，`billing:read`＋`billing:param` 门控）、#140 订单追平＋账号档案嵌件退场（清单五维筛选 keyword／ownerAccountId＋归属人四字段；详情独立页 `/aiplatform/order/:orderId` 两签内嵌付款核验签＋计划顶层项目/归属人；到账核验二次确认；账号档案组件与 `/accounts/{externalId}` 读口删除）、#141 合同追平（清单五维检索 keyword（合同号/项目名/所属用户显示名）＋所属项目两件 projectId/projectName 可跳项目详情；详情独立页 `/aiplatform/contract/:contractId` 保留三段/版本读面/时间线；撤回 contract:withdraw／作废 contract:void 独立码＋二次确认＋原因必填、常规写 contract:write；读码 contract:read 门控）、#142 待核验付款清单页（非菜单本地路由 `/aiplatform/payment/pending` 与工作台 entry 一致：`payment:read` 门控／分页 1-based／服务端 submittedAt 升序原样呈现不重排／行字段齐全（金额元·时间格式化）／行点击跳订单详情付款核验签带 `?tab=payment&nodeId=` 定位／项目名·账户名可跳详情（访客不可点）／空页 200 空态／工作台条目查询高亮目标行／返回工作台＋面包屑三级）、#143 内容与知识域追平（素材／标注 keyword 标题包含匹配＋标注 projectName〔保留 sourceProjectName〕＋命中留痕/飞轮 projectName 可点击跳项目详情＋飞轮 keyword total/summary 随筛选口径＋三页项目筛选改可搜索项目下拉〔选项源项目清单，projectId 精确，清空不传；无 project:read 降级手输〕＋读写码门控）、#144 成本与观测域追平（成本项目表行补 projectName 可点击跳项目详情〔缺档 null 如实「-」不可点〕＋表内 keyword 项目名包含匹配〔只重查清单、窗口变更保留已应用关键字〕；生成过程统计 errors 的 byProject[] 补 projectName 呈现〔缺档 null 降级只显 projectId〕＋ projectId 筛选改可搜索项目下拉〔选项源项目清单，提交精确、清空不传，仅 errors 口携带〕）、#145 配置类复杂对象独立详情页（上）：供应商账号详情 `/aiplatform/provider/account/:providerKey`（非菜单本地路由；概览／余额提醒两签 `?tab=` 直达＋刷新保留；列表行点击／详情钮进入、返回／面包屑；账号资料＋余额字段＋提醒〔刷新／阈值／收件邮箱设置与留痕〕＋远端清单＋变更留痕＋编辑／删除全部收口详情页；读码 provider-account:read、写口 provider-account:write 门控）＋技能详情 `/aiplatform/skill/:id`（non-menu 本地路由；`builtin:` 前缀路径段 URL 编码／回显还原；全字段＋frontmatter＋正文＋资源＋停用⇄启用／更新／卸载／留痕动作；技能管理保留技能列表＋指派配置两签；读码 skill:read、写口 skill:write 门控））、#146 配置类复杂对象独立详情页（下）：模型配置详情 `/aiplatform/model/config/:configKey`（四签 `?tab=overview|candidates|candidate-traces|traces`；单行读口；编辑／删除／已删除态留痕回滚重建／候选队列增改删／编排留痕／配置留痕回滚；读码 model-config:read、写口 model-config:write）＋能力配置详情 `/aiplatform/capability/config/:capabilityKey`（无单行读口由 `GET /capability-configs` 清单取数＋不存在键 404 空态；两签 `?tab=candidates|traces`；候选队列＋编排留痕；读码 capability-config:read、写口 capability-config:write）＋智能体配置详情 `/aiplatform/agent/config/:agentKey`（main／executor；四签 `?tab=config|traces|edge|tools`；配置编辑／变更留痕回滚／边缘调用点／工具双槽；读码 agent-config:read、写口 agent-config:write；工具写口只用 `PUT /agent-tools/{slot}/{toolName}` 零旧单段路径）；三域列表页保留为菜单叶入口））、#147 收口（harness 对齐真实 `/menus/my` 新树〔工作台＋5 目录 19 叶〕与 46 权限码；移除过渡期单段 `PUT /agent-tools/{toolName}` mock；旧码／旧路由／旧路径／旧视图／旧 i18n／旧服务函数零残留；全量 22 域 2159/2159；本地 BFF 真链对账；GLOSSARY＋ADR-0004））

headless Chrome（`playwright-core` 系统 channel，**免下载浏览器**）+ `page.route` 全量 mock。
mock fixtures 的字段形状**派生自 admin :8081 `/v3/api-docs`**（各域 `support/*-fixtures.mjs` 头注释标明
对照的 schema 名）；错误信封按 BFF `AiplatformUpstreamErrorAdvice` 形状：HTTP 状态照抄 provider、
`code`＝数字业务码（域码×1000＋序号）、`message` 原文透传。#64 起消费 admin#75 文档化增量
（cost 币种桶 / 对话条目四载荷 / kind=7 报价卡）。

## 运行

```bash
pnpm dev          # 终端 1：dev server 必须落在 :3001（CORS 只放行 3001；残留旧 server 会顺延 3002 导致登录 403）
node e2e/order.e2e.mjs
```

退出码：全部断言通过 = 0，任一 FAIL = 1。

## 结构

```
e2e/
  workbench.e2e.mjs        工作台页验收流（#134：登录默认落 /workbench＋根路径重定向＋旧 /home 404/
                           六块固定声明序与 Long 计数转数展示/降级块错误信封原文且其余照常/处理中块两子块
                           与子块降级/资源块从未采样 count=null vs 真零 0/入口 routePath+query 跳转/
                           条目直达目标页/快捷入口按读码显隐/按读码省略块不占位/无装饰图表）
  user.e2e.mjs             平台用户域验收流（#137：新叶 380「用户」侧栏可达＋列表字段（登录标识带
                           方式名）／keyword 大小写不敏感搜索（显示名或任一登录标识）／分页 1-based 新在前／
                           空态／无封禁改密入口；详情独立页 `/aiplatform/user/:accountId` 直达＋返回＋面包屑＋
                           四页签 `?tab=overview|billing|actions|projects` 直达/刷新保留/未收录回落首签＋
                           登录方式标签（OIDC／邮箱／手机号）＋计数＋名下项目新行形状＋`IDN_004` 原文
                           （页内＋toast）；三动账写口按码显隐＋元转分（调整带符号非零）＋warning 二次确认＋
                           必填原因/备注/依据拦截＋回执六件（操作记录视图）＋成功后刷新余额/流水/操作记录＋
                           失败 `BILL_022` 原文 toast 留窗重试＋客户端不发操作者头＋旧混合写口/旧账号档案零调用）
  billing.e2e.mjs          余额与流水域验收流（#139：新叶 381「余额与流水」侧栏可达＋面包屑三级＋三页签
                           余额池／操作记录／计费参数；余额池 kind 账户池/项目池切换、keyword 显示名/登录标识/
                           项目名大小写不敏感、分页 1-based 新在前、余额可负按元两位小数「-¥12.50」；点池
                           （整行/查看流水）开流水抽屉：entries 按 poolId＋accountId/projectId＋kind 筛选、
                           来源仅入账行有值（自助充值/赠送/手动充值）、带符号金额与变动后余额、类型筛选；
                           操作记录 actionType 1–4 筛选＋detail 原样 JSON＋前后余额＋操作者；计费参数全量
                           升序＋参数项枚举下拉（不手输键名）＋warning 二次确认＋原因必填＋`billing:param`
                           门控＋POST 仅 {value}＋成功重读＋`BILL_016`/`BILL_028` 原文 toast 留窗重试；账户/
                           项目关联名点击跳独立详情页；无读码零请求 403、仅读无修改入口；零旧混合写口调用）
  order.e2e.mjs            订单域验收流（#140：清单 keyword／ownerAccountId 平台用户可搜索下拉／status／
                           createdFrom·To／orderId 五维筛选＋externalId 删除；归属人四字段（账号可点击跳用户
                           详情／访客不可点）＋项目名可跳项目详情；详情独立页 `/aiplatform/order/:orderId`
                           （列表跳转／可直达／返回／面包屑）两签内嵌付款核验签（顶层项目名／归属人可点＋
                           `?tab=payment&nodeId=` 定位高亮）；写口 order:write 门控与读码 order:read 403；
                           账号档案嵌件退场负向（零 `/accounts/*` 调用、无账号档案区）；404 ORD_001 原文；
                           #92 双版本与 scope 三段读面/范围录入整组替换与空段 null/ORD_033·047 透传；#113
                           交付物类型收窄系统单值＋取件只余源码包（全程零 design-package 请求）＋
                           confirmedVersionNo 读面＋四写口回执同带版本三件（wire 层逐口核））
  project.e2e.mjs          项目域验收流（#138：清单七维筛选（status/createdFrom·To/projectId/keepRunning/
                           keyword/ownerAccountId/containerStatus）＋externalId 删除＋归属人四字段（访客不可点／
                           账号跳用户详情）＋容器状态/预览列；详情独立页 `/aiplatform/project/:projectId`
                           直达/返回/面包屑＋头部预览规则（未生成隐藏／休眠提示／复制／新窗口／零唤醒）＋
                           七页签 `?tab=` 直达（概览含保持运行开关与动作记录新读口分页新在前／对话 #64 四载荷／
                           PRD／版本 #114·#120／文件 #59／生产承接见 production-handoff.e2e.mjs／资金签只读
                           ＋扣减源修改二次确认·用户下拉·新路径 POST·`PRJ_001`·`BILL_*` 原文）；#132 保持运行
                           开关与错误透传、#105 一键回收、账号档案退场与旧写口/旧路径/旧档案零调用；读码/写码
                           门控（project:read/write/reclaim、billing:read/deduction-source、production:read））
  workspace.e2e.mjs        沙箱域验收流（列表/期望态·实态过滤（漂移组合）/抽屉全字段/四写门控/直填+失败 toast；#132 所属项目 keepRunning 时清单与抽屉项目名旁显示「保持运行」标记；#138 新增 projectId 精确筛选＋workspace:write／workspace:reclaim 写码门控）
  cost.e2e.mjs             成本域验收流（时间窗必填/五档 tile/双柱状（「—」桶 tooltip 锚定）/unpriced 卡
                           高亮⇄收起/项目成本表分页/行点击下钻/清窗停查/#64 币种桶四面（含空对象空态）/
                           #109 分模型成本卡与时段带分组/#115 总览与项目行 byBucket 切片桶（双桶直加/缺桶
                           不出现/未配价显「未配价」/bucketName 直读/string 五档求和）/#130 总览与下钻
                           byBillingItem 区块（计费项名直读＋计量单位＋数量数字＋按币种成本；空 cost 显
                           「未配价」不显 0；无数据空态）＋ 全局/下钻 unpriced 八件口径（quantity 替代
                           tokens／旧 tokenKind 清场；数量旁计量单位＋带分组保留）＋ 项目清单行补
                           projectName（可点击跳项目详情／缺档 null 如实「-」不可点）＋ keyword 项目名
                           包含过滤〔出站 query／重置清空／随窗口变更保留／只重查清单不重查总览〕）
  price-entry.e2e.mjs      单价表域验收流（清单契约字段（含历史行 + operator 两列；#129 计费项标签
                           billingItemName 直读＋1–7 色映射＋未知码默认色＋计量单位＋单位数 mono＋单价
                           原串及每 unitSize 计量单位口径＋币种＋旧 tokenKind 零残留）/provider·model 精确
                           过滤/分页 1-based/原子改价（预填原串 REQ-20 + string→number + Instant UTC +
                           unitSize 可空输入预填/留空传 null/显式正整数/非正整数输入层拦截 + 回执
                           closed/opened 两行新形状 + 刷新入列）/停用即时关行（新形状字段照常呈现）/
                           失败透传 toast（409 METER_008 与 400 METER_019·020·022 原文、弹窗保留可重试）；
                           #136 两签合并（单价表／时段规则，默认首签、?tab= 直达＋刷新保留＋切签加载、旧
                           /aiplatform/time/band/rule 404）＋时段规则域全量验收（#106：清单契约字段/
                           provider·model 精确过滤·分页 1-based/开行校验与成功回执/原子改窗 closed·opened
                           双段/停用/竞态透传）+ price-entry:write 门控（缺写码四写按钮不出现、读面照常））
  support/
    harness.mjs            断言台账 + /proxy-default/** mock 安装器（auth / menus.my AI 平台 5 个二级目录
                           + 19 叶与真实 BFF 逐字段对齐（#135；退役三叶 230/310/320 已移除—#136；#137 加叶 380
                           用户；#139 加叶 381 余额与流水）/ 46 个新 aiplatform 权限码（#135）/ 各域端点全量
                           （#137 加用户域五读口＋三动账写口；#139 加余额与流水域四读口＋参数写口；calls 带
                           headers 供操作者头不透传断言）；
                           installAiplatformMocks(page, { order?, project?, workspace?, cost?, priceEntry?, ... })
                           域 fixtures 可选挂载；#140 移除账号档案 ACCOUNT_PROFILES / externalId 筛选/
                           /accounts/{externalId} 端点 mock（订单列表改 keyword／ownerAccountId 过滤）；
                           #145 供应商账号单行 GET 复用既有 mock，技能路径段 decodeURIComponent 还原
                           `builtin:` opaque 柄后匹配详情／启停／卸载 fixtures；#146 模型配置单行 GET 复用既有
                           mock，能力配置由清单内嵌候选直供，智能体配置列表／详情复用 agent-configs 既有 mock）
                           ＋断言小工具：waitForMessage（toast 轮询）/ gridValue·gridVersions（抽屉栅格
                           label 右邻取值、版本三行取值）/ collectReceipts＋hasVersions（订单/合同写回执
                           按 path 收集、版本三件核对——回执不渲染，只能 wire 层核；钉的是 mock 回执投影
                           与 schema 的对齐，对前端无回归捕获力）＋项目域账户运营五写口 mock（#114：
                           回执六件就地构造，扣减源三件 null、参数 data null）
    order-fixtures.mjs     订单 fixtures（AiplatformOrderSummaryResponse / DetailResponse / OrderResponse
                           形状——#140 归属人四字段（账号/访客矩阵）；清单行不带 confirmedVersionNo；
                           deliverableType 系统单值；详情版本三件新单（009/008/006）／遗留单（010/005）两态；
                           writeAck＝四写口回执 21 件投影）
    project-fixtures.mjs   项目 fixtures（#138 新形状：ProjectSummary/Detail 归属人四字段＋previewUrl＋
                           containerStatus 六档矩阵——含访客未生成档、休眠预览档；KEEP_RUNNING_ACTIONS 动作记录
                           （6 条新在前分页靶）；PROJECT_BILLINGS 资金只读（有池/未入池/项目源）；costSummary
                           币种桶 + needsUserSupplement 三态靶；Conversation（#64 四载荷 + kind=7；#114
                           questionOrdinal「第 N 问」＋kind=8 failure 靶）/ Prd / Version（#114 三件套：v2 当前／
                           v1 已确认／回滚行 null；详情 closing 恒 null；#120 长主题样本）/ Files / FileContent +
                           文件拒读响应）
    workspace-fixtures.mjs 沙箱 fixtures（WorkspaceSummary / Detail 形状——期望态/实态全状态矩阵；
                           harness applyWorkspaceAction 按 action 变异基档回「动作后观测详情」）
    cost-fixtures.mjs      成本 fixtures（Overview / Unpriced / ProjectCost / Detail 形状——五档
                           兼容 JSON string 与 number、cost 币种桶（admin#75 文档化——直读不折算 +
                           空对象空态）、agentKindName null、unpriced 事件时点窗敏感（UNPRICED_EVENT_AT）、
                           #115 byBucket 切片桶（含双桶倒序/缺桶/单桶与全未配价/直读 bucketName 样本）、
                           #130 byBillingItem（总览 4 行含缺价两项/下钻 3 行/单桶未配价行）＋ unpriced
                           八件口径（token／张／次计量单位；旧 tokenKind/tokenKindName/tokens 清场）；
                           #144 清单行 projectName 对齐 project-fixtures，末两行 projectName null 缺档靶）
    price-entry-fixtures.mjs 单价表 fixtures（AiplatformUnitPriceEntryResponse 形状——#129 billingItem/
                           billingItemName/meteringUnit/band·bandName/unitPrice/unitSize/currency/
                           effectiveFrom/effectiveTo/operatorId/operatorName 15 行两页（含网页搜索
                           billingItem 7 每 1000 次价、未知码 9 默认色靶、历史行 + 种子行 operator null）；
                           unitPrice BigDecimal string 明文小数（请求侧 number，REQ-20）、unitSize
                           留空沿用被关行；改价/停写变异由 harness 就地改行（刷新后清单如实呈现））
    material-fixtures.mjs  素材 fixtures（AiplatformMaterialSummary/DetailResponse 形状——kind string
                           裸值恒 "PRD"、status 1/2 两态矩阵、沉淀时间 9 月 ×10 vs 8 月 ×2（闭区间
                           过滤靶）、启停/删除变异由 harness 行·详情同步就地改；#143 projectId/name
                           对齐 project-fixtures＋行 002 标题「电商购物车 PRD」keyword 靶）
    skill-fixtures.mjs     技能 fixtures（AiplatformSkillSummary/Detail/UpdateTraceResponse 形状——
                           id opaque 串两形制（builtin: 前缀 / TSID 十进制串）、内置 3 + 安装三包
                           （可更新 true/false/null 包级统一）、frontmatter 四型值（string/number/
                           array/object）；安装/更新/启停/卸载变异由 harness 就地改；#68 指派态
                           SKILL_ASSIGNMENTS 两槽初始指派（#112 subagent 槽已拆）——PUT 整包替换
                           就地变异；#69/#118/#127 智能体配置
                           AGENT_CONFIGS 两座 23 件读面（main 双覆盖＋model 停用靶＋fetchUrl 关＋
                           safetyCheckEnabled 关＋roundsLimit=300 覆盖／durationLimitMinutes=0 显式不限
                           覆盖／promptTokensLimit 默认 / executor 无覆盖行标记全 false 且写者时刻 null、
                           三上限取默认 0／180／500000000）＋AGENT_TRACES 20 件（八件对：prompt/model 两
                           key＋两工具开关＋安全开关＋三上限；含「（默认）」「不限」与仅变化项靶）＋
                           EDGE_CONFIGS/EDGE_TRACES 四把（naming 覆盖、其余全默认；留痕新件恒缺省态）＋
                           AGENT_TOOL_SLOTS 两行槽位（main 8 件含 read_document＋executor 2 件同名增强）
                           ——两槽增强件挂载态由 harness 按各自槽位配置 flag 派生（同源不漂移）；
                           槽位写口 PUT /agent-tools/{slot}/{toolName}；failNext 注入 PRJ_034/035/036/037
                           与 PRJ_093，delayNextAgentToolToggleMs 供 loading 隔离断言）
    user-fixtures.mjs      平台用户 fixtures（#137：AiplatformUserSummary/DetailResponse 形状——12 用户
                           新在前（页 1 十条／页 2 两条）、林默三登录方式（OIDC/邮箱/手机号）＋2 进行中
                           1 归档项目＋4 流水＋3 操作记录、Alice 空流水靶、未知账号 `IDN_004` 404；
                           名下项目新行形状；三动账写口由 harness 就地变异余额/流水/动作并回执六件）
    billing-fixtures.mjs    余额与流水 fixtures（#139：AiplatformBillingPool/Entry/ActionRecord/ParamResponse
                           形状——12 账户池新在前（页 1 十条／页 2 两条，复用 user-fixtures 账号 id/显示名/
                           余额与登录标识 ACCOUNT_LOGINS）＋4 项目池（对齐 project-fixtures；校园社团余额负
                           -1250 靶）＋8 条流水（入账三来源＋扣减＋调整；项目池负余额行）＋4 条操作记录
                           （actionType 1–4 全覆；detail 换源六件/原因/充值三件/赠送 null）＋2 条参数
                           （服务端按 paramKey 升序定序，端侧不重排；真实库当前仅 conversion_rate，mock 第二键
                           settlement_buffer_rate 供枚举下拉）；GET /billing/params 与 POST /billing/params/{key} 由 harness 就地变异，
                           `failNextBillingParamError` 注入 BILL_016/BILL_028）
  material.e2e.mjs        素材域验收流（清单契约字段（kind 裸值 + operator 两列）/status 单选·沉淀
                           时间闭区间（Instant UTC）·projectId 精确过滤/分页 1-based/详情抽屉（元数据 +
                           content 全文）/停用⇄启用按状态门控切换（抽屉 reload 二次回读——回执 summary
                           无 content）/删除（抽屉随行关闭 + 刷新后不可见）/失败透传 toast；#143 keyword
                           标题包含搜索＋项目可搜索下拉（GET /projects 选项源、projectId 精确、清空不传）
                           ＋projectName 可点击跳项目详情（列表·抽屉）＋读码 material:read 403／仅读无写入口
                           ＋写码 material:write 门控）
  skill.e2e.mjs           技能管理页验收流（#136 两签合并：技能列表／指派配置，默认首签、?tab= 直达＋
                           刷新保留＋切签加载、旧 /aiplatform/skill/assignment 404）
                           ＋技能列表（清单契约字段（无分页、内置在前、null 占位、可更新三态）/
                           #145 详情独立页 `/aiplatform/skill/:id`（列表详情钮／行点击／直达／返回／面包屑／
                           刷新保留定位；全字段 + frontmatter 四型值 + 正文全文 + scripts/ 资源折叠 +
                           `builtin:` 前缀路由段与 API 路径段 URL 编码＋回显还原；404 SKL_001 原文；详情动作
                           矩阵停用⇄启用／更新／卸载／留痕＋no-op 更新回执＋SKL_008 透传）/安装单步表单
                           （tag 手输落参 + 回执态不关窗 + 失败留窗 502 SKL_004）/列表动作矩阵门控（互斥 +
                           安装行专属）/停用⇄启用/卸载（详情页不可逆确认＋回列表行消失；409 SKL_008 透传）/显式更新（回执 from→to +
                           移除名单 + 终态行集 + from==to 幂等呈现 + 409 SKL_013 透传）/更新留痕
                           （按来源包 query 时间线倒序 + 空态））
                           ＋指派配置（#68：两签 label 端侧映射（#112 subagent 槽已拆）＋
                           切签/进入加载 GET 预填/选项表不列 builtin＋停用行可勾与警示色实态/
                           增减保存 PUT 整包＋toast 无确认＋回读刷新/空勾选＝清空/空→非空/
                           失败注入 400 SKL_011 透传；#112 撤预检：无预检钮＋全程零 precheck 请求）
                           ＋skill:read 读码门控（无读码列表与详情 403 零请求）＋skill:write 写码门控（缺写码：安装钮／行操作下拉／指派保存钮／详情动作钮不出现、读面与留痕照常）
  agent-config.e2e.mjs    智能体配置验收流（#146 详情独立页：列表两座行→`/aiplatform/agent/config/:agentKey`
                           （行点击／详情钮／直达／返回／面包屑；未知键 404 空态；边缘·工具面快捷入口）；四签
                           `?tab=config|traces|edge|tools` 直达／刷新保留／未收录回落首签＋模型配置清单页面级只拉一次；
                           配置签 / 变更留痕签 / 边缘签 / 工具签位于详情页；读码 agent-config:read 门控（列表与详情
                           无码 403 零请求）＋写码 agent-config:write 门控（仅 read 无保存／清空／回滚／增强开关 disabled）；
                           #69/#118/#127：两座 main/executor 无 designer＋页面级一次
                           模型配置清单/停用配置不可选＋已绑定停用警示/23 件读面（安全审核开关＋三上限
                           生效值/覆盖标记/代码缺省预览 0／180／500000000＋增强工具开关存储态＋无覆盖行
                           写者 null）/8 件全量 PUT（初始化拉齐＋未覆盖默认传 null＋0 显式保留＋空输入传
                           null＋未修改安全开关与上限携带当前值＋小数输入层拦截）/PRJ_034·074·075·093
                           透传＋显式单字段「清空覆盖」回落枚举默认/20 件留痕（八件对＋仅变化项＋（默认）
                           ＋上限 0 显不限）与 8 件旧快照回滚/边缘四把合一签（新件缺省不脏显＋refinement
                           无 precheck＋窄写 {modelConfigKey}＋显式清空回落 flash）/工具面 main＋executor
                           两行槽位（标题直读 slotName＋同名工具独立＋loading 互不串＋骨架锁死＋缺 toggle
                           码增强禁用）＋PUT /agent-tools/{slot}/{toolName} {enabled}＋成功 toast 回读＋
                           PRJ_034/037·035·036 失败透传且开关不回弹）
  contract.e2e.mjs        合同域验收流（#87 A 批 T1；#141 追平：清单契约字段（contractNo/orderId/
                           projectId/projectName mono/链接＋statusName tag＋version＋金额分格式化）/
                           五维筛选（status 多选逗号＋createdFrom·To＋keyword 合同号·项目名·所属
                           用户显示名大小写不敏感＋orderId/contractNo 精确）/分页 1-based/项目缺档
                           行如实 -/详情独立页 `/aiplatform/contract/:contractId`（列表跳转·可直达·
                           返回·面包屑；顶层 projectId/projectName 可跳项目详情；三段全字段含
                           needsUpdate tag＋范围快照冻结三段＋双方签署位·时点＋版本读面（#113）/
                           PRD 全文/transitions 时间线；404 ORD_020 原文）/七写双入口＋六态×动作
                           门控矩阵（草稿/签署态选项集互异）/advance 末边双签可观测门控＋failNext
                           竞态 409 ORD_027 透传/sign party 单选＋已落位 409 ORD_028 幂等拒透传/
                           record 五肢整组（v+1·needsUpdate 清零）/撤回作废独立码（contract:withdraw/
                           contract:void）＋二次确认弹窗（合同号・原因）＋原因必填＋取消留窗/
                           订单详情创建合同（contract:write 常给＋409 ORD_024 透传＋成功不跳转＋
                           orderId 筛选可达新行＋新合同详情冻结单版本与顶层项目）；读码 contract:read
                           门控与读写码独立矩阵；#113 七写口回执同带版本三件（wire 层逐口核））
  contract-fixtures.mjs   合同 fixtures（AiplatformContractSummary/Detail/TransitionResponse 形状——
                           #141 清单行与详情顶层带 projectId/projectName（缺档 0002 为 null 靶）、
                           六态 12 行（含撤回/作废同态不同动作对行）＋动作六类跨行全覆盖＋
                           Long id 恒 string；版本三件（#113）新合同（挂新单 009 的 0005/0006＋创建
                           新行）／遗留合同两态；harness 合同清单 mock 加 keyword（合同号·项目名·
                           所属用户显示名，所属用户经订单 fixtures 换算）；六写与创建变异由 harness
                           applyContract* 行·详情双端就地改（守卫族自然裁决：ORD_020/021/022/024/
                           025/027/028/031））
  provider-account.e2e.mjs 供应商账号域验收流（#88 初建＋#119 增量＋#123 全链改名＋#124 余额提醒＋#128 远端条目输入模态＋#145 详情独立页：列表行点击／详情钮 → `/aiplatform/provider/account/:providerKey`（非菜单本地路由；直达／返回／面包屑；`?tab=overview|alerts` 直达＋刷新保留＋未收录回落首签；单行读口 GET；404 PRJ_065 原文）；详情概览（账号资料全字段＋余额字段八件）／余额提醒签（告警条＋收件邮箱设置＋设置留痕）；头部行动作编辑／删除／拉取清单／变更留痕＋概览行动作立即查询余额／设阈值；菜单「供应商账号」/aiplatform/provider/account＋全链 /provider-accounts 新路径与新权限码＋零旧路径零旧路由负向＋清单无分页全量直灌（含 vendor
                           归一供应商列＋多账号 vendor≠providerKey＋掩码/未配置「—」两态＋enabled tag＋
                           种子行 operator '-'＋余额六列 8 字段两态：未查询/不可查/可用性 —/低余额·标红后端布尔）/
                           #124 顶部告警条（有告警逐条账号键·余额＋币种·阈值·标签·查询时间／无告警与读面失败隐藏／
                           收件邮箱 null 提示未配置）＋立即查询余额（POST balances/refresh 回执整列表替换不重拉 GET
                           ＋重读告警）＋设阈值弹窗（预填＋{threshold}＋回执刷新行＋重读告警＋PRJ_107/065/034 原文透传）＋
                           收件邮箱设置（保存/清空 {recipientEmail}＋回执刷新＋重读告警＋PRJ_108/034 透传＋清空后
                           告警条提示未配置）＋设置留痕抽屉（kindName 直读、id 数字、providerKey null「—」、旧值→新值、
                           追加新痕）＋provider-account:write 单写码门控（#135 原余额三写码并入：仅 read 隐藏全部写入口、read+write 全在场）/
                           创建 modal（5 件：vendor 缺省＝providerKey 同值、显式填
                           vendor、非法 400 PRJ_087 透传；apiKey 明文＝写面唯一明文口；POST 命令体验形状
                           不锚原文——铁律钉子）/更新 modal（4 件：vendor 留空＝保持现值、显式改 vendor、
                           baseUrl 终态替换预填、apiKey 留空＝保持、enabled 预填显式传）/换 key＋改 vendor
                           回读/删除 $dialog（被引用 409 PRJ_072＝4072 新文案「该供应商账号仍被模型配置或候选行
                           引用」自然＋竞态注入双路透传）/远端清单拉取（POST 真拉重开再拉＋wire 校验
                           trackedConfigKeys/staleConfigs/configKey 新命名在场旧命名不在场＋502 PRJ_077
                           错误态不静默＋key 空 400 PRJ_076）/对照 drawer（建议入库 tag＋status 如实转述＋
                           已入库键直读＋staleConfigs 过时区块＋#128 条目输入模态列标签/空数组「—」＋入库表单预填并
                           随 POST 携带 inputModalities 数组）/入库＝drawer 内嵌轻量表单（勾选＋行内语义键
                           →POST /model-configs＋409 PRJ_068 留建议态）/留痕 drawer（12 件时间倒序含
                           old/newVendor＋V80 前双 null 不脏显＋掩码对＋创建痕标注＋回滚预填 oldVendor/
                           oldBaseUrl 且 apiKey 恒空）＋全链明文负向钉子（读面/留痕）＋provider-account:read 读码门控（无码列表与详情 403 零请求））
  provider-account-fixtures.mjs 供应商账号 fixtures（AiplatformProviderAccount/Trace/RemoteCatalog/
                           ModelConfigResponse 形状＋#124 余额 8 字段样本与 BALANCE_ALERT_SETTINGS/
                           BALANCE_ALERT_TRACES（id 为 JSON number）/BALANCE_REFRESH_RESULTS——账号四行含
                           deepseek/deepseek-2 多账号 vendor 同填、
                           掩码/未配置·启停·种子 operator＋余额两态（未查询/低余额/标红/不可查）＋留痕 12 件含
                           old/newVendor 与 V80 前历史痕
                           ＋对照目录样本（trackedConfigKeys/staleConfigs/configKey＋#128 inputModalities 含空数组）+最小配置集 CONFIG_ROWS；
                           CRUD/入库/余额刷新与阈值/邮箱设置变异由 harness applyProviderAccount*/applyConfigCreate/
                           余额六口 mock 就地改，failNextBalance* 注入错误——
                           **apiKey 即入即掩（maskApiKey 单点），fixture 永不存明文**（铁律））
  sediment-draft.e2e.mjs  数据标注域验收流（#102 初建＋#119 增量＋#143 追平：队列三过滤＋keyword
                           标题包含匹配（购物车 → 1 行）＋1-based 分页（缺省 status=1 待办优先、清空切全部
                           看终态、重置回 1）/行含血统三件＋projectName（缺档 null「—」／可点击跳项目详情）
                           ＋slot 三把 main·executor·refinement「事后提炼」＋来源回溯四件 sourceProjectName
                           （可点击跳项目详情）·sourceVersionNo·sourceCommitHash·sourceSentence（全值＋存量
                           null 如实占位「—」不臆造 v0）＋inflightSlot 不在场＋列头「创建时刻」零「自荐」/
                           项目可搜索下拉（GET /projects 选项源、projectId 精确、清空不传）＋读码
                           sediment-draft:read 403／仅读无写入口＋写码 sediment-draft:write 门控/详情抽屉
                           （projectName＋来源项目名链接＋来源回溯四件＋无 inflightSlot＋findings 七键投影
                           ＋payload 占位＋正文 pre＋终态留痕四件）/激活（$dialog 文案红线）＋拒绝（reason
                           必填）＋改标签（同类别 no-op、无在途名额上限零 KNW_012、失败透传 KNW_009＋无条件刷新））
  sediment-draft-fixtures.mjs 数据标注 fixtures（AiplatformSedimentDraftSummary/DetailResponse 字段形状
                           ——15 行＝在途 11＋终态 4，覆盖 main/executor/refinement 三把 slot 与来源回溯四件
                           全值/存量全 null 两态；#143 projectName（项目 id/名对齐 project-fixtures；s2 缺档
                           null 靶）＋标题关键字靶；无 inflightSlot、无 KNW_012）
  model-config.e2e.mjs    模型配置域验收流（#146 详情独立页：列表行点击／详情钮→`/aiplatform/model/config/:configKey`
                           四签 `?tab=overview|candidates|candidate-traces|traces` 直达／刷新保留／未收录回落首签；
                           单行读口 GET；概览全字段＋编辑／删除＋已删除态（留痕跨行存活、删除痕回滚＝创建重建 POST）；
                           候选队列／编排留痕／配置变更留痕回滚全部收口详情页；不存在键 404 PRJ_066；读码
                           model-config:read 门控（零请求 403）＋写码 model-config:write 门控（创建／编辑／删除／
                           候选写／回滚）；#111——#554 改名整体替换模型档位域；#128 输入模态：清单标签/空数组
                           「未填」＋表单预填/增删/自定义＋创建与更新始终显式数组（清空 [] 不归一 null、
                           未修改携带当前数组）＋留痕 old/new 变化项与回滚预填（旧 null 按清空）＋候选队列；
                           无兼容期：
                           菜单「模型配置」＋路由 /aiplatform/model/config＋端点 /model-configs
                           ＋载荷 configKey/清单无分页全量直灌（configKey/modelName mono＋
                           displayName null 回落灰显＋停用配置＋深度思考开关列＋种子行
                           operator）/创建 modal（先建供应商账号再挂配置 400 PRJ_071 透传留窗＋
                           成功 POST 五肢全量 thinkingEnabled 缺省 false）/更新三肢终态替换
                           ＋displayName 空＝清空＋enabled/thinkingEnabled 显式传/删除 $dialog
                           （被绑定 409 PRJ_073 自然＋竞态注入；删成停留详情已删除态）/变更留痕签
                           时间倒序（五件对含深度思考开关）＋创建/删除痕/per-trace 回滚两路（行在＝
                           编辑预填旧值、PUT body＝old 五件；已删除态＝创建预填重建、POST body＝
                           删除痕 old 五件＋configKey；留痕跨行存活）/候选队列签（#139：priority 升序＋
                           主备前两名 tag/增 priority 留空＝追加队尾/改留空＝原地不动＋行级启停/
                           删压实＋回执＝整队列直接替换/最后一个候选 409 PRJ_092 透传/编排留痕签时间线））
  model-config-fixtures.mjs 模型配置 fixtures（AiplatformModelConfig/Trace＋Candidate/TraceResponse
                           形状——四行含停用配置/null displayName/深度思考开态/种子 operator/
                           被绑定配置＋#128 输入模态矩阵（双模态/单模态/空数组未填/旧痕 old null 靶），
                           留痕按 configKey 索引时间倒序六件对；候选队列 flash 两
                           候选（主备）＋pro 单候选（PRJ_092 靶）；harness applyConfig*/
                           applyCandidate* 就地变异行·留痕·队列，BOUND_CONFIG_KEYS 提供删除
                           引用守卫自然裁决，failNextConfigDelete 注入竞态）
  payment.e2e.mjs         付款核验域验收流（#89 A 批 T2；#140 订单详情独立页内嵌「付款核验」签——
                           切签挂载即加载/无计划 404 ORD_036 面板缺席＋toast 透传/计划详情三段全量（概览
                           顶层项目名与归属人四字段可点跳详情＋contractNo mono·总额·累计/节点表五态
                           statusName 直读＋附言码 mono＋开工门 tag＋部分核到账·还需支付＋到账时点·
                           流水号随行/凭证清单四张平面/留痕时间线新→旧跨节点/历史计划行收起态）/
                           `?tab=payment&nodeId=` 定位高亮/核验 modal（元转分＋arrivedAt ISO＋凭证清单选＋
                           channelRefNo＋basis——warning 二次确认后提交、足额自动转已到账＝harness 累计
                           核到账模拟、不足回待支付不清零）/打回 basis-only（回待支付＋钮随 4 态消失＋
                           留痕）/凭证下载（无信封二进制＋Content-Disposition）/节点录入整组替换
                           （空计划首录·重录按钮切换·附言码自合同号定格）/失败注入代表样 400 ORD_041＋
                           409 ORD_044 透传/payment:read·write·verify 三码门控）＋#142 待核验付款清单页
                           `/aiplatform/payment/pending`（非菜单本地路由直达／标题／面包屑 AI 平台→资金与成本→
                           待核验付款清单／返回工作台；首屏 GET /payment-nodes/pending page=1&size=10
                           1-based；12 行跨两页——服务端 submittedAt 升序原样呈现不重排、翻第 2 页
                           page=2&size=10 余两行；行字段齐全＋金额元＋时间格式化＋凭证张数；访客行不可点
                           显 ownerKindName、项目缺档显 -；无写按钮；行点击跳订单详情付款核验签
                           `?tab=payment&nodeId=` 高亮定位；项目名／归属账号跳对应详情；`?orderId=&nodeId=`
                           高亮目标行；空页 200 空态；无 payment:read 零请求 403、仅 payment:read 清单可读零写请求）
  payment-fixtures.mjs    付款核验 fixtures（AiplatformPaymentPlanDetail/Nodes/Verify/Reject
                           wire 形状——#140 计划详情顶层 projectId/projectName＋归属人四字段；
                           #142 PENDING_PAYMENT_NODES 12 行跨两页（文件内刻意乱序、harness 按 submittedAt
                           升序切片——账号/访客/项目缺档/多凭证样本）；
                           金额 Long 分恒 string；三单：PLAN_RICH 六节点五态全覆盖
                           （已到账/待核验×2/待支付/处理中/失败关闭——2/3 渠道保留位展示样本）
                           ＋部分核到账＋双凭证＋trails 三类＋history 一行、PLAN_EMPTY 空节点
                           （录入流靶）、无计划单（ORD_036 靶）；三写变异由 harness
                           applyPaymentNodes/Verify/Reject 就地改——verify＝provider 全额判定
                           镜像（settled≥amount 转已到账、不足回待支付），守卫族
                           ORD_036/037/038/039/041/042/044/045 自然裁决）
  production-handoff.e2e.mjs 生产承接域验收流（#92 A 批 T3：项目详情独立页「生产承接」页签按 production:read 显隐/
                           四段 null「—」＋#138 项目名 projectName 直读（null 如实「—」）＋两态 statusName 直读
                           ＋留痕新→旧与系统建档/update 五字段整组替换（空段 null＋预计开始本地 ISO＋basis 必填）
                           ＋回执详情与时间线直填无二次 GET/advance $dialog 必填依据＋409 PRJ_056 透传＋生产中
                           按钮消失/needs-user-supplement 受控开关＋取消确认零请求＋data=null 回执 toast 后一次
                           回读；盖帽布尔三态（#97 接线）：详情 null＝未发版窗口明示未知、显式 false 真值直读
                           非未知，已确认值由父详情页跨切签保留）
  production-handoff-fixtures.mjs 生产承接 fixtures（AiplatformProductionHandoffResponse 形状——
                           两项目覆盖待安排生产/生产中、projectName 有值/null、四段有值/全 null、
                           信息更新/推进/系统建档留痕；update/advance 由 harness 就地追加留痕并回完整
                           detail，supplement 回 data=null）
  flywheel-fixtures.mjs    飞轮三个数 fixtures（AiplatformFlywheelStatsResponse 自定义分页形状——
                           25 项目行按 projectId 倒序含 10 有命中＋15 无命中、total JSON string "25"、
                           全量 summary 六件口径（E2E 独立字面量断言）、空数据零值与 400 错误信封靶；
                           #143 harness 按 keyword 项目名包含过滤重算 total／summary，首行
                           projectId/name 对齐 project-fixtures 兼 projectName 跳详情靶）
  knowledge.e2e.mjs        知识观测页验收流（#136 三签合并：命中留痕／向量健康／飞轮三个数，默认首签、
                           ?tab= 直达＋刷新保留＋切签加载、旧 /aiplatform/flywheel 404）
                           ＋命中留痕（#117：行内 tag 区分三态（已命中＋四件/无命中「真没有」/已降级
                           「服务挂了」）/projectId 可搜索项目下拉精确（GET /projects 选项源、查无空 200、
                           清空不传）＋from·to 检索时间闭区间含两端（ISO Instant UTC）＋组合与重置＋
                           projectName 行呈现/缺档 null「-」/可点击跳项目详情/1-based 分页与改页大小/
                           零 sorter＋零 sort 参数/留痕 400 透传 toast 无重试死循环）
                           ＋向量健康（置顶健康卡三件（available/checkedAt/elapsedMs JSON string，探活
                           失败 200 呈不可用而非报错页、HTTP 502 走报错态与 toast））
                           ＋飞轮三个数（#116：上方 summary 有命中·无命中两组对比卡全量口径（翻页与改
                           页大小恒不变）/下方分页表行七件逐格校验（含无命中全零行与非零修改轮行）/
                           total JSON string 喂入分页器＋1-based 翻页与改页大小/表格零 sorter＋全程零
                           sort 参数/空数据零值不报错/400 透传 toast 无重试死循环；#143 keyword 项目名
                           包含匹配→total／summary 随筛选后口径＋重置还原＋projectName 可点击跳详情）
                           ＋缺 knowledge:read 门控（#135 飞轮并入、#136 三签共用：零请求＋403 提示；
                           #143 无码项目下拉同样不发 /projects）
  knowledge-fixtures.mjs   知识观测 fixtures（AiplatformVectorHealthResponse 可用/不可用两态＋
                           PageResponse<AiplatformKnowledgeRetrievalResponse> 12 行含三态与精确闭区间
                           上下界靶＋400/502 错误信封靶；#143 行补 projectName〔项目 id/名对齐
                           project-fixtures，行 011 缺档 null 靶〕）
  run-records.e2e.mjs      生成过程统计域验收流（#121：V30 菜单叶 340 侧栏可见＋直达
                           /aiplatform/run/records/一页五聚合口同发且缺省窗口零参数＋生效窗口
                           回显/错误类别行五件＋按项目分布 tag 点击下钻＋未归类排前文案/三信号
                           三态（17.00% 有率·0.00% 真 0%·分母 0「-」不伪装）/耗时四桶 HTML 条形
                           ＋命令动作降序＋交回/分位中位·p90＋双币种费用/按日升序含 unknown 老档桶
                           与无费用日如实空/窗口·runType·version 五口同绑＋projectId·runKind 仅
                           errors 携带/version 查无六口空形不伪装/下钻抽屉 stats 摘要 chips＋错误
                           类别 tag＋#677 前老档行 stats null「老档无统计」/500 透传 toast 无重试
                           死循环/缺 run-records:read 零请求＋403 提示；daterange pair input 宽
                           随内容自适应——空 input 宽 0，键盘输入 Tab 跳止日再输；#144 byProject[]
                           补 projectName 呈现〔缺档 null 降级只显 projectId〕＋ projectId 筛选改可
                           搜索项目下拉〔选项源 GET /projects 远程搜索，提交精确、清空不传，仅 errors
                           携带〕）
  run-records-fixtures.mjs 生成过程统计 fixtures（六 Response 形状——errors 三行变体两筛靶＋
                           signals 三态＋time 四桶九动作＋dist 双币种＋daily 两日含空费用日＋
                           PROJECT_RUNS 3 行含 #677 前老档 stats null；version 查无＝六口空形
                           靶＋500 错误信封靶；#144 byProject 补 projectName〔对齐 project-fixtures，
                           ERRORS_FIX 含缺档 projectName:null 靶〕）
  capability-config.e2e.mjs 能力配置域验收流（#146 详情独立页：入口列表两能力行（displayName／能力键／候选数／
                           首选候选）→行点击／详情钮进 `/aiplatform/capability/config/:capabilityKey`（直达／返回／
                           面包屑）；无单行读口由 `GET /capability-configs` 清单取数＋不存在能力键 404 空态零请求；
                           两签 `?tab=candidates|traces` 直达／刷新保留／未收录回落首签；候选队列增改删／刷新／编排
                           留痕移入详情页；读码 capability-config:read 门控（无码 403 零请求）＋写码
                           capability-config:write 门控；#125：菜单叶 350「能力配置」直达 /aiplatform/capability/config
                           ／入口列表两能力行标题直读 displayName（联网搜索／网页抓取）＋候选表 priority 升序、
                           priority=1「首选」、停用行如实、掩码 key/空写者占位、无 apiKey 明文／新增候选
                           （优先级留空追加队尾＋启停缺省开、显式插位＋停用）／编辑（换账号键、启停、优先级
                           移动；留空保持现值）／删除确认后整队列替换（可删空＋空态）／刷新队列读
                           GET /{capabilityKey}/candidates／编排留痕签时间倒序＋按变化项过滤（优先级·
                           账号键·启停各独立）+ 新增/删除标签 + 进入留痕签才拉取、写后重进回读／错误透传
                           PRJ_034·071·095·096·097·098·099 原文＋表单失败留窗重试／#135 三写收拢
                           capability-config:write 单写码门控＋无 read 零请求 403 回退）
  capability-config-fixtures.mjs 能力配置 fixtures（AiplatformCapabilityConfig/Candidate/CandidateTrace
                           形状：web_search 3 候选——首选种子行 operator null／陈运营写者／停用且掩码 null
                           「—」；web_fetch 1 候选 deepseek-2 vendor=deepseek 归一靶（可删空）；留痕 4 痕
                           三字段各自独立变化＋创建痕；harness applyCapability{Create,Update,Delete} 就地
                           变异（候选快照从供应商账号行派生、apiKey 恒掩码）＋failNextCapabilityError 注入
                           PRJ_034/095/096/097 透传靶、自然守卫 PRJ_071/098/099）
  safety-record.e2e.mjs    审核计数域验收流（#126：V33 菜单叶 360「审核计数」侧栏可见＋直达
                           /aiplatform/safety/record／初始 query 不带 type·from·to／表格按回执顺序 9 行
                           （周倒序、同周类型升序）＋weekStart mono＋类型中文标签＋count 数字直读
                           （1234 不千分位、0 不空）／类型下拉四项映射＋可清空不带 type／时间窗可留空、
                           选定 UTC Z ISO Instant 半开 [from,to) 出站／无数据 [] 空态／筛选变化重查／
                           400 类型非法与 404 绑定失败 toast 原文无重试死循环／缺 safety-record:read
                           零请求＋403 回退）
  safety-record-fixtures.mjs 审核计数 fixtures（AiplatformSafetyRecordWeeklyCountResponse 三件：
                           三周 × 四类型 9 行样本＋1234 直读靶＋0 值靶＋时间窗 UTC 边界靶＋
                           空数组窗口靶＋400/404 错误信封靶）
```

技能域 fixtures 一并承载指派态（`SKILL_ASSIGNMENTS` 两槽初始指派——PUT 由 harness 就地整包替换，
回读如实）；指派 mock 分支先于 `/skills/{id}` 匹配（`/skills/assignments/{slot}` 路径同前缀）。

账号档案嵌件已随 #140 彻底退场（组件、旧读口 `GET /aiplatform/accounts/{externalId}` 与 `account:read`
码删除）；订单/项目域 E2E 均保留「无账号档案区／零 `/accounts/` 调用」负向断言。

## 为新域加 E2E（T2–T7 照此扩展）

1. `support/<domain>-fixtures.mjs`：fixtures 字段对照 api-docs 对应 `*Response` schema 逐个核对。
2. `harness.mjs` 的 mock 安装器加该域端点分支（参照订单域 `listResponse` 的筛选/分页切片）。
3. `<domain>.e2e.mjs`：验收流按该票 acceptance criteria 展开。

## 口径备忘

- 登录走真实 UI（`/auth/login` → mock token → 守卫 → `/menus/my` 动态菜单），不直种 localStorage。
  #134 起 `/menus/my` 的 `home` 为 `null`、首可见叶为工作台叶（sort 1）→ 登录默认落 `/workbench`；各域 E2E 登录后先断言工作台落点（AI 平台目录非当前路径默认折叠，需点开 AI 平台→二级目录（#135）再断言叶子菜单）再 `page.goto` 目标页。
- 列表筛选断言看 `calls` 里最后一次清单请求的 query（订单 `status` 多选断言**解码后**为逗号单值 `1,5`；项目 `status` 三档单选**单值** `1`/`3`，两域有意不同）。
- 写失败 toast 断言透传 message 原文（mock 抛 409 + 数字业务码，形如 `订单已支付或已终结，无法报价（ORD_007）`）。
- 源码包/文件包为二进制流（`application/gzip`），mock 用 `zlib.gzipSync` 生成真 gzip 字节。
- 跨页导航用 `page.goto` 直达，不点侧栏菜单——动态路由模式下菜单点击与 addRoute 时序竞态，
  可能弹回默认首页（工作台 /workbench；订单域 E2E 登录后 goto 订单页；菜单渲染断言保留，链路 seam #57 已证）。
- 收口对账（#131）：harness 的 `/menus/my` 种子与本地 BFF 真实响应 20 张 AI 叶逐字段一致（id／菜单名／
  路由键／路径／组件／图标／i18n 键／sortOrder，含叶 200 `/aiplatform/price/entry`、230
  `/aiplatform/skill/assignment`、270 新键、350、360）。#135 起换成分组树：AI 平台下 5 个二级目录
  （370–374）＋既有 17 叶与真实 `/menus/my` 逐字段对齐；#136 起退役三叶 230/310/320 已从树移除（能力
  并入技能管理／单价表／知识观测页签），权限种子 46 个新码（读按域、写按域 `:write`、敏感动作独立码）；
  侧栏分组／目录路径适配回归见 project.e2e 第 1 节。
- 页签合并页（#136）用 query `tab` 定位（`?tab=assignment` / `?tab=time-band` / `?tab=health|flywheel`）：
  切签写回 query（`router.replace`）、刷新/直达保留、缺省落首签；旧独立路由不加重定向，深链原地 404。
- 复杂对象独立详情页（#137 起）挂本地非菜单路由（`src/router/routes/local-detail-routes.ts`，随动态模式常量
  路由一起注册、不进菜单树、仍要求登录）；页内读码门控（无码零请求＋403 提示），面包屑靠 `meta.activeMenu`
  指向列表叶补全；页签仍用 `?tab=`（用户详情＝`overview|billing|actions|projects`；#138 项目详情＝
  `overview|conversation|prd|versions|files|production|billing`；#145 供应商账号详情＝`overview|alerts`，缺省首签 overview，
  无读码页签隐藏且深链回落概览；#145 技能详情 `/aiplatform/skill/:id` 路由参数正则排除退役深链 `assignment` 保持 404，
  opaque 柄含 `builtin:` 前缀时路由段与 API 路径段均 `encodeURIComponent` 编码、harness 解码还原；
  #146 模型配置详情＝`overview|candidates|candidate-traces|traces`、能力配置详情＝`candidates|traces`（缺省首签
  candidates，能力键不存在走 404 空态）、智能体配置详情 `/aiplatform/agent/config/:agentKey`＝
  `config|traces|edge|tools`（缺省首签 config，未知键走 404 空态））。
  `authOverride.permissions` 传**权限码字符串数组**（非对象数组，`hasAuth` 直查 `buttons.includes`）。
