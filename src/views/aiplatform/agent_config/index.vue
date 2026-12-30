<script setup lang="tsx">
/**
 * AI 平台智能体配置页（#69 初建；#118 重设改版；#127 追平；#146 详情独立页）。
 *
 * 入口列表（菜单叶）：两座配置（main／executor）逐行呈现配置键、名称、生效模型配置（含覆盖
 * 标记）、系统提示词覆盖标记、最近写者与更新时间；行点击（或「详情」钮）进入独立详情页
 * `/aiplatform/agent/config/:agentKey`——配置编辑、变更留痕与回滚、边缘调用点、工具双槽全部
 * 收口在详情页或其页签。头部另给「边缘调用点」「工具面」直达入口（落 main 详情页对应页签）。
 * 读码 `agent-config:read` 门控：无码不发请求、呈现 403 无权提示。
 */
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NResult, NTag } from 'naive-ui';
import type { DataTableColumn } from 'naive-ui';
import { AGENT_CONFIG_READ_AUTH, AGENT_KEYS, agentKeyLabel } from '@/constants/aiplatform';
import { fetchGetAiplatformAgentConfig } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';

defineOptions({ name: 'AiplatformAgentConfig' });

const router = useRouter();
const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(AGENT_CONFIG_READ_AUTH));

const loading = ref(false);
const agents = ref<Api.Aiplatform.AgentConfig[]>([]);

async function loadAgents() {
  if (!canRead.value) return;
  loading.value = true;
  const results = await Promise.all(AGENT_KEYS.map(key => fetchGetAiplatformAgentConfig(key)));
  loading.value = false;
  const rows: Api.Aiplatform.AgentConfig[] = [];
  results.forEach(res => {
    if (!res.error && res.data) rows.push(res.data);
  });
  agents.value = rows.sort((a, b) => AGENT_KEYS.indexOf(a.agentKey) - AGENT_KEYS.indexOf(b.agentKey));
}

watch(
  canRead,
  readable => {
    if (readable) loadAgents();
  },
  { immediate: true }
);

function openDetail(row: Api.Aiplatform.AgentConfig) {
  router.push(`/aiplatform/agent/config/${row.agentKey}`);
}

function openTab(tab: 'edge' | 'tools') {
  router.push(`/aiplatform/agent/config/main?tab=${tab}`);
}

/** 行点击进入详情页（按钮点击不触发——行内操作钮优先）。 */
function rowProps(row: Api.Aiplatform.AgentConfig) {
  return {
    style: 'cursor: pointer',
    onClick: (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, a')) return;
      openDetail(row);
    }
  };
}

const columns = computed<DataTableColumn<Api.Aiplatform.AgentConfig>[]>(() => [
  {
    key: 'agentKey',
    title: $t('page.aiplatform.agentConfig.list.agentKey'),
    align: 'center',
    width: 120,
    render: row => <span class="font-mono">{row.agentKey}</span>
  },
  {
    key: 'agentName',
    title: $t('page.aiplatform.agentConfig.list.agentName'),
    align: 'center',
    width: 140,
    render: row => <span class="font-500">{row.agentName || $t(agentKeyLabel[row.agentKey])}</span>
  },
  {
    key: 'modelConfigKey',
    title: $t('page.aiplatform.agentConfig.list.modelConfigKey'),
    align: 'center',
    minWidth: 200,
    render: row => (
      <div class="agent-list-model flex-center gap-6px">
        <span class="font-mono">{row.modelConfigKey}</span>
        <NTag size="small" type={row.modelConfigKeyOverridden ? 'warning' : 'default'}>
          {row.modelConfigKeyOverridden
            ? $t('page.aiplatform.agentConfig.edit.overridden')
            : $t('page.aiplatform.agentConfig.edit.defaultTag')}
        </NTag>
      </div>
    )
  },
  {
    key: 'systemPrompt',
    title: $t('page.aiplatform.agentConfig.list.systemPrompt'),
    align: 'center',
    width: 130,
    render: row => (
      <NTag class="agent-list-prompt" size="small" type={row.systemPromptOverridden ? 'warning' : 'default'}>
        {row.systemPromptOverridden
          ? $t('page.aiplatform.agentConfig.edit.overridden')
          : $t('page.aiplatform.agentConfig.edit.defaultTag')}
      </NTag>
    )
  },
  {
    key: 'operator',
    title: $t('page.aiplatform.agentConfig.list.lastWrite'),
    align: 'center',
    width: 130,
    render: row => row.operatorName ?? '-'
  },
  {
    key: 'updatedAt',
    title: $t('page.aiplatform.agentConfig.list.updatedAt'),
    align: 'center',
    width: 170,
    render: row => <span class="font-mono">{row.updatedAt ? formatDateTime(row.updatedAt) : '-'}</span>
  },
  {
    key: 'operate',
    title: $t('common.operate'),
    align: 'center',
    width: 110,
    render: row => (
      <NButton type="primary" ghost size="small" class="agent-detail-btn" onClick={() => openDetail(row)}>
        {$t('page.aiplatform.agentConfig.detail')}
      </NButton>
    )
  }
]);
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper agent-list-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.agentConfig.noPermission')" />
    </NCard>

    <NCard v-else :title="$t('page.aiplatform.agentConfig.title')" :bordered="false" size="small" class="card-wrapper">
      <template #header-extra>
        <div class="flex items-center gap-8px">
          <NButton class="agent-edge-entry" size="small" @click="openTab('edge')">
            {{ $t('page.aiplatform.agentConfig.tab.edge') }}
          </NButton>
          <NButton class="agent-tools-entry" size="small" @click="openTab('tools')">
            {{ $t('page.aiplatform.agentConfig.tab.tools') }}
          </NButton>
          <NButton class="agent-list-refresh" size="small" :loading="loading" @click="loadAgents">
            {{ $t('common.refresh') }}
          </NButton>
        </div>
      </template>
      <NDataTable
        :columns="columns"
        :data="agents"
        size="small"
        :row-key="row => row.agentKey"
        :loading="loading"
        :row-props="rowProps"
      />
    </NCard>
  </div>
</template>
