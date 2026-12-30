<script setup lang="tsx">
/**
 * AI 平台知识观测页「命中留痕」页签（#136 并入，默认首签；#117，BFF #145 镜像 aiplatform #639）。
 *
 * 命中留痕筛选与分页表（`GET /aiplatform/knowledge-retrievals` cartisan `PageResponse`）：
 * 行内 tag 明确区分「已命中」「无命中（真没有）」「已降级（服务挂了）」三态；命中条目呈现
 * 类别／来源项目展示名／标题／片段四件；分页 1-based，行序服务端定死＝检索时间倒序（表格不开排序）。
 * 权限码 `admin:aiplatform:knowledge:read` 由父页 shell 统一门控（无码不挂载本页签＝零请求＋403 提示）。
 */
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEllipsis, NTag } from 'naive-ui';
import { fetchGetAiplatformKnowledgeRetrievals } from '@/service/api';
import { useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import AiplatformKnowledgeSearch from './knowledge-search.vue';

defineOptions({ name: 'KnowledgeRetrievalsPane' });

const router = useRouter();

/* ---- 命中留痕分页表（cartisan PageResponse，1-based，无 sort） ---- */
const searchParams = ref<Api.Aiplatform.KnowledgeRetrievalSearchParams>({ page: 1, size: 10 });

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetAiplatformKnowledgeRetrievals(searchParams.value),
    paginationProps: {
      pageSizes: [10, 20, 50, 100]
    },
    transform: response => {
      const { data: resData, error } = response;
      if (!error && resData) {
        return {
          data: resData.items,
          pageNum: resData.page,
          pageSize: resData.size,
          total: Number(resData.total)
        };
      }
      return {
        data: [],
        pageNum: searchParams.value.page,
        pageSize: searchParams.value.size,
        total: 0
      };
    },
    onPaginationParamsChange: params => {
      searchParams.value.page = params.page ?? 1;
      searchParams.value.size = params.pageSize ?? 10;
    },
    columns: () => [
      {
        key: 'recordedAt',
        title: $t('page.aiplatform.knowledge.table.recordedAt'),
        align: 'center',
        width: 170,
        render: row => formatDateTime(row.recordedAt)
      },
      {
        key: 'projectId',
        title: $t('page.aiplatform.knowledge.table.projectId'),
        align: 'center',
        width: 190,
        render: row => <span class="font-mono">{row.projectId}</span>
      },
      {
        // #143 项目名（按 projectId 回查项目档案现名；缺档 null 如实「-」；非空可点击跳项目详情）
        key: 'projectName',
        title: $t('page.aiplatform.knowledge.table.projectName'),
        align: 'center',
        minWidth: 150,
        ellipsis: { tooltip: true },
        render: row =>
          row.projectName ? (
            <NButton
              text
              type="primary"
              class="knowledge-project-link"
              onClick={() => router.push(`/aiplatform/project/${row.projectId}`)}
            >
              {row.projectName}
            </NButton>
          ) : (
            <span class="text-#999">-</span>
          )
      },
      {
        key: 'id',
        title: $t('page.aiplatform.knowledge.table.id'),
        align: 'center',
        width: 190,
        render: row => <span class="font-mono text-12px text-#666">{row.id}</span>
      },
      {
        key: 'state',
        title: $t('page.aiplatform.knowledge.table.state'),
        align: 'center',
        width: 110,
        render: row => {
          if (row.degraded) {
            return (
              <NTag type="error" size="small">
                {$t('page.aiplatform.knowledge.stateEnum.degraded')}
              </NTag>
            );
          }
          const hits = row.hits ?? [];
          if (hits.length > 0) {
            return (
              <NTag type="success" size="small">
                {$t('page.aiplatform.knowledge.stateEnum.hit')}
              </NTag>
            );
          }
          return (
            <NTag type="default" size="small">
              {$t('page.aiplatform.knowledge.stateEnum.noHits')}
            </NTag>
          );
        }
      },
      {
        key: 'hits',
        title: $t('page.aiplatform.knowledge.table.hits'),
        align: 'left',
        minWidth: 460,
        render: row => {
          const hits = row.hits ?? [];
          if (hits.length === 0) {
            return row.degraded ? (
              <span class="text-12px text-#d03050">{$t('page.aiplatform.knowledge.table.emptyDegraded')}</span>
            ) : (
              <span class="text-12px text-#999">{$t('page.aiplatform.knowledge.table.emptyNoHits')}</span>
            );
          }
          return (
            <div class="flex-col gap-6px py-2px">
              {hits.map((hit, idx) => (
                <div key={`${row.id}-${idx}`} class="rounded-4px bg-#f7f8fa px-8px py-6px dark:bg-white/5">
                  <div class="flex flex-wrap items-center gap-6px">
                    <NTag type="info" size="small">
                      {hit.kind}
                    </NTag>
                    <span class="font-medium">{hit.title || '-'}</span>
                    <span class="text-12px text-#666">
                      {$t('page.aiplatform.knowledge.table.sourceProject')}: {hit.sourceProjectName || '-'}
                    </span>
                  </div>
                  <div class="mt-4px text-12px text-#555 dark:text-#bbb">
                    <NEllipsis lineClamp={3} expandTrigger="click" tooltip={false} class="whitespace-pre-wrap break-words">
                      {hit.chunk || '-'}
                    </NEllipsis>
                  </div>
                </div>
              ))}
            </div>
          );
        }
      }
    ]
  });

function getRowKey(row: Api.Aiplatform.KnowledgeRetrieval) {
  return row.id;
}

/** 接筛选条提交：清空旧筛选、并入新筛选，回到第一页。 */
function handleSearch(filter: Api.Aiplatform.KnowledgeRetrievalFilter) {
  searchParams.value = { page: 1, size: searchParams.value.size, ...filter };
  getDataByPage(1);
}
</script>

<template>
  <div class="flex-col-stretch gap-16px">
    <!-- 命中留痕两维筛选（projectId 精确＋from/to 检索时间闭区间，均可缺省） -->
    <AiplatformKnowledgeSearch @search="handleSearch" />

    <!-- 命中留痕分页表（行序服务端定死＝检索时间倒序，表格不开排序） -->
    <NCard :title="$t('page.aiplatform.knowledge.table.title')" :bordered="false" size="small" class="card-wrapper">
      <template #header-extra>
        <TableHeaderOperation
          v-model:columns="columnChecks"
          :hide-add="true"
          :hide-delete="true"
          :loading="loading"
          @refresh="getData"
        />
      </template>
      <NDataTable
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
    </NCard>
  </div>
</template>
