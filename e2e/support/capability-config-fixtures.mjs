/**
 * 能力配置域 E2E mock fixtures（#125，BFF #149 镜像 aiplatform #708）——字段形状派生自
 * admin :8081 `/v3/api-docs`：
 * - `AiplatformCapabilityConfigResponse`（能力卡：capabilityKey / displayName / candidates[]）
 * - `AiplatformCapabilityCandidateResponse`（候选行 9 件：priority / providerKey / vendor / baseUrl /
 *   apiKeyMasked / enabled / operatorId / operatorName / updatedAt——读面/回执同形；apiKey 一律掩码）
 * - `AiplatformCapabilityCandidateTraceResponse`（编排留痕：id / oldPriority / oldProviderKey /
 *   oldEnabled / newPriority / newProviderKey / newEnabled / operatorId / operatorName / operatedAt）
 *
 * 样本矩阵：web_search（联网搜索）3 候选——priority 1 首选（种子行 operator null）、priority 2
 * 陈运营写者、priority 3 停用且 apiKeyMasked null（掩码占位「—」靶）；web_fetch（网页抓取）1 候选
 * （deepseek-2：vendor=deepseek ≠ providerKey，归一供应商靶）——删空/空态靶。
 * 留痕时间倒序：停用翻痕（仅启停变化）、移动痕（仅优先级变化）、换账号痕（仅账号键变化）、创建痕
 * （old 三件全 null）——「按变化项过滤」三字段各独立成靶。
 * 铁律：fixtures 永不存 apiKey 明文（只有 apiKeyMasked）；harness 变异从供应商账号行快照派生。
 */

/** 能力清单（固定两能力键；candidates 为队列规范数组，harness 变异就地更新）。 */
export const CAPABILITY_CONFIGS = [
  {
    capabilityKey: 'web_search',
    displayName: '联网搜索',
    candidates: [
      {
        priority: 1,
        providerKey: 'deepseek',
        vendor: 'deepseek',
        baseUrl: 'https://api.deepseek.com/v1',
        apiKeyMasked: '****cd34',
        enabled: true,
        operatorId: null,
        operatorName: null,
        updatedAt: '2026-09-01T09:00:00'
      },
      {
        priority: 2,
        providerKey: 'volcengine',
        vendor: 'volcengine',
        baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
        apiKeyMasked: '****ab12',
        enabled: true,
        operatorId: '3',
        operatorName: '陈运营',
        updatedAt: '2026-10-20T10:00:00'
      },
      {
        priority: 3,
        providerKey: 'moonshot',
        vendor: 'moonshot',
        baseUrl: 'https://api.moonshot.cn/v1',
        apiKeyMasked: null,
        enabled: false,
        operatorId: '5',
        operatorName: '林运维',
        updatedAt: '2026-10-25T16:30:00'
      }
    ]
  },
  {
    capabilityKey: 'web_fetch',
    displayName: '网页抓取',
    candidates: [
      {
        priority: 1,
        providerKey: 'deepseek-2',
        vendor: 'deepseek',
        baseUrl: 'https://api-backup.deepseek.com/v1',
        apiKeyMasked: '****7788',
        enabled: true,
        operatorId: '3',
        operatorName: '陈运营',
        updatedAt: '2026-10-18T11:20:00'
      }
    ]
  }
];

/** 留痕行构造（old/new 缺省侧由调用方覆盖：新增痕 old 三件全 null、删除痕 new 三件全 null）。 */
function trace(id, oldPart, newPart, operatedAt, operatorName = '陈运营', operatorId = '3') {
  return {
    id,
    oldPriority: null,
    oldProviderKey: null,
    oldEnabled: null,
    newPriority: null,
    newProviderKey: null,
    newEnabled: null,
    operatorId,
    operatorName,
    operatedAt,
    ...oldPart,
    ...newPart
  };
}

/**
 * 编排留痕（按 capabilityKey 索引，时间倒序＝最近先）：
 * - web_search：停用翻（仅启停变）→ 移动（仅优先级 3→2）→ 换账号键（仅账号键 moonshot→deepseek）
 *   → 创建痕（old 全 null）
 * - web_fetch：创建痕单条
 */
export const CAPABILITY_TRACES = {
  web_search: [
    trace(
      '7402280000000000301',
      { oldPriority: 3, oldProviderKey: 'moonshot', oldEnabled: true },
      { newPriority: 3, newProviderKey: 'moonshot', newEnabled: false },
      '2026-10-25T16:30:00',
      '林运维',
      '5'
    ),
    trace(
      '7402280000000000302',
      { oldPriority: 3, oldProviderKey: 'volcengine', oldEnabled: true },
      { newPriority: 2, newProviderKey: 'volcengine', newEnabled: true },
      '2026-10-20T10:00:00'
    ),
    trace(
      '7402280000000000303',
      { oldPriority: 1, oldProviderKey: 'moonshot', oldEnabled: true },
      { newPriority: 1, newProviderKey: 'deepseek', newEnabled: true },
      '2026-09-15T08:00:00'
    ),
    trace(
      '7402280000000000304',
      {},
      { newPriority: 1, newProviderKey: 'deepseek', newEnabled: true },
      '2026-09-01T09:00:00',
      '种子脚本',
      null
    )
  ],
  web_fetch: [
    trace(
      '7402280000000000305',
      {},
      { newPriority: 1, newProviderKey: 'deepseek-2', newEnabled: true },
      '2026-10-18T11:20:00'
    )
  ]
};

/** 创建/更新/删除成功回执的统一操作者与时刻（harness 变异落痕用——X-User 头 mock 等价）。 */
export const CAPABILITY_WRITE_AT = '2026-11-03T13:00:00';
export const CAPABILITY_WRITE_OPERATOR = { operatorId: '1', operatorName: 'E2E Mock' };
