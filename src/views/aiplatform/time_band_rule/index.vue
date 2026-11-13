<script setup lang="tsx">
/**
 * AI 平台时段规则列表页（#106，峰谷运营位——admin #130 镜像 aiplatform #497／ADR-0044）。
 *
 * 峰谷运营工作面：列表 NDataTable（flex-height + sm:h-full）＋ provider 精确等值筛选平铺。
 * 现行与历史行全量呈现（规则史全貌，排序服务端定死生效起点倒序——一版本多窗口行同起点相邻）；
 * `effectiveTo` null 即当前行——改窗/停用只作用于当前行（版本级操作，METER_016 目标非当前行
 * 409，不可达操作不出现），历史行无操作。开行（一单 N 窗口＝一个规则版本）走 open-modal；
 * 原子改窗（关当前版本＋开新版本，回执 closed/opened 双段）走 rewindow-modal（预填＝被关版本
 * 全部窗口，弹窗内 provider 过滤回读 derive）；停用即时生效（$dialog 二次确认，关版本不接新行）。
 * 写身份经 admin 出站头自动注入，前端无感。分页全链 1-based 直传零 ±1。
 */
import { ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import { timeBandRuleWriteAuth, timeBandTagColor } from '@/constants/aiplatform';
import { fetchDeactivateAiplatformTimeBandRule, fetchGetAiplatformTimeBandRuleList } from '@/service/api';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime, formatUtcMinute } from '@/utils/common';
import AiplatformTimeBandRuleSearch from './modules/time-band-rule-search.vue';
import TimeBandRuleOpenModal from './modules/time-band-rule-open-modal.vue';
import TimeBandRuleRewindowModal from './modules/time-band-rule-rewindow-modal.vue';

defineOptions({ name: 'AiplatformTimeBandRule' });

const appStore = useAppStore();
const { hasAuth } = useAuth();

/** 搜索参数 = 分页 + 当前筛选（TimeBandRuleSearch 清洗后并入）。 */
const searchParams = ref<Api.Aiplatform.TimeBandRuleSearchParams>({ page: 1, size: 10 });

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetAiplatformTimeBandRuleList(searchParams.value),
    transform: response => defaultTransform(response),
    onPaginationParamsChange: params => {
      searchParams.value.page = params.page ?? 1;
      searchParams.value.size = params.pageSize ?? 10;
    },
    columns: () => [
      {
        key: 'id',
        title: $t('page.aiplatform.timeBandRule.id'),
        align: 'center',
        width: 170,
        render: row => <span class="font-mono">{row.id}</span>
      },
      {
        key: 'provider',
        title: $t('page.aiplatform.timeBandRule.provider'),
        align: 'center',
        width: 100,
        render: row => row.provider
      },
      {
        // bandName 中文名随行直读（峰/谷）；色端侧映射（高价警示/低价成功）
        key: 'band',
        title: $t('page.aiplatform.timeBandRule.band'),
        align: 'center',
        width: 90,
        render: row => (
          <NTag type={timeBandTagColor[row.band]} size="small">
            {row.bandName}
          </NTag>
        )
      },
      {
        // dayMaskName 连续段压缩名随行直读（31→「周一至周五」）
        key: 'dayMaskName',
        title: $t('page.aiplatform.timeBandRule.dayMask'),
        align: 'center',
        minWidth: 130,
        render: row => row.dayMaskName
      },
      {
        // UTC 分钟墙上形（end 不含；1440＝24:00）——纯文本渲染不做时区转换
        key: 'window',
        title: $t('page.aiplatform.timeBandRule.window'),
        align: 'center',
        width: 130,
        render: row => (
          <span class="font-mono">
            {formatUtcMinute(row.startMinute)}–{formatUtcMinute(row.endMinute)}
          </span>
        )
      },
      {
        key: 'effectiveFrom',
        title: $t('page.aiplatform.timeBandRule.effectiveFrom'),
        align: 'center',
        width: 170,
        render: row => formatDateTime(row.effectiveFrom)
      },
      {
        key: 'effectiveTo',
        title: $t('page.aiplatform.timeBandRule.effectiveTo'),
        align: 'center',
        width: 170,
        render: row =>
          row.effectiveTo ? (
            formatDateTime(row.effectiveTo)
          ) : (
            <NTag type="success" size="small">
              {$t('page.aiplatform.timeBandRule.current')}
            </NTag>
          )
      },
      {
        key: 'operator',
        title: $t('page.aiplatform.timeBandRule.operator'),
        align: 'center',
        width: 150,
        render: row =>
          row.operatorName ? (
            <div class="flex flex-col">
              <span>{row.operatorName}</span>
              <span class="font-mono text-12px text-gray-400">{row.operatorId}</span>
            </div>
          ) : (
            '-'
          )
      },
      {
        key: 'operate',
        title: $t('common.operate'),
        align: 'center',
        width: 150,
        fixed: 'right',
        render: row => {
          // 历史行（已关）无操作——改窗/停用只作用于当前行（METER_016 不可达不出现）
          if (row.effectiveTo !== null) return '-';
          const canRewindow = hasAuth(timeBandRuleWriteAuth.rewindow);
          const canDeactivate = hasAuth(timeBandRuleWriteAuth.deactivate);
          if (!canRewindow && !canDeactivate) return '-';
          return (
            <div class="flex-center gap-8px whitespace-nowrap">
              {canRewindow && (
                <NButton type="primary" ghost size="small" onClick={() => openRewindow(row)}>
                  {$t('page.aiplatform.timeBandRule.action.rewindow')}
                </NButton>
              )}
              {canDeactivate && (
                <NButton type="error" ghost size="small" onClick={() => handleDeactivate(row)}>
                  {$t('page.aiplatform.timeBandRule.action.deactivate')}
                </NButton>
              )}
            </div>
          );
        }
      }
    ]
  });

function getRowKey(row: Api.Aiplatform.TimeBandRuleRow) {
  return row.id;
}

/** 接筛选条提交：重置筛选字段（保留分页）、并入新筛选，回到第一页。 */
function handleSearch(filter: Api.Aiplatform.TimeBandRuleFilter) {
  searchParams.value = { page: searchParams.value.page, size: searchParams.value.size, ...filter };
  getDataByPage(1);
}

/* ---- 开行（弹窗内回执呈现；本页只 toast + 刷列表） ---- */
const openVisible = ref(false);

function onOpenSuccess() {
  window.$message?.success($t('page.aiplatform.timeBandRule.success.opened'));
  getData();
}

/* ---- 原子改窗（弹窗内 closed/opened 双段回执呈现；本页只 toast + 刷列表） ---- */
const rewindowVisible = ref(false);
const rewindowTarget = ref<Api.Aiplatform.TimeBandRuleRow | null>(null);

function openRewindow(row: Api.Aiplatform.TimeBandRuleRow) {
  rewindowTarget.value = row;
  rewindowVisible.value = true;
}

function onRewindowSuccess() {
  window.$message?.success($t('page.aiplatform.timeBandRule.success.rewindowed'));
  getData();
}

/**
 * 停用（即时生效，关当前版本全部行、不接新行）：$dialog 二次确认 → 成功 toast + 刷列表；
 * 失败走 onError 统一透传 toast，此处不吞。
 */
function handleDeactivate(row: Api.Aiplatform.TimeBandRuleRow) {
  window.$dialog?.warning({
    title: $t('page.aiplatform.timeBandRule.confirm.deactivate'),
    content: `${$t('page.aiplatform.timeBandRule.target', {
      provider: row.provider,
      effectiveFrom: formatDateTime(row.effectiveFrom)
    })}\n${$t('page.aiplatform.timeBandRule.confirm.deactivateTip')}`,
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error } = await fetchDeactivateAiplatformTimeBandRule(row.id);
      if (!error) {
        window.$message?.success($t('page.aiplatform.timeBandRule.success.deactivated'));
        getData();
      }
    }
  });
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <AiplatformTimeBandRuleSearch @search="handleSearch" />
    <NCard :title="$t('page.aiplatform.timeBandRule.title')" :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
      <template #header-extra>
        <div class="flex items-center gap-8px">
          <!-- 开行入口（hasAuth open 门控；模型供应商页创建钮先例） -->
          <NButton v-if="hasAuth(timeBandRuleWriteAuth.open)" type="primary" size="small" @click="openVisible = true">
            {{ $t('page.aiplatform.timeBandRule.action.open') }}
          </NButton>
          <TableHeaderOperation
            v-model:columns="columnChecks"
            :hide-add="true"
            :hide-delete="true"
            :loading="loading"
            @refresh="getData"
          />
        </div>
      </template>
      <NDataTable
        :columns="columns"
        :data="data"
        size="small"
        :flex-height="!appStore.isMobile"
        class="sm:h-full"
        :scroll-x="scrollX"
        :loading="loading"
        remote
        :row-key="getRowKey"
        :pagination="mobilePagination"
      />
    </NCard>

    <!-- 开行弹窗（表单 + 成功后新版本全部行回执呈现） -->
    <TimeBandRuleOpenModal v-model:visible="openVisible" @success="onOpenSuccess" />

    <!-- 原子改窗弹窗（预填＝被关版本全部窗口 + 成功后 closed/opened 双段回执呈现） -->
    <TimeBandRuleRewindowModal v-model:visible="rewindowVisible" :target="rewindowTarget" @success="onRewindowSuccess" />
  </div>
</template>
