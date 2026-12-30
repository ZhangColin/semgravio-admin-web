<script setup lang="tsx">
/**
 * 用户详情「名下项目」页签（#137）——`GET /users/{accountId}/projects`（分页 1-based，
 * 含已归档）：行与项目清单新行形状同形（归属人四字段／typeName／statusName／archived／
 * keepRunning／时间），项目名可点击跳转项目详情页 `/aiplatform/project/:projectId`。
 */
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NEmpty, NTag } from 'naive-ui';
import { projectStatusTagColor } from '@/constants/aiplatform';
import { fetchGetAiplatformUserProjects } from '@/service/api';
import { useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';

defineOptions({ name: 'UserProjectsPane' });

const props = defineProps<{
  accountId: string;
}>();

const router = useRouter();
const searchParams = ref<{ page: number; size: number }>({ page: 1, size: 10 });

const { columns, data, loading, mobilePagination, scrollX } = useNaivePaginatedTable({
  api: () => fetchGetAiplatformUserProjects(props.accountId, searchParams.value),
  paginationProps: { pageSizes: [10, 20, 50] },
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
    return { data: [], pageNum: searchParams.value.page, pageSize: searchParams.value.size, total: 0 };
  },
  onPaginationParamsChange: params => {
    searchParams.value.page = params.page ?? 1;
    searchParams.value.size = params.pageSize ?? 10;
  },
  columns: () => [
    {
      key: 'id',
      title: $t('page.aiplatform.project.projectId'),
      align: 'center',
      width: 190,
      render: row => <span class="font-mono">{row.id}</span>
    },
    {
      key: 'name',
      title: $t('page.aiplatform.project.name'),
      align: 'center',
      minWidth: 150,
      render: row => (
        <NButton
          text
          type="primary"
          class="user-project-link"
          onClick={() => router.push(`/aiplatform/project/${row.id}`)}
        >
          {row.name}
        </NButton>
      )
    },
    {
      key: 'ownerDisplayName',
      title: $t('page.aiplatform.project.owner'),
      align: 'center',
      width: 110,
      render: row => row.ownerDisplayName ?? row.ownerKindName ?? '—'
    },
    {
      key: 'type',
      title: $t('page.aiplatform.project.type'),
      align: 'center',
      width: 80,
      render: row => row.typeName
    },
    {
      key: 'status',
      title: $t('page.aiplatform.project.status'),
      align: 'center',
      width: 100,
      render: row => (
        <NTag type={projectStatusTagColor[row.status] ?? 'default'} size="small">
          {row.statusName}
        </NTag>
      )
    },
    {
      key: 'archived',
      title: $t('page.aiplatform.project.archived'),
      align: 'center',
      width: 80,
      render: row =>
        row.archived ? $t('page.aiplatform.project.archivedYes') : $t('page.aiplatform.project.archivedNo')
    },
    {
      key: 'keepRunning',
      title: $t('page.aiplatform.project.keepRunning.column'),
      align: 'center',
      width: 100,
      render: row =>
        row.keepRunning ? (
          <NTag type="success" size="small">
            {$t('page.aiplatform.project.keepRunning.label')}
          </NTag>
        ) : (
          <span class="text-#999">{$t('page.aiplatform.project.keepRunning.placeholder')}</span>
        )
    },
    {
      key: 'createdAt',
      title: $t('page.aiplatform.project.createdAt'),
      align: 'center',
      width: 160,
      render: row => formatDateTime(row.createdAt)
    },
    {
      key: 'updatedAt',
      title: $t('page.aiplatform.project.updatedAt'),
      align: 'center',
      width: 160,
      render: row => formatDateTime(row.updatedAt)
    }
  ]
});

function getRowKey(row: Api.Aiplatform.UserProjectSummary) {
  return row.id;
}
</script>

<template>
  <NDataTable
    class="user-projects-table"
    :columns="columns"
    :data="data"
    size="small"
    :scroll-x="scrollX"
    :loading="loading"
    remote
    :row-key="getRowKey"
    :pagination="mobilePagination"
    :bordered="false"
  >
    <template #empty>
      <NEmpty :description="$t('page.aiplatform.user.projects.empty')" />
    </template>
  </NDataTable>
</template>
