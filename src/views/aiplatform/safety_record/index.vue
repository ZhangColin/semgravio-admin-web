<script setup lang="tsx">
/**
 * AI 平台审核计数页（#126，BFF #157 镜像 aiplatform #715；菜单叶 360，路由
 * `/aiplatform/safety/record`）——审核记录按 UTC 周与类型聚合计数单读口：
 * - 筛选条：审核类型下拉（可清空＝不带 type；四项端侧双语映射，未收录码原样显示）＋时间窗
 *   （可留空＝不带 from/to；选定以 UTC Z ISO Instant 出站，半开区间 `[from, to)`）；筛选变化即重查；
 * - 表格按回执顺序直灌（周倒序、同周类型升序——服务端定序、端侧不重排）：周起始日
 *   （YYYY-MM-DD mono）、审核类型标签（端侧映射着色）、次数（int64 JSON number 直读不字符串化）；
 * - 无数据 `[]` 显示空态；错误信封由统一 onError 原文透传；
 * - 权限码 `admin:aiplatform:safety-record:read`——无码不发请求、呈现 403 无权回退。
 */
import { computed, ref, watch } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NCard, NDataTable, NDatePicker, NEmpty, NForm, NFormItem, NResult, NSelect, NTag } from 'naive-ui';
import {
  SAFETY_RECORD_READ_AUTH,
  SAFETY_RECORD_TYPE_RECORD,
  safetyRecordTypeOptions,
  safetyRecordTypeTagColor
} from '@/constants/aiplatform';
import { fetchGetAiplatformSafetyRecordWeeklyCounts } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { tsToUtcInstant } from '@/utils/common';

defineOptions({ name: 'AiplatformSafetyRecord' });

const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(SAFETY_RECORD_READ_AUTH));

/* ---- 筛选：审核类型（可清空）＋时间窗（可留空；UTC Z ISO Instant 半开区间） ---- */
const typeFilter = ref<number | null>(null);
const rangeFilter = ref<[number, number] | null>(null);

/** 下拉 options（label＝I18nKey 渲染时翻译——orderStatusOptions 先例）。 */
const typeSelectOptions = computed(() => safetyRecordTypeOptions.map(o => ({ ...o, label: $t(o.label) })));

/** 查询参数：未选键不出站（type/from/to 未选不进 query）。 */
const queryParams = computed<Api.Aiplatform.SafetyRecordWeeklyCountParams>(() => {
  const params: Api.Aiplatform.SafetyRecordWeeklyCountParams = {};
  if (typeFilter.value != null) params.type = typeFilter.value;
  const range = rangeFilter.value;
  if (range && range[0] != null && range[1] != null) {
    params.from = tsToUtcInstant(range[0]);
    params.to = tsToUtcInstant(range[1]);
  }
  return params;
});

const loading = ref(false);
const rows = ref<Api.Aiplatform.SafetyRecordWeeklyCountRow[]>([]);

async function loadCounts(params: Api.Aiplatform.SafetyRecordWeeklyCountParams) {
  if (!canRead.value) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformSafetyRecordWeeklyCounts(params);
  loading.value = false;
  if (!error) rows.value = data ?? [];
}

/** 筛选变化即重查（含首次进入；无读码不触发）。 */
watch(queryParams, params => loadCounts(params), { immediate: true });

const columns = computed<DataTableColumns<Api.Aiplatform.SafetyRecordWeeklyCountRow>>(() => [
  {
    key: 'weekStart',
    title: $t('page.aiplatform.safetyRecord.table.weekStart'),
    align: 'center',
    width: 180,
    render: row => <span class="font-mono">{row.weekStart}</span>
  },
  {
    key: 'type',
    title: $t('page.aiplatform.safetyRecord.table.type'),
    align: 'center',
    minWidth: 240,
    render: row => {
      const labelKey = SAFETY_RECORD_TYPE_RECORD[row.type];
      const tagType = safetyRecordTypeTagColor[row.type] ?? 'default';
      return (
        <NTag type={tagType} size="small">
          {labelKey ? $t(labelKey) : String(row.type)}
        </NTag>
      );
    }
  },
  {
    key: 'count',
    title: $t('page.aiplatform.safetyRecord.table.count'),
    align: 'right',
    width: 160,
    render: row => <span class="font-mono">{row.count}</span>
  }
]);

function getRowKey(row: Api.Aiplatform.SafetyRecordWeeklyCountRow) {
  return `${row.weekStart}-${row.type}`;
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper">
      <NResult status="403" size="small" :title="$t('page.aiplatform.safetyRecord.noPermission')" />
    </NCard>

    <template v-else>
      <NCard :title="$t('page.aiplatform.safetyRecord.title')" :bordered="false" size="small" class="card-wrapper">
        <NForm label-placement="left" inline :show-feedback="false">
          <NFormItem :label="$t('page.aiplatform.safetyRecord.filter.type')" path="typeFilter">
            <NSelect
              v-model:value="typeFilter"
              class="safety-type-select w-260px"
              :options="typeSelectOptions"
              :placeholder="$t('page.aiplatform.safetyRecord.filter.typePlaceholder')"
              clearable
            />
          </NFormItem>
          <NFormItem :label="$t('page.aiplatform.safetyRecord.filter.timeRange')" path="rangeFilter">
            <NDatePicker v-model:value="rangeFilter" type="datetimerange" clearable class="safety-range w-380px" />
          </NFormItem>
        </NForm>
      </NCard>

      <NCard :title="$t('page.aiplatform.safetyRecord.table.title')" :bordered="false" size="small" class="card-wrapper safety-count-card">
        <NDataTable
          :columns="columns"
          :data="rows"
          :loading="loading"
          :row-key="getRowKey"
          :pagination="false"
          size="small"
          :bordered="false"
        >
          <template #empty>
            <NEmpty :description="$t('page.aiplatform.safetyRecord.empty')" />
          </template>
        </NDataTable>
      </NCard>
    </template>
  </div>
</template>
