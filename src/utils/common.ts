import dayjs from 'dayjs';
import { $t } from '@/locales';

/**
 * Format a backend datetime string for display.
 *
 * 后端返回无时区后缀的 ISO 串（Java `LocalDateTime` 序列化，墙上时钟北京时间，
 * 如 `2026-08-03T23:52:54.587222`）。按北京时间原样处理——**不做时区转换**，
 * dayjs 直接 format（dayjs 能正确解析 6 位微秒）。
 *
 * `null` / 空串 / 非法日期 → 返回 `'-'`（沿用现有占位约定）。
 *
 * @param value datetime 字符串，可空
 * @param fmt dayjs format token，默认 `YYYY-MM-DD HH:mm:ss`
 */
export function formatDateTime(value?: string | null, fmt: string = 'YYYY-MM-DD HH:mm:ss') {
  if (!value) return '-';
  const d = dayjs(value);
  if (!d.isValid()) return '-';
  return d.format(fmt);
}

/**
 * Serialize a picker timestamp as an ISO-8601 Instant UTC string (second precision, trailing `Z`).
 *
 * 成本域时间窗契约（admin #67 拍板）：from/to 必填、ISO-8601 Instant **UTC 带 Z**（如
 * `2026-09-01T00:00:00Z`）、半开 `[from, to)` 直传零调整。与各筛选条的 tsToIso（本地串、
 * 无 Z）是**两种契约形**——本函数是 UTC 形的唯一实现（tsToIso 家族第 8 份拷贝起收编于此，
 * 后续 UTC Instant 端点复用）。秒精度切片对齐契约示例（截断毫秒，`to` 端影响 <1s）。
 *
 * @param ts 毫秒时间戳（NDatePicker value）
 */
export function tsToUtcInstant(ts: number): string {
  return `${new Date(ts).toISOString().slice(0, 19)}Z`;
}

/**
 * Format a UTC minute-of-day (0..1440) as `HH:mm` wall text — 时段规则窗口列/回执行共用。
 *
 * 时段规则契约（admin #130）：startMinute/endMinute 为 **UTC 分钟**（end 不含、上界 1440）——
 * 纯墙上时钟渲染，**不做时区转换**（与 formatDateTime 的 LocalDateTime 直读同族）；1440 渲染
 * 为 `24:00`（22:00–24:00 拆行语义的终点形）。
 *
 * @param minute UTC 分钟（0..1440），非数/越界 → `'-'`
 */
export function formatUtcMinute(minute?: number | null): string {
  if (minute === null || minute === undefined || Number.isNaN(minute) || minute < 0 || minute > 1440) return '-';
  const h = Math.floor(minute / 60);
  const m = minute % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Serialize a picker timestamp as an ISO-8601 **local** string (no timezone suffix).
 *
 * 订单/项目/合同等筛选条创建时间区间的契约形（BFF `@DateTimeFormat(iso = DATE_TIME)`
 * `LocalDateTime`）：闭区间含两端、本地串无 Z（如 `2026-09-01T00:00:00`）——与
 * tsToUtcInstant（成本域 UTC 带 Z）是**两种契约形**勿混用。tsToIso 家族第 8 份拷贝
 * （#87 合同筛选条）起收编于此；存量域内拷贝（order/project/payment）留待各域顺路迁移。
 *
 * @param ts 毫秒时间戳（NDatePicker value）
 */
export function tsToIsoLocal(ts: number): string {
  return dayjs(ts).format('YYYY-MM-DDTHH:mm:ss');
}

/**
 * Format a money amount (integer cents) for display as `¥1,234.56` (negative renders `-¥1,234.56`).
 *
 * payment 域金额单位为**整数分**（`Long`，北向 JSON 为 **string**——框架全局 Long→ToStringSerializer，
 * admin BFF 同型透传，ADR-0011），故统一 `Number()` 显式转换后 ÷100 展示：
 * 千分位 + 2 位小数 + `¥` 前缀（负值符号前置到 `¥` 之前）。列表 / 详情 / 仪表盘共用，保证金额展示一致。
 *
 * `null` / 空串 / 非数 → 返回 `'-'`（沿用占位约定）。
 *
 * @param cents 整数分（**string** 为契约正形，number 兼容），可空
 */
export function formatMoney(cents?: number | string | null): string {
  if (cents === null || cents === undefined || cents === '') return '-';
  const n = Number(cents);
  if (Number.isNaN(n)) return '-';
  const abs = Math.abs(n) / 100;
  const text = `¥${abs.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return n < 0 ? `-${text}` : text;
}

/**
 * Format a signed money amount (integer cents) with explicit sign: `+¥1,234.56` / `-¥5.00` / `¥0.00`.
 *
 * 流水「正负号与变动后余额」展示（#137 余额与流水）：正数前置 `+`、负数 `-`、零不带符号。
 *
 * @param cents 整数分（Long → JSON string，number 兼容），可空
 */
export function formatSignedMoney(cents?: number | string | null): string {
  if (cents === null || cents === undefined || cents === '') return '-';
  const n = Number(cents);
  if (Number.isNaN(n)) return '-';
  if (n > 0) return `+${formatMoney(n)}`;
  if (n < 0) return formatMoney(n);
  return formatMoney(0);
}

/**
 * Normalize a form field to its terminal replacement value: trimmed text, or null when blank.
 *
 * 合同/通道/档位/生产/订单范围弹窗共用「空白＝显式清空」语义，调用方不得依赖服务端归一。
 */
export function trimmedOrNull(value: string): string | null {
  return value.trim() || null;
}

/**
 * Parse a user-typed yuan amount (positive, ≤2 decimal places) into a number.
 *
 * 金额弹窗「元输入、提交转整数分」的共用校验（quote-modal 落地、#89 付款两 modal 起收编
 * 于此）：正则钉 ≤2 位小数（分位即精度上限）＋正数；非法/非正返回 `null`（调用方据此
 * 禁用确认钮），合法即解禁——确认时调用方 `Math.round(n * 100)` 转分（乘 100 的浮点
 * 误差由 round 收口）。NInput 逐键绑定即校验（NInputNumber 失焦才提交，弹窗内
 * 「输完即点确认」会先撞禁用态——quote-modal 备案）。
 *
 * @param text 用户输入原文（trim 后校验）
 */
export function parsePositiveYuan(text: string): number | null {
  if (!/^\d+(\.\d{1,2})?$/.test(text.trim())) return null;
  const n = Number(text);
  return n > 0 ? n : null;
}

/**
 * Parse a signed non-zero yuan amount (≤2 decimal places) into a number for balance adjustments.
 *
 * 余额调整（#137）：允许前导 `+`／`-`（缺省正数）、非零、≤2 位小数；零／非法返回 `null`
 * （调用方据此禁用确认钮，确认时 `Math.round(n * 100)` 转整数分）。
 *
 * @param text 用户输入原文（trim 后校验）
 */
export function parseSignedYuan(text: string): number | null {
  const trimmed = text.trim();
  if (!/^[+-]?\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n !== 0 ? n : null;
}

/**
 * Convert integer cents (wire string) to a yuan string for prefill inputs.
 *
 * `parsePositiveYuan` 的回显对偶：分 → 元字符串（预填「改价/重录」表单）；`null` / 空串 /
 * 非数返回 `''`（不预填）。**勿用于展示**——展示走 `formatMoney`（千分位＋¥ 前缀）。
 *
 * @param cents 整数分（**string** 为契约正形，number 兼容），可空
 */
export function centsToYuanText(cents?: number | string | null): string {
  if (cents === null || cents === undefined || cents === '') return '';
  const n = Number(cents);
  return Number.isNaN(n) ? '' : String(n / 100);
}

/**
 * Format a byte count for display (`512 B` / `1.82 KB` / `5 MB`).
 *
 * aiplatform 文件树 `size` 为 Long（字节）→ JSON **字符串**（同全局 Long 序列化口径），
 * `Number()` 兜底后按二进制 1024 折算，1 位小数（整数值不带小数点）。
 *
 * `null` / 空串 / 非数 / 负数 → `'-'`（沿用占位约定）。
 *
 * @param bytes 字节 size（**string** 为契约正形，number 兼容），可空
 */
export function formatFileSize(bytes?: number | string | null): string {
  if (bytes === null || bytes === undefined || bytes === '') return '-';
  const n = Number(bytes);
  if (Number.isNaN(n) || n < 0) return '-';
  let value = n;
  let unit = 'B';
  for (const next of ['KB', 'MB', 'GB']) {
    if (value < 1024) break;
    value /= 1024;
    unit = next;
  }
  const text = unit === 'B' ? `${value}` : value.toFixed(Number.isInteger(value) ? 0 : 1);
  return `${text} ${unit}`;
}

/**
 * Format a byte count on the **decimal (1000-based) unit ladder**, one decimal place (`4.4 GB`).
 *
 * #108 资源面 docker 四类体量专用——provider 按 docker 自身显示同基（十进制单位 3 位有效数字）
 * 预换算，与 `docker system df` / `docker images` 的人类可读输出同基；前端按「保留一位小数＋单位」
 * 呈现、**不当精确字节求和**（ADR-0045 呈现建议）。与 {@link formatFileSize}（1024 基，主机盘
 * df -h 对账口径）有意不同基。
 *
 * `null` / 空串 / 非数 / 负数 → `'-'`（缺测占位由调用方呈现「缺测」tag——本函数只管可数值）。
 *
 * @param bytes 字节 size（**string** 为契约正形，number 兼容），可空
 */
export function formatDockerSize(bytes?: number | string | null): string {
  if (bytes === null || bytes === undefined || bytes === '') return '-';
  const n = Number(bytes);
  if (Number.isNaN(n) || n < 0) return '-';
  let value = n;
  let unit = 'B';
  for (const next of ['KB', 'MB', 'GB', 'TB']) {
    if (value < 1000) break;
    value /= 1000;
    unit = next;
  }
  const text = unit === 'B' ? `${value}` : value.toFixed(1);
  return `${text} ${unit}`;
}

/**
 * 相对时刻新鲜度标注的档距逻辑（#103/#104 共用——「X 于 N 分钟前 / N 小时前 / 完整时刻」三档）：
 * <1h → 分钟档；<24h → 小时档；更早 → 完整时刻兜底。时钟回拨（负差）按 0 分钟计，不产负数文案。
 * 空值/非法由调用方呈现占位——本函数返回 `''`（占位与新鲜度分工）。
 *
 * @param value  datetime 字符串，可空
 * @param minuteKey 分钟档 i18n 键（挂 workspace 页域）
 * @param hourKey   小时档 i18n 键
 * @param timeKey   完整时刻兜底 i18n 键
 */
function formatAgoBy(value: string | null | undefined, minuteKey: App.I18n.I18nKey, hourKey: App.I18n.I18nKey, timeKey: App.I18n.I18nKey): string {
  if (!value) return '';
  const d = dayjs(value);
  if (!d.isValid()) return '';
  const minutes = Math.max(0, Math.floor(dayjs().diff(d, 'm', true)));
  if (minutes < 60) return $t(minuteKey, { n: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return $t(hourKey, { n: hours });
  return $t(timeKey, { time: d.format('YYYY-MM-DD HH:mm:ss') });
}

/**
 * 采样快照新鲜度标注（#103，沙箱实态列 `sampledAt`——BFF #126 采样快照口径）：
 * <1h → 「采样于 N 分钟前」；<24h → 「采样于 N 小时前」；更早 → 「采样于 + 完整时刻」兜底。
 * 时钟回拨（负差）按 0 分钟计，不产负数文案。
 *
 * 未采样（`null`/非法）由调用方呈现「未采样」占位——本函数返回 `''`（占位与新鲜度分工）。
 * i18n 键挂 workspace 页域（唯二消费方＝沙箱清单列 + 详情抽屉）。
 *
 * @param value sampledAt datetime 字符串，可空
 */
export function formatSampledAgo(value?: string | null): string {
  return formatAgoBy(value, 'page.aiplatform.workspace.sampledMinutesAgo', 'page.aiplatform.workspace.sampledHoursAgo', 'page.aiplatform.workspace.sampledAtTime');
}

/**
 * 在册失联时长标注（#104，沙箱 `lostAt`——BFF #127 镜像 aiplatform #488/ADR-0045）：
 * 档位逻辑同 {@link formatSampledAgo}，文案锚「失联于」：lostAt != null ＝「注册行在而项目行已删、
 * 物理资源仍在」的静止现场判定时刻（首标即定、复扫不覆盖）——运营可见性锚，处置出口＝后续 BFF
 * 一键回收票（前端不得渲染自清理动作）。
 *
 * 未失联（`null`/非法）由调用方不渲染失联行——本函数返回 `''`。
 *
 * @param value lostAt datetime 字符串，可空
 */
export function formatLostAgo(value?: string | null): string {
  return formatAgoBy(value, 'page.aiplatform.workspace.lostMinutesAgo', 'page.aiplatform.workspace.lostHoursAgo', 'page.aiplatform.workspace.lostAtTime');
}

/**
 * 资源大盘采样新鲜度标注（#108，资源面 `sampledAt`——BFF #128 采样面口径）：
 * 档位逻辑同 {@link formatSampledAgo}，文案锚同款「采样于」；i18n 键挂资源面页域（自包含页先例——
 * 不跨页复用 workspace 键，防两页文案漂移牵连）。
 *
 * 未采样（`null`/非法）由调用方呈现「未采样」占位——本函数返回 `''`。
 *
 * @param value sampledAt datetime 字符串，可空
 */
export function formatResourceSampledAgo(value?: string | null): string {
  return formatAgoBy(value, 'page.aiplatform.resource.sampledMinutesAgo', 'page.aiplatform.resource.sampledHoursAgo', 'page.aiplatform.resource.sampledAtTime');
}

/**
 * Format a 0–1 decimal rate as a percentage string (`95.60%`).
 *
 * payment 统计的比率（successRate / approvalRate）线上为 **小数 0–1 区间**（BigDecimal → number，
 * 见 Api.Payment 各 stats 类型注释），展示统一 ×100 + 2 位小数 + `%`。
 *
 * `null` / 非数 → `'-'`（沿用占位约定）。
 *
 * @param rate 0–1 区间小数（number 或字符串），可空
 */
export function formatRate(rate?: number | string | null): string {
  if (rate === null || rate === undefined || rate === '') return '-';
  const n = Number(rate);
  if (Number.isNaN(n)) return '-';
  return `${(n * 100).toFixed(2)}%`;
}

/**
 * Format a Long-as-string count for display (`72` / `1,234`).
 *
 * payment 统计的笔数字段为 Long → JSON **字符串**（见 Api.Payment 各 stats 类型注释），
 * 展示经 `Number()` 兜底 + 千分位。
 *
 * `null` / 非数 → `'-'`。
 *
 * @param count Long 序列化的字符串（或 number），可空
 */
export function formatCount(count?: number | string | null): string {
  if (count === null || count === undefined || count === '') return '-';
  const n = Number(count);
  if (Number.isNaN(n)) return '-';
  return n.toLocaleString('zh-CN');
}

/**
 * Format a by-currency cost bucket amount for display (`USD 12.34` / `1,234.5`).
 *
 * aiplatform 成本域 `cost` 桶值为 swagger **number 直读**（BigDecimal 聚合和，可能带多位小数）——
 * 与订单金额的 Long 分口径**有意不同**：**不做 ÷100 换算**（勿套 formatMoney）。
 * 千分位 + 去尾零（`toLocaleString` 自带），小数上限 8 位（单价表微小价位聚合后仍有意义的最小粒度，
 * 超出部分呈现价值趋零——容忍四舍五入）。
 *
 * `null` / 非数 → `'-'`（沿用占位约定）。
 *
 * @param amount 币种桶金额（number 直读），可空
 */
export function formatCostAmount(amount?: number | null): string {
  if (amount === null || amount === undefined) return '-';
  if (Number.isNaN(amount)) return '-';
  return amount.toLocaleString('zh-CN', { maximumFractionDigits: 8 });
}

/**
 * Trigger a browser download for an in-memory blob.
 *
 * 二进制流端点（订单源码包 / 项目文件包 tar.gz，无 ApiResponse 信封）取回 Blob 后的统一
 * 落盘动作：objectURL → 隐藏 anchor click → revoke 收口。文件名由调用方解析
 * （服务端 Content-Disposition 优先，端侧兜底——#57 review ⑤ 先例）。
 *
 * @param blob 二进制响应体
 * @param filename 已解析的下载文件名
 */
export function saveBlobFile(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

/**
 * Transform record to option
 *
 * @example
 *   ```ts
 *   const record = {
 *     key1: 'label1',
 *     key2: 'label2'
 *   };
 *   const options = transformRecordToOption(record);
 *   // [
 *   //   { value: 'key1', label: 'label1' },
 *   //   { value: 'key2', label: 'label2' }
 *   // ]
 *   ```;
 *
 * @param record
 */
export function transformRecordToOption<T extends Record<string, string>>(record: T) {
  return Object.entries(record).map(([value, label]) => ({
    value,
    label
  })) as CommonType.Option<keyof T, T[keyof T]>[];
}

/**
 * Translate options
 *
 * @param options
 */
export function translateOptions(options: CommonType.Option<string, App.I18n.I18nKey>[]) {
  return options.map(option => ({
    ...option,
    label: $t(option.label)
  }));
}

/**
 * Toggle html class
 *
 * @param className
 */
export function toggleHtmlClass(className: string) {
  function add() {
    document.documentElement.classList.add(className);
  }

  function remove() {
    document.documentElement.classList.remove(className);
  }

  return {
    add,
    remove
  };
}
