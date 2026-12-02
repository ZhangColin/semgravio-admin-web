<script setup lang="ts">
/**
 * 智能体配置面板（#69 初建；#91 主/强档双下拉；#100 executor 提速十件）。
 *
 * systemPrompt 用 NTextarea；modelId/routingStrongModelId 共用档位下拉（页面级清单），
 * 覆盖标记「已覆盖/默认」＋默认预览；清空提交＝清覆盖回落默认。保存全字段回传——
 * webSearch/fetchUrl 两 flag 以 GET 原值透传；失败走 onError 透传 toast、表单保留。
 *
 * #100 提速十件（#432 批次，仅 executor 签渲染编辑区；main/designer 读面带列但隐藏）：
 * 三闸缺省关（null＝关，与工具开关「null＝开」相反）；决策注入三键带覆盖标记＋默认
 * 预览（errorStreak 2–10 / stackCap 1–3 / 禁用键四键封闭集——前端先校验，后端
 * PRJ_081/082/083 锚同域）。**PUT 全量替换**：不带新字段保存会把三闸静默刷回关——
 * 任何座保存都带全 17 字段（非 executor 座以 GET 回显值透传）。
 *
 * #101 路由结构性信号两枚（#454 V58/ADR-0037，同仅 executor 签渲染）：原生 boolean、
 * 缺省 false＝关（null 同向——无方向陷阱）；开＝恢复对应结构性判据参与升档判定（旋钮
 * 照旧生效），关≠不观测；失败重试升档信号不受两开关影响、常开（控件文案带此口径）。
 * 留痕 old/new 四枚恒有值（缺省态恒 false），未动不显。
 *
 * 留痕只渲染 old≠new 的变化项（null 显「（默认）」，禁用键集逗号串原样呈现）；
 * 回滚＝确认后 old 值快照 PUT 写回——decisionHintDisabled 留痕是存储形逗号串，
 * 写回前须 split 转 string[]（勿直接回塞）。
 */
import { computed, onMounted, reactive, ref } from 'vue';
import {
  AGENT_CONFIG_UPDATE_AUTH,
  DECISION_HINT_DISABLED_KEYS,
  agentKeyLabel,
  decisionHintDisabledLabel
} from '@/constants/aiplatform';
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
  /** 配置座稳定键（路径段寻址；签 label 由父页 tab 承载，toast 插值用 agentKeyLabel）。 */
  agentKey: Api.Aiplatform.AgentKey;
  /** 页面级共享配置清单（本 panel 不重复拉取）。 */
  modelConfigs: Api.Aiplatform.ModelConfig[];
  configLoading?: boolean;
}>();

const { hasAuth } = useAuth();

const loading = ref(false);
const saving = ref(false);
const config = ref<Api.Aiplatform.AgentConfig | null>(null);
const traces = ref<Api.Aiplatform.AgentConfigTrace[]>([]);

/**
 * 编辑态（生效值直灌——未覆盖时即默认原文/缺省值，清空提交＝回落）；保存按原样透传
 * （契约收纯空白＝清覆盖）。#100 十件随读面直灌——非 executor 座不渲染编辑区但保存
 * 仍以本态透传（全量替换语义）。
 */
const form = reactive<{
  systemPrompt: string;
  modelId: string | null;
  routingStrongModelId: string | null;
  verificationPresenceGateEnabled: boolean;
  proofOfOutputGateEnabled: boolean;
  finalVerificationGateEnabled: boolean;
  singleSessionGenerationEnabled: boolean;
  parallelSliceMachineEnabled: boolean;
  decisionHintsEnabled: boolean;
  decisionHintErrorStreak: number | null;
  decisionHintStackCap: number | null;
  decisionHintDisabled: string[] | null;
  verifySelfDecisionEnabled: boolean;
  routingFileCountSignalEnabled: boolean;
  routingSizeLabelSignalEnabled: boolean;
}>({
  systemPrompt: '',
  modelId: '',
  routingStrongModelId: '',
  verificationPresenceGateEnabled: false,
  proofOfOutputGateEnabled: false,
  finalVerificationGateEnabled: false,
  singleSessionGenerationEnabled: true,
  parallelSliceMachineEnabled: false,
  decisionHintsEnabled: true,
  decisionHintErrorStreak: null,
  decisionHintStackCap: null,
  decisionHintDisabled: null,
  verifySelfDecisionEnabled: true,
  routingFileCountSignalEnabled: false,
  routingSizeLabelSignalEnabled: false
});

/** 卡片题（读面到手直读 agentName；在途回落端侧映射——签 label 同源）。 */
const panelTitle = computed(() => config.value?.agentName ?? $t(agentKeyLabel[props.agentKey]));

/** 提速十件仅 executor 行消费——编辑区只挂 executor 签（main/designer 读面带列但隐藏）。 */
const isExecutor = computed(() => props.agentKey === 'executor');

/** 决策禁用键多选值域（契约封闭集四键——label i18n 单点映射）。 */
const disabledKeyOptions = computed(() =>
  DECISION_HINT_DISABLED_KEYS.map(key => ({ label: $t(decisionHintDisabledLabel[key]), value: key }))
);

/** 进入即并行拉读面＋留痕；成功直灌编辑态（失败走 onError 透传，卡面留空态）。 */
async function load() {
  loading.value = true;
  const [configRes, tracesRes] = await Promise.all([
    fetchGetAiplatformAgentConfig(props.agentKey),
    fetchGetAiplatformAgentConfigTraces(props.agentKey)
  ]);
  if (!configRes.error && configRes.data) {
    config.value = configRes.data;
    form.systemPrompt = configRes.data.systemPrompt;
    form.modelId = configRes.data.modelId;
    form.routingStrongModelId = configRes.data.routingStrongModelId;
    form.verificationPresenceGateEnabled = configRes.data.verificationPresenceGateEnabled;
    form.proofOfOutputGateEnabled = configRes.data.proofOfOutputGateEnabled;
    form.finalVerificationGateEnabled = configRes.data.finalVerificationGateEnabled;
    form.singleSessionGenerationEnabled = configRes.data.singleSessionGenerationEnabled;
    form.parallelSliceMachineEnabled = configRes.data.parallelSliceMachineEnabled;
    form.decisionHintsEnabled = configRes.data.decisionHintsEnabled;
    form.decisionHintErrorStreak = configRes.data.decisionHintErrorStreak;
    form.decisionHintStackCap = configRes.data.decisionHintStackCap;
    form.decisionHintDisabled = configRes.data.decisionHintDisabled ? [...configRes.data.decisionHintDisabled] : null;
    form.verifySelfDecisionEnabled = configRes.data.verifySelfDecisionEnabled;
    form.routingFileCountSignalEnabled = configRes.data.routingFileCountSignalEnabled;
    form.routingSizeLabelSignalEnabled = configRes.data.routingSizeLabelSignalEnabled;
  }
  if (!tracesRes.error) traces.value = tracesRes.data ?? [];
  loading.value = false;
}

/**
 * 保存命令体＝全字段回传（#100/#101 全量替换陷阱：不带新件保存会把三闸/路由信号静默
 * 刷回关——两 flag 以 GET 回显原值透传的范式扩到全部新字段；非 executor 座 form 即
 * 读面回显值）。
 */
function buildCommand(): Api.Aiplatform.AgentConfigUpdateCommand {
  return {
    systemPrompt: form.systemPrompt,
    modelId: form.modelId,
    webSearchEnabled: config.value!.webSearchEnabled,
    fetchUrlEnabled: config.value!.fetchUrlEnabled,
    routingStrongModelId: form.routingStrongModelId,
    verificationPresenceGateEnabled: form.verificationPresenceGateEnabled,
    proofOfOutputGateEnabled: form.proofOfOutputGateEnabled,
    finalVerificationGateEnabled: form.finalVerificationGateEnabled,
    singleSessionGenerationEnabled: form.singleSessionGenerationEnabled,
    parallelSliceMachineEnabled: form.parallelSliceMachineEnabled,
    decisionHintsEnabled: form.decisionHintsEnabled,
    decisionHintErrorStreak: form.decisionHintErrorStreak,
    decisionHintStackCap: form.decisionHintStackCap,
    decisionHintDisabled: form.decisionHintDisabled?.length ? [...form.decisionHintDisabled] : null,
    verifySelfDecisionEnabled: form.verifySelfDecisionEnabled,
    routingFileCountSignalEnabled: form.routingFileCountSignalEnabled,
    routingSizeLabelSignalEnabled: form.routingSizeLabelSignalEnabled
  };
}

/**
 * 前端校验（与后端 PRJ_081/082/083 同域锚定）：连败阈值 2–10、栈上限 1–3 的整数，
 * 越界拦下不发 PUT（toast 提示）；禁用键集由多选封闭集保证，再兜一次子集校验。
 */
function validateSpeedup(): boolean {
  const streak = form.decisionHintErrorStreak;
  const cap = form.decisionHintStackCap;
  if (streak !== null && (!Number.isInteger(streak) || streak < 2 || streak > 10)) {
    window.$message?.error($t('page.aiplatform.agentConfig.speedup.validationErrorStreak', { default: config.value?.defaultDecisionHintErrorStreak ?? 3 }));
    return false;
  }
  if (cap !== null && (!Number.isInteger(cap) || cap < 1 || cap > 3)) {
    window.$message?.error($t('page.aiplatform.agentConfig.speedup.validationStackCap', { default: config.value?.defaultDecisionHintStackCap ?? 3 }));
    return false;
  }
  if (form.decisionHintDisabled?.some(key => !(DECISION_HINT_DISABLED_KEYS as readonly string[]).includes(key))) {
    window.$message?.error($t('page.aiplatform.agentConfig.speedup.validationDisabledKey'));
    return false;
  }
  return true;
}

/** 保存（全字段回传）：PUT → toast（座名插值）→ 回读刷新（编辑卡＋时间线一起）。 */
async function handleSave() {
  if (isExecutor.value && !validateSpeedup()) return;
  saving.value = true;
  const { error: err } = await fetchUpdateAiplatformAgentConfig(props.agentKey, buildCommand());
  saving.value = false;
  if (!err) {
    window.$message?.success($t('page.aiplatform.agentConfig.edit.saved', { agent: panelTitle.value }));
    load();
  }
}

/** 留痕值面全件键（old/new 对的字段名——变化项投影与 label 映射共用）。 */
type TraceFieldKey =
  | 'systemPrompt'
  | 'modelId'
  | 'routingStrongModelId'
  | 'webSearchEnabled'
  | 'fetchUrlEnabled'
  | 'verificationPresenceGateEnabled'
  | 'proofOfOutputGateEnabled'
  | 'finalVerificationGateEnabled'
  | 'singleSessionGenerationEnabled'
  | 'parallelSliceMachineEnabled'
  | 'decisionHintsEnabled'
  | 'decisionHintErrorStreak'
  | 'decisionHintStackCap'
  | 'decisionHintDisabled'
  | 'verifySelfDecisionEnabled'
  | 'routingFileCountSignalEnabled'
  | 'routingSizeLabelSignalEnabled';

interface TraceFieldChange {
  key: TraceFieldKey;
  from: string | boolean | number | null;
  to: string | boolean | number | null;
}

/** 变化项 label（i18n key 单点——编辑卡两字段与时间线共用同款键）。 */
const FIELD_LABEL: Record<TraceFieldKey, App.I18n.I18nKey> = {
  systemPrompt: 'page.aiplatform.agentConfig.field.systemPrompt',
  modelId: 'page.aiplatform.agentConfig.field.modelId',
  routingStrongModelId: 'page.aiplatform.agentConfig.field.routingStrongModelId',
  webSearchEnabled: 'page.aiplatform.agentConfig.field.webSearch',
  fetchUrlEnabled: 'page.aiplatform.agentConfig.field.fetchUrl',
  verificationPresenceGateEnabled: 'page.aiplatform.agentConfig.field.verificationPresenceGate',
  proofOfOutputGateEnabled: 'page.aiplatform.agentConfig.field.proofOfOutputGate',
  finalVerificationGateEnabled: 'page.aiplatform.agentConfig.field.finalVerificationGate',
  singleSessionGenerationEnabled: 'page.aiplatform.agentConfig.field.singleSessionGeneration',
  parallelSliceMachineEnabled: 'page.aiplatform.agentConfig.field.parallelSliceMachine',
  decisionHintsEnabled: 'page.aiplatform.agentConfig.field.decisionHints',
  decisionHintErrorStreak: 'page.aiplatform.agentConfig.field.decisionHintErrorStreak',
  decisionHintStackCap: 'page.aiplatform.agentConfig.field.decisionHintStackCap',
  decisionHintDisabled: 'page.aiplatform.agentConfig.field.decisionHintDisabled',
  verifySelfDecisionEnabled: 'page.aiplatform.agentConfig.field.verifySelfDecision',
  routingFileCountSignalEnabled: 'page.aiplatform.agentConfig.field.routingFileCountSignal',
  routingSizeLabelSignalEnabled: 'page.aiplatform.agentConfig.field.routingSizeLabelSignal'
};

function changedFields(trace: Api.Aiplatform.AgentConfigTrace): TraceFieldChange[] {
  const pairs: TraceFieldChange[] = [
    { key: 'systemPrompt', from: trace.oldSystemPrompt, to: trace.newSystemPrompt },
    { key: 'modelId', from: trace.oldModelId, to: trace.newModelId },
    { key: 'routingStrongModelId', from: trace.oldRoutingStrongModelId, to: trace.newRoutingStrongModelId },
    { key: 'webSearchEnabled', from: trace.oldWebSearchEnabled, to: trace.newWebSearchEnabled },
    { key: 'fetchUrlEnabled', from: trace.oldFetchUrlEnabled, to: trace.newFetchUrlEnabled },
    { key: 'verificationPresenceGateEnabled', from: trace.oldVerificationPresenceGateEnabled, to: trace.newVerificationPresenceGateEnabled },
    { key: 'proofOfOutputGateEnabled', from: trace.oldProofOfOutputGateEnabled, to: trace.newProofOfOutputGateEnabled },
    { key: 'finalVerificationGateEnabled', from: trace.oldFinalVerificationGateEnabled, to: trace.newFinalVerificationGateEnabled },
    { key: 'singleSessionGenerationEnabled', from: trace.oldSingleSessionGenerationEnabled, to: trace.newSingleSessionGenerationEnabled },
    { key: 'parallelSliceMachineEnabled', from: trace.oldParallelSliceMachineEnabled, to: trace.newParallelSliceMachineEnabled },
    { key: 'decisionHintsEnabled', from: trace.oldDecisionHintsEnabled, to: trace.newDecisionHintsEnabled },
    { key: 'decisionHintErrorStreak', from: trace.oldDecisionHintErrorStreak, to: trace.newDecisionHintErrorStreak },
    { key: 'decisionHintStackCap', from: trace.oldDecisionHintStackCap, to: trace.newDecisionHintStackCap },
    { key: 'decisionHintDisabled', from: trace.oldDecisionHintDisabled, to: trace.newDecisionHintDisabled },
    { key: 'verifySelfDecisionEnabled', from: trace.oldVerifySelfDecisionEnabled, to: trace.newVerifySelfDecisionEnabled },
    { key: 'routingFileCountSignalEnabled', from: trace.oldRoutingFileCountSignalEnabled, to: trace.newRoutingFileCountSignalEnabled },
    { key: 'routingSizeLabelSignalEnabled', from: trace.oldRoutingSizeLabelSignalEnabled, to: trace.newRoutingSizeLabelSignalEnabled }
  ];
  return pairs.filter(pair => pair.from !== pair.to);
}

/** 变化值呈现：null＝「（默认）」；布尔＝开/关；禁用键集逗号串原样呈现。 */
function formatFieldValue(value: string | boolean | number | null): string {
  if (value === null) return $t('page.aiplatform.agentConfig.defaultValue');
  if (typeof value === 'boolean') return $t(value ? 'page.aiplatform.agentConfig.stateOn' : 'page.aiplatform.agentConfig.stateOff');
  return String(value);
}

/**
 * 留痕禁用集存储形 → 写面 string[] 转换：null/空串/全空 token＝全启用（null）——
 * 契约只承诺 null＝全启用，空串兜底防 split 出封闭集外非法 token（回滚触发 PRJ_083）。
 */
function disabledKeysFromStorage(raw: string | null): string[] | null {
  if (!raw) return null;
  const keys = raw.split(',').filter(Boolean);
  return keys.length ? keys : null;
}

/**
 * 回滚＝把该次变更前 old 值快照 PUT 写回（一次新变更、将留新痕）→ toast＋双卡刷新。
 * decisionHintDisabled 留痕是存储形逗号串——写回前 split 转 string[]（勿直接回塞）。
 */
function handleRollback(trace: Api.Aiplatform.AgentConfigTrace) {
  window.$dialog?.warning({
    title: $t('page.aiplatform.agentConfig.traces.rollbackTitle'),
    content: $t('page.aiplatform.agentConfig.traces.rollbackTip'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error: err } = await fetchUpdateAiplatformAgentConfig(props.agentKey, {
        systemPrompt: trace.oldSystemPrompt,
        modelId: trace.oldModelId,
        webSearchEnabled: trace.oldWebSearchEnabled,
        fetchUrlEnabled: trace.oldFetchUrlEnabled,
        routingStrongModelId: trace.oldRoutingStrongModelId,
        verificationPresenceGateEnabled: trace.oldVerificationPresenceGateEnabled,
        proofOfOutputGateEnabled: trace.oldProofOfOutputGateEnabled,
        finalVerificationGateEnabled: trace.oldFinalVerificationGateEnabled,
        singleSessionGenerationEnabled: trace.oldSingleSessionGenerationEnabled,
        parallelSliceMachineEnabled: trace.oldParallelSliceMachineEnabled,
        decisionHintsEnabled: trace.oldDecisionHintsEnabled,
        decisionHintErrorStreak: trace.oldDecisionHintErrorStreak,
        decisionHintStackCap: trace.oldDecisionHintStackCap,
        decisionHintDisabled: disabledKeysFromStorage(trace.oldDecisionHintDisabled),
        verifySelfDecisionEnabled: trace.oldVerifySelfDecisionEnabled,
        routingFileCountSignalEnabled: trace.oldRoutingFileCountSignalEnabled,
        routingSizeLabelSignalEnabled: trace.oldRoutingSizeLabelSignalEnabled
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
    <!-- 编辑卡：覆盖标记＋默认预览＋清空即回落 -->
    <NCard :title="panelTitle" :bordered="false" size="small">
      <template #header-extra>
        <!-- 最近写者（契约字段直读；从未配置＝null 不渲染） -->
        <span v-if="config?.operatorName" class="text-12px text-gray-400">
          {{ $t('page.aiplatform.agentConfig.edit.lastWrite', { name: config.operatorName, time: formatDateTime(config.updatedAt) }) }}
        </span>
      </template>
      <div v-if="loading" class="flex-center min-h-200px">
        <NSpin />
      </div>
      <template v-else-if="config">
        <NForm label-placement="top" :show-feedback="false" class="flex-col-stretch gap-16px">
          <!-- NFormItem 默认槽容器是 flex row：多子元素会并排错位（textarea 曾被挤塌成一字一行竖条）——输入框＋提示必须包在单一 w-full 容器里上下堆叠 -->
          <NFormItem>
            <template #label>
              <span class="flex items-center gap-8px">
                {{ $t('page.aiplatform.agentConfig.edit.systemPrompt') }}
                <NTag size="small" :type="config.systemPromptOverridden ? 'warning' : 'default'">
                  {{ $t(config.systemPromptOverridden ? 'page.aiplatform.agentConfig.edit.overridden' : 'page.aiplatform.agentConfig.edit.defaultTag') }}
                </NTag>
              </span>
            </template>
            <div class="w-full flex-col-stretch gap-4px">
              <NInput
                v-model:value="form.systemPrompt"
                type="textarea"
                :autosize="{ minRows: 6, maxRows: 14 }"
                :placeholder="$t('page.aiplatform.agentConfig.edit.systemPromptPlaceholder')"
              />
              <!-- 回落提示短句＋「查看默认」弹层看全文（默认提示词很长，不再铺灰字长墙） -->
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
                {{ $t('page.aiplatform.agentConfig.edit.modelId') }}
                <NTag size="small" :type="config.modelIdOverridden ? 'warning' : 'default'">
                  {{ $t(config.modelIdOverridden ? 'page.aiplatform.agentConfig.edit.overridden' : 'page.aiplatform.agentConfig.edit.defaultTag') }}
                </NTag>
              </span>
            </template>
            <div class="w-full flex-col-stretch gap-4px">
              <ModelConfigSelect v-model:value="form.modelId" :configs="modelConfigs" :loading="configLoading" />
              <div class="text-12px text-gray-400">
                {{ $t('page.aiplatform.agentConfig.edit.fallbackModel', { model: config.defaultModelId }) }}
              </div>
            </div>
          </NFormItem>
          <NFormItem>
            <template #label>
              <span class="flex items-center gap-8px">
                {{ $t('page.aiplatform.agentConfig.edit.routingStrongModelId') }}
                <NTag size="small" :type="config.routingStrongModelIdOverridden ? 'warning' : 'default'">
                  {{ $t(config.routingStrongModelIdOverridden ? 'page.aiplatform.agentConfig.edit.overridden' : 'page.aiplatform.agentConfig.edit.defaultTag') }}
                </NTag>
              </span>
            </template>
            <div class="w-full flex-col-stretch gap-4px">
              <ModelConfigSelect v-model:value="form.routingStrongModelId" :configs="modelConfigs" :loading="configLoading" />
              <div class="text-12px text-gray-400">
                {{ $t('page.aiplatform.agentConfig.edit.fallbackModel', { model: config.defaultRoutingStrongModelId }) }}
              </div>
            </div>
          </NFormItem>
          <!--
 #100 提速十件（#432 批次）：仅 executor 签渲染——三闸缺省关（null＝关）、
               决策注入三键带覆盖标记＋默认预览；保存全字段回传（非本座不渲染但值随读面透传） 
-->
          <div v-if="isExecutor" data-speedup-section class="flex-col-stretch gap-12px">
            <NDivider class="!my-8px">
              <span class="text-13px font-medium">{{ $t('page.aiplatform.agentConfig.speedup.sectionTitle') }}</span>
            </NDivider>
            <div class="text-12px text-gray-400">
              {{ $t('page.aiplatform.agentConfig.speedup.sectionTip') }}
            </div>
            <!-- 质量三闸（缺省关——与工具开关「null＝开」方向相反，占位按关呈现） -->
            <div>
              <div class="mb-4px text-13px font-medium">{{ $t('page.aiplatform.agentConfig.speedup.gateTitle') }}</div>
              <div class="grid grid-cols-1 gap-8px sm:grid-cols-3">
                <div class="flex items-center justify-between gap-8px rd-6px bg-#00000006 px-12px py-8px dark:bg-#ffffff08">
                  <span class="text-13px">{{ $t('page.aiplatform.agentConfig.speedup.verificationPresenceGate') }}</span>
                  <NSwitch v-model:value="form.verificationPresenceGateEnabled" size="small" />
                </div>
                <div class="flex items-center justify-between gap-8px rd-6px bg-#00000006 px-12px py-8px dark:bg-#ffffff08">
                  <span class="text-13px">{{ $t('page.aiplatform.agentConfig.speedup.proofOfOutputGate') }}</span>
                  <NSwitch v-model:value="form.proofOfOutputGateEnabled" size="small" />
                </div>
                <div class="flex items-center justify-between gap-8px rd-6px bg-#00000006 px-12px py-8px dark:bg-#ffffff08">
                  <span class="text-13px">{{ $t('page.aiplatform.agentConfig.speedup.finalVerificationGate') }}</span>
                  <NSwitch v-model:value="form.finalVerificationGateEnabled" size="small" />
                </div>
              </div>
            </div>
            <!-- 生成模式 -->
            <div>
              <div class="mb-4px text-13px font-medium">{{ $t('page.aiplatform.agentConfig.speedup.generationTitle') }}</div>
              <div class="grid grid-cols-1 gap-8px sm:grid-cols-3">
                <div class="flex items-center justify-between gap-8px rd-6px bg-#00000006 px-12px py-8px dark:bg-#ffffff08">
                  <span class="text-13px">{{ $t('page.aiplatform.agentConfig.speedup.singleSessionGeneration') }}</span>
                  <NSwitch v-model:value="form.singleSessionGenerationEnabled" size="small" />
                </div>
                <div class="flex items-center justify-between gap-8px rd-6px bg-#00000006 px-12px py-8px dark:bg-#ffffff08">
                  <span class="text-13px">{{ $t('page.aiplatform.agentConfig.speedup.parallelSliceMachine') }}</span>
                  <NSwitch v-model:value="form.parallelSliceMachineEnabled" size="small" />
                </div>
                <div class="flex items-center justify-between gap-8px rd-6px bg-#00000006 px-12px py-8px dark:bg-#ffffff08">
                  <span class="text-13px">{{ $t('page.aiplatform.agentConfig.speedup.verifySelfDecision') }}</span>
                  <NSwitch v-model:value="form.verifySelfDecisionEnabled" size="small" />
                </div>
              </div>
            </div>
            <!-- 决策注入：总开关＋三键覆盖（覆盖标记＋默认预览同既有形制；校验 2–10 / 1–3 / 封闭集） -->
            <div>
              <div class="mb-4px flex items-center gap-8px text-13px font-medium">
                <span>{{ $t('page.aiplatform.agentConfig.speedup.decisionTitle') }}</span>
                <NSwitch v-model:value="form.decisionHintsEnabled" size="small" />
              </div>
              <div class="grid grid-cols-1 gap-12px sm:grid-cols-3">
                <NFormItem>
                  <template #label>
                    <span class="flex items-center gap-8px">
                      {{ $t('page.aiplatform.agentConfig.speedup.decisionHintErrorStreak') }}
                      <NTag size="small" :type="config.decisionHintErrorStreakOverridden ? 'warning' : 'default'">
                        {{ $t(config.decisionHintErrorStreakOverridden ? 'page.aiplatform.agentConfig.edit.overridden' : 'page.aiplatform.agentConfig.edit.defaultTag') }}
                      </NTag>
                    </span>
                  </template>
                  <div class="w-full flex-col-stretch gap-4px">
                    <!-- 不设 min/max——越界由保存前守卫拦（与后端 PRJ_081 同域，e2e 可确定性触达） -->
                    <NInputNumber
                      v-model:value="form.decisionHintErrorStreak"
                      :precision="0"
                      clearable
                      class="w-full"
                      :placeholder="$t('page.aiplatform.agentConfig.speedup.emptyMeansDefault', { default: config.defaultDecisionHintErrorStreak })"
                    />
                    <div class="text-12px text-gray-400">
                      {{ $t('page.aiplatform.agentConfig.speedup.emptyMeansDefault', { default: config.defaultDecisionHintErrorStreak }) }}（2–10）
                    </div>
                  </div>
                </NFormItem>
                <NFormItem>
                  <template #label>
                    <span class="flex items-center gap-8px">
                      {{ $t('page.aiplatform.agentConfig.speedup.decisionHintStackCap') }}
                      <NTag size="small" :type="config.decisionHintStackCapOverridden ? 'warning' : 'default'">
                        {{ $t(config.decisionHintStackCapOverridden ? 'page.aiplatform.agentConfig.edit.overridden' : 'page.aiplatform.agentConfig.edit.defaultTag') }}
                      </NTag>
                    </span>
                  </template>
                  <div class="w-full flex-col-stretch gap-4px">
                    <!-- 不设 min/max——越界由保存前守卫拦（与后端 PRJ_082 同域，e2e 可确定性触达） -->
                    <NInputNumber
                      v-model:value="form.decisionHintStackCap"
                      :precision="0"
                      clearable
                      class="w-full"
                      :placeholder="$t('page.aiplatform.agentConfig.speedup.emptyMeansDefault', { default: config.defaultDecisionHintStackCap })"
                    />
                    <div class="text-12px text-gray-400">
                      {{ $t('page.aiplatform.agentConfig.speedup.emptyMeansDefault', { default: config.defaultDecisionHintStackCap }) }}（1–3）
                    </div>
                  </div>
                </NFormItem>
                <NFormItem>
                  <template #label>
                    <span class="flex items-center gap-8px">
                      {{ $t('page.aiplatform.agentConfig.speedup.decisionHintDisabled') }}
                      <NTag size="small" :type="config.decisionHintDisabledOverridden ? 'warning' : 'default'">
                        {{ $t(config.decisionHintDisabledOverridden ? 'page.aiplatform.agentConfig.edit.overridden' : 'page.aiplatform.agentConfig.edit.defaultTag') }}
                      </NTag>
                    </span>
                  </template>
                  <div class="w-full flex-col-stretch gap-4px">
                    <NSelect
                      v-model:value="form.decisionHintDisabled"
                      multiple
                      clearable
                      :options="disabledKeyOptions"
                      :placeholder="$t('page.aiplatform.agentConfig.speedup.decisionHintDisabledAll')"
                    />
                    <div class="text-12px text-gray-400">
                      {{ $t('page.aiplatform.agentConfig.speedup.decisionHintDisabledAll') }}
                    </div>
                  </div>
                </NFormItem>
              </div>
            </div>
          </div>
          <!--
 #101 路由结构性信号两枚（#454 V58/ADR-0037）：同仅 executor 签渲染——原生 boolean、
               缺省关（null 同向）；开＝恢复对应结构性判据参与升档判定（旋钮照旧生效——开关
               只控判据参与、不控旋钮取值）、关≠不观测；两控件文案均带「失败重试升档信号
               不受此开关影响、常开」口径 
-->
          <div v-if="isExecutor" data-routing-signal-section class="flex-col-stretch gap-12px">
            <NDivider class="!my-8px">
              <span class="text-13px font-medium">{{ $t('page.aiplatform.agentConfig.routingSignal.sectionTitle') }}</span>
            </NDivider>
            <div class="text-12px text-gray-400">
              {{ $t('page.aiplatform.agentConfig.routingSignal.sectionTip') }}
            </div>
            <div class="grid grid-cols-1 gap-8px lg:grid-cols-2">
              <div class="flex-col-stretch gap-4px rd-6px bg-#00000006 px-12px py-8px dark:bg-#ffffff08">
                <div class="flex items-center justify-between gap-8px">
                  <span class="text-13px">{{ $t('page.aiplatform.agentConfig.routingSignal.fileCount') }}</span>
                  <NSwitch v-model:value="form.routingFileCountSignalEnabled" size="small" />
                </div>
                <div class="text-12px leading-relaxed text-gray-400">
                  {{ $t('page.aiplatform.agentConfig.routingSignal.fileCountTip') }}
                </div>
              </div>
              <div class="flex-col-stretch gap-4px rd-6px bg-#00000006 px-12px py-8px dark:bg-#ffffff08">
                <div class="flex items-center justify-between gap-8px">
                  <span class="text-13px">{{ $t('page.aiplatform.agentConfig.routingSignal.sizeLabel') }}</span>
                  <NSwitch v-model:value="form.routingSizeLabelSignalEnabled" size="small" />
                </div>
                <div class="text-12px leading-relaxed text-gray-400">
                  {{ $t('page.aiplatform.agentConfig.routingSignal.sizeLabelTip') }}
                </div>
              </div>
            </div>
          </div>
        </NForm>
        <!-- update 权限码门控保存钮（无码不渲染——六域按钮门控范式） -->
        <div v-if="hasAuth(AGENT_CONFIG_UPDATE_AUTH)" class="mt-16px flex justify-end">
          <NButton type="primary" size="small" :loading="saving" @click="handleSave">
            {{ $t('page.aiplatform.agentConfig.edit.save') }}
          </NButton>
        </div>
      </template>
    </NCard>

    <!-- 留痕时间线卡：倒序、只渲染变化项、null 显（默认）、条目回滚 -->
    <NCard :title="$t('page.aiplatform.agentConfig.traces.title')" :bordered="false" size="small">
      <div v-if="loading" class="flex-center min-h-120px">
        <NSpin />
      </div>
      <div v-else-if="traces.length" class="pt-8px">
        <!-- 服务端倒序（最近先）——如实渲染 -->
        <NTimeline size="large">
          <NTimelineItem v-for="trace in traces" :key="trace.id" type="info" :time="formatDateTime(trace.operatedAt)">
            <div v-for="field in changedFields(trace)" :key="field.key" class="mt-2px text-13px">
              <span class="text-[var(--n-text-color-3)]">{{ $t(FIELD_LABEL[field.key]) }}：</span>
              <!-- 长文本截断悬浮全文（title 直显），null＝（默认） -->
              <span class="inline-block max-w-480px truncate align-middle font-mono" :title="String(field.from)">
                {{ formatFieldValue(field.from) }}
              </span>
              <span class="mx-4px">→</span>
              <span class="inline-block max-w-480px truncate align-middle font-mono" :title="String(field.to)">
                {{ formatFieldValue(field.to) }}
              </span>
            </div>
            <div class="mt-4px flex items-center justify-between">
              <span class="text-12px text-[var(--n-text-color-3)]">{{ trace.operatorName }}</span>
              <!-- 回滚与保存同 PUT 配置写——update 码同门控 -->
              <NButton v-if="hasAuth(AGENT_CONFIG_UPDATE_AUTH)" size="tiny" quaternary type="warning" @click="handleRollback(trace)">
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
