<script setup lang="ts">
/**
 * 时段规则回执行区块（#106——开行回执〔新版本全部行〕/ 改窗回执 closed·opened 双段共用呈现）。
 *
 * 每行＝库内事实直读：段标签（已关行〔保留原操作者〕/ 新开行）＋时段带 tag（bandName 随行直读）
 * ＋窗口区间（UTC 分钟墙上形，end 不含）＋星期口径压缩名（dayMaskName 随行直读）＋生效区间
 * （effectiveTo null＝敞口生效中）＋操作者（被关行保留原操作者、缺头落空显「-」）。
 */
import { NTag } from 'naive-ui';
import { timeBandTagColor } from '@/constants/aiplatform';
import { $t } from '@/locales';
import { formatDateTime, formatUtcMinute } from '@/utils/common';

defineOptions({ name: 'TimeBandReceiptSection' });

defineProps<{
  /** 段标签（已翻译文案——由父弹窗按段取 i18n 键） */
  label: string;
  /** 段标签色（已关行 default / 新开行 success——改价回执先例） */
  tagType: NaiveUI.ThemeColor;
  /** 段内规则行（版本全部窗口行） */
  rows: Api.Aiplatform.TimeBandRuleRow[];
}>();
</script>

<template>
  <div>
    <div v-for="row in rows" :key="row.id" class="time-band-receipt-row mb-8px rounded-4px border border-gray-200 px-12px py-8px dark:border-gray-700">
      <div class="flex flex-wrap items-center gap-8px">
        <NTag :type="tagType" size="small">{{ label }}</NTag>
        <NTag :type="timeBandTagColor[row.band]" size="small">{{ row.bandName }}</NTag>
        <span class="font-mono text-13px">{{ formatUtcMinute(row.startMinute) }}–{{ formatUtcMinute(row.endMinute) }} UTC</span>
        <span class="text-13px">{{ row.dayMaskName }}</span>
        <span class="ml-auto text-12px text-gray-400">{{ row.operatorName ?? '-' }}</span>
      </div>
      <div class="mt-4px flex items-center justify-between text-13px">
        <span class="font-mono">{{ row.id }}</span>
        <span class="flex items-center gap-8px">
          <span>
            {{ row.effectiveTo ? `${formatDateTime(row.effectiveFrom)} → ${formatDateTime(row.effectiveTo)}` : formatDateTime(row.effectiveFrom) }}
          </span>
          <NTag v-if="!row.effectiveTo" type="info" size="small">
            {{ $t('page.aiplatform.timeBandRule.receiptOpen') }}
          </NTag>
        </span>
      </div>
    </div>
  </div>
</template>
