<script setup lang="tsx">
/**
 * AI 平台成本中心 dashboard（#61，#56 六域 T5）——单页四段（复用 payment/stats 的 widget + echarts 范式）：
 * 时间窗 → token 五档 tile → byModel/byAgentKind 双柱状 → unpriced 警示卡 → 项目成本表 + 行点击下钻抽屉。
 *
 * 时间窗契约（BFF #67 拍板）：from/to **必填**（半开 [from,to)、ISO-8601 Instant UTC 带 Z）、
 * BFF 不设默认窗口——前端显式传窗（默认最近 30 自然日，变更即重查）；缺任一侧不发起任何请求
 * （windowQuery 归 null，四段全部停查、整页出「请选择时间窗」提示）。
 * 五档 token 经 BFF ToStringSerializer 序列化为 JSON string（formatCount 兼容 string/number）；「按币种成本」admin#75 已文档化
 * （#64 点亮：键 = ISO 4217 币种码、值 = 金额 **直读不折算**——非订单 Long 分口径勿套 formatMoney；
 * 空对象 = 无用量或全未配价，空态文案不伪装 0；总览区 + 项目成本表列两承载面走 CostBuckets 单点）。
 * 项目成本表排序服务端定死成本降序（全未配价排后 allUnpriced=true 标注）——前端不重排、
 * 分页 1-based 直传零 ±1；行点击下钻与总览同窗。
 * #109 峰谷带维度：分模型成本卡（byModelCost 金额按带拆——服务端不承诺顺序，前端模型分组
 * 排序单点 breakdown.modelBandCostRows）插总览卡与双柱状之间；unpriced 警示加带列分组；
 * 下钻未配价 tag 带名非 null 追加。
 * #130 计费项改造：总览卡内新增「按计费项」分解区块（byBillingItem 单点组件，与下钻共用；
 * 缺价项 cost 空对象显「未配价」而非 0，无数据出空态）；unpriced 改八件口径（billingItemName/
 * meteringUnit/quantity，数量旁显示计量单位）。
 * #144 成本域追平：项目成本表行补 projectName（可点击跳项目详情；缺档 null 如实「-」不可点）＋
 * 表内 keyword 项目名包含匹配筛选（只重查清单、不重查总览/unpriced；窗口变更保留已应用关键字）。
 */
import { computed, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import dayjs from 'dayjs';
import { NButton, NTag } from 'naive-ui';
import { fetchGetAiplatformCostOverview, fetchGetAiplatformCostUnpriced, fetchGetAiplatformProjectCostList } from '@/service/api';
import { useAppStore } from '@/store/modules/app';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { TOKEN_TIER_KEYS, costSliceBucketTagColor, tokenTierLabel } from '@/constants/aiplatform';
import { formatCostAmount, formatCount, tsToUtcInstant } from '@/utils/common';
import {
  agentKindUsageRows,
  costBucketEntries,
  costSliceBucketRows,
  modelBandCostRows,
  modelUsageRows,
  sumTokenUsage
} from './modules/breakdown';
import CostBuckets from './modules/cost-buckets.vue';
import ByBucketSection from './modules/by-bucket-section.vue';
import ByBillingItemSection from './modules/by-billing-item-section.vue';
import TokenUsageTiles from './modules/token-usage-tiles.vue';
import BreakdownChart from './modules/breakdown-chart.vue';
import ModelBandCostCard from './modules/model-band-cost-card.vue';
import UnpricedAlert from './modules/unpriced-alert.vue';
import ProjectCostDrawer from './modules/project-cost-drawer.vue';

defineOptions({ name: 'AiplatformCost' });

const router = useRouter();
const appStore = useAppStore();

/* ---- 时间窗（唯一查询驱动源：变更即重查全部四口） ---- */

/** 默认窗：最近 30 自然日（构造即成对非空——searchParams/currentWindow 初值由它派生，杜绝空窗兜底分支）。 */
const defaultRange: [number, number] = [dayjs().subtract(29, 'day').startOf('day').valueOf(), dayjs().endOf('day').valueOf()];

const windowRange = ref<[number, number] | null>(defaultRange);

function serializeWindow(range: [number, number]): Api.Aiplatform.CostWindowParams {
  return { from: tsToUtcInstant(range[0]), to: tsToUtcInstant(range[1]) };
}

/** 序列化时间窗；缺任一侧 → null（不发起任何请求）。 */
const windowQuery = computed<Api.Aiplatform.CostWindowParams | null>(() => {
  const range = windowRange.value;
  if (!range || range[0] == null || range[1] == null) return null;
  return serializeWindow(range);
});

/** 当前生效窗（非空不变式：初值=默认窗，watch 仅在非空时更新；行可点必有窗——抽屉取此值，无兜底分支）。 */
const currentWindow = ref<Api.Aiplatform.CostWindowParams>(serializeWindow(defaultRange));

/** 总览 + unpriced（图表/警示两段；表在 useNaivePaginatedTable 内自管理）。 */
const overview = ref<Api.Aiplatform.CostOverview | null>(null);
const overviewLoading = ref(false);
const overviewError = ref(false);
const unpricedItems = ref<Api.Aiplatform.UnpricedTierUsage[]>([]);
const unpricedLoading = ref(false);
const unpricedError = ref(false);

async function loadWindowData() {
  const params = windowQuery.value;
  if (!params) return;
  overviewLoading.value = true;
  overviewError.value = false;
  unpricedLoading.value = true;
  unpricedError.value = false;
  const [overviewRes, unpricedRes] = await Promise.all([
    fetchGetAiplatformCostOverview(params),
    fetchGetAiplatformCostUnpriced(params)
  ]);
  overviewLoading.value = false;
  unpricedLoading.value = false;
  if (!overviewRes.error) overview.value = overviewRes.data;
  else overviewError.value = true;
  if (!unpricedRes.error) unpricedItems.value = unpricedRes.data?.items ?? [];
  else unpricedError.value = true;
}

/* ---- 项目成本表（成本降序服务端定死；分页 1-based 直传；行点击下钻） ---- */

/**
 * 表查询参数 = 当前窗 + 分页。初值带默认窗（useNaivePaginatedTable 在 setup 期即首发——
 * 空窗首发必撞 BFF 缺参 400，故窗先就位再建 hook）；窗口变更由 watch 并入。
 */
const searchParams = ref<Api.Aiplatform.CostProjectSearchParams>({ ...currentWindow.value, page: 1, size: 10 });

/** 项目名关键字输入（#144；提交后才写入 searchParams、只重查项目成本表）。 */
const keyword = ref('');

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetAiplatformProjectCostList(searchParams.value),
    transform: response => defaultTransform(response),
    onPaginationParamsChange: params => {
      searchParams.value.page = params.page ?? 1;
      searchParams.value.size = params.pageSize ?? 10;
    },
    columns: () => [
      {
        key: 'projectId',
        title: $t('page.aiplatform.cost.projects.projectId'),
        align: 'center',
        width: 180,
        render: row => <span class="font-mono">{row.projectId}</span>
      },
      {
        // #144 项目名（按 subject 回查项目档案；缺档 null 如实「-」不可点；非空跳项目详情）
        key: 'projectName',
        title: $t('page.aiplatform.cost.projects.projectName'),
        align: 'center',
        minWidth: 150,
        render: (row: Api.Aiplatform.ProjectCost) =>
          row.projectName ? (
            <NButton
              text
              type="primary"
              class="cost-project-link"
              onClick={(e: MouseEvent) => {
                e.stopPropagation();
                router.push(`/aiplatform/project/${row.projectId}`);
              }}
            >
              {row.projectName}
            </NButton>
          ) : (
            <span class="text-#999">-</span>
          )
      },
      ...TOKEN_TIER_KEYS.map(key => ({
        key,
        title: $t(tokenTierLabel[key]),
        align: 'right' as const,
        width: 95,
        render: (row: Api.Aiplatform.ProjectCost) => formatCount(row.total[key])
      })),
      {
        key: 'cost',
        title: $t('page.aiplatform.cost.projects.cost'),
        align: 'right',
        width: 135,
        render: (row: Api.Aiplatform.ProjectCost) => renderCostCell(row.cost)
      },
      {
        key: 'byBucket',
        title: $t('page.aiplatform.cost.byBucket'),
        align: 'left',
        width: 260,
        render: (row: Api.Aiplatform.ProjectCost) => renderSliceBucketsCell(row.byBucket)
      },
      {
        key: 'allUnpriced',
        title: $t('page.aiplatform.cost.projects.pricing'),
        align: 'center',
        width: 90,
        render: row =>
          row.allUnpriced ? (
            <NTag type="warning" size="small">
              {$t('page.aiplatform.cost.projects.allUnpriced')}
            </NTag>
          ) : (
            <NTag type="success" size="small">
              {$t('page.aiplatform.cost.projects.priced')}
            </NTag>
          )
      }
    ]
  });

function getRowKey(row: Api.Aiplatform.ProjectCost) {
  return row.projectId;
}

/** 应用关键字（#144）：只重查项目成本表并回第一页；总览/unpriced 不受影响、时间窗保留。 */
function applyKeyword() {
  const next: Api.Aiplatform.CostProjectSearchParams = {
    ...currentWindow.value,
    page: searchParams.value.page,
    size: searchParams.value.size
  };
  const trimmed = keyword.value.trim();
  if (trimmed) next.keyword = trimmed;
  searchParams.value = next;
  getDataByPage(1);
}

/** 重置关键字（#144）：清空输入并回全量第一页（时间窗保留）。 */
function resetKeyword() {
  keyword.value = '';
  searchParams.value = { ...currentWindow.value, page: searchParams.value.page, size: searchParams.value.size };
  getDataByPage(1);
}

/** 行内币种桶（与 chips 同口径：直读不折算；多币种纵向堆叠，空对象「—」不伪装 0）。 */
function renderCostCell(cost?: Record<string, number>) {
  const buckets = costBucketEntries(cost);
  if (!buckets.length) return <span class="text-#999">—</span>;
  return buckets.map(([currency, amount]) => (
    <div key={currency} class="font-mono">
      {currency} {formatCostAmount(amount)}
    </div>
  ));
}

function renderSliceBucketsCell(byBucket?: Api.Aiplatform.CostBucket[] | null) {
  const rows = costSliceBucketRows(byBucket);
  if (!rows.length) return <span class="text-#999">—</span>;
  return (
    <div class="flex flex-col gap-4px">
      {rows.map(b => {
        const entries = costBucketEntries(b.cost);
        const totalTokens = sumTokenUsage(b.tokens);
        const breakdownTitle = TOKEN_TIER_KEYS.map(k => `${$t(tokenTierLabel[k])} ${formatCount(b.tokens[k])}`).join(
          ' / '
        );
        return (
          <div key={b.bucket} class="flex flex-wrap items-center gap-6px">
            <NTag type={costSliceBucketTagColor[b.bucket]} size="small" bordered={false}>
              {b.bucketName}
            </NTag>
            {entries.length > 0 ? (
              <span class="text-12px font-mono">
                {entries.map(([currency, amount]) => `${currency} ${formatCostAmount(amount)}`).join(' / ')}
              </span>
            ) : (
              <NTag type="warning" size="small" bordered={false}>
                {$t('page.aiplatform.cost.bucketUnpriced')}
              </NTag>
            )}
            {totalTokens > 0 && (
              <span class="text-12px text-#999 font-mono" title={breakdownTitle}>
                {' '}
                {formatCount(totalTokens)} tokens
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** 行点击 → 下钻抽屉（整行可点；与总览同窗）。 */
const rowProps = (row: Api.Aiplatform.ProjectCost) => ({
  style: 'cursor: pointer;',
  onClick: () => openDetail(row.projectId)
});

/* ---- 变更即重查（时间窗唯一驱动）+ 整页刷新 ---- */

/** 初始总览/unpriced（表由 hook setup 期自带首发，不重触发）。 */
onMounted(() => {
  loadWindowData();
});

/** 窗口变更 → 四口全查（缺任一侧：停查 + 整页提示态接管）；已应用的 keyword 随新窗保留（#144）。 */
watch(windowQuery, params => {
  if (!params) return;
  currentWindow.value = params;
  const appliedKeyword = searchParams.value.keyword;
  searchParams.value = {
    ...params,
    page: searchParams.value.page,
    size: searchParams.value.size,
    ...(appliedKeyword ? { keyword: appliedKeyword } : {})
  };
  loadWindowData();
  getDataByPage(1);
});

function handleRefresh() {
  if (!windowQuery.value) return;
  loadWindowData();
  getData();
}

/* ---- 下钻抽屉 ---- */

const drawerVisible = ref(false);
const selectedProjectId = ref('');

function openDetail(projectId: string) {
  selectedProjectId.value = projectId;
  drawerVisible.value = true;
}

/** 总览两分解图表行（口径标签合成单点 breakdown.ts：byModel 拼 provider/model、byAgentKind null 落「—」桶）。 */
const byModelRows = computed(() => modelUsageRows(overview.value?.byModel ?? []));
const byAgentKindRows = computed(() => agentKindUsageRows(overview.value?.byAgentKind ?? []));

/** 分模型成本行（#109——排序单点 breakdown.modelBandCostRows；wire 可出 null，归一空清单）。 */
const byModelCostRows = computed(() => modelBandCostRows(overview.value?.byModelCost ?? []));

const gap = computed(() => (appStore.isMobile ? 0 : 16));
</script>

<template>
  <div class="flex-col-stretch gap-16px">
    <!-- 高度自然增长的滚动 dashboard（home 先例：不做 fit-viewport 截断——四段总高必超一屏，overflow-hidden 会剪掉项目表分页） -->
    <!-- 顶部时间窗（必填；变更即重查）+ 整页刷新 -->
    <NCard :title="$t('page.aiplatform.cost.title')" :bordered="false" size="small" class="card-wrapper">
      <template #header-extra>
        <NButton size="small" :loading="overviewLoading || loading" :disabled="!windowQuery" @click="handleRefresh">
          {{ $t('common.refresh') }}
        </NButton>
      </template>
      <NForm label-placement="left" inline :show-feedback="false">
        <NFormItem :label="$t('page.aiplatform.cost.window')" path="windowRange">
          <NDatePicker v-model:value="windowRange" type="datetimerange" clearable class="w-380px" />
        </NFormItem>
      </NForm>
    </NCard>

    <template v-if="windowQuery">
      <!-- token 五档 tile -->
      <NCard :bordered="false" size="small" class="card-wrapper">
        <template #header>
          <span class="font-500">{{ $t('page.aiplatform.cost.overview') }}</span>
        </template>
        <div v-if="overviewError" class="flex-center h-80px">
          <NEmpty :description="$t('page.aiplatform.cost.states.loadFailed')" />
        </div>
        <template v-else>
          <TokenUsageTiles :total="overview?.total ?? null" :loading="overviewLoading" />
          <!-- 按币种成本（admin#75 点亮：金额直读不折算；空对象＝空态不伪装 0） -->
          <div class="mt-12px">
            <div class="mb-8px font-600">{{ $t('page.aiplatform.cost.costBuckets') }}</div>
            <CostBuckets :cost="overview?.cost ?? null" />
          </div>
          <ByBucketSection :by-bucket="overview?.byBucket ?? null" />
          <!-- 按计费项分解（#130：billingItemName 直读＋计量单位＋数量＋按币种成本；缺价项显「未配价」） -->
          <ByBillingItemSection class="mt-16px" :items="overview ? (overview.byBillingItem ?? []) : null" />
        </template>
      </NCard>

      <!-- 分模型成本（#109：金额按时段带拆——模型分组排序 + 带 tag 三态；卡片恒在，空清单出空态） -->
      <ModelBandCostCard :rows="byModelCostRows" :loading="overviewLoading" :error="overviewError" />

      <!-- 双柱状（byModel / byAgentKind） -->
      <NGrid :x-gap="gap" :y-gap="16" responsive="screen" item-responsive>
        <NGi span="24 m:12">
          <BreakdownChart
            :title="$t('page.aiplatform.cost.byModel')"
            :rows="byModelRows"
            :loading="overviewLoading"
            :error="overviewError"
          />
        </NGi>
        <NGi span="24 m:12">
          <BreakdownChart
            :title="$t('page.aiplatform.cost.byAgentKind')"
            :rows="byAgentKindRows"
            :loading="overviewLoading"
            :error="overviewError"
          />
        </NGi>
      </NGrid>

      <!-- unpriced 警示卡（有则高亮/无则收起） -->
      <UnpricedAlert :items="unpricedItems" :loading="unpricedLoading" :error="unpricedError" />

      <!-- 项目成本表（成本降序 + 行点击下钻；自然高度随页滚——不 fit-viewport） -->
      <NCard :bordered="false" size="small" class="card-wrapper">
        <template #header>
          <span class="font-500">{{ $t('page.aiplatform.cost.projects.title') }}</span>
        </template>
        <template #header-extra>
          <TableHeaderOperation
            v-model:columns="columnChecks"
            :hide-add="true"
            :hide-delete="true"
            :loading="loading"
            @refresh="getData"
          />
        </template>
        <!-- #144 keyword 项目名包含匹配（只筛项目成本表） -->
        <NForm inline label-placement="left" :show-feedback="false" class="mb-12px">
          <NFormItem :label="$t('page.aiplatform.cost.filter.keyword')">
            <NInput
              v-model:value="keyword"
              class="cost-keyword-input w-220px"
              :placeholder="$t('page.aiplatform.cost.filter.keywordPlaceholder')"
              clearable
              @keyup.enter="applyKeyword"
            />
          </NFormItem>
          <NFormItem>
            <NButton type="primary" ghost @click="applyKeyword">
              {{ $t('common.search') }}
            </NButton>
            <NButton quaternary class="ml-12px" @click="resetKeyword">
              {{ $t('common.reset') }}
            </NButton>
          </NFormItem>
        </NForm>
        <NDataTable
          :columns="columns"
          :data="data"
          size="small"
          :scroll-x="scrollX"
          :loading="loading"
          remote
          :row-key="getRowKey"
          :row-props="rowProps"
          :pagination="mobilePagination"
        />
      </NCard>

      <!-- 项目成本下钻抽屉（五档 + 双柱状 + 未配价档位；窗=当前生效窗 currentWindow） -->
      <ProjectCostDrawer v-model:visible="drawerVisible" :project-id="selectedProjectId" :window="currentWindow" />
    </template>

    <!-- 时间窗缺任一侧：四段全部停查，出整页提示态 -->
    <NCard v-else :bordered="false" size="small" class="card-wrapper">
      <div class="flex-center h-200px">
        <NEmpty :description="$t('page.aiplatform.cost.windowRequired')" />
      </div>
    </NCard>
  </div>
</template>

<style scoped></style>
