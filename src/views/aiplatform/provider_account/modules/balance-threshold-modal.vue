<script setup lang="ts">
/**
 * 余额阈值设置弹窗（#124）——行内「设阈值」入口（balance-threshold 码门控）打开，预填当前阈值；
 * 提交 PUT /provider-accounts/{providerKey}/balance-threshold body `{threshold}`（元，>0，最多两位
 * 小数；基础正数校验前端先行拦截，其余归后端——404 PRJ_065／400 PRJ_107／400 PRJ_034 由全局
 * onError 透传原文）。成功关窗 emit 回执（父页用回执刷新该行并重读告警）；失败留窗可修正重试。
 */
import { computed, ref, watch } from 'vue';
import { NForm, NFormItem, NInput, NModal } from 'naive-ui';
import { fetchUpdateAiplatformProviderAccountBalanceThreshold } from '@/service/api';
import { $t } from '@/locales';
import { parsePositiveYuan } from '@/utils/common';

defineOptions({ name: 'BalanceThresholdModal' });

const props = defineProps<{
  /** 阈值设置目标供应商账号行（providerKey 寻址＋当前阈值预填）。 */
  provider: Api.Aiplatform.ProviderAccount | null;
}>();

const emit = defineEmits<{
  /** 保存成功（父页 toast＋回执刷新该行＋重读告警）。 */
  success: [receipt: Api.Aiplatform.ProviderAccount];
}>();

const visible = defineModel<boolean>('visible', { default: false });

const thresholdText = ref('');
const submitting = ref(false);

watch(visible, val => {
  if (!val) return;
  thresholdText.value = props.provider ? String(props.provider.balanceThreshold) : '';
});

const parsedThreshold = computed(() => parsePositiveYuan(thresholdText.value));
const isValid = computed(() => parsedThreshold.value !== null);

async function handleConfirm() {
  if (!isValid.value || !props.provider) return false;
  submitting.value = true;
  const { data: receipt, error } = await fetchUpdateAiplatformProviderAccountBalanceThreshold(props.provider.providerKey, {
    threshold: parsedThreshold.value as number
  });
  submitting.value = false;
  if (!error && receipt) {
    visible.value = false;
    emit('success', receipt);
    return true;
  }
  // 失败：onError 已统一透传后端原文；返回 false 保留弹窗可修正重试
  return false;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="$t('page.aiplatform.providerAccount.balance.thresholdModal.title')"
    preset="dialog"
    :positive-text="$t('page.aiplatform.providerAccount.balance.thresholdModal.confirm')"
    :negative-text="$t('common.cancel')"
    :positive-button-props="{ disabled: !isValid, loading: submitting }"
    @positive-click="handleConfirm"
  >
    <NForm label-placement="top" :show-feedback="false" class="flex-col-stretch gap-12px pt-8px">
      <NFormItem :label="$t('page.aiplatform.providerAccount.balance.thresholdModal.provider')">
        <span class="break-all font-mono">{{ provider?.providerKey ?? '—' }}</span>
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.providerAccount.balance.thresholdModal.threshold')" required>
        <div class="w-full flex-col-stretch gap-4px">
          <NInput
            v-model:value="thresholdText"
            :placeholder="$t('page.aiplatform.providerAccount.balance.thresholdModal.placeholder')"
            :input-props="{ inputmode: 'decimal' }"
            class="w-full"
          />
          <div class="text-12px text-gray-400">
            {{ $t('page.aiplatform.providerAccount.balance.thresholdModal.tip') }}
          </div>
        </div>
      </NFormItem>
    </NForm>
  </NModal>
</template>
