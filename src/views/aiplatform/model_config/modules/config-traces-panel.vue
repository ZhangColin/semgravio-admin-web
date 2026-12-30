<script setup lang="ts">
/**
 * 模型配置变更留痕面板（#111；#128 增输入模态；#146 移入详情页「变更留痕」签／删除后重建态）。
 *
 * GET /model-configs/{configKey}/traces 时间倒序（服务端定死 operatedAt 倒序＝最近先）：
 * 一次实际变更的前后全量值快照（六件对：所属供应商账号/实际模型名/显示名/启用态/深度思考开关/
 * 输入模态），条目**只渲染变化项**；newDisplayName null＝本次清空回落语义键；输入模态变化以
 * 可读标签串呈现（空数组显「未填」、旧痕 null 显「（无）」）。
 *
 * 创建痕（old 六件全 null）标「创建」、删除痕（new 六件全 null）标「删除」（append-only 跨行
 * 存活——行删后留痕仍可读）；per-trace「回滚」＝ emit 回父页打开预填表单（行在＝编辑预填旧值、
 * 行已删＝创建按旧值预填重建）；创建痕无旧态可回不给回滚。
 */
import { onMounted, ref } from 'vue';
import { NButton, NSpin, NTag, NTimeline, NTimelineItem } from 'naive-ui';
import { modelConfigWriteAuth } from '@/constants/aiplatform';
import { fetchGetAiplatformModelConfigTraces } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';

defineOptions({ name: 'ModelConfigTracesPanel' });

const props = defineProps<{
  /** 留痕主体配置语义键。 */
  configKey: string;
  /** 主体行是否仍在清单现值——回滚行在走 PUT（update 码）、行删走 POST（create 码）。 */
  rowExists: boolean;
}>();

const emit = defineEmits<{
  /** 按该痕旧值打开预填表单（父页收口：行在＝编辑预填、行已删＝创建重建预填）。 */
  rollback: [trace: Api.Aiplatform.ModelConfigTrace];
}>();

const { hasAuth } = useAuth();

const loading = ref(false);
const traces = ref<Api.Aiplatform.ModelConfigTrace[]>([]);

async function load() {
  if (!props.configKey) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformModelConfigTraces(props.configKey);
  loading.value = false;
  if (!error) traces.value = data ?? [];
}

/** 回滚后父页刷新读面时同步回读留痕（写成功两处都要新事实）。 */
defineExpose({ reload: load });

/** 留痕值面六件键（old/new 对的字段名——变化项投影与 label 映射共用）。 */
type TraceFieldKey = 'providerKey' | 'modelName' | 'displayName' | 'enabled' | 'thinkingEnabled' | 'inputModalities';

type TraceFieldValue = string | boolean | string[] | null;

interface TraceFieldChange {
  key: TraceFieldKey;
  from: TraceFieldValue;
  to: TraceFieldValue;
}

/** 变化项 label（i18n key 单点）。 */
const FIELD_LABEL: Record<TraceFieldKey, App.I18n.I18nKey> = {
  providerKey: 'page.aiplatform.modelConfig.tracesDrawer.field.providerKey',
  modelName: 'page.aiplatform.modelConfig.tracesDrawer.field.modelName',
  displayName: 'page.aiplatform.modelConfig.tracesDrawer.field.displayName',
  enabled: 'page.aiplatform.modelConfig.tracesDrawer.field.enabled',
  thinkingEnabled: 'page.aiplatform.modelConfig.tracesDrawer.field.thinkingEnabled',
  inputModalities: 'page.aiplatform.modelConfig.tracesDrawer.field.inputModalities'
};

/** 值面相等判定：数组按元素比较（空数组 [] 与 null 不等——清空/缺位语义不同）。 */
function fieldEquals(a: TraceFieldValue, b: TraceFieldValue): boolean {
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((item, index) => item === b[index]);
  }
  return a === b;
}

function changedFields(trace: Api.Aiplatform.ModelConfigTrace): TraceFieldChange[] {
  const pairs: TraceFieldChange[] = [
    { key: 'providerKey', from: trace.oldProviderKey, to: trace.newProviderKey },
    { key: 'modelName', from: trace.oldModelName, to: trace.newModelName },
    { key: 'displayName', from: trace.oldDisplayName, to: trace.newDisplayName },
    { key: 'enabled', from: trace.oldEnabled, to: trace.newEnabled },
    { key: 'thinkingEnabled', from: trace.oldThinkingEnabled, to: trace.newThinkingEnabled },
    { key: 'inputModalities', from: trace.oldInputModalities, to: trace.newInputModalities }
  ];
  return pairs.filter(pair => !fieldEquals(pair.from, pair.to));
}

/**
 * 变化值呈现：null＝痕侧缺位（创建痕侧/旧痕缺字段显「（无）」）；boolean＝启用/停用；
 * 输入模态数组＝标签串（空数组显「未填」）；字符串原样。
 */
function formatField(value: TraceFieldValue): string {
  if (value === null) {
    return $t('page.aiplatform.modelConfig.tracesDrawer.nullValue');
  }
  if (Array.isArray(value)) {
    return value.length > 0 ? value.join('、') : $t('page.aiplatform.modelConfig.inputModalitiesEmpty');
  }
  if (typeof value === 'boolean') {
    return $t(value ? 'page.aiplatform.modelConfig.enabledOn' : 'page.aiplatform.modelConfig.enabledOff');
  }
  return value;
}

/** 创建痕＝old 六件全 null（行此前不存在）；删除痕＝new 六件全 null（行已不存在）。 */
function isCreateTrace(trace: Api.Aiplatform.ModelConfigTrace): boolean {
  return (
    trace.oldProviderKey === null &&
    trace.oldModelName === null &&
    trace.oldDisplayName === null &&
    trace.oldEnabled === null &&
    trace.oldThinkingEnabled === null &&
    trace.oldInputModalities === null
  );
}
function isDeleteTrace(trace: Api.Aiplatform.ModelConfigTrace): boolean {
  return (
    trace.newProviderKey === null &&
    trace.newModelName === null &&
    trace.newDisplayName === null &&
    trace.newEnabled === null &&
    trace.newThinkingEnabled === null &&
    trace.newInputModalities === null
  );
}

/** 回滚可达＝有旧态可回（非创建痕）——删除痕 old 六件＝删除前终值，回滚＝按旧值重建（父页分流）。 */
function canRollback(trace: Api.Aiplatform.ModelConfigTrace): boolean {
  return !isCreateTrace(trace);
}

onMounted(load);
</script>

<template>
  <div class="model-config-traces-panel">
    <div v-if="loading" class="flex-center min-h-300px">
      <NSpin />
    </div>
    <div v-else-if="traces.length" class="pt-8px">
      <!-- 服务端倒序（最近先）——如实渲染；模型名/键 mono 直读 -->
      <NTimeline size="large">
        <NTimelineItem v-for="trace in traces" :key="trace.id" type="info" :time="formatDateTime(trace.operatedAt)">
          <div class="flex items-center gap-8px">
            <NTag v-if="isCreateTrace(trace)" size="small" type="success">
              {{ $t('page.aiplatform.modelConfig.tracesDrawer.createTag') }}
            </NTag>
            <NTag v-else-if="isDeleteTrace(trace)" size="small" type="error">
              {{ $t('page.aiplatform.modelConfig.tracesDrawer.deleteTag') }}
            </NTag>
            <span v-for="field in changedFields(trace)" :key="field.key" class="mt-2px text-13px">
              <span class="text-[var(--n-text-color-3)]">{{ $t(FIELD_LABEL[field.key]) }}：</span>
              <span class="break-all font-mono" :title="String(field.from)">{{ formatField(field.from) }}</span>
              <span class="mx-4px">→</span>
              <span class="break-all font-mono" :title="String(field.to)">{{ formatField(field.to) }}</span>
            </span>
          </div>
          <div class="mt-4px flex items-center justify-between">
            <span class="text-12px text-[var(--n-text-color-3)]">{{ trace.operatorName }}</span>
            <!-- 回滚按实际写口逐码门控：行在＝PUT/update，行已删＝POST/create；打开预填表单非直接写回 -->
            <NButton
              v-if="canRollback(trace) && hasAuth(rowExists ? modelConfigWriteAuth.update : modelConfigWriteAuth.create)"
              size="tiny"
              quaternary
              type="warning"
              class="model-trace-rollback"
              :title="$t('page.aiplatform.modelConfig.tracesDrawer.rollbackTip')"
              @click="emit('rollback', trace)"
            >
              {{ $t('page.aiplatform.modelConfig.tracesDrawer.rollback') }}
            </NButton>
          </div>
        </NTimelineItem>
      </NTimeline>
    </div>
    <div v-else class="flex-center min-h-300px text-14px text-gray-400">
      {{ $t('page.aiplatform.modelConfig.tracesDrawer.empty') }}
    </div>
  </div>
</template>
