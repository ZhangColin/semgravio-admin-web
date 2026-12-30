<script setup lang="tsx">
/**
 * AI 平台沙箱列表页（#60，#56 六域 T4）。
 *
 * 观测面：列表 NDataTable（flex-height + sm:h-full）+ 筛选平铺（desired/actual 单选可组合——
 * 运行+无容器组合即捞漂移清单）。期望态/实态两列如实分示（漂移一眼可见，不做端端比对高亮）。
 * 四写（唤醒/休眠/重建/封存）按态门控（availableWorkspaceActions 单点：非 DEV 全拒；重活三写
 * 拒置备中/封存态）+ hasAuth 逐写码；$dialog 二次确认收口本页单点（行下拉与抽屉共用）；
 * 写响应＝动作后的观测详情——开着即同目标（抽屉 modal 遮罩，行触发时抽屉必关），直填抽屉免二次回读。
 * 一键回收（#105）：失联行（lostAt 非 null）行内「确认回收」＋抽屉回收钮（均按 workspace:reclaim
 * 码显隐，不按态门控——回收是清理出口）——$dialog 确认（展示回收范围）→ 同形回执 modal
 * （UNKNOWN 不算清/RESIDUE 如实红不重试）→ 关抽屉 + 刷列表（受理即删）。
 * 分页全链 1-based 直传零 ±1。
 */
import { ref } from 'vue';
import { NButton, NDropdown, NTag } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import {
  availableWorkspaceActions,
  containerStateTagColor,
  desiredStateTagColor,
  provisioningStatusTagColor,
  WORKSPACE_RECLAIM_AUTH,
  workspaceWriteAuth
} from '@/constants/aiplatform';
import {
  fetchGetAiplatformWorkspaceList,
  fetchHibernateAiplatformWorkspace,
  fetchRebuildAiplatformWorkspace,
  fetchReclaimAiplatformWorkspace,
  fetchSealAiplatformWorkspace,
  fetchWakeAiplatformWorkspace
} from '@/service/api';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime, formatFileSize, formatLostAgo, formatSampledAgo } from '@/utils/common';
import AiplatformWorkspaceSearch from './modules/workspace-search.vue';
import WorkspaceDetailDrawer from './modules/workspace-detail-drawer.vue';
import ReclaimReceiptModal from '../modules/reclaim-receipt-modal.vue';

defineOptions({ name: 'AiplatformWorkspace' });

const appStore = useAppStore();
const { hasAuth } = useAuth();

/** 写权限码单点在 constants（与门控 helper 同居）；请求映射本页持有（收口单点）。 */
const WRITE_FETCH: Record<Api.Aiplatform.WorkspaceAction, (id: string) => ReturnType<typeof fetchWakeAiplatformWorkspace>> = {
  wake: fetchWakeAiplatformWorkspace,
  hibernate: fetchHibernateAiplatformWorkspace,
  rebuild: fetchRebuildAiplatformWorkspace,
  seal: fetchSealAiplatformWorkspace
};

/** 搜索参数 = 分页 + 当前筛选（WorkspaceSearch 清洗后并入）。 */
const searchParams = ref<Api.Aiplatform.WorkspaceSearchParams>({ page: 1, size: 10 });

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetAiplatformWorkspaceList(searchParams.value),
    transform: response => defaultTransform(response),
    onPaginationParamsChange: params => {
      searchParams.value.page = params.page ?? 1;
      searchParams.value.size = params.pageSize ?? 10;
    },
    columns: () => [
      {
        key: 'workspaceId',
        title: $t('page.aiplatform.workspace.workspaceId'),
        align: 'center',
        width: 170,
        render: row => <span class="font-mono">{row.workspaceId}</span>
      },
      {
        key: 'containerName',
        title: $t('page.aiplatform.workspace.containerName'),
        align: 'center',
        minWidth: 180,
        render: row => <span class="font-mono">{row.containerName}</span>
      },
      {
        // 所属项目列前置到容器名之后（首屏可见，不再被右固定操作列挤出横向滚动区）
        key: 'project',
        title: $t('page.aiplatform.workspace.drawer.project'),
        align: 'center',
        minWidth: 150,
        render: row =>
          row.project ? (
            <span>
              {row.project.name}
              {row.project.archived ? `（${$t('page.aiplatform.workspace.drawer.projectArchived')}）` : ''}
              {/* 所属项目保持运行标记（#132）：project.keepRunning=true 时在项目名旁显示 */}
              {row.project.keepRunning && (
                <NTag type="success" size="small" class="ml-4px">
                  {$t('page.aiplatform.workspace.keepRunning')}
                </NTag>
              )}
            </span>
          ) : (
            '-'
          )
      },
      {
        key: 'kind',
        title: $t('page.aiplatform.workspace.kind'),
        align: 'center',
        width: 80,
        render: row => row.kindName
      },
      {
        key: 'status',
        title: $t('page.aiplatform.workspace.status'),
        align: 'center',
        width: 90,
        render: row => (
          <NTag type={provisioningStatusTagColor[row.status]} size="small">
            {row.statusName}
          </NTag>
        )
      },
      {
        key: 'desiredState',
        title: $t('page.aiplatform.workspace.desiredState'),
        align: 'center',
        width: 90,
        render: row => (
          <NTag type={desiredStateTagColor[row.desiredState]} size="small">
            {row.desiredStateName}
          </NTag>
        )
      },
      {
        key: 'containerState',
        title: $t('page.aiplatform.workspace.containerState'),
        align: 'center',
        width: 130,
        render: row => {
          // 采样快照口径（BFF #126/#103）：未采样（sampledAt null）→「未采样」占位而非「未知」；
          // 已采样 → 实态 tag + 新鲜度小字（动作回执同为动作前采样帧——旧实态属预期，不乐观刷新）。
          if (row.sampledAt === null || row.containerState === null) {
            return <span class="text-#999">{$t('page.aiplatform.workspace.notSampled')}</span>;
          }
          return (
            <div class="flex-col-center gap-2px leading-1.2">
              <NTag type={containerStateTagColor[row.containerState]} size="small">
                {row.containerStateName}
              </NTag>
              <span class="text-12px whitespace-nowrap text-#999">{formatSampledAgo(row.sampledAt)}</span>
            </div>
          );
        }
      },
      {
        key: 'lostAt',
        title: $t('page.aiplatform.workspace.lostAt'),
        align: 'center',
        width: 130,
        render: row => {
          // 在册失联口径（BFF #127/#104）：lostAt 非 null＝项目行已删而物理资源仍在的静止现场——
          // error tag + 失联时长小字（首标即定不翻新）；未失联 →「-」占位。处置出口＝行内
          // 「确认回收」（#105 一键回收，人工裁决）；本页不渲染任何「自动清理」类动作（ADR-0045 在册≠无主）。
          if (row.lostAt === null) return '-';
          return (
            <div class="flex-col-center gap-2px leading-1.2">
              <NTag type="error" size="small">
                {$t('page.aiplatform.workspace.lostAt')}
              </NTag>
              <span class="text-12px whitespace-nowrap text-#999">{formatLostAgo(row.lostAt)}</span>
            </div>
          );
        }
      },
      {
        key: 'lastTouchAt',
        title: $t('page.aiplatform.workspace.lastTouchAt'),
        align: 'center',
        width: 160,
        render: row => formatDateTime(row.lastTouchAt)
      },
      {
        key: 'volumeSizeBytes',
        title: $t('page.aiplatform.workspace.volumeSize'),
        align: 'right',
        width: 100,
        render: row => formatFileSize(row.volumeSizeBytes)
      },
      {
        key: 'sealedAt',
        title: $t('page.aiplatform.workspace.sealedAt'),
        align: 'center',
        width: 160,
        render: row => formatDateTime(row.sealedAt)
      },
      {
        key: 'archiveSizeBytes',
        title: $t('page.aiplatform.workspace.archiveSize'),
        align: 'right',
        width: 100,
        render: row => formatFileSize(row.archiveSizeBytes)
      },
      {
        key: 'operate',
        title: $t('common.operate'),
        align: 'center',
        width: 250,
        fixed: 'right',
        render: row => {
          const opts = rowOptions(row);
          return (
            <div class="flex-center gap-8px whitespace-nowrap">
              <NButton type="primary" ghost size="small" onClick={() => openDetail(row.workspaceId)}>
                {$t('page.aiplatform.workspace.detail')}
              </NButton>
              {/* 无可用写操作（非 DEV/无写权限）时不渲染下拉触发器——不可达操作不出现（订单域先例） */}
              {opts.length > 0 && (
                <NDropdown trigger="click" options={opts} onSelect={key => onRowAction(row.workspaceId, key as Api.Aiplatform.WorkspaceAction)}>
                  <NButton size="small">{$t('page.aiplatform.workspace.more')}</NButton>
                </NDropdown>
              )}
              {/* 在册失联行「确认回收」（#105）：lostAt 非 null 才渲染＋按 workspace:reclaim 码显隐——
                  #127 失联标记的人工裁决出口（工作区级回收，只删单台沙箱） */}
              {row.lostAt !== null && hasAuth(WORKSPACE_RECLAIM_AUTH) && (
                <NButton type="error" ghost size="small" onClick={() => handleReclaim(row.workspaceId, row.containerName)}>
                  {$t('page.aiplatform.workspace.reclaimLost')}
                </NButton>
              )}
            </div>
          );
        }
      }
    ]
  });

function getRowKey(row: Api.Aiplatform.WorkspaceSummary) {
  return row.workspaceId;
}

/** 行下拉选项 = 按态门控（单点 helper）∩ 逐写 hasAuth。 */
function rowOptions(row: Api.Aiplatform.WorkspaceSummary): DropdownOption[] {
  return availableWorkspaceActions(row)
    .filter(action => hasAuth(workspaceWriteAuth[action]))
    .map(action => ({ key: action, label: $t(`page.aiplatform.workspace.action.${action}`) }));
}

/** 接筛选条提交：重置筛选字段（保留分页）、并入新筛选，回到第一页。 */
function handleSearch(filter: Api.Aiplatform.WorkspaceFilter) {
  searchParams.value = { page: searchParams.value.page, size: searchParams.value.size, ...filter };
  getDataByPage(1);
}

/* ---- 详情抽屉 ---- */
const drawerVisible = ref(false);
const selectedWorkspaceId = ref('');
const drawerRef = ref<InstanceType<typeof WorkspaceDetailDrawer> | null>(null);

function openDetail(workspaceId: string) {
  selectedWorkspaceId.value = workspaceId;
  drawerVisible.value = true;
}

function onRowAction(workspaceId: string, action: Api.Aiplatform.WorkspaceAction) {
  const row = data.value.find(item => item.workspaceId === workspaceId);
  if (!row) return;
  handleAction(action, workspaceId, row.containerName);
}

/**
 * 四写单点收口：$dialog 二次确认（确认按钮等请求——深度唤醒/封存分钟级，loading 态诚实）→
 * 成功 toast + 抽屉直填（响应＝动作后观测详情；开着即同目标——抽屉 modal 遮罩，行触发时抽屉必关）+ 列表刷新。
 * 失败走 onError 统一透传 toast，此处不吞。
 */
function handleAction(action: Api.Aiplatform.WorkspaceAction, workspaceId: string, containerName: string) {
  window.$dialog?.warning({
    title: $t(`page.aiplatform.workspace.confirm.${action}`),
    content: `${$t('page.aiplatform.workspace.confirm.target', { containerName })}\n${$t(`page.aiplatform.workspace.confirm.${action}Tip`)}`,
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { data: after, error } = await WRITE_FETCH[action](workspaceId);
      if (!error && after) {
        window.$message?.success($t(`page.aiplatform.workspace.success.${action}`));
        if (drawerVisible.value && selectedWorkspaceId.value === workspaceId) {
          drawerRef.value?.applyDetail(after);
        }
        getData();
      }
    }
  });
}

/* ---- 一键回收（#105）：失联行「确认回收」与抽屉回收钮共用本单点 ---- */
const reclaimReceipt = ref<Api.Aiplatform.ReclaimResponse | null>(null);
const reclaimReceiptVisible = ref(false);

/**
 * 工作区级回收单点：$dialog 二次确认（确认弹窗展示回收范围——只删单台沙箱、项目仍在）→
 * 同形回执 modal（residueFree=false 如实呈现「残留归收编通道」，不提供重试）→ 目标已受理即删
 * （开着即关抽屉）+ 列表刷新。失败走 onError 统一透传 toast（404 WSP_001/500 可重试），此处不吞。
 */
function handleReclaim(workspaceId: string, containerName: string) {
  window.$dialog?.warning({
    title: $t('page.aiplatform.workspace.confirm.reclaimTitle'),
    content: `${$t('page.aiplatform.workspace.confirm.target', { containerName })}\n${$t('page.aiplatform.workspace.confirm.reclaimTip')}`,
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { data: receipt, error } = await fetchReclaimAiplatformWorkspace(workspaceId);
      if (!error && receipt) {
        reclaimReceipt.value = receipt;
        reclaimReceiptVisible.value = true;
        if (drawerVisible.value && selectedWorkspaceId.value === workspaceId) {
          drawerVisible.value = false;
        }
        getData();
      }
    }
  });
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <AiplatformWorkspaceSearch @search="handleSearch" />
    <NCard :title="$t('page.aiplatform.workspace.title')" :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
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

    <!-- 详情抽屉（全量字段 + 中间件资源 + 项目引用 + 按态四写 + 回收钮） -->
    <WorkspaceDetailDrawer
      ref="drawerRef"
      v-model:visible="drawerVisible"
      :workspace-id="selectedWorkspaceId"
      @action="handleAction"
      @reclaim="handleReclaim"
    />

    <!-- 回收回执（#105：两端点同形回执共用 modal——逐面 CLEAN/RESIDUE/UNKNOWN 如实分示） -->
    <ReclaimReceiptModal v-model:visible="reclaimReceiptVisible" :receipt="reclaimReceipt" />
  </div>
</template>
