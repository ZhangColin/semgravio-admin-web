<script setup lang="ts">
/**
 * AI 平台资源面页（#108，admin #128 镜像 aiplatform #489／ADR-0045）——资源回收通道的观测与
 * 手动处置面：资源大盘六面（host/docker/orphans/lostWorkspaceCount/sampledAt/lastSweep）＋
 * 手动清扫触发（回执 modal 见 sweep-receipt-modal）。
 *
 * 呈现红线（票面钉死）：
 * - **null＝缺测、0＝真零两态必须分开展示**——从未采样（首个扫描窗内）host/docker/orphans
 *   整面 null 呈现「采样中」而非零；docker 不可达采样轮 docker 面各列 null 呈现「缺测」tag
 *   （「缺测」≠「零」，缺测轮 host/orphans/sampledAt 照常）；
 * - 体量：docker 四类体量 docker 显示同基（十进制）保留一位小数＋单位（formatDockerSize——
 *   不当精确字节求和）；主机盘三字节 df -h 对账口径（formatFileSize 1024 基）；usedBytes＝
 *   total−usable 派生（与 df Used 列含保留块口径略异——注脚呈现，不做二次换算）；
 * - lostWorkspaceCount 在册失联（项目行已删而物理资源仍在）只标记待人工裁决——出口＝一键
 *   回收（#105），**不得当无主自动清**：在册≠无主，页面不得渲染自清理动作；
 * - 无主计数口径注：docker system df「可回收」口径把休眠卷一并计入（ADR-0016 用户数据），
 *   永不进本面——计数小注呈现防误读；
 * - sweep 动刀写码（resource:sweep）与观测读码分权（ADR-0045）——清扫钮按码显隐；
 *   触发＝$dialog 二次确认（收编语义＋在册/宽限不动提示）→ 回执弹窗 → 关窗回读大盘
 *   （lastSweep 定格＋orphans 如实变化，非乐观刷新）。
 * 错误（500 WSP_002 docker CLI 失败）走 onError 透传 toast，不至此页。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import { RESOURCE_DOCKER_FACES, RESOURCE_SWEEP_AUTH } from '@/constants/aiplatform';
import { fetchGetAiplatformResourceOverview, fetchSweepAiplatformResources } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatCount, formatDateTime, formatDockerSize, formatFileSize, formatResourceSampledAgo } from '@/utils/common';
import SweepReceiptModal from './modules/sweep-receipt-modal.vue';

defineOptions({ name: 'AiplatformResource' });

const { hasAuth } = useAuth();

/** 资源大盘（加载中/失败为 null → 各面「采样中」占位前须先过 loading/error 闸）。 */
const overview = ref<Api.Aiplatform.ResourceOverview | null>(null);
const loading = ref(false);
/** 大盘读失败（HTTP 非 2xx 走 onError toast 后留失败位——不再用旧帧静默）。 */
const error = ref(false);

async function loadOverview() {
  loading.value = true;
  error.value = false;
  const { data, error: requestError } = await fetchGetAiplatformResourceOverview();
  loading.value = false;
  if (!requestError) {
    overview.value = data;
  } else {
    error.value = true;
    overview.value = null;
  }
}

onMounted(loadOverview);

/** 主机盘使用率（used/total 派生——后端不给比率；任一字节缺测不产出比率，占位 '-'). */
const hostUsagePercent = computed(() => {
  const host = overview.value?.host;
  if (!host?.totalBytes || !host.usedBytes) return null;
  const total = Number(host.totalBytes);
  const used = Number(host.usedBytes);
  if (!total || Number.isNaN(total) || Number.isNaN(used)) return null;
  return Math.round((used / total) * 100);
});

/* ---- 手动清扫（sweep 码门控；确认→回执弹窗→关窗回读） ---- */
const sweepReceiptVisible = ref(false);
const sweepReceipt = ref<Api.Aiplatform.ResourceSweepResponse | null>(null);

function handleSweep() {
  window.$dialog?.warning({
    title: $t('page.aiplatform.resource.sweep.confirmTitle'),
    content: $t('page.aiplatform.resource.sweep.confirmContent'),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { data, error: sweepError } = await fetchSweepAiplatformResources();
      if (!sweepError && data) {
        sweepReceipt.value = data;
        sweepReceiptVisible.value = true;
      }
    }
  });
}

/** 回执弹窗收口 → 回读大盘（lastSweep 定格＋orphans 如实变化——服务端事实非乐观刷新）。 */
function onReceiptClosed() {
  loadOverview();
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard :title="$t('page.aiplatform.resource.title')" :bordered="false" size="small" class="card-wrapper">
      <template #header-extra>
        <div class="flex items-center gap-12px">
          <!-- 采样新鲜度（未采样呈现「未采样」——null≠零/缺测）；小时/完整时刻档由 formatResourceSampledAgo 兜底 -->
          <span v-if="overview?.sampledAt" class="text-12px whitespace-nowrap text-#999">
            {{ formatResourceSampledAgo(overview.sampledAt) }}
          </span>
          <span v-else-if="!loading && !error" class="text-12px whitespace-nowrap text-#999">
            {{ $t('page.aiplatform.resource.notSampled') }}
          </span>
          <NButton size="small" :loading="loading" @click="loadOverview">
            {{ $t('common.refresh') }}
          </NButton>
          <!-- 手动清扫（动刀写码 resource:sweep 门控；观测读码不连带） -->
          <NButton v-if="hasAuth(RESOURCE_SWEEP_AUTH)" type="warning" size="small" @click="handleSweep">
            {{ $t('page.aiplatform.resource.sweep.action') }}
          </NButton>
        </div>
      </template>

      <NResult v-if="error" status="error" size="small" :title="$t('page.aiplatform.resource.loadError')" />
      <NSpin v-else :show="loading && !overview">
        <div class="grid gap-16px lg:grid-cols-2">
          <!-- 主机盘面（path＝df 对账锚；三字节 1024 基＋使用率） -->
          <NCard class="host-face" size="small" :segmented="{ content: true }" :title="$t('page.aiplatform.resource.host.title')">
            <NEmpty v-if="!overview?.host" size="small" :description="$t('page.aiplatform.resource.sampling')" />
            <template v-else>
              <div class="text-12px whitespace-nowrap text-#999">
                {{ $t('page.aiplatform.resource.host.path') }}：<span class="font-mono">{{ overview.host.path }}</span>
              </div>
              <NGrid :x-gap="16" :y-gap="8" responsive="screen" item-responsive class="mt-8px">
                <NGi span="8">
                  <NStatistic :label="$t('page.aiplatform.resource.host.total')" :value="formatFileSize(overview.host.totalBytes)" />
                </NGi>
                <NGi span="8">
                  <NStatistic :label="$t('page.aiplatform.resource.host.used')" :value="formatFileSize(overview.host.usedBytes)" />
                </NGi>
                <NGi span="8">
                  <NStatistic :label="$t('page.aiplatform.resource.host.usable')" :value="formatFileSize(overview.host.usableBytes)" />
                </NGi>
              </NGrid>
              <div class="mt-8px flex items-center gap-8px">
                <NProgress
                  type="line"
                  :percentage="hostUsagePercent ?? 0"
                  indicator-placement="inside"
                  class="flex-1"
                />
                <span class="font-mono text-13px">{{ hostUsagePercent === null ? '-' : `${hostUsagePercent}%` }}</span>
              </div>
              <div class="mt-8px text-12px text-#999">{{ $t('page.aiplatform.resource.host.usedNote') }}</div>
            </template>
          </NCard>

          <!-- docker 四类用量（计数原数＋体量十进制基一位小数；列内 null＝该轮不可达「缺测」≠「零」） -->
          <NCard class="docker-face" size="small" :segmented="{ content: true }" :title="$t('page.aiplatform.resource.docker.title')">
            <NEmpty v-if="!overview?.docker" size="small" :description="$t('page.aiplatform.resource.sampling')" />
            <NGrid v-else :x-gap="16" :y-gap="12" responsive="screen" item-responsive cols="2 s:4">
              <NGi v-for="face in RESOURCE_DOCKER_FACES" :key="face.key">
                <div class="text-14px font-600">{{ $t(`page.aiplatform.resource.docker.face.${face.key}`) }}</div>
                <div class="mt-4px flex items-center gap-4px text-13px">
                  <span class="text-#999">{{ $t('page.aiplatform.resource.docker.count') }}</span>
                  <NTag v-if="overview.docker[face.countKey] === null" size="small">{{ $t('page.aiplatform.resource.na') }}</NTag>
                  <span v-else class="font-mono">{{ formatCount(overview.docker[face.countKey]) }}</span>
                </div>
                <div class="mt-4px flex items-center gap-4px text-13px">
                  <span class="text-#999">{{ $t('page.aiplatform.resource.docker.size') }}</span>
                  <NTag v-if="overview.docker[face.sizeKey] === null" size="small">{{ $t('page.aiplatform.resource.na') }}</NTag>
                  <span v-else class="font-mono">{{ formatDockerSize(overview.docker[face.sizeKey]) }}</span>
                </div>
              </NGi>
            </NGrid>
          </NCard>

          <!-- 无主资源计数（ADR-0045 准绳——对注册表求差；「可回收」口径永不进本面） -->
          <NCard class="orphans-face" size="small" :segmented="{ content: true }" :title="$t('page.aiplatform.resource.orphans.title')">
            <NEmpty v-if="!overview?.orphans" size="small" :description="$t('page.aiplatform.resource.sampling')" />
            <template v-else>
              <div class="flex items-baseline gap-24px">
                <NStatistic :label="$t('page.aiplatform.resource.orphans.container')" :value="formatCount(overview.orphans.containerCount)" />
                <NStatistic :label="$t('page.aiplatform.resource.orphans.volume')" :value="formatCount(overview.orphans.volumeCount)" />
              </div>
              <div class="mt-8px text-12px text-#999">{{ $t('page.aiplatform.resource.orphans.note') }}</div>
            </template>
          </NCard>

          <!-- 在册失联（只标记待人工裁决——出口＝一键回收；在册≠无主，不得自动清） -->
          <NCard class="lost-face" size="small" :segmented="{ content: true }" :title="$t('page.aiplatform.resource.lost.title')">
            <NStatistic :label="$t('page.aiplatform.resource.lost.count')" :value="formatCount(overview?.lostWorkspaceCount)" />
            <div class="mt-8px text-12px text-#999">{{ $t('page.aiplatform.resource.lost.note') }}</div>
          </NCard>

          <!-- 最近手动清扫（留痕直读；从未清扫如实空态） -->
          <NCard class="last-sweep-face lg:col-span-2" size="small" :segmented="{ content: true }" :title="$t('page.aiplatform.resource.lastSweep.title')">
            <NEmpty v-if="!overview?.lastSweep" size="small" :description="$t('page.aiplatform.resource.lastSweep.none')" />
            <div v-else class="grid grid-cols-[110px_1fr] gap-x-12px gap-y-8px text-14px lg:grid-cols-[110px_1fr_110px_1fr]">
              <span class="text-right text-#999">{{ $t('page.aiplatform.resource.lastSweep.operator') }}</span>
              <span>{{ overview.lastSweep.operatorName ?? '-' }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.resource.lastSweep.sweptAt') }}</span>
              <span>{{ formatDateTime(overview.lastSweep.sweptAt) }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.resource.lastSweep.sweptContainers') }}</span>
              <span>{{ overview.lastSweep.sweptContainers }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.resource.lastSweep.sweptVolumes') }}</span>
              <span>{{ overview.lastSweep.sweptVolumes }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.resource.lastSweep.skippedCount') }}</span>
              <span>{{ overview.lastSweep.skippedCount }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.resource.lastSweep.failedCount') }}</span>
              <span>{{ overview.lastSweep.failedCount }}</span>
            </div>
          </NCard>
        </div>
      </NSpin>
    </NCard>

    <!-- 清扫回执（库不可达一刀未动/逐项处置报告——见 modal 票面红线） -->
    <SweepReceiptModal v-model:visible="sweepReceiptVisible" :receipt="sweepReceipt" @closed="onReceiptClosed" />
  </div>
</template>
