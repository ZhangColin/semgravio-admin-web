<script setup lang="tsx">
/**
 * 待核验付款清单页（#142，本地非菜单路由 `/aiplatform/payment/pending`，与工作台
 * `pendingPaymentVouchers.entry.routePath` 一致；带返回／面包屑、可直达）。
 *
 * 面向运营用户的跨订单待核验节点清单：读 `GET /api/admin/aiplatform/payment-nodes/pending`
 * （`payment:read` 门控——无码不发请求、呈现无权提示）。分页 1-based 直传；服务端按最近凭证
 * 上传时间 `submittedAt` 升序（等待最久在前，同刻 nodeId 升序）定死——端侧原样呈现不重排；
 * 无待核验节点空页 200 呈现空态。
 *
 * 行字段：订单号、项目名（可点击跳项目详情）、归属账号（账号可点击跳平台用户详情、访客不可点
 * 仅显示 ownerKindName）、合同号、付款节点名／节点 ID、应付／累计已核到账／还需支付（分→元）、
 * 凭证张数、提交时间（格式化）。
 *
 * 交互：行点击直达订单详情付款核验签（`?tab=payment&nodeId=` 定位高亮目标节点；核验／打回在
 * 付款核验签完成——本页无写按钮）；工作台条目带 `?orderId=&nodeId=` 进入时高亮并滚动入视目标行；
 * 返回按钮回工作台。
 */
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NResult } from 'naive-ui';
import { PAYMENT_READ_AUTH } from '@/constants/aiplatform';
import { fetchGetAiplatformPendingPaymentNodes } from '@/service/api';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime, formatMoney } from '@/utils/common';

defineOptions({ name: 'AiplatformPendingPayment' });

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(PAYMENT_READ_AUTH));

/** 分页参数（1-based 直传；本页无筛选维度——排序服务端定死）。 */
const searchParams = ref<Api.Aiplatform.PendingPaymentNodeSearchParams>({ page: 1, size: 10 });

const { columns, data, getData, loading, mobilePagination, scrollX } = useNaivePaginatedTable({
  api: () => fetchGetAiplatformPendingPaymentNodes(searchParams.value),
  immediate: canRead.value,
  transform: response => {
    const { data: resData, error } = response;
    if (!error && resData) {
      return {
        data: resData.items ?? [],
        pageNum: resData.page ?? searchParams.value.page,
        pageSize: resData.size ?? searchParams.value.size,
        total: Number(resData.total ?? 0)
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
      key: 'orderId',
      title: $t('page.aiplatform.payment.pendingColumn.orderId'),
      align: 'center',
      width: 170,
      render: row => <span class="pending-order-id font-mono">{row.orderId}</span>
    },
    {
      key: 'projectName',
      title: $t('page.aiplatform.payment.pendingColumn.projectName'),
      align: 'center',
      minWidth: 160,
      render: row =>
        row.projectName && row.projectId ? (
          <NButton
            text
            type="primary"
            class="pending-project-link"
            onClick={(event: MouseEvent) => {
              event.stopPropagation();
              router.push(`/aiplatform/project/${row.projectId}`);
            }}
          >
            {row.projectName}
          </NButton>
        ) : (
          <span class="pending-project-name text-#999">{row.projectName ?? '-'}</span>
        )
    },
    {
      key: 'ownerDisplayName',
      title: $t('page.aiplatform.payment.pendingColumn.owner'),
      align: 'center',
      width: 120,
      render: row => {
        if (row.ownerKind === 1 && row.ownerAccountId) {
          return (
            <NButton
              text
              type="primary"
              class="pending-owner-link"
              onClick={(event: MouseEvent) => {
                event.stopPropagation();
                router.push(`/aiplatform/user/${row.ownerAccountId}`);
              }}
            >
              {row.ownerDisplayName ?? row.ownerAccountId}
            </NButton>
          );
        }
        return (
          <span class="pending-owner-guest text-#999">
            {row.ownerKindName || $t('page.aiplatform.payment.ownerGuest')}
          </span>
        );
      }
    },
    {
      key: 'contractNo',
      title: $t('page.aiplatform.payment.pendingColumn.contractNo'),
      align: 'center',
      width: 130,
      render: row => <span class="pending-contract-no font-mono">{row.contractNo}</span>
    },
    {
      key: 'nodeName',
      title: $t('page.aiplatform.payment.pendingColumn.nodeName'),
      align: 'center',
      minWidth: 120,
      render: row => <span class="pending-node-name">{row.nodeName}</span>
    },
    {
      key: 'nodeId',
      title: $t('page.aiplatform.payment.pendingColumn.nodeId'),
      align: 'center',
      width: 180,
      render: row => <span class="pending-node-id font-mono text-12px">{row.nodeId}</span>
    },
    {
      key: 'amount',
      title: $t('page.aiplatform.payment.pendingColumn.amount'),
      align: 'right',
      width: 110,
      render: row => <span class="pending-amount">{formatMoney(row.amount)}</span>
    },
    {
      key: 'settledAmount',
      title: $t('page.aiplatform.payment.pendingColumn.settledAmount'),
      align: 'right',
      width: 120,
      render: row => <span class="pending-settled">{formatMoney(row.settledAmount)}</span>
    },
    {
      key: 'remainingAmount',
      title: $t('page.aiplatform.payment.pendingColumn.remainingAmount'),
      align: 'right',
      width: 110,
      render: row => <span class="pending-remaining">{formatMoney(row.remainingAmount)}</span>
    },
    {
      key: 'voucherCount',
      title: $t('page.aiplatform.payment.pendingColumn.voucherCount'),
      align: 'center',
      width: 90,
      render: row => <span class="pending-voucher-count font-mono">{row.voucherCount}</span>
    },
    {
      key: 'submittedAt',
      title: $t('page.aiplatform.payment.pendingColumn.submittedAt'),
      align: 'center',
      width: 160,
      render: row => <span class="pending-submitted-at">{formatDateTime(row.submittedAt)}</span>
    }
  ]
});

function getRowKey(row: Api.Aiplatform.PendingPaymentNodeRow) {
  return `${row.orderId}-${row.nodeId}`;
}

/* ---- 目标行定位（工作台条目带 ?orderId=&nodeId= 进入——高亮并滚动入视） ---- */
const targetOrderId = computed(() => (typeof route.query.orderId === 'string' ? route.query.orderId : ''));
const targetNodeId = computed(() => (typeof route.query.nodeId === 'string' ? route.query.nodeId : ''));

function isTargetRow(row: Api.Aiplatform.PendingPaymentNodeRow) {
  if (!targetNodeId.value) return false;
  if (row.nodeId !== targetNodeId.value) return false;
  return !targetOrderId.value || row.orderId === targetOrderId.value;
}

function rowClassName(row: Api.Aiplatform.PendingPaymentNodeRow) {
  return isTargetRow(row) ? 'pending-payment-row pending-payment-row--target' : 'pending-payment-row';
}

async function scrollToTargetRow() {
  if (!targetNodeId.value) return;
  await nextTick();
  const target = document.querySelector('.pending-payment-row--target');
  target?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

watch(
  data,
  () => {
    scrollToTargetRow();
  },
  { immediate: true }
);

watch([targetOrderId, targetNodeId], () => {
  scrollToTargetRow();
});

/* ---- 行点击：直达订单详情付款核验签（带 nodeId 定位；核验／打回在该签完成） ---- */
function openOrderDetail(row: Api.Aiplatform.PendingPaymentNodeRow) {
  router.push({ path: `/aiplatform/order/${row.orderId}`, query: { tab: 'payment', nodeId: row.nodeId } });
}

function rowProps(row: Api.Aiplatform.PendingPaymentNodeRow) {
  return {
    style: 'cursor: pointer',
    onClick: () => openOrderDetail(row)
  };
}

function goBack() {
  router.push('/workbench');
}
</script>

<template>
  <div class="pending-payment-page min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper pending-payment-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.payment.pendingNoPermission')" />
    </NCard>

    <template v-else>
      <!-- 头部：返回工作台＋页面标题 -->
      <NCard :bordered="false" size="small" class="card-wrapper pending-payment-header">
        <div class="flex flex-wrap items-center justify-between gap-12px">
          <div class="flex flex-wrap items-center gap-12px">
            <NButton class="pending-payment-back-btn" size="small" quaternary @click="goBack">
              {{ $t('page.aiplatform.payment.pendingBack') }}
            </NButton>
            <span class="pending-payment-title text-16px font-500">
              {{ $t('page.aiplatform.payment.pendingTitle') }}
            </span>
          </div>
        </div>
      </NCard>

      <NCard
        :title="$t('page.aiplatform.payment.pendingListTitle')"
        :bordered="false"
        size="small"
        class="card-wrapper pending-payment-list-card sm:flex-1-hidden"
      >
        <template #header-extra>
          <NButton size="small" :loading="loading" @click="getData">
            {{ $t('common.refresh') }}
          </NButton>
        </template>
        <NDataTable
          class="pending-payment-table sm:h-full"
          :columns="columns"
          :data="data"
          size="small"
          :flex-height="!appStore.isMobile"
          :scroll-x="scrollX"
          :loading="loading"
          remote
          :row-key="getRowKey"
          :row-class-name="rowClassName"
          :row-props="rowProps"
          :pagination="mobilePagination"
        >
          <template #empty>
            <NEmpty
              class="pending-payment-empty"
              size="small"
              :description="$t('page.aiplatform.payment.pendingEmpty')"
            />
          </template>
        </NDataTable>
      </NCard>
    </template>
  </div>
</template>
