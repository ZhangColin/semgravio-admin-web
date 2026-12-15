<script setup lang="ts">
/**
 * 项目成本下钻抽屉（#61，#64 币种桶点亮，#130 计费项改造）——行点击打开，按当前时间窗拉单项目分解：
 * 五档 tile + 按币种成本 chips + 按计费项分解（byBillingItem，与总览共用单点组件，缺价项显「未配价」）
 * + byModel/byAgentKind 双柱状（复用总览同款组件）+ 未配价计费项清单（#130 八件口径：
 * billingItemName/meteringUnit/quantity，带名非 null 追加）。查无此号/无用量 = 全零 total +
 * 空结构（明确空态非 404），如实渲染零值即「该窗口无此项目用量」。
 */
import { computed, ref, watch } from 'vue';
import { fetchGetAiplatformProjectCostDetail } from '@/service/api';
import { $t } from '@/locales';
import { formatCount, formatDateTime } from '@/utils/common';
import { agentKindUsageRows, modelUsageRows } from './breakdown';
import CostBuckets from './cost-buckets.vue';
import ByBillingItemSection from './by-billing-item-section.vue';
import TokenUsageTiles from './token-usage-tiles.vue';
import BreakdownChart from './breakdown-chart.vue';

defineOptions({ name: 'AiplatformProjectCostDrawer' });

const props = defineProps<{
  projectId: string;
  /** 当前时间窗（与总览同窗下钻；序列化后的 from/to Instant UTC 串） */
  window: Api.Aiplatform.CostWindowParams;
}>();

const visible = defineModel<boolean>('visible', { default: false });

const detail = ref<Api.Aiplatform.ProjectCostDetail | null>(null);
const loading = ref(false);
const loadError = ref(false);

async function loadDetail() {
  loading.value = true;
  loadError.value = false;
  const { data, error } = await fetchGetAiplatformProjectCostDetail(props.projectId, props.window);
  loading.value = false;
  if (!error) detail.value = data;
  else loadError.value = true;
}

watch(visible, val => {
  if (val) {
    detail.value = null;
    loadDetail();
  }
});

/** 双分解图表行（口径标签合成单点 breakdown.ts，与总览页共用）。 */
const byModelRows = computed(() => modelUsageRows(detail.value?.byModel ?? []));
const byAgentKindRows = computed(() => agentKindUsageRows(detail.value?.byAgentKind ?? []));
</script>

<template>
  <NDrawer v-model:show="visible" :width="760">
    <NDrawerContent :title="$t('page.aiplatform.cost.drawer.detailTitle')" closable>
      <div class="flex-col-stretch gap-16px">
        <!-- 项目标识 + 窗口回显（from/to 原样回显契约串） -->
        <div class="grid grid-cols-[90px_1fr] gap-x-16px gap-y-10px text-14px">
          <span class="text-right text-#999">{{ $t('page.aiplatform.cost.projects.projectId') }}</span>
          <span class="font-mono">{{ projectId }}</span>
          <span class="text-right text-#999">{{ $t('page.aiplatform.cost.window') }}</span>
          <span class="font-mono">{{ formatDateTime(props.window.from) }} ~ {{ formatDateTime(props.window.to) }}</span>
        </div>

        <!-- 五档 tile（加载中 spin / 失败 toast 后零值空态如实呈现） -->
        <div>
          <div class="mb-8px font-600">{{ $t('page.aiplatform.cost.overview') }}</div>
          <TokenUsageTiles :total="detail?.total ?? null" :loading="loading" />
        </div>

        <!-- 按币种成本（admin#75 点亮：金额直读不折算；空对象＝空态不伪装 0） -->
        <div>
          <div class="mb-8px font-600">{{ $t('page.aiplatform.cost.costBuckets') }}</div>
          <CostBuckets :cost="detail?.cost ?? null" />
        </div>

        <!-- 按计费项分解（#130：与总览共用单点组件；缺价项显「未配价」不显 0，无数据出空态） -->
        <ByBillingItemSection :items="detail ? (detail.byBillingItem ?? []) : null" />

        <!-- 未配价计费项（#130 八件口径：billingItemName＋数量旁显示计量单位；空=构成完整） -->
        <div>
          <div class="mb-8px font-600">{{ $t('page.aiplatform.cost.drawer.unpricedTitle') }}</div>
          <div v-if="loading" class="flex-center h-40px">
            <NSpin />
          </div>
          <NEmpty v-else-if="loadError" size="small" :description="$t('page.aiplatform.cost.states.loadFailed')" />
          <NEmpty
            v-else-if="(detail?.unpriced ?? []).length === 0"
            size="small"
            :description="$t('page.aiplatform.cost.drawer.unpricedEmpty')"
          />
          <div v-else class="flex flex-wrap gap-8px">
            <!-- #109：带名以 band 判定、非 null 才追加（null＝不区分时段为常态——按张·按次项/无规则通道恒 null，恒显噪音大） -->
            <NTag v-for="(item, i) in detail?.unpriced" :key="i" type="warning" size="small">
              <span class="font-mono">{{ item.provider }}/{{ item.model }}</span>
              <span class="ml-4px">{{ item.billingItemName }}</span>
              <span class="ml-4px font-mono">{{ formatCount(item.quantity) }}</span>
              <span class="ml-4px">{{ item.meteringUnit }}</span>
              <span v-if="item.band !== null" class="ml-4px">· {{ item.bandName }}</span>
            </NTag>
          </div>
        </div>

        <!-- 双柱状（复用总览同款组件） -->
        <BreakdownChart
          :title="$t('page.aiplatform.cost.byModel')"
          :rows="byModelRows"
          :loading="loading"
          :error="loadError"
        />
        <BreakdownChart
          :title="$t('page.aiplatform.cost.byAgentKind')"
          :rows="byAgentKindRows"
          :loading="loading"
          :error="loadError"
        />
      </div>
    </NDrawerContent>
  </NDrawer>
</template>

<style scoped></style>
