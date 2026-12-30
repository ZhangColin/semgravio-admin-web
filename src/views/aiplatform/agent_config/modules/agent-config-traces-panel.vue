<script setup lang="ts">
/**
 * 智能体配置变更留痕面板（#69 初建；#127 追平 20 件留痕；#146 移入详情页「变更留痕」签）。
 *
 * GET /agent-configs/{agentKey}/traces 倒序（服务端定死最近先）：20 件只渲染 old≠new 的变化项
 * （null 显「（默认）」、上限 0 显「不限」）；回滚＝确认后 old 八件快照 PUT 写回（一次新变更、
 * 将留新痕）→ toast＋留痕回读。回滚钮按 agent-config:write 门控。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NCard, NSpin, NTimeline, NTimelineItem } from 'naive-ui';
import { AGENT_CONFIG_UPDATE_AUTH } from '@/constants/aiplatform';
import {
  fetchGetAiplatformAgentConfigTraces,
  fetchUpdateAiplatformAgentConfig
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import { AGENT_TRACE_FIELD_LABEL, agentTraceChangedFields, formatAgentTraceValue } from './agent-config-trace';

defineOptions({ name: 'AgentConfigTracesPanel' });

const props = defineProps<{
  /** 配置座稳定键（main/executor 路径段寻址）。 */
  agentKey: Api.Aiplatform.AgentKey;
}>();

const { hasAuth } = useAuth();
const canUpdate = computed(() => hasAuth(AGENT_CONFIG_UPDATE_AUTH));

const loading = ref(false);
const traces = ref<Api.Aiplatform.AgentConfigTrace[]>([]);

async function load() {
  loading.value = true;
  const { data, error } = await fetchGetAiplatformAgentConfigTraces(props.agentKey);
  loading.value = false;
  if (!error) traces.value = data ?? [];
}

/** 回滚＝把该次变更前 old 八件快照 PUT 写回（一次新变更、将留新痕）→ toast＋留痕回读。 */
function handleRollback(trace: Api.Aiplatform.AgentConfigTrace) {
  window.$dialog?.warning({
    title: $t('page.aiplatform.agentConfig.traces.rollbackTitle'),
    content: $t('page.aiplatform.agentConfig.traces.rollbackTip'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error: err } = await fetchUpdateAiplatformAgentConfig(props.agentKey, {
        systemPrompt: trace.oldSystemPrompt,
        modelConfigKey: trace.oldModelConfigKey,
        webSearchEnabled: trace.oldWebSearchEnabled,
        fetchUrlEnabled: trace.oldFetchUrlEnabled,
        safetyCheckEnabled: trace.oldSafetyCheckEnabled,
        roundsLimit: trace.oldRoundsLimit,
        durationLimitMinutes: trace.oldDurationLimitMinutes,
        promptTokensLimit: trace.oldPromptTokensLimit
      });
      if (!err) {
        window.$message?.success($t('page.aiplatform.agentConfig.traces.rolledBack'));
        load();
      }
    }
  });
}

onMounted(load);
</script>

<template>
  <div class="agent-traces-panel">
    <NCard :title="$t('page.aiplatform.agentConfig.traces.title')" :bordered="false" size="small">
      <div v-if="loading" class="flex-center min-h-120px">
        <NSpin />
      </div>
      <div v-else-if="traces.length" class="pt-8px">
        <NTimeline size="large">
          <NTimelineItem v-for="trace in traces" :key="trace.id" type="info" :time="formatDateTime(trace.operatedAt)">
            <template v-if="agentTraceChangedFields(trace).length">
              <div v-for="field in agentTraceChangedFields(trace)" :key="field.key" class="mt-2px text-13px">
                <span class="text-[var(--n-text-color-3)]">{{ $t(AGENT_TRACE_FIELD_LABEL[field.key]) }}：</span>
                <span
                  class="inline-block max-w-480px truncate align-middle font-mono"
                  :title="formatAgentTraceValue(field.key, field.from)"
                >
                  {{ formatAgentTraceValue(field.key, field.from) }}
                </span>
                <span class="mx-4px">→</span>
                <span
                  class="inline-block max-w-480px truncate align-middle font-mono"
                  :title="formatAgentTraceValue(field.key, field.to)"
                >
                  {{ formatAgentTraceValue(field.key, field.to) }}
                </span>
              </div>
            </template>
            <div v-else class="mt-2px text-12px text-gray-400">
              {{ $t('page.aiplatform.agentConfig.traces.noVisibleChange') }}
            </div>
            <div class="mt-4px flex items-center justify-between">
              <span class="text-12px text-[var(--n-text-color-3)]">{{ trace.operatorName }}</span>
              <NButton v-if="canUpdate" size="tiny" quaternary type="warning" @click="handleRollback(trace)">
                {{ $t('page.aiplatform.agentConfig.traces.rollback') }}
              </NButton>
            </div>
          </NTimelineItem>
        </NTimeline>
      </div>
      <div v-else class="flex-center min-h-120px text-14px text-gray-400">
        {{ $t('page.aiplatform.agentConfig.traces.empty') }}
      </div>
    </NCard>
  </div>
</template>
