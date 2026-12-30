<script setup lang="tsx">
/**
 * AI 平台单价表页（#62，#56 六域 T6；#136 两签合并：单价表／时段规则）。
 *
 * 核价工作面：列表 NDataTable + provider/model 精确等值筛选平铺。
 * 现行与历史行全量呈现（价史全貌，排序服务端定死生效起点倒序）；`effectiveTo` null 即当前行——
 * 改价/停用只作用于当前行（METER_007 目标非当前行 409，不可达操作不出现），历史行无操作。
 * 原子改价走 reprice-modal（预发布字段必填；回执 closed/opened 两行呈现）；停用即时生效
 * （$dialog 二次确认）。写身份经 admin 出站头自动注入，前端无感。分页全链 1-based 直传零 ±1。
 * #107：清单带列（band/bandName 随行，null＝不区分时段）；改价命令体不含 band——新行由 provider
 * 沿用被关行 band（带是匹配键成分不可漂移），表单不露出带编辑。
 * #129：旧 token 档位列换计费项四件——billingItemName tag（billingItem 1–7 颜色映射，未知码默认色）、
 * meteringUnit 计量单位、unitSize 单位数（mono），单价列口径＝每 unitSize 个计量单位的价格。
 * #136：NTabs 两签（单价表／时段规则），`?tab=list|time-band` query 直达＋刷新保留（缺省首签
 * list）；时段规则页签进入即加载规则史清单（display-directive 缺省 if）。
 */
import { ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import { PRICE_ENTRY_TABS, priceBillingItemTagColor, priceEntryWriteAuth, timeBandTagColor } from '@/constants/aiplatform';
import type { PriceEntryTab } from '@/constants/aiplatform';
import { fetchDeactivateAiplatformPriceEntry, fetchGetAiplatformPriceEntryList } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { useQueryTab } from '@/hooks/common/query-tab';
import { defaultTransform, useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import AiplatformPriceEntrySearch from './modules/price-entry-search.vue';
import RepriceModal from './modules/reprice-modal.vue';
import TimeBandRulePane from './modules/time-band/time-band-rule-pane.vue';

defineOptions({ name: 'AiplatformPriceEntry' });

const { hasAuth } = useAuth();
const { activeTab, setTab } = useQueryTab(PRICE_ENTRY_TABS, 'list');

function onTabUpdate(value: string | number) {
  setTab(value as PriceEntryTab);
}

/** 搜索参数 = 分页 + 当前筛选（PriceEntrySearch 清洗后并入）。 */
const searchParams = ref<Api.Aiplatform.PriceEntrySearchParams>({ page: 1, size: 10 });

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } =
  useNaivePaginatedTable({
    api: () => fetchGetAiplatformPriceEntryList(searchParams.value),
    transform: response => defaultTransform(response),
    onPaginationParamsChange: params => {
      searchParams.value.page = params.page ?? 1;
      searchParams.value.size = params.pageSize ?? 10;
    },
    columns: () => [
      {
        key: 'id',
        title: $t('page.aiplatform.priceEntry.id'),
        align: 'center',
        width: 170,
        render: row => <span class="font-mono">{row.id}</span>
      },
      {
        key: 'provider',
        title: $t('page.aiplatform.priceEntry.provider'),
        align: 'center',
        width: 100,
        render: row => row.provider
      },
      {
        key: 'model',
        title: $t('page.aiplatform.priceEntry.model'),
        align: 'center',
        minWidth: 170,
        render: row => <span class="font-mono">{row.model}</span>
      },
      {
        key: 'billingItem',
        title: $t('page.aiplatform.priceEntry.billingItem'),
        align: 'center',
        minWidth: 160,
        // 计费项名直读（不端侧映射）；色按 billingItem 1–7 映射，未知码回退默认色（#129）。
        render: row => (
          <NTag type={priceBillingItemTagColor[row.billingItem] ?? 'default'} size="small">
            {row.billingItemName}
          </NTag>
        )
      },
      {
        key: 'meteringUnit',
        title: $t('page.aiplatform.priceEntry.meteringUnit'),
        align: 'center',
        width: 100,
        render: row => row.meteringUnit
      },
      {
        key: 'unitSize',
        title: $t('page.aiplatform.priceEntry.unitSize'),
        align: 'center',
        width: 100,
        // int64 JSON number（存量行＝1）——每 N 个计量单位的 N
        render: row => <span class="font-mono">{row.unitSize}</span>
      },
      {
        key: 'band',
        title: $t('page.aiplatform.priceEntry.band'),
        align: 'center',
        width: 100,
        // 带三态：峰/谷 tag（色同 #106 时段规则——峰 warning 警示 / 谷 success）；null＝不区分时段
        // （存量行/按张行常态，呈现「不区分时段」而非「未配置」）。带是匹配键正交列，展示即可、无过滤。
        render: row =>
          row.band !== null && row.bandName !== null ? (
            <NTag type={timeBandTagColor[row.band]} size="small">
              {row.bandName}
            </NTag>
          ) : (
            $t('page.aiplatform.priceEntry.bandNone')
          )
      },
      {
        key: 'unitPrice',
        title: $t('page.aiplatform.priceEntry.unitPrice'),
        align: 'right',
        width: 190,
        // BigDecimal 明文小数原样渲染（勿经 Number() 往返——微小价位会落科学计数法形）；
        // 语义＝每 unitSize 个计量单位的价格，列内随附口径注记。
        render: row => (
          <div class="flex flex-col items-end">
            <span class="font-mono">{row.unitPrice}</span>
            <span class="text-12px text-gray-400">
              {$t('page.aiplatform.priceEntry.perUnit', {
                unitSize: row.unitSize,
                meteringUnit: row.meteringUnit
              })}
            </span>
          </div>
        )
      },
      {
        key: 'currency',
        title: $t('page.aiplatform.priceEntry.currency'),
        align: 'center',
        width: 80,
        render: row => row.currency
      },
      {
        key: 'effectiveFrom',
        title: $t('page.aiplatform.priceEntry.effectiveFrom'),
        align: 'center',
        width: 170,
        render: row => formatDateTime(row.effectiveFrom)
      },
      {
        key: 'effectiveTo',
        title: $t('page.aiplatform.priceEntry.effectiveTo'),
        align: 'center',
        width: 170,
        render: row =>
          row.effectiveTo ? (
            formatDateTime(row.effectiveTo)
          ) : (
            <NTag type="success" size="small">
              {$t('page.aiplatform.priceEntry.current')}
            </NTag>
          )
      },
      {
        key: 'operator',
        title: $t('page.aiplatform.priceEntry.operator'),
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
          // 历史行（已关）无操作——改价/停用只作用于当前行（METER_007 不可达不出现）
          if (row.effectiveTo !== null) return '-';
          const canReprice = hasAuth(priceEntryWriteAuth.reprice);
          const canDeactivate = hasAuth(priceEntryWriteAuth.deactivate);
          if (!canReprice && !canDeactivate) return '-';
          return (
            <div class="flex-center gap-8px whitespace-nowrap">
              {canReprice && (
                <NButton type="primary" ghost size="small" onClick={() => openReprice(row)}>
                  {$t('page.aiplatform.priceEntry.action.reprice')}
                </NButton>
              )}
              {canDeactivate && (
                <NButton type="error" ghost size="small" onClick={() => handleDeactivate(row)}>
                  {$t('page.aiplatform.priceEntry.action.deactivate')}
                </NButton>
              )}
            </div>
          );
        }
      }
    ]
  });

function getRowKey(row: Api.Aiplatform.UnitPriceEntry) {
  return row.id;
}

/** 接筛选条提交：重置筛选字段（保留分页）、并入新筛选，回到第一页。 */
function handleSearch(filter: Api.Aiplatform.PriceEntryFilter) {
  searchParams.value = { page: searchParams.value.page, size: searchParams.value.size, ...filter };
  getDataByPage(1);
}

/* ---- 原子改价（弹窗内回执呈现；本页只 toast + 刷列表） ---- */
const repriceVisible = ref(false);
const repriceTarget = ref<Api.Aiplatform.UnitPriceEntry | null>(null);

function openReprice(row: Api.Aiplatform.UnitPriceEntry) {
  repriceTarget.value = row;
  repriceVisible.value = true;
}

function onRepriceSuccess() {
  window.$message?.success($t('page.aiplatform.priceEntry.success.repriced'));
  getData();
}

/**
 * 停用（即时生效，关行不接新行）：$dialog 二次确认 → 成功 toast + 刷列表；
 * 失败走 onError 统一透传 toast，此处不吞。
 */
function handleDeactivate(row: Api.Aiplatform.UnitPriceEntry) {
  window.$dialog?.warning({
    title: $t('page.aiplatform.priceEntry.confirm.deactivate'),
    content: `${$t('page.aiplatform.priceEntry.target', {
      provider: row.provider,
      model: row.model,
      billingItemName: row.billingItemName,
      bandName: row.bandName ?? $t('page.aiplatform.priceEntry.bandNone')
    })}\n${$t('page.aiplatform.priceEntry.confirm.deactivateTip')}`,
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error } = await fetchDeactivateAiplatformPriceEntry(row.id);
      if (!error) {
        window.$message?.success($t('page.aiplatform.priceEntry.success.deactivated'));
        getData();
      }
    }
  });
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px">
    <NCard :bordered="false" size="small" class="card-wrapper">
      <!-- display-directive 缺省 if：切签卸载重挂＝进入/切签即加载对应页签数据 -->
      <NTabs :value="activeTab" type="line" @update:value="onTabUpdate">
        <NTabPane name="list" :tab="$t('page.aiplatform.priceEntry.tab.list')">
          <div class="flex-col-stretch gap-16px">
            <AiplatformPriceEntrySearch @search="handleSearch" />
            <NCard
              :title="$t('page.aiplatform.priceEntry.title')"
              :bordered="false"
              size="small"
              class="card-wrapper"
            >
              <template #header-extra>
                <TableHeaderOperation
                  v-model:columns="columnChecks"
                  :hide-add="true"
                  :hide-delete="true"
                  :loading="loading"
                  @refresh="getData"
                />
              </template>
              <NDataTable
                :columns="columns"
                :data="data"
                size="small"
                :scroll-x="scrollX"
                :loading="loading"
                remote
                :row-key="getRowKey"
                :pagination="mobilePagination"
              />
            </NCard>
          </div>
        </NTabPane>
        <NTabPane name="time-band" :tab="$t('page.aiplatform.priceEntry.tab.timeBand')">
          <TimeBandRulePane />
        </NTabPane>
      </NTabs>
    </NCard>

    <!-- 原子改价弹窗（表单 + 成功后 closed/opened 回执呈现） -->
    <RepriceModal v-model:visible="repriceVisible" :entry="repriceTarget" @success="onRepriceSuccess" />
  </div>
</template>
