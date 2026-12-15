/**
 * 供应商账号域 E2E mock fixtures（#88 初建；#119 增量——供应商账号行 7→8 增 vendor、留痕 10→12 增
 * oldVendor/newVendor、远端清单 trackedConfigKeys/staleConfigs/configKey、4072 新文案；
 * #124 余额提醒——账号行再增 8 个余额字段＋余额告警/设置/设置留痕 fixtures）——字段形状
 * 派生自 admin :8081 `/v3/api-docs`：
 * - `AiplatformProviderAccountResponse`（供应商账号行 16 件：providerKey/vendor/baseUrl/apiKeyMasked/
 *   enabled/operatorId·operatorName/updatedAt＋balanceQueryable/balanceThreshold/balanceAmount/
 *   balanceCurrency/balanceAvailable/balanceLow/balanceRed/balanceCheckedAt——GET 清单·单行、POST 创建、
 *   PUT 更新、余额刷新、阈值回执同形）
 * - `AiplatformProviderAccountTraceResponse`（留痕行 12 件：old/new vendor·baseUrl·apiKeyMasked·enabled
 *   四件对＋操作者两肢＋operatedAt——创建痕 old 全 null、删除痕 new 全 null、V80 前历史痕 vendor 双 null）
 * - `AiplatformProviderAccountBalanceAlertSettingsResponse`（收件邮箱设置：recipientEmail/operatorId/
 *   operatorName/updatedAt）＋`AiplatformProviderAccountBalanceAlertTraceResponse`（设置留痕：id 为
 *   int64 JSON **number**、kind 1=收件邮箱 2=阈值、kindName 直读、providerKey（邮箱变更恒 null）、oldValue/newValue）
 * - `AiplatformRemoteModelCatalogResponse`（对照目录：remoteModels[] modelId/name/status/domain/
 *   inputModalities/trackedConfigKeys＋staleConfigs[] configKey/modelName/displayName/enabled；
 *   #128 每项增 inputModalities：供应商给了就预填入库表单，未给为空数组＝表格显「—」）
 * - `AiplatformModelConfigResponse`（配置行——对照 drawer 内嵌入库复用配置创建写口的回执形；
 *   #128 含 inputModalities 数组）
 *
 * 契约要点：providerKey＝协议路由前缀（路径段寻址，无 id）；vendor＝归一供应商（计量按模型统计与
 * 单价/峰谷匹配的维度腿，同供应商多账号行同填如 deepseek/deepseek-2 同填 deepseek，≠providerKey；
 * 创建缺省＝providerKey 同值、更新缺省＝保持现值）；apiKeyMasked 尾 4 位掩码（**null＝未配置**——
 * 读面零明文 key，全链铁律：harness 变异只存掩码、明文即入即掩）；enabled 原生 boolean（行恒在场）；
 * 留痕 old/new enabled 为 Boolean 装箱（创建/删除痕对应侧 null）。清单按键序服务端定死——fixtures
 * 预排 deepseek < deepseek-2 < moonshot < volcengine。
 * 余额 8 字段两态靶：balanceAmount null＝未查询（不伪装 0）、balanceAvailable null＝—（不伪装 false）、
 * balanceQueryable false＝不可查、low/red 以后端布尔为准（moonshot 不可查 / deepseek 未查询 /
 * deepseek-2 仅低余额 / volcengine 低余额＋标红且不可用）。
 */

/**
 * 掩码单点（provider ProviderAccount#maskApiKey 镜像）：尾 4 位；空白/过短全掩——
 * harness 对写命令 apiKey **即入即掩**，明文不落任何 fixture（铁律钉子）。
 */
export function maskApiKey(plain) {
  const s = String(plain ?? '');
  return s.length >= 4 ? `****${s.slice(-4)}` : '****';
}

/** 供应商账号清单行（按键序；含同供应商多账号 deepseek/deepseek-2 同填 vendor=deepseek 靶、掩码/未配置、启停、种子行）。 */
export const PROVIDER_ACCOUNT_ROWS = [
  {
    providerKey: 'deepseek',
    vendor: 'deepseek',
    baseUrl: 'https://api.deepseek.com/v1',
    apiKeyMasked: '****cd34',
    enabled: true,
    operatorId: null,
    operatorName: null,
    updatedAt: '2026-09-01T09:00:00',
    balanceQueryable: true,
    balanceThreshold: 100,
    balanceAmount: null,
    balanceCurrency: null,
    balanceAvailable: null,
    balanceLow: false,
    balanceRed: false,
    balanceCheckedAt: null
  },
  {
    providerKey: 'deepseek-2',
    vendor: 'deepseek',
    baseUrl: 'https://api-backup.deepseek.com/v1',
    apiKeyMasked: '****7788',
    enabled: true,
    operatorId: '3',
    operatorName: '陈运营',
    updatedAt: '2026-10-18T11:20:00',
    balanceQueryable: true,
    balanceThreshold: 100,
    balanceAmount: 35,
    balanceCurrency: 'CNY',
    balanceAvailable: true,
    balanceLow: true,
    balanceRed: false,
    balanceCheckedAt: '2026-11-03T09:15:00'
  },
  {
    providerKey: 'moonshot',
    vendor: 'moonshot',
    baseUrl: 'https://api.moonshot.cn/v1',
    apiKeyMasked: null,
    enabled: false,
    operatorId: '5',
    operatorName: '林运维',
    updatedAt: '2026-10-25T16:30:00',
    balanceQueryable: false,
    balanceThreshold: 100,
    balanceAmount: null,
    balanceCurrency: null,
    balanceAvailable: null,
    balanceLow: false,
    balanceRed: false,
    balanceCheckedAt: null
  },
  {
    providerKey: 'volcengine',
    vendor: 'volcengine',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    apiKeyMasked: '****ab12',
    enabled: true,
    operatorId: '3',
    operatorName: '陈运营',
    updatedAt: '2026-10-20T10:00:00',
    balanceQueryable: true,
    balanceThreshold: 200,
    balanceAmount: 5.8,
    balanceCurrency: 'CNY',
    balanceAvailable: false,
    balanceLow: true,
    balanceRed: true,
    balanceCheckedAt: '2026-11-03T09:30:00'
  }
];

/** 留痕行构造（12 件，时间倒序 unshift 用；创建痕 old 四件全 null、删除痕 new 四件全 null）。 */
function trace(id, oldPart, newPart, operatedAt, operatorName = '陈运营', operatorId = '3') {
  return {
    id,
    oldVendor: null,
    oldBaseUrl: null,
    oldApiKeyMasked: null,
    oldEnabled: null,
    newVendor: null,
    newBaseUrl: null,
    newApiKeyMasked: null,
    newEnabled: null,
    operatorId,
    operatorName,
    operatedAt,
    ...oldPart,
    ...newPart
  };
}

/**
 * 供应商账号变更留痕（按 providerKey 索引，时间倒序；apiKey 快照恒掩码——铁律）：
 * - volcengine：换 key＋换地址痕（掩码尾 4 分化锚）→ 创建痕（old 四件全 null，newVendor='volcengine'）
 * - deepseek：创建痕单条（种子行 operator null 但留痕带操作者——种子脚本写入口径）
 * - deepseek-2：创建痕单条（providerKey='deepseek-2' 但 newVendor='deepseek' 归一靶）
 * - moonshot：停用痕（V80 前历史痕靶：oldVendor/newVendor 双 null，不渲染 vendor 变化行）
 */
export const PROVIDER_ACCOUNT_TRACES = {
  volcengine: [
    trace(
      '7402250000000000103',
      {
        oldVendor: 'volcengine',
        oldBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3-beta',
        oldApiKeyMasked: '****ef56',
        oldEnabled: true
      },
      {
        newVendor: 'volcengine',
        newBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
        newApiKeyMasked: '****ab12',
        newEnabled: true
      },
      '2026-10-20T10:00:00'
    ),
    trace(
      '7402250000000000102',
      {},
      {
        newVendor: 'volcengine',
        newBaseUrl: 'https://ark.cn-beijing.volces.com/api/v3-beta',
        newApiKeyMasked: '****ef56',
        newEnabled: true
      },
      '2026-09-15T09:00:00'
    )
  ],
  deepseek: [
    trace(
      '7402250000000000101',
      {},
      { newVendor: 'deepseek', newBaseUrl: 'https://api.deepseek.com/v1', newApiKeyMasked: '****cd34', newEnabled: true },
      '2026-09-01T09:00:00',
      '种子脚本',
      null
    )
  ],
  'deepseek-2': [
    trace(
      '7402250000000000105',
      {},
      { newVendor: 'deepseek', newBaseUrl: 'https://api-backup.deepseek.com/v1', newApiKeyMasked: '****7788', newEnabled: true },
      '2026-10-18T11:20:00'
    )
  ],
  moonshot: [
    trace(
      '7402250000000000104',
      { oldVendor: null, oldBaseUrl: 'https://api.moonshot.cn/v1', oldApiKeyMasked: null, oldEnabled: true },
      { newVendor: null, newBaseUrl: 'https://api.moonshot.cn/v1', newApiKeyMasked: null, newEnabled: false },
      '2026-10-25T16:30:00',
      '林运维',
      '5'
    )
  ]
};

/**
 * 远端清单对照目录（按 providerKey 索引；每次拉取全量真拉无缓存——mock 回副本）。
 * volcengine 样本矩阵：已入库两档（含带 domain）/建议入库活跃/建议入库 Shutdown（status
 * 如实转述锚）/staleConfigs 两行（displayName null 回落 configKey＋停用配置）。
 */
export const REMOTE_CATALOGS = {
  volcengine: {
    providerKey: 'volcengine',
    pulledAt: '2026-11-03T10:00:00',
    remoteModels: [
      {
        modelId: 'doubao-embedding-240715',
        name: 'Doubao-Embedding',
        status: null,
        domain: 'embedding',
        inputModalities: ['text'],
        trackedConfigKeys: ['volc-embed']
      },
      {
        modelId: 'doubao-pro-32k-241215',
        name: 'Doubao-Pro-32k',
        status: 'Shutdown',
        domain: null,
        inputModalities: ['text'],
        trackedConfigKeys: []
      },
      {
        modelId: 'doubao-seed-1-6-250615',
        name: 'Doubao-Seed-1.6',
        status: null,
        domain: null,
        inputModalities: ['text', 'image'],
        trackedConfigKeys: ['volc-main-pro']
      },
      {
        modelId: 'doubao-seed-2-1-flash-250615',
        name: 'Doubao-Seed-2.1-Flash',
        status: null,
        domain: null,
        inputModalities: ['text', 'image'],
        trackedConfigKeys: []
      }
    ],
    staleConfigs: [
      { configKey: 'volc-legacy-pro', modelName: 'doubao-pro-1-250k-230615', displayName: null, enabled: false },
      { configKey: 'volc-old-lite', modelName: 'doubao-lite-4-16k-240315', displayName: '豆包旧轻量', enabled: true }
    ]
  },
  deepseek: {
    providerKey: 'deepseek',
    pulledAt: '2026-11-03T10:00:00',
    remoteModels: [
      { modelId: 'deepseek-chat', name: 'DeepSeek Chat', status: null, domain: null, inputModalities: ['text'], trackedConfigKeys: [] },
      { modelId: 'deepseek-reasoner', name: 'DeepSeek Reasoner', status: null, domain: null, inputModalities: [], trackedConfigKeys: [] }
    ],
    staleConfigs: []
  }
};

/**
 * 配置行（最小集——对照 drawer 入库守卫与 trackedConfigKeys 单一事实源；模型配置页全量消费另扩）。
 * 与 REMOTE_CATALOGS.trackedConfigKeys 同源对齐（已入库配置键集）。
 */
export const CONFIG_ROWS = [
  {
    configKey: 'volc-embed',
    providerKey: 'volcengine',
    modelName: 'doubao-embedding-240715',
    displayName: '豆包向量',
    enabled: true,
    thinkingEnabled: false,
    inputModalities: ['text'],
    operatorId: null,
    operatorName: null,
    updatedAt: '2026-09-10T08:00:00'
  },
  {
    configKey: 'volc-main-pro',
    providerKey: 'volcengine',
    modelName: 'doubao-seed-1-6-250615',
    displayName: null,
    enabled: true,
    thinkingEnabled: false,
    inputModalities: ['text', 'image'],
    operatorId: null,
    operatorName: null,
    updatedAt: '2026-09-10T08:00:00'
  }
];

/** 创建/更新成功回执的统一操作者与时刻（harness 变异落痕用——X-User 头 mock 等价）。 */
export const PROVIDER_ACCOUNT_WRITE_AT = '2026-11-03T12:00:00';
export const PROVIDER_ACCOUNT_WRITE_OPERATOR = { operatorId: '1', operatorName: 'E2E Mock' };

/* ---- 余额提醒（#124）fixtures ---- */

/** 收件邮箱设置当前态（GET/PUT 回执同形；null＝未配置）。 */
export const BALANCE_ALERT_SETTINGS = {
  recipientEmail: 'ops@semgravio.com',
  operatorId: '3',
  operatorName: '陈运营',
  updatedAt: '2026-10-18T09:00:00'
};

/**
 * 设置变更留痕（append-only 最近先）：id 按契约是 **int64 JSON number**（不是字符串）；
 * kind 1=收件邮箱（providerKey 恒 null）、2=阈值；kindName 直读；old/newValue 原文。
 */
export const BALANCE_ALERT_TRACES = [
  {
    id: 103,
    kind: 2,
    kindName: '阈值',
    providerKey: 'volcengine',
    oldValue: '150.00',
    newValue: '200.00',
    operatorId: '3',
    operatorName: '陈运营',
    createdAt: '2026-10-20T10:05:00'
  },
  {
    id: 102,
    kind: 1,
    kindName: '收件邮箱',
    providerKey: null,
    oldValue: 'old-ops@semgravio.com',
    newValue: 'ops@semgravio.com',
    operatorId: '3',
    operatorName: '陈运营',
    createdAt: '2026-10-18T09:00:00'
  },
  {
    id: 101,
    kind: 1,
    kindName: '收件邮箱',
    providerKey: null,
    oldValue: null,
    newValue: 'old-ops@semgravio.com',
    operatorId: '1',
    operatorName: '文野',
    createdAt: '2026-10-01T08:00:00'
  }
];

/** 立即查询余额回执：各可查账号的新余额样本＋统一查询时刻（deepseek 由未查询转低余额、deepseek-2 转健康）。 */
export const BALANCE_REFRESH_AT = '2026-11-03T12:30:00';
export const BALANCE_REFRESH_RESULTS = {
  deepseek: {
    balanceAmount: 88.5,
    balanceCurrency: 'CNY',
    balanceAvailable: true,
    balanceLow: true,
    balanceRed: false
  },
  'deepseek-2': {
    balanceAmount: 150,
    balanceCurrency: 'CNY',
    balanceAvailable: true,
    balanceLow: false,
    balanceRed: false
  },
  volcengine: {
    balanceAmount: 3.2,
    balanceCurrency: 'CNY',
    balanceAvailable: false,
    balanceLow: true,
    balanceRed: true
  }
};
/** 新建可查账号（无专门样本）的刷新兜底样本。 */
export const BALANCE_REFRESH_FALLBACK = {
  balanceAmount: 50,
  balanceCurrency: 'CNY',
  balanceAvailable: true,
  balanceLow: true,
  balanceRed: false
};
