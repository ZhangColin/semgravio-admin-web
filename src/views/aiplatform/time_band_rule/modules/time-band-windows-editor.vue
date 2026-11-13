<script setup lang="ts">
/**
 * 时段窗口编辑器（#106 时段规则——开行/原子改窗两弹窗共用）——一单 N 窗口＝一个规则版本的录入面。
 *
 * 每行窗口＝时段带单选（峰/谷）＋星期口径复选七项（bitmask 单值，勾选集按位或编码——工作日＝31）
 * ＋起止 UTC 时刻文本（HH:mm；end 不含、上界 1440＝「24:00」仅终点合法——NTimePicker 取不到
 * 24:00 故用文本框全控，见 time-band-window.ts 头注）。**窗不跨午夜（v1 不支持）**：start≥end
 * 即拦并给拆行提示（22:00–02:00＝22:00–24:00＋00:00–02:00），服务端 METER_013 兜底。
 *
 * 校验呈现：showErrors（父弹窗确认时置位）后逐行内联提示——未齐/格式非法与跨午夜分流两种文案；
 * 「移除」在仅剩一行时禁用（windows ≥1 契约）。
 */
import { computed } from 'vue';
import { NButton, NCheckbox, NCheckboxGroup, NInput, NSelect } from 'naive-ui';
import { timeBandOptions, timeBandWeekdayOptions } from '@/constants/aiplatform';
import { $t } from '@/locales';
import { validateTimeBandWindowDraft, type TimeBandWindowDraft } from './time-band-window';

defineOptions({ name: 'TimeBandWindowsEditor' });

const windows = defineModel<TimeBandWindowDraft[]>('windows', { required: true });
/** 确认尝试后置位——逐行内联校验提示的门（未尝试不打扰录入）。 */
const showErrors = defineModel<boolean>('showErrors', { default: false });

const bandSelectOptions = computed(() => timeBandOptions.map(o => ({ ...o, label: $t(o.label) })));
const weekdayCheckOptions = computed(() => timeBandWeekdayOptions.map(o => ({ ...o, label: $t(o.label) })));

function addWindow() {
  windows.value.push({ band: null, days: [], startText: '', endText: '' });
}

function removeWindow(index: number) {
  windows.value.splice(index, 1);
}

/** 行级错误键（showErrors 才呈现；未触发的行不显示提示）。 */
function errorKeyOf(draft: TimeBandWindowDraft): App.I18n.I18nKey | null {
  if (!showErrors.value) return null;
  const err = validateTimeBandWindowDraft(draft);
  if (err === 'crossMidnight') return 'page.aiplatform.timeBandRule.form.crossMidnightHint';
  if (err === 'incomplete') return 'page.aiplatform.timeBandRule.form.windowIncomplete';
  return null;
}
</script>

<template>
  <div>
    <div class="mb-8px flex items-center justify-between">
      <span class="text-13px text-gray-500">{{ $t('page.aiplatform.timeBandRule.form.windowsLabel') }}</span>
      <NButton size="small" quaternary type="primary" @click="addWindow">
        {{ $t('page.aiplatform.timeBandRule.form.addWindow') }}
      </NButton>
    </div>

    <div v-for="(draft, index) in windows" :key="index" class="time-band-window-row mb-8px rounded-4px border border-gray-200 px-12px py-8px dark:border-gray-700">
      <div class="flex flex-wrap items-center gap-8px">
        <NSelect
          v-model:value="draft.band"
          :options="bandSelectOptions"
          :placeholder="$t('page.aiplatform.timeBandRule.form.windowBand')"
          class="w-100px"
        />
        <NCheckboxGroup v-model:value="draft.days" class="flex items-center gap-4px">
          <NCheckbox v-for="opt in weekdayCheckOptions" :key="opt.value" :value="opt.value" :label="opt.label" />
        </NCheckboxGroup>
        <NInput
          v-model:value="draft.startText"
          :placeholder="$t('page.aiplatform.timeBandRule.form.windowStart')"
          class="w-110px"
        />
        <span class="text-gray-400">–</span>
        <NInput
          v-model:value="draft.endText"
          :placeholder="$t('page.aiplatform.timeBandRule.form.windowEnd')"
          class="w-110px"
        />
        <NButton
          size="tiny"
          quaternary
          type="error"
          :disabled="windows.length <= 1"
          @click="removeWindow(index)"
        >
          {{ $t('page.aiplatform.timeBandRule.form.removeWindow') }}
        </NButton>
      </div>
      <div v-if="errorKeyOf(draft)" class="mt-4px text-12px text-error">
        {{ $t(errorKeyOf(draft)!) }}
      </div>
    </div>
  </div>
</template>
