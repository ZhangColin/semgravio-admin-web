<script setup lang="tsx">
/**
 * AI 平台项目列表页（#58，#56 六域 T2）。
 *
 * 列表 NDataTable（flex-height + sm:h-full）+ 筛选平铺（status 三档单选/创建区间/externalId/projectId 精确/
 * keepRunning 三态）+ 行内「详情」开抽屉六 tab（基本信息/对话史/PRD/版本/交付文件/生产承接）。
 * 保持运行（#132）开关动作在详情抽屉基本信息内（按 project:keep-running 码显隐）；归档项目照读
 * （archived 布尔列直出，不特殊处理）。分页全链 1-based 直传零 ±1。
 */
import { ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import { projectStatusTagColor } from '@/constants/aiplatform';
import { fetchGetAiplatformProjectList, fetchReclaimAiplatformProject } from '@/service/api';
import { useAppStore } from '@/store/modules/app';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import AiplatformProjectSearch from './modules/project-search.vue';
import ProjectDetailDrawer from './modules/project-detail-drawer.vue';
import ReclaimReceiptModal from '../modules/reclaim-receipt-modal.vue';

defineOptions({ name: 'AiplatformProject' });

const appStore = useAppStore();

/** 搜索参数 = 分页 + 当前筛选（ProjectSearch 清洗后并入）。 */
const searchParams = ref<Api.Aiplatform.ProjectSearchParams>({ page: 1, size: 10 });

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetAiplatformProjectList(searchParams.value),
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
        width: 110,
        render: row => row.ownerDisplayName ?? '-'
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
          <NTag type={projectStatusTagColor[row.status]} size="small">
            {row.statusName}
          </NTag>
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
          <NButton type="primary" ghost size="small" onClick={() => openDetail(row.id)}>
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

/* ---- 详情抽屉（四 tab：基本信息/对话史/PRD/版本） ---- */
const drawerVisible = ref(false);
const selectedProjectId = ref('');

function openDetail(projectId: string) {
  selectedProjectId.value = projectId;
  drawerVisible.value = true;
}

/* ---- 一键回收（#105）：项目连同工作区全删，受理即删 ---- */
const reclaimReceipt = ref<Api.Aiplatform.ReclaimResponse | null>(null);
const reclaimReceiptVisible = ref(false);

/**
 * 项目级回收单点：$dialog 二次确认（确认弹窗展示回收范围——项目连同工作区全删、不可恢复）→
 * 同形回执 modal（residueFree=false 如实呈现「残留归收编通道」，不提供重试）→ 项目已删（关抽屉）
 * + 列表刷新。失败走 onError 统一透传 toast（404 PRJ_001/500 可重试），此处不吞。
 */
function handleReclaim(projectId: string, projectName: string) {
  window.$dialog?.warning({
    title: $t('page.aiplatform.project.reclaimConfirm.title'),
    content: `${projectName}（${projectId}）\n${$t('page.aiplatform.project.reclaimConfirm.tip')}`,
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { data: receipt, error } = await fetchReclaimAiplatformProject(projectId);
      if (!error && receipt) {
        reclaimReceipt.value = receipt;
        reclaimReceiptVisible.value = true;
        drawerVisible.value = false;
        getData();
      }
    }
  });
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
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
        :columns="columns"
        :data="data"
        size="small"
        :flex-height="!appStore.isMobile"
        class="sm:h-full"
        :scroll-x="scrollX"
        :loading="loading"
        remote
        :row-key="getRowKey"
        :pagination="mobilePagination"
      />
    </NCard>

    <!-- 详情抽屉：基本信息（订单引用/成本指针/工作区引用）+ 对话史 + PRD + 版本 + 生产承接 -->
    <ProjectDetailDrawer
      v-model:visible="drawerVisible"
      :project-id="selectedProjectId"
      :external-id="searchParams.externalId ?? null"
      @reclaim="handleReclaim"
    />

    <!-- 回收回执（#105：两端点同形回执共用 modal——逐面 CLEAN/RESIDUE/UNKNOWN 如实分示） -->
    <ReclaimReceiptModal v-model:visible="reclaimReceiptVisible" :receipt="reclaimReceipt" />
  </div>
</template>
