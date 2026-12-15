<script setup lang="ts">
/**
 * AI 平台智能体配置页（#69 初建；#118 重设改版；#127 追平——两座＋23 件读面＋8 件全量 PUT＋边缘四把＋工具双槽位）。
 *
 * NTabs 四签：main / executor 两座（各含编辑卡＋留痕时间线卡，面板自管）＋
 * 边缘调用点（四把窄面板，agent-config:read 门控）＋工具面（main／executor 两行槽位各自独立开关）。
 * 模型配置清单页面级拉一次共享；两座保存 8 件全量回传；边缘写体仅 modelConfigKey。
 */
import { onMounted, ref } from 'vue';
import { AGENT_CONFIG_READ_AUTH, AGENT_KEYS, EDGE_KEYS, agentKeyLabel } from '@/constants/aiplatform';
import { fetchGetAiplatformModelConfigList } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import AgentConfigPanel from './modules/agent-config-panel.vue';
import EdgeModelPanel from './modules/edge-model-panel.vue';
import ToolInventoryPanel from './modules/tool-inventory-panel.vue';

defineOptions({ name: 'AiplatformAgentConfig' });

const { hasAuth } = useAuth();
const canReadEdge = hasAuth(AGENT_CONFIG_READ_AUTH);

/** 配置清单页面级拉一次，共享三座与边缘四点；绑定写不反向改配置行，无需重拉。 */
const modelConfigs = ref<Api.Aiplatform.ModelConfig[]>([]);
const configLoading = ref(false);

async function loadModelConfigs() {
  configLoading.value = true;
  const { data, error } = await fetchGetAiplatformModelConfigList();
  if (!error) modelConfigs.value = data ?? [];
  configLoading.value = false;
}

onMounted(loadModelConfigs);
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard :title="$t('page.aiplatform.agentConfig.title')" :bordered="false" size="small" class="card-wrapper">
      <!-- display-directive 缺省 if：切签卸载重挂＝进入/切签即加载对应座读面（T2 指派页同款） -->
      <NTabs type="line">
        <NTabPane v-for="key in AGENT_KEYS" :key="key" :name="key" :tab="$t(agentKeyLabel[key])">
          <AgentConfigPanel :agent-key="key" :model-configs="modelConfigs" :config-loading="configLoading" />
        </NTabPane>
        <NTabPane v-if="canReadEdge" name="edge" :tab="$t('page.aiplatform.agentConfig.tab.edge')">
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
        <NTabPane name="tools" :tab="$t('page.aiplatform.agentConfig.tab.tools')">
          <ToolInventoryPanel />
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>
