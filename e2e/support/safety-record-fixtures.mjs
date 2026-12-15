/**
 * 审核计数域 E2E mock fixtures（#126，BFF #157 镜像 aiplatform #715）——字段形状派生自
 * admin :8081 `/v3/api-docs`：
 * - `AiplatformSafetyRecordWeeklyCountResponse`（审核记录按周计数行三件：type / weekStart / count）
 *
 * 样本矩阵：三周 × 四类型共 9 行（按周倒序、同周类型升序——服务端定序，前端不重排）：
 * - 2026-12-07：type 1（128）／type 2（1234——int64 JSON number 直读不千分位字符串化靶）／type 4（0——真 0 不伪装空）
 * - 2026-11-30：type 1／2／3／4（四类型齐全）
 * - 2026-11-23：type 2／3
 * 类型 1–4 全有样本（下拉四项筛选各自有行）；时间窗目标＝UTC 2026-12-07T00:00:00Z ~ 2026-12-14T00:00:00Z
 * 仅落 2026-12-07 一周 3 行；2030 年窗口无数据→空数组空态。
 * 错误信封：400 类型非法／404 参数绑定失败（BFF 透传 provider 原文）。
 */

/** 审核记录按周计数表（周倒序、同周类型升序；harness 按 type 与半开时间窗过滤）。 */
export const SAFETY_RECORD_WEEKLY_COUNT_ROWS = [
  { type: 1, weekStart: '2026-12-07', count: 128 },
  { type: 2, weekStart: '2026-12-07', count: 1234 },
  { type: 4, weekStart: '2026-12-07', count: 0 },
  { type: 1, weekStart: '2026-11-30', count: 96 },
  { type: 2, weekStart: '2026-11-30', count: 777 },
  { type: 3, weekStart: '2026-11-30', count: 15 },
  { type: 4, weekStart: '2026-11-30', count: 4 },
  { type: 2, weekStart: '2026-11-23', count: 310 },
  { type: 3, weekStart: '2026-11-23', count: 12 }
];

/** 时间窗靶（UTC 半开 [from, to)）：只含 2026-12-07 一周三行。 */
export const WINDOW_FROM_UTC = '2026-12-07T00:00:00Z';
export const WINDOW_TO_UTC = '2026-12-14T00:00:00Z';

/** 空态靶（UTC 半开 [from, to)）：无任何周命中 → 200 `[]`。 */
export const EMPTY_FROM_UTC = '2030-01-01T00:00:00Z';
export const EMPTY_TO_UTC = '2030-01-08T00:00:00Z';

/** 400 类型非法（provider 参数校验信封原文透传靶）。 */
export const SAFETY_RECORD_BAD_REQUEST_ERROR = {
  code: 400,
  message: '审核记录类型非法，type 仅支持 1–4（BAD_REQUEST）'
};

/** 404 参数绑定失败（provider 绑定失败信封原文透传靶）。 */
export const SAFETY_RECORD_NOT_FOUND_ERROR = {
  code: 404,
  message: '审核记录查询参数绑定失败：from/to 须为 ISO-8601 Instant（NOT_FOUND）'
};
