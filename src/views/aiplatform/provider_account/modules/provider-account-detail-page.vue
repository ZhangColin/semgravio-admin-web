<script setup lang="ts">
/**
 * 供应商账号详情独立页（#145，本地非菜单路由 `/aiplatform/provider/account/:providerKey`，带返回／面包屑、可直达）。
 *
 * 两页签（query `?tab=overview|alerts` 直达／刷新保留，缺省首签 overview）：
 * - 概览：账号资料全字段（providerKey／vendor／baseUrl／apiKeyMasked 掩码／enabled／最近写者／更新时间）
 *   ＋余额字段八件（查询能力／余额金额与币种／可用性／阈值／余额状态／查询时间；空值不伪装），
 *   行动作「立即查询余额」与「设阈值」挂本签。
 * - 余额提醒：顶部余额告警条＋收件邮箱设置卡（含设置留痕抽屉入口）。
 * 头部行动作：编辑（轻量弹窗）／删除（二次确认）／拉取清单（远端模型清单抽屉）／变更留痕（变更留痕抽屉，
 * 回滚＝打开预填编辑弹窗）。写口统一挂 `provider-account:write`（含刷新／阈值／收件邮箱设置）；对照清单
 * 入库沿用 `model-config:write`；留痕与拉取清单为读动作不逐码门控。读码 `provider-account:read` 门控：
 * 无码不发请求并呈现无权提示；单行读失败（404 PRJ_065 等）原文页内展示。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NResult, NSpin, NTabPane, NTabs, NTag } from 'naive-ui';
import {
  PROVIDER_ACCOUNT_DETAIL_TABS,
  PROVIDER_ACCOUNT_READ_AUTH,
  providerAccountBalanceAuth,
  providerAccountWriteAuth
} from '@/constants/aiplatform';
import type { ProviderAccountDetailTab } from '@/constants/aiplatform';
import {
  fetchDeleteAiplatformProviderAccount,
  fetchGetAiplatformProviderAccount,
  fetchGetAiplatformProviderAccountBalanceAlerts,
  fetchRefreshAiplatformProviderAccountBalances
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { useQueryTab } from '@/hooks/common/query-tab';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import BalanceAlertBar from './balance-alert-bar.vue';
import BalanceAlertSettingsCard from './balance-alert-settings-card.vue';
import BalanceAlertTracesDrawer from './balance-alert-traces-drawer.vue';
import { formatAmount, formatBalanceAmount } from './balance-format';
import BalanceThresholdModal from './balance-threshold-modal.vue';
import ProviderAccountFormModal from './provider-account-form-modal.vue';
import type { ProviderAccountFormTarget } from './provider-account-form-modal.vue';
import ProviderAccountTracesDrawer from './provider-account-traces-drawer.vue';
import RemoteCatalogDrawer from './remote-catalog-drawer.vue';

defineOptions({ name: 'AiplatformProviderAccountDetail' });

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

const canRead = computed(() => hasAuth(PROVIDER_ACCOUNT_READ_AUTH));
const canEdit = computed(() => hasAuth(providerAccountWriteAuth.update));
const canDelete = computed(() => hasAuth(providerAccountWriteAuth.delete));
const canRefresh = computed(() => hasAuth(providerAccountBalanceAuth.refresh));
const canThreshold = computed(() => hasAuth(providerAccountBalanceAuth.threshold));

const providerKey = computed(() => {
  const raw = route.params.providerKey;
  return Array.isArray(raw) ? (raw[0] ?? '') : String(raw ?? '');
});

const { activeTab, setTab } = useQueryTab<ProviderAccountDetailTab>(PROVIDER_ACCOUNT_DETAIL_TABS, 'overview');

/* ---- 抽屉引用（先于写成功回调声明——写成功时同步回读已开抽屉） ---- */
const tracesVisible = ref(false);
const tracesDrawerRef = ref<InstanceType<typeof ProviderAccountTracesDrawer> | null>(null);
const balanceTracesVisible = ref(false);
const balanceTracesDrawerRef = ref<InstanceType<typeof BalanceAlertTracesDrawer> | null>(null);

function onTabUpdate(value: string | number) {
  setTab(value as ProviderAccountDetailTab);
}

/* ---- 单行读面（掩码形；不存在 404 PRJ_065 原文页内展示） ---- */
const detail = ref<Api.Aiplatform.ProviderAccount | null>(null);
const loading = ref(false);
const loadError = ref<string | null>(null);

async function loadDetail() {
  if (!canRead.value || !providerKey.value) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformProviderAccount(providerKey.value);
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

/* ---- 余额告警条读面（失败置 null＝条隐藏、不伪造数据；任何余额操作成功均重读） ---- */
const balanceAlerts = ref<Api.Aiplatform.ProviderAccountBalanceAlerts | null>(null);

async function loadBalanceAlerts() {
  if (!canRead.value) return;
  const { data: receipt, error } = await fetchGetAiplatformProviderAccountBalanceAlerts();
  if (error) {
    balanceAlerts.value = null;
    return;
  }
  balanceAlerts.value = receipt ?? null;
}

watch(
  providerKey,
  () => {
    detail.value = null;
    loadError.value = null;
    balanceAlerts.value = null;
    loadDetail();
    loadBalanceAlerts();
  },
  { immediate: true }
);

watch(canRead, readable => {
  if (!readable) return;
  loadDetail();
  loadBalanceAlerts();
});

function goBack() {
  router.push('/aiplatform/provider/account');
}

/* ---- 展示文案（空值不伪装：未查询／不可查／—） ---- */
function balanceAmountText(account: Api.Aiplatform.ProviderAccount): string {
  if (!account.balanceQueryable) return $t('page.aiplatform.providerAccount.balance.columns.notQueryable');
  if (account.balanceAmount === null) return $t('page.aiplatform.providerAccount.balance.columns.unqueried');
  return formatBalanceAmount(account.balanceAmount, account.balanceCurrency);
}

function balanceAvailableText(account: Api.Aiplatform.ProviderAccount): string {
  if (account.balanceAvailable === null) return '—';
  return account.balanceAvailable
    ? $t('page.aiplatform.providerAccount.balance.columns.availableOn')
    : $t('page.aiplatform.providerAccount.balance.columns.availableOff');
}

/* ---- 编辑（轻量弹窗；更新/回滚共用预填） ---- */
const formModalVisible = ref(false);
const formTarget = ref<ProviderAccountFormTarget | null>(null);

function openUpdate(prefill?: { vendor?: string | null; baseUrl: string; enabled: boolean }) {
  const d = detail.value;
  if (!d) return;
  formTarget.value = {
    providerKey: d.providerKey,
    currentVendor: d.vendor,
    vendor: prefill?.vendor ?? '',
    baseUrl: prefill?.baseUrl ?? d.baseUrl,
    enabled: prefill?.enabled ?? d.enabled
  };
  formModalVisible.value = true;
}

function handleFormSuccess(_mode: 'create' | 'update') {
  window.$message?.success($t('page.aiplatform.providerAccount.success.update'));
  loadDetail();
  if (tracesVisible.value) {
    tracesDrawerRef.value?.reload();
  }
}

/* ---- 删除（二次确认；409 PRJ_072 透传留页，删成回列表） ---- */
function handleDelete() {
  const d = detail.value;
  if (!d) return;
  window.$dialog?.warning({
    title: $t('page.aiplatform.providerAccount.confirm.delete'),
    content: $t('page.aiplatform.providerAccount.confirm.deleteTip', { providerKey: d.providerKey }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error } = await fetchDeleteAiplatformProviderAccount(d.providerKey);
      if (!error) {
        window.$message?.success($t('page.aiplatform.providerAccount.success.delete'));
        router.push('/aiplatform/provider/account');
      }
    }
  });
}

/* ---- 远端清单对照抽屉（每次真拉无缓存；勾选入库＝内嵌轻量表单） ---- */
const catalogVisible = ref(false);

function openCatalog() {
  catalogVisible.value = true;
}

/* ---- 变更留痕抽屉（时间倒序、apiKey 快照恒掩码；回滚＝按旧值开预填编辑表单） ---- */
function openTraces() {
  tracesVisible.value = true;
}

function handleTraceRollback(trace: Api.Aiplatform.ProviderAccountTrace) {
  const d = detail.value;
  if (!d) return;
  openUpdate({
    vendor: trace.oldVendor,
    baseUrl: trace.oldBaseUrl ?? d.baseUrl,
    enabled: trace.oldEnabled ?? d.enabled
  });
}

/* ---- 立即查询余额（回执整列表替换 → 取本账号行刷新详情并重读告警） ---- */
const refreshingBalances = ref(false);

async function handleRefreshBalances() {
  if (refreshingBalances.value) return;
  refreshingBalances.value = true;
  const { data: receipt, error } = await fetchRefreshAiplatformProviderAccountBalances();
  refreshingBalances.value = false;
  if (!error && receipt) {
    const updated = receipt.find(row => row.providerKey === providerKey.value);
    if (updated) detail.value = updated;
    window.$message?.success($t('page.aiplatform.providerAccount.balance.toolbar.refreshSuccess'));
    loadBalanceAlerts();
  }
}

/* ---- 设阈值弹窗（回执刷新本账号详情并重读告警） ---- */
const thresholdModalVisible = ref(false);

function openThreshold() {
  thresholdModalVisible.value = true;
}

function handleThresholdSuccess(receipt: Api.Aiplatform.ProviderAccount) {
  detail.value = receipt;
  window.$message?.success($t('page.aiplatform.providerAccount.balance.thresholdModal.success'));
  loadBalanceAlerts();
  if (balanceTracesVisible.value) {
    balanceTracesDrawerRef.value?.reload();
  }
}

/* ---- 余额告警设置留痕抽屉 ---- */
function openBalanceTraces() {
  balanceTracesVisible.value = true;
}

function handleBalanceSettingsUpdated() {
  loadBalanceAlerts();
  if (balanceTracesVisible.value) {
    balanceTracesDrawerRef.value?.reload();
  }
}
</script>

<template>
  <div class="aiplatform-provider-account-detail-page min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper provider-detail-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.providerAccount.noPermission')" />
    </NCard>

    <template v-else>
      <!-- 头部：返回／标题＋账号键＋启停态＋行动作 -->
      <NCard :bordered="false" size="small" class="card-wrapper provider-detail-header">
        <div class="flex flex-wrap items-center justify-between gap-12px">
          <div class="flex flex-wrap items-center gap-12px">
            <NButton class="provider-back-btn" size="small" quaternary @click="goBack">
              {{ $t('page.aiplatform.providerAccount.back') }}
            </NButton>
            <span class="provider-detail-title text-16px font-500">
              {{ $t('page.aiplatform.providerAccount.detailTitle') }}
            </span>
            <span class="provider-detail-key font-mono text-12px text-#999">
              {{ detail?.providerKey ?? providerKey }}
            </span>
            <NTag v-if="detail" :type="detail.enabled ? 'success' : 'default'" size="small">
              {{
                detail.enabled
                  ? $t('page.aiplatform.providerAccount.enabledOn')
                  : $t('page.aiplatform.providerAccount.enabledOff')
              }}
            </NTag>
          </div>
          <div v-if="detail" class="flex flex-wrap items-center gap-8px">
            <NButton v-if="canEdit" class="provider-action-edit" size="small" @click="openUpdate()">
              {{ $t('page.aiplatform.providerAccount.edit') }}
            </NButton>
            <NButton v-if="canDelete" class="provider-action-delete" size="small" type="error" ghost @click="handleDelete">
              {{ $t('page.aiplatform.providerAccount.remove') }}
            </NButton>
            <!-- 拉取清单＝行动作（POST 真拉无缓存；读动作不逐码门控） -->
            <NButton class="provider-action-pull" type="primary" ghost size="small" @click="openCatalog">
              {{ $t('page.aiplatform.providerAccount.pull') }}
            </NButton>
            <NButton class="provider-action-traces" size="small" @click="openTraces">
              {{ $t('page.aiplatform.providerAccount.detailAction.traces') }}
            </NButton>
          </div>
        </div>
      </NCard>

      <NCard v-if="loading && !detail" :bordered="false" size="small" class="card-wrapper">
        <div class="flex-center min-h-200px">
          <NSpin />
        </div>
      </NCard>

      <NCard v-else-if="loadError && !detail" :bordered="false" size="small" class="card-wrapper provider-detail-error">
        <NResult
          status="error"
          size="small"
          :title="$t('page.aiplatform.providerAccount.loadErrorTitle')"
          :description="loadError"
        />
      </NCard>

      <NCard v-else-if="detail" :bordered="false" size="small" class="card-wrapper provider-detail-tabs-card">
        <NTabs :value="activeTab" type="line" @update:value="onTabUpdate">
          <NTabPane name="overview" :tab="$t('page.aiplatform.providerAccount.detailTabs.overview')">
            <div class="flex-col-stretch gap-16px">
              <!-- 一、账号资料（全字段：掩码 key 直读；apiKey 读面零明文） -->
              <div>
                <div class="mb-8px font-600">{{ $t('page.aiplatform.providerAccount.detailSection.basic') }}</div>
                <div class="provider-basic-grid grid grid-cols-[130px_1fr] gap-x-16px gap-y-10px text-14px">
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.providerKey') }}</span>
                  <span class="provider-basic-providerKey break-all font-mono">{{ detail.providerKey }}</span>
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.vendor') }}</span>
                  <span class="provider-basic-vendor break-all font-mono">{{ detail.vendor }}</span>
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.baseUrl') }}</span>
                  <span class="provider-basic-baseUrl break-all font-mono">{{ detail.baseUrl }}</span>
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.apiKeyMasked') }}</span>
                  <span v-if="detail.apiKeyMasked" class="provider-basic-apiKeyMasked break-all font-mono">
                    {{ detail.apiKeyMasked }}
                  </span>
                  <span v-else class="provider-basic-apiKeyMasked text-gray-400">—</span>
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.enabled') }}</span>
                  <span class="provider-basic-enabled">
                    <NTag :type="detail.enabled ? 'success' : 'default'" size="small">
                      {{
                        detail.enabled
                          ? $t('page.aiplatform.providerAccount.enabledOn')
                          : $t('page.aiplatform.providerAccount.enabledOff')
                      }}
                    </NTag>
                  </span>
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.lastWrite') }}</span>
                  <span class="provider-basic-operator">{{ detail.operatorName ?? '-' }}</span>
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.updatedAt') }}</span>
                  <span class="provider-basic-updatedAt font-mono">{{ formatDateTime(detail.updatedAt) }}</span>
                </div>
              </div>

              <!-- 二、余额字段（八件；空值不伪装：未查询／不可查／—）＋刷新／设阈值 -->
              <div>
                <div class="mb-8px flex flex-wrap items-center justify-between gap-8px">
                  <span class="font-600">{{ $t('page.aiplatform.providerAccount.detailSection.balance') }}</span>
                  <div class="flex flex-wrap items-center gap-8px">
                    <NButton
                      v-if="canRefresh"
                      class="provider-action-refresh"
                      size="small"
                      :loading="refreshingBalances"
                      @click="handleRefreshBalances"
                    >
                      {{ $t('page.aiplatform.providerAccount.balance.toolbar.refresh') }}
                    </NButton>
                    <NButton v-if="canThreshold" class="provider-action-threshold" size="small" @click="openThreshold">
                      {{ $t('page.aiplatform.providerAccount.balance.setThreshold') }}
                    </NButton>
                  </div>
                </div>
                <div class="provider-balance-grid grid grid-cols-[130px_1fr] gap-x-16px gap-y-10px text-14px">
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.balance.columns.queryable') }}</span>
                  <span class="provider-balance-queryable">
                    <NTag :type="detail.balanceQueryable ? 'info' : 'default'" size="small">
                      {{
                        detail.balanceQueryable
                          ? $t('page.aiplatform.providerAccount.balance.columns.queryableOn')
                          : $t('page.aiplatform.providerAccount.balance.columns.queryableOff')
                      }}
                    </NTag>
                  </span>
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.balance.columns.amount') }}</span>
                  <span class="provider-balance-amount font-mono">{{ balanceAmountText(detail) }}</span>
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.balance.columns.available') }}</span>
                  <span class="provider-balance-available">{{ balanceAvailableText(detail) }}</span>
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.balance.columns.threshold') }}</span>
                  <span class="provider-balance-threshold font-mono">
                    {{ formatAmount(detail.balanceThreshold) }}
                    {{ $t('page.aiplatform.providerAccount.balance.columns.yuan') }}
                  </span>
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.balance.columns.status') }}</span>
                  <span class="provider-balance-status flex flex-wrap items-center gap-4px">
                    <template v-if="!detail.balanceLow && !detail.balanceRed">
                      <span class="text-gray-400">—</span>
                    </template>
                    <template v-else>
                      <NTag v-if="detail.balanceLow" type="warning" size="small">
                        {{ $t('page.aiplatform.providerAccount.balance.columns.low') }}
                      </NTag>
                      <NTag v-if="detail.balanceRed" type="error" size="small">
                        {{ $t('page.aiplatform.providerAccount.balance.columns.red') }}
                      </NTag>
                    </template>
                  </span>
                  <span class="text-right text-#999">{{ $t('page.aiplatform.providerAccount.balance.columns.checkedAt') }}</span>
                  <span class="provider-balance-checkedAt font-mono">
                    {{ detail.balanceCheckedAt ? formatDateTime(detail.balanceCheckedAt) : '—' }}
                  </span>
                </div>
              </div>
            </div>
          </NTabPane>
          <NTabPane name="alerts" :tab="$t('page.aiplatform.providerAccount.detailTabs.alerts')">
            <div class="flex-col-stretch gap-16px">
              <!-- 余额告警条（仅存在告警项时渲染；读失败隐藏不伪造） -->
              <BalanceAlertBar :alerts="balanceAlerts" />
              <!-- 收件邮箱设置区（读回显；输入与保存/清空按 provider-account:write 门控） -->
              <BalanceAlertSettingsCard @updated="handleBalanceSettingsUpdated" @open-traces="openBalanceTraces" />
            </div>
          </NTabPane>
        </NTabs>
      </NCard>

      <!-- 更新弹窗（apiKey 明文唯一写口；回滚按留痕旧值预填） -->
      <ProviderAccountFormModal
        v-model:visible="formModalVisible"
        mode="update"
        :target="formTarget"
        @success="handleFormSuccess"
      />

      <!-- 远端清单对照抽屉（每次真拉无缓存；勾选入库＝内嵌轻量表单） -->
      <RemoteCatalogDrawer v-model:visible="catalogVisible" :provider="detail" />

      <!-- 变更留痕抽屉（时间倒序、apiKey 快照恒掩码；回滚 emit 回本页开预填表单） -->
      <ProviderAccountTracesDrawer
        ref="tracesDrawerRef"
        v-model:visible="tracesVisible"
        :provider="detail"
        @rollback="handleTraceRollback"
      />

      <!-- 余额告警设置变更留痕抽屉（append-only 最近先；id 按数字呈现） -->
      <BalanceAlertTracesDrawer ref="balanceTracesDrawerRef" v-model:visible="balanceTracesVisible" />

      <!-- 设阈值弹窗（预填当前阈值；回执刷新本账号详情＋重读告警；失败留窗透传） -->
      <BalanceThresholdModal
        v-model:visible="thresholdModalVisible"
        :provider="detail"
        @success="handleThresholdSuccess"
      />
    </template>
  </div>
</template>
