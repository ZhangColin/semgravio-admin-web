<script setup lang="ts">
/**
 * 智能体配置面板（#69 初建；#118 原地精简；#127 追平 #122——23 件读面＋8 件全量 PUT＋20 件留痕）。
 *
 * 读面 23 件全量呈现：生效值两件（systemPrompt/modelConfigKey）＋覆盖标记 tag（已覆盖/枚举默认）＋
 * 枚举默认预览（defaultSystemPrompt 弹层/defaultModelConfigKey 内联）＋增强工具开关两件存储态
 * （webSearchEnabled/fetchUrlEnabled）＋内容安全审核开关（safetyCheckEnabled，缺省开，显式关即「已覆盖」
 * 可清空回落默认开）＋生成上限三件（roundsLimit/durationLimitMinutes/promptTokensLimit 生效值、
 * 覆盖标记、代码缺省预览）＋写者两肢与 updatedAt（无覆盖行标记 false、写者与时刻 null）。
 *
 * PUT 8 件全量终态语义：表单初始化拉齐 23 件，保存回传恰好 8 件（未修改的安全开关与上限携带当前值，
 * 未覆盖且等于默认的字段传 null 防误写覆盖，0 显式保留为 0、空输入传 null；小数在输入层拦截）；
 * 「清空覆盖」为字段级显式按钮（将对应覆盖置 null、其余七件保持已保存态发 8 件全量 PUT 回落默认）。
 * 留痕 20 件只渲染 old≠new 的变化项（null 显「（默认）」、上限 0 显「不限」）；回滚＝确认后 old 八件快照 PUT 写回。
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
import { AGENT_TRACE_FIELD_LABEL, agentTraceChangedFields, formatAgentTraceValue } from './agent-config-trace';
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

type ClearableField =
  | 'systemPrompt'
  | 'modelConfigKey'
  | 'safetyCheckEnabled'
  | 'roundsLimit'
  | 'durationLimitMinutes'
  | 'promptTokensLimit';

type LimitFieldKey = 'roundsLimit' | 'durationLimitMinutes' | 'promptTokensLimit';
type LimitOverriddenKey =
  | 'roundsLimitOverridden'
  | 'durationLimitMinutesOverridden'
  | 'promptTokensLimitOverridden';
type LimitDefaultKey = 'defaultRoundsLimit' | 'defaultDurationLimitMinutes' | 'defaultPromptTokensLimit';

const limitFields: {
  key: LimitFieldKey;
  overriddenKey: LimitOverriddenKey;
  defaultKey: LimitDefaultKey;
  labelKey: App.I18n.I18nKey;
}[] = [
  {
    key: 'roundsLimit',
    overriddenKey: 'roundsLimitOverridden',
    defaultKey: 'defaultRoundsLimit',
    labelKey: 'page.aiplatform.agentConfig.field.roundsLimit'
  },
  {
    key: 'durationLimitMinutes',
    overriddenKey: 'durationLimitMinutesOverridden',
    defaultKey: 'defaultDurationLimitMinutes',
    labelKey: 'page.aiplatform.agentConfig.field.durationLimitMinutes'
  },
  {
    key: 'promptTokensLimit',
    overriddenKey: 'promptTokensLimitOverridden',
    defaultKey: 'defaultPromptTokensLimit',
    labelKey: 'page.aiplatform.agentConfig.field.promptTokensLimit'
  }
];

const CLEAR_FIELD_LABEL: Record<ClearableField, App.I18n.I18nKey> = {
  systemPrompt: 'page.aiplatform.agentConfig.field.systemPrompt',
  modelConfigKey: 'page.aiplatform.agentConfig.field.modelConfigKey',
  safetyCheckEnabled: 'page.aiplatform.agentConfig.field.safetyCheck',
  roundsLimit: 'page.aiplatform.agentConfig.field.roundsLimit',
  durationLimitMinutes: 'page.aiplatform.agentConfig.field.durationLimitMinutes',
  promptTokensLimit: 'page.aiplatform.agentConfig.field.promptTokensLimit'
};

const loading = ref(false);
const saving = ref(false);
const clearingField = ref<ClearableField | null>(null);
const config = ref<Api.Aiplatform.AgentConfig | null>(null);
const traces = ref<Api.Aiplatform.AgentConfigTrace[]>([]);

/** 编辑态（初始化从 GET 23 件读面拉齐；保存时按 8 件全量 PUT 提交；上限以数字串编辑以区分空与 0）。 */
const form = reactive<{
  systemPrompt: string;
  modelConfigKey: string | null;
  webSearchEnabled: boolean;
  fetchUrlEnabled: boolean;
  safetyCheckEnabled: boolean;
  roundsLimit: string;
  durationLimitMinutes: string;
  promptTokensLimit: string;
}>({
  systemPrompt: '',
  modelConfigKey: null,
  webSearchEnabled: true,
  fetchUrlEnabled: true,
  safetyCheckEnabled: true,
  roundsLimit: '0',
  durationLimitMinutes: '180',
  promptTokensLimit: '500000000'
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

/** 进入即并行拉 23 件读面＋20 件留痕；成功拉齐编辑态（失败走 onError 透传，卡面留空态）。 */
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
    form.safetyCheckEnabled = configRes.data.safetyCheckEnabled;
    form.roundsLimit = String(configRes.data.roundsLimit);
    form.durationLimitMinutes = String(configRes.data.durationLimitMinutes);
    form.promptTokensLimit = String(configRes.data.promptTokensLimit);
  }
  if (!tracesRes.error) traces.value = tracesRes.data ?? [];
  loading.value = false;
}

/** 上限输入层拦截：仅非负整数（小数/负号/字母在输入层即拒，不进入表单值）。 */
function isLimitInput(value: string) {
  return /^\d*$/.test(value);
}

/** 上限归一：空输入＝null；未覆盖且等于代码缺省＝null；其余显式保留（0 显式保留为 0）。 */
function parseLimit(raw: string, defaultLimit: number, overridden: boolean): number | null {
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  if (!overridden && parsed === defaultLimit) return null;
  return parsed;
}

/**
 * 保存命令体＝8 件全量终态：未覆盖且未编辑偏离默认值的字段传 null（避免误将枚举默认原文写成覆盖）；
 * 空串/纯空白归一为 null（回落默认）；安全开关与两增强工具开关随表单存储态全量回传（不误翻）；
 * 三上限 0 显式保留为 0、空输入传 null。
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
    fetchUrlEnabled: form.fetchUrlEnabled,
    safetyCheckEnabled: form.safetyCheckEnabled,
    roundsLimit: parseLimit(form.roundsLimit, current.defaultRoundsLimit, current.roundsLimitOverridden),
    durationLimitMinutes: parseLimit(
      form.durationLimitMinutes,
      current.defaultDurationLimitMinutes,
      current.durationLimitMinutesOverridden
    ),
    promptTokensLimit: parseLimit(
      form.promptTokensLimit,
      current.defaultPromptTokensLimit,
      current.promptTokensLimitOverridden
    )
  };
}

/** 基于当前已保存覆盖态构造 8 件命令（显式单字段清空覆盖用——不误提交未保存草稿、不刷回其余七件）。 */
function buildSavedCommand(overrides: Partial<Api.Aiplatform.AgentConfigUpdateCommand>): Api.Aiplatform.AgentConfigUpdateCommand {
  const current = config.value!;
  return {
    systemPrompt: current.systemPromptOverridden ? current.systemPrompt : null,
    modelConfigKey: current.modelConfigKeyOverridden ? current.modelConfigKey : null,
    webSearchEnabled: current.webSearchEnabled,
    fetchUrlEnabled: current.fetchUrlEnabled,
    safetyCheckEnabled: current.safetyCheckEnabled,
    roundsLimit: current.roundsLimitOverridden ? current.roundsLimit : null,
    durationLimitMinutes: current.durationLimitMinutesOverridden ? current.durationLimitMinutes : null,
    promptTokensLimit: current.promptTokensLimitOverridden ? current.promptTokensLimit : null,
    ...overrides
  };
}

/** 保存（8 件全量 PUT）：PUT → toast（座名插值）→ 回读刷新（编辑卡＋留痕一起）。 */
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

/** 显式清空单字段覆盖（回落默认）：以 8 件全量 PUT 将目标字段置 null，其余七件保持已保存态。 */
async function handleClearOverride(field: ClearableField) {
  if (!config.value) return;
  clearingField.value = field;
  const { error: err } = await fetchUpdateAiplatformAgentConfig(props.agentKey, buildSavedCommand({ [field]: null }));
  clearingField.value = null;
  if (!err) {
    window.$message?.success(
      $t('page.aiplatform.agentConfig.edit.clearedOverride', { field: $t(CLEAR_FIELD_LABEL[field]) })
    );
    load();
  }
}

/** 回滚＝把该次变更前 old 八件快照 PUT 写回（一次新变更、将留新痕）→ toast＋双卡刷新。 */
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
  <div class="flex-col-stretch gap-12px">
    <!-- 编辑卡：23 件读面（覆盖标记＋默认预览＋显式清空覆盖＋工具/安全开关存储态＋三上限＋写者与时刻） -->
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

          <!-- 内容安全审核开关（缺省开，可显式关；显式关＝已覆盖，可清空回落默认开） -->
          <div class="flex-col-stretch gap-8px">
            <div class="text-13px font-medium">
              {{ $t('page.aiplatform.agentConfig.edit.safetySection') }}
            </div>
            <div
              data-safety-switch="safetyCheckEnabled"
              class="flex items-center justify-between gap-8px rd-6px bg-#00000006 px-12px py-8px dark:bg-#ffffff08"
            >
              <span class="flex items-center gap-8px">
                <span class="text-13px">{{ $t('page.aiplatform.agentConfig.field.safetyCheck') }}</span>
                <NTag size="small" :type="config.safetyCheckEnabled ? 'default' : 'warning'">
                  {{ $t(config.safetyCheckEnabled ? 'page.aiplatform.agentConfig.edit.defaultTag' : 'page.aiplatform.agentConfig.edit.overridden') }}
                </NTag>
                <NButton
                  v-if="!config.safetyCheckEnabled && canUpdate"
                  data-clear-override="safetyCheckEnabled"
                  size="tiny"
                  quaternary
                  type="warning"
                  :loading="clearingField === 'safetyCheckEnabled'"
                  :disabled="saving || clearingField !== null"
                  @click="handleClearOverride('safetyCheckEnabled')"
                >
                  {{ $t('page.aiplatform.agentConfig.edit.clearOverride') }}
                </NButton>
              </span>
              <NSwitch v-model:value="form.safetyCheckEnabled" size="small" :disabled="!canUpdate" />
            </div>
            <div class="text-12px text-gray-400">
              {{ $t('page.aiplatform.agentConfig.edit.safetyTip') }}
            </div>
          </div>

          <!-- 生成上限三件（生效值＋覆盖标记＋代码缺省预览；0＝显式不限，空＝清空覆盖走默认） -->
          <div class="flex-col-stretch gap-8px">
            <div class="text-13px font-medium">
              {{ $t('page.aiplatform.agentConfig.edit.limitsSection') }}
            </div>
            <div class="grid grid-cols-1 gap-12px sm:grid-cols-3">
              <div
                v-for="field in limitFields"
                :key="field.key"
                :data-limit-field="field.key"
                class="flex-col-stretch gap-6px"
              >
                <div class="flex items-center gap-6px">
                  <span class="text-13px">{{ $t(field.labelKey) }}</span>
                  <NTag size="small" :type="config[field.overriddenKey] ? 'warning' : 'default'">
                    {{ $t(config[field.overriddenKey] ? 'page.aiplatform.agentConfig.edit.overridden' : 'page.aiplatform.agentConfig.edit.defaultTag') }}
                  </NTag>
                  <NButton
                    v-if="config[field.overriddenKey] && canUpdate"
                    :data-clear-override="field.key"
                    size="tiny"
                    quaternary
                    type="warning"
                    :loading="clearingField === field.key"
                    :disabled="saving || clearingField !== null"
                    @click="handleClearOverride(field.key)"
                  >
                    {{ $t('page.aiplatform.agentConfig.edit.clearOverride') }}
                  </NButton>
                </div>
                <NInput
                  v-model:value="form[field.key]"
                  :data-limit-input="field.key"
                  :allow-input="isLimitInput"
                  :placeholder="$t('page.aiplatform.agentConfig.edit.limitPlaceholder')"
                />
                <div class="text-12px text-gray-400">
                  {{
                    $t('page.aiplatform.agentConfig.edit.fallbackLimit', {
                      value: config[field.defaultKey]
                    })
                  }}
                </div>
              </div>
            </div>
            <div class="text-12px text-gray-400">
              {{ $t('page.aiplatform.agentConfig.edit.limitsTip') }}
            </div>
          </div>

          <!-- 增强工具开关两件存储态（webSearchEnabled/fetchUrlEnabled，随 8 件 PUT 全量保存） -->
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

    <!-- 留痕时间线卡（20 件）：倒序、只渲染变化项、null 显（默认）、上限 0 显不限、8 件快照回滚 -->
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
