<script setup lang="ts">
/**
 * AI 平台知识观测页（#117，BFF #145 镜像 aiplatform #639；#136 三签合并：命中留痕／向量健康／飞轮三个数）。
 *
 * NTabs 三签：命中留痕（默认首签；筛选＋分页表）、向量健康（当次探活三件）、飞轮三个数（全量分组
 * 汇总＋按项目分页表）。`?tab=retrievals|health|flywheel` query 直达＋刷新保留（缺省或未收录值落首签
 * retrievals）；display-directive 缺省 if＝切签卸载重挂，进入／切签即加载对应读口。
 * 三读域共用 `admin:aiplatform:knowledge:read`（#135 飞轮统计并入）：无码不挂载任何页签＝零请求＋403 无权提示。
 */
import { computed } from 'vue';
import { KNOWLEDGE_READ_AUTH, KNOWLEDGE_TABS } from '@/constants/aiplatform';
import type { KnowledgeTab } from '@/constants/aiplatform';
import { useAuth } from '@/hooks/business/auth';
import { useQueryTab } from '@/hooks/common/query-tab';
import { $t } from '@/locales';
import FlywheelPane from './modules/flywheel-pane.vue';
import KnowledgeHealthPane from './modules/knowledge-health-pane.vue';
import KnowledgeRetrievalsPane from './modules/knowledge-retrievals-pane.vue';

defineOptions({ name: 'AiplatformKnowledge' });

const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(KNOWLEDGE_READ_AUTH));
const { activeTab, setTab } = useQueryTab(KNOWLEDGE_TABS, 'retrievals');

function onTabUpdate(value: string | number) {
  setTab(value as KnowledgeTab);
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper">
      <NResult status="403" size="small" :title="$t('page.aiplatform.knowledge.noPermission')" />
    </NCard>

    <NCard v-else :bordered="false" size="small" class="card-wrapper">
      <!-- display-directive 缺省 if：切签卸载重挂＝进入/切签即加载对应页签读口 -->
      <NTabs :value="activeTab" type="line" @update:value="onTabUpdate">
        <NTabPane name="retrievals" :tab="$t('page.aiplatform.knowledge.tab.retrievals')">
          <KnowledgeRetrievalsPane />
        </NTabPane>
        <NTabPane name="health" :tab="$t('page.aiplatform.knowledge.tab.health')">
          <KnowledgeHealthPane />
        </NTabPane>
        <NTabPane name="flywheel" :tab="$t('page.aiplatform.knowledge.tab.flywheel')">
          <FlywheelPane />
        </NTabPane>
      </NTabs>
    </NCard>
  </div>
</template>
