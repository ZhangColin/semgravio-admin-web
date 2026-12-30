<script setup lang="ts">
/**
 * 工作台页（#134，路由 `/workbench`，菜单叶 id 50，登录即可见不挂权限码）——运营登录默认落点。
 *
 * 只放待办／告警与快捷入口，不做装饰图表：调 `GET /aiplatform/workbench/overview` 单读口，
 * 按响应中**实际存在的块**渲染（后端按调用者读码 NON_NULL 省略无读码块——被省略的块不占位、
 * 不臆造），固定声明序：待核验付款凭证 → 待审核数据标注 → 供应商余额告警 → 资源异常 →
 * 保持运行启动中项目 → 处理中合同／订单。
 *
 * 呈现红线（票面钉死）：
 * - 每块给计数、至多 5 条明细（行形状同各域清单行）、入口按钮（按 entry.routePath＋query 跳转）；
 *   条目点击直达对应详情页／清单（项目/订单/合同/供应商账号详情、待核验清单、数据标注、资源面）。
 * - 降级块（degraded=true）只显错误信封原文（httpStatus/code/message），不显计数与明细；其余块照常、
 *   整页不失败（服务端已把整响应做成 200）。
 * - 资源块 count=null 表示**从未采样**（缺测≠零）：显「未采样」并附 sampledAt 占位「—」，不显 0；
 *   count=0 才是无异常。三类计数（无主容器／无主卷／在册失联）与明细 kind（1/2/3）如实呈现。
 * - 处理中合同／订单块拆 contracts／orders 两子块：各自有个数、入口、预览与错误；任一子块降级则
 *   整体 degraded=true 且 count 省略（错误取首个降级子块信封原值）。
 * - 计数为 Long（JSON string）→ `formatCount` 转数展示（千分位）；金额 Long 分 → `formatMoney`。
 * - 快捷入口组按对应读码 `hasAuth` 显隐，跳对应列表页。
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NTag } from 'naive-ui';
import { sedimentDraftKindLabel, workbenchQuickEntries } from '@/constants/aiplatform';
import { fetchGetAiplatformWorkbenchOverview } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatCount, formatDateTime, formatMoney } from '@/utils/common';
import WorkbenchUpstreamErrorText from './modules/workbench-upstream-error.vue';

defineOptions({ name: 'Workbench' });

const router = useRouter();
const { hasAuth } = useAuth();

/** 概览读面（加载中/失败为 null；模板以 overview?.xxx 守卫，空响应不炸）。 */
const overview = ref<Api.Aiplatform.WorkbenchOverview | null>(null);
const loading = ref(false);
const error = ref(false);

async function loadOverview() {
  loading.value = true;
  error.value = false;
  const { data, error: requestError } = await fetchGetAiplatformWorkbenchOverview();
  loading.value = false;
  if (!requestError) {
    overview.value = data ?? null;
  } else {
    error.value = true;
    overview.value = null;
  }
}

onMounted(loadOverview);

/** 快捷入口按对应读码显隐（超管 bypass 由 hasAuth 统一放行）。 */
const quickEntries = computed(() => workbenchQuickEntries.filter(entry => hasAuth(entry.auth)));

/** 响应里一块都没有（零读码退化）→ 空态占位，不臆造块。 */
const hasAnyBlock = computed(() => {
  const data = overview.value;
  if (!data) return false;
  return Boolean(
    data.pendingPaymentVouchers ||
      data.pendingSedimentDrafts ||
      data.providerBalanceAlerts ||
      data.resourceAnomalies ||
      data.keepRunningStartingProjects ||
      data.inProgressContractsOrders
  );
});

function go(path: string, query: Record<string, string> = {}) {
  router.push({ path, query });
}

function goEntry(entry?: Api.Aiplatform.WorkbenchEntry | null) {
  if (!entry) return;
  go(entry.routePath, entry.query ?? {});
}

/* ---- 条目点击：直达对应详情页／清单（canonical 路由；复杂对象详情页由后续票补充） ---- */

function openPaymentItem(row: Api.Aiplatform.PendingPaymentNodeRow) {
  go('/aiplatform/payment/pending', { orderId: row.orderId, nodeId: row.nodeId });
}

function openSedimentItem(row: Api.Aiplatform.WorkbenchSedimentDraftItem) {
  go('/aiplatform/sediment/draft', { status: '1', draftId: row.id });
}

function openProviderAlertItem(row: Api.Aiplatform.ProviderAccountBalanceAlertItem) {
  router.push(`/aiplatform/provider/account/${encodeURIComponent(row.providerKey)}`);
}

function openResourceItem() {
  go('/aiplatform/resource');
}

function openProjectItem(row: Api.Aiplatform.WorkbenchProjectItem) {
  router.push(`/aiplatform/project/${row.id}`);
}

function openContractItem(row: Api.Aiplatform.WorkbenchContractItem) {
  router.push(`/aiplatform/contract/${row.id}`);
}

function openOrderItem(row: Api.Aiplatform.WorkbenchOrderItem) {
  router.push(`/aiplatform/order/${row.id}`);
}

/* ---- 展示 helper ---- */

/** 空值占位「—」。 */
function dash(value?: string | number | null): string {
  return value === null || value === undefined || value === '' ? '—' : String(value);
}

/** Long 计数可空版：null/缺省（从未采样）显「—」，不伪装 0。 */
function formatOptionalCount(value?: string | number | null): string {
  if (value === null || value === undefined || value === '') return '—';
  return formatCount(value);
}

/** 标注类别端侧双语映射（响应无 *Name，沿用 sedimentDraftKindLabel 单点）。 */
function formatSedimentKind(kind: Api.Aiplatform.SedimentKind): string {
  const key = sedimentDraftKindLabel[kind];
  return key ? $t(key) : kind;
}
</script>

<template>
  <div class="workbench-page min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard :title="$t('page.workbench.title')" :bordered="false" size="small" class="card-wrapper">
      <template #header-extra>
        <div class="flex items-center gap-12px">
          <span v-if="overview?.generatedAt" class="workbench-generated-at text-12px whitespace-nowrap text-#999">
            {{ $t('page.workbench.generatedAt') }}：{{ formatDateTime(overview.generatedAt) }}
          </span>
          <NButton size="small" :loading="loading" @click="loadOverview">
            {{ $t('common.refresh') }}
          </NButton>
        </div>
      </template>

      <NResult v-if="error" status="error" size="small" :title="$t('page.workbench.loadError')" />
      <NSpin v-else :show="loading && !overview">
        <div class="flex-col-stretch gap-16px">
          <!-- 快捷入口组（按对应读码显隐，跳对应列表页） -->
          <section class="workbench-quick">
            <div class="mb-8px text-13px font-500 text-#666">{{ $t('page.workbench.quick.title') }}</div>
            <div class="flex flex-wrap gap-8px">
              <NButton
                v-for="entry in quickEntries"
                :key="entry.key"
                class="quick-entry"
                :data-quick="entry.key"
                size="small"
                secondary
                @click="go(entry.path)"
              >
                {{ $t(entry.label) }}
              </NButton>
            </div>
          </section>

          <NEmpty
            v-if="!loading && !error && !hasAnyBlock"
            class="workbench-empty"
            size="small"
            :description="$t('page.workbench.empty')"
          />

          <div class="grid gap-16px lg:grid-cols-2">
            <!-- ① 待核验付款凭证 -->
            <NCard
              v-if="overview?.pendingPaymentVouchers"
              size="small"
              :bordered="false"
              :segmented="{ content: true }"
              class="workbench-block"
              data-block="pendingPaymentVouchers"
              :data-degraded="String(overview.pendingPaymentVouchers.degraded)"
            >
              <template #header>
                <div class="block-head flex items-center gap-8px">
                  <span class="font-500">{{ $t('page.workbench.block.pendingPaymentVouchers') }}</span>
                  <span v-if="!overview.pendingPaymentVouchers.degraded" class="block-count text-12px text-#666">
                    {{ formatCount(overview.pendingPaymentVouchers.count) }}
                  </span>
                </div>
              </template>
              <template #header-extra>
                <NButton
                  v-if="overview.pendingPaymentVouchers.entry"
                  class="block-entry"
                  size="tiny"
                  quaternary
                  type="primary"
                  @click="goEntry(overview.pendingPaymentVouchers.entry)"
                >
                  {{ $t('page.workbench.entry') }}
                </NButton>
              </template>
              <NAlert
                v-if="overview.pendingPaymentVouchers.degraded"
                type="error"
                :bordered="false"
                :show-icon="false"
                class="block-degraded"
              >
                <WorkbenchUpstreamErrorText :error="overview.pendingPaymentVouchers.error" />
              </NAlert>
              <template v-else>
                <div v-if="(overview.pendingPaymentVouchers.items ?? []).length" class="block-items flex-col-stretch gap-8px">
                  <div
                    v-for="row in (overview.pendingPaymentVouchers.items ?? []).slice(0, 5)"
                    :key="`${row.orderId}-${row.nodeId}`"
                    class="block-item cursor-pointer rounded-4px p-8px hover:bg-#f5f5f5"
                    role="button"
                    tabindex="0"
                    @click="openPaymentItem(row)"
                  >
                    <div class="flex items-center justify-between gap-8px">
                      <span class="font-500">{{ dash(row.projectName) }}</span>
                      <span class="font-mono text-13px">{{ formatMoney(row.remainingAmount ?? row.amount) }}</span>
                    </div>
                    <div class="mt-4px text-12px text-#666">
                      {{ $t('page.workbench.field.contractNo') }}：{{ row.contractNo }} ·
                      {{ $t('page.workbench.field.nodeName') }}：{{ row.nodeName }} ·
                      {{ $t('page.workbench.field.owner') }}：{{ dash(row.ownerDisplayName) }} ·
                      {{ $t('page.workbench.field.submittedAt') }}：{{ formatDateTime(row.submittedAt) }}
                    </div>
                  </div>
                </div>
                <NEmpty v-else class="block-empty" size="small" :description="$t('page.workbench.empty')" />
              </template>
            </NCard>

            <!-- ② 待审核数据标注 -->
            <NCard
              v-if="overview?.pendingSedimentDrafts"
              size="small"
              :bordered="false"
              :segmented="{ content: true }"
              class="workbench-block"
              data-block="pendingSedimentDrafts"
              :data-degraded="String(overview.pendingSedimentDrafts.degraded)"
            >
              <template #header>
                <div class="block-head flex items-center gap-8px">
                  <span class="font-500">{{ $t('page.workbench.block.pendingSedimentDrafts') }}</span>
                  <span v-if="!overview.pendingSedimentDrafts.degraded" class="block-count text-12px text-#666">
                    {{ formatCount(overview.pendingSedimentDrafts.count) }}
                  </span>
                </div>
              </template>
              <template #header-extra>
                <NButton
                  v-if="overview.pendingSedimentDrafts.entry"
                  class="block-entry"
                  size="tiny"
                  quaternary
                  type="primary"
                  @click="goEntry(overview.pendingSedimentDrafts.entry)"
                >
                  {{ $t('page.workbench.entry') }}
                </NButton>
              </template>
              <NAlert
                v-if="overview.pendingSedimentDrafts.degraded"
                type="error"
                :bordered="false"
                :show-icon="false"
                class="block-degraded"
              >
                <WorkbenchUpstreamErrorText :error="overview.pendingSedimentDrafts.error" />
              </NAlert>
              <template v-else>
                <div v-if="(overview.pendingSedimentDrafts.items ?? []).length" class="block-items flex-col-stretch gap-8px">
                  <div
                    v-for="row in (overview.pendingSedimentDrafts.items ?? []).slice(0, 5)"
                    :key="row.id"
                    class="block-item cursor-pointer rounded-4px p-8px hover:bg-#f5f5f5"
                    role="button"
                    tabindex="0"
                    @click="openSedimentItem(row)"
                  >
                    <div class="flex items-center justify-between gap-8px">
                      <span class="font-500">{{ row.title }}</span>
                      <NTag size="small" :bordered="false">{{ formatSedimentKind(row.kind) }}</NTag>
                    </div>
                    <div class="mt-4px text-12px text-#666">
                      {{ $t('page.workbench.field.project') }}：{{ dash(row.projectName ?? row.sourceProjectName) }} ·
                      {{ $t('page.workbench.field.status') }}：{{ row.statusName }} ·
                      {{ $t('page.workbench.field.createdAt') }}：{{ formatDateTime(row.createdAt) }}
                    </div>
                  </div>
                </div>
                <NEmpty v-else class="block-empty" size="small" :description="$t('page.workbench.empty')" />
              </template>
            </NCard>

            <!-- ③ 供应商余额告警 -->
            <NCard
              v-if="overview?.providerBalanceAlerts"
              size="small"
              :bordered="false"
              :segmented="{ content: true }"
              class="workbench-block"
              data-block="providerBalanceAlerts"
              :data-degraded="String(overview.providerBalanceAlerts.degraded)"
            >
              <template #header>
                <div class="block-head flex items-center gap-8px">
                  <span class="font-500">{{ $t('page.workbench.block.providerBalanceAlerts') }}</span>
                  <span v-if="!overview.providerBalanceAlerts.degraded" class="block-count text-12px text-#666">
                    {{ formatCount(overview.providerBalanceAlerts.count) }}
                  </span>
                </div>
              </template>
              <template #header-extra>
                <NButton
                  v-if="overview.providerBalanceAlerts.entry"
                  class="block-entry"
                  size="tiny"
                  quaternary
                  type="primary"
                  @click="goEntry(overview.providerBalanceAlerts.entry)"
                >
                  {{ $t('page.workbench.entry') }}
                </NButton>
              </template>
              <NAlert
                v-if="overview.providerBalanceAlerts.degraded"
                type="error"
                :bordered="false"
                :show-icon="false"
                class="block-degraded"
              >
                <WorkbenchUpstreamErrorText :error="overview.providerBalanceAlerts.error" />
              </NAlert>
              <template v-else>
                <div v-if="(overview.providerBalanceAlerts.items ?? []).length" class="block-items flex-col-stretch gap-8px">
                  <div
                    v-for="row in (overview.providerBalanceAlerts.items ?? []).slice(0, 5)"
                    :key="row.providerKey"
                    class="block-item cursor-pointer rounded-4px p-8px hover:bg-#f5f5f5"
                    role="button"
                    tabindex="0"
                    @click="openProviderAlertItem(row)"
                  >
                    <div class="flex items-center justify-between gap-8px">
                      <span class="font-mono font-500">{{ row.providerKey }}</span>
                      <div class="flex items-center gap-4px">
                        <NTag v-if="row.low" size="small" type="warning">{{ $t('page.workbench.field.low') }}</NTag>
                        <NTag v-if="row.red" size="small" type="error">{{ $t('page.workbench.field.red') }}</NTag>
                      </div>
                    </div>
                    <div class="mt-4px text-12px text-#666">
                      {{ $t('page.workbench.field.balance') }}：{{ dash(row.balanceAmount) }} {{ row.balanceCurrency ?? '' }} ·
                      {{ $t('page.workbench.field.threshold') }}：{{ row.balanceThreshold }} ·
                      {{ $t('page.workbench.field.checkedAt') }}：{{ formatDateTime(row.checkedAt) }}
                    </div>
                  </div>
                </div>
                <NEmpty v-else class="block-empty" size="small" :description="$t('page.workbench.empty')" />
              </template>
            </NCard>

            <!-- ④ 资源异常（count=null＝从未采样，不显 0） -->
            <NCard
              v-if="overview?.resourceAnomalies"
              size="small"
              :bordered="false"
              :segmented="{ content: true }"
              class="workbench-block"
              data-block="resourceAnomalies"
              :data-degraded="String(overview.resourceAnomalies.degraded)"
            >
              <template #header>
                <div class="block-head flex items-center gap-8px">
                  <span class="font-500">{{ $t('page.workbench.block.resourceAnomalies') }}</span>
                  <span v-if="!overview.resourceAnomalies.degraded" class="block-count text-12px text-#666">
                    {{
                      overview.resourceAnomalies.count === null || overview.resourceAnomalies.count === undefined
                        ? $t('page.workbench.resource.unsampled')
                        : formatCount(overview.resourceAnomalies.count)
                    }}
                  </span>
                  <span v-if="!overview.resourceAnomalies.degraded" class="resource-sampled-at text-12px text-#999">
                    {{ $t('page.workbench.resource.sampledAt') }}：{{
                      overview.resourceAnomalies.sampledAt ? formatDateTime(overview.resourceAnomalies.sampledAt) : '—'
                    }}
                  </span>
                </div>
              </template>
              <template #header-extra>
                <NButton
                  v-if="overview.resourceAnomalies.entry"
                  class="block-entry"
                  size="tiny"
                  quaternary
                  type="primary"
                  @click="goEntry(overview.resourceAnomalies.entry)"
                >
                  {{ $t('page.workbench.entry') }}
                </NButton>
              </template>
              <NAlert
                v-if="overview.resourceAnomalies.degraded"
                type="error"
                :bordered="false"
                :show-icon="false"
                class="block-degraded"
              >
                <WorkbenchUpstreamErrorText :error="overview.resourceAnomalies.error" />
              </NAlert>
              <template v-else>
                <div class="resource-counts mb-8px flex flex-wrap gap-16px text-12px text-#666">
                  <span>
                    {{ $t('page.workbench.resource.orphanContainer') }}：
                    <b class="font-mono text-14px" data-resource-count="orphanContainer">
                      {{ formatOptionalCount(overview.resourceAnomalies.orphanContainerCount) }}
                    </b>
                  </span>
                  <span>
                    {{ $t('page.workbench.resource.orphanVolume') }}：
                    <b class="font-mono text-14px" data-resource-count="orphanVolume">
                      {{ formatOptionalCount(overview.resourceAnomalies.orphanVolumeCount) }}
                    </b>
                  </span>
                  <span>
                    {{ $t('page.workbench.resource.lostWorkspace') }}：
                    <b class="font-mono text-14px" data-resource-count="lostWorkspace">
                      {{ formatOptionalCount(overview.resourceAnomalies.lostWorkspaceCount) }}
                    </b>
                  </span>
                </div>
                <div v-if="(overview.resourceAnomalies.items ?? []).length" class="block-items flex-col-stretch gap-8px">
                  <div
                    v-for="item in (overview.resourceAnomalies.items ?? []).slice(0, 5)"
                    :key="item.kind"
                    class="block-item cursor-pointer rounded-4px p-8px hover:bg-#f5f5f5"
                    role="button"
                    tabindex="0"
                    @click="openResourceItem()"
                  >
                    <div class="flex items-center justify-between gap-8px">
                      <span>{{ item.kindName }}</span>
                      <span class="font-mono">{{ formatCount(item.count) }}</span>
                    </div>
                  </div>
                </div>
                <NEmpty v-else class="block-empty" size="small" :description="$t('page.workbench.empty')" />
              </template>
            </NCard>

            <!-- ⑤ 保持运行启动中项目 -->
            <NCard
              v-if="overview?.keepRunningStartingProjects"
              size="small"
              :bordered="false"
              :segmented="{ content: true }"
              class="workbench-block"
              data-block="keepRunningStartingProjects"
              :data-degraded="String(overview.keepRunningStartingProjects.degraded)"
            >
              <template #header>
                <div class="block-head flex items-center gap-8px">
                  <span class="font-500">{{ $t('page.workbench.block.keepRunningStartingProjects') }}</span>
                  <span v-if="!overview.keepRunningStartingProjects.degraded" class="block-count text-12px text-#666">
                    {{ formatCount(overview.keepRunningStartingProjects.count) }}
                  </span>
                </div>
              </template>
              <template #header-extra>
                <NButton
                  v-if="overview.keepRunningStartingProjects.entry"
                  class="block-entry"
                  size="tiny"
                  quaternary
                  type="primary"
                  @click="goEntry(overview.keepRunningStartingProjects.entry)"
                >
                  {{ $t('page.workbench.entry') }}
                </NButton>
              </template>
              <NAlert
                v-if="overview.keepRunningStartingProjects.degraded"
                type="error"
                :bordered="false"
                :show-icon="false"
                class="block-degraded"
              >
                <WorkbenchUpstreamErrorText :error="overview.keepRunningStartingProjects.error" />
              </NAlert>
              <template v-else>
                <div v-if="(overview.keepRunningStartingProjects.items ?? []).length" class="block-items flex-col-stretch gap-8px">
                  <div
                    v-for="row in (overview.keepRunningStartingProjects.items ?? []).slice(0, 5)"
                    :key="row.id"
                    class="block-item cursor-pointer rounded-4px p-8px hover:bg-#f5f5f5"
                    role="button"
                    tabindex="0"
                    @click="openProjectItem(row)"
                  >
                    <div class="flex items-center justify-between gap-8px">
                      <span class="font-500">{{ row.name }}</span>
                      <NTag size="small" type="info">{{ row.containerStatusName }}</NTag>
                    </div>
                    <div class="mt-4px text-12px text-#666">
                      {{ $t('page.workbench.field.owner') }}：{{ dash(row.ownerDisplayName) }} ·
                      {{ $t('page.workbench.field.status') }}：{{ row.statusName }} ·
                      {{ $t('page.workbench.field.createdAt') }}：{{ formatDateTime(row.createdAt) }}
                    </div>
                  </div>
                </div>
                <NEmpty v-else class="block-empty" size="small" :description="$t('page.workbench.empty')" />
              </template>
            </NCard>

            <!-- ⑥ 处理中合同／订单（两子块：各自计数/入口/预览/错误；任一子块降级→整体 degraded 且无 count） -->
            <NCard
              v-if="overview?.inProgressContractsOrders"
              size="small"
              :bordered="false"
              :segmented="{ content: true }"
              class="workbench-block"
              data-block="inProgressContractsOrders"
              :data-degraded="String(overview.inProgressContractsOrders.degraded)"
            >
              <template #header>
                <div class="block-head flex items-center gap-8px">
                  <span class="font-500">{{ $t('page.workbench.block.inProgressContractsOrders') }}</span>
                  <span v-if="!overview.inProgressContractsOrders.degraded" class="block-count text-12px text-#666">
                    {{ formatCount(overview.inProgressContractsOrders.count) }}
                  </span>
                </div>
              </template>

              <NAlert
                v-if="overview.inProgressContractsOrders.degraded"
                type="error"
                :bordered="false"
                :show-icon="false"
                class="block-degraded"
              >
                <WorkbenchUpstreamErrorText :error="overview.inProgressContractsOrders.error" />
              </NAlert>

              <div class="flex-col-stretch gap-12px">
                <!-- 合同子块 -->
                <section
                  v-if="overview.inProgressContractsOrders.contracts"
                  class="contracts-part flex-col-stretch gap-8px"
                  data-part="contracts"
                  :data-degraded="String(overview.inProgressContractsOrders.contracts.degraded)"
                >
                  <div class="flex items-center justify-between gap-8px">
                    <div class="flex items-center gap-8px">
                      <span class="font-500">{{ $t('page.workbench.block.contracts') }}</span>
                      <span
                        v-if="!overview.inProgressContractsOrders.contracts.degraded"
                        class="part-count text-12px text-#666"
                      >
                        {{ formatCount(overview.inProgressContractsOrders.contracts.count) }}
                      </span>
                    </div>
                    <NButton
                      v-if="overview.inProgressContractsOrders.contracts.entry"
                      class="part-entry"
                      size="tiny"
                      quaternary
                      type="primary"
                      @click="goEntry(overview.inProgressContractsOrders.contracts.entry)"
                    >
                      {{ $t('page.workbench.entry') }}
                    </NButton>
                  </div>
                  <NAlert
                    v-if="overview.inProgressContractsOrders.contracts.degraded"
                    type="error"
                    :bordered="false"
                    :show-icon="false"
                    class="part-degraded"
                  >
                    <WorkbenchUpstreamErrorText :error="overview.inProgressContractsOrders.contracts.error" />
                  </NAlert>
                  <template v-else>
                    <div
                      v-if="(overview.inProgressContractsOrders.contracts.items ?? []).length"
                      class="part-items block-items flex-col-stretch gap-8px"
                    >
                      <div
                        v-for="row in (overview.inProgressContractsOrders.contracts.items ?? []).slice(0, 5)"
                        :key="row.id"
                        class="part-item block-item cursor-pointer rounded-4px p-8px hover:bg-#f5f5f5"
                        role="button"
                        tabindex="0"
                        @click="openContractItem(row)"
                      >
                        <div class="flex items-center justify-between gap-8px">
                          <span class="font-mono font-500">{{ row.contractNo }}</span>
                          <NTag size="small">{{ row.statusName }}</NTag>
                        </div>
                        <div class="mt-4px text-12px text-#666">
                          {{ $t('page.workbench.field.project') }}：{{ dash(row.projectName) }} ·
                          {{ $t('page.workbench.field.amount') }}：{{ formatMoney(row.amount) }} ·
                          {{ $t('page.workbench.field.createdAt') }}：{{ formatDateTime(row.createdAt) }}
                        </div>
                      </div>
                    </div>
                    <NEmpty v-else class="part-empty block-empty" size="small" :description="$t('page.workbench.empty')" />
                  </template>
                </section>

                <!-- 订单子块 -->
                <section
                  v-if="overview.inProgressContractsOrders.orders"
                  class="orders-part flex-col-stretch gap-8px"
                  data-part="orders"
                  :data-degraded="String(overview.inProgressContractsOrders.orders.degraded)"
                >
                  <div class="flex items-center justify-between gap-8px">
                    <div class="flex items-center gap-8px">
                      <span class="font-500">{{ $t('page.workbench.block.orders') }}</span>
                      <span
                        v-if="!overview.inProgressContractsOrders.orders.degraded"
                        class="part-count text-12px text-#666"
                      >
                        {{ formatCount(overview.inProgressContractsOrders.orders.count) }}
                      </span>
                    </div>
                    <NButton
                      v-if="overview.inProgressContractsOrders.orders.entry"
                      class="part-entry"
                      size="tiny"
                      quaternary
                      type="primary"
                      @click="goEntry(overview.inProgressContractsOrders.orders.entry)"
                    >
                      {{ $t('page.workbench.entry') }}
                    </NButton>
                  </div>
                  <NAlert
                    v-if="overview.inProgressContractsOrders.orders.degraded"
                    type="error"
                    :bordered="false"
                    :show-icon="false"
                    class="part-degraded"
                  >
                    <WorkbenchUpstreamErrorText :error="overview.inProgressContractsOrders.orders.error" />
                  </NAlert>
                  <template v-else>
                    <div
                      v-if="(overview.inProgressContractsOrders.orders.items ?? []).length"
                      class="part-items block-items flex-col-stretch gap-8px"
                    >
                      <div
                        v-for="row in (overview.inProgressContractsOrders.orders.items ?? []).slice(0, 5)"
                        :key="row.id"
                        class="part-item block-item cursor-pointer rounded-4px p-8px hover:bg-#f5f5f5"
                        role="button"
                        tabindex="0"
                        @click="openOrderItem(row)"
                      >
                        <div class="flex items-center justify-between gap-8px">
                          <span class="font-500">{{ row.projectName }}</span>
                          <NTag size="small">{{ row.statusName }}</NTag>
                        </div>
                        <div class="mt-4px text-12px text-#666">
                          {{ $t('page.workbench.field.orderId') }}：<span class="font-mono">{{ row.id }}</span> ·
                          {{ $t('page.workbench.field.owner') }}：{{ dash(row.ownerDisplayName) }} ·
                          {{ $t('page.workbench.field.amount') }}：{{ formatMoney(row.amount) }}
                        </div>
                      </div>
                    </div>
                    <NEmpty v-else class="part-empty block-empty" size="small" :description="$t('page.workbench.empty')" />
                  </template>
                </section>
              </div>
            </NCard>
          </div>
        </div>
      </NSpin>
    </NCard>
  </div>
</template>
