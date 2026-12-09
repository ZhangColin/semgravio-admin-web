<script setup lang="ts">
/**
 * 时长费用分位视图（#121——distributions 口，呈现优先级四）：中位数＋90 分位（最近秩法
 * **不取平均**——同类活波动大均值会骗人）；费用按币种各算（原值直读不折算）。
 * 空窗如实：窗口无场＝时长分位 null→'-'、费用空对象→空态（不伪装 0）。
 */
import { NCard, NEmpty } from 'naive-ui';
import { $t } from '@/locales';
import { formatCostAmount, formatCount } from '@/utils/common';
import { formatDurationCompact } from '../shared';

defineOptions({ name: 'AiplatformRunRecordsDistributionsCard' });

defineProps<{
  data: Api.Aiplatform.RunRecordsDistributions | null;
  loading: boolean;
}>();
</script>

<template>
  <NCard :title="$t('page.aiplatform.runRecords.dist.title')" :bordered="false" size="small" class="card-wrapper run-dist-card">
    <NSpin :show="loading">
      <NEmpty v-if="!data" size="small" :description="$t('page.aiplatform.runRecords.dist.empty')" />
      <div v-else class="flex-col gap-12px">
        <NGrid :x-gap="16" :y-gap="12" cols="1 s:3" responsive="screen">
          <NGi>
            <div class="flex-col gap-4px rounded-4px bg-#f7f8fa px-14px py-12px dark:bg-white/5">
              <span class="text-13px text-#999">{{ $t('page.aiplatform.runRecords.dist.runs') }}</span>
              <span class="text-22px font-600 font-mono">{{ formatCount(data.runs) }}</span>
              <span class="text-12px text-#666 dark:text-#bbb">{{ $t('page.aiplatform.runRecords.dist.runsUnit') }}</span>
            </div>
          </NGi>
          <NGi>
            <div class="flex-col gap-4px rounded-4px bg-#f7f8fa px-14px py-12px dark:bg-white/5">
              <span class="text-13px text-#999">{{ $t('page.aiplatform.runRecords.dist.durationMedian') }}</span>
              <span class="text-22px font-600 font-mono">{{ formatDurationCompact(data.durationMs?.medianMs) }}</span>
              <span class="text-12px text-#666 dark:text-#bbb">{{ $t('page.aiplatform.runRecords.dist.medianNote') }}</span>
            </div>
          </NGi>
          <NGi>
            <div class="flex-col gap-4px rounded-4px bg-#f7f8fa px-14px py-12px dark:bg-white/5">
              <span class="text-13px text-#999">{{ $t('page.aiplatform.runRecords.dist.durationP90') }}</span>
              <span class="text-22px font-600 font-mono">{{ formatDurationCompact(data.durationMs?.p90Ms) }}</span>
              <span class="text-12px text-#666 dark:text-#bbb">{{ $t('page.aiplatform.runRecords.dist.p90Note') }}</span>
            </div>
          </NGi>
        </NGrid>

        <!-- 费用分位按币种各算（空对象＝空态不伪装 0） -->
        <div>
          <div class="mb-8px text-13px font-500">{{ $t('page.aiplatform.runRecords.dist.costTitle') }}</div>
          <NEmpty v-if="Object.keys(data.cost).length === 0" size="small" :description="$t('page.aiplatform.runRecords.dist.costEmpty')" />
          <div v-else class="flex flex-wrap gap-12px">
            <div
              v-for="(quantile, currency) in data.cost"
              :key="currency"
              class="flex-col gap-4px min-w-200px rounded-4px bg-#f7f8fa px-14px py-12px dark:bg-white/5"
            >
              <span class="text-13px font-500">{{ currency }}</span>
              <span class="text-16px font-mono">
                {{ $t('page.aiplatform.runRecords.dist.medianShort') }}
                <span class="font-600">{{ formatCostAmount(quantile.median) }}</span>
                <span class="mx-6px">·</span>
                {{ $t('page.aiplatform.runRecords.dist.p90Short') }}
                <span class="font-600">{{ formatCostAmount(quantile.p90) }}</span>
              </span>
              <span class="text-12px text-#666 dark:text-#bbb">
                {{ $t('page.aiplatform.runRecords.dist.costRuns') }}
                <span class="font-mono">{{ formatCount(quantile.runs) }}</span>
                {{ $t('page.aiplatform.runRecords.dist.runsUnit') }}
              </span>
            </div>
          </div>
        </div>
      </div>
    </NSpin>
  </NCard>
</template>
