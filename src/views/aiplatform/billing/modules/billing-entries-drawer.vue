<script setup lang="tsx">
/**
 * 余额池流水抽屉（#139）——`GET /billing/entries` 按 poolId／accountId／projectId（取自所点池）＋
 * kind（1=入账 2=扣减 3=调整，可清空）筛选，分页 1-based 新在前。
 * 行含来源名（仅入账行有值，扣减／调整为 null 显示 —）、带符号金额、变动后余额（可负）、
 * 账户／项目名（可点击跳平台用户详情／项目详情）、备注、操作者、时间。
 */
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDrawer, NDrawerContent, NEmpty, NSelect, NTag } from 'naive-ui';
import { billingEntryKindOptions } from '@/constants/aiplatform';
import { fetchGetAiplatformBillingEntries } from '@/service/api';
import { useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime, formatMoney, formatSignedMoney } from '@/utils/common';

defineOptions({ name: 'BillingEntriesDrawer' });

const props = defineProps<{
  /** 所点余额池（账户池带 accountId；项目池带 projectId）。 */
  pool: Api.Aiplatform.BillingPool | null;
}>();

const visible = defineModel<boolean>('visible', { default: false });

const router = useRouter();

const KIND_TAG_TYPE: Record<number, 'success' | 'error' | 'warning'> = {
  1: 'success',
  2: 'error',
  3: 'warning'
};

/** 流水类型筛选（可清空＝不带 kind）。 */
const kindFilter = ref<Api.Aiplatform.BillingEntryKind | null>(null);
const kindSelectOptions = computed(() => billingEntryKindOptions.map(opt => ({ ...opt, label: $t(opt.label) })));

const searchParams = ref<{ page: number; size: number }>({ page: 1, size: 10 });

/** 查询参数：池归属参数（poolId＋accountId 或 projectId）＋可选 kind。 */
function buildQuery(): Api.Aiplatform.BillingEntrySearchParams {
  const params: Api.Aiplatform.BillingEntrySearchParams = {
    page: searchParams.value.page,
    size: searchParams.value.size
  };
  if (props.pool) {
    params.poolId = props.pool.poolId;
    if (props.pool.accountId) params.accountId = props.pool.accountId;
    if (props.pool.projectId) params.projectId = props.pool.projectId;
  }
  if (kindFilter.value !== null) params.kind = kindFilter.value;
  return params;
}

const { columns, data, getDataByPage, loading, mobilePagination, scrollX } = useNaivePaginatedTable({
  api: () => fetchGetAiplatformBillingEntries(buildQuery()),
  immediate: false,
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
      key: 'createdAt',
      title: $t('page.aiplatform.billing.entries.createdAt'),
      align: 'center',
      width: 170,
      render: row => formatDateTime(row.createdAt)
    },
    {
      key: 'kindName',
      title: $t('page.aiplatform.billing.entries.kindName'),
      align: 'center',
      width: 90,
      render: row => (
        <NTag type={KIND_TAG_TYPE[row.kind] ?? 'default'} size="small">
          {row.kindName}
        </NTag>
      )
    },
    {
      key: 'sourceName',
      title: $t('page.aiplatform.billing.entries.sourceName'),
      align: 'center',
      width: 100,
      render: row => row.sourceName ?? '—'
    },
    {
      key: 'amount',
      title: $t('page.aiplatform.billing.entries.amount'),
      align: 'right',
      width: 130,
      render: row => <span class="billing-entry-amount font-mono">{formatSignedMoney(row.amount)}</span>
    },
    {
      key: 'balanceAfter',
      title: $t('page.aiplatform.billing.entries.balanceAfter'),
      align: 'right',
      width: 140,
      render: row => <span class="billing-entry-balance-after font-mono">{formatMoney(row.balanceAfter)}</span>
    },
    {
      key: 'accountName',
      title: $t('page.aiplatform.billing.entries.account'),
      align: 'center',
      minWidth: 120,
      render: row => {
        if (row.accountId) {
          return (
            <NButton
              text
              type="primary"
              class="billing-entry-account-link"
              onClick={() => router.push(`/aiplatform/user/${row.accountId}`)}
            >
              {row.accountName ?? row.accountId}
            </NButton>
          );
        }
        return <span class="text-#999">—</span>;
      }
    },
    {
      key: 'projectName',
      title: $t('page.aiplatform.billing.entries.project'),
      align: 'center',
      minWidth: 150,
      render: row => {
        if (row.projectId) {
          return (
            <NButton
              text
              type="primary"
              class="billing-entry-project-link"
              onClick={() => router.push(`/aiplatform/project/${row.projectId}`)}
            >
              {row.projectName ?? row.projectId}
            </NButton>
          );
        }
        return <span class="text-#999">—</span>;
      }
    },
    {
      key: 'note',
      title: $t('page.aiplatform.billing.entries.note'),
      align: 'left',
      minWidth: 140,
      render: row => row.note ?? '—'
    },
    {
      key: 'operatorName',
      title: $t('page.aiplatform.billing.entries.operator'),
      align: 'center',
      width: 100,
      render: row => row.operatorName ?? '—'
    }
  ]
});

function getRowKey(row: Api.Aiplatform.BillingEntry) {
  return row.entryId;
}

function handleKindChange(value: Api.Aiplatform.BillingEntryKind | null) {
  kindFilter.value = value;
  getDataByPage(1);
}

/** 打开/切换池：清空类型筛选回第 1 页重查。 */
watch(
  [visible, () => props.pool?.poolId],
  ([isOpen]) => {
    if (!isOpen || !props.pool) return;
    kindFilter.value = null;
    searchParams.value = { page: 1, size: 10 };
    getDataByPage(1);
  },
  { immediate: true }
);

function openAccount(accountId: string | null) {
  if (accountId) router.push(`/aiplatform/user/${accountId}`);
}

function openProject(projectId: string | null) {
  if (projectId) router.push(`/aiplatform/project/${projectId}`);
}
</script>

<template>
  <NDrawer v-model:show="visible" :width="960" class="billing-entries-drawer">
    <NDrawerContent :title="$t('page.aiplatform.billing.entries.title')" closable>
      <div v-if="pool" class="billing-entries-pool-info mb-12px flex flex-wrap items-center gap-12px text-13px">
        <span>
          <span class="text-#999">{{ $t('page.aiplatform.billing.entries.poolId') }}：</span>
          <span class="billing-entries-pool-id font-mono">{{ pool.poolId }}</span>
        </span>
        <NTag type="info" size="small">{{ pool.kindName }}</NTag>
        <NButton
          v-if="pool.accountId"
          text
          type="primary"
          class="billing-entries-pool-account"
          @click="openAccount(pool.accountId)"
        >
          {{ pool.accountName ?? pool.accountId }}
        </NButton>
        <NButton
          v-if="pool.projectId"
          text
          type="primary"
          class="billing-entries-pool-project"
          @click="openProject(pool.projectId)"
        >
          {{ pool.projectName ?? pool.projectId }}
        </NButton>
        <span>
          <span class="text-#999">{{ $t('page.aiplatform.billing.entries.balance') }}：</span>
          <span class="billing-entries-pool-balance font-mono">{{ formatMoney(pool.balance) }}</span>
        </span>
      </div>

      <div class="billing-entries-filter mb-12px flex items-center gap-8px">
        <span class="text-13px text-#999">{{ $t('page.aiplatform.billing.entries.kindFilter') }}</span>
        <NSelect
          class="billing-entries-kind-select w-200px"
          size="small"
          :value="kindFilter"
          :options="kindSelectOptions"
          :placeholder="$t('page.aiplatform.billing.entries.kindPlaceholder')"
          clearable
          @update:value="handleKindChange"
        />
      </div>

      <NDataTable
        class="billing-entries-table"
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
          <NEmpty :description="$t('page.aiplatform.billing.entries.empty')" />
        </template>
      </NDataTable>
    </NDrawerContent>
  </NDrawer>
</template>
