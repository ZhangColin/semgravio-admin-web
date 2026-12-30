<script setup lang="ts">
/**
 * 平台用户详情独立页（#137，本地非菜单路由 `/aiplatform/user/:accountId`，带返回／面包屑、可直达）。
 *
 * 四页签（query `?tab=overview|billing|actions|projects` 直达／刷新／分享保留，缺省首签 overview）：
 * 概览／余额与流水／操作记录／名下项目。读码 `user:read` 门控：无读码不发请求并呈现无权提示；
 * 详情读 404 `IDN_004`（6004）原文展示（全局 onError toast＋页内错误态原文）。
 * 三个账户动账写口挂页头，分别按 `billing:grant`／`billing:manual-topup`／`billing:adjust` 显隐；
 * 写口成功：回执六件以操作记录视图呈现，并刷新余额（详情回读）／流水／操作记录（refreshToken 递增）。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NTag } from 'naive-ui';
import { USER_DETAIL_TABS, USER_READ_AUTH, billingWriteAuth } from '@/constants/aiplatform';
import type { UserDetailTab } from '@/constants/aiplatform';
import { fetchGetAiplatformUserDetail } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { useQueryTab } from '@/hooks/common/query-tab';
import { $t } from '@/locales';
import { formatMoney } from '@/utils/common';
import UserOverviewPane from './user-overview-pane.vue';
import UserBillingEntriesPane from './user-billing-entries-pane.vue';
import UserBillingActionsPane from './user-billing-actions-pane.vue';
import UserProjectsPane from './user-projects-pane.vue';
import UserBillingActionModal from './user-billing-action-modal.vue';

defineOptions({ name: 'AiplatformUserDetail' });

type BillingActionKind = 'grant' | 'manualTopup' | 'adjust';

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

const canRead = computed(() => hasAuth(USER_READ_AUTH));
const canGrant = computed(() => hasAuth(billingWriteAuth.grant));
const canManualTopup = computed(() => hasAuth(billingWriteAuth.manualTopup));
const canAdjust = computed(() => hasAuth(billingWriteAuth.adjust));

const accountId = computed(() => {
  const raw = route.params.accountId;
  return Array.isArray(raw) ? (raw[0] ?? '') : String(raw ?? '');
});

const { activeTab, setTab } = useQueryTab<UserDetailTab>(USER_DETAIL_TABS, 'overview');

const detail = ref<Api.Aiplatform.UserDetail | null>(null);
const loading = ref(false);
/** 读失败原文（后端 message 原样，如「账号不存在（IDN_004）」）。 */
const loadError = ref<string | null>(null);

async function loadDetail() {
  if (!canRead.value || !accountId.value) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformUserDetail(accountId.value);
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

/* ---- 三动账写口（模态＋回执＋刷新） ---- */
const actionModalVisible = ref(false);
const activeAction = ref<BillingActionKind | null>(null);
const receipt = ref<Api.Aiplatform.BillingActionResponse | null>(null);
/** 递增后通知已挂载的流水／操作记录页签重查。 */
const refreshToken = ref(0);

function openAction(action: BillingActionKind) {
  activeAction.value = action;
  actionModalVisible.value = true;
}

function onBillingSuccess(action: BillingActionKind, data: Api.Aiplatform.BillingActionResponse) {
  receipt.value = data;
  refreshToken.value += 1;
  const successKey =
    action === 'grant'
      ? 'page.aiplatform.user.success.grant'
      : action === 'manualTopup'
        ? 'page.aiplatform.user.success.manualTopup'
        : 'page.aiplatform.user.success.adjust';
  window.$message?.success($t(successKey));
  loadDetail();
}

function onTabUpdate(value: string | number) {
  setTab(value as UserDetailTab);
}

function goBack() {
  router.push('/aiplatform/user');
}

watch(
  accountId,
  () => {
    receipt.value = null;
    activeAction.value = null;
    actionModalVisible.value = false;
    detail.value = null;
    loadError.value = null;
    loadDetail();
  },
  { immediate: true }
);
</script>

<template>
  <div class="aiplatform-user-detail-page min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper">
      <NResult status="403" size="small" :title="$t('page.aiplatform.user.noPermission')" />
    </NCard>

    <template v-else>
      <!-- 头部：返回／标题＋三动账写口（按各自敏感码显隐） -->
      <NCard :bordered="false" size="small" class="card-wrapper user-detail-header">
        <div class="flex flex-wrap items-center justify-between gap-12px">
          <div class="flex flex-wrap items-center gap-12px">
            <NButton class="user-back-btn" size="small" quaternary @click="goBack">
              {{ $t('page.aiplatform.user.back') }}
            </NButton>
            <span class="user-detail-title text-16px font-500">
              {{ detail?.displayName ?? $t('page.aiplatform.user.detailTitle') }}
            </span>
            <span v-if="detail" class="user-detail-account-id font-mono text-12px text-#999">
              {{ detail.accountId }}
            </span>
          </div>
          <div v-if="detail" class="flex flex-wrap items-center gap-8px">
            <NButton
              v-if="canGrant"
              type="warning"
              size="small"
              class="user-action-grant"
              @click="openAction('grant')"
            >
              {{ $t('page.aiplatform.user.action.grant') }}
            </NButton>
            <NButton
              v-if="canManualTopup"
              type="warning"
              size="small"
              class="user-action-manual-topup"
              @click="openAction('manualTopup')"
            >
              {{ $t('page.aiplatform.user.action.manualTopup') }}
            </NButton>
            <NButton v-if="canAdjust" type="error" size="small" class="user-action-adjust" @click="openAction('adjust')">
              {{ $t('page.aiplatform.user.action.adjust') }}
            </NButton>
          </div>
        </div>
      </NCard>

      <!-- 最近一次操作回执（操作记录视图：六件） -->
      <NCard
        v-if="receipt"
        :title="$t('page.aiplatform.user.receipt.title')"
        :bordered="false"
        size="small"
        class="card-wrapper user-billing-receipt"
      >
        <div class="grid grid-cols-1 gap-8px text-13px sm:grid-cols-2 md:grid-cols-3">
          <div>
            <span class="text-#999">{{ $t('page.aiplatform.user.receipt.actionId') }}：</span>
            <span class="user-receipt-action-id font-mono">{{ receipt.actionId }}</span>
          </div>
          <div>
            <span class="text-#999">{{ $t('page.aiplatform.user.receipt.actionType') }}：</span>
            <NTag type="info" size="small" :bordered="false">{{ receipt.actionTypeName }}</NTag>
          </div>
          <div>
            <span class="text-#999">{{ $t('page.aiplatform.user.receipt.entryId') }}：</span>
            <span class="user-receipt-entry-id font-mono">{{ receipt.entryId ?? '—' }}</span>
          </div>
          <div>
            <span class="text-#999">{{ $t('page.aiplatform.user.receipt.poolId') }}：</span>
            <span class="user-receipt-pool-id font-mono">{{ receipt.poolId ?? '—' }}</span>
          </div>
          <div>
            <span class="text-#999">{{ $t('page.aiplatform.user.receipt.balanceAfter') }}：</span>
            <span class="user-receipt-balance-after font-mono">{{ formatMoney(receipt.balanceAfter) }}</span>
          </div>
        </div>
      </NCard>

      <!-- 加载 / 加载失败（404 IDN_004 原文） / 详情四页签 -->
      <NCard v-if="loading && !detail" :bordered="false" size="small" class="card-wrapper">
        <div class="flex-center min-h-200px">
          <NSpin />
        </div>
      </NCard>

      <NCard v-else-if="loadError && !detail" :bordered="false" size="small" class="card-wrapper user-detail-error">
        <NResult
          status="error"
          size="small"
          :title="$t('page.aiplatform.user.loadErrorTitle')"
          :description="loadError"
        />
      </NCard>

      <NCard v-else-if="detail" :bordered="false" size="small" class="card-wrapper user-detail-tabs-card">
        <NTabs :value="activeTab" type="line" @update:value="onTabUpdate">
          <NTabPane name="overview" :tab="$t('page.aiplatform.user.tab.overview')">
            <UserOverviewPane :user="detail" />
          </NTabPane>
          <NTabPane name="billing" :tab="$t('page.aiplatform.user.tab.billing')">
            <UserBillingEntriesPane :account-id="accountId" :refresh-token="refreshToken" />
          </NTabPane>
          <NTabPane name="actions" :tab="$t('page.aiplatform.user.tab.actions')">
            <UserBillingActionsPane :account-id="accountId" :refresh-token="refreshToken" />
          </NTabPane>
          <NTabPane name="projects" :tab="$t('page.aiplatform.user.tab.projects')">
            <UserProjectsPane :account-id="accountId" />
          </NTabPane>
        </NTabs>
      </NCard>

      <UserBillingActionModal
        v-model:visible="actionModalVisible"
        :action="activeAction"
        :account-id="accountId"
        :display-name="detail?.displayName"
        @success="onBillingSuccess"
      />
    </template>
  </div>
</template>
