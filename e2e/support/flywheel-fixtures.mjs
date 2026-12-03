/**
 * AI 平台飞轮三个数域 mock fixtures（#116 验收——BFF #145 镜像 aiplatform #643／ADR-0058）——
 * 字段形状对照 admin :8081 `/v3/api-docs` `AiplatformFlywheelStatsResponse`（自定义分页对象
 * `{items, total, page, size, summary}`，非 cartisan `PageResponse`）。
 *
 * - `total` 为 JSON string（provider primitive long 经 cartisan-web ToStringSerializer 出 string）。
 * - 行序服务端定死＝项目 id 倒序（新项目在前）；25 行覆盖默认 size=20 两页（20 + 5）及
 *   改页大小 size=10 三页（10 + 10 + 5）。
 * - `summary` 为全量 25 个项目口径（10 个有命中 + 15 个无命中），翻页与改页大小均不变：
 *   - 有命中组（10 项）：modificationRounds 总计 25（平均 2.5）、missedRounds 总计 8（平均 0.8）。
 *   - 无命中组（15 项）：modificationRounds 总计 63（平均 4.2）、missedRounds 总计 24（平均 1.6）。
 *   数据与 summary 逐项对齐，且均来自独立字面量（非运行时现算）。
 * - 空数据返回零值（items 空、total "0"、summary 六件全 0）；错误信封按 provider 框架 400。
 */

/**
 * 全量 25 行（按 projectId 倒序）：
 * - 10 行有命中（hasHit=true, latestHitAt 非空）：mod = [3, 4, 2, 1, 5, 2, 3, 2, 1, 2] -> sum=25, avg=2.5
 *                                                  missed = [1, 2, 0, 1, 1, 0, 1, 1, 0, 1] -> sum=8, avg=0.8
 * - 15 行无命中（hasHit=false, latestHitAt=null）：含全零行（无版本/无提炼记录返 0）与高修改轮行；
 *   mod = [0, 5, 6, 4, 3, 7, 4, 5, 2, 6, 5, 4, 3, 5, 4] -> sum=63, avg=4.2
 *   missed = [0, 2, 3, 1, 1, 3, 2, 2, 0, 2, 2, 1, 1, 2, 2] -> sum=24, avg=1.6
 */
export const FLYWHEEL_ROWS = [
  {
    projectId: '7395120209080200025',
    projectName: '智慧园区一期',
    modificationRounds: 3,
    missedRounds: 1,
    hitCount: 4,
    latestHitAt: '2026-11-20T08:30:00Z',
    hasHit: true
  },
  {
    projectId: '7395120209080200024',
    projectName: '旧商城重构',
    modificationRounds: 0,
    missedRounds: 0,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200023',
    projectName: '供应链排产助手',
    modificationRounds: 5,
    missedRounds: 2,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200022',
    projectName: '仓储盘点小程序',
    modificationRounds: 4,
    missedRounds: 2,
    hitCount: 3,
    latestHitAt: '2026-11-19T14:15:00Z',
    hasHit: true
  },
  {
    projectId: '7395120209080200021',
    projectName: '财务报销审批流',
    modificationRounds: 6,
    missedRounds: 3,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200020',
    projectName: '客户工单分派台',
    modificationRounds: 2,
    missedRounds: 0,
    hitCount: 2,
    latestHitAt: '2026-11-18T09:05:00Z',
    hasHit: true
  },
  {
    projectId: '7395120209080200019',
    projectName: '门店巡检看板',
    modificationRounds: 4,
    missedRounds: 1,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200018',
    projectName: '设备告警值班表',
    modificationRounds: 1,
    missedRounds: 1,
    hitCount: 1,
    latestHitAt: '2026-11-17T16:45:00Z',
    hasHit: true
  },
  {
    projectId: '7395120209080200017',
    projectName: '营销活动落地页',
    modificationRounds: 3,
    missedRounds: 1,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200016',
    projectName: '会员积分商城',
    modificationRounds: 5,
    missedRounds: 1,
    hitCount: 6,
    latestHitAt: '2026-11-16T11:20:00Z',
    hasHit: true
  },
  {
    projectId: '7395120209080200015',
    projectName: '人事考勤核对表',
    modificationRounds: 7,
    missedRounds: 3,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200014',
    projectName: '采购比价工具',
    modificationRounds: 2,
    missedRounds: 0,
    hitCount: 2,
    latestHitAt: '2026-11-15T10:10:00Z',
    hasHit: true
  },
  {
    projectId: '7395120209080200013',
    projectName: '产线良率日报',
    modificationRounds: 4,
    missedRounds: 2,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200012',
    projectName: '合同归档检索',
    modificationRounds: 3,
    missedRounds: 1,
    hitCount: 5,
    latestHitAt: '2026-11-14T07:50:00Z',
    hasHit: true
  },
  {
    projectId: '7395120209080200011',
    projectName: '售后退换货系统',
    modificationRounds: 5,
    missedRounds: 2,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200010',
    projectName: '物流轨迹追踪',
    modificationRounds: 2,
    missedRounds: 1,
    hitCount: 3,
    latestHitAt: '2026-11-13T18:00:00Z',
    hasHit: true
  },
  {
    projectId: '7395120209080200009',
    projectName: '发票验真助手',
    modificationRounds: 2,
    missedRounds: 0,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200008',
    projectName: '质检抽样计划',
    modificationRounds: 1,
    missedRounds: 0,
    hitCount: 1,
    latestHitAt: '2026-11-12T12:30:00Z',
    hasHit: true
  },
  {
    projectId: '7395120209080200007',
    projectName: '经销商对账门户',
    modificationRounds: 6,
    missedRounds: 2,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200006',
    projectName: '能耗监测大屏',
    modificationRounds: 2,
    missedRounds: 1,
    hitCount: 2,
    latestHitAt: '2026-11-11T09:40:00Z',
    hasHit: true
  },
  // ---- 第 2 页（size=20 时 items[20..24]）----
  {
    projectId: '7395120209080200005',
    projectName: '二页样本项目甲',
    modificationRounds: 5,
    missedRounds: 2,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200004',
    projectName: '二页样本项目乙',
    modificationRounds: 4,
    missedRounds: 1,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200003',
    projectName: '二页样本项目丙',
    modificationRounds: 3,
    missedRounds: 1,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200002',
    projectName: '二页样本项目丁',
    modificationRounds: 5,
    missedRounds: 2,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  },
  {
    projectId: '7395120209080200001',
    projectName: '二页样本项目戊',
    modificationRounds: 4,
    missedRounds: 2,
    hitCount: 0,
    latestHitAt: null,
    hasHit: false
  }
];

/** 全量 25 项目口径 summary（与分页无关，翻页/改页大小恒定）。 */
export const FLYWHEEL_SUMMARY = {
  withHitProjectCount: 10,
  withoutHitProjectCount: 15,
  withHitAverageModificationRounds: 2.5,
  withHitAverageMissedRounds: 0.8,
  withoutHitAverageModificationRounds: 4.2,
  withoutHitAverageMissedRounds: 1.6
};

/** 空数据口径（provider 返零值不报错）。 */
export const FLYWHEEL_EMPTY_SUMMARY = {
  withHitProjectCount: 0,
  withoutHitProjectCount: 0,
  withHitAverageModificationRounds: 0.0,
  withHitAverageMissedRounds: 0.0,
  withoutHitAverageModificationRounds: 0.0,
  withoutHitAverageMissedRounds: 0.0
};

/** 400 框架信封（provider 侧透传靶）。 */
export const FLYWHEEL_BAD_REQUEST_ERROR = {
  code: 400,
  message: 'Parameter validation failed'
};
