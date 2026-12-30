<script setup lang="tsx">
/**
 * AI 平台合同列表页（#87，#79 A 批 T1；#141 追平）——六态人工承接工作台。
 *
 * 列表 NDataTable（flex-height + sm:h-full）+ 筛选平铺五维（status 多选/创建区间/keyword 合同号·
 * 项目名·所属用户显示名/orderId/contractNo）+ 行内「详情 + 操作下拉」。行带所属项目两件
 * projectId/projectName（缺档 null；项目名可点击跳项目详情）。详情改独立页
 * `/aiplatform/contract/:contractId`（本地非菜单路由）。读码 contract:read 门控（无码不发请求、
 * 呈现无权提示）。
 *
 * 写入口（行下拉＋详情页动作条，门控矩阵收 constants 单点 `availableContractActions`——行清单
 * wire 无签署位，末边 3→4 推进只在详情页可观测门控）＋逐写 hasAuth（常规写 contract:write、
 * 撤回 contract:withdraw、作废 contract:void）。写弹窗在父页挂载收口（六写共用 modal；record
 * 五肢整组）；撤回/作废在弹窗内二次确认＋原因必填。写回执不消费——成功 toast＋列表刷新；详情页
 * 写成功自行回读。失败走 onError 统一透传 toast（不判码，ORD_027 竞态等服务端裁决兜底）。
 * 分页 1-based 直传零 ±1。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDropdown, NResult, NTag } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import {
  CONTRACT_READ_AUTH,
  availableContractActions,
  contractStatusTagColor,
  contractWriteAuth
} from '@/constants/aiplatform';
import { fetchGetAiplatformContractList } from '@/service/api';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime, formatMoney } from '@/utils/common';
import AiplatformContractSearch from './modules/contract-search.vue';
import ContractActionModal from './modules/contract-action-modal.vue';
import ContractRecordModal from './modules/contract-record-modal.vue';

defineOptions({ name: 'AiplatformContract' });

const router = useRouter();
const appStore = useAppStore();
const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(CONTRACT_READ_AUTH));

/** 搜索参数 = 分页 + 当前筛选（ContractSearch 清洗后并入）。 */
const searchParams = ref<Api.Aiplatform.ContractSearchParams>({ page: 1, size: 10 });

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetAiplatformContractList(searchParams.value),
    immediate: canRead.value,
    transform: response => defaultTransform(response),
    onPaginationParamsChange: params => {
      searchParams.value.page = params.page ?? 1;
      searchParams.value.size = params.pageSize ?? 10;
    },
    columns: () => [
      {
        key: 'id',
        title: $t('page.aiplatform.contract.contractId'),
        align: 'center',
        width: 170,
        render: row => <span class="font-mono">{row.id}</span>
      },
      {
        key: 'contractNo',
        title: $t('page.aiplatform.contract.contractNo'),
        align: 'center',
        width: 130,
        render: row => <span class="font-mono">{row.contractNo}</span>
      },
      {
        key: 'orderId',
        title: $t('page.aiplatform.contract.orderId'),
        align: 'center',
        width: 170,
        render: row => <span class="font-mono">{row.orderId}</span>
      },
      {
        key: 'projectId',
        title: $t('page.aiplatform.contract.projectId'),
        align: 'center',
        width: 170,
        render: row => <span class="font-mono">{row.projectId ?? '-'}</span>
      },
      {
        key: 'projectName',
        title: $t('page.aiplatform.contract.projectName'),
        align: 'center',
        minWidth: 150,
        render: row =>
          row.projectName && row.projectId ? (
            <NButton
              text
              type="primary"
              class="contract-project-link"
              onClick={() => router.push(`/aiplatform/project/${row.projectId}`)}
            >
              {row.projectName}
            </NButton>
          ) : (
            <span class="text-#999">{row.projectName ?? '-'}</span>
          )
      },
      {
        key: 'status',
        title: $t('page.aiplatform.contract.status'),
        align: 'center',
        width: 140,
        render: row => (
          <NTag type={contractStatusTagColor[row.status]} size="small">
            {row.statusName}
          </NTag>
        )
      },
      {
        key: 'version',
        title: $t('page.aiplatform.contract.version'),
        align: 'center',
        width: 70,
        render: row => row.version
      },
      {
        key: 'amount',
        title: $t('page.aiplatform.contract.amount'),
        align: 'right',
        width: 120,
        render: row => formatMoney(row.amount)
      },
      {
        key: 'createdAt',
        title: $t('page.aiplatform.contract.createdAt'),
        align: 'center',
        width: 160,
        render: row => formatDateTime(row.createdAt)
      },
      {
        key: 'operate',
        title: $t('common.operate'),
        align: 'center',
        width: 170,
        fixed: 'right',
        render: row => {
          const opts = rowOptions(row);
          return (
            <div class="flex-center gap-8px whitespace-nowrap">
              <NButton type="primary" ghost size="small" class="contract-detail-btn" onClick={() => openDetail(row.id)}>
                {$t('page.aiplatform.contract.detail')}
              </NButton>
              {/* 无任一可用写（终态行/无写权限）时不渲染下拉触发器——不可达操作不出现 */}
              {opts.length > 0 && (
                <NDropdown trigger="click" options={opts} onSelect={key => handleAction(String(key) as Api.Aiplatform.ContractAction, row)}>
                  <NButton size="small">{$t('page.aiplatform.contract.more')}</NButton>
                </NDropdown>
              )}
            </div>
          );
        }
      }
    ]
  });

function getRowKey(row: Api.Aiplatform.ContractSummary) {
  return row.id;
}

/**
 * 行下拉选项＝矩阵（status-only：签署位不可观测 → 3 态不出推进，末边推进走详情页）∩ 逐写 hasAuth。
 */
function rowOptions(row: Api.Aiplatform.ContractSummary): DropdownOption[] {
  return availableContractActions({ status: row.status })
    .filter(action => hasAuth(contractWriteAuth[action]))
    .map(action => ({ key: action, label: $t(`page.aiplatform.contract.action.${action}`) }));
}

/** 接筛选条提交：重置筛选字段（保留分页）、并入新筛选，回到第一页。 */
function handleSearch(filter: Api.Aiplatform.ContractFilter) {
  searchParams.value = { page: searchParams.value.page, size: searchParams.value.size, ...filter };
  getDataByPage(1);
}

/** 详情改独立页（#141）：跳 `/aiplatform/contract/:contractId`（非菜单本地路由，可直达）。 */
function openDetail(contractId: string) {
  router.push(`/aiplatform/contract/${contractId}`);
}

/* ---- 六写弹窗（basis-only 共用 modal＋sign 变体；record 独立五肢表单） ---- */
const actionModalVisible = ref(false);
const actionTarget = ref<Api.Aiplatform.ContractSummary | null>(null);
/** action-modal 承载面＝六写除 record（record 早返独立弹窗，不会落入本 ref）。 */
const actionKind = ref<Exclude<Api.Aiplatform.ContractAction, 'record'>>('advance');

const recordModalVisible = ref(false);
const recordTarget = ref<Api.Aiplatform.ContractSummary | null>(null);

/** 行入口动作分发：record 走独立五肢表单（空表单整组录入）；余六写共用弹窗。 */
function handleAction(action: Api.Aiplatform.ContractAction, contract: Api.Aiplatform.ContractSummary) {
  if (action === 'record') {
    recordTarget.value = contract;
    recordModalVisible.value = true;
    return;
  }
  actionKind.value = action;
  actionTarget.value = contract;
  actionModalVisible.value = true;
}

/** 行入口写成功统一收口：toast + 列表刷新（回执是单段合同体非三段 detail，不消费）。 */
function handleWriteSuccess(action: Api.Aiplatform.ContractAction) {
  window.$message?.success($t(`page.aiplatform.contract.success.${action}`));
  getData();
}
</script>

<template>
  <div class="aiplatform-contract-page min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper contract-list-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.contract.noPermission')" />
    </NCard>

    <template v-else>
      <AiplatformContractSearch @search="handleSearch" />
      <NCard :title="$t('page.aiplatform.contract.title')" :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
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
          class="contract-table sm:h-full"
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

    <!-- 六写共用弹窗（advance/fail/withdraw/void basis-only；sign 加 party 单选） -->
    <ContractActionModal
      v-model:visible="actionModalVisible"
      :action="actionKind"
      :contract="actionTarget"
      @success="handleWriteSuccess"
    />

    <!-- 草稿重录五肢整组表单（仅草稿态可达；行入口空表单整组录入） -->
    <ContractRecordModal v-model:visible="recordModalVisible" :contract="recordTarget" @success="handleWriteSuccess('record')" />
  </div>
</template>
