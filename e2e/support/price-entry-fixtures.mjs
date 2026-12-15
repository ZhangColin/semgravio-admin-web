/**
 * 单价表域 E2E mock fixtures（#62，#107 带维度，#129 计费项改造）——字段形状派生自 admin :8081 `/v3/api-docs`：
 * - `AiplatformUnitPriceEntryResponse`（列表行 = 改价回执 closed/opened 行 = 停用回执，同 schema）：
 *   id/provider/model/billingItem·billingItemName/meteringUnit/band·bandName/unitPrice/unitSize/
 *   currency/effectiveFrom/effectiveTo/operatorId/operatorName
 * - `AiplatformPriceEntryRepriceCommand`（unitPrice JSON **number**——区别于响应 string，REQ-20 #75；
 *   unitSize 可空 JSON **number**：null／缺省＝沿用被关行、正整数覆盖；#107 命令体不含 band，
 *   新行由 provider 沿用被关行 band）
 *
 * 契约要点（api-docs + :8081 实测，2026-12-15 #129 计费项改造后）：unitPrice 为 BigDecimal → JSON
 * **string** 明文小数（如 "0.000000014"，微小价位非科学计数法形），语义＝每 `unitSize` 个计量单位的价格；
 * **billingItem** 计费项 Integer code 1=输入（缓存未命中） 2=输出 3=输入（缓存命中） 4=缓存写〔存量〕
 * 5=思考〔只记参考数，不可配价〕 6=按张〔存量〕 7=网页搜索 + billingItemName/meteringUnit 随行直读；
 * unitSize int64 JSON number（每 N 个计量单位，存量行＝1）——旧 tokenKind/tokenKindName 已清场；
 * **#107（aiplatform #498／ADR-0044 峰谷 2/4）**：band Integer code（1=峰 2=谷）＋
 * bandName「峰/谷」随行直读，**null＝不区分时段**（两列同 null 落空——存量行/按张/按次行常态）；
 * band 是匹配键成分不可漂移——改价新行沿用被关行 band（harness applyReprice 照抄），
 * 峰/谷两行可同键同起点共存（METER_008 只拒同键同带同起点）；effectiveFrom/effectiveTo
 * ISO-8601 Instant UTC 带 Z（e2e 机本地时区渲染由页侧 formatDateTime 折算，断言侧同法计算）；
 * effectiveTo null 即当前行；清单含历史行全量、排序服务端定死生效起点倒序（fixtures 预排）；
 * operator 两列 = 该行最近管理动作留痕（种子行 null）。无「开行」端点——种子脚本通道不暴露。
 *
 * 覆盖矩阵：deepseek（现 6 行 + 已关史行 1——陈运营改价痕；#107 flash 三档入带＝输入峰/输出谷/
 * 输入（缓存命中）不区分，pro 同键峰/谷两行同起点共存靶）/ openai（现 1——按张 billingItem 6 呈现靶，带 null）/
 * searchprov（现 1——网页搜索 billingItem 7＋unitSize=1000 按千次录价靶，带 null）/ futureprov（现 1——
 * 未知计费项码 9 走默认色靶）/ anthropic（现 3——provider 过滤靶，存量行全 null）/ qwen（现 2，CNY——
 * 停用靶）。共 15 行＝两页 @size10（第 1 页 10 行、第 2 页 5 行）。
 * 改价/停写变异由 harness 就地改行 + unshift 新行（刷新后清单如实呈现）。
 */

/** 改价回执新开行 id 基值（harness applyReprice 第 1 次；后续次 +1；E2E 刷新断言锚点）。 */
export const OPENED_ROW_ID = '357701099900000099';

/** 第 seq 次改价回执新开行 id（seq 从 0 起：0 → OPENED_ROW_ID，1 → +1……）。 */
export function openedRowId(seq) {
  return String(BigInt(OPENED_ROW_ID) + BigInt(seq));
}

/** 停用即时生效时刻（harness applyDeactivate 固定产出；本地时区折算后断言）。 */
export const DEACTIVATED_AT = '2026-09-17T08:00:00Z';

/** 列表行（15 条 = 两页 @size10；预排生效起点倒序——首行为已关史行（最新起点））。 */
export const PRICE_ENTRY_ROWS = [
  {
    id: '357701031200000101',
    provider: 'deepseek',
    model: 'deepseek-v4-flash',
    billingItem: 1,
    billingItemName: '输入（缓存未命中）',
    meteringUnit: 'token',
    band: 1,
    bandName: '峰',
    unitPrice: '0.00000050',
    unitSize: 1,
    currency: 'USD',
    effectiveFrom: '2026-06-01T16:00:00Z',
    effectiveTo: '2026-09-01T16:00:00Z',
    operatorId: '3',
    operatorName: '陈运营'
  },
  {
    id: '357701022055576431',
    provider: 'deepseek',
    model: 'deepseek-v4-flash',
    billingItem: 1,
    billingItemName: '输入（缓存未命中）',
    meteringUnit: 'token',
    band: 1,
    bandName: '峰',
    unitPrice: '0.00000044',
    unitSize: 1,
    currency: 'USD',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  {
    id: '357701022659621666',
    provider: 'deepseek',
    model: 'deepseek-v4-flash',
    billingItem: 2,
    billingItemName: '输出',
    meteringUnit: 'token',
    band: 2,
    bandName: '谷',
    unitPrice: '0.00000132',
    unitSize: 1,
    currency: 'USD',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  {
    id: '357701022362578014',
    provider: 'deepseek',
    model: 'deepseek-v4-flash',
    billingItem: 3,
    billingItemName: '输入（缓存命中）',
    meteringUnit: 'token',
    band: null,
    bandName: null,
    unitPrice: '0.000000014',
    unitSize: 1,
    currency: 'USD',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  {
    id: '357701021408671199',
    provider: 'deepseek',
    model: 'deepseek-v4-pro',
    billingItem: 3,
    billingItemName: '输入（缓存命中）',
    meteringUnit: 'token',
    band: null,
    bandName: null,
    unitPrice: '0.000000044',
    unitSize: 1,
    currency: 'USD',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  // #107 峰/谷同键同起点共存靶：pro 输入两行同起点、分带峰/谷（METER_008 只拒同键同带同起点）
  {
    id: '357701021726783651',
    provider: 'deepseek',
    model: 'deepseek-v4-pro',
    billingItem: 1,
    billingItemName: '输入（缓存未命中）',
    meteringUnit: 'token',
    band: 2,
    bandName: '谷',
    unitPrice: '0.00000088',
    unitSize: 1,
    currency: 'USD',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  {
    id: '357701021099000321',
    provider: 'deepseek',
    model: 'deepseek-v4-pro',
    billingItem: 1,
    billingItemName: '输入（缓存未命中）',
    meteringUnit: 'token',
    band: 1,
    bandName: '峰',
    unitPrice: '0.0000011',
    unitSize: 1,
    currency: 'USD',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  // 按张（#77/#129 billingItem 6）：图片生成模型按张计价——meteringUnit「张」、存量 unitSize=1；
  // 按张行带 null＝不区分时段（#107 常态）
  {
    id: '357701020922000218',
    provider: 'openai',
    model: 'gpt-image-1',
    billingItem: 6,
    billingItemName: '按张',
    meteringUnit: '张',
    band: null,
    bandName: null,
    unitPrice: '0.0400',
    unitSize: 1,
    currency: 'USD',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  // #129 网页搜索（billingItem 7，按次计件项）：每 1000 次 5 元（unitSize=1000）——单位数预填/留空沿用靶；
  // 按次项不分时段（band null）
  {
    id: '357701020888000007',
    provider: 'searchprov',
    model: 'web-search',
    billingItem: 7,
    billingItemName: '网页搜索',
    meteringUnit: '次',
    band: null,
    bandName: null,
    unitPrice: '5',
    unitSize: 1000,
    currency: 'CNY',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  // #129 未知计费项码（防御靶）：billingItem 9 不在 1–7 映射表——颜色回退默认色，billingItemName 照直读
  {
    id: '357701020777000009',
    provider: 'futureprov',
    model: 'future-model',
    billingItem: 9,
    billingItemName: '安全审核',
    meteringUnit: 'token',
    band: null,
    bandName: null,
    unitPrice: '0.000009',
    unitSize: 1,
    currency: 'USD',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  // 存量行常态：band/bandName 双 null＝不区分时段（anthropic 三档全 null）
  {
    id: '357701020855000210',
    provider: 'anthropic',
    model: 'claude-sonnet-5',
    billingItem: 1,
    billingItemName: '输入（缓存未命中）',
    meteringUnit: 'token',
    band: null,
    bandName: null,
    unitPrice: '0.00000275',
    unitSize: 1,
    currency: 'USD',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  {
    id: '357701020611000108',
    provider: 'anthropic',
    model: 'claude-sonnet-5',
    billingItem: 2,
    billingItemName: '输出',
    meteringUnit: 'token',
    band: null,
    bandName: null,
    unitPrice: '0.000011',
    unitSize: 1,
    currency: 'USD',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  {
    id: '357701020377000017',
    provider: 'anthropic',
    model: 'claude-sonnet-5',
    billingItem: 3,
    billingItemName: '输入（缓存命中）',
    meteringUnit: 'token',
    band: null,
    bandName: null,
    unitPrice: '0.00000030',
    unitSize: 1,
    currency: 'USD',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  {
    id: '357701019922000066',
    provider: 'qwen',
    model: 'qwen4-max',
    billingItem: 1,
    billingItemName: '输入（缓存未命中）',
    meteringUnit: 'token',
    band: null,
    bandName: null,
    unitPrice: '0.000004',
    unitSize: 1,
    currency: 'CNY',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  },
  {
    id: '357701019688000015',
    provider: 'qwen',
    model: 'qwen4-max',
    billingItem: 2,
    billingItemName: '输出',
    meteringUnit: 'token',
    band: null,
    bandName: null,
    unitPrice: '0.000012',
    unitSize: 1,
    currency: 'CNY',
    effectiveFrom: '2026-01-01T16:00:00Z',
    effectiveTo: null,
    operatorId: null,
    operatorName: null
  }
];
