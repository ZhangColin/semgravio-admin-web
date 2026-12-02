<script setup lang="ts">
/**
 * 分模型成本卡（#109）——overview byModelCost：分模型金额按时段带（峰/谷/不区分时段）拆行。
 * 行序由 breakdown.modelBandCostRows 单点排定（服务端不承诺顺序：模型分组、组间首币种桶
 * 金额降序、组内峰→谷→不区分）；带 tag 复用 timeBandTagColor 映射，null 落「不区分时段」
 * 文本（存量行/按张行常态，非「未配置」）；金额列与 chips/表列同口径（costBucketEntries
 * 币种桶直读不折算、纵向堆叠、空对象「—」）。卡片恒在——空清单出空态文案（与按币种成本
 * 空态同口径），不收起（「无用量/全未配价」信号不隐形）。
 */
import { $t } from '@/locales';
import { timeBandTagColor } from '@/constants/aiplatform';
import { formatCostAmount } from '@/utils/common';
import { costBucketEntries } from './breakdown';

defineOptions({ name: 'AiplatformModelBandCostCard' });

defineProps<{
  /** 已排序行（breakdown.modelBandCostRows 出口） */
  rows: Api.Aiplatform.ModelBandCost[];
  loading: boolean;
  error: boolean;
}>();
</script>

<template>
  <NCard :bordered="false" size="small" class="card-wrapper">
    <template #header>
      <span class="font-500">{{ $t('page.aiplatform.cost.byModelCost') }}</span>
    </template>
    <div v-if="error" class="flex-center h-80px">
      <NEmpty :description="$t('page.aiplatform.cost.states.loadFailed')" />
    </div>
    <div v-else-if="loading" class="flex-center h-80px">
      <NSpin />
    </div>
    <NEmpty v-else-if="rows.length === 0" :description="$t('page.aiplatform.cost.costBucketsEmpty')" />
    <div v-else class="overflow-x-auto">
      <table class="w-full text-13px">
        <thead>
          <tr class="text-left text-#999">
            <th class="py-4px pr-16px font-400">{{ $t('page.aiplatform.cost.provider') }}</th>
            <th class="py-4px pr-16px font-400">{{ $t('page.aiplatform.cost.model') }}</th>
            <th class="py-4px pr-16px font-400">{{ $t('page.aiplatform.cost.band') }}</th>
            <th class="py-4px font-400 text-right">{{ $t('page.aiplatform.cost.costBuckets') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in rows" :key="i" class="border-t border-t-gray-200 dark:border-t-gray-700">
            <td class="py-4px pr-16px font-mono">{{ row.provider }}</td>
            <td class="py-4px pr-16px font-mono">{{ row.model }}</td>
            <td class="py-4px pr-16px">
              <NTag v-if="row.band !== null" :type="timeBandTagColor[row.band]" size="small">
                {{ row.bandName }}
              </NTag>
              <span v-else class="text-#999">{{ $t('page.aiplatform.cost.bandNone') }}</span>
            </td>
            <td class="py-4px text-right">
              <template v-if="costBucketEntries(row.cost).length > 0">
                <div v-for="[currency, amount] in costBucketEntries(row.cost)" :key="currency" class="font-mono">
                  {{ currency }} {{ formatCostAmount(amount) }}
                </div>
              </template>
              <span v-else class="text-#999">—</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </NCard>
</template>

<style scoped></style>
