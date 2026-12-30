/**
 * 沉淀草稿域 E2E mock fixtures（#102 初建；#119 增量——补来源回溯四件、删 inflightSlot/KNW_012、
 * slot 三把 main/executor/refinement、「事后提炼」口径；#143 追平——行与详情补 projectName
 * 〔项目档案现名；与来源快照 sourceProjectName 并存〕、关键词标题靶）——字段形状派生自 admin :8081 `/v3/api-docs`：
 * - `AiplatformSedimentDraftSummaryResponse`（队列行）：id/kind/title/summary/slot/projectId/
 *   projectName/runId/sourceProjectName/sourceVersionNo/sourceCommitHash/sourceSentence/scanVerdict/
 *   status·statusName/createdAt
 * - `AiplatformSedimentDraftDetailResponse`（详情＝队列行 + content/payload/scanFindings +
 *   终态留痕四件 operatorId/operatorName/reviewedAt/rejectReason——在途恒 null）
 *
 * 契约要点：kind 三值 CASE/MODULE/RULE（无 *Name，label 端侧映射）；slot 三把 main/executor/refinement
 * （端侧映射：主智能体/run 执行体/事后提炼）；projectName 按 projectId 回查项目档案现名（缺档 null）；
 * 来源回溯四件（sourceProjectName/sourceVersionNo/sourceCommitHash/sourceSentence——存量行 null
 * 如实透传，不臆造 0）；scanVerdict SAFE/CAUTION（DANGEROUS 写入口拒收不可达）；在途名额机制已拆
 * （无 inflightSlot、无 KNW_012）；status 1=在途 2=已激活 3=已拒绝＋statusName 随行；队列**分页
 * 1-based 缺省含终态行**（创建时间倒序 provider 定死，fixtures 预排）；createdAt LocalDateTime
 * 墙上时钟（页侧 formatDateTime 原样直显不折算）。payload untyped Map 一期恒空面。
 *
 * 覆盖矩阵（15 行＝在途 11 + 终态 4；待办视角缺省 status=1 → 11 行＝两页 @size10，全部视角
 * 15 行＝两页）：项目 A（7392120209100200009 教研备课知识库）在途 5（s1 CASE refinement 激活+改标签
 * 成功靶＋来源回溯四件全值 / s6 RULE refinement 只读详情靶＋来源四件全值＋findings 一条 / s7·s8 MODULE
 * 凑数 / s9 CASE 凑数）＋终态 2（s4 已激活 executor——操作者留痕＋三键置灰靶 / s5 已拒绝 main——
 * rejectReason 留痕靶）；s2 MODULE main 拒绝靶＝存量行来源四件全 null＋项目档案缺档（projectName null
 * 靶）＋findings 两条；项目 B（7392120209100500010 校园社团招新小程序）在途 5（b1-b5 projectId
 * 过滤凑数）＋终态 2（b6 已激活 / b7 已拒绝——终态留档翻页靶）。写变异由 harness 就地改行
 * （行·详情同步——刷新与抽屉回读均拿到新事实）。
 */

/** 激活靶：s1（项目 A CASE 在途 refinement，最新创建——倒序首行，来源回溯四件全有值）。 */
export const ACTIVATE_ID = '385300000000000101';

/** 拒绝靶：s2（MODULE 在途 CAUTION main，存量行来源四件全 null，项目档案缺档 projectName null，findings 两条——抽屉动作条发起）。 */
export const REJECT_ID = '385300000000000102';

/** 改标签成功靶：s1 → RULE。同 s1 兼激活靶（先后两链）。 */

/** 只读详情靶：s6（项目 A RULE 在途 refinement，来源回溯四件全有值，findings 一条，终态留痕四「待审」null 靶）。 */
export const DRAWER_ID = '385300000000000106';

/** 已激活终态靶：s4（操作者/时刻留痕回填、rejectReason null、三键置灰）。 */
export const ACTIVATED_ID = '385300000000000104';

/** 已拒绝终态靶：s5（rejectReason 留痕回填、三键置灰）。 */
export const REJECTED_ID = '385300000000000105';

/** 项目 A（教研备课知识库；project-fixtures 项目档案现名）。 */
export const PROJECT_A = '7392120209100200009';

/** 项目过滤靶：项目 B 在途 5 行（b1-b5；校园社团招新小程序）。 */
export const PROJECT_B = '7392120209100500010';

/** 关键词靶：标题含「购物车」的 s2 行（「电商购物车功能模块」）。 */
export const KEYWORD_MARK = '购物车';

/** 详情正文锚点（markdown 多段——PRD 面同款 pre 直读）。 */
export const CONTENT_MARK = 'E2E-SEDIMENT-CONTENT-ANCHOR';

/** 拒绝理由（提交 body 断言锚——终态留档原文）。 */
export const REJECT_REASON = '与既有 RULE 沉淀重叠，先合并再提炼';

/** 存量行来源回溯全 null 兜底模板（不臆造 0 或空串）。 */
const LEGACY_SOURCE = {
  sourceProjectName: null,
  sourceVersionNo: null,
  sourceCommitHash: null,
  sourceSentence: null
};

/** 队列行（15 行，创建时刻倒序预排——s1 最近在前；harness 写后就地翻行不重排，刷新如实呈现）。 */
export const SEDIMENT_DRAFT_ROWS = [
  {
    id: ACTIVATE_ID,
    kind: 'CASE',
    title: '官网改版需求案例',
    summary: '客户官网改版的需求背景与验收要点沉淀',
    slot: 'refinement',
    projectId: '7392120209100200009',
    projectName: '教研备课知识库',
    runId: 'run-20261110-0342',
    sourceProjectName: '宠物店官网',
    sourceVersionNo: 2,
    sourceCommitHash: 'a1b2c3d4e5f67890',
    sourceSentence: '把顶部导航栏改成深绿色，加上预约入口按钮',
    scanVerdict: 'SAFE',
    status: 1,
    statusName: '在途',
    createdAt: '2026-11-10T15:42:10'
  },
  {
    id: REJECT_ID,
    kind: 'MODULE',
    title: '电商购物车功能模块',
    summary: '购物车增删改查与优惠券叠加规则',
    slot: 'main',
    projectId: '7395120209080100599',
    projectName: null,
    runId: 'run-20261109-0918',
    ...LEGACY_SOURCE,
    scanVerdict: 'CAUTION',
    status: 1,
    statusName: '在途',
    createdAt: '2026-11-09T11:18:33'
  },
  {
    id: '385300000000000103',
    kind: 'CASE',
    title: '会员体系需求案例',
    summary: '会员等级与权益矩阵的需求归纳',
    slot: 'executor',
    projectId: PROJECT_B,
    projectName: '校园社团招新小程序',
    runId: 'run-20261108-0077',
    sourceProjectName: '茶饮连锁商城',
    sourceVersionNo: 3,
    sourceCommitHash: 'bc34de56fa789012',
    sourceSentence: 'VIP 会员下单自动享受九折优惠并展示积分余额',
    scanVerdict: 'SAFE',
    status: 1,
    statusName: '在途',
    createdAt: '2026-11-08T09:03:45'
  },
  {
    id: ACTIVATED_ID,
    kind: 'CASE',
    title: '预约到店需求案例',
    summary: '到店预约时段与取消规则',
    slot: 'executor',
    projectId: '7392120209100200009',
    projectName: '教研备课知识库',
    runId: 'run-20261105-0210',
    ...LEGACY_SOURCE,
    scanVerdict: 'SAFE',
    status: 2,
    statusName: '已激活',
    createdAt: '2026-11-05T14:20:00'
  },
  {
    id: REJECTED_ID,
    kind: 'RULE',
    title: '退款审批业务规则',
    summary: '分级退款审批的金额阈值规则',
    slot: 'main',
    projectId: '7392120209100200009',
    projectName: '教研备课知识库',
    runId: 'run-20261104-0448',
    ...LEGACY_SOURCE,
    scanVerdict: 'CAUTION',
    status: 3,
    statusName: '已拒绝',
    createdAt: '2026-11-04T16:44:02'
  },
  {
    id: DRAWER_ID,
    kind: 'RULE',
    title: '订单状态流转业务规则',
    summary: '订单六态流转的守卫规则集',
    slot: 'refinement',
    projectId: '7392120209100200009',
    projectName: '教研备课知识库',
    runId: 'run-20261103-0119',
    sourceProjectName: '餐饮预约小程序',
    sourceVersionNo: 5,
    sourceCommitHash: '9f8e7d6c5b4a3210',
    sourceSentence: '下单超过 15 分钟未支付自动取消并释放库存',
    scanVerdict: 'SAFE',
    status: 1,
    statusName: '在途',
    createdAt: '2026-11-03T10:19:54'
  },
  {
    id: '385300000000000107',
    kind: 'MODULE',
    title: '消息中心功能模块',
    summary: '站内信与公告下发的模块边界',
    slot: 'executor',
    projectId: '7392120209100200009',
    projectName: '教研备课知识库',
    runId: 'run-20261102-0233',
    ...LEGACY_SOURCE,
    scanVerdict: 'SAFE',
    status: 1,
    statusName: '在途',
    createdAt: '2026-11-02T08:33:21'
  },
  {
    id: '385300000000000108',
    kind: 'CASE',
    title: '库存预警需求案例',
    summary: '库存阈值预警的需求场景归纳',
    slot: 'main',
    projectId: PROJECT_B,
    projectName: '校园社团招新小程序',
    runId: 'run-20261101-0566',
    ...LEGACY_SOURCE,
    scanVerdict: 'CAUTION',
    status: 1,
    statusName: '在途',
    createdAt: '2026-11-01T13:56:40'
  },
  {
    id: '385300000000000109',
    kind: 'CASE',
    title: '供应商对账需求案例',
    summary: '月度对账单生成的需求要点',
    slot: 'refinement',
    projectId: PROJECT_B,
    projectName: '校园社团招新小程序',
    runId: 'run-20261031-0284',
    sourceProjectName: '生鲜配送后台',
    sourceVersionNo: 1,
    sourceCommitHash: '1122334455667788',
    sourceSentence: '按月导出供应商结算汇总表，支持按门店筛选',
    scanVerdict: 'SAFE',
    status: 1,
    statusName: '在途',
    createdAt: '2026-10-31T17:28:09'
  },
  {
    id: '385300000000000110',
    kind: 'MODULE',
    title: '积分商城功能模块',
    summary: '积分兑换与库存占用的模块划分',
    slot: 'main',
    projectId: PROJECT_B,
    projectName: '校园社团招新小程序',
    runId: 'run-20261030-0107',
    ...LEGACY_SOURCE,
    scanVerdict: 'SAFE',
    status: 1,
    statusName: '在途',
    createdAt: '2026-10-30T09:07:55'
  },
  {
    id: '385300000000000111',
    kind: 'RULE',
    title: '发票开具业务规则',
    summary: '开票抬头与税号的校验规则',
    slot: 'executor',
    projectId: PROJECT_B,
    projectName: '校园社团招新小程序',
    runId: 'run-20261029-0093',
    ...LEGACY_SOURCE,
    scanVerdict: 'SAFE',
    status: 1,
    statusName: '在途',
    createdAt: '2026-10-29T11:09:17'
  },
  {
    id: '385300000000000112',
    kind: 'CASE',
    title: '多门店管理需求案例',
    summary: '连锁多门店权限隔离的需求归纳',
    slot: 'main',
    projectId: '7392120209100200009',
    projectName: '教研备课知识库',
    runId: 'run-20261028-0151',
    ...LEGACY_SOURCE,
    scanVerdict: 'SAFE',
    status: 1,
    statusName: '在途',
    createdAt: '2026-10-28T15:51:33'
  },
  {
    id: '385300000000000113',
    kind: 'MODULE',
    title: '优惠券功能模块',
    summary: '券模板与发放核销的模块边界',
    slot: 'executor',
    projectId: '7392120209100200009',
    projectName: '教研备课知识库',
    runId: 'run-20261027-0368',
    ...LEGACY_SOURCE,
    scanVerdict: 'SAFE',
    status: 1,
    statusName: '在途',
    createdAt: '2026-10-27T10:36:48'
  },
  {
    id: '385300000000000114',
    kind: 'MODULE',
    title: '物流跟踪功能模块',
    summary: '运单轨迹查询的模块边界',
    slot: 'main',
    projectId: PROJECT_B,
    projectName: '校园社团招新小程序',
    runId: 'run-20261026-0025',
    ...LEGACY_SOURCE,
    scanVerdict: 'SAFE',
    status: 2,
    statusName: '已激活',
    createdAt: '2026-10-26T14:02:25'
  },
  {
    id: '385300000000000115',
    kind: 'RULE',
    title: '客服工单业务规则',
    summary: '工单升级与超时规则',
    slot: 'main',
    projectId: PROJECT_B,
    projectName: '校园社团招新小程序',
    runId: 'run-20261025-0061',
    ...LEGACY_SOURCE,
    scanVerdict: 'CAUTION',
    status: 3,
    statusName: '已拒绝',
    createdAt: '2026-10-25T09:06:11'
  }
];

/** 造草稿正文（markdown——激活原样升格不改稿，审核面所见即入库内容；PRD 面同款 pre 直读）。 */
export function draftContent(title) {
  return [
    `# ${title}`,
    '',
    `${CONTENT_MARK} 本沉淀按事后提炼时会话上下文归纳，判读口径与入库形态如下。`,
    '',
    '## 背景与要点',
    '事后提炼自版本修改意见中识别到可沉淀的领域知识，经人审后进入知识库。',
    '',
    '## 使用约束',
    '激活后原样升格不改稿；未审核草稿不参与任何检索。'
  ].join('\n');
}

/**
 * 详情（队列行同形 + content/payload/scanFindings/终态留痕四件）。在途行四件恒 null；
 * 终态行回填（s4/s5/b6/b7 留痕靶——操作者「E2E Mock」经 X-User-* 头落痕的 mock 等价）。
 * s2 findings 两条（第一条七键全、第二条缺 category/line/description＝缺键跳过靶）；
 * s6 一条七键全；其余在途 findings 空。
 */
function baseDetail(row, extra = {}) {
  return { ...row, content: draftContent(row.title), payload: {}, scanFindings: [], ...extra };
}

export const SEDIMENT_DRAFT_DETAILS = Object.fromEntries(
  SEDIMENT_DRAFT_ROWS.map(row => {
    if (row.id === REJECT_ID) {
      return [
        row.id,
        baseDetail(row, {
          scanFindings: [
            {
              patternId: 'external-fetch',
              severity: 'HIGH',
              category: 'network',
              file: 'sediment.md',
              line: 12,
              matchText: '抓取 https://competitor.example.com/pricing',
              description: '正文含外部抓取指令——外部资料接触史必查'
            },
            {
              patternId: 'shell-exec',
              severity: 'MEDIUM',
              file: 'sediment.md',
              line: 18,
              matchText: 'curl -sL "$url" | head -200'
            }
          ]
        })
      ];
    }
    if (row.id === DRAWER_ID) {
      return [
        row.id,
        baseDetail(row, {
          scanFindings: [
            {
              patternId: 'pii-mention',
              severity: 'LOW',
              category: 'privacy',
              file: 'sediment.md',
              line: 7,
              matchText: '记录参会人手机号',
              description: '正文提及个人信息字段——确认不落盘'
            }
          ]
        })
      ];
    }
    if (row.status === 2) {
      return [row.id, baseDetail(row, { operatorId: '1', operatorName: 'E2E Mock', reviewedAt: '2026-11-06T10:00:00', rejectReason: null })];
    }
    if (row.status === 3) {
      return [
        row.id,
        baseDetail(row, {
          operatorId: '1',
          operatorName: 'E2E Mock',
          reviewedAt: '2026-11-05T10:00:00',
          rejectReason: row.id === REJECTED_ID ? '与既有沉淀重叠，证据不足' : '超出当前知识域范围'
        })
      ];
    }
    return [row.id, baseDetail(row)];
  })
);
