<script setup lang="ts">
/**
 * 时段规则开行弹窗（#106）——空通道首开：provider＋一单 N 窗口＝一个规则版本＋生效起点（可空＝即时）。
 *
 * 契约要点（admin #130 `POST /aiplatform/time-band-rules`）：effectiveFrom ISO-8601 Instant UTC 带 Z
 * **可空＝缺省即时**（可回溯、含未来时点＝预发布——预发布重叠校验 provider 承担，前端不预判）；
 * 窗口项非法/跨午夜 400 METER_013、同通道区间重叠 409 METER_008 均走 onError 透传 toast。
 * 前端只做必填/格式/跨午夜拦截（time-band-window.ts 单点），失败留表单态可修正重试。
 *
 * 成功后弹窗**不关**，切回执视图呈现新版本全部行（库内事实——操作者经 X-User 头自动落痕、
 * 缺头落空），完成即关。列表刷新由父页 success 钩子承担（改价弹窗先例）。
 */
import { ref, watch } from 'vue';
import { NAlert, NDatePicker, NForm, NFormItem, NInput, NModal } from 'naive-ui';
import { fetchOpenAiplatformTimeBandRule } from '@/service/api';
import { $t } from '@/locales';
import { tsToUtcInstant } from '@/utils/common';
import TimeBandWindowsEditor from './time-band-windows-editor.vue';
import TimeBandReceiptSection from './time-band-receipt-section.vue';
import {
  emptyTimeBandWindow,
  timeBandWindowDraftToCommand,
  validateTimeBandWindowDraft,
  type TimeBandWindowDraft
} from './time-band-window';

defineOptions({ name: 'TimeBandRuleOpenModal' });

const emit = defineEmits<{
  /** 开行成功（父页 toast + 刷列表；回执呈现留本弹窗） */
  success: [];
}>();

const visible = defineModel<boolean>('visible', { default: false });

const provider = ref('');
const windows = ref<TimeBandWindowDraft[]>([emptyTimeBandWindow()]);
/** 生效起点毫秒时间戳（null＝缺省即时——契约可空，与改价弹窗「必填默认即时」有意不同） */
const effectiveFromTs = ref<number | null>(null);
const submitting = ref(false);
/** 确认尝试后置位——编辑器逐行内联校验提示的门 */
const showErrors = ref(false);
/** 成功回执（非 null 即回执视图态）＝新版本全部行 */
const receipt = ref<Api.Aiplatform.TimeBandRuleRow[] | null>(null);

watch(visible, val => {
  if (!val) return;
  provider.value = '';
  windows.value = [emptyTimeBandWindow()];
  effectiveFromTs.value = null;
  showErrors.value = false;
  receipt.value = null;
});

/** 回执视图态：正按钮=完成（自动关）；表单态：确认开行（成功后 return false 留弹窗切回执）。 */
async function handlePositiveClick() {
  if (receipt.value) return true;
  showErrors.value = true;
  const providerOk = provider.value.trim() !== '';
  const windowsOk = windows.value.length > 0 && windows.value.every(draft => validateTimeBandWindowDraft(draft) === null);
  if (!providerOk || !windowsOk) return false;
  const command: Api.Aiplatform.OpenTimeBandRuleCommand = {
    provider: provider.value.trim(),
    windows: windows.value.map(timeBandWindowDraftToCommand),
    effectiveFrom: effectiveFromTs.value === null ? null : tsToUtcInstant(effectiveFromTs.value)
  };
  submitting.value = true;
  const { data, error } = await fetchOpenAiplatformTimeBandRule(command);
  submitting.value = false;
  if (!error && data) {
    receipt.value = data;
    emit('success');
    return false;
  }
  // 失败：onError 已统一弹透传 message；返回 false 阻止自动关（用户可修正重试）
  return false;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="receipt ? $t('page.aiplatform.timeBandRule.openModal.receiptTitle') : $t('page.aiplatform.timeBandRule.openModal.title')"
    preset="dialog"
    :positive-text="receipt ? $t('page.aiplatform.timeBandRule.openModal.done') : $t('page.aiplatform.timeBandRule.openModal.confirm')"
    :negative-text="receipt ? undefined : $t('common.cancel')"
    :positive-button-props="{ loading: submitting }"
    @positive-click="handlePositiveClick"
  >
    <!-- 回执视图：新版本全部行（库内事实） -->
    <template v-if="receipt">
      <NAlert type="success" :show-icon="false" class="mb-12px">
        {{ $t('page.aiplatform.timeBandRule.openModal.receiptNote') }}
      </NAlert>
      <TimeBandReceiptSection :label="$t('page.aiplatform.timeBandRule.openModal.receiptOpened')" tag-type="success" :rows="receipt" />
    </template>
    <!-- 表单视图 -->
    <NForm v-else label-placement="top" class="pt-12px">
      <NFormItem :label="$t('page.aiplatform.timeBandRule.provider')" required>
        <NInput
          v-model:value="provider"
          :placeholder="$t('page.aiplatform.timeBandRule.form.providerPlaceholder')"
          class="w-260px"
        />
        <div v-if="showErrors && provider.trim() === ''" class="mt-4px text-12px text-error">
          {{ $t('page.aiplatform.timeBandRule.form.providerRequired') }}
        </div>
      </NFormItem>
      <TimeBandWindowsEditor v-model:windows="windows" v-model:show-errors="showErrors" />
      <NFormItem :label="$t('page.aiplatform.timeBandRule.form.effectiveFrom')" class="mt-12px">
        <NDatePicker
          v-model:value="effectiveFromTs"
          type="datetime"
          clearable
          :placeholder="$t('page.aiplatform.timeBandRule.form.effectiveFromPlaceholder')"
          class="w-260px"
        />
      </NFormItem>
    </NForm>
  </NModal>
</template>
