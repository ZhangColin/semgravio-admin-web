<script setup lang="ts">
/** 边缘调用点窄面板（#91；#118 四把含 refinement 删 precheck）：仅模型配置一件；留痕默认收起，写体严格窄化为 {modelConfigKey}。 */
import { computed, onMounted, ref } from 'vue';
import { AGENT_CONFIG_UPDATE_AUTH, edgeKeyLabel } from '@/constants/aiplatform';
import {
  fetchGetAiplatformEdgeModelConfig,
  fetchGetAiplatformEdgeModelTraces,
  fetchUpdateAiplatformEdgeModel
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import { AGENT_TRACE_FIELD_LABEL, agentTraceChangedFields, formatAgentTraceValue } from './agent-config-trace';
import ModelConfigSelect from './model-config-select.vue';

const props = withDefaults(
  defineProps<{
    edgeKey: Api.Aiplatform.EdgeKey;
    modelConfigs: Api.Aiplatform.ModelConfig[];
    configLoading?: boolean;
  }>(),
  { configLoading: false }
);

const { hasAuth } = useAuth();
const canUpdate = computed(() => hasAuth(AGENT_CONFIG_UPDATE_AUTH));

const loading = ref(false);
const saving = ref(false);
const clearing = ref(false);
const config = ref<Api.Aiplatform.EdgeModelConfig | null>(null);
const traces = ref<Api.Aiplatform.AgentConfigTrace[]>([]);
const modelConfigKey = ref<string | null>(null);
const expandedNames = ref<string[]>([]);

const panelTitle = computed(() => config.value?.agentName ?? $t(edgeKeyLabel[props.edgeKey]));

const lastWriteText = computed(() => {
  const current = config.value;
  if (!current) return '';
  if (!current.operatorName && !current.updatedAt) {
    return $t('page.aiplatform.agentConfig.edit.neverConfigured');
  }
  return $t('page.aiplatform.agentConfig.edit.lastWrite', {
    name: current.operatorName ?? '—',
    time: current.updatedAt ? formatDateTime(current.updatedAt) : '—'
  });
});

async function load() {
  loading.value = true;
  const [configRes, tracesRes] = await Promise.all([
    fetchGetAiplatformEdgeModelConfig(props.edgeKey),
    fetchGetAiplatformEdgeModelTraces(props.edgeKey)
  ]);
  if (!configRes.error && configRes.data) {
    config.value = configRes.data;
    modelConfigKey.value = configRes.data.modelConfigKey;
  }
  if (!tracesRes.error) traces.value = tracesRes.data ?? [];
  loading.value = false;
}

async function handleSave() {
  const current = config.value;
  if (!current) return;
  const trimmed = modelConfigKey.value?.trim() ?? '';
  const nextValue =
    trimmed === '' || (!current.modelConfigKeyOverridden && trimmed === current.defaultModelConfigKey) ? null : trimmed;
  saving.value = true;
  const { error } = await fetchUpdateAiplatformEdgeModel(props.edgeKey, { modelConfigKey: nextValue });
  saving.value = false;
  if (!error) {
    window.$message?.success($t('page.aiplatform.agentConfig.edit.saved', { agent: panelTitle.value }));
    load();
  }
}

async function handleClearOverride() {
  if (!config.value) return;
  clearing.value = true;
  const { error } = await fetchUpdateAiplatformEdgeModel(props.edgeKey, { modelConfigKey: null });
  clearing.value = false;
  if (!error) {
    window.$message?.success(
      $t('page.aiplatform.agentConfig.edit.clearedOverride', {
        field: $t('page.aiplatform.agentConfig.field.modelConfigKey')
      })
    );
    load();
  }
}

onMounted(load);
</script>

<template>
  <NCard :data-edge-key="edgeKey" :title="panelTitle" :bordered="false" size="small">
    <template #header-extra>
      <span v-if="config" class="text-12px text-gray-400">
        {{ lastWriteText }}
      </span>
    </template>
    <div v-if="loading" class="flex-center min-h-96px">
      <NSpin />
    </div>
    <template v-else-if="config">
      <NForm label-placement="top" :show-feedback="false">
        <NFormItem>
          <template #label>
            <span class="flex items-center gap-8px">
              {{ $t('page.aiplatform.agentConfig.edit.modelConfigKey') }}
              <NTag size="small" :type="config.modelConfigKeyOverridden ? 'warning' : 'default'">
                {{ $t(config.modelConfigKeyOverridden ? 'page.aiplatform.agentConfig.edit.overridden' : 'page.aiplatform.agentConfig.edit.edgeDefaultTag') }}
              </NTag>
              <NButton
                v-if="config.modelConfigKeyOverridden && canUpdate"
                data-clear-override="modelConfigKey"
                size="tiny"
                quaternary
                type="warning"
                :loading="clearing"
                :disabled="saving"
                @click="handleClearOverride"
              >
                {{ $t('page.aiplatform.agentConfig.edit.clearOverride') }}
              </NButton>
            </span>
          </template>
          <div class="w-full flex-col-stretch gap-4px">
            <ModelConfigSelect v-model:value="modelConfigKey" :configs="modelConfigs" :loading="configLoading" />
            <div class="text-12px text-gray-400">
              {{ $t('page.aiplatform.agentConfig.edit.fallbackModel', { model: config.defaultModelConfigKey }) }}
            </div>
          </div>
        </NFormItem>
      </NForm>
      <div v-if="canUpdate" class="mb-12px mt-12px flex justify-end">
        <NButton type="primary" size="small" :loading="saving" :disabled="clearing" @click="handleSave">
          {{ $t('page.aiplatform.agentConfig.edit.save') }}
        </NButton>
      </div>
      <NCollapse v-model:expanded-names="expandedNames">
        <NCollapseItem :title="$t('page.aiplatform.agentConfig.traces.title')" name="traces">
          <NTimeline v-if="expandedNames.includes('traces') && traces.length" size="large">
            <NTimelineItem v-for="trace in traces" :key="trace.id" type="info" :time="formatDateTime(trace.operatedAt)">
              <template v-if="agentTraceChangedFields(trace).length">
                <div v-for="field in agentTraceChangedFields(trace)" :key="field.key" class="mt-2px text-13px">
                  <span class="text-[var(--n-text-color-3)]">{{ $t(AGENT_TRACE_FIELD_LABEL[field.key]) }}：</span>
                  <span class="font-mono">{{ formatAgentTraceValue(field.key, field.from) }}</span>
                  <span class="mx-4px">→</span>
                  <span class="font-mono">{{ formatAgentTraceValue(field.key, field.to) }}</span>
                </div>
              </template>
              <div v-else class="mt-2px text-12px text-gray-400">
                {{ $t('page.aiplatform.agentConfig.traces.noVisibleChange') }}
              </div>
              <div class="mt-4px text-12px text-[var(--n-text-color-3)]">{{ trace.operatorName }}</div>
            </NTimelineItem>
          </NTimeline>
          <div v-else-if="expandedNames.includes('traces')" class="py-12px text-center text-14px text-gray-400">
            {{ $t('page.aiplatform.agentConfig.traces.empty') }}
          </div>
        </NCollapseItem>
      </NCollapse>
    </template>
  </NCard>
</template>
