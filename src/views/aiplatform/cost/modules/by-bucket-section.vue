<script setup lang="ts">
// 总览成本切片桶表（1=获客成本 2=用户费用）：仅渲染在场桶、bucketName 直读、桶 cost 为空显「未配价」。
import { computed } from 'vue';
import { $t } from '@/locales';
import { TOKEN_TIER_KEYS, costSliceBucketTagColor, tokenTierLabel } from '@/constants/aiplatform';
import { formatCostAmount, formatCount } from '@/utils/common';
import { costBucketEntries, costSliceBucketRows } from './breakdown';

defineOptions({ name: 'AiplatformByBucketSection' });

const props = defineProps<{
  byBucket?: Api.Aiplatform.CostBucket[] | null;
}>();

const rows = computed(() => costSliceBucketRows(props.byBucket));
</script>

<template>
  <div v-if="byBucket" class="mt-16px">
    <div class="mb-8px font-600">{{ $t('page.aiplatform.cost.byBucket') }}</div>
    <span v-if="rows.length === 0" class="text-12px text-#999">{{ $t('page.aiplatform.cost.byBucketEmpty') }}</span>
    <div v-else class="overflow-x-auto">
      <table class="w-full text-13px">
        <thead>
          <tr class="text-left text-#999">
            <th class="py-4px pr-16px font-400">{{ $t('page.aiplatform.cost.bucket') }}</th>
            <th v-for="key in TOKEN_TIER_KEYS" :key="key" class="py-4px pr-16px text-right font-400">
              {{ $t(tokenTierLabel[key]) }}
            </th>
            <th class="py-4px text-right font-400">{{ $t('page.aiplatform.cost.costBuckets') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.bucket" class="border-t border-t-gray-200 dark:border-t-gray-700">
            <td class="py-4px pr-16px">
              <NTag :type="costSliceBucketTagColor[row.bucket]" size="small">{{ row.bucketName }}</NTag>
            </td>
            <td v-for="key in TOKEN_TIER_KEYS" :key="key" class="py-4px pr-16px text-right font-mono">
              {{ formatCount(row.tokens[key]) }}
            </td>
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
