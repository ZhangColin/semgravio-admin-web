<script setup lang="tsx">
/**
 * 按日汇总视图（#121——daily 口，概览位）：窗口内逐日行（日期升序、无场次日期不出现——
 * 用量驱动不伪装 0）。结束方式分桶键＝原值（无 ending 老档归 unknown 桶；未知名原样呈现码）、
 * 值为 long→JSON string；总费用按币种分桶直读（当日无费用＝空对象如实空，不伪装 0）。
 */
import { NCard, NEmpty, NTag } from 'naive-ui';
import type { DataTableColumn } from 'naive-ui';
import { RUN_RECORD_ENDING_RECORD } from '@/constants/aiplatform';
import { $t } from '@/locales';
import { formatCostAmount, formatCount } from '@/utils/common';
import { formatDurationCompact, runRecordLabel } from '../shared';

defineOptions({ name: 'AiplatformRunRecordsDailyCard' });

defineProps<{
  data: Api.Aiplatform.RunRecordsDailySummary | null;
  loading: boolean;
}>();

function endingLabel(code: string): string {
  return runRecordLabel(RUN_RECORD_ENDING_RECORD, code);
}

function getRowKey(row: Api.Aiplatform.RunRecordsDaySummary) {
  return row.date;
}

const columns = (): DataTableColumn<Api.Aiplatform.RunRecordsDaySummary>[] => [
  {
    key: 'date',
    title: $t('page.aiplatform.runRecords.daily.date'),
    align: 'center',
    width: 130,
    render: (row: Api.Aiplatform.RunRecordsDaySummary) => <span class="font-mono">{row.date}</span>
  },
  {
    key: 'runs',
    title: $t('page.aiplatform.runRecords.daily.runs'),
    align: 'right',
    width: 100,
    render: (row: Api.Aiplatform.RunRecordsDaySummary) => <span class="font-mono">{formatCount(row.runs)}</span>
  },
  {
    key: 'byEnding',
    title: $t('page.aiplatform.runRecords.daily.byEnding'),
    align: 'left',
    minWidth: 260,
    render: (row: Api.Aiplatform.RunRecordsDaySummary) => (
      <div class="flex flex-wrap gap-6px">
        {Object.entries(row.byEnding ?? {}).map(([code, n]) => (
          <NTag key={code} size="small" bordered={false} type={code === 'natural' ? 'success' : code === 'unknown' ? 'default' : 'warning'}>
            {endingLabel(code)} ×{formatCount(n)}
          </NTag>
        ))}
      </div>
    )
  },
  {
    key: 'durationMs',
    title: $t('page.aiplatform.runRecords.daily.duration'),
    align: 'right',
    width: 120,
    render: (row: Api.Aiplatform.RunRecordsDaySummary) => <span class="font-mono">{formatDurationCompact(row.durationMs)}</span>
  },
  {
    key: 'cost',
    title: $t('page.aiplatform.runRecords.daily.cost'),
    align: 'left',
    minWidth: 160,
    render: (row: Api.Aiplatform.RunRecordsDaySummary) => {
      const entries = Object.entries(row.cost ?? {});
      if (entries.length === 0) return <span class="text-#999">-</span>;
      return (
        <div class="flex flex-wrap gap-6px">
          {entries.map(([currency, amount]) => (
            <NTag key={currency} size="small" bordered={false} type="info">
              {currency} <span class="ml-4px font-mono">{formatCostAmount(amount)}</span>
            </NTag>
          ))}
        </div>
      );
    }
  }
];
</script>

<template>
  <NCard :title="$t('page.aiplatform.runRecords.daily.title')" :bordered="false" size="small" class="card-wrapper run-daily-card">
    <NSpin :show="loading">
      <NEmpty
        v-if="!data || data.days.length === 0"
        size="small"
        :description="$t('page.aiplatform.runRecords.daily.empty')"
      />
      <NDataTable v-else :columns="columns()" :data="data.days" size="small" :bordered="false" :row-key="getRowKey" />
    </NSpin>
  </NCard>
</template>
