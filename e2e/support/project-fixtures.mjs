/**
 * 项目域 E2E mock fixtures（#58；#132 增保持运行；#138 追平新契约）——字段形状派生自 admin :8081 `/v3/api-docs`：
 * - `AiplatformProjectSummaryResponse`（列表行：id/name/归属人四字段 ownerAccountId·ownerKind·
 *   ownerKindName·ownerDisplayName/type·typeName/status·statusName/archived/keepRunning/
 *   previewUrl/containerStatus·containerStatusName/createdAt/updatedAt）
 * - `AiplatformProjectDetailResponse`（详情：+ keepRunning/keepRunningNote/keepRunningEnabledAt/
 *   keepRunningStarting/workspaceId/prdProducedAt/generatedAt/
 *   activeOrder·latestOrder 订单引用/costSummary 成本指针【cost 币种桶 + unpriced】）
 * - `AiplatformKeepRunningActionResponse`（保持运行动作记录，分页新在前：action 1=打开 2=关闭）
 * - `AiplatformProjectBillingResponse`（项目余额与扣减源只读：pool 可 null／deductionSource／来源账户）
 * - `AiplatformConversationEntryResponse`（对话史 13 键：text/kind·kindName/answered/at +
 *   questionOrdinal〔kind=3 问答卡携带「第 N 问」序号，其余 kind null〕+ failure〔kind=8 失败
 *   留账携带，其余 kind null；前端不渲染〕+ 四载荷 question/closing/attachments/quote——
 *   admin#75 @Schema 文档化结构，#64 前端渲染）
 * - `AiplatformPrdResponse`（PRD 全文：projectId/content/updatedAt）
 * - `AiplatformVersionResponse`（版本列表 8 键新→旧：versionNo〔vN，旧回滚版本 null〕/
 *   current〔序列首条〕/confirmed〔确认指针所指〕+ commitHash/subject/runId/rollbackFrom/
 *   committedAt）/ `AiplatformVersionDetailResponse`（closing 恒 null——收尾卡看对话史
 *   kind=5；回滚版本 runId 空 + rollbackFrom 带）
 *
 * 契约要点（api-docs 实测 + admin#75 @Schema 文档化）：id 为 TSID 字符串；项目状态
 * 1=进行中 3=已归档（archived 同派生）；清单新项目在前（TSID 倒序）——fixtures 按 id 降序；
 * 详情 activeOrder=未终结订单（1|2）、latestOrder=最近任意状态（支付归档后 activeOrder 转空
 * 由本字段承接）；costSummary.cost 按币种分桶（键 = ISO 4217、值 = 金额 number 直读不折算，
 * 空对象 = 无用量或全未配价）；kind 1=user 2=agent 3=question 4=answer 5=closing 6=guide
 * 7=quote（kindName 随行中文「报价卡」），载荷条目 text=null；question 呈现投影 =
 * data.questions[{header,question,multiple,custom,options[{label}]}]；closing = run-finish
 * 收口扩载（可缺省键＝该轮无该事实）；attachments 元素 = {attachmentType:"annotation",
 * annotation:{kind,anchor{selector?,text?,region?},note?}}（#97）；quote =
 * {orderId,event:quoted|repriced}——不含金额（视镜语义 ADR-0017）。
 *
 * 与订单域 fixtures 交叉一致：本清单 12 个项目的 id/name 即订单 fixtures 行里的
 * projectId/projectName（同一批 TSID），运营跨域排查叙事连贯。
 */

/** 列表行（12 条 = 两页 @size10；进行中/已归档混排 + 归属人四字段矩阵：账号/访客 + 预览链接/容器状态矩阵）。 */
export const PROJECT_ROWS = [
  {
    id: '7392120209101200012',
    name: '智能排课助手',
    ownerAccountId: '7395120209080100002',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '王十二',
    type: 2,
    typeName: '电商',
    status: 1,
    statusName: '进行中',
    keepRunning: true,
    archived: false,
    previewUrl: 'https://preview.semgravio.test/p/7392120209101200012',
    containerStatus: 5,
    containerStatusName: '运行中',
    createdAt: '2026-09-12T09:05:00',
    updatedAt: '2026-09-12T18:40:00'
  },
  {
    id: '7392120209100800011',
    name: '幼儿绘本共读机器人',
    ownerAccountId: null,
    ownerKind: 2,
    ownerKindName: '访客',
    ownerDisplayName: null,
    type: 1,
    typeName: '官网',
    status: 3,
    statusName: '已归档',
    keepRunning: false,
    archived: true,
    previewUrl: null,
    containerStatus: 1,
    containerStatusName: '未生成',
    createdAt: '2026-09-11T15:50:00',
    updatedAt: '2026-09-12T10:02:00'
  },
  {
    id: '7392120209100500010',
    name: '校园社团招新小程序',
    ownerAccountId: '7395120209080100001',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '赵六',
    type: 1,
    typeName: '官网',
    status: 1,
    statusName: '进行中',
    keepRunning: false,
    archived: false,
    previewUrl: 'https://preview.semgravio.test/p/7392120209100500010',
    containerStatus: 5,
    containerStatusName: '运行中',
    createdAt: '2026-09-11T09:12:00',
    updatedAt: '2026-09-11T20:16:00'
  },
  {
    id: '7392120209100200009',
    name: '教研备课知识库',
    ownerAccountId: '7395120209080100099',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '钱七',
    type: 2,
    typeName: '电商',
    status: 1,
    statusName: '进行中',
    keepRunning: false,
    archived: false,
    previewUrl: 'https://preview.semgravio.test/p/7392120209100200009',
    containerStatus: 4,
    containerStatusName: '休眠',
    createdAt: '2026-09-10T14:02:00',
    updatedAt: '2026-09-12T11:30:00'
  },
  {
    id: '7392120209092800008',
    name: '家校沟通助手',
    ownerAccountId: '7395120209080100098',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '孙八',
    type: 1,
    typeName: '官网',
    status: 1,
    statusName: '进行中',
    keepRunning: false,
    archived: false,
    previewUrl: null,
    containerStatus: 1,
    containerStatusName: '未生成',
    createdAt: '2026-09-09T10:48:00',
    updatedAt: '2026-09-09T10:48:00'
  },
  {
    id: '7392120209092500007',
    name: '口算天天练',
    ownerAccountId: '7395120209080100011',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '周九',
    type: 2,
    typeName: '电商',
    status: 3,
    statusName: '已归档',
    keepRunning: false,
    archived: true,
    previewUrl: 'https://preview.semgravio.test/p/7392120209092500007',
    containerStatus: 3,
    containerStatusName: '已封存',
    createdAt: '2026-09-09T08:30:00',
    updatedAt: '2026-09-10T09:05:00'
  },
  {
    id: '7392120209092000006',
    name: '英语晨读陪练',
    ownerAccountId: '7395120209080100009',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '吴十',
    type: 1,
    typeName: '官网',
    status: 3,
    statusName: '已归档',
    keepRunning: false,
    archived: true,
    previewUrl: 'https://preview.semgravio.test/p/7392120209092000006',
    containerStatus: 2,
    containerStatusName: '启动中',
    createdAt: '2026-09-08T18:05:00',
    updatedAt: '2026-09-09T16:20:00'
  },
  {
    id: '7392120209091500005',
    name: '实验报告批改助手',
    ownerAccountId: '7395120209080100008',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '郑十一',
    type: 2,
    typeName: '电商',
    status: 1,
    statusName: '进行中',
    keepRunning: false,
    archived: false,
    previewUrl: 'https://preview.semgravio.test/p/7392120209091500005',
    containerStatus: 4,
    containerStatusName: '休眠',
    createdAt: '2026-09-07T13:22:00',
    updatedAt: '2026-09-07T13:22:00'
  },
  {
    id: '7392120209091000004',
    name: '班会课素材生成器',
    ownerAccountId: '7395120209080100097',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '王五',
    type: 1,
    typeName: '官网',
    status: 1,
    statusName: '进行中',
    keepRunning: false,
    archived: false,
    previewUrl: 'https://preview.semgravio.test/p/7392120209091000004',
    containerStatus: 6,
    containerStatusName: '异常',
    createdAt: '2026-09-06T09:58:00',
    updatedAt: '2026-09-08T15:44:00'
  },
  {
    id: '7392120209090500003',
    name: '错题本同步工具',
    ownerAccountId: '7395120209080100096',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '李四',
    type: 2,
    typeName: '电商',
    status: 3,
    statusName: '已归档',
    keepRunning: false,
    archived: true,
    previewUrl: 'https://preview.semgravio.test/p/7392120209090500003',
    containerStatus: 3,
    containerStatusName: '已封存',
    createdAt: '2026-09-05T15:30:00',
    updatedAt: '2026-09-06T10:12:00'
  },
  {
    id: '7392120209090100002',
    name: '听力训练助手',
    ownerAccountId: '7395120209080100095',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '张三',
    type: 1,
    typeName: '官网',
    status: 1,
    statusName: '进行中',
    keepRunning: false,
    archived: false,
    previewUrl: 'https://preview.semgravio.test/p/7392120209090100002',
    containerStatus: 5,
    containerStatusName: '运行中',
    createdAt: '2026-09-04T09:02:00',
    updatedAt: '2026-09-04T09:02:00'
  },
  {
    id: '7392120209082800001',
    name: '作文批改引擎',
    ownerAccountId: '7395120209080100095',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '张三',
    type: 2,
    typeName: '电商',
    status: 1,
    statusName: '进行中',
    keepRunning: false,
    archived: false,
    previewUrl: null,
    containerStatus: 1,
    containerStatusName: '未生成',
    createdAt: '2026-09-03T17:10:00',
    updatedAt: '2026-09-05T11:26:00'
  }
];

/** 详情（按 id 索引；E2E 打开：迭代中主档 / 已支付承接档 / 归档照读档 / 访客未生成档）。 */
export const PROJECT_DETAILS = {
  /** 进行中——activeOrder 未终结（已报价）冻结迭代；休眠容器（预览带提示）；对话史/PRD/版本全量演示主档。 */
  '7392120209100200009': {
    id: '7392120209100200009',
    name: '教研备课知识库',
    ownerAccountId: '7395120209080100099',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '钱七',
    previewUrl: 'https://preview.semgravio.test/p/7392120209100200009',
    containerStatus: 4,
    containerStatusName: '休眠',
    workspaceId: '7394120209100200099',
    type: 2,
    typeName: '电商',
    status: 1,
    statusName: '进行中',
    archived: false,
    keepRunning: false,
    keepRunningNote: null,
    keepRunningEnabledAt: null,
    keepRunningStarting: false,
    createdAt: '2026-09-10T14:02:00',
    updatedAt: '2026-09-12T11:30:00',
    prdProducedAt: '2026-09-10T15:20:00',
    generatedAt: '2026-09-10T18:46:00',
    activeOrder: { id: '7393120209100200009', status: 2, statusName: '已报价' },
    latestOrder: { id: '7393120209100200009', status: 2, statusName: '已报价' },
    // 盖帽布尔三态靶（#97）：null＝provider 未发版窗口「未知」——生产承接 e2e 初始未知断言锚
    needsUserSupplement: null,
    // 币种桶（admin#75 文档化）：已计价 USD 12.34——详情概览 chips 断言锚点
    costSummary: { cost: { USD: 12.34 }, unpriced: false }
  },
  /** 进行中——已支付未归档：activeOrder 转空、latestOrder 承接；PRD 未产出（4015 演示）。 */
  '7392120209100500010': {
    id: '7392120209100500010',
    name: '校园社团招新小程序',
    ownerAccountId: '7395120209080100001',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '赵六',
    previewUrl: 'https://preview.semgravio.test/p/7392120209100500010',
    containerStatus: 5,
    containerStatusName: '运行中',
    workspaceId: '7394120209100500098',
    type: 1,
    typeName: '官网',
    status: 1,
    statusName: '进行中',
    archived: false,
    keepRunning: false,
    keepRunningNote: null,
    keepRunningEnabledAt: null,
    keepRunningStarting: false,
    createdAt: '2026-09-11T09:12:00',
    updatedAt: '2026-09-11T20:16:00',
    prdProducedAt: null,
    generatedAt: '2026-09-11T17:35:00',
    activeOrder: null,
    latestOrder: { id: '7393120209100500010', status: 3, statusName: '已支付' },
    // 盖帽布尔真值靶（#97）：显式 false——生产中档直读关闭（非未知），e2e 真值初始化断言锚
    needsUserSupplement: false,
    // 空桶 + unpriced：空态文案（不伪装 0）+ 警示标记断言锚点
    costSummary: { cost: {}, unpriced: true }
  },
  /** 已归档——归档照读（工作区/对话/PRD/版本全可读）；版本含回滚 + closing 缺位。 */
  '7392120209092500007': {
    id: '7392120209092500007',
    name: '口算天天练',
    ownerAccountId: '7395120209080100011',
    ownerKind: 1,
    ownerKindName: '账号',
    ownerDisplayName: '周九',
    previewUrl: 'https://preview.semgravio.test/p/7392120209092500007',
    containerStatus: 3,
    containerStatusName: '已封存',
    workspaceId: '7394120209092500097',
    type: 2,
    typeName: '电商',
    status: 3,
    statusName: '已归档',
    archived: true,
    keepRunning: true,
    keepRunningNote: '归档演示项目，保留可读',
    keepRunningEnabledAt: '2026-09-09T10:00:00',
    keepRunningStarting: false,
    createdAt: '2026-09-09T08:30:00',
    updatedAt: '2026-09-10T09:05:00',
    prdProducedAt: '2026-09-09T09:40:00',
    generatedAt: '2026-09-09T16:08:00',
    activeOrder: null,
    latestOrder: { id: '7393120209092500007', status: 4, statusName: '已归档' },
    // 盖帽布尔三态靶（#97）：显式 true——三态在 fixtures 层全铺开，归档档不被生产签 e2e 打开
    needsUserSupplement: true,
    costSummary: { cost: { CNY: 5.2 }, unpriced: false }
  },
  /** 访客项目＋未生成系统：归属人不可点、头部不显示预览链接、容器状态「未生成」。 */
  '7392120209100800011': {
    id: '7392120209100800011',
    name: '幼儿绘本共读机器人',
    ownerAccountId: null,
    ownerKind: 2,
    ownerKindName: '访客',
    ownerDisplayName: null,
    previewUrl: null,
    containerStatus: 1,
    containerStatusName: '未生成',
    workspaceId: '7394120209100800011',
    type: 1,
    typeName: '官网',
    status: 3,
    statusName: '已归档',
    archived: true,
    keepRunning: false,
    keepRunningNote: null,
    keepRunningEnabledAt: null,
    keepRunningStarting: false,
    createdAt: '2026-09-11T15:50:00',
    updatedAt: '2026-09-12T10:02:00',
    prdProducedAt: null,
    generatedAt: null,
    activeOrder: null,
    latestOrder: null,
    needsUserSupplement: false,
    costSummary: { cost: {}, unpriced: false }
  }
};

/**
 * 项目「保持运行」开关操作记录（GET /projects/{id}/keep-running-actions；新在前）。
 * 教研备课知识库 6 条（默认 size=5 → 两页，第 2 页 1 条；action 1=打开 2=关闭 混合、备注可空）。
 */
export const KEEP_RUNNING_ACTIONS = {
  '7392120209100200009': [
    {
      id: '7397120209102000006',
      action: 2,
      actionName: '关闭',
      note: '演示结束，恢复自动回收',
      operatorId: '1',
      operatorName: '运营甲',
      actedAt: '2026-12-28T16:00:00'
    },
    {
      id: '7397120209102000005',
      action: 1,
      actionName: '打开',
      note: '长期演示环境，请勿自动回收',
      operatorId: '1',
      operatorName: '运营甲',
      actedAt: '2026-12-20T09:30:00'
    },
    {
      id: '7397120209102000004',
      action: 2,
      actionName: '关闭',
      note: null,
      operatorId: '2',
      operatorName: '运营乙',
      actedAt: '2026-12-15T11:00:00'
    },
    {
      id: '7397120209102000003',
      action: 1,
      actionName: '打开',
      note: '周末活动保活',
      operatorId: '1',
      operatorName: '运营甲',
      actedAt: '2026-12-10T08:00:00'
    },
    {
      id: '7397120209102000002',
      action: 2,
      actionName: '关闭',
      note: '活动结束',
      operatorId: '2',
      operatorName: '运营乙',
      actedAt: '2026-12-05T18:00:00'
    },
    {
      id: '7397120209102000001',
      action: 1,
      actionName: '打开',
      note: null,
      operatorId: '1',
      operatorName: '运营甲',
      actedAt: '2026-12-01T10:00:00'
    }
  ],
  '7392120209100500010': [],
  '7392120209092500007': []
};

/**
 * 项目余额与扣减源只读（GET /projects/{projectId}/billing）。
 * 0009：账户余额源 + 项目池有余额 + 已付费；0010：从未入池／未选源（全 null，paid=false 试用）；
 * 0007：项目余额源（已封存）。
 */
export const PROJECT_BILLINGS = {
  '7392120209100200009': {
    projectId: '7392120209100200009',
    pool: { poolId: '7396120209102000001', balance: '128800', currency: 'CNY' },
    deductionSource: 1,
    deductionSourceName: '账户余额',
    sourceAccountId: '7395120209080100012',
    sourceAccountName: '林默',
    sourceSelectedAt: '2026-12-10T12:00:00',
    flippedAt: '2026-12-01T09:00:00',
    paid: true
  },
  '7392120209100500010': {
    projectId: '7392120209100500010',
    pool: null,
    deductionSource: null,
    deductionSourceName: null,
    sourceAccountId: null,
    sourceAccountName: null,
    sourceSelectedAt: null,
    flippedAt: null,
    paid: false
  },
  '7392120209092500007': {
    projectId: '7392120209092500007',
    pool: { poolId: '7396120209102000002', balance: '78000', currency: 'CNY' },
    deductionSource: 2,
    deductionSourceName: '项目余额',
    sourceAccountId: null,
    sourceAccountName: null,
    sourceSelectedAt: '2026-09-09T09:00:00',
    flippedAt: '2026-09-09T08:30:00',
    paid: true
  }
};

/**
 * 对话史（按项目 id；全量同序 id 升序 = 对话序；kind 1–8 全覆盖，载荷按 admin#75 文档化结构）。
 * questionOrdinal：kind=3 问答卡携带序号（其余 kind null）；failure：kind=8 失败留账携带
 * （其余 kind null，前端不渲染）。
 */
export const CONVERSATIONS = {
  /**
   * 教研备课知识库：开场（随带双圈注附件）→ 问答（已答）→ 收尾卡（#88 全字段）→ 首次报价卡 →
   * 迭代意见 → 挂起问答卡（answered=false，可多选）→ 改价卡（repriced 运营提示）。
   * 第二轮「协同批注」：挂起问答卡与改价卡；末尾一条 kind=8 失败留账（failure 靶，前端不渲染）。
   */
  '7392120209100200009': [
    {
      id: '1',
      kind: 1,
      kindName: '用户',
      runId: null,
      text: '我们想做一个教研备课知识库，先把组内教案沉淀下来。',
      question: null,
      questionOrdinal: null,
      closing: null,
      // 圈注附件两枚（#97 契约形）：select 点选（selector+text 锚定）/ circle 拖框（region+note）
      attachments: [
        {
          attachmentType: 'annotation',
          annotation: { kind: 'select', anchor: { selector: '#prd-goal-list', text: '教案结构化沉淀' } }
        },
        {
          attachmentType: 'annotation',
          annotation: { kind: 'circle', anchor: { region: { x: 10, y: 20, width: 300, height: 120 } }, note: '这一段要保留' }
        }
      ],
      quote: null,
      failure: null,
      answered: false,
      at: '2026-09-10T14:02:10'
    },
    {
      id: '2',
      kind: 2,
      kindName: '智能体',
      runId: 'run-20260910-a1',
      text: '收到。我先梳理需求：按学科与年级组织教案，支持检索与协同批注，对吗？',
      question: null,
      questionOrdinal: null,
      closing: null,
      attachments: null,
      quote: null,
      failure: null,
      answered: false,
      at: '2026-09-10T14:03:00'
    },
    {
      id: '3',
      kind: 3,
      kindName: '问答',
      runId: 'run-20260910-a1',
      text: null,
      question: {
        runId: 'run-20260910-a1',
        sessionId: 's-20260910-01',
        engine: 'agentscope',
        summary: '需要确认首版迭代优先级',
        engineRef: 'req-101',
        data: {
          toolCalls: [{ id: 'tc-1', name: 'ask_user', input: { header: '迭代优先级', question: '优先级最高的是哪个方向？' } }],
          questions: [
            {
              header: '迭代优先级',
              question: '优先级最高的是哪个方向？',
              multiple: false,
              custom: true,
              options: [{ label: '检索优化' }, { label: '协同批注' }]
            }
          ]
        }
      },
      questionOrdinal: 1,
      closing: null,
      attachments: null,
      quote: null,
      failure: null,
      answered: true,
      at: '2026-09-10T14:03:40'
    },
    {
      id: '4',
      kind: 4,
      kindName: '作答',
      runId: 'run-20260910-a1',
      text: '检索优先，批注可以放到下一轮。',
      question: null,
      questionOrdinal: null,
      closing: null,
      attachments: null,
      quote: null,
      failure: null,
      answered: false,
      at: '2026-09-10T14:04:20'
    },
    {
      id: '5',
      kind: 5,
      kindName: '收尾卡',
      runId: 'run-20260910-a1',
      text: null,
      question: null,
      questionOrdinal: null,
      closing: {
        summary: '首版知识库骨架落地：教案入库 + 学科年级检索（PRD 同步补充批注需求）',
        prdChanged: true,
        prdNote: '补充第二轮批注范围',
        systemChanged: true,
        systemNote: '起服了检索服务',
        files: [{ path: 'src/search/Index.ts', added: 40, removed: 0 }],
        durationMs: 1043000,
        selfTest: { total: 3 },
        version: '8e21b0196c3d7a590b0e123456789abcdef0123'
      },
      attachments: null,
      quote: null,
      failure: null,
      answered: false,
      at: '2026-09-10T18:46:00'
    },
    {
      id: '6',
      kind: 7,
      kindName: '报价卡',
      runId: null,
      text: null,
      question: null,
      questionOrdinal: null,
      closing: null,
      attachments: null,
      quote: { orderId: '3897654321098765432', event: 'quoted' },
      failure: null,
      answered: false,
      at: '2026-09-10T18:47:00'
    },
    {
      id: '7',
      kind: 1,
      kindName: '用户',
      runId: null,
      text: '第二版把协同批注加上。',
      question: null,
      questionOrdinal: null,
      closing: null,
      attachments: null,
      quote: null,
      failure: null,
      answered: false,
      at: '2026-09-12T10:20:00'
    },
    {
      id: '8',
      kind: 6,
      kindName: '平台引导',
      runId: null,
      text: '已收到你的迭代意见，构建完成后会在这里同步结果。',
      question: null,
      questionOrdinal: null,
      closing: null,
      attachments: null,
      quote: null,
      failure: null,
      answered: false,
      at: '2026-09-12T10:20:05'
    },
    {
      id: '9',
      kind: 3,
      kindName: '问答',
      runId: 'run-20260912-b2',
      text: null,
      question: {
        runId: 'run-20260912-b2',
        sessionId: 's-20260912-02',
        engine: 'agentscope',
        summary: '确认批注协作范围',
        engineRef: 'req-118',
        data: {
          toolCalls: [{ id: 'tc-2', name: 'ask_user', input: { header: '批注协作', question: '批注需要支持@人吗？' } }],
          questions: [
            {
              header: '批注协作',
              question: '批注需要支持@人吗？',
              multiple: true,
              custom: true,
              options: [{ label: '支持@人' }, { label: '不需要' }]
            }
          ]
        }
      },
      questionOrdinal: 2,
      closing: null,
      attachments: null,
      quote: null,
      failure: null,
      answered: false,
      at: '2026-09-12T11:30:00'
    },
    {
      id: '10',
      kind: 7,
      kindName: '报价卡',
      runId: null,
      text: null,
      question: null,
      questionOrdinal: null,
      closing: null,
      attachments: null,
      quote: { orderId: '3897654321098765432', event: 'repriced' },
      failure: null,
      answered: false,
      at: '2026-09-12T11:35:00'
    },
    {
      id: '11',
      kind: 8,
      kindName: '失败留账',
      runId: 'run-20260912-f1',
      text: null,
      question: null,
      questionOrdinal: null,
      closing: null,
      attachments: null,
      quote: null,
      failure: {
        error: '模型响应超时-绝不渲染到前端',
        durationMs: 183420,
        attempts: [{ attempt: 1, durationMs: 61200, modelId: 'deepseek-v4-flash', llmMs: 58000, toolsMs: 2000 }]
      },
      answered: false,
      at: '2026-09-12T11:40:00'
    }
  ],
  /** 口算天天练（归档照读）：短对话 + 收尾卡（可缺省键子集——该轮无 files/selfTest/version 事实）。 */
  '7392120209092500007': [
    {
      id: '21',
      kind: 1,
      kindName: '用户',
      runId: null,
      text: '口算练习要能按年级出题，自动判分。',
      question: null,
      questionOrdinal: null,
      closing: null,
      attachments: null,
      quote: null,
      failure: null,
      answered: false,
      at: '2026-09-09T08:30:10'
    },
    {
      id: '22',
      kind: 5,
      kindName: '收尾卡',
      runId: 'run-20260909-c3',
      text: null,
      question: null,
      questionOrdinal: null,
      closing: { summary: '口算出题与判分落地', prdChanged: false, systemChanged: true, durationMs: 655000 },
      attachments: null,
      quote: null,
      failure: null,
      answered: false,
      at: '2026-09-09T16:08:00'
    }
  ]
};

/** PRD 全文（按项目 id；校园社团招新小程序缺档 → mock 404 PRD_NOT_PRODUCED 走 toast）。 */
export const PRDS = {
  '7392120209100200009': {
    projectId: '7392120209100200009',
    content:
      '# 教研备课知识库\n\n## 背景\n组内教案分散在个人网盘，检索困难。\n\n## 目标\n1. 教案结构化沉淀\n2. 按学科/年级检索\n3. 备课组协同批注（第二轮迭代）\n\n## 非目标\n- 不做学生侧访问',
    updatedAt: '2026-09-10T15:20:00'
  },
  '7392120209092500007': {
    projectId: '7392120209092500007',
    content: '# 口算天天练\n\n## 目标\n按年级出题、自动判分、错题回顾。',
    updatedAt: '2026-09-09T09:40:00'
  }
};

/** #120：长提交信息样本（多行）——钉「主题」列单行省略、详情区完整显示。 */
const LONG_COMMIT_SUBJECT =
  '收口：协同批注功能落地——需求说明一句话：我们每季度要把几十份教案收上来、检查、排序、合并成一本目录，请做一页后台系统，把这四件事搬到线上。\n' +
  '范围一：填报。项目经理按模板录入教案，字段含学科、年级、章节、来源渠道。\n' +
  '范围二：检查。系统自动校验必填项与格式，缺项退回补录。\n' +
  '范围三：排序。按学科、年级、录入时间排，支持手动拖拽。\n' +
  '范围四：合并导出。选定项目后一键导出带目录、页码的 PDF。';

/** 版本列表（按项目 id；git log 新→旧；含 versionNo/current/confirmed 三件套，旧回滚版本 versionNo null）。 */
export const VERSIONS = {
  '7392120209100200009': [
    {
      commitHash: '9f31c02a7d4e8b6a0c1f23456789abcdef01234',
      subject: LONG_COMMIT_SUBJECT,
      versionNo: 2,
      runId: 'run-20260912-b2',
      rollbackFrom: null,
      committedAt: '2026-09-12T11:28:00',
      current: true,
      confirmed: false
    },
    {
      commitHash: '8e21b0196c3d7a590b0e123456789abcdef0123',
      subject: '收口：首版知识库骨架与检索',
      versionNo: 1,
      runId: 'run-20260910-a1',
      rollbackFrom: null,
      committedAt: '2026-09-10T18:45:00',
      current: false,
      confirmed: true
    },
    {
      commitHash: '7d10a0185b2c6948a0d0123456789abcdef012',
      subject: '回滚到首版骨架后的修复',
      versionNo: null,
      runId: null,
      rollbackFrom: '8e21b0196c3d7a590b0e123456789abcdef0123',
      committedAt: '2026-09-09T12:00:00',
      current: false,
      confirmed: false
    }
  ],
  '7392120209092500007': [
    {
      commitHash: '6c009f074a1b583790c0abcdef0123456789',
      subject: '收口：口算出题与判分',
      versionNo: 1,
      runId: 'run-20260909-c3',
      rollbackFrom: null,
      committedAt: '2026-09-09T16:07:00',
      current: true,
      confirmed: true
    }
  ]
};

/** 版本详情（按 `${projectId}:${ref}`；closing 恒 null，收尾卡看对话史 kind=5）。 */
export const VERSION_DETAILS = {
  '7392120209100200009:9f31c02a7d4e8b6a0c1f23456789abcdef01234': {
    commitHash: '9f31c02a7d4e8b6a0c1f23456789abcdef01234',
    subject: LONG_COMMIT_SUBJECT,
    runId: 'run-20260912-b2',
    rollbackFrom: null,
    committedAt: '2026-09-12T11:28:00',
    closing: null
  },
  '7392120209100200009:8e21b0196c3d7a590b0e123456789abcdef0123': {
    commitHash: '8e21b0196c3d7a590b0e123456789abcdef0123',
    subject: '收口：首版知识库骨架与检索',
    runId: 'run-20260910-a1',
    rollbackFrom: null,
    committedAt: '2026-09-10T18:45:00',
    closing: null
  },
  '7392120209100200009:7d10a0185b2c6948a0d0123456789abcdef012': {
    commitHash: '7d10a0185b2c6948a0d0123456789abcdef012',
    subject: '回滚到首版骨架后的修复',
    runId: null,
    rollbackFrom: '8e21b0196c3d7a590b0e123456789abcdef0123',
    committedAt: '2026-09-09T12:00:00',
    closing: null
  },
  '7392120209092500007:6c009f074a1b583790c0abcdef0123456789': {
    commitHash: '6c009f074a1b583790c0abcdef0123456789',
    subject: '收口：口算出题与判分',
    runId: 'run-20260909-c3',
    rollbackFrom: null,
    committedAt: '2026-09-09T16:07:00',
    closing: null
  }
};

/**
 * 交付文件树（按项目 id；#59）——形状派生自 `AiplatformProjectFilesResponse` /
 * `FileEntry`：只列文件 [{path,size}]（目录由前端按路径段合成）、size Long（字节）→ **string**、
 * path 按路径稳定排序。交付口径 = 剔 data/、.platform/、node_modules/ 与 .env（.env 不入树，
 * 故机密拒读 4020 经树不可达——mock 只覆盖树内可达的 4022/4023 两类拒读，与契约一致）。
 * 树含根级文件 + 三层目录（assets/docs/src×2），覆盖前端目录合成与默认展开。
 */
export const FILE_TREES = {
  '7392120209100500010': {
    projectId: '7392120209100500010',
    files: [
      { path: 'assets/hero.png', size: '5242880' },
      { path: 'docs/PRD.md', size: '2048' },
      { path: 'package.json', size: '512' },
      { path: 'src/app/page.tsx', size: '10240' },
      { path: 'src/components/Card.tsx', size: '4096' },
      { path: 'src/lib/utils.ts', size: '2560' },
      { path: 'src/sitemap.raw.map', size: '12582912' }
    ]
  }
};

/** 文本文件内容（按 `${projectId}:${path}`；path 原样回显 + content 工作区原样文本）。 */
export const FILE_CONTENTS = {
  '7392120209100500010:package.json': {
    path: 'package.json',
    content: '{\n  "name": "club-recruit-miniapp",\n  "version": "0.3.1",\n  "private": true\n}'
  },
  '7392120209100500010:docs/PRD.md': {
    path: 'docs/PRD.md',
    content: '# 社团招新小程序 PRD\n\n## 目标\n线上报名、社团审核、名单一键导出。'
  },
  '7392120209100500010:src/app/page.tsx': {
    path: 'src/app/page.tsx',
    content: 'export default function Page() {\n  return <main>社团招新报名入口</main>;\n}'
  }
};

/**
 * 拒读响应（按 `${projectId}:${path}`；AiplatformUpstreamErrorAdvice 形状——HTTP 状态照抄 provider、
 * code=数字业务码、message 原文）。两类树内可达拒读：超 1MiB 上限 4022 / 非文本 4023——
 * 前端统一「无法预览」一态兜底，两码同 UI 态正是 mock 要钉死的事实。
 */
export const FILE_REJECTIONS = {
  '7392120209100500010:src/sitemap.raw.map': {
    status: 400,
    code: 4022,
    message: '文件超过在线查看上限（1 MiB）（PRJ_022）'
  },
  '7392120209100500010:assets/hero.png': {
    status: 400,
    code: 4023,
    message: '非文本文件，无法在线查看（PRJ_023）'
  }
};
