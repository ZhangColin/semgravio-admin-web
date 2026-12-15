<script setup lang="ts">
/**
 * 余额告警设置变更留痕抽屉（#124）——GET /provider-accounts/balance-alert-traces，append-only
 * 最近先在服务端定序，如实倒序渲染：kindName 直读作类型标签（按 kind 1=收件邮箱／2=阈值配色）、
 * id 按契约以数字呈现（int64 JSON number，不转字符串）、providerKey 为 null（收件邮箱变更）显「—」、
 * 旧值→新值原文呈现、操作者与时间。
 */
import { ref, watch } from 'vue';
import { NDrawer, NDrawerContent, NSpin, NTag, NTimeline, NTimelineItem } from 'naive-ui';
import { fetchGetAiplatformProviderAccountBalanceAlertTraces } from '@/service/api';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';

defineOptions({ name: 'BalanceAlertTracesDrawer' });

const visible = defineModel<boolean>('visible', { default: false });

const loading = ref(false);
const traces = ref<Api.Aiplatform.ProviderAccountBalanceAlertTrace[]>([]);

async function load() {
  loading.value = true;
  const { data, error } = await fetchGetAiplatformProviderAccountBalanceAlertTraces();
  loading.value = false;
  if (!error) traces.value = data ?? [];
}

defineExpose({ reload: load });

watch(visible, val => {
  if (!val) return;
  traces.value = [];
  load();
});

/** 类型标签配色（文案走 kindName 直读；仅按 kind 1/2 配色，未知码默认色）。 */
function kindTagType(kind: number): 'info' | 'warning' | 'default' {
  if (kind === 1) return 'info';
  if (kind === 2) return 'warning';
  return 'default';
}

/** 值面原文呈现：null/空串显「—」。 */
function formatValue(value: string | null | undefined): string {
  return value === null || value === undefined || value === '' ? '—' : String(value);
}
</script>

<template>
  <NDrawer v-model:show="visible" :width="560">
    <NDrawerContent :title="$t('page.aiplatform.providerAccount.balance.tracesDrawer.title')" closable>
      <div v-if="loading" class="flex-center min-h-300px">
        <NSpin />
      </div>
      <div v-else-if="traces.length" class="pt-8px">
        <NTimeline size="large">
          <NTimelineItem v-for="trace in traces" :key="trace.id" type="info" :time="formatDateTime(trace.createdAt)">
            <div class="flex flex-wrap items-center gap-8px">
              <NTag size="small" :type="kindTagType(trace.kind)">
                {{ trace.kindName }}
              </NTag>
              <span class="balance-trace-id font-mono text-12px text-[var(--n-text-color-3)]">#{{ trace.id }}</span>
              <span class="text-12px text-[var(--n-text-color-3)]">
                {{ $t('page.aiplatform.providerAccount.balance.tracesDrawer.providerKey') }}：
              </span>
              <span class="balance-trace-provider font-mono">{{ trace.providerKey ?? '—' }}</span>
            </div>
            <div class="mt-4px flex flex-wrap items-center gap-4px text-13px">
              <span class="text-[var(--n-text-color-3)]">
                {{ $t('page.aiplatform.providerAccount.balance.tracesDrawer.change') }}：
              </span>
              <span class="balance-trace-old break-all font-mono">{{ formatValue(trace.oldValue) }}</span>
              <span class="mx-4px">→</span>
              <span class="balance-trace-new break-all font-mono">{{ formatValue(trace.newValue) }}</span>
            </div>
            <div class="balance-trace-operator mt-4px text-12px text-[var(--n-text-color-3)]">
              {{ trace.operatorName ?? '—' }}
            </div>
          </NTimelineItem>
        </NTimeline>
      </div>
      <div v-else class="flex-center min-h-300px text-14px text-gray-400">
        {{ $t('page.aiplatform.providerAccount.balance.tracesDrawer.empty') }}
      </div>
    </NDrawerContent>
  </NDrawer>
</template>
