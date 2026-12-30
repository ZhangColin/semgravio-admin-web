<script setup lang="ts">
/**
 * 模型配置候选编排留痕面板（#111；#146 移入详情页「编排留痕」签）。
 *
 * GET /model-configs/{configKey}/candidates/traces，服务端定序最近先，如实时间线渲染：身份轴
 * 前后快照（优先级/供应商账号/实际模型名/启用态），新增痕（old 四件全 null）标「新增」、
 * 删除痕（new 四件全 null）标「删除」；换指向＝旧身份删除痕＋新身份新增痕成对；null 显「（无）」。
 * 读复用 model-config:read（详情页已挂）。
 */
import { onMounted, ref } from 'vue';
import { NSpin, NTag, NTimeline, NTimelineItem } from 'naive-ui';
import { fetchGetAiplatformModelConfigCandidateTraces } from '@/service/api';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';

defineOptions({ name: 'ModelConfigCandidateTracesPanel' });

const props = defineProps<{
  configKey: string;
}>();

const loading = ref(false);
const traces = ref<Api.Aiplatform.ModelConfigCandidateTrace[]>([]);

async function load() {
  loading.value = true;
  const { data, error } = await fetchGetAiplatformModelConfigCandidateTraces(props.configKey);
  loading.value = false;
  if (!error) traces.value = data ?? [];
}

/** 留痕值面四件键（old/new 对的字段名——变化项投影与 label 映射共用）。 */
type CandidateTraceFieldKey = 'priority' | 'providerKey' | 'modelName' | 'enabled';

interface CandidateTraceFieldChange {
  key: CandidateTraceFieldKey;
  from: string | number | boolean | null;
  to: string | number | boolean | null;
}

const TRACE_FIELD_LABEL: Record<CandidateTraceFieldKey, App.I18n.I18nKey> = {
  priority: 'page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.field.priority',
  providerKey: 'page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.field.providerKey',
  modelName: 'page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.field.modelName',
  enabled: 'page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.field.enabled'
};

function changedFields(trace: Api.Aiplatform.ModelConfigCandidateTrace): CandidateTraceFieldChange[] {
  const pairs: CandidateTraceFieldChange[] = [
    { key: 'priority', from: trace.oldPriority, to: trace.newPriority },
    { key: 'providerKey', from: trace.oldProviderKey, to: trace.newProviderKey },
    { key: 'modelName', from: trace.oldModelName, to: trace.newModelName },
    { key: 'enabled', from: trace.oldEnabled, to: trace.newEnabled }
  ];
  return pairs.filter(pair => pair.from !== pair.to);
}

function formatTraceField(value: string | number | boolean | null): string {
  if (value === null) {
    return $t('page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.nullValue');
  }
  if (typeof value === 'boolean') {
    return $t(
      value
        ? 'page.aiplatform.modelConfig.candidatesDrawer.enabledOn'
        : 'page.aiplatform.modelConfig.candidatesDrawer.enabledOff'
    );
  }
  return String(value);
}

/** 新增痕＝old 四件全 null；删除痕＝new 四件全 null（身份轴——换指向＝两痕成对）。 */
function isCreateTrace(trace: Api.Aiplatform.ModelConfigCandidateTrace): boolean {
  return trace.oldPriority === null && trace.oldProviderKey === null && trace.oldModelName === null && trace.oldEnabled === null;
}
function isDeleteTrace(trace: Api.Aiplatform.ModelConfigCandidateTrace): boolean {
  return trace.newPriority === null && trace.newProviderKey === null && trace.newModelName === null && trace.newEnabled === null;
}

onMounted(load);
</script>

<template>
  <div class="model-candidate-traces-panel">
    <div v-if="loading" class="flex-center min-h-300px">
      <NSpin />
    </div>
    <div v-else-if="traces.length" class="pt-8px">
      <!-- 服务端倒序（最近先）——身份轴前后快照如实渲染 -->
      <NTimeline size="large">
        <NTimelineItem v-for="trace in traces" :key="trace.id" type="info" :time="formatDateTime(trace.operatedAt)">
          <div class="flex items-center gap-8px">
            <NTag v-if="isCreateTrace(trace)" size="small" type="success">
              {{ $t('page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.createTag') }}
            </NTag>
            <NTag v-else-if="isDeleteTrace(trace)" size="small" type="error">
              {{ $t('page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.deleteTag') }}
            </NTag>
            <span v-for="field in changedFields(trace)" :key="field.key" class="mt-2px text-13px">
              <span class="text-[var(--n-text-color-3)]">{{ $t(TRACE_FIELD_LABEL[field.key]) }}：</span>
              <span class="break-all font-mono">{{ formatTraceField(field.from) }}</span>
              <span class="mx-4px">→</span>
              <span class="break-all font-mono">{{ formatTraceField(field.to) }}</span>
            </span>
          </div>
          <div class="mt-4px text-12px text-[var(--n-text-color-3)]">{{ trace.operatorName }}</div>
        </NTimelineItem>
      </NTimeline>
    </div>
    <div v-else class="flex-center min-h-300px text-14px text-gray-400">
      {{ $t('page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.empty') }}
    </div>
  </div>
</template>
