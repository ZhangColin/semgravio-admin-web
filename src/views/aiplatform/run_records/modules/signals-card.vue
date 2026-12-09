<script setup lang="ts">
/**
 * 失控苗头视图（#121——signals 口，呈现优先级二）：三信号触发率——重复提醒＞0 / 最长连错＞3 /
 * 清单单项进行中超 30 分钟。每信号 triggered/runs/rate；**rate null（分母 0）＝'-' 不伪装 0%**
 * （与真 0%——runs>0 且 triggered=0——严格区分）；runs＝可判定场数（老档缺键如实跳过不进分母）。
 */
import { NCard } from 'naive-ui';
import { $t } from '@/locales';
import { formatCount, formatRate } from '@/utils/common';

defineOptions({ name: 'AiplatformRunRecordsSignalsCard' });

defineProps<{
  data: Api.Aiplatform.RunRecordsSignals | null;
  loading: boolean;
}>();

const signalDefs = [
  { key: 'repeatReminders', labelKey: 'page.aiplatform.runRecords.signals.repeatReminders' },
  { key: 'errorStreak', labelKey: 'page.aiplatform.runRecords.signals.errorStreak' },
  { key: 'todoStuck', labelKey: 'page.aiplatform.runRecords.signals.todoStuck' }
] as const;
</script>

<template>
  <NCard :title="$t('page.aiplatform.runRecords.signals.title')" :bordered="false" size="small" class="card-wrapper run-signals-card">
    <NSpin :show="loading">
      <NGrid :x-gap="16" :y-gap="12" cols="1 s:3" responsive="screen">
        <NGi v-for="def in signalDefs" :key="def.key">
          <div class="run-signal-tile flex-col gap-4px rounded-4px bg-#f7f8fa px-14px py-12px dark:bg-white/5">
            <span class="text-13px text-#999">{{ $t(def.labelKey) }}</span>
            <span class="text-26px font-600 font-mono">
              {{ formatRate(data ? data[def.key].rate : null) }}
            </span>
            <span class="text-12px text-#666 dark:text-#bbb">
              {{ $t('page.aiplatform.runRecords.signals.triggered') }}
              <span class="font-mono">{{ formatCount(data ? data[def.key].triggered : null) }}</span>
              {{ $t('page.aiplatform.runRecords.signals.runsDivider') }}
              {{ $t('page.aiplatform.runRecords.signals.runs') }}
              <span class="font-mono">{{ formatCount(data ? data[def.key].runs : null) }}</span>
              {{ $t('page.aiplatform.runRecords.signals.runsUnit') }}
            </span>
          </div>
        </NGi>
      </NGrid>
    </NSpin>
  </NCard>
</template>
