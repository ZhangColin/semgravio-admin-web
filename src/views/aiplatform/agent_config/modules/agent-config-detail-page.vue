<script setup lang="ts">
/**
 * 智能体配置详情独立页（#146，本地非菜单路由 `/aiplatform/agent/config/:agentKey`，带返回／面包屑、
 * 可直达）。agentKey 为 main／executor 两座稳定键（未知键 404 空态）。
 *
 * 四页签（query `?tab=config|traces|edge|tools` 直达／刷新保留，缺省首签 config）：
 * - 配置：23 件读面编辑卡（8 件全量 PUT、单字段清空覆盖）。
 * - 变更留痕：20 件留痕时间线＋回滚（old 八件快照 PUT 写回）。
 * - 边缘调用点：四把窄面板（仅模型配置一件；写体严格 {modelConfigKey}）。
 * - 工具面：main／executor 两行槽位各自独立开关（写口只用 `PUT /agent-tools/{slot}/{toolName}`）。
 * 页面级拉一次模型配置清单共享配置签与边缘签。读码 `agent-config:read` 门控：无码不发请求并
 * 呈现无权提示；写口统一挂 `agent-config:write`。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NResult, NTabPane, NTabs } from 'naive-ui';
import {
  AGENT_CONFIG_DETAIL_TABS,
  AGENT_CONFIG_READ_AUTH,
  AGENT_KEYS,
  EDGE_KEYS,
  agentKeyLabel
} from '@/constants/aiplatform';
import type { AgentConfigDetailTab } from '@/constants/aiplatform';
import { fetchGetAiplatformModelConfigList } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { useQueryTab } from '@/hooks/common/query-tab';
import { $t } from '@/locales';
import AgentConfigPanel from './agent-config-panel.vue';
import AgentConfigTracesPanel from './agent-config-traces-panel.vue';
import EdgeModelPanel from './edge-model-panel.vue';
import ToolInventoryPanel from './tool-inventory-panel.vue';

defineOptions({ name: 'AiplatformAgentConfigDetail' });

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

const canRead = computed(() => hasAuth(AGENT_CONFIG_READ_AUTH));

const agentKeyRaw = computed(() => {
  const raw = route.params.agentKey;
  return Array.isArray(raw) ? (raw[0] ?? '') : String(raw ?? '');
});

/** 仅 main／executor 两座合法（未知键 404 空态，不发配置读请求）。 */
const isValidKey = computed(() => (AGENT_KEYS as readonly string[]).includes(agentKeyRaw.value));
const agentKey = computed(() => agentKeyRaw.value as Api.Aiplatform.AgentKey);

const { activeTab, setTab } = useQueryTab<AgentConfigDetailTab>(AGENT_CONFIG_DETAIL_TABS, 'config');

function onTabUpdate(value: string | number) {
  setTab(value as AgentConfigDetailTab);
}

/** 配置清单页面级拉一次，共享配置签与边缘四点；绑定写不反向改配置行，无需重拉。 */
const modelConfigs = ref<Api.Aiplatform.ModelConfig[]>([]);
const configLoading = ref(false);

async function loadModelConfigs() {
  configLoading.value = true;
  const { data, error } = await fetchGetAiplatformModelConfigList();
  if (!error) modelConfigs.value = data ?? [];
  configLoading.value = false;
}

watch(
  [canRead, isValidKey],
  ([readable, valid]) => {
    if (readable && valid) loadModelConfigs();
  },
  { immediate: true }
);

function goBack() {
  router.push('/aiplatform/agent/config');
}
</script>

<template>
  <div class="aiplatform-agent-config-detail-page min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper agent-detail-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.agentConfig.noPermission')" />
    </NCard>

    <template v-else>
      <!-- 头部：返回／标题＋配置座名＋配置键 -->
      <NCard :bordered="false" size="small" class="card-wrapper agent-detail-header">
        <div class="flex flex-wrap items-center justify-between gap-12px">
          <div class="flex flex-wrap items-center gap-12px">
            <NButton class="agent-back-btn" size="small" quaternary @click="goBack">
              {{ $t('page.aiplatform.agentConfig.back') }}
            </NButton>
            <span class="agent-detail-title text-16px font-500">
              {{ $t('page.aiplatform.agentConfig.detailTitle') }}
            </span>
            <span v-if="isValidKey" class="agent-detail-name font-500">{{ $t(agentKeyLabel[agentKey]) }}</span>
            <span class="agent-detail-key break-all font-mono text-12px text-#999">{{ agentKeyRaw }}</span>
          </div>
        </div>
      </NCard>

      <NCard v-if="!isValidKey" :bordered="false" size="small" class="card-wrapper agent-detail-not-found">
        <NResult
          status="404"
          size="small"
          :title="$t('page.aiplatform.agentConfig.notFoundTitle')"
          :description="$t('page.aiplatform.agentConfig.notFoundTip', { agentKey: agentKeyRaw })"
        />
      </NCard>

      <NCard v-else :bordered="false" size="small" class="card-wrapper agent-detail-tabs-card">
        <!-- display-directive 缺省 if：切签卸载重挂＝进入／切签即加载对应读面 -->
        <NTabs :value="activeTab" type="line" @update:value="onTabUpdate">
          <NTabPane name="config" :tab="$t('page.aiplatform.agentConfig.detailTabs.config')">
            <AgentConfigPanel
              :key="`config-${agentKey}`"
              :agent-key="agentKey"
              :model-configs="modelConfigs"
              :config-loading="configLoading"
            />
          </NTabPane>
          <NTabPane name="traces" :tab="$t('page.aiplatform.agentConfig.detailTabs.traces')">
            <AgentConfigTracesPanel :key="`traces-${agentKey}`" :agent-key="agentKey" />
          </NTabPane>
          <NTabPane name="edge" :tab="$t('page.aiplatform.agentConfig.detailTabs.edge')">
            <div class="flex-col-stretch gap-12px">
              <EdgeModelPanel
                v-for="key in EDGE_KEYS"
                :key="key"
                :edge-key="key"
                :model-configs="modelConfigs"
                :config-loading="configLoading"
              />
            </div>
          </NTabPane>
          <NTabPane name="tools" :tab="$t('page.aiplatform.agentConfig.detailTabs.tools')">
            <ToolInventoryPanel :key="`tools-${agentKey}`" />
          </NTabPane>
        </NTabs>
      </NCard>
    </template>
  </div>
</template>
