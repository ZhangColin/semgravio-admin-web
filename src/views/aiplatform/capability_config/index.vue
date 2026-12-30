<script setup lang="tsx">
/**
 * AI 平台能力配置页（#125，BFF #149 镜像 aiplatform #708；#146 详情独立页）。
 *
 * 两类固定能力（web_search／web_fetch，标题直读响应 displayName，不硬编码能力名映射）的入口
 * 列表：进入页面读 `GET /capability-configs`（清单内嵌各能力候选队列）。列表行点击（或「详情」钮）
 * 进入独立详情页 `/aiplatform/capability/config/:capabilityKey`——候选队列（增改删/移动/启停/
 * 刷新）与编排留痕全部收口在详情页。
 * 读码 `admin:aiplatform:capability-config:read` 门控：无码不发请求、呈现 403 无权回退。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NResult } from 'naive-ui';
import type { DataTableColumn } from 'naive-ui';
import { CAPABILITY_CONFIG_READ_AUTH } from '@/constants/aiplatform';
import { fetchGetAiplatformCapabilityConfigList } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';

defineOptions({ name: 'AiplatformCapabilityConfig' });

const router = useRouter();
const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(CAPABILITY_CONFIG_READ_AUTH));

const loading = ref(false);
const capabilities = ref<Api.Aiplatform.CapabilityConfig[]>([]);

async function loadCapabilities() {
  if (!canRead.value) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformCapabilityConfigList();
  loading.value = false;
  if (!error && data) capabilities.value = data;
}

watch(canRead, readable => {
  if (readable) loadCapabilities();
});

onMounted(() => {
  if (canRead.value) loadCapabilities();
});

function primaryCandidate(cap: Api.Aiplatform.CapabilityConfig): string {
  const sorted = [...(cap.candidates ?? [])].sort((a, b) => a.priority - b.priority);
  return sorted[0]?.providerKey ?? '-';
}

function openDetail(row: Api.Aiplatform.CapabilityConfig) {
  router.push(`/aiplatform/capability/config/${encodeURIComponent(row.capabilityKey)}`);
}

/** 行点击进入详情页（按钮点击不触发——行内操作钮优先）。 */
function rowProps(row: Api.Aiplatform.CapabilityConfig) {
  return {
    style: 'cursor: pointer',
    onClick: (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, a')) return;
      openDetail(row);
    }
  };
}

const columns = computed<DataTableColumn<Api.Aiplatform.CapabilityConfig>[]>(() => [
  {
    key: 'displayName',
    title: $t('page.aiplatform.capabilityConfig.columns.displayName'),
    align: 'center',
    minWidth: 180,
    render: row => <span class="font-500">{row.displayName}</span>
  },
  {
    key: 'capabilityKey',
    title: $t('page.aiplatform.capabilityConfig.columns.capabilityKey'),
    align: 'center',
    width: 200,
    render: row => <span class="font-mono">{row.capabilityKey}</span>
  },
  {
    key: 'candidateCount',
    title: $t('page.aiplatform.capabilityConfig.columns.candidateCount'),
    align: 'center',
    width: 120,
    render: row => (row.candidates ?? []).length
  },
  {
    key: 'primaryCandidate',
    title: $t('page.aiplatform.capabilityConfig.columns.primaryCandidate'),
    align: 'center',
    minWidth: 180,
    render: row => <span class="font-mono">{primaryCandidate(row)}</span>
  },
  {
    key: 'operate',
    title: $t('common.operate'),
    align: 'center',
    width: 110,
    render: row => (
      <NButton type="primary" ghost size="small" class="capability-detail-btn" onClick={() => openDetail(row)}>
        {$t('page.aiplatform.capabilityConfig.detail')}
      </NButton>
    )
  }
]);
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper capability-list-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.capabilityConfig.noPermission')" />
    </NCard>

    <NCard v-else :title="$t('page.aiplatform.capabilityConfig.title')" :bordered="false" size="small" class="card-wrapper">
      <template #header-extra>
        <NButton size="small" class="capability-list-refresh" :loading="loading" @click="loadCapabilities">
          {{ $t('page.aiplatform.capabilityConfig.refresh') }}
        </NButton>
      </template>
      <NDataTable
        :columns="columns"
        :data="capabilities"
        size="small"
        :loading="loading"
        :row-props="rowProps"
      />
    </NCard>
  </div>
</template>
