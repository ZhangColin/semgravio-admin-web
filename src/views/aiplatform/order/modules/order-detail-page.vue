<script setup lang="ts">
/**
 * 订单详情独立页（#140，本地非菜单路由 `/aiplatform/order/:orderId`，带返回／面包屑、可直达）。
 *
 * 头部：返回订单列表按钮、订单号与状态标签。两页签（query `?tab=basic|payment` 直达／刷新保留，
 * 缺省首签 basic）：基本信息（操作行按态×写码门控、基本字段含归属人四字段——账号可点跳平台用户
 * 详情、访客不可点，项目名可点跳项目详情、价目史、PRD 快照）／付款核验（payment:read 门控显隐，
 * 内嵌 PaymentPlanPane；query `nodeId` 透传定位节点）。读码 `order:read` 门控：无码不发请求并呈现
 * 无权提示；详情失败（404 ORD_001 等）原文页内展示。
 *
 * 订单常规写口（报价／改价、范围录入、取消、重试归档）挂 `order:write`；创建合同挂 `contract:write`
 * （按钮常给——在场/可建由服务端 409 裁决透传）；下载源码包走读码 `order:read`。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NDataTable, NResult, NSpin, NTabPane, NTabs, NTag } from 'naive-ui';
import type { TableColumns } from 'naive-ui/es/data-table/src/interface';
import {
  CONTRACT_CREATE_AUTH,
  ORDER_DETAIL_TABS,
  ORDER_READ_AUTH,
  ORDER_WRITE_AUTH,
  PAYMENT_READ_AUTH,
  orderDeliverableTypeTagColor,
  orderStatusTagColor
} from '@/constants/aiplatform';
import type { OrderDetailTab } from '@/constants/aiplatform';
import {
  fetchCreateAiplatformContractForOrder,
  fetchDownloadOrderSourcePackage,
  fetchGetAiplatformOrder,
  fetchRetryArchiveAiplatformOrder
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { useQueryTab } from '@/hooks/common/query-tab';
import { $t } from '@/locales';
import { formatDateTime, formatMoney, saveBlobFile } from '@/utils/common';
import PaymentPlanPane from './payment-plan-pane.vue';
import OrderQuoteModal from './quote-modal.vue';
import OrderCancelModal from './cancel-modal.vue';
import OrderScopeModal from './order-scope-modal.vue';

defineOptions({ name: 'AiplatformOrderDetail' });

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

const canRead = computed(() => hasAuth(ORDER_READ_AUTH));
const canWrite = computed(() => hasAuth(ORDER_WRITE_AUTH));
const canDownload = computed(() => hasAuth(ORDER_READ_AUTH));
const canCreateContract = computed(() => hasAuth(CONTRACT_CREATE_AUTH));
const canReadPayment = computed(() => hasAuth(PAYMENT_READ_AUTH));

const orderId = computed(() => {
  const raw = route.params.orderId;
  return Array.isArray(raw) ? (raw[0] ?? '') : String(raw ?? '');
});

const nodeId = computed(() => {
  const raw = route.query.nodeId;
  return typeof raw === 'string' ? raw : '';
});

const { activeTab, setTab } = useQueryTab<OrderDetailTab>(ORDER_DETAIL_TABS, 'basic');

/** 有读码门控的页签（payment 无读码不渲染；深链指向不可见页签时回落基本信息）。 */
const visibleTabs = computed<OrderDetailTab[]>(() => {
  const tabs: OrderDetailTab[] = ['basic'];
  if (canReadPayment.value) tabs.push('payment');
  return tabs;
});

watch(
  [visibleTabs, activeTab],
  () => {
    if (!visibleTabs.value.includes(activeTab.value)) setTab('basic');
  },
  { immediate: true }
);

const detail = ref<Api.Aiplatform.OrderDetail | null>(null);
const loading = ref(false);
const loadError = ref<string | null>(null);

async function loadDetail() {
  if (!canRead.value || !orderId.value) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformOrder(orderId.value);
  loading.value = false;
  if (error) {
    const respData = error.response?.data as { message?: string } | undefined;
    loadError.value = respData?.message ?? error.message;
    detail.value = null;
    return;
  }
  detail.value = data ?? null;
  loadError.value = null;
}

watch(
  orderId,
  () => {
    detail.value = null;
    loadError.value = null;
    loadDetail();
  },
  { immediate: true }
);

watch(canRead, readable => {
  if (readable) loadDetail();
});

function goBack() {
  router.push('/aiplatform/order');
}

function onTabUpdate(value: string | number) {
  setTab(value as OrderDetailTab);
}

/** 未支付态（1|2）：可报价/改价 + 取消 + 范围录入（order:write）；已支付（3）：可重试归档。 */
const canQuote = computed(() => {
  const d = detail.value;
  return !!d && (d.status === 1 || d.status === 2) && canWrite.value;
});
const canCancel = computed(() => {
  const d = detail.value;
  return !!d && (d.status === 1 || d.status === 2) && canWrite.value;
});
const canScope = computed(() => {
  const d = detail.value;
  return !!d && (d.status === 1 || d.status === 2) && canWrite.value;
});
const canRetryArchive = computed(() => detail.value?.status === 3 && canWrite.value);

/* ---- 报价/改价 ---- */
const quoteModalVisible = ref(false);
const quoteTarget = ref<{
  orderId: string;
  mode: 'quote' | 'requote';
  currentAmountCents: string | null;
  currentNote: string | null;
} | null>(null);

function handleQuote() {
  const d = detail.value;
  if (!d) return;
  quoteTarget.value = {
    orderId: d.id,
    mode: d.status === 2 ? 'requote' : 'quote',
    currentAmountCents: d.amount,
    currentNote: d.note
  };
  quoteModalVisible.value = true;
}

/* ---- 取消 ---- */
const cancelModalVisible = ref(false);
function handleCancel() {
  if (!detail.value) return;
  cancelModalVisible.value = true;
}

/* ---- 范围录入 ---- */
const scopeModalVisible = ref(false);
function handleScopeSuccess() {
  window.$message?.success($t('page.aiplatform.order.success.scopeEntered'));
  loadDetail();
}

/** 报价/取消写成功统一收口：toast + 回读详情。 */
function handleWriteSuccess(successKey: 'quoted' | 'cancelled') {
  window.$message?.success($t(`page.aiplatform.order.success.${successKey}`));
  loadDetail();
}

/** 重试归档：$dialog 二次确认 → 成功 toast + 回读详情。 */
function handleRetryArchive() {
  const d = detail.value;
  if (!d) return;
  window.$dialog?.warning({
    title: $t('page.aiplatform.order.confirm.retryArchive'),
    content: $t('page.aiplatform.order.confirm.target', { orderId: d.id }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error } = await fetchRetryArchiveAiplatformOrder(d.id);
      if (!error) {
        window.$message?.success($t('page.aiplatform.order.success.retried'));
        loadDetail();
      }
    }
  });
}

/**
 * 创建/重建合同（#87）：按钮常给（仅 hasAuth 门控，不按订单态/合同在场门控——服务端 409
 * ORD_024/025 等裁决透传）。$dialog 二次确认 → 无请求体 POST；成功不跳转、回执不消费。
 */
function handleCreateContract() {
  const d = detail.value;
  if (!d) return;
  window.$dialog?.warning({
    title: $t('page.aiplatform.order.createContractConfirm.title'),
    content: $t('page.aiplatform.order.createContractConfirm.tip', { orderId: d.id }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error } = await fetchCreateAiplatformContractForOrder(d.id);
      if (!error) {
        window.$message?.success($t('page.aiplatform.order.success.contractCreated'));
      }
    }
  });
}

/* ---- 源码包下载（tar.gz 无信封 blob；文件名 Content-Disposition 优先，端侧兜底） ---- */
const downloading = ref(false);

async function handleDownload() {
  const d = detail.value;
  if (!d) return;
  downloading.value = true;
  const { data, error, response } = await fetchDownloadOrderSourcePackage(d.id);
  downloading.value = false;
  if (error || !data) return;
  const disposition = String(response?.headers?.['content-disposition'] ?? '');
  const filename = /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? `${d.id}-source.tar.gz`;
  saveBlobFile(data, filename);
  window.$message?.success($t('page.aiplatform.order.success.downloaded'));
}

const priceColumns: TableColumns<Api.Aiplatform.OrderPriceEntry> = [
  {
    key: 'amount',
    title: $t('page.aiplatform.order.drawer.priceAmount'),
    align: 'right',
    width: 120,
    render: row => formatMoney(row.amount)
  },
  {
    key: 'note',
    title: $t('page.aiplatform.order.drawer.priceNote'),
    minWidth: 140,
    render: row => row.note ?? '-'
  },
  {
    key: 'operatorName',
    title: $t('page.aiplatform.order.drawer.priceOperator'),
    align: 'center',
    width: 110,
    render: row => row.operatorName ?? '-'
  },
  {
    key: 'createdAt',
    title: $t('page.aiplatform.order.drawer.priceAt'),
    align: 'center',
    width: 160,
    render: row => formatDateTime(row.createdAt)
  }
];

function goProject() {
  if (detail.value) router.push(`/aiplatform/project/${detail.value.projectId}`);
}

function goOwner() {
  const d = detail.value;
  if (d && d.ownerKind === 1 && d.ownerAccountId) router.push(`/aiplatform/user/${d.ownerAccountId}`);
}
</script>

<template>
  <div class="aiplatform-order-detail-page min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper order-detail-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.order.noPermission')" />
    </NCard>

    <template v-else>
      <!-- 头部：返回／订单详情＋订单号＋状态 -->
      <NCard :bordered="false" size="small" class="card-wrapper order-detail-header">
        <div class="flex flex-wrap items-center justify-between gap-12px">
          <div class="flex flex-wrap items-center gap-12px">
            <NButton class="order-back-btn" size="small" quaternary @click="goBack">
              {{ $t('page.aiplatform.order.back') }}
            </NButton>
            <span class="order-detail-title text-16px font-500">
              {{ $t('page.aiplatform.order.detailTitle') }}
            </span>
            <span v-if="detail" class="order-detail-id font-mono text-12px text-#999">
              {{ detail.id }}
            </span>
            <NTag
              v-if="detail"
              class="order-status-tag"
              :type="orderStatusTagColor[detail.status]"
              size="small"
            >
              {{ detail.statusName }}
            </NTag>
          </div>
        </div>
      </NCard>

      <NCard v-if="loading && !detail" :bordered="false" size="small" class="card-wrapper">
        <div class="flex-center min-h-200px">
          <NSpin />
        </div>
      </NCard>

      <NCard v-else-if="loadError && !detail" :bordered="false" size="small" class="card-wrapper order-detail-error">
        <NResult
          status="error"
          size="small"
          :title="$t('page.aiplatform.order.loadErrorTitle')"
          :description="loadError"
        />
      </NCard>

      <NCard v-else-if="detail" :bordered="false" size="small" class="card-wrapper order-detail-tabs-card">
        <NTabs :value="activeTab" type="line" @update:value="onTabUpdate">
          <!-- 基本信息＝原抽屉内容（操作行/基本信息/价目史/PRD 快照零丢失；账号档案嵌件已退场） -->
          <NTabPane name="basic" :tab="$t('page.aiplatform.order.drawer.tabs.basic')">
            <div class="flex-col-stretch gap-16px">
              <!-- 操作行：按态 + hasAuth 门控 -->
              <div class="flex flex-wrap gap-8px">
                <NButton v-if="canQuote" type="primary" size="small" class="order-action-quote" @click="handleQuote">
                  {{ detail.status === 2 ? $t('page.aiplatform.order.action.requote') : $t('page.aiplatform.order.action.quote') }}
                </NButton>
                <NButton v-if="canCancel" type="error" ghost size="small" class="order-action-cancel" @click="handleCancel">
                  {{ $t('page.aiplatform.order.action.cancel') }}
                </NButton>
                <NButton v-if="canScope" type="info" ghost size="small" class="order-action-scope" @click="scopeModalVisible = true">
                  {{ $t('page.aiplatform.order.action.scope') }}
                </NButton>
                <NButton v-if="canRetryArchive" type="warning" size="small" class="order-action-retry" @click="handleRetryArchive">
                  {{ $t('page.aiplatform.order.action.retryArchive') }}
                </NButton>
                <NButton v-if="canDownload" size="small" class="order-action-download" :loading="downloading" @click="handleDownload">
                  {{ $t('page.aiplatform.order.drawer.downloadPackage') }}
                </NButton>
                <NButton v-if="canCreateContract" type="primary" ghost size="small" class="order-action-create-contract" @click="handleCreateContract">
                  {{ $t('page.aiplatform.order.action.createContract') }}
                </NButton>
              </div>

              <!-- 基本信息 -->
              <div class="order-basic-grid grid grid-cols-[110px_1fr] gap-x-16px gap-y-10px text-14px">
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.orderId') }}</span><span class="font-mono">{{ detail.id }}</span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.projectId') }}</span><span class="font-mono">{{ detail.projectId }}</span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.projectName') }}</span>
                <span>
                  <NButton v-if="detail.projectName" text type="primary" class="order-project-link" @click="goProject">
                    {{ detail.projectName }}
                  </NButton>
                  <span v-else class="text-#999">-</span>
                </span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.owner') }}</span>
                <span>
                  <NButton
                    v-if="detail.ownerKind === 1 && detail.ownerAccountId"
                    text
                    type="primary"
                    class="order-owner-link"
                    @click="goOwner"
                  >
                    {{ detail.ownerDisplayName ?? detail.ownerAccountId }}
                  </NButton>
                  <span v-else class="text-#999">{{ detail.ownerKindName || $t('page.aiplatform.order.ownerGuest') }}</span>
                </span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.status') }}</span>
                <span>
                  <NTag :type="orderStatusTagColor[detail.status]" size="small">{{ detail.statusName }}</NTag>
                </span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.deliverableType') }}</span>
                <span>
                  <NTag :type="orderDeliverableTypeTagColor[detail.deliverableType]" size="small">
                    {{ detail.deliverableTypeName }}
                  </NTag>
                </span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.amount') }}</span><span>{{ formatMoney(detail.amount) }}</span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.drawer.confirmedVersionNo') }}</span><span>{{ detail.confirmedVersionNo ?? '—' }}</span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.drawer.prdVersionNo') }}</span><span>{{ detail.prdVersionNo ?? '—' }}</span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.drawer.demoVersionNo') }}</span><span>{{ detail.demoVersionNo ?? '—' }}</span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.drawer.scopeDeliverables') }}</span><span class="whitespace-pre-wrap">{{ detail.scopeDeliverables ?? '—' }}</span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.drawer.scopeAcceptance') }}</span><span class="whitespace-pre-wrap">{{ detail.scopeAcceptance ?? '—' }}</span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.drawer.scopeTimeline') }}</span><span class="whitespace-pre-wrap">{{ detail.scopeTimeline ?? '—' }}</span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.createdAt') }}</span><span>{{ formatDateTime(detail.createdAt) }}</span>
                <span class="text-right text-#999">{{ $t('page.aiplatform.order.quotedAt') }}</span><span>{{ formatDateTime(detail.quotedAt) }}</span>
                <template v-if="detail.paidAt">
                  <span class="text-right text-#999">{{ $t('page.aiplatform.order.drawer.paidAt') }}</span><span>{{ formatDateTime(detail.paidAt) }}</span>
                </template>
                <template v-if="detail.archivedAt">
                  <span class="text-right text-#999">{{ $t('page.aiplatform.order.drawer.archivedAt') }}</span>
                  <span>
                    {{ formatDateTime(detail.archivedAt) }}
                    <template v-if="detail.archiveOperatorName">（{{ $t('page.aiplatform.order.drawer.archiveOperator') }}：{{ detail.archiveOperatorName }}）</template>
                  </span>
                </template>
                <template v-if="detail.cancelledAt">
                  <span class="text-right text-#999">{{ $t('page.aiplatform.order.drawer.cancelledAt') }}</span>
                  <span>{{ formatDateTime(detail.cancelledAt) }}</span>
                  <span class="text-right text-#999">{{ $t('page.aiplatform.order.drawer.cancelReason') }}</span>
                  <span>
                    {{ detail.cancelReason ?? '-' }}
                    <template v-if="detail.cancelOperatorName">（{{ $t('page.aiplatform.order.drawer.cancelOperator') }}：{{ detail.cancelOperatorName }}）</template>
                  </span>
                </template>
              </div>

              <!-- 价目历史（append-only，新→旧） -->
              <div>
                <div class="mb-8px font-600">{{ $t('page.aiplatform.order.drawer.priceHistory') }}</div>
                <NDataTable :columns="priceColumns" :data="detail.priceEntries" size="small" :pagination="false" />
              </div>

              <!-- PRD 快照（下单冻结） -->
              <div v-if="detail.prdSnapshot">
                <div class="mb-8px font-600">{{ $t('page.aiplatform.order.drawer.prdSnapshot') }}</div>
                <pre class="max-h-320px overflow-auto whitespace-pre-wrap rounded-8px bg-#f5f5f5 p-12px text-13px">{{ detail.prdSnapshot }}</pre>
              </div>
            </div>
          </NTabPane>

          <!-- 付款核验（payment:read 门控显隐——无码不渲染签；v-if 切签挂载即加载） -->
          <NTabPane v-if="canReadPayment" name="payment" :tab="$t('page.aiplatform.payment.tab')">
            <PaymentPlanPane v-if="activeTab === 'payment'" :order-id="orderId" :node-id="nodeId" />
          </NTabPane>
        </NTabs>
      </NCard>

      <!-- 写弹窗（独立页自持；成功 toast + 回读详情） -->
      <OrderQuoteModal
        v-model:visible="quoteModalVisible"
        :order-id="quoteTarget?.orderId ?? ''"
        :mode="quoteTarget?.mode ?? 'quote'"
        :current-amount-cents="quoteTarget?.currentAmountCents ?? null"
        :current-note="quoteTarget?.currentNote ?? null"
        @success="handleWriteSuccess('quoted')"
      />
      <OrderCancelModal
        v-model:visible="cancelModalVisible"
        :order-id="orderId"
        @success="handleWriteSuccess('cancelled')"
      />
      <OrderScopeModal
        v-model:visible="scopeModalVisible"
        :order-id="orderId"
        :detail="detail"
        @success="handleScopeSuccess"
      />
    </template>
  </div>
</template>
