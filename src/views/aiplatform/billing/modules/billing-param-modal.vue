<script setup lang="ts">
/**
 * 计费参数修改弹窗（#139）——warning 二次确认（高风险）：
 * - 参数项用枚举下拉（NSelect，选项＝已加载参数清单的 paramKey，不手输键名）；
 * - 新参数值正数由平台裁决（入参侧 number；不合法平台 400 BILL_016 原文透传）；
 * - 修改原因必填（按高风险写操作统一约定二次确认并填原因；契约命令体
 *   AiplatformBillingAdjustParamCommand 仅 `{ value }`，原因不回传，仅作本次确认环节的必填记录）。
 * 必填缺失禁用确认钮；请求失败走全局 onError 原文 toast 并保留弹窗可修正重试。
 */
import { computed, ref, watch } from 'vue';
import { NForm, NFormItem, NInput, NModal, NSelect } from 'naive-ui';
import { fetchAiplatformBillingAdjustParam } from '@/service/api';
import { $t } from '@/locales';

defineOptions({ name: 'BillingParamModal' });

const props = defineProps<{
  /** 已加载的计费参数清单（下拉枚举选项源）。 */
  params: Api.Aiplatform.BillingParam[];
}>();

const emit = defineEmits<{
  /** 写口成功（父页 toast 并重读参数清单）。 */
  success: [paramKey: string, value: number];
}>();

const visible = defineModel<boolean>('visible', { default: false });

const paramKey = ref<string | null>(null);
const valueText = ref('');
const reason = ref('');
const submitting = ref(false);

const options = computed(() => props.params.map(item => ({ label: item.paramKey, value: item.paramKey })));
const selectedParam = computed(() => props.params.find(item => item.paramKey === paramKey.value) ?? null);
const parsedValue = computed(() => {
  const text = valueText.value.trim();
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
});
const isValid = computed(
  () => Boolean(paramKey.value) && parsedValue.value !== null && reason.value.trim().length > 0
);

watch(visible, val => {
  if (!val) return;
  paramKey.value = null;
  valueText.value = '';
  reason.value = '';
  submitting.value = false;
});

async function handleConfirm() {
  if (!isValid.value || !paramKey.value) return false;
  submitting.value = true;
  const { error } = await fetchAiplatformBillingAdjustParam(paramKey.value, { value: parsedValue.value as number });
  submitting.value = false;
  if (error) {
    // 错误信封由全局 onError 原样透传；返回 false 保留弹窗可修正重试
    return false;
  }
  visible.value = false;
  emit('success', paramKey.value, parsedValue.value as number);
  return true;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="$t('page.aiplatform.billing.params.modalTitle')"
    preset="dialog"
    type="warning"
    :positive-text="$t('page.aiplatform.billing.params.confirm')"
    :negative-text="$t('common.cancel')"
    :positive-button-props="{ disabled: !isValid, loading: submitting, type: 'warning' }"
    @positive-click="handleConfirm"
  >
    <p class="billing-param-tip py-8px text-13px text-#999">{{ $t('page.aiplatform.billing.params.modalTip') }}</p>
    <NForm label-placement="top" class="pt-8px billing-param-form">
      <NFormItem :label="$t('page.aiplatform.billing.params.paramKeyLabel')">
        <NSelect
          v-model:value="paramKey"
          class="billing-param-key-select w-full"
          :options="options"
          :placeholder="$t('page.aiplatform.billing.params.paramKeyPlaceholder')"
        />
      </NFormItem>
      <div v-if="selectedParam" class="billing-param-current mb-12px text-12px text-#999">
        {{ $t('page.aiplatform.billing.params.currentValue') }}：
        <span class="billing-param-current-value font-mono">{{ selectedParam.paramValue }}</span>
      </div>
      <NFormItem :label="$t('page.aiplatform.billing.params.paramValueLabel')">
        <NInput
          v-model:value="valueText"
          class="billing-param-value-input"
          :placeholder="$t('page.aiplatform.billing.params.paramValuePlaceholder')"
          :input-props="{ inputmode: 'decimal' }"
          clearable
        />
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.billing.params.reason')">
        <NInput
          v-model:value="reason"
          class="billing-param-reason-input"
          :placeholder="$t('page.aiplatform.billing.params.reasonPlaceholder')"
          clearable
        />
      </NFormItem>
    </NForm>
  </NModal>
</template>
