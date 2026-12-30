<script setup lang="tsx">
/**
 * 用户详情「操作记录」页签（#137）——`GET /users/{accountId}/billing/actions`：
 * 谁（operatorName）、何时（createdAt）、做了什么（actionTypeName／amount）、前后余额
 * （balanceBefore／balanceAfter）＋ detail 原样摘要（手动充值=实到金额/到账时间/依据；
 * 余额调整=原因；赠送达 null 显示 —）。新在前（服务端定序）；写口成功后父页递增 refreshToken
 * 触发本签重查（新动作落顶＝回执后刷新）。
 */
import { ref, watch } from 'vue';
import { NEmpty, NTag } from 'naive-ui';
import { fetchGetAiplatformUserBillingActions } from '@/service/api';
import { useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime, formatMoney, formatSignedMoney } from '@/utils/common';

defineOptions({ name: 'UserBillingActionsPane' });

const props = defineProps<{
  accountId: string;
  refreshToken: number;
}>();

const searchParams = ref<{ page: number; size: number }>({ page: 1, size: 10 });

const ACTION_TAG_TYPE: Record<number, 'success' | 'info' | 'warning' | 'default'> = {
  1: 'success',
  2: 'info',
  3: 'warning',
  4: 'default'
};

/** detail 原样摘要条目（按契约三族展开；未知键原样 JSON 兜底）。 */
function detailParts(detail?: Api.Aiplatform.BillingActionDetail | null): string[] {
  if (!detail) return [];
  const parts: string[] = [];
  if (detail.reason) parts.push(`${$t('page.aiplatform.user.actions.detailReason')}：${detail.reason}`);
  if (detail.receivedAmount != null) {
    parts.push(`${$t('page.aiplatform.user.actions.detailReceivedAmount')}：${formatMoney(detail.receivedAmount)}`);
  }
  if (detail.receivedAt) {
    parts.push(`${$t('page.aiplatform.user.actions.detailReceivedAt')}：${formatDateTime(detail.receivedAt)}`);
  }
  if (detail.evidence) parts.push(`${$t('page.aiplatform.user.actions.detailEvidence')}：${detail.evidence}`);
  return parts;
}

function formatAmount(value: string | null) {
  return value == null ? '—' : formatSignedMoney(value);
}

function formatBalance(value: string | null) {
  return value == null ? '—' : formatMoney(value);
}

const { columns, data, getDataByPage, loading, mobilePagination, scrollX } = useNaivePaginatedTable({
  api: () => fetchGetAiplatformUserBillingActions(props.accountId, searchParams.value),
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
      title: $t('page.aiplatform.user.actions.createdAt'),
      align: 'center',
      width: 170,
      render: row => formatDateTime(row.createdAt)
    },
    {
      key: 'actionTypeName',
      title: $t('page.aiplatform.user.actions.actionTypeName'),
      align: 'center',
      width: 110,
      render: row => (
        <NTag type={ACTION_TAG_TYPE[row.actionType] ?? 'default'} size="small">
          {row.actionTypeName}
        </NTag>
      )
    },
    {
      key: 'amount',
      title: $t('page.aiplatform.user.actions.amount'),
      align: 'right',
      width: 130,
      render: row => <span class="user-action-amount font-mono">{formatAmount(row.amount)}</span>
    },
    {
      key: 'balanceBefore',
      title: $t('page.aiplatform.user.actions.balanceBefore'),
      align: 'right',
      width: 130,
      render: row => <span class="font-mono">{formatBalance(row.balanceBefore)}</span>
    },
    {
      key: 'balanceAfter',
      title: $t('page.aiplatform.user.actions.balanceAfter'),
      align: 'right',
      width: 130,
      render: row => <span class="user-action-balance-after font-mono">{formatBalance(row.balanceAfter)}</span>
    },
    {
      key: 'detail',
      title: $t('page.aiplatform.user.actions.detail'),
      align: 'left',
      minWidth: 240,
      render: row => {
        const parts = detailParts(row.detail);
        if (parts.length === 0) {
          return row.detail ? (
            <span class="break-all font-mono text-12px">{JSON.stringify(row.detail)}</span>
          ) : (
            <span class="text-#999">—</span>
          );
        }
        return (
          <div class="flex-col gap-2px text-12px">
            {parts.map((part, idx) => (
              <span key={`${row.id}-${idx}`}>{part}</span>
            ))}
          </div>
        );
      }
    },
    {
      key: 'operatorName',
      title: $t('page.aiplatform.user.actions.operator'),
      align: 'center',
      width: 110,
      render: row => row.operatorName ?? '—'
    }
  ]
});

function getRowKey(row: Api.Aiplatform.BillingActionRecord) {
  return row.id;
}

/** 写口成功后重查（回第一页看新动作）。 */
watch(
  () => props.refreshToken,
  () => getDataByPage(1)
);
</script>

<template>
  <NDataTable
    class="user-actions-table"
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
      <NEmpty :description="$t('page.aiplatform.user.actions.empty')" />
    </template>
  </NDataTable>
</template>
