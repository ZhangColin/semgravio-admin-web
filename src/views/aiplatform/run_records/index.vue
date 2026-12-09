<script setup lang="ts">
/**
 * AI 平台生成过程统计页（#121，BFF #147 镜像 aiplatform #677/#682/#683）——六读口一页一码：
 * 上方共用筛选条（窗口 yyyy-MM-dd 闭区间可缺省＝服务端近 7 天 / runType / version 五口同绑，
 * projectId＋runKind 仅错误口携带）＋生效窗口回显（回执 from/to——缺省窗口实际落在哪段）。
 * 五视图按通报票优先级排布：错误类别（行五件＋按项目分布 tag 点击下钻逐场）→ 失控苗头
 * （三信号三态：有率/真 0%/分母 0 null）→ 耗时结构（四桶条形＋命令动作分布＋交回）→
 * 时长费用分位（中位/p90 最近秩法不取平均、费用按币种各算）→ 按日汇总（概览位）。
 * 六口共用权限码 `admin:aiplatform:run-records:read`（无码不发请求、呈现 403 无权提示）；
 * 老档不进不伪装（stats null / rate null / 空对象如实呈现，区别于真 0）。
 */
import { computed, onMounted, ref } from 'vue';
import type { Ref } from 'vue';
import { NCard } from 'naive-ui';
import { RUN_RECORDS_READ_AUTH } from '@/constants/aiplatform';
import {
  fetchGetAiplatformRunRecordDailySummary,
  fetchGetAiplatformRunRecordDistributions,
  fetchGetAiplatformRunRecordErrors,
  fetchGetAiplatformRunRecordSignals,
  fetchGetAiplatformRunRecordTimeBreakdown
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import AiplatformRunRecordsSearch from './modules/run-records-search.vue';
import AiplatformRunRecordsErrorsCard from './modules/errors-card.vue';
import AiplatformRunRecordsSignalsCard from './modules/signals-card.vue';
import AiplatformRunRecordsTimeCard from './modules/time-breakdown-card.vue';
import AiplatformRunRecordsDistributionsCard from './modules/distributions-card.vue';
import AiplatformRunRecordsDailyCard from './modules/daily-card.vue';
import AiplatformProjectRunsDrawer from './modules/project-runs-drawer.vue';

defineOptions({ name: 'AiplatformRunRecords' });

const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(RUN_RECORDS_READ_AUTH));

/** 共用筛选参数（projectId/runKind 仅 errors 消费——其余四口剥掉，见 windowParams）。 */
const filterParams = ref<Api.Aiplatform.RunRecordsErrorParams>({});

/** 四聚合口的窗口参数（errors 专属 projectId/runKind 不外溢——其余四口不带）。 */
function windowParams(): Api.Aiplatform.RunRecordsWindowParams {
  const { projectId: _p, runKind: _k, ...window } = filterParams.value;
  return window;
}

const errorsData = ref<Api.Aiplatform.RunRecordsErrorSummary | null>(null);
const signalsData = ref<Api.Aiplatform.RunRecordsSignals | null>(null);
const timeData = ref<Api.Aiplatform.RunRecordsTimeBreakdown | null>(null);
const distData = ref<Api.Aiplatform.RunRecordsDistributions | null>(null);
const dailyData = ref<Api.Aiplatform.RunRecordsDailySummary | null>(null);

const errorsLoading = ref(false);
const signalsLoading = ref(false);
const timeLoading = ref(false);
const distLoading = ref(false);
const dailyLoading = ref(false);

/** 五口同形装载（失败保留旧值仅 toast——knowledge 域先例；成功才回填）。 */
function bindLoader<T>(fetcher: () => Promise<{ data: T | null; error: unknown }>, dataRef: Ref<T | null>, loadingRef: Ref<boolean>) {
  return async () => {
    loadingRef.value = true;
    const { data, error } = await fetcher();
    loadingRef.value = false;
    if (!error && data) dataRef.value = data;
  };
}

const loadErrors = bindLoader(() => fetchGetAiplatformRunRecordErrors(filterParams.value), errorsData, errorsLoading);
const loadSignals = bindLoader(() => fetchGetAiplatformRunRecordSignals(windowParams()), signalsData, signalsLoading);
const loadTime = bindLoader(() => fetchGetAiplatformRunRecordTimeBreakdown(windowParams()), timeData, timeLoading);
const loadDist = bindLoader(() => fetchGetAiplatformRunRecordDistributions(windowParams()), distData, distLoading);
const loadDaily = bindLoader(() => fetchGetAiplatformRunRecordDailySummary(windowParams()), dailyData, dailyLoading);

function loadAll() {
  if (!canRead.value) return;
  loadErrors();
  loadSignals();
  loadTime();
  loadDist();
  loadDaily();
}

onMounted(() => {
  loadAll();
});

function handleSearch(filter: Api.Aiplatform.RunRecordsErrorParams) {
  filterParams.value = filter;
  loadAll();
}

/** 生效窗口回显（回执 from/to——首成功响应；缺省窗口由服务端解析，前端不预演）。 */
const effectiveWindow = computed(() => {
  const src = errorsData.value ?? signalsData.value ?? timeData.value ?? distData.value ?? dailyData.value;
  return src ? { from: src.from, to: src.to } : null;
});

/* ---- 逐场下钻抽屉（错误类别「按项目分布」点击进入） ---- */
const drillProjectId = ref('');
const drawerVisible = ref(false);

function handleDrill(projectId: string) {
  drillProjectId.value = projectId;
  drawerVisible.value = true;
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper">
      <NResult status="403" size="small" :title="$t('page.aiplatform.runRecords.noPermission')" />
    </NCard>

    <template v-else>
      <!-- 共用筛选条（一排五口同筛；projectId/runKind 仅错误口消费）＋生效窗口回显 -->
      <AiplatformRunRecordsSearch @search="handleSearch" />
      <div v-if="effectiveWindow" class="run-effective-window px-4px text-12px text-#999">
        {{ $t('page.aiplatform.runRecords.effectiveWindow') }}
        <span class="mx-4px font-mono">{{ effectiveWindow.from }}</span>
        ~
        <span class="mx-4px font-mono">{{ effectiveWindow.to }}</span>
        {{ $t('page.aiplatform.runRecords.effectiveWindowSuffix') }}
      </div>

      <!-- 呈现优先级：错误类别 → 失控苗头 → 耗时结构 → 时长费用分位 → 按日汇总（概览位） -->
      <AiplatformRunRecordsErrorsCard :data="errorsData" :loading="errorsLoading" @drill="handleDrill" @refresh="loadAll" />
      <AiplatformRunRecordsSignalsCard :data="signalsData" :loading="signalsLoading" />
      <AiplatformRunRecordsTimeCard :data="timeData" :loading="timeLoading" />
      <AiplatformRunRecordsDistributionsCard :data="distData" :loading="distLoading" />
      <AiplatformRunRecordsDailyCard :data="dailyData" :loading="dailyLoading" />

      <!-- 逐场下钻（projects/{id}——同码同域，不单独成叶） -->
      <AiplatformProjectRunsDrawer v-model:visible="drawerVisible" :project-id="drillProjectId" />
    </template>
  </div>
</template>
