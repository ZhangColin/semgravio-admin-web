/**
 * 生成过程统计页内共享（#121）——六读口一页的呈现辅助：
 * - `formatDurationCompact`：long→JSON string 毫秒的紧凑人性化（「45.0 秒」「19.1 分」「1.3 时」，
 *   一位小数——统计视图读量级，与项目收尾卡的时/分/秒全展开口径有意不同）。
 * - `statsFacetsOf`：逐场行内 stats 原样载荷的摘要提取（known 键直读，内层 long 亦 string）。
 */
import { RUN_RECORD_RUN_TYPE_RECORD } from '@/constants/aiplatform';
import { $t } from '@/locales';

/**
 * 枚举码 → 展示文案（code→I18nKey 记录渲染；未收录码原样呈现码——新机制码/
 * 未知动作键不炸不空）。本域后端不回枚举中文名（裸码直出），故走端侧记录翻译
 * （account 域 paymentStatusRecord 先例，区别于 aiplatform *Name 直读域）。
 */
export function runRecordLabel(record: Record<string | number, App.I18n.I18nKey>, code: string | number): string {
  const key = record[code];
  return key ? $t(key) : String(code);
}

/** 毫秒（string/number 可空）→ 紧凑人性化；null/非数 → '-'（老档/空窗不伪装）。 */
export function formatDurationCompact(ms?: string | number | null): string {
  if (ms === null || ms === undefined || ms === '') return '-';
  const n = Number(ms);
  if (Number.isNaN(n) || n < 0) return '-';
  if (n < 60_000) return `${(n / 1000).toFixed(1)} 秒`;
  if (n < 3_600_000) return `${(n / 60_000).toFixed(1)} 分`;
  return `${(n / 3_600_000).toFixed(1)} 时`;
}

/** 逐场行 stats 载荷的已知键摘要（缺键如实缺席——不伪装 0）。 */
export interface RunRecordStatsFacets {
  runTypeName: string | null;
  platformVersion: string | null;
  durationText: string;
  modelCalls: string | null;
  handbacks: string | null;
  repeatReminders: string | null;
  errorCategories: Record<string, string> | null;
}

/** stats 原样载荷 → 摘要（stats null＝老档 → 全空）。 */
export function statsFacetsOf(stats: Record<string, unknown> | null): RunRecordStatsFacets {
  if (!stats) {
    return {
      runTypeName: null,
      platformVersion: null,
      durationText: '-',
      modelCalls: null,
      handbacks: null,
      repeatReminders: null,
      errorCategories: null
    };
  }
  const runType = typeof stats.runType === 'string' ? stats.runType : null;
  const asString = (v: unknown): string | null => (typeof v === 'string' || typeof v === 'number' ? String(v) : null);
  return {
    runTypeName: runType ? runRecordLabel(RUN_RECORD_RUN_TYPE_RECORD, runType) : null,
    platformVersion: asString(stats.platformVersion),
    durationText: formatDurationCompact(asString(stats.durationMs)),
    modelCalls: asString(stats.modelCalls),
    handbacks: asString(stats.handbacks),
    repeatReminders: asString(stats.repeatReminders),
    errorCategories:
      stats.errorCategories && typeof stats.errorCategories === 'object'
        ? (stats.errorCategories as Record<string, string>)
        : null
  };
}
