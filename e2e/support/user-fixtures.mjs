/**
 * 平台用户域 E2E mock fixtures（#137）——字段形状派生自 admin :8081 `/v3/api-docs`：
 * - `AiplatformUserSummaryResponse`（GET /users）：accountId/displayName/loginIdentifiers
 *   （provider 1=OIDC 2=EMAIL 3=PHONE＋providerName 方式名＋identifier）/language/createdAt/
 *   balance（账户池余额，分，Long→string，无池为 0）/projectCount（含已归档，Long→string）。
 * - `AiplatformUserDetailResponse`（GET /users/{accountId}）：清单字段全量＋activeProjectCount／
 *   archivedProjectCount；不存在/非数值 404 `IDN_004`（6004）。
 * - `GET /users/{accountId}/projects`：项目清单新行形状（owner 四字段＋previewUrl／containerStatus
 *   两件＋typeName/statusName 等），分页 1-based；查无账号返回空页 200。
 * - `GET /users/{accountId}/billing/entries`：流水行（kind 1=入账 2=扣减 3=调整；source 仅入账行
 *   有值：1=自助充值 2=赠送 3=手动充值；amount 带符号、balanceAfter 可负；新在前）。
 * - `GET /users/{accountId}/billing/actions`：运营操作记录（actionType 1=赠送 2=手动充值
 *   3=余额调整 4=扣减源调整；detail 原样：手动充值=receivedAmount/receivedAt/evidence、
 *   余额调整=reason、赠送达 null；前后余额快照；新在前）。
 * - 三动账写口回执六件（actionId/actionType/actionTypeName/entryId/poolId/balanceAfter）——
 *   由 harness 就地构造并同步变异余额／流水／操作记录。
 *
 * 覆盖矩阵：12 个平台用户＝新在前（分页 pageSize 10 → 页 1 十条／页 2 两条）；林默（0012）
 * 详情靶（三登录方式 OIDC/邮箱/手机号、2 进行中＋1 归档项目、4 流水＋3 操作记录）；Alice Chen（0010）
 * 英文显示名＋邮箱标识（关键字大小写不敏感靶）；其余用户用于分页与空态；未知账号 404 IDN_004。
 */

const ACC = n => `73951202090801000${String(n).padStart(2, '0')}`;

/** 账号 id 常量（E2E 断言锚点）。 */
export const LINMO_ID = ACC(12);
export const ALICE_ID = ACC(10);
export const UNKNOWN_ID = '7395120209080199999';
export const LINMO_POOL_ID = '7396120209210100001';

/** 平台用户清单（TSID 倒序＝新在前；12 行 → 默认 size=10 两页）。 */
export const USERS = [
  {
    accountId: LINMO_ID,
    displayName: '林默',
    loginIdentifiers: [
      { provider: 1, providerName: 'OIDC', identifier: 'oidc-sub-linmo-001' },
      { provider: 2, providerName: '邮箱', identifier: 'LinMo@Example.com' },
      { provider: 3, providerName: '手机号', identifier: '13800000012' }
    ],
    language: 'zh',
    createdAt: '2026-12-20T09:30:00',
    balance: '128800',
    projectCount: '3'
  },
  {
    accountId: ACC(11),
    displayName: '周九',
    loginIdentifiers: [{ provider: 1, providerName: 'OIDC', identifier: 'oidc-sub-zhoujiu-011' }],
    language: 'en',
    createdAt: '2026-12-18T14:00:00',
    balance: '0',
    projectCount: '0'
  },
  {
    accountId: ALICE_ID,
    displayName: 'Alice Chen',
    loginIdentifiers: [{ provider: 2, providerName: '邮箱', identifier: 'alice@corp.example' }],
    language: 'en',
    createdAt: '2026-12-15T10:15:00',
    balance: '5000',
    projectCount: '1'
  },
  {
    accountId: ACC(9),
    displayName: '吴十',
    loginIdentifiers: [{ provider: 3, providerName: '手机号', identifier: '13800000009' }],
    language: 'zh',
    createdAt: '2026-12-12T08:00:00',
    balance: '999999',
    projectCount: '0'
  },
  {
    accountId: ACC(8),
    displayName: '郑十一',
    loginIdentifiers: [{ provider: 2, providerName: '邮箱', identifier: 'zheng11@example.com' }],
    language: 'zh',
    createdAt: '2026-12-10T16:40:00',
    balance: '2500',
    projectCount: '0'
  },
  {
    accountId: ACC(7),
    displayName: '冯十二',
    loginIdentifiers: [{ provider: 3, providerName: '手机号', identifier: '13800000007' }],
    language: 'zh',
    createdAt: '2026-12-08T11:20:00',
    balance: '8800',
    projectCount: '0'
  },
  {
    accountId: ACC(6),
    displayName: '陈十三',
    loginIdentifiers: [{ provider: 1, providerName: 'OIDC', identifier: 'oidc-sub-chenshisan-006' }],
    language: 'zh',
    createdAt: '2026-12-05T09:00:00',
    balance: '0',
    projectCount: '0'
  },
  {
    accountId: ACC(5),
    displayName: '褚十四',
    loginIdentifiers: [{ provider: 2, providerName: '邮箱', identifier: 'chu14@example.com' }],
    language: 'en',
    createdAt: '2026-12-01T13:30:00',
    balance: '66000',
    projectCount: '0'
  },
  {
    accountId: ACC(4),
    displayName: '卫十五',
    loginIdentifiers: [{ provider: 1, providerName: 'OIDC', identifier: 'oidc-sub-wei15-004' }],
    language: 'zh',
    createdAt: '2026-11-20T10:00:00',
    balance: '0',
    projectCount: '0'
  },
  {
    accountId: ACC(3),
    displayName: '蒋十六',
    loginIdentifiers: [{ provider: 2, providerName: '邮箱', identifier: 'jiang16@example.com' }],
    language: 'zh',
    createdAt: '2026-11-10T09:10:00',
    balance: '12000',
    projectCount: '0'
  },
  {
    accountId: ACC(2),
    displayName: '王十二',
    loginIdentifiers: [{ provider: 1, providerName: 'OIDC', identifier: 'ext-wangshi2' }],
    language: 'zh',
    createdAt: '2026-11-01T10:00:00',
    balance: '200000',
    projectCount: '0'
  },
  {
    accountId: ACC(1),
    displayName: '赵六',
    loginIdentifiers: [{ provider: 1, providerName: 'OIDC', identifier: 'ext-zhaoliu' }],
    language: 'zh',
    createdAt: '2026-10-20T11:00:00',
    balance: '300000',
    projectCount: '0'
  }
];

/** 详情附加计数（activeProjectCount／archivedProjectCount；其余账号按 0/0 兜底）。 */
export const USER_DETAIL_EXTRAS = {
  [LINMO_ID]: { activeProjectCount: '2', archivedProjectCount: '1' },
  [ALICE_ID]: { activeProjectCount: '1', archivedProjectCount: '0' }
};

/** 账户池 id 映射（未列出的账号用默认池 id）。 */
export const USER_POOLS = {
  [LINMO_ID]: LINMO_POOL_ID,
  [ALICE_ID]: '7396120209210100002'
};

/** 名下项目（新项目清单行形状；查无账号返回空页 200）。 */
export const USER_PROJECTS = {
  [LINMO_ID]: [
    {
      id: '7393120209100100011',
      name: '教研备课知识库',
      ownerAccountId: LINMO_ID,
      ownerKind: 1,
      ownerKindName: '账号',
      ownerDisplayName: '林默',
      type: 1,
      typeName: '官网',
      status: 1,
      statusName: '进行中',
      archived: false,
      createdAt: '2026-12-19T10:00:00',
      updatedAt: '2026-12-29T18:00:00',
      keepRunning: true,
      previewUrl: 'https://preview.example/p/11',
      containerStatus: 5,
      containerStatusName: '运行中'
    },
    {
      id: '7393120209100100012',
      name: '宠物店官网',
      ownerAccountId: LINMO_ID,
      ownerKind: 1,
      ownerKindName: '账号',
      ownerDisplayName: '林默',
      type: 1,
      typeName: '官网',
      status: 1,
      statusName: '进行中',
      archived: false,
      createdAt: '2026-12-22T10:00:00',
      updatedAt: '2026-12-28T12:00:00',
      keepRunning: false,
      previewUrl: null,
      containerStatus: 1,
      containerStatusName: '未生成'
    },
    {
      id: '7393120209100100013',
      name: '智能排课助手',
      ownerAccountId: LINMO_ID,
      ownerKind: 1,
      ownerKindName: '账号',
      ownerDisplayName: '林默',
      type: 2,
      typeName: '电商',
      status: 3,
      statusName: '已归档',
      archived: true,
      createdAt: '2026-12-05T10:00:00',
      updatedAt: '2026-12-18T12:00:00',
      keepRunning: false,
      previewUrl: 'https://preview.example/p/13',
      containerStatus: 4,
      containerStatusName: '休眠'
    }
  ],
  [ALICE_ID]: [
    {
      id: '7393120209100100030',
      name: 'Alice 的官网',
      ownerAccountId: ALICE_ID,
      ownerKind: 1,
      ownerKindName: '账号',
      ownerDisplayName: 'Alice Chen',
      type: 1,
      typeName: '官网',
      status: 1,
      statusName: '进行中',
      archived: false,
      createdAt: '2026-12-16T09:00:00',
      updatedAt: '2026-12-20T09:00:00',
      keepRunning: false,
      previewUrl: null,
      containerStatus: 1,
      containerStatusName: '未生成'
    }
  ]
};

/** 流水行（新在前；harness 按 accountId 过滤；林默 4 行：手动充值→扣减→赠送→调整，最新余额 128800）。 */
export const USER_BILLING_ENTRIES = [
  {
    entryId: '7394120209200100004',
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
    entryId: '7394120209200100003',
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
    entryId: '7394120209200100002',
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
    projectId: '7393120209100100011',
    projectName: '教研备课知识库',
    note: null,
    operatorId: null,
    operatorName: null,
    createdAt: '2026-12-21T09:00:00'
  },
  {
    entryId: '7394120209200100001',
    poolId: LINMO_POOL_ID,
    kind: 1,
    kindName: '入账',
    source: 3,
    sourceName: '手动充值',
    amount: '120000',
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
  }
];

/** 运营操作记录（新在前；林默 3 行：余额调整→赠送→手动充值）。 */
export const USER_BILLING_ACTIONS = [
  {
    id: '7397120209220100004',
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
    id: '7397120209220100003',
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
    id: '7397120209220100002',
    actionType: 2,
    actionTypeName: '手动充值',
    accountId: LINMO_ID,
    accountName: '林默',
    projectId: null,
    projectName: null,
    poolId: LINMO_POOL_ID,
    amount: '120000',
    balanceBefore: '0',
    balanceAfter: '120000',
    detail: {
      receivedAmount: '120000',
      receivedAt: '2026-12-20T01:30:00Z',
      evidence: '银行回单号 HD-001'
    },
    operatorId: '1',
    operatorName: 'E2E Mock',
    createdAt: '2026-12-20T10:00:00'
  }
];

/** IDN_004 404 错误信封（提交/查无账号原文透传靶）。 */
export const IDN_004_ERROR = {
  status: 404,
  code: 6004,
  message: '账号不存在（IDN_004）'
};
