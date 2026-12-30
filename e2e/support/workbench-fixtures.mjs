/**
 * 工作台域 E2E mock fixtures（#134）——字段形状派生自 admin :8081 `/v3/api-docs`：
 * - `AiplatformWorkbenchOverviewResponse`（GET /workbench/overview）：generatedAt ＋ 六块固定声明序
 *   pendingPaymentVouchers / pendingSedimentDrafts / providerBalanceAlerts / resourceAnomalies /
 *   keepRunningStartingProjects / inProgressContractsOrders；NON_NULL 省略——无读码块字段不出现、
 *   降级块 count/items 省略、资源从未采样 count/orphan 两计数/sampledAt 省略（缺测≠零）。
 * - 每块：degraded（primitive boolean 恒在场）/ count（Long → JSON **string**）/ entry（routePath＋query）/
 *   items（至多 5 条，行形状同各域清单行）/ error（仅降级，WorkbenchUpstreamError httpStatus/code/message）。
 * - 资源块额外：orphanContainerCount / orphanVolumeCount / lostWorkspaceCount（Long-string）＋sampledAt，
 *   明细行 kind 1=无主容器 2=无主卷 3=在册失联、count Long-string。
 * - 处理中合同/订单块：contracts / orders 两子块各有 degraded/count/entry/items/error；任一已含子块降级
 *   则整体 degraded=true 且 count 省略、error 取首个降级子块错误信封原值。
 * - 实测入口（本地 BFF）：待核验付款 /aiplatform/payment/pending、待审核标注
 *   /aiplatform/sediment/draft?status=1、余额告警 /aiplatform/provider/account、资源异常
 *   /aiplatform/resource、启动中项目 /aiplatform/project?keepRunning=true&containerStatus=2、
 *   合同 /aiplatform/contract?status=1,2,3、订单 /aiplatform/order?status=1,2,3。
 *
 * 覆盖矩阵：OVERVIEW 正常六块全量（count 含需千分位格式化的 '1234' —— Long-string 转数展示靶；每块 ≤5
 * 条明细；资源 6＝1+2+3 三类齐；处理中 13＝合同 6＋订单 7）／DEGRADED_OVERVIEW（余额告警块降级，其余照常）／
 * SUB_DEGRADED_OVERVIEW（处理中订单子块降级、合同子块照常 → 整体 degraded 且无 count）／
 * NEVER_SAMPLED_OVERVIEW（资源从未采样：count/orphan 两计数/sampledAt 省略、lost='0'、items 空）／
 * RESOURCE_ZERO_OVERVIEW（资源已采样且真零：count='0' 区别于从未采样）。
 */

/** 完整六块 healthy 档（超管/全读码）。 */
export const OVERVIEW = {
  generatedAt: '2026-12-30T10:00:00',
  pendingPaymentVouchers: {
    degraded: false,
    count: '3',
    entry: { routePath: '/aiplatform/payment/pending', query: {} },
    items: [
      {
        orderId: '7393120209100200009',
        projectId: '7393120209100100001',
        projectName: '教研备课知识库',
        ownerAccountId: '7395120209080100002',
        ownerDisplayName: '王十二',
        ownerKind: 1,
        ownerKindName: '账号',
        contractNo: 'SG-8K2QPD',
        nodeId: '911',
        nodeName: '首期开工款',
        amount: '1920000',
        settledAmount: '0',
        remainingAmount: '1920000',
        voucherCount: 1,
        submittedAt: '2026-12-29T09:00:00'
      },
      {
        orderId: '7393120209100200010',
        projectId: '7393120209100100002',
        projectName: '智能排课助手',
        ownerAccountId: '7395120209080100001',
        ownerDisplayName: '赵六',
        ownerKind: 1,
        ownerKindName: '账号',
        contractNo: 'SG-WB002',
        nodeId: '921',
        nodeName: '二期款',
        amount: '580000',
        settledAmount: '100000',
        remainingAmount: '480000',
        voucherCount: 2,
        submittedAt: '2026-12-28T15:30:00'
      },
      {
        orderId: '7393120209100200011',
        projectId: '7393120209100100003',
        projectName: '宠物店官网',
        ownerAccountId: null,
        ownerDisplayName: null,
        ownerKind: 2,
        ownerKindName: '访客',
        contractNo: 'SG-WB003',
        nodeId: '931',
        nodeName: '尾款',
        amount: '120000',
        settledAmount: '0',
        remainingAmount: '120000',
        voucherCount: 1,
        submittedAt: '2026-12-27T11:20:00'
      }
    ]
  },
  pendingSedimentDrafts: {
    degraded: false,
    count: '1234',
    entry: { routePath: '/aiplatform/sediment/draft', query: { status: '1' } },
    items: [
      {
        id: '385300000000000201',
        kind: 'CASE',
        title: '官网改版需求案例',
        summary: '客户官网改版的需求背景与验收要点沉淀',
        slot: 'refinement',
        projectId: '7393120209100100003',
        projectName: '宠物店官网',
        runId: 'run-20261229-01',
        sourceProjectName: '宠物店官网',
        sourceVersionNo: 2,
        sourceCommitHash: 'a1b2c3d4e5f67890',
        sourceSentence: '把顶部导航栏改成深绿色，加上预约入口按钮',
        scanVerdict: 'SAFE',
        status: 1,
        statusName: '在途',
        createdAt: '2026-12-29T10:00:00'
      },
      {
        id: '385300000000000202',
        kind: 'RULE',
        title: '排课冲突先提示后合并',
        summary: '同一教师同一时段不可排两门课的规则沉淀',
        slot: 'main',
        projectId: '7393120209100100002',
        projectName: '智能排课助手',
        runId: 'run-20261228-03',
        sourceProjectName: '排课助手旧版',
        sourceVersionNo: 1,
        sourceCommitHash: 'b2c3d4e5f67890a1',
        sourceSentence: '两个班抢同一老师时先提示，再让我合并',
        scanVerdict: 'CAUTION',
        status: 1,
        statusName: '在途',
        createdAt: '2026-12-28T16:20:00'
      }
    ]
  },
  providerBalanceAlerts: {
    degraded: false,
    count: '2',
    entry: { routePath: '/aiplatform/provider/account', query: {} },
    items: [
      {
        providerKey: 'deepseek',
        balanceAmount: 42.5,
        balanceCurrency: 'CNY',
        balanceThreshold: 100,
        low: true,
        red: false,
        checkedAt: '2026-12-30T08:00:00'
      },
      {
        providerKey: 'volcengine',
        balanceAmount: 12,
        balanceCurrency: 'CNY',
        balanceThreshold: 50,
        low: true,
        red: true,
        checkedAt: '2026-12-30T08:05:00'
      }
    ]
  },
  resourceAnomalies: {
    degraded: false,
    count: '6',
    entry: { routePath: '/aiplatform/resource', query: {} },
    items: [
      { kind: 1, kindName: '无主容器', count: '1' },
      { kind: 2, kindName: '无主卷', count: '2' },
      { kind: 3, kindName: '在册失联', count: '3' }
    ],
    orphanContainerCount: '1',
    orphanVolumeCount: '2',
    lostWorkspaceCount: '3',
    sampledAt: '2026-12-30T09:55:00'
  },
  keepRunningStartingProjects: {
    degraded: false,
    count: '1',
    entry: { routePath: '/aiplatform/project', query: { keepRunning: 'true', containerStatus: '2' } },
    items: [
      {
        id: '7393120209100100002',
        name: '智能排课助手',
        ownerAccountId: '7395120209080100002',
        ownerKind: 1,
        ownerKindName: '账号',
        ownerDisplayName: '王十二',
        type: 1,
        typeName: '官网',
        status: 1,
        statusName: '进行中',
        archived: false,
        createdAt: '2026-12-28T10:00:00',
        updatedAt: '2026-12-30T09:00:00',
        keepRunning: true,
        previewUrl: 'http://10002.localhost/',
        containerStatus: 2,
        containerStatusName: '启动中'
      }
    ]
  },
  inProgressContractsOrders: {
    degraded: false,
    count: '13',
    contracts: {
      degraded: false,
      count: '6',
      entry: { routePath: '/aiplatform/contract', query: { status: '1,2,3' } },
      items: [
        {
          id: 'contract-1',
          contractNo: 'SG-WB001',
          orderId: '7393120209100200009',
          projectId: '7393120209100100001',
          projectName: '教研备课知识库',
          status: 3,
          statusName: '签署进行中',
          version: 1,
          amount: '300000',
          currency: 'CNY',
          createdAt: '2026-12-29T08:00:00'
        },
        {
          id: 'contract-2',
          contractNo: 'SG-WB002',
          orderId: '7393120209100200010',
          projectId: '7393120209100100002',
          projectName: '智能排课助手',
          status: 1,
          statusName: '准备中',
          version: 2,
          amount: '720000',
          currency: 'CNY',
          createdAt: '2026-12-28T09:00:00'
        }
      ]
    },
    orders: {
      degraded: false,
      count: '7',
      entry: { routePath: '/aiplatform/order', query: { status: '1,2,3' } },
      items: [
        {
          id: 'order-1',
          projectId: '7393120209100100003',
          projectName: '宠物店官网',
          ownerAccountId: '7395120209080100001',
          ownerKind: 1,
          ownerKindName: '账号',
          ownerDisplayName: '赵六',
          status: 2,
          statusName: '已报价',
          deliverableType: 2,
          deliverableTypeName: '系统',
          amount: '29900',
          currency: 'CNY',
          createdAt: '2026-12-29T12:00:00',
          quotedAt: '2026-12-29T12:30:00'
        },
        {
          id: 'order-2',
          projectId: '7393120209100100001',
          projectName: '教研备课知识库',
          ownerAccountId: '7395120209080100002',
          ownerKind: 1,
          ownerKindName: '账号',
          ownerDisplayName: '王十二',
          status: 1,
          statusName: '待报价',
          deliverableType: 2,
          deliverableTypeName: '系统',
          amount: null,
          currency: 'CNY',
          createdAt: '2026-12-28T12:00:00',
          quotedAt: null
        }
      ]
    }
  }
};

/** 深拷贝基准档后做变异（避免污染 OVERVIEW）。 */
function variant(mutate) {
  const copy = JSON.parse(JSON.stringify(OVERVIEW));
  mutate(copy);
  return copy;
}

/** 降级档：余额告警块来源不可用（HTTP 502＋业务码 5002＋原文），其余五块照常。 */
export const DEGRADED_OVERVIEW = variant(o => {
  o.providerBalanceAlerts = {
    degraded: true,
    entry: { routePath: '/aiplatform/provider/account', query: {} },
    error: { httpStatus: 502, code: 5002, message: '供应商余额告警查询失败（PRV_012）' }
  };
});

/** 处理中块子块降级档：订单子块降级（HTTP 500＋5001＋原文）、合同子块照常 → 整体 degraded 且无 count。 */
export const SUB_DEGRADED_OVERVIEW = variant(o => {
  o.inProgressContractsOrders.degraded = true;
  delete o.inProgressContractsOrders.count;
  o.inProgressContractsOrders.error = { httpStatus: 500, code: 5001, message: '订单清单查询失败（ORD_001）' };
  o.inProgressContractsOrders.orders = {
    degraded: true,
    entry: { routePath: '/aiplatform/order', query: { status: '1,2,3' } },
    error: { httpStatus: 500, code: 5001, message: '订单清单查询失败（ORD_001）' }
  };
});

/** 资源从未采样档：count/orphan 两计数/sampledAt 按 NON_NULL 省略、items 空、lost='0'（缺测≠零）。 */
export const NEVER_SAMPLED_OVERVIEW = variant(o => {
  o.resourceAnomalies = {
    degraded: false,
    entry: { routePath: '/aiplatform/resource', query: {} },
    items: [],
    lostWorkspaceCount: '0'
  };
});

/** 资源已采样真零档：count='0'、三类计数全 '0'、items 空（与从未采样呈现不同）。 */
export const RESOURCE_ZERO_OVERVIEW = variant(o => {
  o.resourceAnomalies = {
    degraded: false,
    count: '0',
    entry: { routePath: '/aiplatform/resource', query: {} },
    items: [],
    orphanContainerCount: '0',
    orphanVolumeCount: '0',
    lostWorkspaceCount: '0',
    sampledAt: '2026-12-30T09:55:00'
  };
});
