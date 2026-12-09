<script setup lang="tsx">
/**
 * 按项目逐场下钻抽屉（#121——projects/{projectId} 口，错误类别「按项目分布」点击进入）：
 * 该项目每场生成/迭代的终态记录（kind 5=工作总结 8=失败留账，id 倒序、分页 1-based、
 * provider size 缺省 20 上界 100——本抽屉显式首查 10/页、表格不开排序）。行内 stats＝每场统计载荷原样的摘要
 * （runType/版本戳/时长/调用数/交回/重复提醒＋错误类别 tag＋原始 JSON 查看）；**#677 之前
 * 老档 stats/ending/continued 为 null——如实 '－' 呈现不伪装**。projectId 不解释存在性：
 * 查无＝空清单 200（空态非报错）。
 */
import { ref, watch } from 'vue';
import { NDrawer, NDrawerContent, NEmpty, NPopover, NTag } from 'naive-ui';
import { fetchGetAiplatformProjectRunRecords } from '@/service/api';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
import { RUN_RECORD_ENDING_RECORD, RUN_RECORD_KINDS } from '@/constants/aiplatform';
import { $t } from '@/locales';
import { formatCount, formatDateTime } from '@/utils/common';
import { runRecordLabel, statsFacetsOf } from '../shared';

defineOptions({ name: 'AiplatformProjectRunsDrawer' });

const props = defineProps<{
  projectId: string;
}>();

const visible = defineModel<boolean>('visible', { default: false });

/** 分页查询参数（1-based，初值 size=10；行序服务端定死＝id 倒序，无 sort 参数）。 */
const searchParams = ref({ page: 1, size: 10 });

const { columns, data, getDataByPage, loading, mobilePagination, scrollX } = useNaivePaginatedTable({
  api: () => fetchGetAiplatformProjectRunRecords(props.projectId, searchParams.value),
  immediate: false,
  paginationProps: {
    pageSizes: [10, 20, 50, 100]
  },
  transform: response => defaultTransform(response),
  onPaginationParamsChange: params => {
    searchParams.value.page = params.page ?? 1;
    searchParams.value.size = params.pageSize ?? 10;
  },
  columns: () => [
    {
      key: 'createdAt',
      title: $t('page.aiplatform.runRecords.drawer.createdAt'),
      align: 'center',
      width: 165,
      render: row => formatDateTime(row.createdAt)
    },
    {
      key: 'runId',
      title: $t('page.aiplatform.runRecords.drawer.runId'),
      align: 'center',
      width: 120,
      render: row => <span class="font-mono">{row.runId}</span>
    },
    {
      key: 'kind',
      title: $t('page.aiplatform.runRecords.drawer.kind'),
      align: 'center',
      width: 110,
      render: row => (
        <NTag size="small" bordered={false} type={row.kind === RUN_RECORD_KINDS.failureLedger ? 'warning' : 'info'}>
          {row.kindName}
        </NTag>
      )
    },
    {
      key: 'ending',
      title: $t('page.aiplatform.runRecords.drawer.ending'),
      align: 'center',
      width: 110,
      render: row => {
        if (!row.ending) return <span class="text-#999">-</span>;
        return (
          <NTag size="small" bordered={false} type={row.ending === 'natural' ? 'success' : 'warning'}>
            {runRecordLabel(RUN_RECORD_ENDING_RECORD, row.ending)}
          </NTag>
        );
      }
    },
    {
      key: 'continued',
      title: $t('page.aiplatform.runRecords.drawer.continued'),
      align: 'center',
      width: 100,
      render: row => {
        if (row.continued === null) return <span class="text-#999">-</span>;
        return row.continued ? (
          <NTag size="small" type="success" bordered={false}>
            {$t('page.aiplatform.runRecords.drawer.continuedYes')}
          </NTag>
        ) : (
          <NTag size="small" type="default" bordered={false}>
            {$t('page.aiplatform.runRecords.drawer.continuedNo')}
          </NTag>
        );
      }
    },
    {
      key: 'stats',
      title: $t('page.aiplatform.runRecords.drawer.stats'),
      align: 'left',
      minWidth: 420,
      render: row => {
        if (!row.stats) {
          return <span class="text-12px text-#999">{$t('page.aiplatform.runRecords.drawer.legacyNoStats')}</span>;
        }
        const facets = statsFacetsOf(row.stats);
        return (
          <div class="flex-col gap-6px py-2px">
            <div class="flex flex-wrap items-center gap-x-6px gap-y-2px pr-8px text-12px">
              {facets.runTypeName && (
                <NTag size="small" bordered={false} type="info">
                  {facets.runTypeName}
                </NTag>
              )}
              {facets.platformVersion && <span class="font-mono text-#666 dark:text-#bbb">{facets.platformVersion}</span>}
              <span class="font-mono">{facets.durationText}</span>
              {facets.modelCalls != null && <span class="text-#666 dark:text-#bbb">{$t('page.aiplatform.runRecords.drawer.modelCalls', { n: facets.modelCalls })}</span>}
              {facets.handbacks != null && <span class="text-#666 dark:text-#bbb">{$t('page.aiplatform.runRecords.drawer.handbacks', { n: formatCount(facets.handbacks) })}</span>}
              {facets.repeatReminders != null && facets.repeatReminders !== '0' && (
                <span class="text-#666 dark:text-#bbb">{$t('page.aiplatform.runRecords.drawer.repeatReminders', { n: formatCount(facets.repeatReminders) })}</span>
              )}
            </div>
            {facets.errorCategories && Object.keys(facets.errorCategories).length > 0 && (
              <div class="flex flex-wrap gap-6px">
                {Object.entries(facets.errorCategories).map(([code, n]) => (
                  <NTag key={code} size="small" bordered={false} type="error">
                    <span class="font-mono">{code}</span>
                    <span class="ml-4px">×{formatCount(n)}</span>
                  </NTag>
                ))}
              </div>
            )}
            <NPopover trigger="click" placement="top">
              {{
                trigger: () => (
                  <button type="button" class="cursor-pointer border-none bg-transparent p-0 text-12px text-#999 underline">
                    {$t('page.aiplatform.runRecords.drawer.rawStats')}
                  </button>
                ),
                default: () => (
                  <pre class="max-h-360px max-w-480px overflow-auto text-12px leading-5">{JSON.stringify(row.stats, null, 2)}</pre>
                )
              }}
            </NPopover>
          </div>
        );
      }
    }
  ]
});

watch(visible, val => {
  if (val) {
    searchParams.value = { page: 1, size: searchParams.value.size };
    getDataByPage(1);
  }
});

function getRowKey(row: Api.Aiplatform.RunRecordRow) {
  return row.runId;
}
</script>

<template>
  <NDrawer v-model:show="visible" :width="920" class="run-project-drawer">
    <NDrawerContent :title="$t('page.aiplatform.runRecords.drawer.title')" closable>
      <div class="mb-12px text-13px text-#666 dark:text-#bbb">
        {{ $t('page.aiplatform.runRecords.drawer.projectId') }}
        <span class="ml-4px font-mono">{{ projectId }}</span>
      </div>
      <NEmpty
        v-if="!loading && data.length === 0"
        size="small"
        :description="$t('page.aiplatform.runRecords.drawer.empty')"
      />
      <NDataTable
        v-else
        :columns="columns"
        :data="data"
        size="small"
        :scroll-x="scrollX"
        :loading="loading"
        remote
        :row-key="getRowKey"
        :pagination="mobilePagination"
        :bordered="false"
      />
    </NDrawerContent>
  </NDrawer>
</template>
