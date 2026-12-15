<script setup lang="ts">
/**
 * 按计费项分解区块（#130）——overview byBillingItem 与项目下钻 byBillingItem 共用单点：
 * billingItemName 直读（标签色复用单价表 1–7 映射，未知码回退默认色）、meteringUnit 计量单位、
 * quantity 数字千分位、按币种成本（costBucketEntries 单点排序，直读不折算、多币种纵向堆叠）。
 * 缺价项 cost 为空对象 → warning 标签「未配价」而非 0；空清单出空态文案；无数据（null）不渲染。
 */
import { computed } from 'vue';
import { $t } from '@/locales';
import { priceBillingItemTagColor } from '@/constants/aiplatform';
import { formatCostAmount, formatCount } from '@/utils/common';
import { costBucketEntries } from './breakdown';

defineOptions({ name: 'AiplatformByBillingItemSection' });

const props = defineProps<{
  items?: Api.Aiplatform.BillingItemUsage[] | null;
}>();

const rows = computed(() => props.items ?? []);
</script>

<template>
  <div v-if="items">
    <div class="mb-8px font-600">{{ $t('page.aiplatform.cost.byBillingItem') }}</div>
    <NEmpty v-if="rows.length === 0" size="small" :description="$t('page.aiplatform.cost.byBillingItemEmpty')" />
    <div v-else class="overflow-x-auto">
      <table class="w-full text-13px">
        <thead>
          <tr class="text-left text-#999">
            <th class="py-4px pr-16px font-400">{{ $t('page.aiplatform.cost.billingItem') }}</th>
            <th class="py-4px pr-16px font-400">{{ $t('page.aiplatform.cost.meteringUnit') }}</th>
            <th class="py-4px pr-16px text-right font-400">{{ $t('page.aiplatform.cost.quantity') }}</th>
            <th class="py-4px text-right font-400">{{ $t('page.aiplatform.cost.costBuckets') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in rows" :key="i" class="border-t border-t-gray-200 dark:border-t-gray-700">
            <td class="py-4px pr-16px">
              <NTag :type="priceBillingItemTagColor[row.billingItem] ?? 'default'" size="small">
                {{ row.billingItemName }}
              </NTag>
            </td>
            <td class="py-4px pr-16px">{{ row.meteringUnit }}</td>
            <td class="py-4px pr-16px text-right font-mono">{{ formatCount(row.quantity) }}</td>
            <td class="py-4px text-right">
              <template v-if="costBucketEntries(row.cost).length > 0">
                <div v-for="[currency, amount] in costBucketEntries(row.cost)" :key="currency" class="font-mono">
                  {{ currency }} {{ formatCostAmount(amount) }}
                </div>
              </template>
              <NTag v-else type="warning" size="small" :bordered="false">
                {{ $t('page.aiplatform.cost.bucketUnpriced') }}
              </NTag>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped></style>
