<script setup lang="ts">
/**
 * 能力配置详情独立页（#146，本地非菜单路由 `/aiplatform/capability/config/:capabilityKey`，带返回／
 * 面包屑、可直达）。
 *
 * 无单行读口——进入即读 `GET /capability-configs` 清单并按 capabilityKey 取对应能力（不存在键
 * 呈现 404 空态、不发候选/留痕请求）。两页签（query `?tab=candidates|traces` 直达／刷新保留，缺省
 * 首签 candidates）：
 * - 候选队列：候选增改删、队序（首位首选）、启停、刷新队列（回执＝整队列）。
 * - 编排留痕：候选编排时间线（按变化项过滤）。
 * 写口挂 `capability-config:write`；读码 `capability-config:read` 门控：无码不发请求并呈现无权提示。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NResult, NSpin, NTabPane, NTabs } from 'naive-ui';
import { CAPABILITY_CONFIG_DETAIL_TABS, CAPABILITY_CONFIG_READ_AUTH } from '@/constants/aiplatform';
import type { CapabilityConfigDetailTab } from '@/constants/aiplatform';
import { fetchGetAiplatformCapabilityConfigList } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { useQueryTab } from '@/hooks/common/query-tab';
import { $t } from '@/locales';
import CapabilityCandidatesPanel from './capability-candidates-panel.vue';
import CapabilityTracesPanel from './capability-traces-panel.vue';

defineOptions({ name: 'AiplatformCapabilityConfigDetail' });

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

const canRead = computed(() => hasAuth(CAPABILITY_CONFIG_READ_AUTH));

const capabilityKey = computed(() => {
  const raw = route.params.capabilityKey;
  return Array.isArray(raw) ? (raw[0] ?? '') : String(raw ?? '');
});

const { activeTab, setTab } = useQueryTab<CapabilityConfigDetailTab>(CAPABILITY_CONFIG_DETAIL_TABS, 'candidates');

function onTabUpdate(value: string | number) {
  setTab(value as CapabilityConfigDetailTab);
}

/** 队列稳定按 priority 升序（回执整队列直灌；服务端本就定序，端侧兜底保证呈现序）。 */
function sortQueue(queue: Api.Aiplatform.CapabilityCandidate[]) {
  return [...queue].sort((a, b) => a.priority - b.priority);
}

const capability = ref<Api.Aiplatform.CapabilityConfig | null>(null);
const loading = ref(false);
const loadError = ref<string | null>(null);
const notFound = ref(false);

/** 无单行读口：由 `GET /capability-configs` 清单取对应能力（不存在键 → 404 空态）。 */
async function loadCapability() {
  if (!canRead.value || !capabilityKey.value) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformCapabilityConfigList();
  loading.value = false;
  if (error) {
    const respData = error.response?.data as { message?: string } | undefined;
    loadError.value = respData?.message ?? error.message;
    capability.value = null;
    notFound.value = false;
    return;
  }
  const found = (data ?? []).find(cap => cap.capabilityKey === capabilityKey.value);
  if (!found) {
    loadError.value = null;
    capability.value = null;
    notFound.value = true;
    return;
  }
  loadError.value = null;
  notFound.value = false;
  capability.value = { ...found, candidates: sortQueue(found.candidates ?? []) };
}

watch(
  capabilityKey,
  () => {
    capability.value = null;
    loadError.value = null;
    notFound.value = false;
    loadCapability();
  },
  { immediate: true }
);

watch(canRead, readable => {
  if (readable) loadCapability();
});

/** 整队列回执替换本地队列（刷新／增／改／删共用）。 */
function replaceQueue(queue: Api.Aiplatform.CapabilityCandidate[]) {
  if (!capability.value) return;
  capability.value = { ...capability.value, candidates: sortQueue(queue) };
}

function goBack() {
  router.push('/aiplatform/capability/config');
}
</script>

<template>
  <div class="aiplatform-capability-config-detail-page min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper capability-detail-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.capabilityConfig.noPermission')" />
    </NCard>

    <template v-else>
      <!-- 头部：返回／标题＋能力名＋能力键 -->
      <NCard :bordered="false" size="small" class="card-wrapper capability-detail-header">
        <div class="flex flex-wrap items-center justify-between gap-12px">
          <div class="flex flex-wrap items-center gap-12px">
            <NButton class="capability-back-btn" size="small" quaternary @click="goBack">
              {{ $t('page.aiplatform.capabilityConfig.back') }}
            </NButton>
            <span class="capability-detail-title text-16px font-500">
              {{ $t('page.aiplatform.capabilityConfig.detailTitle') }}
            </span>
            <span v-if="capability" class="capability-detail-name font-500">{{ capability.displayName }}</span>
            <span class="capability-detail-key break-all font-mono text-12px text-#999">
              {{ capability?.capabilityKey ?? capabilityKey }}
            </span>
          </div>
        </div>
      </NCard>

      <NCard v-if="loading && !capability && !notFound && !loadError" :bordered="false" size="small" class="card-wrapper">
        <div class="flex-center min-h-200px">
          <NSpin />
        </div>
      </NCard>

      <NCard v-else-if="loadError && !capability" :bordered="false" size="small" class="card-wrapper capability-detail-error">
        <NResult
          status="error"
          size="small"
          :title="$t('page.aiplatform.capabilityConfig.loadErrorTitle')"
          :description="loadError"
        />
      </NCard>

      <NCard v-else-if="notFound" :bordered="false" size="small" class="card-wrapper capability-detail-not-found">
        <NResult
          status="404"
          size="small"
          :title="$t('page.aiplatform.capabilityConfig.notFoundTitle')"
          :description="$t('page.aiplatform.capabilityConfig.notFoundTip', { capabilityKey })"
        />
      </NCard>

      <NCard v-else-if="capability" :bordered="false" size="small" class="card-wrapper capability-detail-tabs-card">
        <NTabs :value="activeTab" type="line" @update:value="onTabUpdate">
          <NTabPane name="candidates" :tab="$t('page.aiplatform.capabilityConfig.detailTabs.candidates')">
            <CapabilityCandidatesPanel
              :key="`candidates-${capabilityKey}`"
              :capability="capability"
              @queue-updated="replaceQueue"
            />
          </NTabPane>
          <NTabPane name="traces" :tab="$t('page.aiplatform.capabilityConfig.detailTabs.traces')">
            <CapabilityTracesPanel
              :key="`traces-${capabilityKey}`"
              :capability-key="capability.capabilityKey"
              :display-name="capability.displayName"
            />
          </NTabPane>
        </NTabs>
      </NCard>
    </template>
  </div>
</template>
