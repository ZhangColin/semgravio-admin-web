import { $t } from '@/locales';

/** 留痕值面八件键（old/new 对的字段名——两座与边缘调用点共用；仅 old≠new 呈现）。 */
export type AgentTraceFieldKey =
  | 'systemPrompt'
  | 'modelConfigKey'
  | 'webSearchEnabled'
  | 'fetchUrlEnabled'
  | 'safetyCheckEnabled'
  | 'roundsLimit'
  | 'durationLimitMinutes'
  | 'promptTokensLimit';

export type AgentTraceFieldValue = string | boolean | number | null;

export interface AgentTraceFieldChange {
  key: AgentTraceFieldKey;
  from: AgentTraceFieldValue;
  to: AgentTraceFieldValue;
}

/** 字段 label i18n 键（单点映射）。 */
export const AGENT_TRACE_FIELD_LABEL: Record<AgentTraceFieldKey, App.I18n.I18nKey> = {
  systemPrompt: 'page.aiplatform.agentConfig.field.systemPrompt',
  modelConfigKey: 'page.aiplatform.agentConfig.field.modelConfigKey',
  webSearchEnabled: 'page.aiplatform.agentConfig.field.webSearch',
  fetchUrlEnabled: 'page.aiplatform.agentConfig.field.fetchUrl',
  safetyCheckEnabled: 'page.aiplatform.agentConfig.field.safetyCheck',
  roundsLimit: 'page.aiplatform.agentConfig.field.roundsLimit',
  durationLimitMinutes: 'page.aiplatform.agentConfig.field.durationLimitMinutes',
  promptTokensLimit: 'page.aiplatform.agentConfig.field.promptTokensLimit'
};

const LIMIT_FIELD_KEYS = new Set<AgentTraceFieldKey>(['roundsLimit', 'durationLimitMinutes', 'promptTokensLimit']);

/** 留痕变化项：八件全量快照里只取 old≠new。 */
export function agentTraceChangedFields(trace: Api.Aiplatform.AgentConfigTrace): AgentTraceFieldChange[] {
  const pairs: AgentTraceFieldChange[] = [
    { key: 'systemPrompt', from: trace.oldSystemPrompt, to: trace.newSystemPrompt },
    { key: 'modelConfigKey', from: trace.oldModelConfigKey, to: trace.newModelConfigKey },
    { key: 'webSearchEnabled', from: trace.oldWebSearchEnabled, to: trace.newWebSearchEnabled },
    { key: 'fetchUrlEnabled', from: trace.oldFetchUrlEnabled, to: trace.newFetchUrlEnabled },
    { key: 'safetyCheckEnabled', from: trace.oldSafetyCheckEnabled, to: trace.newSafetyCheckEnabled },
    { key: 'roundsLimit', from: trace.oldRoundsLimit, to: trace.newRoundsLimit },
    { key: 'durationLimitMinutes', from: trace.oldDurationLimitMinutes, to: trace.newDurationLimitMinutes },
    { key: 'promptTokensLimit', from: trace.oldPromptTokensLimit, to: trace.newPromptTokensLimit }
  ];
  return pairs.filter(pair => pair.from !== pair.to);
}

/** 变化值呈现：null＝「（默认）」；布尔＝开/关；上限 0＝「不限」；其余原文。 */
export function formatAgentTraceValue(key: AgentTraceFieldKey, value: AgentTraceFieldValue): string {
  if (value === null || value === undefined) return $t('page.aiplatform.agentConfig.defaultValue');
  if (typeof value === 'boolean') {
    return $t(value ? 'page.aiplatform.agentConfig.stateOn' : 'page.aiplatform.agentConfig.stateOff');
  }
  if (LIMIT_FIELD_KEYS.has(key) && Number(value) === 0) return $t('page.aiplatform.agentConfig.limitUnlimited');
  return String(value);
}
