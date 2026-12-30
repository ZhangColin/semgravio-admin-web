<script setup lang="ts">
/**
 * AI 平台余额与流水页（#139，新叶 381，`/aiplatform/billing`，读码 `billing:read`）。
 *
 * 三页签（query `?tab=pools|actions|params` 直达／刷新保留，缺省首签 pools；NTabs display-directive
 * 缺省 if＝切签卸载重挂，进入页签即加载对应读口）：
 * - 余额池：kind 账户池/项目池切换＋keyword（显示名/登录标识/项目名）＋分页 1-based；点池看流水（抽屉）。
 * - 操作记录：全平台运营操作记录（actionType 筛选）；前后余额、detail 原样、关联名字可点。
 * - 计费参数：不分页全量按 paramKey 升序；修改挂 billing:param（枚举下拉＋二次确认＋原因）。
 * 无读码不发请求、呈现 403 无权提示。
 */
import { computed } from 'vue';
import { NCard, NResult, NTabPane, NTabs } from 'naive-ui';
import { BILLING_READ_AUTH, BILLING_TABS } from '@/constants/aiplatform';
import type { BillingTab } from '@/constants/aiplatform';
import { useAuth } from '@/hooks/business/auth';
import { useQueryTab } from '@/hooks/common/query-tab';
import { $t } from '@/locales';
import BillingPoolsPane from './modules/billing-pools-pane.vue';
import BillingActionsPane from './modules/billing-actions-pane.vue';
import BillingParamsPane from './modules/billing-params-pane.vue';

defineOptions({ name: 'AiplatformBilling' });

const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(BILLING_READ_AUTH));

const { activeTab, setTab } = useQueryTab<BillingTab>(BILLING_TABS, 'pools');

function onTabUpdate(value: string | number) {
  setTab(value as BillingTab);
}
</script>

<template>
  <div class="aiplatform-billing-page min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper billing-no-permission">
      <NResult status="403" size="small" :title="$t('page.aiplatform.billing.noPermission')" />
    </NCard>

    <template v-else>
      <NCard
        :title="$t('page.aiplatform.billing.title')"
        :bordered="false"
        size="small"
        class="card-wrapper billing-tabs-card"
      >
        <!-- display-directive 缺省 if：切签卸载重挂＝进入/切签即加载对应页签读口 -->
        <NTabs :value="activeTab" type="line" class="billing-tabs" @update:value="onTabUpdate">
          <NTabPane name="pools" :tab="$t('page.aiplatform.billing.tab.pools')">
            <BillingPoolsPane />
          </NTabPane>
          <NTabPane name="actions" :tab="$t('page.aiplatform.billing.tab.actions')">
            <BillingActionsPane />
          </NTabPane>
          <NTabPane name="params" :tab="$t('page.aiplatform.billing.tab.params')">
            <BillingParamsPane />
          </NTabPane>
        </NTabs>
      </NCard>
    </template>
  </div>
</template>
