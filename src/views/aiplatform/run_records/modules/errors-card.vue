<script setup lang="tsx">
/**
 * 错误类别视图（#121——errors 口，呈现优先级一）：九类机制码聚合行（总次数/涉及项目数/
 * 恢复次数/白烧时间近似/按项目分布）＋未归类排前文案。类别码跨场次同名同义——中文名＋码
 * 同呈（新类别码无映射时原样呈现码）；`wastedMsApprox` 为白烧时间**近似**（口径见票：
 * 次数×场均一轮耗时合计，高频秒恢复与低频拖时间可分优先级）；按项目分布 tag 点击下钻
 * 逐场列表（projects/{id}——同码同域，抽屉见 project-runs-drawer）。
 * #144：按项目分布行补 projectName 呈现（项目名 + projectId + 次数同 tag；项目档案缺档
 * projectName=null 如实降级只显 projectId）。
 */
import { NButton, NCard, NEmpty, NTag } from 'naive-ui';
import type { DataTableColumn } from 'naive-ui';
import { RUN_RECORD_ERROR_CATEGORY_RECORD } from '@/constants/aiplatform';
import { $t } from '@/locales';
import { formatCount } from '@/utils/common';
import { formatDurationCompact, runRecordLabel } from '../shared';

defineOptions({ name: 'AiplatformRunRecordsErrorsCard' });

defineProps<{
  data: Api.Aiplatform.RunRecordsErrorSummary | null;
  loading: boolean;
}>();

const emit = defineEmits<{
  drill: [projectId: string];
  refresh: [];
}>();

function categoryLabel(code: string): string {
  return runRecordLabel(RUN_RECORD_ERROR_CATEGORY_RECORD, code);
}

function getRowKey(row: Api.Aiplatform.RunRecordsErrorCategoryRow) {
  return row.category;
}

const columns = (): DataTableColumn<Api.Aiplatform.RunRecordsErrorCategoryRow>[] => [
  {
    key: 'category',
    title: $t('page.aiplatform.runRecords.errors.category'),
    align: 'left',
    minWidth: 200,
    render: (row: Api.Aiplatform.RunRecordsErrorCategoryRow) => (
      <span>
        <span class="font-500">{categoryLabel(row.category)}</span>
        <span class="ml-8px font-mono text-12px text-#999">{row.category}</span>
      </span>
    )
  },
  {
    key: 'count',
    title: $t('page.aiplatform.runRecords.errors.count'),
    align: 'right',
    width: 100,
    render: (row: Api.Aiplatform.RunRecordsErrorCategoryRow) => <span class="font-mono">{formatCount(row.count)}</span>
  },
  {
    key: 'projects',
    title: $t('page.aiplatform.runRecords.errors.projects'),
    align: 'right',
    width: 110,
    render: (row: Api.Aiplatform.RunRecordsErrorCategoryRow) => <span class="font-mono">{row.projects}</span>
  },
  {
    key: 'recovered',
    title: $t('page.aiplatform.runRecords.errors.recovered'),
    align: 'right',
    width: 110,
    render: (row: Api.Aiplatform.RunRecordsErrorCategoryRow) => <span class="font-mono">{formatCount(row.recovered)}</span>
  },
  {
    key: 'wastedMsApprox',
    title: $t('page.aiplatform.runRecords.errors.wasted'),
    align: 'right',
    width: 120,
    render: (row: Api.Aiplatform.RunRecordsErrorCategoryRow) => (
      <span class="font-mono">{formatDurationCompact(row.wastedMsApprox)}</span>
    )
  },
  {
    key: 'byProject',
    title: $t('page.aiplatform.runRecords.errors.byProject'),
    align: 'left',
    minWidth: 260,
    render: (row: Api.Aiplatform.RunRecordsErrorCategoryRow) => {
      const parts = row.byProject ?? [];
      if (parts.length === 0) return <span class="text-#999">-</span>;
      return (
        <div class="flex flex-wrap gap-6px">
          {parts.map(p => (
            <span key={p.projectId} class="cursor-pointer" onClick={() => emit('drill', p.projectId)}>
              <NTag class="run-project-tag" size="small" type="info" bordered={false}>
                {p.projectName ? <span class="run-project-name">{p.projectName}</span> : null}
                <span class={p.projectName ? 'ml-4px font-mono text-12px' : 'font-mono'}>{p.projectId}</span>
                <span class="ml-4px">×{formatCount(p.count)}</span>
              </NTag>
            </span>
          ))}
        </div>
      );
    }
  }
];
</script>

<template>
  <NCard :title="$t('page.aiplatform.runRecords.errors.title')" :bordered="false" size="small" class="card-wrapper run-errors-card">
    <template #header-extra>
      <NButton size="small" :loading="loading" @click="emit('refresh')">
        {{ $t('common.refresh') }}
      </NButton>
    </template>
    <NSpin :show="loading">
      <NEmpty
        v-if="!data || data.rows.length === 0"
        size="small"
        :description="$t('page.aiplatform.runRecords.errors.empty')"
      />
      <template v-else>
        <NDataTable :columns="columns()" :data="data.rows" size="small" :bordered="false" :row-key="getRowKey" />
        <div class="mt-12px">
          <div class="mb-8px text-13px font-500">{{ $t('page.aiplatform.runRecords.errors.unclassifiedTitle') }}</div>
          <NEmpty
            v-if="data.unclassifiedTopReasons.length === 0"
            size="small"
            :description="$t('page.aiplatform.runRecords.errors.unclassifiedEmpty')"
          />
          <div v-else class="flex flex-col gap-6px">
            <div
              v-for="(r, i) in data.unclassifiedTopReasons"
              :key="i"
              class="flex items-center gap-8px rounded-4px bg-#f7f8fa px-8px py-6px dark:bg-white/5"
            >
              <NTag size="small" type="warning" :bordered="false">{{ r.tool }}</NTag>
              <span class="flex-1 truncate text-13px" :title="r.reason">{{ r.reason }}</span>
              <span class="font-mono text-12px text-#999">×{{ formatCount(r.count) }}</span>
            </div>
          </div>
        </div>
      </template>
    </NSpin>
  </NCard>
</template>
