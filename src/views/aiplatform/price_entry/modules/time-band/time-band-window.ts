/**
 * 时段窗口编辑器的草稿形与换算/校验（#106 时段规则——开行/原子改窗两弹窗共用单点）。
 *
 * 契约要点（admin #130）：窗口项 `{band, dayMask, startMinute, endMinute}`——band Integer code
 * （1=峰 2=谷）；dayMask＝星期 bitmask（勾选集按位或，Mon=1…Sun=64）；startMinute/endMinute
 * 为 UTC 分钟（end 不含、上界 1440）。**窗不跨午夜（v1 不支持）**——表单侧禁跨午夜录入
 * （校验拦截＋拆行提示：22:00–02:00＝22:00–24:00＋00:00–02:00），服务端拦 start≥end 出
 * 400 METER_013 兜底。
 *
 * 时刻录入用文本 `HH:mm` 而**非 NTimePicker**：契约终点上界 1440＝「24:00」是合法值
 * （拆行语义的终点形），NTimePicker 24 小时制取不到 24:00——文本框＋正则全控。
 */
import { formatUtcMinute } from '@/utils/common';

/** 窗口编辑草稿（表单态；提交时经 toCommand 转契约形）。 */
export interface TimeBandWindowDraft {
  /** 时段带 code（null＝未选） */
  band: Api.Aiplatform.TimeBand | null;
  /** 星期勾选集（bitmask 成分——提交时按位或编码；空集非法） */
  days: number[];
  /** 起点 UTC 分钟文本 `HH:mm`（0..1439；含） */
  startText: string;
  /** 终点 UTC 分钟文本 `HH:mm`（1..1440——`24:00` 仅终点合法；不含） */
  endText: string;
}

/** 空窗口草稿（添加窗口按钮的初始形）。 */
export function emptyTimeBandWindow(): TimeBandWindowDraft {
  return { band: null, days: [], startText: '', endText: '' };
}

/** 规则行 → 草稿（改窗预填＝被关版本全部窗口整版本替换的底稿）。 */
export function timeBandWindowDraftFromRow(row: Api.Aiplatform.TimeBandRuleRow): TimeBandWindowDraft {
  const days: number[] = [];
  for (const bit of [1, 2, 4, 8, 16, 32, 64]) {
    if ((row.dayMask & bit) !== 0) days.push(bit);
  }
  return {
    band: row.band,
    days,
    // 契约分钟值（0..1440）必合法——formatUtcMinute 直用，非法兜底 '-' 不可达
    startText: formatUtcMinute(row.startMinute),
    endText: formatUtcMinute(row.endMinute)
  };
}

/** `HH:mm` → UTC 分钟（start 合法域 0..1439、end 合法域 1..1440——`24:00` 仅 end）；非法返回 null。 */
export function timeBandTextToMinute(text: string, end: boolean): number | null {
  const trimmed = text.trim();
  if (end && trimmed === '24:00') return 1440;
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match) return null;
  const minute = Number(match[1]) * 60 + Number(match[2]);
  if (!end && minute > 1439) return null;
  return minute;
}

/** 草稿校验结论（null＝可提交）：incomplete＝必填未齐/格式非法；crossMidnight＝start≥end（v1 不支持跨午夜）。 */
export type TimeBandWindowDraftError = 'incomplete' | 'crossMidnight';

export function validateTimeBandWindowDraft(draft: TimeBandWindowDraft): TimeBandWindowDraftError | null {
  if (draft.band === null || draft.days.length === 0) return 'incomplete';
  const start = timeBandTextToMinute(draft.startText, false);
  const end = timeBandTextToMinute(draft.endText, true);
  if (start === null || end === null) return 'incomplete';
  if (start >= end) return 'crossMidnight';
  return null;
}

/** 草稿 → 契约窗口项（调用前须经 validateTimeBandWindowDraft 全量过闸——本函数不做防御）。 */
export function timeBandWindowDraftToCommand(draft: TimeBandWindowDraft): Api.Aiplatform.TimeBandWindowCommand {
  const start = timeBandTextToMinute(draft.startText, false) as number;
  const end = timeBandTextToMinute(draft.endText, true) as number;
  return {
    band: draft.band as Api.Aiplatform.TimeBand,
    dayMask: draft.days.reduce((mask, bit) => mask | bit, 0),
    startMinute: start,
    endMinute: end
  };
}
