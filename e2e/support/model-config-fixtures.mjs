/**
 * 模型配置域 E2E mock fixtures（#111——#554 改名整体替换模型档位 fixtures，无兼容期）——字段
 * 形状派生自 admin HEAD DTO `AiplatformModelConfigResponse` / `AiplatformModelConfigTraceResponse`
 * ＋候选队列 `AiplatformModelConfigCandidateResponse` / `AiplatformModelConfigCandidateTraceResponse`
 * （T8 口径读源码）。配置行与创建/更新回执同形；清单按 configKey 序无分页。
 *
 * 样本矩阵：停用配置（legacy-pro）＋null displayName（flash）＋深度思考开态（flash）＋种子行
 * operator null＋被绑定引用配置（pro）。#128 输入模态矩阵：doubao-flagship/flash 含双模态
 * （text、image）、legacy-pro 单模态（text）＋旧痕 oldInputModalities null 靶（回滚按清空）、
 * pro 空数组（「未填」靶）。留痕时间倒序：更新痕 old/new 六件全量快照（含显示名清空回落＋
 * 深度思考开关翻转＋输入模态增删）、创建痕 old 全 null（含 oldInputModalities）、删除痕 new
 * 全 null（含 newInputModalities，由 harness 删除时就地落，跨行存活）。候选队列：flash 两候选
 * （主备＝前两名）＋pro 单候选（最后一个不可删 409 PRJ_092 靶）＋legacy-pro 空队列（隐式首选
 * 候选提示靶）。
 */

/** 配置清单行（按语义键序预排；displayName null＝回落 configKey，停用配置如实呈现）。 */
export const CONFIG_ROWS = [
  {
    configKey: 'doubao-flagship',
    providerKey: 'volcengine',
    modelName: 'doubao-seed-1-6-250615',
    displayName: '豆包旗舰',
    enabled: true,
    thinkingEnabled: false,
    inputModalities: ['text', 'image'],
    operatorId: null,
    operatorName: null,
    updatedAt: '2026-09-10T08:00:00'
  },
  {
    configKey: 'flash',
    providerKey: 'deepseek',
    modelName: 'deepseek-v4-flash-ga-260731',
    displayName: null,
    enabled: true,
    thinkingEnabled: true,
    inputModalities: ['text', 'image'],
    operatorId: '3',
    operatorName: '陈运营',
    updatedAt: '2026-10-20T10:00:00'
  },
  {
    configKey: 'legacy-pro',
    providerKey: 'volcengine',
    modelName: 'doubao-pro-1-250k-230615',
    displayName: '旧 Pro 档',
    enabled: false,
    thinkingEnabled: false,
    inputModalities: ['text'],
    operatorId: '5',
    operatorName: '林运维',
    updatedAt: '2026-10-25T16:30:00'
  },
  {
    configKey: 'pro',
    providerKey: 'volcengine',
    modelName: 'doubao-seed-1-6-250615',
    displayName: '强模型档',
    enabled: true,
    thinkingEnabled: false,
    inputModalities: [],
    operatorId: null,
    operatorName: null,
    updatedAt: '2026-09-10T08:00:00'
  }
];

/** 留痕行构造（时间倒序 unshift 用；old/new 缺省侧由调用方覆盖——六件对含深度思考开关与输入模态）。 */
function trace(id, oldPart, newPart, operatedAt, operatorName = '陈运营', operatorId = '3') {
  return {
    id,
    oldProviderKey: null,
    oldModelName: null,
    oldDisplayName: null,
    oldEnabled: null,
    oldThinkingEnabled: null,
    oldInputModalities: null,
    newProviderKey: null,
    newModelName: null,
    newDisplayName: null,
    newEnabled: null,
    newThinkingEnabled: null,
    newInputModalities: null,
    operatorId,
    operatorName,
    operatedAt,
    ...oldPart,
    ...newPart
  };
}

/**
 * 配置变更留痕（按 configKey 索引，时间倒序；append-only 跨行存活）：
 * - flash：升模型版本＋清显示名＋开深度思考＋增输入模态痕 → 创建痕；回滚断言 PUT body＝该痕 old 六件。
 * - legacy-pro：停用痕 → 创建痕；删除后由 harness 追加删除痕（回滚＝按旧值重建）。
 * - pro/doubao-flagship：创建痕（种子脚本通道——留痕操作者与行最近写者口径独立）。
 */
export const CONFIG_TRACES = {
  'doubao-flagship': [
    trace(
      '7402260000000000101',
      {},
      {
        newProviderKey: 'volcengine',
        newModelName: 'doubao-seed-1-6-250615',
        newDisplayName: '豆包旗舰',
        newEnabled: true,
        newThinkingEnabled: false,
        newInputModalities: ['text', 'image']
      },
      '2026-09-10T08:00:00',
      '种子脚本',
      null
    )
  ],
  flash: [
    trace(
      '7402260000000000103',
      {
        oldProviderKey: 'deepseek',
        oldModelName: 'deepseek-v3-flash-250101',
        oldDisplayName: '旧快模型',
        oldEnabled: true,
        oldThinkingEnabled: false,
        oldInputModalities: ['text']
      },
      {
        newProviderKey: 'deepseek',
        newModelName: 'deepseek-v4-flash-ga-260731',
        newDisplayName: null,
        newEnabled: true,
        newThinkingEnabled: true,
        newInputModalities: ['text', 'image']
      },
      '2026-10-20T10:00:00'
    ),
    trace(
      '7402260000000000102',
      {},
      {
        newProviderKey: 'deepseek',
        newModelName: 'deepseek-v3-flash-250101',
        newDisplayName: '旧快模型',
        newEnabled: true,
        newThinkingEnabled: false,
        newInputModalities: ['text']
      },
      '2026-09-01T09:00:00'
    )
  ],
  'legacy-pro': [
    trace(
      '7402260000000000105',
      {
        oldProviderKey: 'volcengine',
        oldModelName: 'doubao-pro-1-250k-230615',
        oldDisplayName: '旧 Pro 档',
        oldEnabled: true,
        oldThinkingEnabled: false
      },
      {
        newProviderKey: 'volcengine',
        newModelName: 'doubao-pro-1-250k-230615',
        newDisplayName: '旧 Pro 档',
        newEnabled: false,
        newThinkingEnabled: false,
        newInputModalities: ['text']
      },
      '2026-10-25T16:30:00',
      '林运维',
      '5'
    ),
    trace(
      '7402260000000000104',
      {},
      {
        newProviderKey: 'volcengine',
        newModelName: 'doubao-pro-1-250k-230615',
        newDisplayName: '旧 Pro 档',
        newEnabled: true,
        newThinkingEnabled: false,
        newInputModalities: ['text']
      },
      '2026-09-05T09:00:00',
      '林运维',
      '5'
    )
  ],
  pro: [
    trace(
      '7402260000000000106',
      {},
      {
        newProviderKey: 'volcengine',
        newModelName: 'doubao-seed-1-6-250615',
        newDisplayName: '强模型档',
        newEnabled: true,
        newThinkingEnabled: false,
        newInputModalities: []
      },
      '2026-09-10T08:00:00',
      '种子脚本',
      null
    )
  ]
};

/** 删除引用守卫的自然裁决面（provider agent-configs 绑定键集——modelConfigKey 命中即拒）。 */
export const BOUND_CONFIG_KEYS = ['pro'];

/**
 * 候选队列（按 configKey 索引；priority 升序＝队列序，主备＝前两名）：
 * - flash：两候选（主 deepseek／备 volcengine——跨通道备胎）＋行级停用样本由 harness 增改落。
 * - pro：单候选——「最后一个候选不可删 409 PRJ_092」自然裁决靶。
 * - legacy-pro：无键＝空队列（配置行现列即隐式首选候选提示靶）。
 */
export const CANDIDATE_QUEUES = {
  flash: [
    {
      priority: 1,
      providerKey: 'deepseek',
      modelName: 'deepseek-v4-flash-ga-260731',
      enabled: true,
      operatorId: null,
      operatorName: null,
      updatedAt: '2026-09-01T09:00:00'
    },
    {
      priority: 2,
      providerKey: 'volcengine',
      modelName: 'deepseek-v4-flash-ga-260731',
      enabled: true,
      operatorId: '3',
      operatorName: '陈运营',
      updatedAt: '2026-10-21T11:00:00'
    }
  ],
  pro: [
    {
      priority: 1,
      providerKey: 'volcengine',
      modelName: 'doubao-seed-1-6-250615',
      enabled: true,
      operatorId: null,
      operatorName: null,
      updatedAt: '2026-09-10T08:00:00'
    }
  ]
};

/** 候选编排留痕行构造（身份轴前后快照；新增痕 old 四件全 null、删除痕 new 四件全 null）。 */
function candidateTrace(id, oldPart, newPart, operatedAt, operatorName = '陈运营', operatorId = '3') {
  return {
    id,
    oldPriority: null,
    oldProviderKey: null,
    oldModelName: null,
    oldEnabled: null,
    newPriority: null,
    newProviderKey: null,
    newModelName: null,
    newEnabled: null,
    operatorId,
    operatorName,
    operatedAt,
    ...oldPart,
    ...newPart
  };
}

/** 候选编排留痕（按 configKey 索引，时间倒序）：flash 移动痕 → 新增痕；pro 新增痕单条。 */
export const CANDIDATE_TRACES = {
  flash: [
    candidateTrace(
      '7402270000000000202',
      { oldPriority: 3, oldProviderKey: 'volcengine', oldModelName: 'deepseek-v4-flash-ga-260731', oldEnabled: true },
      { newPriority: 2, newProviderKey: 'volcengine', newModelName: 'deepseek-v4-flash-ga-260731', newEnabled: true },
      '2026-10-21T11:00:00'
    ),
    candidateTrace(
      '7402270000000000201',
      {},
      { newPriority: 3, newProviderKey: 'volcengine', newModelName: 'deepseek-v4-flash-ga-260731', newEnabled: true },
      '2026-10-20T15:00:00'
    )
  ],
  pro: [
    candidateTrace(
      '7402270000000000203',
      {},
      { newPriority: 1, newProviderKey: 'volcengine', newModelName: 'doubao-seed-1-6-250615', newEnabled: true },
      '2026-09-10T08:00:00',
      '种子脚本',
      null
    )
  ]
};

/** 创建/更新/删除成功回执的统一操作者与时刻（harness 变异落痕用——X-User 头 mock 等价）。 */
export const CONFIG_WRITE_AT = '2026-11-03T13:00:00';
export const CONFIG_WRITE_OPERATOR = { operatorId: '1', operatorName: 'E2E Mock' };
