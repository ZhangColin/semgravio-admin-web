/**
 * 余额与流水域 E2E mock fixtures（#139）——字段形状派生自 admin :8081 `/v3/api-docs`：
 * - `AiplatformBillingPoolResponse`（GET /billing/pools）：poolId/kind/kindName（1=账户池 2=项目池）/
 *   accountId·accountName（仅账户池）/projectId·projectName（仅项目池）/balance（分，Long→JSON string，
 *   可为负）/currency。
 * - `AiplatformBillingEntryResponse`（GET /billing/entries）：entryId/poolId/kind·kindName（1=入账
 *   2=扣减 3=调整）/source·sourceName（仅入账行有值：1=自助充值 2=赠送 3=手动充值，扣减/调整为 null）/
 *   amount（带符号）/balanceAfter（可负）/currency/accountId·accountName/projectId·projectName/note/
 *   operatorId·operatorName/createdAt；分页 1-based 新在前。
 * - `AiplatformBillingActionRecordResponse`（GET /billing/actions）：id/actionType·actionTypeName
 *   （1=赠送 2=手动充值 3=余额调整 4=扣减源调整）/accountId·accountName/projectId·projectName/poolId/
 *   amount/balanceBefore/balanceAfter/detail 原样（手动充值=receivedAmount·receivedAt·evidence；
 *   余额调整=reason；扣减源调整=oldSource·oldSourceName·oldAccountId·newSource·newSourceName·newAccountId；
 *   赠送=null）/operatorId·operatorName/createdAt；分页 1-based 新在前。
 * - `AiplatformBillingParamResponse`（GET /billing/params）：paramKey/paramValue（number，无量纲正数）/
 *   operatorId·operatorName/updatedAt；不分页全量，服务端定死按 paramKey 升序（端侧不重排）。真实库当前
 *   仅 conversion_rate——mock 增第二键 settlement_buffer_rate 以验升序呈现与「参数项枚举下拉」两选项。
 * - POST /billing/params/{paramKey}：命令体 `AiplatformBillingAdjustParamCommand { value }`；成功 data null。
 *   错误 BILL_015（8015 参数键不存在）/ BILL_016（8016 参数值须为正数）/ BILL_028（8028 操作者信息缺失）
 *   原文透传靶。
 *
 * 覆盖矩阵：账户池 12 条（复用 user-fixtures 的 12 个账号 id/显示名/余额，分页 size=10 → 页 1 十条／
 * 页 2 两条；林默池 id 与 user-fixtures 的 LINMO_POOL_ID 对齐；keyword 按显示名或登录标识——ACCOUNT_LOGINS
 * 提供 12 账号的登录标识）；项目池 4 条（对齐 project-fixtures 项目 id/名；校园社团招新小程序池余额为负
 * -1250＝-¥12.50 负余额靶）；流水 8 条（林默池 5 条覆盖入账三种来源 1/2/3＋扣减＋调整、扣减带项目归属与
 * 空操作者；项目池 3 条——教研池入账+调整、校园池扣减后余额为负 -1250）；操作记录 4 条覆盖 1/2/3/4
 * 全部 actionType（4 扣减源调整无金额/前后余额，detail 为换源快照）；计费参数 2 条（倒序回传验端侧升序）。
 */

/** 账号 id 常量（与 user-fixtures 同一批 TSID，便于挂 user fixtures 时联动详情页）。 */
const ACC = n => `73951202090801000${String(n).padStart(2, '0')}`;
export const LINMO_ID = ACC(12);
export const ALICE_ID = ACC(10);

/** 余额池 id 常量（E2E 断言锚点）。 */
export const LINMO_POOL_ID = '7396120209210100001';
export const JIAOYAN_POOL_ID = '7396120209102000001';
export const XIAOYUAN_POOL_ID = '7396120209102000003';

/** 项目 id 常量（对齐 project-fixtures）。 */
export const JIAOYAN_PROJECT_ID = '7392120209100200009';
export const XIAOYUAN_PROJECT_ID = '7392120209100500010';

/** 12 账号登录标识（keyword 按登录标识搜索的 mock 数据源；与 user-fixtures 一致）。 */
export const ACCOUNT_LOGINS = {
  [ACC(12)]: ['oidc-sub-linmo-001', 'LinMo@Example.com', '13800000012'],
  [ACC(11)]: ['oidc-sub-zhoujiu-011'],
  [ACC(10)]: ['alice@corp.example'],
  [ACC(9)]: ['13800000009'],
  [ACC(8)]: ['zheng11@example.com'],
  [ACC(7)]: ['13800000007'],
  [ACC(6)]: ['oidc-sub-chenshisan-006'],
  [ACC(5)]: ['chu14@example.com'],
  [ACC(4)]: ['oidc-sub-wei15-004'],
  [ACC(3)]: ['jiang16@example.com'],
  [ACC(2)]: ['ext-wangshi2'],
  [ACC(1)]: ['ext-zhaoliu']
};

/** 12 个账户池（新在前，与 user-fixtures 账号顺序同序：林默→赵六；余额与 user-fixtures 一致）。 */
export const BILLING_POOLS = [
  {
    poolId: LINMO_POOL_ID,
    kind: 1,
    kindName: '账户池',
    accountId: ACC(12),
    accountName: '林默',
    projectId: null,
    projectName: null,
    balance: '128800',
    currency: 'CNY'
  },
  {
    poolId: '7396120209210100011',
    kind: 1,
    kindName: '账户池',
    accountId: ACC(11),
    accountName: '周九',
    projectId: null,
    projectName: null,
    balance: '0',
    currency: 'CNY'
  },
  {
    poolId: '7396120209210100002',
    kind: 1,
    kindName: '账户池',
    accountId: ACC(10),
    accountName: 'Alice Chen',
    projectId: null,
    projectName: null,
    balance: '5000',
    currency: 'CNY'
  },
  {
    poolId: '7396120209210100009',
    kind: 1,
    kindName: '账户池',
    accountId: ACC(9),
    accountName: '吴十',
    projectId: null,
    projectName: null,
    balance: '999999',
    currency: 'CNY'
  },
  {
    poolId: '7396120209210100008',
    kind: 1,
    kindName: '账户池',
    accountId: ACC(8),
    accountName: '郑十一',
    projectId: null,
    projectName: null,
    balance: '2500',
    currency: 'CNY'
  },
  {
    poolId: '7396120209210100007',
    kind: 1,
    kindName: '账户池',
    accountId: ACC(7),
    accountName: '冯十二',
    projectId: null,
    projectName: null,
    balance: '8800',
    currency: 'CNY'
  },
  {
    poolId: '7396120209210100006',
    kind: 1,
    kindName: '账户池',
    accountId: ACC(6),
    accountName: '陈十三',
    projectId: null,
    projectName: null,
    balance: '0',
    currency: 'CNY'
  },
  {
    poolId: '7396120209210100005',
    kind: 1,
    kindName: '账户池',
    accountId: ACC(5),
    accountName: '褚十四',
    projectId: null,
    projectName: null,
    balance: '66000',
    currency: 'CNY'
  },
  {
    poolId: '7396120209210100004',
    kind: 1,
    kindName: '账户池',
    accountId: ACC(4),
    accountName: '卫十五',
    projectId: null,
    projectName: null,
    balance: '0',
    currency: 'CNY'
  },
  {
    poolId: '7396120209210100003',
    kind: 1,
    kindName: '账户池',
    accountId: ACC(3),
    accountName: '蒋十六',
    projectId: null,
    projectName: null,
    balance: '12000',
    currency: 'CNY'
  },
  {
    poolId: '7396120209210100012',
    kind: 1,
    kindName: '账户池',
    accountId: ACC(2),
    accountName: '王十二',
    projectId: null,
    projectName: null,
    balance: '200000',
    currency: 'CNY'
  },
  {
    poolId: '7396120209210100013',
    kind: 1,
    kindName: '账户池',
    accountId: ACC(1),
    accountName: '赵六',
    projectId: null,
    projectName: null,
    balance: '300000',
    currency: 'CNY'
  },
  /* ---- 项目池 ---- */
  {
    poolId: JIAOYAN_POOL_ID,
    kind: 2,
    kindName: '项目池',
    accountId: null,
    accountName: null,
    projectId: JIAOYAN_PROJECT_ID,
    projectName: '教研备课知识库',
    balance: '88000',
    currency: 'CNY'
  },
  {
    poolId: '7396120209102000002',
    kind: 2,
    kindName: '项目池',
    accountId: null,
    accountName: null,
    projectId: '7392120209092500007',
    projectName: '口算天天练',
    balance: '78000',
    currency: 'CNY'
  },
  {
    poolId: XIAOYUAN_POOL_ID,
    kind: 2,
    kindName: '项目池',
    accountId: null,
    accountName: null,
    projectId: XIAOYUAN_PROJECT_ID,
    projectName: '校园社团招新小程序',
    balance: '-1250',
    currency: 'CNY'
  },
  {
    poolId: '7396120209102000004',
    kind: 2,
    kindName: '项目池',
    accountId: null,
    accountName: null,
    projectId: '7392120209100800011',
    projectName: '幼儿绘本共读机器人',
    balance: '0',
    currency: 'CNY'
  }
];

/** 全平台流水（单一数组；新在前；harness 按 poolId/accountId/projectId/kind 组合过滤）。 */
export const BILLING_ENTRIES = [
  {
    entryId: '7394120209200100105',
    poolId: LINMO_POOL_ID,
    kind: 3,
    kindName: '调整',
    source: null,
    sourceName: null,
    amount: '-36000',
    balanceAfter: '128800',
    currency: 'CNY',
    accountId: LINMO_ID,
    accountName: '林默',
    projectId: null,
    projectName: null,
    note: '故障退款追回',
    operatorId: '1',
    operatorName: 'E2E Mock',
    createdAt: '2026-12-23T15:00:00'
  },
  {
    entryId: '7394120209200100104',
    poolId: LINMO_POOL_ID,
    kind: 1,
    kindName: '入账',
    source: 2,
    sourceName: '赠送',
    amount: '50000',
    balanceAfter: '164800',
    currency: 'CNY',
    accountId: LINMO_ID,
    accountName: '林默',
    projectId: null,
    projectName: null,
    note: '新用户体验金',
    operatorId: '1',
    operatorName: 'E2E Mock',
    createdAt: '2026-12-22T11:00:00'
  },
  {
    entryId: '7394120209200100103',
    poolId: LINMO_POOL_ID,
    kind: 2,
    kindName: '扣减',
    source: null,
    sourceName: null,
    amount: '-5200',
    balanceAfter: '114800',
    currency: 'CNY',
    accountId: LINMO_ID,
    accountName: '林默',
    projectId: JIAOYAN_PROJECT_ID,
    projectName: '教研备课知识库',
    note: null,
    operatorId: null,
    operatorName: null,
    createdAt: '2026-12-21T09:00:00'
  },
  {
    entryId: '7394120209200100102',
    poolId: LINMO_POOL_ID,
    kind: 1,
    kindName: '入账',
    source: 3,
    sourceName: '手动充值',
    amount: '100000',
    balanceAfter: '120000',
    currency: 'CNY',
    accountId: LINMO_ID,
    accountName: '林默',
    projectId: null,
    projectName: null,
    note: '对公转账手动充值',
    operatorId: '1',
    operatorName: 'E2E Mock',
    createdAt: '2026-12-20T10:00:00'
  },
  {
    entryId: '7394120209200100202',
    poolId: JIAOYAN_POOL_ID,
    kind: 3,
    kindName: '调整',
    source: null,
    sourceName: null,
    amount: '-12000',
    balanceAfter: '88000',
    currency: 'CNY',
    accountId: null,
    accountName: null,
    projectId: JIAOYAN_PROJECT_ID,
    projectName: '教研备课知识库',
    note: '项目池调整',
    operatorId: '1',
    operatorName: 'E2E Mock',
    createdAt: '2026-12-19T10:00:00'
  },
  {
    entryId: '7394120209200100101',
    poolId: LINMO_POOL_ID,
    kind: 1,
    kindName: '入账',
    source: 1,
    sourceName: '自助充值',
    amount: '20000',
    balanceAfter: '20000',
    currency: 'CNY',
    accountId: LINMO_ID,
    accountName: '林默',
    projectId: null,
    projectName: null,
    note: '模拟收银台充值',
    operatorId: null,
    operatorName: null,
    createdAt: '2026-12-19T09:00:00'
  },
  {
    entryId: '7394120209200100201',
    poolId: JIAOYAN_POOL_ID,
    kind: 1,
    kindName: '入账',
    source: 2,
    sourceName: '赠送',
    amount: '100000',
    balanceAfter: '100000',
    currency: 'CNY',
    accountId: null,
    accountName: null,
    projectId: JIAOYAN_PROJECT_ID,
    projectName: '教研备课知识库',
    note: '项目赠送',
    operatorId: '1',
    operatorName: 'E2E Mock',
    createdAt: '2026-12-18T10:00:00'
  },
  {
    entryId: '7394120209200100301',
    poolId: XIAOYUAN_POOL_ID,
    kind: 2,
    kindName: '扣减',
    source: null,
    sourceName: null,
    amount: '-1250',
    balanceAfter: '-1250',
    currency: 'CNY',
    accountId: null,
    accountName: null,
    projectId: XIAOYUAN_PROJECT_ID,
    projectName: '校园社团招新小程序',
    note: null,
    operatorId: null,
    operatorName: null,
    createdAt: '2026-12-17T08:00:00'
  }
];

/** 全平台操作记录（新在前；四类 actionType 全覆；harness 按 actionType/accountId/projectId 过滤）。 */
export const BILLING_ACTIONS = [
  {
    id: '7397120209220100104',
    actionType: 3,
    actionTypeName: '余额调整',
    accountId: LINMO_ID,
    accountName: '林默',
    projectId: null,
    projectName: null,
    poolId: LINMO_POOL_ID,
    amount: '-36000',
    balanceBefore: '164800',
    balanceAfter: '128800',
    detail: { reason: '故障退款追回' },
    operatorId: '1',
    operatorName: 'E2E Mock',
    createdAt: '2026-12-23T15:00:00'
  },
  {
    id: '7397120209220100103',
    actionType: 1,
    actionTypeName: '赠送',
    accountId: LINMO_ID,
    accountName: '林默',
    projectId: null,
    projectName: null,
    poolId: LINMO_POOL_ID,
    amount: '50000',
    balanceBefore: '114800',
    balanceAfter: '164800',
    detail: null,
    operatorId: '1',
    operatorName: 'E2E Mock',
    createdAt: '2026-12-22T11:00:00'
  },
  {
    id: '7397120209220100102',
    actionType: 2,
    actionTypeName: '手动充值',
    accountId: LINMO_ID,
    accountName: '林默',
    projectId: null,
    projectName: null,
    poolId: LINMO_POOL_ID,
    amount: '100000',
    balanceBefore: '20000',
    balanceAfter: '120000',
    detail: {
      receivedAmount: '100000',
      receivedAt: '2026-12-20T01:30:00Z',
      evidence: '银行回单号 HD-001'
    },
    operatorId: '1',
    operatorName: 'E2E Mock',
    createdAt: '2026-12-20T10:00:00'
  },
  {
    id: '7397120209220100101',
    actionType: 4,
    actionTypeName: '扣减源调整',
    accountId: null,
    accountName: null,
    projectId: JIAOYAN_PROJECT_ID,
    projectName: '教研备课知识库',
    poolId: null,
    amount: null,
    balanceBefore: null,
    balanceAfter: null,
    detail: {
      oldSource: 1,
      oldSourceName: '账户余额',
      oldAccountId: LINMO_ID,
      newSource: 2,
      newSourceName: '项目余额',
      newAccountId: null
    },
    operatorId: '1',
    operatorName: 'E2E Mock',
    createdAt: '2026-12-19T10:00:00'
  }
];

/** 计费参数（不分页全量；服务端定序按 paramKey 升序）。 */
export const BILLING_PARAMS = [
  {
    paramKey: 'conversion_rate',
    paramValue: 1,
    operatorId: '1',
    operatorName: 'E2E Mock',
    updatedAt: '2026-12-27T10:00:00'
  },
  {
    paramKey: 'settlement_buffer_rate',
    paramValue: 0.15,
    operatorId: null,
    operatorName: null,
    updatedAt: '2026-12-28T04:36:14'
  }
];
