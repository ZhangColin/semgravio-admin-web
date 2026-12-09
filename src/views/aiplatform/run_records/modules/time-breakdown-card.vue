<script setup lang="ts">
/**
 * 耗时结构视图（#121——time-breakdown 口，呈现优先级三）：四桶合计与占比＋命令按动作分布
 * ＋完成检查交回次数。占比直读回执 proportions（0–1——合计 0＝空对象不伪装 0），四桶/动作
 * 毫秒合计为 long→JSON string。条形为纯 HTML（DOM 可断言/读屏可达，自带数值文本＝表格孪生）：
 * 一 hue（蓝）、细条、数据端圆角、值在条端外（文字不穿系列色——dataviz 规范）。
 */
import { computed } from 'vue';
import { NCard, NEmpty } from 'naive-ui';
import { RUN_RECORD_ACTION_RECORD, RUN_RECORD_BUCKET_RECORD } from '@/constants/aiplatform';
import { $t } from '@/locales';
import { formatCount } from '@/utils/common';
import { formatDurationCompact, runRecordLabel } from '../shared';

defineOptions({ name: 'AiplatformRunRecordsTimeCard' });

const props = defineProps<{
  data: Api.Aiplatform.RunRecordsTimeBreakdown | null;
  loading: boolean;
}>();

/** 四桶行（proportions 直读；占比缺席（空对象）如实 0%）。 */
const bucketRows = computed(() => {
  const d = props.data;
  if (!d) return [];
  return Object.keys(RUN_RECORD_BUCKET_RECORD).map(key => ({
    key,
    label: runRecordLabel(RUN_RECORD_BUCKET_RECORD, key),
    ms: d[key as 'modelMs' | 'commandMs' | 'toolMs' | 'platformMs'],
    proportion: d.proportions?.[key] ?? 0
  }));
});

/** 命令动作行（毫秒降序——回执已降序，页内稳排兜底）。 */
const actionRows = computed(() => {
  const d = props.data;
  if (!d) return [];
  return Object.entries(d.commandByAction ?? {})
    .map(([key, ms]) => ({ key, label: runRecordLabel(RUN_RECORD_ACTION_RECORD, key), ms: Number(ms) }))
    .sort((a, b) => b.ms - a.ms);
});

const maxActionMs = computed(() => Math.max(1, ...actionRows.value.map(r => r.ms)));
</script>

<template>
  <NCard :title="$t('page.aiplatform.runRecords.time.title')" :bordered="false" size="small" class="card-wrapper run-time-card">
    <NSpin :show="loading">
      <NEmpty v-if="!data" size="small" :description="$t('page.aiplatform.runRecords.time.empty')" />
      <div v-else class="flex-col gap-16px">
        <!-- 元信息：进聚合场数＋四桶合计＋交回次数 -->
        <div class="text-13px text-#666 dark:text-#bbb">
          {{ $t('page.aiplatform.runRecords.time.runs') }}
          <span class="font-mono font-600 text-#333 dark:text-#ddd">{{ formatCount(data.runs) }}</span>
          {{ $t('page.aiplatform.runRecords.time.runsUnit') }}
          <span class="mx-8px">·</span>
          {{ $t('page.aiplatform.runRecords.time.total') }}
          <span class="font-mono font-600 text-#333 dark:text-#ddd">{{ formatDurationCompact(data.totalMs) }}</span>
          <span class="mx-8px">·</span>
          {{ $t('page.aiplatform.runRecords.time.handbacks') }}
          <span class="font-mono font-600 text-#333 dark:text-#ddd">{{ formatCount(data.handbacks) }}</span>
          {{ $t('page.aiplatform.runRecords.time.handbacksUnit') }}
        </div>

        <!-- 四桶条形（占比直读回执 proportions；一 hue 细条＋数据端圆角＋值在条端外） -->
        <div>
          <div class="mb-8px text-13px font-500">{{ $t('page.aiplatform.runRecords.time.buckets') }}</div>
          <div class="flex-col gap-8px">
            <div v-for="row in bucketRows" :key="row.key" class="run-bar-row flex items-center gap-10px">
              <span class="w-64px shrink-0 text-right text-13px">{{ row.label }}</span>
              <div class="h-12px flex-1 overflow-hidden rounded-r-4px bg-transparent">
                <div
                  class="run-bar-fill h-12px rounded-r-4px bg-#257de0 dark:bg-#338ced"
                  :style="{ width: `${Math.max(0, Math.min(1, row.proportion)) * 100}%` }"
                />
              </div>
              <span class="w-150px shrink-0 text-right text-13px">
                <span class="font-mono">{{ formatDurationCompact(row.ms) }}</span>
                <span class="ml-6px text-#999">{{ (row.proportion * 100).toFixed(1) }}%</span>
              </span>
            </div>
          </div>
        </div>

        <!-- 命令动作分布（毫秒降序；空对象＝空态如实呈现） -->
        <div>
          <div class="mb-8px text-13px font-500">{{ $t('page.aiplatform.runRecords.time.commandByAction') }}</div>
          <NEmpty v-if="actionRows.length === 0" size="small" :description="$t('page.aiplatform.runRecords.time.noCommands')" />
          <div v-else class="flex-col gap-8px">
            <div v-for="row in actionRows" :key="row.key" class="run-action-bar-row flex items-center gap-10px">
              <span class="w-64px shrink-0 text-right text-13px">{{ row.label }}</span>
              <div class="h-12px flex-1 overflow-hidden rounded-r-4px bg-transparent">
                <div
                  class="h-12px rounded-r-4px bg-#257de0 dark:bg-#338ced"
                  :style="{ width: `${(row.ms / maxActionMs) * 100}%` }"
                />
              </div>
              <span class="w-150px shrink-0 text-right text-13px font-mono">{{ formatDurationCompact(row.ms) }}</span>
            </div>
          </div>
        </div>
      </div>
    </NSpin>
  </NCard>
</template>
