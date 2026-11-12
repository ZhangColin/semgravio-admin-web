<script setup lang="tsx">
/**
 * AI 平台数据标注页（#102，知识线 sediment-drafts 5 端点）——数据飞轮采集层自荐沉淀草稿的
 * 人审队列（人审是知识入库的主质量闸——未审核草稿不参与任何检索）。
 *
 * 队列 NDataTable（flex-height + sm:h-full）＋筛选条三过滤（projectId 宽松精确/kind/status，
 * **缺省待办视角 status=1**——队列缺省含终态行留档可查，可清空切「全部」）＋分页 1-based
 * 直传零 ±1。行含血统三件/scanVerdict tag/inflightSlot 拥挤度（n/3，满 3 error 标红——
 * 每项目每 kind 在途上限 3 的结构性承载）/status tag。
 *
 * 三键（激活/拒绝/改标签）**按钮态由行 status 驱动**：仅在途（1）可按，终态行置灰（重按
 * 必 409 KNW_009）＋逐写码 hasAuth `v-if`（行内与抽屉动作条双入口，收口单点）。激活＝
 * $dialog.warning（升格说明——**文案红线：「已激活」≠「已入库」**，升格落地前素材检索
 * 不命中，确认框/成功 toast 均不暗示可检索）；拒绝＝NModal reason 必填（前端拦截、
 * KNW_010 兜底）；改标签＝NModal 下拉三类＋同类别幂等 no-op＋KNW_012 判码提示。写后
 * （成功/失败）无条件刷新队列（不判码也解他端审结 stale）＋成功时同目标抽屉回读终态
 * （终态留档——区别于技能草稿线的随行关闭）。
 */
import { ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import {
  sedimentDraftKindLabel,
  sedimentDraftScanVerdictLabel,
  sedimentDraftScanVerdictTagColor,
  sedimentDraftStatusTagColor,
  sedimentDraftWriteAuth,
  skillSlotLabel
} from '@/constants/aiplatform';
import {
  fetchActivateAiplatformSedimentDraft,
  fetchGetAiplatformSedimentDraftList
} from '@/service/api';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import AiplatformSedimentDraftSearch from './modules/sediment-draft-search.vue';
import SedimentDraftDetailDrawer from './modules/sediment-draft-detail-drawer.vue';
import SedimentDraftRejectModal from './modules/sediment-draft-reject-modal.vue';
import SedimentDraftRelabelModal from './modules/sediment-draft-relabel-modal.vue';

defineOptions({ name: 'AiplatformSedimentDraft' });

const appStore = useAppStore();
const { hasAuth } = useAuth();

/** 搜索参数 = 分页 + 当前筛选（SedimentDraftSearch 清洗后并入；**缺省待办视角 status=1**）。 */
const searchParams = ref<Api.Aiplatform.SedimentDraftSearchParams>({ page: 1, size: 10, status: 1 });

/** 在途名额拥挤度标签色：1→default / 2→warning / 3 满→error（名额序号＝当前占用数——最低空位填充序）。 */
function inflightTagColor(slot: number): NaiveUI.ThemeColor {
  if (slot >= 3) return 'error';
  if (slot === 2) return 'warning';
  return 'default';
}

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetAiplatformSedimentDraftList(searchParams.value),
    transform: response => defaultTransform(response),
    onPaginationParamsChange: params => {
      searchParams.value.page = params.page ?? 1;
      searchParams.value.size = params.pageSize ?? 10;
    },
    columns: () => [
      {
        // 类别端侧映射（CASE/MODULE/RULE → 需求案例/功能模块/业务规则——响应无 *Name）
        key: 'kind',
        title: $t('page.aiplatform.sedimentDraft.kind'),
        align: 'center',
        width: 90,
        render: row => $t(sedimentDraftKindLabel[row.kind])
      },
      {
        key: 'title',
        title: $t('page.aiplatform.sedimentDraft.draftTitle'),
        align: 'center',
        minWidth: 140,
        render: row => <span class="font-500">{row.title}</span>
      },
      {
        key: 'summary',
        title: $t('page.aiplatform.sedimentDraft.summary'),
        align: 'center',
        minWidth: 200,
        ellipsis: { tooltip: true },
        render: row => row.summary
      },
      {
        // 血统三件之一（审核溯源锚）
        key: 'projectId',
        title: $t('page.aiplatform.sedimentDraft.projectId'),
        align: 'center',
        minWidth: 160,
        ellipsis: { tooltip: true },
        render: row => <span class="font-mono">{row.projectId}</span>
      },
      {
        // 血统三件之一（run 级溯源锚）
        key: 'runId',
        title: $t('page.aiplatform.sedimentDraft.runId'),
        align: 'center',
        minWidth: 160,
        ellipsis: { tooltip: true },
        render: row => <span class="font-mono">{row.runId}</span>
      },
      {
        // 血统三件之一（槽位稳定键端侧映射——复用 skillSlotLabel 单点）
        key: 'slot',
        title: $t('page.aiplatform.sedimentDraft.slot'),
        align: 'center',
        width: 110,
        render: row => $t(skillSlotLabel[row.slot])
      },
      {
        // 扫描判定：SAFE 安全 / CAUTION 注意（DANGEROUS 写入口拒收不可达）
        key: 'scanVerdict',
        title: $t('page.aiplatform.sedimentDraft.scanVerdict'),
        align: 'center',
        width: 90,
        render: row => (
          <NTag type={sedimentDraftScanVerdictTagColor[row.scanVerdict]} size="small">
            {$t(sedimentDraftScanVerdictLabel[row.scanVerdict])}
          </NTag>
        )
      },
      {
        // 在途名额拥挤度（每项目每 kind 上限 3 的结构性承载——满 3 标红）
        key: 'inflightSlot',
        title: $t('page.aiplatform.sedimentDraft.inflightSlot'),
        align: 'center',
        width: 90,
        render: row => <NTag type={inflightTagColor(row.inflightSlot)} size="small">{row.inflightSlot}/3</NTag>
      },
      {
        key: 'status',
        title: $t('page.aiplatform.sedimentDraft.status'),
        align: 'center',
        width: 90,
        render: row => (
          <NTag type={sedimentDraftStatusTagColor[row.status]} size="small">
            {row.statusName}
          </NTag>
        )
      },
      {
        key: 'createdAt',
        title: $t('page.aiplatform.sedimentDraft.createdAt'),
        align: 'center',
        width: 160,
        render: row => formatDateTime(row.createdAt)
      },
      {
        key: 'operate',
        title: $t('common.operate'),
        align: 'center',
        width: 270,
        fixed: 'right',
        render: row => {
          // 三键按钮态由行 status 驱动：仅在途（1）可按——终态置灰（重按必 409 KNW_009）；逐写码 v-if
          const disabled = row.status !== 1;
          return (
            <div class="flex-center gap-8px whitespace-nowrap">
              <NButton type="primary" ghost size="small" onClick={() => openDetail(row.id)}>
                {$t('page.aiplatform.sedimentDraft.detail')}
              </NButton>
              {hasAuth(sedimentDraftWriteAuth.activate) && (
                <NButton type="primary" size="small" disabled={disabled} onClick={() => handleActivate(row)}>
                  {$t('page.aiplatform.sedimentDraft.action.activate')}
                </NButton>
              )}
              {hasAuth(sedimentDraftWriteAuth.reject) && (
                <NButton type="error" ghost size="small" disabled={disabled} onClick={() => openReject(row)}>
                  {$t('page.aiplatform.sedimentDraft.action.reject')}
                </NButton>
              )}
              {hasAuth(sedimentDraftWriteAuth.relabel) && (
                <NButton size="small" disabled={disabled} onClick={() => openRelabel(row)}>
                  {$t('page.aiplatform.sedimentDraft.action.relabel')}
                </NButton>
              )}
            </div>
          );
        }
      }
    ]
  });

function getRowKey(row: Api.Aiplatform.SedimentDraftSummary) {
  return row.id;
}

/** 接筛选条提交：重置筛选字段（保留分页）、并入新筛选，回到第一页。 */
function handleSearch(filter: Api.Aiplatform.SedimentDraftFilter) {
  searchParams.value = { page: searchParams.value.page, size: searchParams.value.size, ...filter };
  getDataByPage(1);
}

/* ---- 详情抽屉（判读面五节；写成功时同目标回读终态事实——终态留档可查） ---- */
const drawerVisible = ref(false);
const selectedDraftId = ref('');
const drawerRef = ref<InstanceType<typeof SedimentDraftDetailDrawer> | null>(null);

function openDetail(draftId: string) {
  selectedDraftId.value = draftId;
  drawerVisible.value = true;
}

/* ---- 拒绝 modal（表单态 reason 必填） ---- */
const rejectVisible = ref(false);
const rejectTarget = ref<Api.Aiplatform.SedimentDraftSummary | null>(null);

function openReject(draft: Api.Aiplatform.SedimentDraftSummary) {
  rejectTarget.value = draft;
  rejectVisible.value = true;
}

/* ---- 改标签 modal（下拉三类＋同类别 no-op＋KNW_012 判码提示） ---- */
const relabelVisible = ref(false);
const relabelTarget = ref<Api.Aiplatform.SedimentDraftSummary | null>(null);

function openRelabel(draft: Api.Aiplatform.SedimentDraftSummary) {
  relabelTarget.value = draft;
  relabelVisible.value = true;
}

/**
 * 抽屉动作条入口分发（双入口之二——收口与行内一致）。
 */
function handleAction(action: Api.Aiplatform.SedimentDraftAction, draft: Api.Aiplatform.SedimentDraftSummary) {
  if (action === 'activate') handleActivate(draft);
  else if (action === 'reject') openReject(draft);
  else openRelabel(draft);
}

/**
 * 激活：$dialog.warning（目标对账＋升格说明——**文案红线**：不暗示「激活即可被检索」）
 * → 无请求体 POST → 成功 toast（同红线口径）＋同目标抽屉回读＋无条件刷新（失败也刷——
 * 不判码，解他端审结 stale；失败 toast 走 onError 统一透传）。
 */
function handleActivate(draft: Api.Aiplatform.SedimentDraftSummary) {
  window.$dialog?.warning({
    title: $t('page.aiplatform.sedimentDraft.confirm.activate'),
    content: `${$t('page.aiplatform.sedimentDraft.confirm.target', { title: draft.title })}\n${$t('page.aiplatform.sedimentDraft.confirm.activateTip')}`,
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error } = await fetchActivateAiplatformSedimentDraft(draft.id);
      getData();
      if (!error) {
        window.$message?.success($t('page.aiplatform.sedimentDraft.success.activate'));
        reloadDrawerIfSame(draft.id);
      }
    }
  });
}

/**
 * 拒绝 modal 写后回调（成功/失败均刷新——不判码；成功 toast＋同目标抽屉回读终态留痕）。
 */
function onRejectSettled(draftId: string, ok: boolean) {
  getData();
  if (ok) {
    window.$message?.success($t('page.aiplatform.sedimentDraft.success.reject'));
    reloadDrawerIfSame(draftId);
  }
}

/**
 * 改标签 modal 写后回调（成功/失败均刷新；成功 toast 携新类别 label＋同目标抽屉回读
 * 新类别/新名额——KNW_012 失败的判码提示归 modal 内联呈现，此处不重复）。
 */
function onRelabelSettled(draftId: string, ok: boolean, kind: Api.Aiplatform.SedimentKind | null) {
  getData();
  if (ok && kind) {
    window.$message?.success($t('page.aiplatform.sedimentDraft.success.relabel', { kind: $t(sedimentDraftKindLabel[kind]) }));
    reloadDrawerIfSame(draftId);
  }
}

/** 同目标抽屉在开则回读（写回执是详情形——二次回读拿终态/新类别事实，material 先例）。 */
function reloadDrawerIfSame(draftId: string) {
  if (drawerVisible.value && selectedDraftId.value === draftId) {
    drawerRef.value?.reload();
  }
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <AiplatformSedimentDraftSearch @search="handleSearch" />
    <NCard :title="$t('page.aiplatform.sedimentDraft.title')" :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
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

    <!-- 详情抽屉（判读面：基本信息＋血统三件 → scanFindings 投影 → payload → 正文全文 → 终态留痕） -->
    <SedimentDraftDetailDrawer
      ref="drawerRef"
      v-model:visible="drawerVisible"
      :draft-id="selectedDraftId"
      @action="handleAction"
    />

    <!-- 拒绝 modal（表单态 reason 必填；终态呈现归抽屉回读） -->
    <SedimentDraftRejectModal v-model:visible="rejectVisible" :draft="rejectTarget" @settled="onRejectSettled" />

    <!-- 改标签 modal（下拉三类＋同类别 no-op＋KNW_012 判码提示） -->
    <SedimentDraftRelabelModal v-model:visible="relabelVisible" :draft="relabelTarget" @settled="onRelabelSettled" />
  </div>
</template>
