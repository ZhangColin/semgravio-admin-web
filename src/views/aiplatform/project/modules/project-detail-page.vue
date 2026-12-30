<script setup lang="ts">
/**
 * 项目详情独立页（#138，本地非菜单路由 `/aiplatform/project/:projectId`，带返回／面包屑、可直达）。
 *
 * 头部：项目名／ID、容器状态标注、预览链接（未生成不显示；复制／新窗口打开；休眠时提示首次打开
 * 可能等待启动，不调用唤醒接口）与回收项目钮（project:reclaim）。
 * 七页签（query `?tab=overview|conversation|prd|versions|files|production|billing` 直达／刷新保留，
 * 缺省首签 overview）：概览（预览＋容器状态、所属用户、保持运行与动作记录）／对话／PRD／版本／
 * 文件／生产承接（production:read）／资金（billing:read）。
 * 读码 `project:read` 门控：无读码不发请求并呈现无权提示；详情 404 PRJ_001（4001）原文展示。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NResult, NSpin, NTag } from 'naive-ui';
import {
  BILLING_READ_AUTH,
  PRODUCTION_READ_AUTH,
  PROJECT_DETAIL_TABS,
  PROJECT_READ_AUTH,
  PROJECT_RECLAIM_AUTH,
  projectContainerStatusTagColor
} from '@/constants/aiplatform';
import type { ProjectDetailTab } from '@/constants/aiplatform';
import { fetchGetAiplatformProject, fetchReclaimAiplatformProject } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { useQueryTab } from '@/hooks/common/query-tab';
import { $t } from '@/locales';
import ProjectOverviewPane from './project-overview-pane.vue';
import ProjectBillingPane from './project-billing-pane.vue';
import ProjectPreviewLink from './project-preview-link.vue';
import ConversationPane from './conversation-pane.vue';
import PrdPane from './prd-pane.vue';
import VersionsPane from './versions-pane.vue';
import FilesPane from './files-pane.vue';
import ProductionHandoffPane from './production-handoff-pane.vue';
import ReclaimReceiptModal from '../../modules/reclaim-receipt-modal.vue';

defineOptions({ name: 'AiplatformProjectDetail' });

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

const canRead = computed(() => hasAuth(PROJECT_READ_AUTH));
const canReclaim = computed(() => hasAuth(PROJECT_RECLAIM_AUTH));
const canReadProduction = computed(() => hasAuth(PRODUCTION_READ_AUTH));
const canReadBilling = computed(() => hasAuth(BILLING_READ_AUTH));

const projectId = computed(() => {
  const raw = route.params.projectId;
  return Array.isArray(raw) ? (raw[0] ?? '') : String(raw ?? '');
});

const { activeTab, setTab } = useQueryTab<ProjectDetailTab>(PROJECT_DETAIL_TABS, 'overview');

/** 有读码门控的页签（production／billing 无读码不渲染；深链指向不可见页签时回落概览）。 */
const visibleTabs = computed<ProjectDetailTab[]>(() => {
  const tabs: ProjectDetailTab[] = ['overview', 'conversation', 'prd', 'versions', 'files'];
  if (canReadProduction.value) tabs.push('production');
  if (canReadBilling.value) tabs.push('billing');
  return tabs;
});

watch(
  [visibleTabs, activeTab],
  () => {
    if (!visibleTabs.value.includes(activeTab.value)) setTab('overview');
  },
  { immediate: true }
);

const detail = ref<Api.Aiplatform.ProjectDetail | null>(null);
const loading = ref(false);
const loadError = ref<string | null>(null);
// 盖帽布尔三态（#97）：详情下发真值初始化，null＝未知；本详情页内已确认目标值切签重挂不丢。
const productionSupplementRequired = ref<boolean | null>(null);

async function loadDetail() {
  if (!canRead.value || !projectId.value) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformProject(projectId.value);
  loading.value = false;
  if (error) {
    const respData = error.response?.data as { message?: string } | undefined;
    loadError.value = respData?.message ?? error.message;
    detail.value = null;
    return;
  }
  detail.value = data ?? null;
  loadError.value = null;
  productionSupplementRequired.value = data?.needsUserSupplement ?? null;
}

function onProjectUpdated(next: Api.Aiplatform.ProjectDetail) {
  detail.value = next;
}

function onTabUpdate(value: string | number) {
  setTab(value as ProjectDetailTab);
}

function goBack() {
  router.push('/aiplatform/project');
}

/* ---- 一键回收（#105）：$dialog 二次确认 → 同形回执 modal → 关闭回执后返回列表 ---- */
const reclaimReceipt = ref<Api.Aiplatform.ReclaimResponse | null>(null);
const reclaimReceiptVisible = ref(false);

function handleReclaim() {
  const target = detail.value;
  if (!target) return;
  window.$dialog?.warning({
    title: $t('page.aiplatform.project.reclaimConfirm.title'),
    content: `${target.name}（${target.id}）\n${$t('page.aiplatform.project.reclaimConfirm.tip')}`,
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { data: receipt, error } = await fetchReclaimAiplatformProject(target.id);
      if (!error && receipt) {
        reclaimReceipt.value = receipt;
        reclaimReceiptVisible.value = true;
      }
    }
  });
}

watch(reclaimReceiptVisible, visible => {
  if (!visible && reclaimReceipt.value) {
    // 回收受理即删：回执收口后返回项目列表（列表重新加载即不见已删项目）
    router.push('/aiplatform/project');
  }
});

watch(
  projectId,
  () => {
    detail.value = null;
    loadError.value = null;
    productionSupplementRequired.value = null;
    reclaimReceipt.value = null;
    reclaimReceiptVisible.value = false;
    loadDetail();
  },
  { immediate: true }
);

watch(canRead, readable => {
  if (readable) loadDetail();
});
</script>

<template>
  <div class="aiplatform-project-detail-page min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper project-detail-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.project.noPermission')" />
    </NCard>

    <template v-else>
      <!-- 头部：返回／标题＋容器状态＋预览链接（未生成不显示）＋回收钮 -->
      <NCard :bordered="false" size="small" class="card-wrapper project-detail-header">
        <div class="flex flex-wrap items-center justify-between gap-12px">
          <div class="flex flex-wrap items-center gap-12px">
            <NButton class="project-back-btn" size="small" quaternary @click="goBack">
              {{ $t('page.aiplatform.project.back') }}
            </NButton>
            <span class="project-detail-title text-16px font-500">
              {{ detail?.name ?? $t('page.aiplatform.project.detailTitle') }}
            </span>
            <span v-if="detail" class="project-detail-id font-mono text-12px text-#999">
              {{ detail.id }}
            </span>
            <NTag
              v-if="detail"
              class="project-container-status"
              :type="projectContainerStatusTagColor[detail.containerStatus] ?? 'default'"
              size="small"
            >
              {{ detail.containerStatusName }}
            </NTag>
          </div>
          <div v-if="detail" class="flex flex-wrap items-center gap-8px">
            <NButton v-if="canReclaim" type="error" size="small" class="project-reclaim-btn" @click="handleReclaim">
              {{ $t('page.aiplatform.project.reclaim') }}
            </NButton>
          </div>
        </div>
        <!-- 预览链接：未生成（previewUrl null）整块隐藏；休眠附提示不调唤醒接口 -->
        <div v-if="detail && detail.previewUrl" class="mt-10px flex flex-wrap items-center gap-8px">
          <span class="text-12px text-#999">{{ $t('page.aiplatform.project.preview') }}</span>
          <ProjectPreviewLink :preview-url="detail.previewUrl" :container-status="detail.containerStatus" />
        </div>
      </NCard>

      <!-- 加载 / 加载失败（404 PRJ_001 原文） / 七页签 -->
      <NCard v-if="loading && !detail" :bordered="false" size="small" class="card-wrapper">
        <div class="flex-center min-h-200px">
          <NSpin />
        </div>
      </NCard>

      <NCard v-else-if="loadError && !detail" :bordered="false" size="small" class="card-wrapper project-detail-error">
        <NResult
          status="error"
          size="small"
          :title="$t('page.aiplatform.project.loadErrorTitle')"
          :description="loadError"
        />
      </NCard>

      <NCard v-else-if="detail" :bordered="false" size="small" class="card-wrapper project-detail-tabs-card">
        <NTabs :value="activeTab" type="line" @update:value="onTabUpdate">
          <NTabPane name="overview" :tab="$t('page.aiplatform.project.detailTabs.overview')">
            <ProjectOverviewPane
              v-if="activeTab === 'overview'"
              :project="detail"
              @updated="onProjectUpdated"
            />
          </NTabPane>
          <NTabPane name="conversation" :tab="$t('page.aiplatform.project.detailTabs.conversation')">
            <ConversationPane v-if="activeTab === 'conversation'" :project-id="projectId" />
          </NTabPane>
          <NTabPane name="prd" :tab="$t('page.aiplatform.project.detailTabs.prd')">
            <PrdPane v-if="activeTab === 'prd'" :project-id="projectId" />
          </NTabPane>
          <NTabPane name="versions" :tab="$t('page.aiplatform.project.detailTabs.versions')">
            <VersionsPane v-if="activeTab === 'versions'" :project-id="projectId" />
          </NTabPane>
          <NTabPane name="files" :tab="$t('page.aiplatform.project.detailTabs.files')">
            <FilesPane v-if="activeTab === 'files'" :project-id="projectId" />
          </NTabPane>
          <NTabPane
            v-if="canReadProduction"
            name="production"
            :tab="$t('page.aiplatform.project.detailTabs.production')"
          >
            <ProductionHandoffPane
              v-if="activeTab === 'production'"
              v-model:supplement-required="productionSupplementRequired"
              :project-id="projectId"
            />
          </NTabPane>
          <NTabPane v-if="canReadBilling" name="billing" :tab="$t('page.aiplatform.project.detailTabs.billing')">
            <ProjectBillingPane v-if="activeTab === 'billing'" :project-id="projectId" />
          </NTabPane>
        </NTabs>
      </NCard>

      <!-- 回收回执（#105：两端点同形回执共用 modal——逐面 CLEAN/RESIDUE/UNKNOWN 如实分示） -->
      <ReclaimReceiptModal v-model:visible="reclaimReceiptVisible" :receipt="reclaimReceipt" />
    </template>
  </div>
</template>
