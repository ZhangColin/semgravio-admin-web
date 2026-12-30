<script setup lang="tsx">
/**
 * AI 平台知识观测页「飞轮三个数」页签（#136 并入；#116，BFF #145 镜像 aiplatform #643／ADR-0058；
 * #143 追平——keyword 项目名包含匹配筛选，total／summary 随筛选后口径；projectName 可点击跳项目详情）——
 * 纯观测单读口：上方 summary 有命中／无命中两组对比卡（筛选后项目口径，不随分页变化；只看趋势不打分不设目标）
 * ＋下方按项目分页表（行七件：项目 ID／项目名快照／修改轮数／没做对轮数／命中次数／最近命中时间／
 * 是否有命中）。
 *
 * 契约要点：
 * - 响应为自定义分页对象 `{items, total, page, size, summary}`，**非** cartisan `PageResponse`；
 *   `total` 由 cartisan-web ToStringSerializer 出 JSON string，按 string 读入再转 number 喂分页器。
 * - 分页全链 1-based（默认 page=1, size=20，provider 上界 100）；行序服务端定死＝项目 id 倒序
 *   （sort 参数不镜像，表格不开排序）。
 * - keyword 项目名包含匹配（缺省不限）；total／summary 按筛选后项目口径（不随分页变化）。
 * - 权限码 `admin:aiplatform:knowledge:read`（#135 飞轮统计并入知识观测读码；#136 三签共用）——
 *   由父页 shell 统一门控（无码不挂载本页签＝零请求＋403 提示）。
 * - 空数据返回零值不报错；请求失败走 onError 透传 toast。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NForm, NFormItem, NInput, NTag } from 'naive-ui';
import { fetchGetAiplatformFlywheelStats } from '@/service/api';
import { useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatCount, formatDateTime } from '@/utils/common';

defineOptions({ name: 'FlywheelPane' });

const router = useRouter();

/** 分页查询参数（1-based，初值 size=10 对齐 useNaivePaginatedTable 缺省防首屏双请求；无 sort 参数）。 */
const searchParams = ref<Api.Aiplatform.FlywheelStatsParams>({ page: 1, size: 10 });

/** 关键字输入（项目名包含匹配；提交后才写入 searchParams）。 */
const keyword = ref('');

/** 全量/筛选口径分组汇总（与分页无关，随每次成功响应同步刷新）。 */
const summary = ref<Api.Aiplatform.FlywheelGroupSummary | null>(null);
const loadError = ref(false);

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } = useNaivePaginatedTable({
  api: () => fetchGetAiplatformFlywheelStats(searchParams.value),
  immediate: true,
  paginationProps: {
    pageSizes: [10, 20, 50, 100]
  },
  transform: response => {
    const { data: resData, error } = response;
    if (!error && resData) {
      loadError.value = false;
      summary.value = resData.summary;
      return {
        data: resData.items,
        pageNum: resData.page,
        pageSize: resData.size,
        total: Number(resData.total)
      };
    }
    loadError.value = true;
    return {
      data: [],
      pageNum: searchParams.value.page,
      pageSize: searchParams.value.size,
      total: 0
    };
  },
  onPaginationParamsChange: params => {
    searchParams.value.page = params.page ?? 1;
    searchParams.value.size = params.pageSize ?? 10;
  },
  columns: () => [
    {
      key: 'projectId',
      title: $t('page.aiplatform.flywheel.table.projectId'),
      align: 'center',
      width: 190,
      render: row => <span class="font-mono">{row.projectId}</span>
    },
    {
      key: 'projectName',
      title: $t('page.aiplatform.flywheel.table.projectName'),
      align: 'left',
      minWidth: 180,
      ellipsis: { tooltip: true },
      render: row =>
        row.projectName ? (
          <NButton
            text
            type="primary"
            class="flywheel-project-link"
            onClick={() => router.push(`/aiplatform/project/${row.projectId}`)}
          >
            {row.projectName}
          </NButton>
        ) : (
          '-'
        )
    },
    {
      key: 'modificationRounds',
      title: $t('page.aiplatform.flywheel.table.modificationRounds'),
      align: 'right',
      width: 110,
      render: row => <span class="font-mono">{formatCount(row.modificationRounds)}</span>
    },
    {
      key: 'missedRounds',
      title: $t('page.aiplatform.flywheel.table.missedRounds'),
      align: 'right',
      width: 110,
      render: row => <span class="font-mono">{formatCount(row.missedRounds)}</span>
    },
    {
      key: 'hitCount',
      title: $t('page.aiplatform.flywheel.table.hitCount'),
      align: 'right',
      width: 100,
      render: row => <span class="font-mono">{formatCount(row.hitCount)}</span>
    },
    {
      key: 'latestHitAt',
      title: $t('page.aiplatform.flywheel.table.latestHitAt'),
      align: 'center',
      width: 175,
      render: row => formatDateTime(row.latestHitAt)
    },
    {
      key: 'hasHit',
      title: $t('page.aiplatform.flywheel.table.hasHit'),
      align: 'center',
      width: 110,
      render: row => (
        <NTag type={row.hasHit ? 'success' : 'default'} size="small">
          {row.hasHit ? $t('page.aiplatform.flywheel.hitEnum.yes') : $t('page.aiplatform.flywheel.hitEnum.no')}
        </NTag>
      )
    }
  ]
});

function getRowKey(row: Api.Aiplatform.FlywheelProjectRow) {
  return row.projectId;
}

/** 格式化均值（double 两位小数，null/NaN 兜底 '-'；组内零项目为 0.00）。 */
function formatAverage(value?: number | null): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '-';
  return value.toFixed(2);
}

/** 两组对比卡数据投影（有命中组／无命中组，共用一套三栏统计卡片布局）。 */
const summaryGroups = computed(() => [
  {
    key: 'withHit',
    cardClass: 'flywheel-summary-with-hit',
    title: $t('page.aiplatform.flywheel.summary.withHitTitle'),
    projectCount: formatCount(summary.value?.withHitProjectCount),
    avgModificationRounds: formatAverage(summary.value?.withHitAverageModificationRounds),
    avgMissedRounds: formatAverage(summary.value?.withHitAverageMissedRounds)
  },
  {
    key: 'withoutHit',
    cardClass: 'flywheel-summary-without-hit',
    title: $t('page.aiplatform.flywheel.summary.withoutHitTitle'),
    projectCount: formatCount(summary.value?.withoutHitProjectCount),
    avgModificationRounds: formatAverage(summary.value?.withoutHitAverageModificationRounds),
    avgMissedRounds: formatAverage(summary.value?.withoutHitAverageMissedRounds)
  }
]);

/** 接筛选提交：keyword 写入查询参数、回到第一页（清空＝不传 keyword）。 */
function handleSubmit() {
  const next: Api.Aiplatform.FlywheelStatsParams = {
    page: searchParams.value.page,
    size: searchParams.value.size
  };
  const trimmed = keyword.value.trim();
  if (trimmed) next.keyword = trimmed;
  searchParams.value = next;
  getDataByPage(1);
}

/** 重置：清关键字回全量口径第一页。 */
function handleReset() {
  keyword.value = '';
  searchParams.value = { page: searchParams.value.page, size: searchParams.value.size };
  getDataByPage(1);
}
</script>

<template>
  <div class="flex-col-stretch gap-16px">
    <!-- 上方：筛选后项目口径两组对比卡（不随分页变化；只看趋势不打分不设目标） -->
    <NCard :title="$t('page.aiplatform.flywheel.title')" :bordered="false" size="small" class="card-wrapper">
      <template #header-extra>
        <span class="text-12px text-#999">{{ $t('page.aiplatform.flywheel.subtitle') }}</span>
      </template>

      <NResult v-if="loadError && !summary" status="error" size="small" :title="$t('page.aiplatform.flywheel.loadError')" />
      <NSpin v-else :show="loading && !summary">
        <div class="grid gap-16px lg:grid-cols-2">
          <NCard
            v-for="group in summaryGroups"
            :key="group.key"
            :class="group.cardClass"
            size="small"
            :segmented="{ content: true }"
            :title="group.title"
          >
            <NGrid :x-gap="16" :y-gap="8" cols="3">
              <NGi>
                <NStatistic :label="$t('page.aiplatform.flywheel.summary.projectCount')" :value="group.projectCount" />
              </NGi>
              <NGi>
                <NStatistic
                  :label="$t('page.aiplatform.flywheel.summary.avgModificationRounds')"
                  :value="group.avgModificationRounds"
                />
              </NGi>
              <NGi>
                <NStatistic
                  :label="$t('page.aiplatform.flywheel.summary.avgMissedRounds')"
                  :value="group.avgMissedRounds"
                />
              </NGi>
            </NGrid>
          </NCard>
        </div>
      </NSpin>
    </NCard>

    <!-- 下方：筛选＋按项目分页表（行七件，服务端定死项目 id 倒序，表格不开排序） -->
    <NCard :title="$t('page.aiplatform.flywheel.table.title')" :bordered="false" size="small" class="card-wrapper">
      <template #header-extra>
        <TableHeaderOperation
          v-model:columns="columnChecks"
          :hide-add="true"
          :hide-delete="true"
          :loading="loading"
          @refresh="getData"
        />
      </template>
      <NForm inline label-placement="left" :show-feedback="false" class="mb-12px">
        <NFormItem :label="$t('page.aiplatform.flywheel.filter.keyword')">
          <NInput
            v-model:value="keyword"
            :placeholder="$t('page.aiplatform.flywheel.filter.keywordPlaceholder')"
            clearable
            class="w-220px"
            @keyup.enter="handleSubmit"
          />
        </NFormItem>
        <NFormItem>
          <NButton type="primary" ghost @click="handleSubmit">
            {{ $t('common.search') }}
          </NButton>
          <NButton quaternary class="ml-12px" @click="handleReset">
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
        :pagination="mobilePagination"
        :bordered="false"
      />
    </NCard>
  </div>
</template>
