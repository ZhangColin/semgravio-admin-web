<script setup lang="tsx">
/**
 * 操作记录页签（#139）——`GET /billing/actions` 全平台运营操作记录（分页 1-based 新在前）：
 * actionType（1=赠送 2=手动充值 3=余额调整 4=扣减源调整，可清空）筛选；行含时间、操作类型、
 * 账户／项目（关联名字可点击跳对应详情页）、带符号金额、变动前／变动后余额、detail 原样（JSON
 * 原文直出，null 显示 —）、操作者。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NSelect, NTag } from 'naive-ui';
import { billingActionTypeOptions } from '@/constants/aiplatform';
import { fetchGetAiplatformBillingActions } from '@/service/api';
import { useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime, formatMoney, formatSignedMoney } from '@/utils/common';

defineOptions({ name: 'BillingActionsPane' });

const router = useRouter();

const ACTION_TAG_TYPE: Record<number, 'success' | 'info' | 'warning' | 'default'> = {
  1: 'success',
  2: 'info',
  3: 'warning',
  4: 'default'
};

const actionType = ref<Api.Aiplatform.BillingActionType | null>(null);
const actionTypeSelectOptions = computed(() =>
  billingActionTypeOptions.map(opt => ({ ...opt, label: $t(opt.label) }))
);

const searchParams = ref<{ page: number; size: number }>({ page: 1, size: 10 });

function buildQuery(): Api.Aiplatform.BillingActionSearchParams {
  const params: Api.Aiplatform.BillingActionSearchParams = {
    page: searchParams.value.page,
    size: searchParams.value.size
  };
  if (actionType.value !== null) params.actionType = actionType.value;
  return params;
}

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetAiplatformBillingActions(buildQuery()),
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
        title: $t('page.aiplatform.billing.actions.createdAt'),
        align: 'center',
        width: 170,
        render: row => formatDateTime(row.createdAt)
      },
      {
        key: 'actionTypeName',
        title: $t('page.aiplatform.billing.actions.actionTypeName'),
        align: 'center',
        width: 110,
        render: row => (
          <NTag type={ACTION_TAG_TYPE[row.actionType] ?? 'default'} size="small">
            {row.actionTypeName}
          </NTag>
        )
      },
      {
        key: 'accountName',
        title: $t('page.aiplatform.billing.actions.account'),
        align: 'center',
        minWidth: 110,
        render: row => {
          if (row.accountId) {
            return (
              <NButton
                text
                type="primary"
                class="billing-action-account-link"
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
        title: $t('page.aiplatform.billing.actions.project'),
        align: 'center',
        minWidth: 150,
        render: row => {
          if (row.projectId) {
            return (
              <NButton
                text
                type="primary"
                class="billing-action-project-link"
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
        key: 'amount',
        title: $t('page.aiplatform.billing.actions.amount'),
        align: 'right',
        width: 130,
        render: row =>
          row.amount === null ? (
            <span class="text-#999">—</span>
          ) : (
            <span class="billing-action-amount font-mono">{formatSignedMoney(row.amount)}</span>
          )
      },
      {
        key: 'balanceBefore',
        title: $t('page.aiplatform.billing.actions.balanceBefore'),
        align: 'right',
        width: 130,
        render: row =>
          row.balanceBefore === null ? (
            <span class="text-#999">—</span>
          ) : (
            <span class="billing-action-balance-before font-mono">{formatMoney(row.balanceBefore)}</span>
          )
      },
      {
        key: 'balanceAfter',
        title: $t('page.aiplatform.billing.actions.balanceAfter'),
        align: 'right',
        width: 130,
        render: row =>
          row.balanceAfter === null ? (
            <span class="text-#999">—</span>
          ) : (
            <span class="billing-action-balance-after font-mono">{formatMoney(row.balanceAfter)}</span>
          )
      },
      {
        key: 'detail',
        title: $t('page.aiplatform.billing.actions.detail'),
        align: 'left',
        minWidth: 260,
        render: row =>
          row.detail === null ? (
            <span class="text-#999">—</span>
          ) : (
            <span class="billing-action-detail break-all font-mono text-12px">{JSON.stringify(row.detail)}</span>
          )
      },
      {
        key: 'operatorName',
        title: $t('page.aiplatform.billing.actions.operator'),
        align: 'center',
        width: 110,
        render: row => row.operatorName ?? '—'
      }
    ]
  });

function getRowKey(row: Api.Aiplatform.BillingActionRecord) {
  return row.id;
}

function handleActionTypeChange(value: Api.Aiplatform.BillingActionType | null) {
  actionType.value = value;
  getDataByPage(1);
}
</script>

<template>
  <div class="billing-actions-pane flex-col-stretch gap-16px">
    <NCard
      :title="$t('page.aiplatform.billing.actions.filterTitle')"
      :bordered="false"
      size="small"
      class="card-wrapper billing-actions-search"
    >
      <NForm label-placement="left" inline :show-feedback="false">
        <NFormItem :label="$t('page.aiplatform.billing.actions.actionType')">
          <NSelect
            class="billing-actions-type-select w-220px"
            :value="actionType"
            :options="actionTypeSelectOptions"
            :placeholder="$t('page.aiplatform.billing.actions.actionTypePlaceholder')"
            clearable
            @update:value="handleActionTypeChange"
          />
        </NFormItem>
      </NForm>
    </NCard>

    <NCard
      :title="$t('page.aiplatform.billing.actions.listTitle')"
      :bordered="false"
      size="small"
      class="card-wrapper"
    >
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
        class="billing-actions-table"
        :columns="columns"
        :data="data"
        size="small"
        :scroll-x="scrollX"
        :loading="loading"
        remote
        :row-key="getRowKey"
        :pagination="mobilePagination"
      >
        <template #empty>
          <NEmpty :description="$t('page.aiplatform.billing.actions.empty')" />
        </template>
      </NDataTable>
    </NCard>
  </div>
</template>
