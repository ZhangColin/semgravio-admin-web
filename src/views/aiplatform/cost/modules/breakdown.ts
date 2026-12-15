/**
 * 成本分解行归一（#61，#64 扩币种桶）——byModel/byAgentKind 契约行 → 图表行（{label, tokens}），
 * 总览页与项目下钻抽屉两消费方共四个图表共用单点（口径标签合成收编一处，防两份漂移——
 * T4 review ① 权限码收编同型先例；payment/stats modules/types.ts 先例）。
 * #64 增 `costBucketEntries`（币种桶提取排序）——cost-buckets chips 与项目成本表列两消费方共用
 * （T8 review ① 收编同型：过滤+排序逐字两份 → 单点防漂移）。
 */

import { TOKEN_TIER_KEYS } from '@/constants/aiplatform';

/** 归一分解行（label 按口径合成；tokens 五档）。 */
export interface BreakdownRow {
  label: string;
  tokens: Api.Aiplatform.TokenUsage;
}

/** byModel 口径行（label 拼 provider/model——单价表匹配键双段）。 */
export function modelUsageRows(byModel: Api.Aiplatform.ModelUsage[]): BreakdownRow[] {
  return byModel.map(m => ({ label: `${m.provider}/${m.model}`, tokens: m.tokens }));
}

/** byAgentKind 口径行（label 直读 agentKindName；null 辅助标记落「—」桶）。 */
export function agentKindUsageRows(byAgentKind: Api.Aiplatform.AgentKindUsage[]): BreakdownRow[] {
  return byAgentKind.map(a => ({ label: a.agentKindName ?? '—', tokens: a.tokens }));
}

/**
 * 币种桶提取（chips / 表列共用）——服务端 Map 无序，端侧按金额降序稳定化（并列按币种码字典序）；
 * 滤除非数脏值（「形状不符走空态」口径文档化，T8 review ② 容忍归一）。
 */
export function costBucketEntries(cost?: Record<string, number> | null): [string, number][] {
  return Object.entries(cost ?? {})
    .filter(([, amount]) => Number.isFinite(amount))
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** 带排序键（峰 1→谷 2→不区分时段 3——null 落末段）。 */
function bandSortOrder(band: Api.Aiplatform.TimeBand | null): number {
  return band ?? 3;
}

/**
 * 分模型金额按带拆排序（#109）——服务端不承诺顺序（BFF 纯透传 provider 序），前端自定：
 * 模型分组（同 provider/model 行相邻），组间按组内行「首币种桶金额」最大值降序（首桶＝
 * costBucketEntries 口径第一桶；多币种直读不折算、取首桶为序），并列按 provider/model
 * 字典序；组内固定 band 序（峰→谷→不区分时段）。
 */
export function modelBandCostRows(byModelCost: Api.Aiplatform.ModelBandCost[]): Api.Aiplatform.ModelBandCost[] {
  const firstBucketAmount = (row: Api.Aiplatform.ModelBandCost) => costBucketEntries(row.cost)[0]?.[1] ?? 0;
  const groups = new Map<string, Api.Aiplatform.ModelBandCost[]>();
  for (const row of byModelCost) {
    const key = `${row.provider}/${row.model}`;
    const rows = groups.get(key) ?? [];
    rows.push(row);
    groups.set(key, rows);
  }
  return [...groups.entries()]
    .map(([key, rows]) => ({ key, rows, amount: Math.max(...rows.map(firstBucketAmount)) }))
    .sort((a, b) => b.amount - a.amount || a.key.localeCompare(b.key))
    .flatMap(group => group.rows.sort((a, b) => bandSortOrder(a.band) - bandSortOrder(b.band)));
}

/**
 * unpriced 按带分组（#109，#130 八件口径沿用）——峰→谷→不区分时段三段分组，组内维持服务端
 * 相对顺序（稳定排序；quantity 跨计费项计量单位〔token/张/次〕不可比，不发明组内排序键）。
 */
export function unpricedBandRows<T extends { band: Api.Aiplatform.TimeBand | null }>(items: T[]): T[] {
  return [...items].sort((a, b) => bandSortOrder(a.band) - bandSortOrder(b.band));
}

/** 成本切片桶按 bucket code 升序稳定排列（只保留在场桶，不补无用量零桶）。 */
export function costSliceBucketRows(byBucket?: Api.Aiplatform.CostBucket[] | null): Api.Aiplatform.CostBucket[] {
  return [...(byBucket ?? [])].sort((a, b) => a.bucket - b.bucket);
}

/** 五档 token 求和（兼容 BFF ToStringSerializer 下发的 JSON string 与 number）。 */
export function sumTokenUsage(tokens: Api.Aiplatform.TokenUsage): number {
  return TOKEN_TIER_KEYS.reduce((sum, key) => sum + (Number(tokens[key]) || 0), 0);
}
