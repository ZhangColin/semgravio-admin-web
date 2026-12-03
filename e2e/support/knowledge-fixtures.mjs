/**
 * AI 平台知识观测域 mock fixtures（#117 验收——BFF #145 镜像 aiplatform #639）——
 * 字段形状对照 admin :8081 `/v3/api-docs`：
 * - `AiplatformVectorHealthResponse`（available / checkedAt / elapsedMs〔long→JSON string〕）
 * - `PageResponse<AiplatformKnowledgeRetrievalResponse>`（items / total〔JSON string〕/ page / size；
 *   每行 id / projectId / recordedAt / degraded / hits〔kind / sourceProjectName / title / chunk〕）
 *
 * - 探活两态：HEALTH_AVAILABLE（200, available=true, elapsedMs="18"）与 HEALTH_UNAVAILABLE
 *   （200, available=false, elapsedMs="1503"——探活失败只报不可用照常 200）。
 * - 命中留痕 12 行（按 recordedAt 倒序，覆盖 page=1 size=10 首屏 10 行 + page=2 末 2 行）：
 *   - 覆盖三态：① 正常命中（degraded=false, hits 非空，含多命中与单命中，kind 覆盖 CASE/MODULE/RULE）
 *             ② 真没有（degraded=false, hits=[]）
 *             ③ 服务挂了降级（degraded=true, hits=[]）
 *   - 覆盖两维过滤：projectId 精确（FILTER_PROJECT_ID 命中 3 行，查无返回空 200）；
 *     from/to 闭区间含两端（BOUNDARY_FROM 与 BOUNDARY_TO 均精确落在行上，验证闭区间包含两端）。
 */

export const HEALTH_AVAILABLE = {
  available: true,
  checkedAt: '2026-11-21T08:15:30Z',
  elapsedMs: '18'
};

export const HEALTH_UNAVAILABLE = {
  available: false,
  checkedAt: '2026-11-21T08:16:05Z',
  elapsedMs: '1503'
};

export const FILTER_PROJECT_ID = '7395120209080200025';
export const NONEXISTENT_PROJECT_ID = '7395120209080999999';

/** 闭区间边界靶：精确命中 Row 5 (to) 与 Row 8 (from)，共 4 行（Row 5..8，含两端）。 */
export const BOUNDARY_FROM = '2026-11-10T03:00:00Z';
export const BOUNDARY_TO = '2026-11-14T09:00:00Z';

/** 全量 12 行（按 recordedAt 倒序，id 倒序稳定）。 */
export const KNOWLEDGE_RETRIEVAL_ROWS = [
  {
    id: '7410010000000000012',
    projectId: FILTER_PROJECT_ID,
    recordedAt: '2026-11-20T10:00:00Z',
    degraded: false,
    hits: [
      {
        kind: 'CASE',
        sourceProjectName: '智慧园区一期',
        title: '多租户权限隔离方案',
        chunk: '所有后台接口须以租户 ID 与角色权限码双闸校验，避免越权读取跨租户工单。'
      },
      {
        kind: 'RULE',
        sourceProjectName: '财务报销审批流',
        title: '金额字段长整型规范',
        chunk: '金额统一以整数分存储并经 ToStringSerializer 序列化为 JSON 字符串返回前端。'
      }
    ]
  },
  {
    id: '7410010000000000011',
    projectId: '7395120209080200024',
    recordedAt: '2026-11-19T12:00:00Z',
    degraded: false,
    hits: []
  },
  {
    id: '7410010000000000010',
    projectId: FILTER_PROJECT_ID,
    recordedAt: '2026-11-18T08:30:00Z',
    degraded: true,
    hits: []
  },
  {
    id: '7410010000000000009',
    projectId: '7395120209080200023',
    recordedAt: '2026-11-16T07:20:00Z',
    degraded: false,
    hits: [
      {
        kind: 'MODULE',
        sourceProjectName: '仓储盘点小程序',
        title: '扫码入库离线缓存模块',
        chunk: '弱网场景下先写本地 IndexedDB 队列，网络恢复后按批次幂等回放。'
      }
    ]
  },
  {
    id: '7410010000000000008',
    projectId: '7395120209080200022',
    recordedAt: '2026-11-15T11:00:00Z',
    degraded: false,
    hits: []
  },
  // ---- 闭区间 [BOUNDARY_FROM, BOUNDARY_TO] 精确上界（含本行）----
  {
    id: '7410010000000000007',
    projectId: FILTER_PROJECT_ID,
    recordedAt: BOUNDARY_TO,
    degraded: false,
    hits: [
      {
        kind: 'CASE',
        sourceProjectName: '客户工单分派台',
        title: 'SLA 超时自动升级规则',
        chunk: '高优工单超过 30 分钟未响应时触发升级通知并记录留痕。'
      }
    ]
  },
  {
    id: '7410010000000000006',
    projectId: '7395120209080200021',
    recordedAt: '2026-11-13T05:45:00Z',
    degraded: true,
    hits: []
  },
  {
    id: '7410010000000000005',
    projectId: '7395120209080200020',
    recordedAt: '2026-11-11T16:10:00Z',
    degraded: false,
    hits: [
      {
        kind: 'RULE',
        sourceProjectName: '门店巡检看板',
        title: '巡检拍照水印规范',
        chunk: '巡检上传图片须附带门店编号与服务端校验时间戳，防相册旧图复用。'
      }
    ]
  },
  // ---- 闭区间 [BOUNDARY_FROM, BOUNDARY_TO] 精确下界（含本行）----
  {
    id: '7410010000000000004',
    projectId: '7395120209080200019',
    recordedAt: BOUNDARY_FROM,
    degraded: false,
    hits: []
  },
  {
    id: '7410010000000000003',
    projectId: '7395120209080200018',
    recordedAt: '2026-11-05T04:00:00Z',
    degraded: false,
    hits: [
      {
        kind: 'MODULE',
        sourceProjectName: '设备告警值班表',
        title: '值班排班冲突校验器',
        chunk: '同一值班员在同一自然日内不允许跨班次重叠排班。'
      }
    ]
  },
  // ---- 第 2 页（size=10 时 items[10..11]）----
  {
    id: '7410010000000000002',
    projectId: '7395120209080200017',
    recordedAt: '2026-10-20T04:00:00Z',
    degraded: false,
    hits: [
      {
        kind: 'CASE',
        sourceProjectName: '会员积分商城',
        title: '积分兑换幂等扣减案例',
        chunk: '以订单号作为幂等键，扣减与发券在同一本地事务中提交。'
      }
    ]
  },
  {
    id: '7410010000000000001',
    projectId: '7395120209080200016',
    recordedAt: '2026-10-15T09:00:00Z',
    degraded: true,
    hits: []
  }
];

/** 400 框架信封（provider 侧透传靶）。 */
export const KNOWLEDGE_BAD_REQUEST_ERROR = {
  code: 400,
  message: 'Parameter validation failed'
};

/** 502 探活网关错（与 200 available=false 区分——HTTP 非 2xx 才走 onError toast）。 */
export const KNOWLEDGE_HEALTH_UPSTREAM_ERROR = {
  code: 502,
  message: '上游向量探活网关超时'
};
