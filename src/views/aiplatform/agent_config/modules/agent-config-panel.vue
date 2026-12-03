<script setup lang="ts">
/**
 * 智能体配置面板（#69 初建；#118 原地精简——两座＋13 件读面＋4 件全量 PUT＋12 件留痕）。
 *
 * 读面 13 件全量呈现：生效值两件（systemPrompt/modelConfigKey）＋覆盖标记 tag（已覆盖/枚举默认）＋
 * 枚举默认预览（defaultSystemPrompt 弹层/defaultModelConfigKey 内联）＋增强工具开关两件存储态
 * （webSearchEnabled/fetchUrlEnabled）＋写者两肢与 updatedAt（无覆盖行标记 false、写者与时刻 null）。
 *
 * PUT 4 件全量终态语义：表单初始化拉齐 13 件，保存回传恰好 4 件（未修改的未覆盖字段传 null 防误写覆盖）；
 * 「清空覆盖」为字段级显式按钮（将对应覆盖置 null、其余三件保持已保存态发 4 件全量 PUT 回落枚举默认）。
 * 留痕 12 件只渲染 old≠new 的变化项（null 显「（默认）」）；回滚＝确认后 old 四件快照 PUT 写回。
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { AGENT_CONFIG_UPDATE_AUTH, agentKeyLabel } from '@/constants/aiplatform';
import {
  fetchGetAiplatformAgentConfig,
  fetchGetAiplatformAgentConfigTraces,
  fetchUpdateAiplatformAgentConfig
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import ModelConfigSelect from './model-config-select.vue';

defineOptions({ name: 'AgentConfigPanel' });

const props = defineProps<{
  /** 配置座稳定键（两座 main/executor 路径段寻址；签 label 由父页 tab 承载，toast 插值用 agentKeyLabel）。 */
  agentKey: Api.Aiplatform.AgentKey;
  /** 页面级共享模型配置清单（本 panel 不重复拉取）。 */
  modelConfigs: Api.Aiplatform.ModelConfig[];
  configLoading?: boolean;
}>();

const { hasAuth } = useAuth();
const canUpdate = computed(() => hasAuth(AGENT_CONFIG_UPDATE_AUTH));

const loading = ref(false);
const saving = ref(false);
const clearingField = ref<'systemPrompt' | 'modelConfigKey' | null>(null);
const config = ref<Api.Aiplatform.AgentConfig | null>(null);
const traces = ref<Api.Aiplatform.AgentConfigTrace[]>([]);

/** 编辑态（初始化从 GET 13 件读面拉齐；保存时按 4 件全量 PUT 提交）。 */
const form = reactive<{
  systemPrompt: string;
  modelConfigKey: string | null;
  webSearchEnabled: boolean;
  fetchUrlEnabled: boolean;
}>({
  systemPrompt: '',
  modelConfigKey: null,
  webSearchEnabled: true,
  fetchUrlEnabled: true
});

/** 卡片题（读面到手直读 agentName；在途回落端侧映射——签 label 同源）。 */
const panelTitle = computed(() => config.value?.agentName ?? $t(agentKeyLabel[props.agentKey]));

/** 最近写者与时刻展示：有任意一肢呈现「写者 · 时刻」，全 null（无覆盖行）呈「从未配置」。 */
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

/** 进入即并行拉 13 件读面＋12 件留痕；成功拉齐编辑态（失败走 onError 透传，卡面留空态）。 */
async function load() {
  loading.value = true;
  const [configRes, tracesRes] = await Promise.all([
    fetchGetAiplatformAgentConfig(props.agentKey),
    fetchGetAiplatformAgentConfigTraces(props.agentKey)
  ]);
  if (!configRes.error && configRes.data) {
    config.value = configRes.data;
    form.systemPrompt = configRes.data.systemPrompt;
    form.modelConfigKey = configRes.data.modelConfigKey;
    form.webSearchEnabled = configRes.data.webSearchEnabled;
    form.fetchUrlEnabled = configRes.data.fetchUrlEnabled;
  }
  if (!tracesRes.error) traces.value = tracesRes.data ?? [];
  loading.value = false;
}

/**
 * 保存命令体＝4 件全量终态：未覆盖且未编辑偏离默认值的字段传 null（避免误将枚举默认原文写成覆盖）；
 * 空串/纯空白归一为 null（回落枚举默认）；两增强工具开关随表单存储态全量回传。
 */
function buildFormCommand(): Api.Aiplatform.AgentConfigUpdateCommand {
  const current = config.value!;
  const promptTrimmed = form.systemPrompt.trim();
  const systemPrompt =
    promptTrimmed === '' || (!current.systemPromptOverridden && form.systemPrompt === current.defaultSystemPrompt)
      ? null
      : form.systemPrompt;
  const modelTrimmed = form.modelConfigKey?.trim() ?? '';
  const modelConfigKey =
    modelTrimmed === '' || (!current.modelConfigKeyOverridden && modelTrimmed === current.defaultModelConfigKey)
      ? null
      : modelTrimmed;
  return {
    systemPrompt,
    modelConfigKey,
    webSearchEnabled: form.webSearchEnabled,
    fetchUrlEnabled: form.fetchUrlEnabled
  };
}

/** 基于当前已保存覆盖态构造 4 件命令（显式单字段清空覆盖用——不误提交未保存草稿、不刷回其余三件）。 */
function buildSavedCommand(overrides: Partial<Api.Aiplatform.AgentConfigUpdateCommand>): Api.Aiplatform.AgentConfigUpdateCommand {
  const current = config.value!;
  return {
    systemPrompt: current.systemPromptOverridden ? current.systemPrompt : null,
    modelConfigKey: current.modelConfigKeyOverridden ? current.modelConfigKey : null,
    webSearchEnabled: current.webSearchEnabled,
    fetchUrlEnabled: current.fetchUrlEnabled,
    ...overrides
  };
}

/** 保存（4 件全量 PUT）：PUT → toast（座名插值）→ 回读刷新（编辑卡＋留痕一起）。 */
async function handleSave() {
  if (!config.value) return;
  saving.value = true;
  const { error: err } = await fetchUpdateAiplatformAgentConfig(props.agentKey, buildFormCommand());
  saving.value = false;
  if (!err) {
    window.$message?.success($t('page.aiplatform.agentConfig.edit.saved', { agent: panelTitle.value }));
    load();
  }
}

/** 显式清空单字段覆盖（回落枚举默认）：以 4 件全量 PUT 将目标字段置 null，其余三件保持已保存态。 */
async function handleClearOverride(field: 'systemPrompt' | 'modelConfigKey') {
  if (!config.value) return;
  clearingField.value = field;
  const { error: err } = await fetchUpdateAiplatformAgentConfig(props.agentKey, buildSavedCommand({ [field]: null }));
  clearingField.value = null;
  if (!err) {
    const fieldLabel = $t(
      field === 'systemPrompt'
        ? 'page.aiplatform.agentConfig.field.systemPrompt'
        : 'page.aiplatform.agentConfig.field.modelConfigKey'
    );
    window.$message?.success($t('page.aiplatform.agentConfig.edit.clearedOverride', { field: fieldLabel }));
    load();
  }
}

/** 留痕值面四件键（old/new 对的字段名——变化项投影与 label 映射共用）。 */
type TraceFieldKey = 'systemPrompt' | 'modelConfigKey' | 'webSearchEnabled' | 'fetchUrlEnabled';

interface TraceFieldChange {
  key: TraceFieldKey;
  from: string | boolean | null;
  to: string | boolean | null;
}

const FIELD_LABEL: Record<TraceFieldKey, App.I18n.I18nKey> = {
  systemPrompt: 'page.aiplatform.agentConfig.field.systemPrompt',
  modelConfigKey: 'page.aiplatform.agentConfig.field.modelConfigKey',
  webSearchEnabled: 'page.aiplatform.agentConfig.field.webSearch',
  fetchUrlEnabled: 'page.aiplatform.agentConfig.field.fetchUrl'
};

function changedFields(trace: Api.Aiplatform.AgentConfigTrace): TraceFieldChange[] {
  const pairs: TraceFieldChange[] = [
    { key: 'systemPrompt', from: trace.oldSystemPrompt, to: trace.newSystemPrompt },
    { key: 'modelConfigKey', from: trace.oldModelConfigKey, to: trace.newModelConfigKey },
    { key: 'webSearchEnabled', from: trace.oldWebSearchEnabled, to: trace.newWebSearchEnabled },
    { key: 'fetchUrlEnabled', from: trace.oldFetchUrlEnabled, to: trace.newFetchUrlEnabled }
  ];
  return pairs.filter(pair => pair.from !== pair.to);
}

/** 变化值呈现：null＝「（默认）」；布尔＝开/关。 */
function formatFieldValue(value: string | boolean | null): string {
  if (value === null) return $t('page.aiplatform.agentConfig.defaultValue');
  if (typeof value === 'boolean') return $t(value ? 'page.aiplatform.agentConfig.stateOn' : 'page.aiplatform.agentConfig.stateOff');
  return value;
}

/** 回滚＝把该次变更前 old 四件快照 PUT 写回（一次新变更、将留新痕）→ toast＋双卡刷新。 */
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
        fetchUrlEnabled: trace.oldFetchUrlEnabled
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
  <div class="flex-col-stretch gap-12px">
    <!-- 编辑卡：13 件读面（覆盖标记＋默认预览＋显式清空覆盖＋增强工具开关存储态＋写者与时刻） -->
    <NCard :title="panelTitle" :bordered="false" size="small">
      <template #header-extra>
        <span v-if="config" class="text-12px text-gray-400">
          {{ lastWriteText }}
        </span>
      </template>
      <div v-if="loading" class="flex-center min-h-200px">
        <NSpin />
      </div>
      <template v-else-if="config">
        <NForm label-placement="top" :show-feedback="false" class="flex-col-stretch gap-16px">
          <NFormItem>
            <template #label>
              <span class="flex items-center gap-8px">
                {{ $t('page.aiplatform.agentConfig.edit.systemPrompt') }}
                <NTag size="small" :type="config.systemPromptOverridden ? 'warning' : 'default'">
                  {{ $t(config.systemPromptOverridden ? 'page.aiplatform.agentConfig.edit.overridden' : 'page.aiplatform.agentConfig.edit.defaultTag') }}
                </NTag>
                <NButton
                  v-if="config.systemPromptOverridden && canUpdate"
                  data-clear-override="systemPrompt"
                  size="tiny"
                  quaternary
                  type="warning"
                  :loading="clearingField === 'systemPrompt'"
                  :disabled="saving || clearingField !== null"
                  @click="handleClearOverride('systemPrompt')"
                >
                  {{ $t('page.aiplatform.agentConfig.edit.clearOverride') }}
                </NButton>
              </span>
            </template>
            <div class="w-full flex-col-stretch gap-4px">
              <NInput
                v-model:value="form.systemPrompt"
                type="textarea"
                :autosize="{ minRows: 6, maxRows: 14 }"
                :placeholder="$t('page.aiplatform.agentConfig.edit.systemPromptPlaceholder')"
              />
              <div class="flex items-center gap-8px text-12px text-gray-400">
                <span>{{ $t('page.aiplatform.agentConfig.edit.fallbackPrompt') }}</span>
                <NPopover trigger="click">
                  <template #trigger>
                    <span class="cursor-pointer text-primary">
                      {{ $t('page.aiplatform.agentConfig.edit.viewDefault') }}
                    </span>
                  </template>
                  <div class="max-h-360px w-400px overflow-auto whitespace-pre-wrap text-13px leading-relaxed">
                    {{ config.defaultSystemPrompt }}
                  </div>
                </NPopover>
              </div>
            </div>
          </NFormItem>

          <NFormItem>
            <template #label>
              <span class="flex items-center gap-8px">
                {{ $t('page.aiplatform.agentConfig.edit.modelConfigKey') }}
                <NTag size="small" :type="config.modelConfigKeyOverridden ? 'warning' : 'default'">
                  {{ $t(config.modelConfigKeyOverridden ? 'page.aiplatform.agentConfig.edit.overridden' : 'page.aiplatform.agentConfig.edit.defaultTag') }}
                </NTag>
                <NButton
                  v-if="config.modelConfigKeyOverridden && canUpdate"
                  data-clear-override="modelConfigKey"
                  size="tiny"
                  quaternary
                  type="warning"
                  :loading="clearingField === 'modelConfigKey'"
                  :disabled="saving || clearingField !== null"
                  @click="handleClearOverride('modelConfigKey')"
                >
                  {{ $t('page.aiplatform.agentConfig.edit.clearOverride') }}
                </NButton>
              </span>
            </template>
            <div class="w-full flex-col-stretch gap-4px">
              <ModelConfigSelect v-model:value="form.modelConfigKey" :configs="modelConfigs" :loading="configLoading" />
              <div class="text-12px text-gray-400">
                {{ $t('page.aiplatform.agentConfig.edit.fallbackModel', { model: config.defaultModelConfigKey }) }}
              </div>
            </div>
          </NFormItem>

          <!-- 增强工具开关两件存储态（webSearchEnabled/fetchUrlEnabled，随 4 件 PUT 全量保存） -->
          <div class="flex-col-stretch gap-8px">
            <div class="text-13px font-medium">
              {{ $t('page.aiplatform.agentConfig.edit.toolsSection') }}
            </div>
            <div class="grid grid-cols-1 gap-8px sm:grid-cols-2">
              <div
                data-tool-switch="webSearchEnabled"
                class="flex items-center justify-between gap-8px rd-6px bg-#00000006 px-12px py-8px dark:bg-#ffffff08"
              >
                <span class="text-13px">{{ $t('page.aiplatform.agentConfig.field.webSearch') }}</span>
                <NSwitch v-model:value="form.webSearchEnabled" size="small" :disabled="!canUpdate" />
              </div>
              <div
                data-tool-switch="fetchUrlEnabled"
                class="flex items-center justify-between gap-8px rd-6px bg-#00000006 px-12px py-8px dark:bg-#ffffff08"
              >
                <span class="text-13px">{{ $t('page.aiplatform.agentConfig.field.fetchUrl') }}</span>
                <NSwitch v-model:value="form.fetchUrlEnabled" size="small" :disabled="!canUpdate" />
              </div>
            </div>
            <div class="text-12px text-gray-400">
              {{ $t('page.aiplatform.agentConfig.edit.toolsTip') }}
            </div>
          </div>
        </NForm>

        <!-- update 权限码门控保存钮 -->
        <div v-if="canUpdate" class="mt-16px flex justify-end">
          <NButton type="primary" size="small" :loading="saving" :disabled="clearingField !== null" @click="handleSave">
            {{ $t('page.aiplatform.agentConfig.edit.save') }}
          </NButton>
        </div>
      </template>
    </NCard>

    <!-- 留痕时间线卡（12 件）：倒序、只渲染变化项、null 显（默认）、4 件快照回滚 -->
    <NCard :title="$t('page.aiplatform.agentConfig.traces.title')" :bordered="false" size="small">
      <div v-if="loading" class="flex-center min-h-120px">
        <NSpin />
      </div>
      <div v-else-if="traces.length" class="pt-8px">
        <NTimeline size="large">
          <NTimelineItem v-for="trace in traces" :key="trace.id" type="info" :time="formatDateTime(trace.operatedAt)">
            <template v-if="changedFields(trace).length">
              <div v-for="field in changedFields(trace)" :key="field.key" class="mt-2px text-13px">
                <span class="text-[var(--n-text-color-3)]">{{ $t(FIELD_LABEL[field.key]) }}：</span>
                <span class="inline-block max-w-480px truncate align-middle font-mono" :title="formatFieldValue(field.from)">
                  {{ formatFieldValue(field.from) }}
                </span>
                <span class="mx-4px">→</span>
                <span class="inline-block max-w-480px truncate align-middle font-mono" :title="formatFieldValue(field.to)">
                  {{ formatFieldValue(field.to) }}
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
