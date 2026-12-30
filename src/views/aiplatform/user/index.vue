<script setup lang="tsx">
/**
 * AI 平台平台用户列表页（#137，新叶 380，`/aiplatform/user`，读码 `user:read`）。
 *
 * 面向运营用户：列表展示显示名、登录标识（带方式名）、账户 ID、注册时间、余额（元）、名下项目数；
 * 按显示名或任一登录标识关键字搜索（大小写不敏感，服务端裁决）；分页 1-based 新在前（TSID 倒序，
 * 服务端定死、端侧不重排）；不提供封禁／改密等平台没有的能力。行「详情」跳独立详情页
 * `/aiplatform/user/:accountId`。无读码不发请求、呈现 403 无权提示。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NTag } from 'naive-ui';
import { USER_READ_AUTH, loginProviderFallbackLabel } from '@/constants/aiplatform';
import { fetchGetAiplatformUserList } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { useAppStore } from '@/store/modules/app';
import { useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatCount, formatDateTime, formatMoney } from '@/utils/common';
import AiplatformUserSearch from './modules/user-search.vue';

defineOptions({ name: 'AiplatformUser' });

const router = useRouter();
const appStore = useAppStore();
const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(USER_READ_AUTH));

/** 搜索参数 = 分页 + 当前 keyword（UserSearch 清洗后并入）。 */
const searchParams = ref<Api.Aiplatform.UserSearchParams>({ page: 1, size: 10 });

/** 登录方式标签：providerName 直读，缺省按码兜底（1=OIDC 2=EMAIL 3=PHONE）。 */
function providerLabel(item: Api.Aiplatform.LoginIdentifier): string {
  if (item.providerName) return item.providerName;
  const key = loginProviderFallbackLabel[item.provider];
  return key ? $t(key) : String(item.provider);
}

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetAiplatformUserList(searchParams.value),
    immediate: canRead.value,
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
        key: 'displayName',
        title: $t('page.aiplatform.user.displayName'),
        align: 'center',
        minWidth: 120,
        render: row => row.displayName
      },
      {
        key: 'loginIdentifiers',
        title: $t('page.aiplatform.user.loginIdentifiers'),
        align: 'left',
        minWidth: 260,
        render: row => {
          const list = row.loginIdentifiers ?? [];
          if (list.length === 0) return <span class="text-#999">-</span>;
          return (
            <div class="user-login-identifiers flex-col gap-4px py-2px">
              {list.map((item, idx) => (
                <div key={`${row.accountId}-${idx}`} class="flex flex-wrap items-center gap-6px">
                  <NTag type="info" size="small" bordered={false}>
                    {providerLabel(item)}
                  </NTag>
                  <span class="font-mono text-12px">{item.identifier}</span>
                </div>
              ))}
            </div>
          );
        }
      },
      {
        key: 'accountId',
        title: $t('page.aiplatform.user.accountId'),
        align: 'center',
        width: 190,
        render: row => <span class="font-mono">{row.accountId}</span>
      },
      {
        key: 'createdAt',
        title: $t('page.aiplatform.user.createdAt'),
        align: 'center',
        width: 170,
        render: row => formatDateTime(row.createdAt)
      },
      {
        key: 'balance',
        title: $t('page.aiplatform.user.balance'),
        align: 'right',
        width: 140,
        render: row => <span class="user-balance font-mono">{formatMoney(row.balance)}</span>
      },
      {
        key: 'projectCount',
        title: $t('page.aiplatform.user.projectCount'),
        align: 'right',
        width: 110,
        render: row => <span class="font-mono">{formatCount(row.projectCount)}</span>
      },
      {
        key: 'operate',
        title: $t('common.operate'),
        align: 'center',
        width: 100,
        fixed: 'right',
        render: row => (
          <NButton type="primary" ghost size="small" class="user-detail-btn" onClick={() => openDetail(row.accountId)}>
            {$t('page.aiplatform.user.detail')}
          </NButton>
        )
      }
    ]
  });

function getRowKey(row: Api.Aiplatform.UserSummary) {
  return row.accountId;
}

/** 接筛选条提交：并入新筛选（空 keyword 不出站），回到第一页。 */
function handleSearch(filter: Api.Aiplatform.UserFilter) {
  const next: Api.Aiplatform.UserSearchParams = {
    page: searchParams.value.page,
    size: searchParams.value.size
  };
  const keyword = filter.keyword?.trim();
  if (keyword) next.keyword = keyword;
  searchParams.value = next;
  getDataByPage(1);
}

function openDetail(accountId: string) {
  router.push(`/aiplatform/user/${accountId}`);
}
</script>

<template>
  <div class="aiplatform-user-page min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper">
      <NResult status="403" size="small" :title="$t('page.aiplatform.user.noPermission')" />
    </NCard>

    <template v-else>
      <AiplatformUserSearch @search="handleSearch" />
      <NCard :title="$t('page.aiplatform.user.listTitle')" :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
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
          class="user-table sm:h-full"
          :columns="columns"
          :data="data"
          size="small"
          :flex-height="!appStore.isMobile"
          :scroll-x="scrollX"
          :loading="loading"
          remote
          :row-key="getRowKey"
          :pagination="mobilePagination"
        >
          <template #empty>
            <NEmpty :description="$t('page.aiplatform.user.empty')" />
          </template>
        </NDataTable>
      </NCard>
    </template>
  </div>
</template>
