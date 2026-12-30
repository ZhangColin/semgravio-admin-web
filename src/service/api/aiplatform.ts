/**
 * AI 平台管理 API（#56/#57/#58/#61）——admin BFF `/api/admin/aiplatform/**`（前端只调 admin 后端，不直连 provider）。
 *
 * 订单域（T1 tracer bullet，6 端点）。契约正本 = admin :8081 `/v3/api-docs`：
 * - 分页全链 1-based（ADR-0012）：`page` 直传零 ±1。
 * - `status` 多选：逗号分隔单值（`status=1,5`——BFF 拼串透传 provider 签名协议，
 *   `status=1&status=2` 重复键会被 provider 签名丢弃，故不能交给 axios 默认数组序列化）。
 * - 写操作身份不进 body——经 admin 出站 `X-User-Id`/`X-User-Name` 自动注入，provider 落操作者列。
 * - 三写成功回执 `OrderWriteAck`（前端不回读此体，自行回详情 + 刷列表）。
 * - 源码包 = tar.gz 二进制流（**无 ApiResponse 信封**）：`responseType: 'blob'`，
 *   失败信封（content-type json）由 @sa/axios 自动 blob→json 走 onError 统一 toast。
 *
 * 项目域（T2，6 读端点；#138 追平七维检索＋详情独立页）。与订单域有意不同：status **三档单选单值直传**
 * （全部/进行中/已归档，无逗号拼接）；详情七页签数据各自独立端点、详情独立页按页签懒加载；对话史/PRD/版本
 * 无分页（全量数组）。资金签只读 `GET /projects/{projectId}/billing`＋扣减源修改新路径
 * `POST /projects/{projectId}/billing/deduction-source`（旧混合写口与旧扣减源路径已删）。
 *
 * 项目交付物文件区（T3，3 端点）：文件树只列文件（目录由前端按路径段合成）、内容点读、
 * 文件包 tar.gz 二进制流（同订单源码包——无信封 `responseType: 'blob'`）。文件区挂项目不挂订单：
 * 未下单项目可浏览、归档项目照读。
 *
 * 沙箱域（T4，6 端点）：期望态/实态两列如实分示（漂移=期望运行而实态无容器，actual=3 即捞漂移清单）；
 * 四写均无 body、响应＝动作后的观测详情（WorkspaceDetail）——区别于订单 OrderWriteAck，
 * 响应即新事实，前端直接回填抽屉免二次回读 + 刷列表。实态/卷大小逐行现场探查（docker 子进程）。
 *
 * 成本域（T5，4 读端点）：时间窗 from/to 必填（ISO-8601 Instant UTC 带 Z，半开 [from,to)）——
 * BFF 不设默认窗口、缺参 400，前端显式传窗（默认最近 30 天、变更即重查）。五档 token 为
 * primitive long → JSON 数字（区别于金额 Long-string 口径）；cost{} 暂缓渲染（REQ-20 #75）。
 *
 * 单价表域（T6，3 端点）：清单（现行+历史行全量，provider/model 精确等值过滤）+ 原子改价（同事务
 * 关当前行开新行，effectiveFrom 可未来时点=预发布）+ 停用（即时关行不接新行）。无「开行」端点——
 * 种子脚本通道不暴露，web 改价只走原子 reprice。unitPrice 响应 string / 请求 number（REQ-20 #75）。
 *
 * 素材域（T7，5 端点）：知识治理面——清单（status 单选/沉淀时间闭区间 Instant UTC/来源项目 id 精确）
 * + 详情（元数据 + content＝块按 seq 空行拼接全文）+ 停用⇄启用（可逆开关、重复幂等）+ 删除
 * （不可逆治理移除、不动来源项目；回执＝删除前终态）。三写回执是 summary（区别于沙箱域回执＝
 * 观测详情——summary 无 content，抽屉开着须二次回读详情）。kind 为 string 裸值（v1 恒 "PRD"）。
 *
 * 技能域（#67 技能管理，技能线 8 端点）：git 仓库快照安装治理面——清单（内置＋安装同权、不分页、
 * 内置在前）+ 详情（frontmatter 全量＋正文全文＝审核面）+ 安装/卸载/停用⇄启用/显式更新/更新留痕。
 * id 为 opaque 串两形制（builtin: 前缀 / TSID 十进制串）路径段直传；安装命令无 tag/ref（版本恒＝
 * 装时 HEAD）；updateAvailable 展示性标记不门控更新；回执三形（install＝条目数组 / 卸载·启停＝
 * 单个 summary / update＝from→to＋移除名单＋终态行集）。
 *
 * 指派域（#68 指派配置，技能线 assignments 2 端点）：每职能槽位一个 GET/PUT——PUT 整包替换
 * （清单即终态、空＝清空），回执＝替换后读面（含停用行，「指派了但已停用」实态）；前端 toast＋
 * 回读刷新。装配生效＝动态查库（变更后下一轮自然生效）。
 *
 * 智能体配置域（#69 初建；#118 重设改版；#127 追平——agent-configs 3 + agent-tools 3 端点）：两座智能体
 *   （main/executor）systemPrompt/模型配置/内容安全审核开关/生成上限三件覆盖态编辑＋变更留痕时间线
 *   （回滚＝old 八件快照写回，无专用端点）；工具面 main＋executor 两行槽位、同名增强工具各自独立，
 *   槽位写口 PUT /agent-tools/{slot}/{toolName}（旧 /{toolName} 等价 main）。保存 8 件全量回传
 *   （未覆盖且等于默认传 null、0 显式保留、空输入传 null；安全开关与三上限携带当前值防误翻/误清）；
 *   工具开关窄幅写口（agent-tool:toggle 码）。
 *
 * 合同域（#87 A 批 T1，9 端点）：六态人工承接（1 准备中→2 待核对与签署→3 签署进行中→4 签署
 *   完成，末边须双方均签；旁落 5/旁支 6 终态不删、重建换新号）。清单四维检索同订单域形制
 *   （status 多选逗号单值/createdFrom·To 本地串/orderId/contractNo）；详情三段＝contract 全
 *   字段（needsUpdate 派生标志＋范围快照冻结三段＋双方签署位/落签时点）＋PRD 全文＋transitions
 *   新→旧。七写守卫全在 provider（ORD_02x 透传不判码）；七写回执均＝单段合同体（非三段
 *   detail）——前端不消费：toast＋详情回读＋列表刷新。创建重建无请求体（冻结集取现值）。
 *
 * 供应商账号域（#88 初建／#123 全链改名／#124 余额提醒，provider-accounts 7＋配置入库 1 端点＋余额提醒六口）：供应商账号（providerKey＝协议路由前缀）
 *   CRUD/远端清单拉取对照/变更留痕＋余额刷新/告警读面/收件邮箱设置读写/设置留痕/阈值设置——
 *   清单无分页全量直灌（技能页先例）；apiKey 全链只写
 *   不读明文（读面/留痕恒掩码尾 4 位，null＝未配置）；更新缺省肢＝保持现值（apiKey 留空＝
 *   保持的 round-trip 安全语义）；远端拉取每次全量真拉无缓存、对照目录驱动「勾选入库」
 *   （复用配置创建写口 POST /model-configs——跨域码 model-config:create）。
 *
 * 模型配置域（#111——model-configs 6 端点，#554 档位域整体改名、旧路径不留双写）：
 *   configKey＝语义键（绑定引用腿——升模型版本/换供应商＝改配置行指向而全部绑定自动跟上）；
 *   清单按语义键序无分页；更新三肢终态替换＋enabled/thinkingEnabled 缺省＝保持（displayName
 *   空＝清空回落语义键，与供应商账号 apiKey「留空＝保持」有意不同）；深度思考开关 Boolean 装箱
 *   （创建缺省 false＝显式关、更新缺省＝保持现值、留痕 old/newThinkingEnabled）；删除被绑定
 *   引用拒 409 PRJ_073（临时下线用停用不删行）；留痕 append-only 跨行存活，回滚＝旧值快照
 *   写回（行在＝PUT、行已删＝按旧值重建——前端形态＝预填表单非直接 PUT）。单行 GET 与清单行
 *   同形且清单即全量，不另设调用面（供应商账号页同口径）。
 *
 * 候选队列域（#111／BFF #139，candidates 5 端点）——模型配置子资源挂
 *   /model-configs/{configKey}/candidates：候选身份＝供应商账号×实际模型名（队列内唯一 409
 *   PRJ_091）；priority 升序＝队列序（小者先、主备＝前两名；增缺省＝追加队尾、改缺省＝
 *   原地不动）；最后一个候选不可删（409 PRJ_092——整队下线走配置停用）；**增/改/删回执
 *   同形＝整队列**（编排结果一次可见，抽屉内直接替换本地队列）。写码 candidate:* 三码，
 *   读复用 model-config:read。
 *
 * 付款核验域（#89 A 批 T2，5 端点）：嵌订单详情独立页「付款核验」签（无独立页——付款域无统一
 *   顶层路径，照 provider 路由原形挂 orders/{orderId}/payment-plan* 与 payment-vouchers）。
 *   节点五态（v1 只走凭证核验 1→4→5）/全额判定/打回守卫/重录窗口全由 provider 裁决
 *   （ORD_03x/04x 透传不判码）；全额判定归 provider 前端不预判、节点录入不预判重录窗口；
 *   三写回执＝PaymentPlan 现值（不含 trails/history）——不消费：toast＋回读 detail；
 *   凭证内容＝二进制无信封 blob（Content-Disposition 文件名透传，源码包先例）。
 */
import { request } from '../request';

/** GET /aiplatform/orders——订单清单（五维检索：status 多选/创建时间区间/ownerAccountId/orderId 精确/keyword）。 */
export function fetchGetAiplatformOrderList(params: Api.Aiplatform.OrderSearchParams) {
  const serialized: Record<string, unknown> = { ...params };
  if (params.status?.length) {
    serialized.status = params.status.join(',');
  } else {
    delete serialized.status;
  }
  return request<Api.Common.PageResponse<Api.Aiplatform.OrderSummary>>({
    url: '/aiplatform/orders',
    method: 'get',
    params: serialized
  });
}

/** GET /aiplatform/orders/{id}——订单详情（价目史 append-only 全量新→旧 + PRD 快照）。 */
export function fetchGetAiplatformOrder(id: string) {
  return request<Api.Aiplatform.OrderDetail>({ url: `/aiplatform/orders/${id}`, method: 'get' });
}

/** POST /aiplatform/orders/{id}/quote——提交报价（已报价态重复提交＝改价）。 */
export function fetchQuoteAiplatformOrder(id: string, data: Api.Aiplatform.QuoteOrderCommand) {
  return request<Api.Aiplatform.OrderWriteAck>({ url: `/aiplatform/orders/${id}/quote`, method: 'post', data });
}

/** POST /aiplatform/orders/{id}/scope——范围三段整组替换（限未支付；回执不消费，回读详情）。 */
export function fetchEnterAiplatformOrderScope(id: string, data: Api.Aiplatform.OrderScopeCommand) {
  return request<Api.Aiplatform.OrderWriteAck>({ url: `/aiplatform/orders/${id}/scope`, method: 'post', data });
}

/** POST /aiplatform/orders/{id}/cancel——运营取消（限未支付态，reason 必填）。 */
export function fetchCancelAiplatformOrder(id: string, data: Api.Aiplatform.CancelOrderCommand) {
  return request<Api.Aiplatform.OrderWriteAck>({ url: `/aiplatform/orders/${id}/cancel`, method: 'post', data });
}

/** POST /aiplatform/orders/{id}/retry-archive——重试归档（已支付未归档卡单补归档）。 */
export function fetchRetryArchiveAiplatformOrder(id: string) {
  return request<Api.Aiplatform.OrderWriteAck>({ url: `/aiplatform/orders/${id}/retry-archive`, method: 'post' });
}

/** GET /aiplatform/orders/{id}/source-package——源码包 tar.gz 二进制流（无信封，成功返回 Blob）。 */
export function fetchDownloadOrderSourcePackage(id: string) {
  return request<Blob, 'blob'>({ url: `/aiplatform/orders/${id}/source-package`, method: 'get', responseType: 'blob' });
}

/** GET /aiplatform/projects——项目清单（七维检索：status 三档单选/创建时间区间/ownerAccountId/projectId 精确/keepRunning 三态/keyword/containerStatus）。 */
export function fetchGetAiplatformProjectList(params: Api.Aiplatform.ProjectSearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.ProjectSummary>>({
    url: '/aiplatform/projects',
    method: 'get',
    params
  });
}

/** GET /aiplatform/projects/{id}——项目详情（归属人四字段 + 预览链接 + 容器状态 + 订单引用双档 + 成本指针 + 工作区引用）。 */
export function fetchGetAiplatformProject(id: string) {
  return request<Api.Aiplatform.ProjectDetail>({ url: `/aiplatform/projects/${id}`, method: 'get' });
}

/** GET /aiplatform/projects/{id}/keep-running-actions——项目「保持运行」开关操作记录（分页 1-based，新在前；404 PRJ_001 原文透传）。 */
export function fetchGetAiplatformProjectKeepRunningActions(id: string, params: { page: number; size: number }) {
  return request<Api.Common.PageResponse<Api.Aiplatform.KeepRunningAction>>({
    url: `/aiplatform/projects/${id}/keep-running-actions`,
    method: 'get',
    params
  });
}

/**
 * PUT /aiplatform/projects/{id}/keep-running——保持运行开关（#132，admin #159＝aiplatform #739–#743）。
 * body `{ enabled, note? }`；幂等；响应＝更新后的项目详情（含 keepRunningStarting 正在启动标记）——
 * 直填详情免回读。错误信封（409 PRJ_111 未生成过系统／400 PRJ_110 备注超长／400 PRJ_109 操作者缺失）
 * 走全局 onError 原文透传。
 */
export function fetchSetAiplatformProjectKeepRunning(id: string, data: Api.Aiplatform.ProjectKeepRunningPayload) {
  return request<Api.Aiplatform.ProjectDetail>({ url: `/aiplatform/projects/${id}/keep-running`, method: 'put', data });
}

/** GET /aiplatform/projects/{id}/conversation——对话史（全量同序 id 升序=对话序；REQ-20 载荷跳过只渲染 text/kind/answered/at）。 */
export function fetchGetAiplatformProjectConversation(id: string) {
  return request<Api.Aiplatform.ConversationEntry[]>({ url: `/aiplatform/projects/${id}/conversation`, method: 'get' });
}

/** GET /aiplatform/projects/{id}/prd——PRD 全文（工作区直读；未产出 404 PRJ_015 走 onError 透传 toast）。 */
export function fetchGetAiplatformProjectPrd(id: string) {
  return request<Api.Aiplatform.PrdContent>({ url: `/aiplatform/projects/${id}/prd`, method: 'get' });
}

/** GET /aiplatform/projects/{id}/versions——版本列表（git log 新→旧；零版本=空列表非错误）。 */
export function fetchGetAiplatformProjectVersions(id: string) {
  return request<Api.Aiplatform.VersionSummary[]>({ url: `/aiplatform/projects/${id}/versions`, method: 'get' });
}

/** GET /aiplatform/projects/{id}/versions/{ref}——版本详情（锚定收尾卡 closing，可空兜底）。 */
export function fetchGetAiplatformProjectVersionDetail(id: string, ref: string) {
  return request<Api.Aiplatform.VersionDetail>({ url: `/aiplatform/projects/${id}/versions/${ref}`, method: 'get' });
}

/** GET /aiplatform/projects/{id}/files——文件树（[{path,size}] 只列文件，目录由前端按路径段合成；归档项目照读）。 */
export function fetchGetAiplatformProjectFiles(id: string) {
  return request<Api.Aiplatform.ProjectFiles>({ url: `/aiplatform/projects/${id}/files`, method: 'get' });
}

/** GET /aiplatform/projects/{id}/files/content?path=——文本文件内容（path 为文件树条目原样回传；机密/超 1MiB/非文本拒读由 provider 全裁决，HTTP 非 2xx）。 */
export function fetchGetAiplatformProjectFileContent(id: string, path: string) {
  return request<Api.Aiplatform.FileContent>({
    url: `/aiplatform/projects/${id}/files/content`,
    method: 'get',
    params: { path }
  });
}

/** GET /aiplatform/projects/{id}/files/package——文件包 tar.gz 二进制流（无信封，成功返回 Blob；sealed=-archive/未封存=-source 文件名由 provider 经 Content-Disposition 透传）。 */
export function fetchDownloadProjectFilesPackage(id: string) {
  return request<Blob, 'blob'>({ url: `/aiplatform/projects/${id}/files/package`, method: 'get', responseType: 'blob' });
}

/** GET /aiplatform/projects/{id}/production-handoff——生产承接全量面（两态/四段/留痕新→旧）。 */
export function fetchGetAiplatformProductionHandoff(projectId: string) {
  return request<Api.Aiplatform.ProductionHandoff>({
    url: `/aiplatform/projects/${projectId}/production-handoff`,
    method: 'get'
  });
}

/** POST /aiplatform/projects/{id}/production-handoff/update——信息五字段整组替换（回执同详情，直填免回读）。 */
export function fetchUpdateAiplatformProductionHandoff(projectId: string, data: Api.Aiplatform.ProductionUpdateCommand) {
  return request<Api.Aiplatform.ProductionHandoff>({
    url: `/aiplatform/projects/${projectId}/production-handoff/update`,
    method: 'post',
    data
  });
}

/** POST /aiplatform/projects/{id}/production-handoff/advance——待安排生产→生产中（回执同详情，直填免回读）。 */
export function fetchAdvanceAiplatformProductionHandoff(projectId: string, data: Api.Aiplatform.ProductionActionCommand) {
  return request<Api.Aiplatform.ProductionHandoff>({
    url: `/aiplatform/projects/${projectId}/production-handoff/advance`,
    method: 'post',
    data
  });
}

/** POST /aiplatform/projects/{id}/production-handoff/needs-user-supplement——盖帽置位/清零（回执 data=null，toast＋回读）。 */
export function fetchSetAiplatformProductionSupplement(projectId: string, data: Api.Aiplatform.ProductionSupplementCommand) {
  return request<null>({
    url: `/aiplatform/projects/${projectId}/production-handoff/needs-user-supplement`,
    method: 'post',
    data
  });
}

/** GET /aiplatform/projects/{projectId}/billing——项目余额与扣减源只读（项目池可 null；404 PRJ_001 原文透传）。 */
export function fetchGetAiplatformProjectBilling(projectId: string) {
  return request<Api.Aiplatform.ProjectBilling>({
    url: `/aiplatform/projects/${projectId}/billing`,
    method: 'get'
  });
}

/** POST /aiplatform/projects/{projectId}/billing/deduction-source——扣减源调整（不动账；source=1 须带 accountId；billing:deduction-source）。 */
export function fetchReselectAiplatformProjectDeductionSource(
  projectId: string,
  data: Api.Aiplatform.BillingReselectSourceCommand
) {
  return request<Api.Aiplatform.BillingActionResponse>({
    url: `/aiplatform/projects/${projectId}/billing/deduction-source`,
    method: 'post',
    data
  });
}

/** POST /aiplatform/billing/params/{paramKey}——计费运营参数调整（回执 data null；billing:param）。 */
export function fetchAiplatformBillingAdjustParam(paramKey: string, data: Api.Aiplatform.BillingAdjustParamCommand) {
  return request<null>({
    url: `/aiplatform/billing/params/${encodeURIComponent(paramKey)}`,
    method: 'post',
    data
  });
}

/**
 * POST /aiplatform/projects/{id}/reclaim——项目级一键回收（#105，BFF #129 镜像 aiplatform
 * #490/ADR-0045）：项目连同工作区全删（在飞 run 先级联停止→工作区销毁→prj_* 真删级联，
 * 受理即删）。回执同形（ReclaimResponse，工作区级 projectRow 恒 UNTOUCHED、项目级如实三态）。
 * 错误：项目不存在 404 PRJ_001（信封 code=4001）；销毁自身失败 500（未成不留痕，可重试）
 * ——信封原样透传走 onError。
 */
export function fetchReclaimAiplatformProject(id: string) {
  return request<Api.Aiplatform.ReclaimResponse>({ url: `/aiplatform/projects/${id}/reclaim`, method: 'post' });
}

/** GET /aiplatform/workspaces——沙箱清单（desired/actual 单选可组合＋projectId 精确；分页 1-based，size 上界 100——实态逐行探查，观测页不必贪大）。 */
export function fetchGetAiplatformWorkspaceList(params: Api.Aiplatform.WorkspaceSearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.WorkspaceSummary>>({
    url: '/aiplatform/workspaces',
    method: 'get',
    params
  });
}

/** GET /aiplatform/workspaces/{id}——沙箱详情（清单行超集：网络名/置备失败原因/封存包寻址键/审计列/中间件资源）。 */
export function fetchGetAiplatformWorkspace(id: string) {
  return request<Api.Aiplatform.WorkspaceDetail>({ url: `/aiplatform/workspaces/${id}`, method: 'get' });
}

/* 四写（均无 body；响应＝动作后的观测详情——前端回填抽屉 + 刷列表，不二次回读）。 */

/** POST /aiplatform/workspaces/{id}/wake——唤醒（等就绪；封存态走深度唤醒，漂移行幂等重建）。 */
export function fetchWakeAiplatformWorkspace(id: string) {
  return request<Api.Aiplatform.WorkspaceDetail>({ url: `/aiplatform/workspaces/${id}/wake`, method: 'post' });
}

/** POST /aiplatform/workspaces/{id}/hibernate——强制休眠（立即删容器保卷；已休眠幂等成功）。 */
export function fetchHibernateAiplatformWorkspace(id: string) {
  return request<Api.Aiplatform.WorkspaceDetail>({ url: `/aiplatform/workspaces/${id}/hibernate`, method: 'post' });
}

/** POST /aiplatform/workspaces/{id}/rebuild——强制重建（rm＋幂等重建，卷保留数据不动）。 */
export function fetchRebuildAiplatformWorkspace(id: string) {
  return request<Api.Aiplatform.WorkspaceDetail>({ url: `/aiplatform/workspaces/${id}/rebuild`, method: 'post' });
}

/** POST /aiplatform/workspaces/{id}/seal——封存（产物同自动封存：打包落存储＋删卷）。 */
export function fetchSealAiplatformWorkspace(id: string) {
  return request<Api.Aiplatform.WorkspaceDetail>({ url: `/aiplatform/workspaces/${id}/seal`, method: 'post' });
}

/**
 * POST /aiplatform/workspaces/{id}/reclaim——工作区级一键回收（#105，BFF #129 镜像 aiplatform
 * #490/ADR-0045）：单台三清（容器/卷/注册表行），项目行与其余资产不动——#127 在册失联行
 * （lostAt）的人工裁决出口。回执同形（ReclaimResponse）：逐面 CLEAN/RESIDUE/UNKNOWN＋
 * residueFree 零残留判据——UNKNOWN 不算清、RESIDUE 如实红不报错重试（残留归扫描轮/手动清扫
 * 收编）。错误：工作区不存在（含畸形 id）404 WSP_001；销毁自身失败 500（未成不留痕，可重试）
 * ——信封原样透传走 onError。
 */
export function fetchReclaimAiplatformWorkspace(id: string) {
  return request<Api.Aiplatform.ReclaimResponse>({ url: `/aiplatform/workspaces/${id}/reclaim`, method: 'post' });
}

/* ---- 成本域（T5，4 读端点；from/to 必填——BFF 不设默认窗口，缺参 400 框架信封）。 */

/** GET /aiplatform/costs/overview——平台成本全局总览（时间窗；五档总量 + 分模型/分智能体/按计费项 byBillingItem + 币种桶）。 */
export function fetchGetAiplatformCostOverview(params: Api.Aiplatform.CostWindowParams) {
  return request<Api.Aiplatform.CostOverview>({ url: '/aiplatform/costs/overview', method: 'get', params });
}

/** GET /aiplatform/costs/unpriced——unpriced 全局警示（#130 八件口径；用量驱动；空窗/无未配价用量=空 items 非错误）。 */
export function fetchGetAiplatformCostUnpriced(params: Api.Aiplatform.CostWindowParams) {
  return request<Api.Aiplatform.UnpricedUsage>({ url: '/aiplatform/costs/unpriced', method: 'get', params });
}

/** GET /aiplatform/costs/projects——项目成本清单（窗口聚合；排序服务端定死成本降序、全未配价排后；分页 1-based；#144 行带 projectName＋keyword 项目名包含匹配）。 */
export function fetchGetAiplatformProjectCostList(params: Api.Aiplatform.CostProjectSearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.ProjectCost>>({
    url: '/aiplatform/costs/projects',
    method: 'get',
    params
  });
}

/** GET /aiplatform/costs/projects/{projectId}——单项目成本下钻（byModel/byAgentKind + byBillingItem 分解 + unpriced 计费项清单；查无=全零空态非 404）。 */
export function fetchGetAiplatformProjectCostDetail(projectId: string, params: Api.Aiplatform.CostWindowParams) {
  return request<Api.Aiplatform.ProjectCostDetail>({ url: `/aiplatform/costs/projects/${projectId}`, method: 'get', params });
}

/* ---- 单价表域（T6，3 端点；无「开行」端点——种子脚本通道不暴露，web 改价只走原子 reprice）。 */

/** GET /aiplatform/price-entries——单价行清单（现行+历史全量=价史全貌；provider/model 精确等值过滤；排序服务端定死生效起点倒序）。 */
export function fetchGetAiplatformPriceEntryList(params: Api.Aiplatform.PriceEntrySearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.UnitPriceEntry>>({
    url: '/aiplatform/price-entries',
    method: 'get',
    params
  });
}

/** POST /aiplatform/price-entries/{id}/reprice——原子改价（同事务关当前行+开新行；effectiveFrom 未来时点=预发布，重叠校验 provider 裁决）。回执 closed/opened 两行库内事实。 */
export function fetchRepriceAiplatformPriceEntry(id: string, data: Api.Aiplatform.RepriceCommand) {
  return request<Api.Aiplatform.RepriceReceipt>({ url: `/aiplatform/price-entries/${id}/reprice`, method: 'post', data });
}

/** POST /aiplatform/price-entries/{id}/deactivate——停用（即时生效关行不接新行；此后该匹配键用量进成本 unpriced 警示）。 */
export function fetchDeactivateAiplatformPriceEntry(id: string) {
  return request<Api.Aiplatform.UnitPriceEntry>({ url: `/aiplatform/price-entries/${id}/deactivate`, method: 'post' });
}

/* ---- 时段规则域（#106 时段规则，峰谷运营位 time-band-rules 4 端点；admin #130 镜像 aiplatform #497／ADR-0044——METER 域同门，单价表域同形：清单含历史版本、写只作用当前版本）。 ---- */

/**
 * GET /aiplatform/time-band-rules——时段规则行清单（现行与历史行全量=规则史全貌；provider 精确
 * 等值过滤可缺省；排序服务端定死生效起点倒序——一版本多窗口行同起点相邻；effectiveTo null 即当前行）。
 */
export function fetchGetAiplatformTimeBandRuleList(params: Api.Aiplatform.TimeBandRuleSearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.TimeBandRuleRow>>({
    url: '/aiplatform/time-band-rules',
    method: 'get',
    params
  });
}

/**
 * POST /aiplatform/time-band-rules——开行（空通道首开；一单 N 窗口＝一个规则版本，同单各窗口共享
 * 生效起点；effectiveFrom 可空＝缺省即时、含未来时点＝预发布，ISO-8601 Instant UTC 带 Z）。窗口项
 * 非法/跨午夜 400 METER_013（3013）；同通道区间重叠 409 METER_008（3008）。回执＝新版本全部行。
 */
export function fetchOpenAiplatformTimeBandRule(data: Api.Aiplatform.OpenTimeBandRuleCommand) {
  return request<Api.Aiplatform.TimeBandRuleRow[]>({ url: '/aiplatform/time-band-rules', method: 'post', data });
}

/**
 * POST /aiplatform/time-band-rules/{id}/rewindow——原子改窗（单调用关当前版本全部行＋开新版本；
 * 寻址行须当前版本成员——版本级操作任一行皆可达；新版本窗口清单整版本替换语义＝清单即终态）。
 * effectiveFrom 可空＝缺省即时；早于被关版本起点 400 METER_014（3014）；目标非当前行 409
 * METER_016（3016）；区间重叠 409 METER_008（3008）。回执 {closed, opened} 双段＝库内事实
 * （被关行保留原操作者、effectiveTo＝新起点）。
 */
export function fetchRewindowAiplatformTimeBandRule(id: string, data: Api.Aiplatform.RewindowTimeBandRuleCommand) {
  return request<Api.Aiplatform.TimeBandRewindowReceipt>({ url: `/aiplatform/time-band-rules/${id}/rewindow`, method: 'post', data });
}

/**
 * POST /aiplatform/time-band-rules/{id}/deactivate——停用（即时生效，关当前版本全部行、不接新行——
 * 此后该通道 ts 无窗口命中＝不归带；对未生效的预发布版本停用＝钳到自身起点成空区间）。**无请求体**。
 * 行不存在（含畸形 id）404 METER_015（3015）；目标非当前行 409 METER_016（3016）。回执＝被关版本全部行。
 */
export function fetchDeactivateAiplatformTimeBandRule(id: string) {
  return request<Api.Aiplatform.TimeBandRuleRow[]>({ url: `/aiplatform/time-band-rules/${id}/deactivate`, method: 'post' });
}

/* ---- 素材域（T7，5 端点；三写回执＝summary——无 content，抽屉开着须二次回读详情）。 */

/** GET /aiplatform/materials——知识素材清单（四维过滤：status 单选/沉淀时间闭区间 Instant UTC/来源项目 id 精确/标题关键字；排序沉淀倒序服务端定死）。 */
export function fetchGetAiplatformMaterialList(params: Api.Aiplatform.MaterialSearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.MaterialSummary>>({
    url: '/aiplatform/materials',
    method: 'get',
    params
  });
}

/** GET /aiplatform/materials/{id}——素材详情（元数据 + content＝块按 seq 空行拼接的素材全文；查无 404 KNW_005）。 */
export function fetchGetAiplatformMaterial(id: string) {
  return request<Api.Aiplatform.MaterialDetail>({ url: `/aiplatform/materials/${id}`, method: 'get' });
}

/** POST /aiplatform/materials/{id}/disable——停用素材（可逆开关：全部块退出生成命中；重复停用幂等、操作者留最近一次）。 */
export function fetchDisableAiplatformMaterial(id: string) {
  return request<Api.Aiplatform.MaterialSummary>({ url: `/aiplatform/materials/${id}/disable`, method: 'post' });
}

/** POST /aiplatform/materials/{id}/enable——启用素材（停用的可逆侧：全部块恢复参与生成命中；重复启用幂等）。 */
export function fetchEnableAiplatformMaterial(id: string) {
  return request<Api.Aiplatform.MaterialSummary>({ url: `/aiplatform/materials/${id}/enable`, method: 'post' });
}

/** DELETE /aiplatform/materials/{id}——删除素材（治理移除登记行与全部块、不动来源项目、不可逆；回执＝删除前终态 summary）。 */
export function fetchDeleteAiplatformMaterial(id: string) {
  return request<Api.Aiplatform.MaterialSummary>({ url: `/aiplatform/materials/${id}`, method: 'delete' });
}

/* ---- 技能域（#67 技能管理，技能线 8 端点；清单无分页、id＝opaque 串两形制透传）。 */

/** GET /aiplatform/skills——技能清单（内置＋安装同权、不分页；服务端排序内置在前）。 */
export function fetchGetAiplatformSkillList() {
  return request<Api.Aiplatform.SkillSummary[]>({ url: '/aiplatform/skills', method: 'get' });
}

/**
 * 技能柄路径段编码（#145）：id 为 opaque 串（内置 `builtin:` 前缀含冒号），路径段须 URL 编码
 * （路由 `/aiplatform/skill/:id` 与 API `/aiplatform/skills/{id}` 同口径）。
 */
function encodeSkillId(id: string) {
  return encodeURIComponent(id);
}

/** GET /aiplatform/skills/{id}——技能详情（frontmatter 全量 + 正文全文＝安装审核面；查无 404 SKL_001）。 */
export function fetchGetAiplatformSkill(id: string) {
  return request<Api.Aiplatform.SkillDetail>({ url: `/aiplatform/skills/${encodeSkillId(id)}`, method: 'get' });
}

/** POST /aiplatform/skills/install——安装技能包（git 快照固化；clone 走网络可能慢）。回执＝本次装入条目。 */
export function fetchInstallAiplatformSkill(data: Api.Aiplatform.InstallSkillCommand) {
  return request<Api.Aiplatform.SkillSummary[]>({ url: '/aiplatform/skills/install', method: 'post', data });
}

/** DELETE /aiplatform/skills/{id}——卸载技能（库行删除不可逆；有指派在身 409 SKL_008 先解绑）。回执＝删除前终态。 */
export function fetchUninstallAiplatformSkill(id: string) {
  return request<Api.Aiplatform.SkillSummary>({ url: `/aiplatform/skills/${encodeSkillId(id)}`, method: 'delete' });
}

/** POST /aiplatform/skills/{id}/disable——停用技能（可逆开关；对内置行可达与否归 provider 裁决透传）。 */
export function fetchDisableAiplatformSkill(id: string) {
  return request<Api.Aiplatform.SkillSummary>({ url: `/aiplatform/skills/${encodeSkillId(id)}/disable`, method: 'post' });
}

/** POST /aiplatform/skills/{id}/enable——启用技能（停用的可逆侧；重复启用幂等）。 */
export function fetchEnableAiplatformSkill(id: string) {
  return request<Api.Aiplatform.SkillSummary>({ url: `/aiplatform/skills/${encodeSkillId(id)}/enable`, method: 'post' });
}

/** POST /aiplatform/skills/update——显式更新技能包（重拉快照＋版本留痕；远端已删且有指派 409 SKL_013 整体拒绝）。 */
export function fetchUpdateAiplatformSkill(data: Api.Aiplatform.UpdateSkillCommand) {
  return request<Api.Aiplatform.SkillUpdateReceipt>({ url: '/aiplatform/skills/update', method: 'post', data });
}

/** GET /aiplatform/skills/update-traces?sourcePackage=——更新留痕（按来源包必传；倒序 append-only、卸载不删痕）。 */
export function fetchGetAiplatformSkillUpdateTraces(sourcePackage: string) {
  return request<Api.Aiplatform.SkillUpdateTrace[]>({
    url: '/aiplatform/skills/update-traces',
    method: 'get',
    params: { sourcePackage }
  });
}

/* ---- 沉淀草稿域（#102 数据标注，知识线 sediment-drafts 5 端点；队列分页 1-based 缺省含终态、id＝TSID 串透传）。 ---- */

/**
 * GET /aiplatform/sediment-drafts——标注队列（projectId 宽松精确/kind·status 单选/标题关键字四过滤可组合，
 * 分页 1-based 缺省 1/20 上界 100；创建时间倒序、缺省含终态行——待办视角须显式 status=1）。
 */
export function fetchGetAiplatformSedimentDraftList(params: Api.Aiplatform.SedimentDraftSearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.SedimentDraftSummary>>({
    url: '/aiplatform/sediment-drafts',
    method: 'get',
    params
  });
}

/** GET /aiplatform/sediment-drafts/{id}——标注详情（正文全文＋payload＋scanFindings＋终态留痕四件；任意状态可查，查无 404 KNW_008）。 */
export function fetchGetAiplatformSedimentDraft(id: string) {
  return request<Api.Aiplatform.SedimentDraftDetail>({ url: `/aiplatform/sediment-drafts/${id}`, method: 'get' });
}

/**
 * POST /aiplatform/sediment-drafts/{id}/activate——激活（人审采纳，无 body、操作者 X-User 头）。
 * 回执＝终态详情（已激活留痕直读）；已审结 409 KNW_009 / 缺操作者 400 KNW_006。语义红线：
 * 「已激活」≠「已入库」——升格落地前素材检索不命中，成功文案不得暗示可检索。
 */
export function fetchActivateAiplatformSedimentDraft(id: string) {
  return request<Api.Aiplatform.SedimentDraftDetail>({ url: `/aiplatform/sediment-drafts/${id}/activate`, method: 'post' });
}

/**
 * POST /aiplatform/sediment-drafts/{id}/reject——拒绝（终态留档不复活；空白理由 400 KNW_010 兜底）。
 * 回执＝终态详情（留痕四件直读）。
 */
export function fetchRejectAiplatformSedimentDraft(id: string, data: Api.Aiplatform.RejectSedimentDraftCommand) {
  return request<Api.Aiplatform.SedimentDraftDetail>({ url: `/aiplatform/sediment-drafts/${id}/reject`, method: 'post', data });
}

/**
 * POST /aiplatform/sediment-drafts/{id}/relabel——改标签（在途内调整类别，不翻终态、不占名额）。
 * 同类别幂等 no-op；kind 非法 400 KNW_011。回执＝详情（新类别直读）。
 */
export function fetchRelabelAiplatformSedimentDraft(id: string, data: Api.Aiplatform.RelabelSedimentDraftCommand) {
  return request<Api.Aiplatform.SedimentDraftDetail>({ url: `/aiplatform/sediment-drafts/${id}/relabel`, method: 'post', data });
}

/* ---- 指派域（#68 指派配置，技能线 assignments 2 端点；slot 路径段两值寻址——#112 subagent 槽已拆）。 ---- */

/** GET /aiplatform/skills/assignments/{slot}——槽位指派读面（含停用行——「指派了但已停用」实态；未知槽位 404 SKL_010）。 */
export function fetchGetAiplatformSkillAssignments(slot: Api.Aiplatform.SkillSlot) {
  return request<Api.Aiplatform.SlotAssignment>({ url: `/aiplatform/skills/assignments/${slot}`, method: 'get' });
}

/** PUT /aiplatform/skills/assignments/{slot}——槽位指派整包替换（清单即终态、空＝清空；builtin 柄 400 SKL_011）。回执＝替换后读面（前端 toast＋回读刷新，不消费此体）。 */
export function fetchAssignAiplatformSkills(slot: Api.Aiplatform.SkillSlot, data: Api.Aiplatform.SkillAssignCommand) {
  return request<Api.Aiplatform.SlotAssignment>({ url: `/aiplatform/skills/assignments/${slot}`, method: 'put', data });
}

/* ---- 智能体配置域（#69 初建；#118 重设改版；#127 追平——两座＋23 件读面＋8 件全量 PUT＋20 件留痕＋边缘四把＋工具双槽位）。 ---- */

/** GET /aiplatform/agent-configs/{agentKey}——配置读面 23 件（生效值＋覆盖标记＋枚举默认预览＋两增强工具开关存储态＋内容安全审核开关＋生成上限三件生效值/覆盖标记/代码缺省预览＋最近写者；未知键 404 PRJ_033＝4033）。 */
export function fetchGetAiplatformAgentConfig(agentKey: Api.Aiplatform.AgentKey) {
  return request<Api.Aiplatform.AgentConfig>({ url: `/aiplatform/agent-configs/${agentKey}`, method: 'get' });
}

/** PUT /aiplatform/agent-configs/{agentKey}——配置 8 件全量写（覆盖态终态＋变更留痕；systemPrompt/modelConfigKey null/缺省/纯空白＝清覆盖回落枚举默认，三开关缺省 true＝开，三上限 null/缺省＝清空覆盖回落代码缺省、非正＝不限、须整数〔小数 400 PRJ_093＝4093〕；值面无动＝幂等回执零写入）。回执与 GET 同形（前端 toast＋回读刷新，不消费此体）。 */
export function fetchUpdateAiplatformAgentConfig(agentKey: Api.Aiplatform.AgentKey, data: Api.Aiplatform.AgentConfigUpdateCommand) {
  return request<Api.Aiplatform.AgentConfig>({ url: `/aiplatform/agent-configs/${agentKey}`, method: 'put', data });
}

/** GET /aiplatform/agent-configs/{agentKey}/traces——配置变更留痕 20 件（operatedAt 倒序＝最近先，服务端定死；回滚依据）。 */
export function fetchGetAiplatformAgentConfigTraces(agentKey: Api.Aiplatform.AgentKey) {
  return request<Api.Aiplatform.AgentConfigTrace[]>({ url: `/aiplatform/agent-configs/${agentKey}/traces`, method: 'get' });
}

/** GET /aiplatform/agent-configs/edge/{edgeKey}——边缘调用点配置读面（四把含 refinement；值面仅 modelConfigKey；默认 flash；未知键 404 PRJ_064＝4064）。 */
export function fetchGetAiplatformEdgeModelConfig(edgeKey: Api.Aiplatform.EdgeKey) {
  return request<Api.Aiplatform.EdgeModelConfig>({ url: `/aiplatform/agent-configs/edge/${edgeKey}`, method: 'get' });
}

/** PUT /aiplatform/agent-configs/edge/{edgeKey}——边缘配置窄写（body 仅 modelConfigKey；null/空白＝清空回落 flash）。 */
export function fetchUpdateAiplatformEdgeModel(edgeKey: Api.Aiplatform.EdgeKey, data: Api.Aiplatform.EdgeModelUpdateCommand) {
  return request<Api.Aiplatform.EdgeModelConfig>({ url: `/aiplatform/agent-configs/edge/${edgeKey}`, method: 'put', data });
}

/** GET /aiplatform/agent-configs/edge/{edgeKey}/traces——边缘配置留痕 20 件（与两座同 DTO，倒序；新件恒缺省态）。 */
export function fetchGetAiplatformEdgeModelTraces(edgeKey: Api.Aiplatform.EdgeKey) {
  return request<Api.Aiplatform.AgentConfigTrace[]>({ url: `/aiplatform/agent-configs/edge/${edgeKey}/traces`, method: 'get' });
}

/** GET /aiplatform/agent-tools——工具面清单（main＋executor 两行，按职能槽位列当前挂载工具；呈现序＝平台资产在前、harness 内建在后）。 */
export function fetchGetAiplatformAgentTools() {
  return request<Api.Aiplatform.AgentToolSlot[]>({ url: '/aiplatform/agent-tools', method: 'get' });
}

/** PUT /aiplatform/agent-tools/{slot}/{toolName}——增强工具开关·按槽位（窄幅写口：关即退出该槽位装配面、开即回归；main/executor 同名工具各自独立、与配置写共表共留痕）。骨架/内建 403 PRJ_036、未知槽位/工具 404 PRJ_035、enabled 缺省 400 PRJ_037、缺操作者头 400 PRJ_034。回执＝工具行新事实（前端 toast＋清单回读）。 */
export function fetchToggleAiplatformAgentTool(
  slot: Api.Aiplatform.SkillSlot,
  toolName: string,
  data: Api.Aiplatform.AgentToolToggleCommand
) {
  return request<Api.Aiplatform.AgentTool>({ url: `/aiplatform/agent-tools/${slot}/${toolName}`, method: 'put', data });
}

/* ---- 合同域（#87 A 批 T1，9 端点：读 2＋创建重建 1＋六写口；六态人工承接，守卫全在
 * provider（ORD_02x 数字码透传不判码）。七写回执均＝单段合同体（非三段 detail）——前端
 * 不消费此体：toast＋详情回读＋列表刷新。 ---- */

/** GET /aiplatform/contracts——合同清单（五维检索：status 多选/创建时间区间/orderId/contractNo 精确/keyword 合同号·项目名·所属用户显示名；新在前 TSID 倒序服务端定死，分页 1-based）。 */
export function fetchGetAiplatformContractList(params: Api.Aiplatform.ContractSearchParams) {
  const serialized: Record<string, unknown> = { ...params };
  if (params.status?.length) {
    serialized.status = params.status.join(',');
  } else {
    delete serialized.status;
  }
  return request<Api.Common.PageResponse<Api.Aiplatform.ContractSummary>>({
    url: '/aiplatform/contracts',
    method: 'get',
    params: serialized
  });
}

/** GET /aiplatform/contracts/{id}——合同详情三段（顶层所属项目 projectId/projectName＋contract 全字段含 needsUpdate/范围快照冻结三段/双方签署位＋落签时点；PRD 确认版全文；transitions 动作留痕新→旧）。 */
export function fetchGetAiplatformContract(id: string) {
  return request<Api.Aiplatform.ContractDetail>({ url: `/aiplatform/contracts/${id}`, method: 'get' });
}

/**
 * POST /aiplatform/contracts/orders/{orderId}——创建/重建合同（无请求体：冻结集由 provider
 * 取订单现值落）。前置门全在 provider 透传（404 ORD_001 / 409 ORD_025 无报价 / ORD_026 范围
 * 未录 / ORD_024 已有活跃合同 / ORD_021 已签关门）。回执＝新合同体（不消费——成功不跳转）。
 */
export function fetchCreateAiplatformContractForOrder(orderId: string) {
  return request<Api.Aiplatform.Contract>({ url: `/aiplatform/contracts/orders/${orderId}`, method: 'post' });
}

/** POST /aiplatform/contracts/{id}/advance——推进合同（线性单步；末边 3→4 须双方均签 409 ORD_027 兜底竞态；依据必填 ≤1000）。回执＝动作后合同现值（不消费）。 */
export function fetchAdvanceAiplatformContract(id: string, data: Api.Aiplatform.ContractActionCommand) {
  return request<Api.Aiplatform.Contract>({ url: `/aiplatform/contracts/${id}/advance`, method: 'post', data });
}

/** POST /aiplatform/contracts/{id}/fail——旁落「签署失败或过期」终态（仅自 2/3 可达）。回执＝终态现值（不消费）。 */
export function fetchFailAiplatformContract(id: string, data: Api.Aiplatform.ContractActionCommand) {
  return request<Api.Aiplatform.Contract>({ url: `/aiplatform/contracts/${id}/fail`, method: 'post', data });
}

/** POST /aiplatform/contracts/{id}/withdraw——撤回（自任何非终态；此后换新号重建）。回执＝终态现值（不消费）。 */
export function fetchWithdrawAiplatformContract(id: string, data: Api.Aiplatform.ContractActionCommand) {
  return request<Api.Aiplatform.Contract>({ url: `/aiplatform/contracts/${id}/withdraw`, method: 'post', data });
}

/** POST /aiplatform/contracts/{id}/void——作废（守卫与去向同撤回，留痕 action 分立可审计）。回执＝终态现值（不消费）。 */
export function fetchVoidAiplatformContract(id: string, data: Api.Aiplatform.ContractActionCommand) {
  return request<Api.Aiplatform.Contract>({ url: `/aiplatform/contracts/${id}/void`, method: 'post', data });
}

/** POST /aiplatform/contracts/{id}/sign——落一方签署位（party 1=甲方 2=乙方；不自动迁移状态；已落签幂等拒 409 ORD_028）。回执＝签署位落定后现值（不消费）。 */
export function fetchSignAiplatformContract(id: string, data: Api.Aiplatform.ContractSignCommand) {
  return request<Api.Aiplatform.Contract>({ url: `/aiplatform/contracts/${id}/sign`, method: 'post', data });
}

/** POST /aiplatform/contracts/{id}/record——草稿重录五肢整组（仅草稿态 1/2；version+1、needsUpdate 清零、冻结集重取现值）。回执＝重录后现值（不消费）。 */
export function fetchRecordAiplatformContract(id: string, data: Api.Aiplatform.ContractRecordCommand) {
  return request<Api.Aiplatform.Contract>({ url: `/aiplatform/contracts/${id}/record`, method: 'post', data });
}

/* ---- 供应商账号域（#88 初建／#123 全链改名／#124 余额提醒，provider-accounts 7 端点＋配置入库 1 跨域写口＋
 * 余额提醒 6 端点）：providerKey＝协议路由前缀路径段寻址（无 id）；清单无分页全量直灌（技能页先例）。
 * apiKey 全链只写不读明文（铁律）
 * ——读面/留痕一律掩码（尾 4 位，null＝未配置），写面唯一明文口＝创建/更新表单。单行 GET 与
 * 清单行同形（#145 详情独立页寻址读口）。换 key/baseUrl 即时生效不重启（模型实例缓存键含
 * 供应商账号指纹）。写回执＝供应商账号行（apiKeyMasked，不消费：toast＋刷新）；DELETE 回 data=null。---- */

/** GET /aiplatform/provider-accounts——供应商账号清单（无分页全量、按键序；apiKey 只出掩码形）。 */
export function fetchGetAiplatformProviderAccountList() {
  return request<Api.Aiplatform.ProviderAccount[]>({ url: '/aiplatform/provider-accounts', method: 'get' });
}

/** GET /aiplatform/provider-accounts/{providerKey}——供应商账号单行读面（#145 详情独立页；掩码形同清单；不存在 404 PRJ_065）。 */
export function fetchGetAiplatformProviderAccount(providerKey: string) {
  return request<Api.Aiplatform.ProviderAccount>({
    url: `/aiplatform/provider-accounts/${encodeURIComponent(providerKey)}`,
    method: 'get'
  });
}

/** POST /aiplatform/provider-accounts——创建供应商账号（apiKey 收全量值＝写面唯一明文口；null/空白＝暂不配置）。键撞 409 PRJ_067、baseUrl 缺 400 PRJ_069。回执＝新供应商账号行（掩码形，不消费）。 */
export function fetchCreateAiplatformProviderAccount(data: Api.Aiplatform.ProviderAccountCreateCommand) {
  return request<Api.Aiplatform.ProviderAccount>({ url: '/aiplatform/provider-accounts', method: 'post', data });
}

/** PUT /aiplatform/provider-accounts/{providerKey}——供应商账号更新（baseUrl 终态替换；apiKey/enabled 缺省＝保持现值——留空＝保持的表单语义对应命令体 null）。回执＝更新后行（不消费）。 */
export function fetchUpdateAiplatformProviderAccount(providerKey: string, data: Api.Aiplatform.ProviderAccountUpdateCommand) {
  return request<Api.Aiplatform.ProviderAccount>({ url: `/aiplatform/provider-accounts/${providerKey}`, method: 'put', data });
}

/** DELETE /aiplatform/provider-accounts/{providerKey}——删除供应商账号（仍被模型配置或候选行引用 409 PRJ_072 透传；删成落删除痕、留痕跨行存活）。回执 data＝null（信封即回执）。 */
export function fetchDeleteAiplatformProviderAccount(providerKey: string) {
  return request<null>({ url: `/aiplatform/provider-accounts/${providerKey}`, method: 'delete' });
}

/** POST /aiplatform/provider-accounts/{providerKey}/remote-models——远端模型清单手动拉取（每次全量真拉无缓存；对照库内配置：trackedConfigKeys 空＝建议入库、staleConfigs＝已过时）。上游不可用 502 PRJ_077 明确报错不静默；key 空 400 PRJ_076。 */
export function fetchPullAiplatformProviderAccountRemoteModels(providerKey: string) {
  return request<Api.Aiplatform.RemoteModelCatalog>({
    url: `/aiplatform/provider-accounts/${providerKey}/remote-models`,
    method: 'post'
  });
}

/** GET /aiplatform/provider-accounts/{providerKey}/traces——供应商账号变更留痕（operatedAt 倒序＝最近先；apiKey 快照恒掩码；append-only 跨行存活）。 */
export function fetchGetAiplatformProviderAccountTraces(providerKey: string) {
  return request<Api.Aiplatform.ProviderAccountTrace[]>({ url: `/aiplatform/provider-accounts/${providerKey}/traces`, method: 'get' });
}

/* ---- 供应商账号余额提醒域（#124——BFF #149／aiplatform #724，六操作挂 /provider-accounts 下）---- */

/** POST /aiplatform/provider-accounts/balances/refresh——立即查询全部可查余额账号（写码 balance-refresh）；回执＝刷新后的账号清单（整列表，行形状同 GET）。 */
export function fetchRefreshAiplatformProviderAccountBalances() {
  return request<Api.Aiplatform.ProviderAccount[]>({ url: '/aiplatform/provider-accounts/balances/refresh', method: 'post' });
}

/** GET /aiplatform/provider-accounts/balance-alerts——页面顶部告警条读面（读码 read）：只列低于阈值或已标红账号；recipientEmail null＝未配置。 */
export function fetchGetAiplatformProviderAccountBalanceAlerts() {
  return request<Api.Aiplatform.ProviderAccountBalanceAlerts>({ url: '/aiplatform/provider-accounts/balance-alerts', method: 'get' });
}

/** GET /aiplatform/provider-accounts/balance-alert-settings——告警收件邮箱设置读面（读码 read）。 */
export function fetchGetAiplatformProviderAccountBalanceAlertSettings() {
  return request<Api.Aiplatform.ProviderAccountBalanceAlertSettings>({ url: '/aiplatform/provider-accounts/balance-alert-settings', method: 'get' });
}

/** PUT /aiplatform/provider-accounts/balance-alert-settings——保存/清空告警收件邮箱（写码 balance-alert-settings；空/null＝清空只提示不发邮件；缺头 400 PRJ_034、格式非法 400 PRJ_108）。回执＝设置读面。 */
export function fetchUpdateAiplatformProviderAccountBalanceAlertSettings(data: Api.Aiplatform.ProviderAccountBalanceAlertSettingsUpdateCommand) {
  return request<Api.Aiplatform.ProviderAccountBalanceAlertSettings>({ url: '/aiplatform/provider-accounts/balance-alert-settings', method: 'put', data });
}

/** GET /aiplatform/provider-accounts/balance-alert-traces——设置变更留痕（append-only 最近先；id 为 JSON number；kind 1=收件邮箱 2=阈值）。 */
export function fetchGetAiplatformProviderAccountBalanceAlertTraces() {
  return request<Api.Aiplatform.ProviderAccountBalanceAlertTrace[]>({ url: '/aiplatform/provider-accounts/balance-alert-traces', method: 'get' });
}

/** PUT /aiplatform/provider-accounts/{providerKey}/balance-threshold——设置账号余额阈值（写码 balance-threshold；{threshold} 元且 >0）；404 PRJ_065／400 PRJ_107／400 PRJ_034。回执＝该账号行。 */
export function fetchUpdateAiplatformProviderAccountBalanceThreshold(providerKey: string, data: Api.Aiplatform.ProviderAccountBalanceThresholdCommand) {
  return request<Api.Aiplatform.ProviderAccount>({ url: `/aiplatform/provider-accounts/${providerKey}/balance-threshold`, method: 'put', data });
}

/** POST /aiplatform/model-configs——配置创建（创建即可被绑定；对照 drawer 内嵌入库复用此写口：providerKey＝本供应商账号、modelName＝所选条目 modelId）。撞名 409 PRJ_068、供应商账号不存在 400 PRJ_071（先建供应商账号再挂配置）、模型名缺失 400 PRJ_070。回执＝配置行（不消费：toast＋刷新）。 */
export function fetchCreateAiplatformModelConfig(data: Api.Aiplatform.ModelConfigCreateCommand) {
  return request<Api.Aiplatform.ModelConfig>({ url: '/aiplatform/model-configs', method: 'post', data });
}

/** GET /aiplatform/model-configs——配置清单（无分页全量、按语义键序；enabled=true 键集＝绑定改配置写口的放行值域——停用配置如实呈现不解释）。 */
export function fetchGetAiplatformModelConfigList() {
  return request<Api.Aiplatform.ModelConfig[]>({ url: '/aiplatform/model-configs', method: 'get' });
}

/** GET /aiplatform/model-configs/{configKey}——配置单行读面（#146 详情独立页；不存在 404 PRJ_066）。 */
export function fetchGetAiplatformModelConfig(configKey: string) {
  return request<Api.Aiplatform.ModelConfig>({
    url: `/aiplatform/model-configs/${encodeURIComponent(configKey)}`,
    method: 'get'
  });
}

/** PUT /aiplatform/model-configs/{configKey}——配置更新（providerKey/modelName/displayName 终态替换——升模型版本/换供应商即改指向、全部绑定自动跟上；displayName null＝清空回落语义键；enabled/thinkingEnabled 缺省＝保持现值）。配置不存在 404 PRJ_066。回执＝更新后行（不消费：toast＋刷新）。 */
export function fetchUpdateAiplatformModelConfig(configKey: string, data: Api.Aiplatform.ModelConfigUpdateCommand) {
  return request<Api.Aiplatform.ModelConfig>({ url: `/aiplatform/model-configs/${configKey}`, method: 'put', data });
}

/** DELETE /aiplatform/model-configs/{configKey}——删除配置（仍被智能体配置绑定即 409 PRJ_073 透传——临时下线用停用不删行；删成落删除痕、留痕跨行存活）。回执 data＝null（信封即回执）。 */
export function fetchDeleteAiplatformModelConfig(configKey: string) {
  return request<null>({ url: `/aiplatform/model-configs/${configKey}`, method: 'delete' });
}

/** GET /aiplatform/model-configs/{configKey}/traces——配置变更留痕（operatedAt 倒序＝最近先；前后全量值快照五件对含深度思考开关；append-only 跨行存活——行删除后留痕仍可读，未知键空清单 200 非 404）。 */
export function fetchGetAiplatformModelConfigTraces(configKey: string) {
  return request<Api.Aiplatform.ModelConfigTrace[]>({ url: `/aiplatform/model-configs/${configKey}/traces`, method: 'get' });
}

/* ---- 候选队列域（#111／BFF #139，5 端点）——模型配置子资源；写码 candidate:* 三码、
 * 读复用 model-config:read；增/改/删回执同形＝整队列（抽屉内直接替换本地队列）。 ---- */

/** GET /aiplatform/model-configs/{configKey}/candidates——候选队列（priority 升序＝队列序，主备＝前两名；含停用行如实呈现）。配置不存在 404 PRJ_066。 */
export function fetchGetAiplatformModelConfigCandidates(configKey: string) {
  return request<Api.Aiplatform.ModelConfigCandidate[]>({ url: `/aiplatform/model-configs/${configKey}/candidates`, method: 'get' });
}

/** POST /aiplatform/model-configs/{configKey}/candidates——候选增（priority 缺省＝追加队尾、显式＝插位；身份＝供应商账号×实际模型名队列内唯一 409 PRJ_091、供应商账号不存在 400 PRJ_071、必填缺省 400 PRJ_088、插位越界 400 PRJ_090）。回执＝整队列（直接替换本地队列）。 */
export function fetchCreateAiplatformModelConfigCandidate(configKey: string, data: Api.Aiplatform.ModelConfigCandidateCreateCommand) {
  return request<Api.Aiplatform.ModelConfigCandidate[]>({ url: `/aiplatform/model-configs/${configKey}/candidates`, method: 'post', data });
}

/** PUT /aiplatform/model-configs/{configKey}/candidates/{priority}——候选改（寻址＝队列序，无行 404 PRJ_089；四肢缺省＝保持现值/原地不动，priority 显式值＝移动排序越界 400 PRJ_090，换指向撞身份 409 PRJ_091）。回执＝整队列。 */
export function fetchUpdateAiplatformModelConfigCandidate(configKey: string, priority: number, data: Api.Aiplatform.ModelConfigCandidateUpdateCommand) {
  return request<Api.Aiplatform.ModelConfigCandidate[]>({ url: `/aiplatform/model-configs/${configKey}/candidates/${priority}`, method: 'put', data });
}

/** DELETE /aiplatform/model-configs/{configKey}/candidates/{priority}——候选删（后续候选顺移补位；最后一个候选不可删 409 PRJ_092 透传——整队下线走配置停用）。回执＝整队列（压实结果一次可见）。 */
export function fetchDeleteAiplatformModelConfigCandidate(configKey: string, priority: number) {
  return request<Api.Aiplatform.ModelConfigCandidate[]>({ url: `/aiplatform/model-configs/${configKey}/candidates/${priority}`, method: 'delete' });
}

/** GET /aiplatform/model-configs/{configKey}/candidates/traces——候选编排留痕（时间倒序＝最近先；身份轴前后快照——换指向＝旧身份删除痕＋新身份新增痕成对；未知键空清单 200 非 404）。 */
export function fetchGetAiplatformModelConfigCandidateTraces(configKey: string) {
  return request<Api.Aiplatform.ModelConfigCandidateTrace[]>({ url: `/aiplatform/model-configs/${configKey}/candidates/traces`, method: 'get' });
}

/* ---- 付款核验域（#89 A 批 T2，5 端点）：嵌订单详情独立页「付款核验」签（无独立页——付款域
 * 无统一顶层路径，照 provider 路由原形挂 orders/{orderId} 与 payment-vouchers）。
 * 节点五态/全额判定/打回守卫/重录窗口全由 provider 裁决（ORD_03x/04x 数字码透传不判码）；
 * 三写回执＝PaymentPlan 现值（不含 trails/history 全量）——不消费：toast＋回读 detail。
 * #140：计划详情顶层补 projectId/projectName 与归属人四字段（经所属订单换算）。
 * #142：新增待核验付款节点清单（跨订单读口，挂 /payment-nodes/pending——本地非菜单页
 * `/aiplatform/payment/pending` 消费；分页 1-based，submittedAt 升序服务端定死）。 ---- */

/**
 * GET /aiplatform/payment-nodes/pending——待核验付款节点清单（跨订单活跃计划中「线下转账待核验」
 * 节点；`payment:read` 共用）。分页 1-based 直传，`total` 即待核验计数（Long→string）；服务端按
 * 最近一张凭证上传时间 submittedAt 升序（等待最久在前，同刻 nodeId 升序，端侧不重排）；无待核验
 * 节点空页 200。
 */
export function fetchGetAiplatformPendingPaymentNodes(params: Api.Aiplatform.PendingPaymentNodeSearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.PendingPaymentNodeRow>>({
    url: '/aiplatform/payment-nodes/pending',
    method: 'get',
    params
  });
}

/** GET /aiplatform/orders/{orderId}/payment-plan——计划详情三段（plan 活跃计划全量＋trails 留痕时间线新→旧跨节点＋history 历史计划行）。订单无计划（尚无合同）404 ORD_036 → 面板缺席（NEmpty，prd-pane 先例）。 */
export function fetchGetAiplatformPaymentPlan(orderId: string) {
  return request<Api.Aiplatform.PaymentPlanDetail>({ url: `/aiplatform/orders/${orderId}/payment-plan`, method: 'get' });
}

/**
 * POST /aiplatform/orders/{orderId}/payment-plan/nodes——付款节点整组替换录入（不收半组；
 * 序号按列表序服务端派生、附言码自合同号定格）。重录唯一窗口＝支付活动未开始（409 ORD_044
 * 服务端裁决——前端不预判可观测推导）；录入无效 400 ORD_039。回执＝录入后计划现值（不消费）。
 */
export function fetchEnterAiplatformPaymentNodes(orderId: string, data: Api.Aiplatform.PaymentNodesCommand) {
  return request<Api.Aiplatform.PaymentPlan>({
    url: `/aiplatform/orders/${orderId}/payment-plan/nodes`,
    method: 'post',
    data
  });
}

/**
 * POST /aiplatform/orders/{orderId}/payment-nodes/{nodeId}/verify——到账核验录入（实到金额/
 * 实到时间/关联凭证/渠道流水号/依据随行 append-only 留痕）。全额判定归 provider：累计核到账
 * ≥节点额自动转已到账、不足留痕回待支付（累计不清零）；仅线下转账待核验态可达（409 ORD_038）、
 * 凭证须属该节点（404 ORD_045）、录入无效 400 ORD_041。回执＝动作后计划现值（不消费）。
 */
export function fetchVerifyAiplatformPaymentNode(orderId: string, nodeId: string, data: Api.Aiplatform.PaymentVerifyCommand) {
  return request<Api.Aiplatform.PaymentPlan>({
    url: `/aiplatform/orders/${orderId}/payment-nodes/${nodeId}/verify`,
    method: 'post',
    data
  });
}

/**
 * POST /aiplatform/orders/{orderId}/payment-nodes/{nodeId}/reject——打回（依据必填留痕 400
 * ORD_042、关联凭证可空 ORD_045）：回「待支付」不动累计已核到账（用户可再传凭证）；
 * 仅线下转账待核验态可达（409 ORD_038）。回执＝回待支付后的计划现值（不消费）。
 */
export function fetchRejectAiplatformPaymentNode(orderId: string, nodeId: string, data: Api.Aiplatform.PaymentRejectCommand) {
  return request<Api.Aiplatform.PaymentPlan>({
    url: `/aiplatform/orders/${orderId}/payment-nodes/${nodeId}/reject`,
    method: 'post',
    data
  });
}

/**
 * GET /aiplatform/payment-vouchers/{voucherId}/content——凭证文件字节直出（无 ApiResponse
 * 信封，源码包先例）：Content-Type 真实媒体类型＋Content-Disposition 文件名均取 provider
 * 原值透传（不打解析），缺失时端侧以元数据行 fileName 兜底。凭证不存在 404 ORD_045（错误
 * 路径走 JSON 信封——由 @sa/axios blob→json 自动转 onError toast）。
 */
export function fetchDownloadAiplatformPaymentVoucher(voucherId: string) {
  return request<Blob, 'blob'>({
    url: `/aiplatform/payment-vouchers/${voucherId}/content`,
    method: 'get',
    responseType: 'blob'
  });
}

/* ---- 资源面域（#108 资源面，admin #128 镜像 aiplatform #489／ADR-0045）：观测读口＋动刀写口
 * 分权（resource:read 大盘查看／resource:sweep 手动清扫——观测权与动刀权独立授受）。两端点均无
 * 请求体；写身份经 admin 出站 X-User 头自动注入落痕（缺头落空 NULL）。大盘纯读库秒级（provider
 * 侧零 docker 调用）；sweep 与扫描轮自动收编同准绳（宽限双闸＋点名删），registryReachable=false
 * 一刀未动如实呈报不重试；docker CLI 自身失败 500 WSP_002 原样透传走 onError。 ---- */

/**
 * GET /aiplatform/resources/overview——资源大盘（主机盘/docker 四类/无主计数/在册失联计数/
 * 采样新鲜度/最近清扫留痕直读）。null＝缺测≠0＝真零两态须分开展示（从未采样整面 null、
 * docker 不可达轮 docker 列内 null）；体量为 docker 显示同基近似值（十进制基一位小数呈现）。
 */
export function fetchGetAiplatformResourceOverview() {
  return request<Api.Aiplatform.ResourceOverview>({ url: '/aiplatform/resources/overview', method: 'get' });
}

/**
 * POST /aiplatform/resources/sweep——手动清扫（无主收编：保留集＝注册表全量＋10 分钟宽限双闸、
 * 点名删非 prune；docker system df「可回收」口径永不作判定）。回执＝逐项处置报告（SWEPT/SKIPPED
 * 三因/FAILED＋registryReachable/graceLine/四类计数）——前端弹窗呈现回执＋关窗回读大盘
 * （lastSweep 定格＋orphans 如实变化）；500 WSP_002（docker CLI 失败，未执行完不留痕）走 onError。
 */
export function fetchSweepAiplatformResources() {
  return request<Api.Aiplatform.ResourceSweepResponse>({ url: '/aiplatform/resources/sweep', method: 'post' });
}

/* ---- 飞轮三个数域（#116，BFF #145 镜像 aiplatform #643／ADR-0058；#136 并入知识观测页签）：
 * 纯观测单读口，权限码 knowledge:read（#135 收拢）；自定义分页对象（items/total/page/size＋summary），
 * 非 cartisan PageResponse；total 为 JSON string；行序服务端定死＝项目 id 倒序（无 sort 参数）。---- */

/** GET /aiplatform/flywheel-stats——飞轮三个数统计（按项目分页＋分组汇总；keyword 项目名包含匹配，total／summary 随筛选后口径——#143）。 */
export function fetchGetAiplatformFlywheelStats(params: Api.Aiplatform.FlywheelStatsParams) {
  return request<Api.Aiplatform.FlywheelStatsResponse>({
    url: '/aiplatform/flywheel-stats',
    method: 'get',
    params
  });
}

/* ---- 知识观测域（#117，BFF #145 镜像 aiplatform #639）：向量服务健康探活＋命中留痕清单两读口
 * 共用权限码 knowledge:read；探活失败只报 available=false 照常 200，elapsedMs 出 JSON string；
 * 命中留痕走 cartisan PageResponse（1-based），projectId 精确＋from/to 闭区间 ISO Instant UTC，
 * 行序服务端定死＝检索时间倒序（无 sort 参数）。---- */

/** GET /aiplatform/knowledge-health——向量服务健康探活（当次结果三件）。 */
export function fetchGetAiplatformKnowledgeHealth() {
  return request<Api.Aiplatform.VectorHealth>({
    url: '/aiplatform/knowledge-health',
    method: 'get'
  });
}

/** GET /aiplatform/knowledge-retrievals——命中留痕清单（按项目/时间闭区间过滤，分页 1-based；行带 projectName——#143）。 */
export function fetchGetAiplatformKnowledgeRetrievals(params: Api.Aiplatform.KnowledgeRetrievalSearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.KnowledgeRetrieval>>({
    url: '/aiplatform/knowledge-retrievals',
    method: 'get',
    params
  });
}

/* ---- 生成过程统计域（#121——BFF #147 镜像 aiplatform #677/#682/#683）：六读口一页一码
 * run-records:read；窗口 from/to 为 yyyy-MM-dd 闭区间、均可缺省（缺省＝近 7 天，回执回显
 * 生效窗口）；runType（generate 首建含「接着做」续场 / fix 迭代）/version（平台版本戳精确
 * 匹配）筛选键取自 stats——不携键的老场只在未筛选时进聚合；long 一律 JSON string、int
 * （projects）为 number、费用为明文小数；行序服务端定死（逐场 id 倒序，无 sort 参数）。---- */

/** GET /aiplatform/run-records/errors——错误类别聚合（九类机制码行五件＋按项目分布〔#144 含 projectName〕＋未归类排前文案）。 */
export function fetchGetAiplatformRunRecordErrors(params: Api.Aiplatform.RunRecordsErrorParams) {
  return request<Api.Aiplatform.RunRecordsErrorSummary>({
    url: '/aiplatform/run-records/errors',
    method: 'get',
    params
  });
}

/** GET /aiplatform/run-records/signals——失控苗头触发率（三信号各携 triggered/runs/rate，分母 0＝null）。 */
export function fetchGetAiplatformRunRecordSignals(params: Api.Aiplatform.RunRecordsWindowParams) {
  return request<Api.Aiplatform.RunRecordsSignals>({
    url: '/aiplatform/run-records/signals',
    method: 'get',
    params
  });
}

/** GET /aiplatform/run-records/time-breakdown——耗时结构聚合（四桶合计与占比＋命令动作分布＋交回次数）。 */
export function fetchGetAiplatformRunRecordTimeBreakdown(params: Api.Aiplatform.RunRecordsWindowParams) {
  return request<Api.Aiplatform.RunRecordsTimeBreakdown>({
    url: '/aiplatform/run-records/time-breakdown',
    method: 'get',
    params
  });
}

/** GET /aiplatform/run-records/distributions——时长与费用分位数（中位数＋90 分位最近秩法，费用按币种各算）。 */
export function fetchGetAiplatformRunRecordDistributions(params: Api.Aiplatform.RunRecordsWindowParams) {
  return request<Api.Aiplatform.RunRecordsDistributions>({
    url: '/aiplatform/run-records/distributions',
    method: 'get',
    params
  });
}

/** GET /aiplatform/run-records/daily——按日汇总（场数/各结束方式场数/总用时/总费用，日期升序）。 */
export function fetchGetAiplatformRunRecordDailySummary(params: Api.Aiplatform.RunRecordsWindowParams) {
  return request<Api.Aiplatform.RunRecordsDailySummary>({
    url: '/aiplatform/run-records/daily',
    method: 'get',
    params
  });
}

/** GET /aiplatform/run-records/projects/{projectId}——按项目逐场记录（kind=5/8，stats 原样；分页 1-based，缺省 size=20）。 */
export function fetchGetAiplatformProjectRunRecords(projectId: string, params: { page: number; size: number }) {
  return request<Api.Common.PageResponse<Api.Aiplatform.RunRecordRow>>({
    url: `/aiplatform/run-records/projects/${projectId}`,
    method: 'get',
    params
  });
}

/* ---- 能力配置域（#125——BFF #149 镜像 aiplatform #708：六端点挂 /capability-configs；
 * 三读（能力清单/候选队列/留痕）共用 capability-config:read，三写口各一码且彼此分权；
 * 候选身份＝供应商账号 providerKey（同队列内唯一 409 PRJ_099）；priority 升序＝队列序
 * （首位即首选、含停用行）；增缺省＝追加队尾且启用、改缺省＝保持现值/原地；
 * 增/改/删回执同形＝整队列（直接替换本地队列）；删允许删空（增/改越界 400 PRJ_098、
 * 寻址无行 404 PRJ_097、能力键不存在 404 PRJ_095）；apiKey 读面恒掩码。 ---- */

/** GET /aiplatform/capability-configs——能力清单（固定能力键 web_search/web_fetch；内嵌各能力候选队列）。 */
export function fetchGetAiplatformCapabilityConfigList() {
  return request<Api.Aiplatform.CapabilityConfig[]>({ url: '/aiplatform/capability-configs', method: 'get' });
}

/** GET /aiplatform/capability-configs/{capabilityKey}/candidates——候选队列（priority 升序，首位首选，含停用行）。 */
export function fetchGetAiplatformCapabilityCandidates(capabilityKey: string) {
  return request<Api.Aiplatform.CapabilityCandidate[]>({
    url: `/aiplatform/capability-configs/${capabilityKey}/candidates`,
    method: 'get'
  });
}

/** POST /aiplatform/capability-configs/{capabilityKey}/candidates——新增候选（priority null＝追加队尾、显式插位；enabled 缺省 true）；回执＝整队列。 */
export function fetchCreateAiplatformCapabilityCandidate(capabilityKey: string, data: Api.Aiplatform.CapabilityCandidateCreateCommand) {
  return request<Api.Aiplatform.CapabilityCandidate[]>({
    url: `/aiplatform/capability-configs/${capabilityKey}/candidates`,
    method: 'post',
    data
  });
}

/** PUT /aiplatform/capability-configs/{capabilityKey}/candidates/{priority}——编辑候选（换账号/启停/移动优先级；三肢缺省保持现值/原地）；回执＝整队列。 */
export function fetchUpdateAiplatformCapabilityCandidate(
  capabilityKey: string,
  priority: number,
  data: Api.Aiplatform.CapabilityCandidateUpdateCommand
) {
  return request<Api.Aiplatform.CapabilityCandidate[]>({
    url: `/aiplatform/capability-configs/${capabilityKey}/candidates/${priority}`,
    method: 'put',
    data
  });
}

/** DELETE /aiplatform/capability-configs/{capabilityKey}/candidates/{priority}——删除候选（后续顺移补位，允许删空）；回执＝整队列。 */
export function fetchDeleteAiplatformCapabilityCandidate(capabilityKey: string, priority: number) {
  return request<Api.Aiplatform.CapabilityCandidate[]>({
    url: `/aiplatform/capability-configs/${capabilityKey}/candidates/${priority}`,
    method: 'delete'
  });
}

/** GET /aiplatform/capability-configs/{capabilityKey}/traces——编排留痕（最近先；新增痕 old 全 null、删除痕 new 全 null）。 */
export function fetchGetAiplatformCapabilityTraces(capabilityKey: string) {
  return request<Api.Aiplatform.CapabilityCandidateTrace[]>({
    url: `/aiplatform/capability-configs/${capabilityKey}/traces`,
    method: 'get'
  });
}

/* ---- 审核计数域（#126——BFF #157 镜像 aiplatform #715）：weekly-counts 单读口、一读码
 * safety-record:read；type/from/to 三参均可缺省且未选键不出站；from/to 为半开区间
 * [from, to) 的 ISO-8601 Instant UTC 带 Z；回执按周倒序、同周类型升序（服务端定序、
 * 端侧不重排），无数据 `[]`；count 为 int64 JSON number（直读不字符串化）。 ---- */

/** GET /aiplatform/safety-records/weekly-counts——审核记录按周与类型聚合计数（周倒序、同周类型升序；无数据 `[]`）。 */
export function fetchGetAiplatformSafetyRecordWeeklyCounts(params: Api.Aiplatform.SafetyRecordWeeklyCountParams) {
  return request<Api.Aiplatform.SafetyRecordWeeklyCountRow[]>({
    url: '/aiplatform/safety-records/weekly-counts',
    method: 'get',
    params
  });
}

/* ---- 工作台域（#134——BFF #166 镜像 aiplatform 工作台待办聚合）：登录即可见、无新权限码、
 * 无查询参数；响应按调用者读码 NON_NULL 省略不存在块，六块固定声明序；单块来源不可用只该块
 * degraded=true＋error 错误信封原值、整响应仍 200；资源从未采样 count 省略（缺测≠零）。 ---- */

/** GET /aiplatform/workbench/overview——工作台待办聚合总览（六块按读码过滤、单块可降级）。 */
export function fetchGetAiplatformWorkbenchOverview() {
  return request<Api.Aiplatform.WorkbenchOverview>({ url: '/aiplatform/workbench/overview', method: 'get' });
}

/* ---- 平台用户域（#137——BFF #160／aiplatform 平台用户五读口＋用户路径三动账写口）：
 * 读码 user:read；三动账写口各挂独立敏感码 billing:grant／billing:manual-topup／billing:adjust；
 * 金额一律元输入两位小数 → 提交转整数分；操作者头由 BFF 自动透传（前端不发）。 ---- */

/** GET /aiplatform/users——平台用户清单（keyword 匹配显示名或任一登录标识，大小写不敏感；分页 1-based 新在前）。 */
export function fetchGetAiplatformUserList(params: Api.Aiplatform.UserSearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.UserSummary>>({
    url: '/aiplatform/users',
    method: 'get',
    params
  });
}

/** GET /aiplatform/users/{accountId}——平台用户详情（404 IDN_004→6004 走 onError 原文透传）。 */
export function fetchGetAiplatformUserDetail(accountId: string) {
  return request<Api.Aiplatform.UserDetail>({
    url: `/aiplatform/users/${encodeURIComponent(accountId)}`,
    method: 'get'
  });
}

/** GET /aiplatform/users/{accountId}/projects——平台用户名下项目（与项目清单同形，分页 1-based；查无账号空页 200）。 */
export function fetchGetAiplatformUserProjects(accountId: string, params: { page: number; size: number }) {
  return request<Api.Common.PageResponse<Api.Aiplatform.UserProjectSummary>>({
    url: `/aiplatform/users/${encodeURIComponent(accountId)}/projects`,
    method: 'get',
    params
  });
}

/** GET /aiplatform/users/{accountId}/billing/entries——平台用户流水（新在前，分页 1-based；amount 带符号）。 */
export function fetchGetAiplatformUserBillingEntries(accountId: string, params: { page: number; size: number }) {
  return request<Api.Common.PageResponse<Api.Aiplatform.BillingEntry>>({
    url: `/aiplatform/users/${encodeURIComponent(accountId)}/billing/entries`,
    method: 'get',
    params
  });
}

/** GET /aiplatform/users/{accountId}/billing/actions——平台用户运营操作记录（新在前，分页 1-based）。 */
export function fetchGetAiplatformUserBillingActions(accountId: string, params: { page: number; size: number }) {
  return request<Api.Common.PageResponse<Api.Aiplatform.BillingActionRecord>>({
    url: `/aiplatform/users/${encodeURIComponent(accountId)}/billing/actions`,
    method: 'get',
    params
  });
}

/** POST /aiplatform/users/{accountId}/billing/grant——用户账户赠送（回执六件；错误信封走 onError 原文透传）。 */
export function fetchGrantAiplatformUserBilling(accountId: string, data: Api.Aiplatform.UserBillingGrantCommand) {
  return request<Api.Aiplatform.BillingActionResponse>({
    url: `/aiplatform/users/${encodeURIComponent(accountId)}/billing/grant`,
    method: 'post',
    data
  });
}

/** POST /aiplatform/users/{accountId}/billing/manual-topups——用户账户手动充值录入（实到金额/到账时间/依据三必填）。 */
export function fetchManualTopupAiplatformUserBilling(
  accountId: string,
  data: Api.Aiplatform.UserBillingManualTopupCommand
) {
  return request<Api.Aiplatform.BillingActionResponse>({
    url: `/aiplatform/users/${encodeURIComponent(accountId)}/billing/manual-topups`,
    method: 'post',
    data
  });
}

/** POST /aiplatform/users/{accountId}/billing/adjustments——用户账户余额调整（delta 非零带符号，reason 必填）。 */
export function fetchAdjustAiplatformUserBilling(accountId: string, data: Api.Aiplatform.UserBillingAdjustCommand) {
  return request<Api.Aiplatform.BillingActionResponse>({
    url: `/aiplatform/users/${encodeURIComponent(accountId)}/billing/adjustments`,
    method: 'post',
    data
  });
}

/* ---- 余额与流水域（#139——新叶 381：余额池／流水／操作记录／计费参数四读口＋计费参数写口）：
 * 读码 billing:read；计费参数修改挂 billing:param（POST /billing/params/{paramKey} 已在上方）；
 * 金额均为整数分 Long → JSON string；分页 1-based；错误信封走 onError 原文透传。 ---- */

/** GET /aiplatform/billing/pools——余额池清单（kind 1=账户池 2=项目池；keyword 匹配显示名／登录标识或项目名；分页 1-based 新在前）。 */
export function fetchGetAiplatformBillingPools(params: Api.Aiplatform.BillingPoolSearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.BillingPool>>({
    url: '/aiplatform/billing/pools',
    method: 'get',
    params
  });
}

/** GET /aiplatform/billing/entries——全平台流水清单（按 poolId／accountId／projectId／kind 组合筛选；分页 1-based 新在前）。 */
export function fetchGetAiplatformBillingEntries(params: Api.Aiplatform.BillingEntrySearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.BillingEntry>>({
    url: '/aiplatform/billing/entries',
    method: 'get',
    params
  });
}

/** GET /aiplatform/billing/actions——全平台运营操作记录（按 actionType／accountId／projectId 筛选；分页 1-based 新在前）。 */
export function fetchGetAiplatformBillingActions(params: Api.Aiplatform.BillingActionSearchParams) {
  return request<Api.Common.PageResponse<Api.Aiplatform.BillingActionRecord>>({
    url: '/aiplatform/billing/actions',
    method: 'get',
    params
  });
}

/** GET /aiplatform/billing/params——计费参数清单（不分页全量；端侧按 paramKey 升序呈现）。 */
export function fetchGetAiplatformBillingParams() {
  return request<Api.Aiplatform.BillingParam[]>({
    url: '/aiplatform/billing/params',
    method: 'get'
  });
}
