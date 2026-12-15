/**
 * 余额提醒展示格式化（#124，账号行与告警条共用）——空值不伪装：金额/阈值 null 显「—」（不显 0）；
 * 金额非数显「—」；金额 null 不拼币种。
 */

/** 元/原值金额展示（两位小数）；空/非数显「—」。 */
export function formatAmount(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const n = Number(value);
  return Number.isNaN(n) ? '—' : n.toFixed(2);
}

/** 余额金额＋币种（如 35.00 CNY）；金额 null 显「—」——币种空省略。 */
export function formatBalanceAmount(amount: number | null | undefined, currency: string | null | undefined): string {
  const amountText = formatAmount(amount);
  if (amountText === '—') return '—';
  return currency ? `${amountText} ${currency}` : amountText;
}
