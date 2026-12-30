<script setup lang="tsx">
/**
 * 用户详情「余额与流水」页签（#137）——`GET /users/{accountId}/billing/entries`：
 * 新在前（服务端定序）；金额带正负号展示、变动后余额可为负；入账来源仅入账行有值（1=自助充值
 * 2=赠送 3=手动充值；扣减／调整为 null 显示 —）。分页 1-based；写口成功后父页递增 refreshToken
 * 触发本签重查（新流水落顶）。
 */
import { ref, watch } from 'vue';
import { NEmpty, NTag } from 'naive-ui';
import { fetchGetAiplatformUserBillingEntries } from '@/service/api';
import { useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime, formatMoney, formatSignedMoney } from '@/utils/common';

defineOptions({ name: 'UserBillingEntriesPane' });

const props = defineProps<{
  accountId: string;
  refreshToken: number;
}>();

const searchParams = ref<{ page: number; size: number }>({ page: 1, size: 10 });

const KIND_TAG_TYPE: Record<number, 'success' | 'error' | 'warning'> = {
  1: 'success',
  2: 'error',
  3: 'warning'
};

const { columns, data, getDataByPage, loading, mobilePagination, scrollX } = useNaivePaginatedTable({
  api: () => fetchGetAiplatformUserBillingEntries(props.accountId, searchParams.value),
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
      title: $t('page.aiplatform.user.entries.createdAt'),
      align: 'center',
      width: 170,
      render: row => formatDateTime(row.createdAt)
    },
    {
      key: 'kindName',
      title: $t('page.aiplatform.user.entries.kindName'),
      align: 'center',
      width: 100,
      render: row => (
        <NTag type={KIND_TAG_TYPE[row.kind] ?? 'default'} size="small">
          {row.kindName}
        </NTag>
      )
    },
    {
      key: 'sourceName',
      title: $t('page.aiplatform.user.entries.sourceName'),
      align: 'center',
      width: 110,
      render: row => row.sourceName ?? '—'
    },
    {
      key: 'amount',
      title: $t('page.aiplatform.user.entries.amount'),
      align: 'right',
      width: 130,
      render: row => <span class="user-entry-amount font-mono">{formatSignedMoney(row.amount)}</span>
    },
    {
      key: 'balanceAfter',
      title: $t('page.aiplatform.user.entries.balanceAfter'),
      align: 'right',
      width: 140,
      render: row => <span class="user-entry-balance-after font-mono">{formatMoney(row.balanceAfter)}</span>
    },
    {
      key: 'projectName',
      title: $t('page.aiplatform.user.entries.projectName'),
      align: 'center',
      minWidth: 140,
      render: row => row.projectName ?? '—'
    },
    {
      key: 'note',
      title: $t('page.aiplatform.user.entries.note'),
      align: 'left',
      minWidth: 160,
      render: row => row.note ?? '—'
    },
    {
      key: 'operatorName',
      title: $t('page.aiplatform.user.entries.operator'),
      align: 'center',
      width: 110,
      render: row => row.operatorName ?? '—'
    }
  ]
});

function getRowKey(row: Api.Aiplatform.BillingEntry) {
  return row.entryId;
}

/** 写口成功后重查（回第一页看新流水）。 */
watch(
  () => props.refreshToken,
  () => getDataByPage(1)
);
</script>

<template>
  <NDataTable
    class="user-entries-table"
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
      <NEmpty :description="$t('page.aiplatform.user.entries.empty')" />
    </template>
  </NDataTable>
</template>
