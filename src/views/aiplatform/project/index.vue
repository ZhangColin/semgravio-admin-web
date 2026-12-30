<script setup lang="tsx">
/**
 * AI 平台项目列表页（#58，#56 六域 T2；#138 七维筛选＋详情改独立页）。
 *
 * 列表 NDataTable（flex-height + sm:h-full）+ 筛选平铺七维（status 三档单选／创建区间／项目 id 精确／
 * keepRunning 三态／keyword／ownerAccountId 可搜索选平台用户／containerStatus 六档）；归属人四字段
 * （账号可点击跳平台用户详情、访客不可点）；新增容器状态与预览链接列。行「详情」跳独立详情页
 * `/aiplatform/project/:projectId`（带返回／面包屑、可直达）。归档项目照读（archived 布尔列直出）。
 * 分页全链 1-based 直传零 ±1。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NResult, NTag } from 'naive-ui';
import {
  PROJECT_READ_AUTH,
  projectContainerStatusTagColor,
  projectStatusTagColor
} from '@/constants/aiplatform';
import { fetchGetAiplatformProjectList } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { useAppStore } from '@/store/modules/app';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import AiplatformProjectSearch from './modules/project-search.vue';

defineOptions({ name: 'AiplatformProject' });

const router = useRouter();
const appStore = useAppStore();
const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(PROJECT_READ_AUTH));

/** 搜索参数 = 分页 + 当前筛选（ProjectSearch 清洗后并入）。 */
const searchParams = ref<Api.Aiplatform.ProjectSearchParams>({ page: 1, size: 10 });

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetAiplatformProjectList(searchParams.value),
    immediate: canRead.value,
    transform: response => defaultTransform(response),
    onPaginationParamsChange: params => {
      searchParams.value.page = params.page ?? 1;
      searchParams.value.size = params.pageSize ?? 10;
    },
    columns: () => [
      {
        key: 'id',
        title: $t('page.aiplatform.project.projectId'),
        align: 'center',
        width: 170,
        render: row => <span class="font-mono">{row.id}</span>
      },
      {
        key: 'name',
        title: $t('page.aiplatform.project.name'),
        align: 'center',
        minWidth: 150,
        render: row => row.name ?? '-'
      },
      {
        key: 'ownerDisplayName',
        title: $t('page.aiplatform.project.owner'),
        align: 'center',
        width: 130,
        render: row => {
          if (row.ownerKind === 1 && row.ownerAccountId) {
            return (
              <NButton
                text
                type="primary"
                class="project-owner-link"
                onClick={() => router.push(`/aiplatform/user/${row.ownerAccountId}`)}
              >
                {row.ownerDisplayName ?? row.ownerAccountId}
              </NButton>
            );
          }
          return <span class="text-#999">{row.ownerKindName || $t('page.aiplatform.project.ownerGuest')}</span>;
        }
      },
      {
        key: 'type',
        title: $t('page.aiplatform.project.type'),
        align: 'center',
        width: 90,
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
        key: 'containerStatus',
        title: $t('page.aiplatform.project.containerStatus'),
        align: 'center',
        width: 110,
        render: row => (
          <NTag type={projectContainerStatusTagColor[row.containerStatus] ?? 'default'} size="small">
            {row.containerStatusName ?? '—'}
          </NTag>
        )
      },
      {
        key: 'previewUrl',
        title: $t('page.aiplatform.project.preview'),
        align: 'center',
        width: 100,
        render: row =>
          row.previewUrl ? (
            <a
              class="project-preview-link"
              href={row.previewUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              {$t('page.aiplatform.project.previewOpen')}
            </a>
          ) : (
            <span class="text-#999">—</span>
          )
      },
      {
        key: 'archived',
        title: $t('page.aiplatform.project.archived'),
        align: 'center',
        width: 80,
        render: row => (row.archived ? $t('page.aiplatform.project.archivedYes') : $t('page.aiplatform.project.archivedNo'))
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
      },
      {
        key: 'operate',
        title: $t('common.operate'),
        align: 'center',
        width: 100,
        fixed: 'right',
        render: row => (
          <NButton type="primary" ghost size="small" class="project-detail-btn" onClick={() => openDetail(row.id)}>
            {$t('page.aiplatform.project.detail')}
          </NButton>
        )
      }
    ]
  });

function getRowKey(row: Api.Aiplatform.ProjectSummary) {
  return row.id;
}

/** 接筛选条提交：重置筛选字段（保留分页）、并入新筛选，回到第一页。 */
function handleSearch(filter: Api.Aiplatform.ProjectFilter) {
  searchParams.value = { page: searchParams.value.page, size: searchParams.value.size, ...filter };
  getDataByPage(1);
}

/** 详情改独立页（#138）：跳 `/aiplatform/project/:projectId`（非菜单本地路由，可直达）。 */
function openDetail(projectId: string) {
  router.push(`/aiplatform/project/${projectId}`);
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper">
      <NResult status="403" size="small" :title="$t('page.aiplatform.project.noPermission')" />
    </NCard>

    <template v-else>
      <AiplatformProjectSearch @search="handleSearch" />
      <NCard :title="$t('page.aiplatform.project.title')" :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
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
          class="project-table sm:h-full"
          :columns="columns"
          :data="data"
          size="small"
          :flex-height="!appStore.isMobile"
          :scroll-x="scrollX"
          :loading="loading"
          remote
          :row-key="getRowKey"
          :pagination="mobilePagination"
        />
      </NCard>
    </template>
  </div>
</template>
