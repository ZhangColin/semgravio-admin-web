<script setup lang="tsx">
/**
 * 余额池页签（#139）——`GET /billing/pools`：kind（1=账户池 2=项目池）切换、keyword（显示名／登录标识
 * 或项目名）搜索、分页 1-based 新在前；行展示池 ID、池类型、账户／项目名（可点击跳对应详情页）、
 * 余额（元两位小数，可为负）。点池（整行或「查看流水」）打开流水抽屉（`GET /billing/entries`）。
 * 无读码时父页不挂载本签（零请求）。
 */
import { ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NTag } from 'naive-ui';
import { fetchGetAiplatformBillingPools } from '@/service/api';
import { useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatMoney } from '@/utils/common';
import BillingEntriesDrawer from './billing-entries-drawer.vue';

defineOptions({ name: 'BillingPoolsPane' });

const router = useRouter();

const kind = ref<Api.Aiplatform.BillingPoolKind>(1);
const keywordInput = ref('');
/** 已提交的 keyword（与输入框解耦——切 kind 时沿用当前已生效的关键词）。 */
const appliedKeyword = ref('');
const searchParams = ref<Api.Aiplatform.BillingPoolSearchParams>({ page: 1, size: 10, kind: 1 });

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetAiplatformBillingPools(searchParams.value),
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
        key: 'poolId',
        title: $t('page.aiplatform.billing.pools.poolId'),
        align: 'center',
        width: 190,
        render: row => <span class="billing-pool-id font-mono">{row.poolId}</span>
      },
      {
        key: 'kindName',
        title: $t('page.aiplatform.billing.pools.kind'),
        align: 'center',
        width: 100,
        render: row => (
          <NTag type={row.kind === 1 ? 'info' : 'warning'} size="small">
            {row.kindName}
          </NTag>
        )
      },
      {
        key: 'accountName',
        title: $t('page.aiplatform.billing.pools.account'),
        align: 'center',
        minWidth: 130,
        render: row => {
          if (row.accountId) {
            return (
              <NButton
                text
                type="primary"
                class="billing-pool-account-link"
                onClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  router.push(`/aiplatform/user/${row.accountId}`);
                }}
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
        title: $t('page.aiplatform.billing.pools.project'),
        align: 'center',
        minWidth: 160,
        render: row => {
          if (row.projectId) {
            return (
              <NButton
                text
                type="primary"
                class="billing-pool-project-link"
                onClick={(event: MouseEvent) => {
                  event.stopPropagation();
                  router.push(`/aiplatform/project/${row.projectId}`);
                }}
              >
                {row.projectName ?? row.projectId}
              </NButton>
            );
          }
          return <span class="text-#999">—</span>;
        }
      },
      {
        key: 'balance',
        title: $t('page.aiplatform.billing.pools.balance'),
        align: 'right',
        width: 140,
        render: row => <span class="billing-pool-balance font-mono">{formatMoney(row.balance)}</span>
      },
      {
        key: 'currency',
        title: $t('page.aiplatform.billing.pools.currency'),
        align: 'center',
        width: 80,
        render: row => row.currency
      },
      {
        key: 'operate',
        title: $t('page.aiplatform.billing.pools.operate'),
        align: 'center',
        width: 110,
        fixed: 'right',
        render: row => (
          <NButton
            type="primary"
            ghost
            size="small"
            class="billing-pool-entries-btn"
            onClick={(event: MouseEvent) => {
              event.stopPropagation();
              openEntries(row);
            }}
          >
            {$t('page.aiplatform.billing.pools.viewEntries')}
          </NButton>
        )
      }
    ]
  });

/* ---- 流水抽屉（点池看对应流水） ---- */
const entriesVisible = ref(false);
const entriesPool = ref<Api.Aiplatform.BillingPool | null>(null);

function openEntries(row: Api.Aiplatform.BillingPool) {
  entriesPool.value = row;
  entriesVisible.value = true;
}

/** 整行可点 → 看该池流水（账户/项目链接已 stopPropagation，不会误开抽屉）。 */
function poolRowProps(row: Api.Aiplatform.BillingPool) {
  return {
    style: 'cursor: pointer;',
    onClick: () => openEntries(row)
  };
}

function getRowKey(row: Api.Aiplatform.BillingPool) {
  return row.poolId;
}

/** 组装查询（空 keyword 不出站；回到第 1 页）。 */
function applySearch(kindValue: Api.Aiplatform.BillingPoolKind, keywordValue: string) {
  const next: Api.Aiplatform.BillingPoolSearchParams = {
    page: 1,
    size: searchParams.value.size,
    kind: kindValue
  };
  const keyword = keywordValue.trim();
  if (keyword) next.keyword = keyword;
  searchParams.value = next;
  getDataByPage(1);
}

function handleSearch() {
  appliedKeyword.value = keywordInput.value.trim();
  applySearch(kind.value, appliedKeyword.value);
}

function handleReset() {
  keywordInput.value = '';
  appliedKeyword.value = '';
  applySearch(kind.value, '');
}

watch(kind, value => {
  applySearch(value, appliedKeyword.value);
});
</script>

<template>
  <div class="billing-pools-pane flex-col-stretch gap-16px">
    <NCard
      :title="$t('page.aiplatform.billing.pools.filterTitle')"
      :bordered="false"
      size="small"
      class="card-wrapper billing-pools-search"
    >
      <NForm label-placement="left" inline :show-feedback="false">
        <NFormItem :label="$t('page.aiplatform.billing.pools.kind')">
          <NRadioGroup v-model:value="kind" class="billing-kind-radio">
            <NRadioButton :value="1">{{ $t('page.aiplatform.billing.pools.kindAccount') }}</NRadioButton>
            <NRadioButton :value="2">{{ $t('page.aiplatform.billing.pools.kindProject') }}</NRadioButton>
          </NRadioGroup>
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.billing.pools.keyword')" path="keyword">
          <NInput
            v-model:value="keywordInput"
            class="billing-keyword-input w-280px"
            :placeholder="$t('page.aiplatform.billing.pools.keywordPlaceholder')"
            clearable
            @keyup.enter="handleSearch"
          />
        </NFormItem>
        <NFormItem>
          <NButton type="primary" ghost class="billing-search-btn" @click="handleSearch">
            {{ $t('common.search') }}
          </NButton>
          <NButton quaternary class="billing-reset-btn ml-12px" @click="handleReset">
            {{ $t('common.reset') }}
          </NButton>
        </NFormItem>
      </NForm>
    </NCard>

    <NCard
      :title="$t('page.aiplatform.billing.pools.listTitle')"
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
        class="billing-pools-table"
        :columns="columns"
        :data="data"
        size="small"
        :scroll-x="scrollX"
        :loading="loading"
        remote
        :row-key="getRowKey"
        :row-props="poolRowProps"
        :pagination="mobilePagination"
      >
        <template #empty>
          <NEmpty :description="$t('page.aiplatform.billing.pools.empty')" />
        </template>
      </NDataTable>
    </NCard>

    <BillingEntriesDrawer v-model:visible="entriesVisible" :pool="entriesPool" />
  </div>
</template>
