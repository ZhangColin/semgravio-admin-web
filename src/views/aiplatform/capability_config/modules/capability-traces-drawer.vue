<script setup lang="ts">
/**
 * 能力配置编排留痕抽屉（#125）——GET /capability-configs/{capabilityKey}/traces，服务端定序
 * 最近先，如实时间线渲染：条目**只渲染变化项**（优先级／账号键／启停三字段 old→new 过滤），
 * 新增痕（old 三件全 null）标「新增」、删除痕（new 三件全 null）标「删除」；null 值显「—」、
 * boolean 显启用/停用、操作者与时间随行。读面与留痕均无 apiKey 明文。
 */
import { NDrawer, NDrawerContent, NSpin, NTag, NTimeline, NTimelineItem } from 'naive-ui';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';

defineOptions({ name: 'CapabilityTracesDrawer' });

defineProps<{
  /** 留痕主体能力卡（displayName＋capabilityKey）。 */
  capability: Api.Aiplatform.CapabilityConfig | null;
  /** 已载留痕（父页按 capabilityKey 缓存；服务端倒序）。 */
  traces: Api.Aiplatform.CapabilityCandidateTrace[];
  loading: boolean;
}>();

const visible = defineModel<boolean>('visible', { default: false });

/** 留痕值面三件键（old/new 对的字段名——变化项投影与 label 映射共用）。 */
type TraceFieldKey = 'priority' | 'providerKey' | 'enabled';

interface TraceFieldChange {
  key: TraceFieldKey;
  from: string | number | boolean | null;
  to: string | number | boolean | null;
}

const FIELD_LABEL: Record<TraceFieldKey, App.I18n.I18nKey> = {
  priority: 'page.aiplatform.capabilityConfig.tracesDrawer.field.priority',
  providerKey: 'page.aiplatform.capabilityConfig.tracesDrawer.field.providerKey',
  enabled: 'page.aiplatform.capabilityConfig.tracesDrawer.field.enabled'
};

function changedFields(trace: Api.Aiplatform.CapabilityCandidateTrace): TraceFieldChange[] {
  const pairs: TraceFieldChange[] = [
    { key: 'priority', from: trace.oldPriority, to: trace.newPriority },
    { key: 'providerKey', from: trace.oldProviderKey, to: trace.newProviderKey },
    { key: 'enabled', from: trace.oldEnabled, to: trace.newEnabled }
  ];
  return pairs.filter(pair => pair.from !== pair.to);
}

/** 变化值呈现：null＝痕侧缺位显「—」；boolean＝启用/停用；数字/字符串原样。 */
function formatField(value: string | number | boolean | null): string {
  if (value === null) {
    return $t('page.aiplatform.capabilityConfig.tracesDrawer.nullValue');
  }
  if (typeof value === 'boolean') {
    return $t(
      value ? 'page.aiplatform.capabilityConfig.enabledOn' : 'page.aiplatform.capabilityConfig.enabledOff'
    );
  }
  return String(value);
}

/** 新增痕＝old 三件全 null；删除痕＝new 三件全 null。 */
function isCreateTrace(trace: Api.Aiplatform.CapabilityCandidateTrace): boolean {
  return trace.oldPriority === null && trace.oldProviderKey === null && trace.oldEnabled === null;
}
function isDeleteTrace(trace: Api.Aiplatform.CapabilityCandidateTrace): boolean {
  return trace.newPriority === null && trace.newProviderKey === null && trace.newEnabled === null;
}
</script>

<template>
  <NDrawer v-model:show="visible" :width="640">
    <NDrawerContent :title="$t('page.aiplatform.capabilityConfig.tracesDrawer.title')" closable>
      <div
        v-if="capability"
        class="capability-traces-capability pb-8px text-12px text-gray-400"
      >
        {{
          $t('page.aiplatform.capabilityConfig.tracesDrawer.capabilityLine', {
            displayName: capability.displayName,
            capabilityKey: capability.capabilityKey
          })
        }}
      </div>

      <div v-if="loading" class="flex-center min-h-300px">
        <NSpin />
      </div>
      <div v-else-if="traces.length" class="pt-8px">
        <!-- 服务端倒序（最近先）——按变化项过滤渲染（优先级/账号键/启停） -->
        <NTimeline size="large">
          <NTimelineItem
            v-for="trace in traces"
            :key="trace.id"
            type="info"
            :time="formatDateTime(trace.operatedAt)"
          >
            <div class="flex flex-wrap items-center gap-8px">
              <NTag v-if="isCreateTrace(trace)" size="small" type="success">
                {{ $t('page.aiplatform.capabilityConfig.tracesDrawer.createTag') }}
              </NTag>
              <NTag v-else-if="isDeleteTrace(trace)" size="small" type="error">
                {{ $t('page.aiplatform.capabilityConfig.tracesDrawer.deleteTag') }}
              </NTag>
              <span v-for="field in changedFields(trace)" :key="field.key" class="mt-2px text-13px">
                <span class="text-[var(--n-text-color-3)]">{{ $t(FIELD_LABEL[field.key]) }}：</span>
                <span class="break-all font-mono">{{ formatField(field.from) }}</span>
                <span class="mx-4px">→</span>
                <span class="break-all font-mono">{{ formatField(field.to) }}</span>
              </span>
            </div>
            <div class="mt-4px text-12px text-[var(--n-text-color-3)]">
              {{ trace.operatorName ?? '—' }}
            </div>
          </NTimelineItem>
        </NTimeline>
      </div>
      <div v-else class="flex-center min-h-300px text-14px text-gray-400">
        {{ $t('page.aiplatform.capabilityConfig.tracesDrawer.empty') }}
      </div>
    </NDrawerContent>
  </NDrawer>
</template>
