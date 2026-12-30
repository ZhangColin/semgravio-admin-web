<script setup lang="ts">
/**
 * 用户账户动账写口弹窗（#137）——三写口共用 warning 确认弹窗（高风险二次确认）：
 * - grant（赠送）：金额元输入两位小数→转分（正数）；备注必填；
 * - manualTopup（手动充值录入）：实到金额元→分（正数）；到账时间（必填，ISO-8601 Instant UTC 带 Z）；
 *   入账依据必填；备注/原因必填；
 * - adjust（余额调整）：带符号非零元金额→分（parseSignedYuan）；调整原因必填。
 *
 * 必填缺失／格式非法禁用确认钮（前端先行拦截）；请求失败走全局 onError 原文透传 toast 并保留弹窗
 * 供修正重试。成功后关窗并向父页回传回执六件（父页呈现回执并刷新余额／流水／操作记录）。
 * 操作者头由 BFF 自动透传，前端不发送。
 */
import { computed, ref, watch } from 'vue';
import { NDatePicker, NForm, NFormItem, NInput, NModal } from 'naive-ui';
import {
  fetchAdjustAiplatformUserBilling,
  fetchGrantAiplatformUserBilling,
  fetchManualTopupAiplatformUserBilling
} from '@/service/api';
import { $t } from '@/locales';
import { parsePositiveYuan, parseSignedYuan, tsToUtcInstant } from '@/utils/common';

defineOptions({ name: 'UserBillingActionModal' });

type BillingActionKind = 'grant' | 'manualTopup' | 'adjust';

const props = defineProps<{
  action: BillingActionKind | null;
  accountId: string;
  displayName?: string;
}>();

const emit = defineEmits<{
  /** 写口成功（回执六件＋动作种类——父页置回执卡并刷新余额／流水／操作记录）。 */
  success: [action: BillingActionKind, receipt: Api.Aiplatform.BillingActionResponse];
}>();

const visible = defineModel<boolean>('visible', { default: false });

const amountText = ref('');
const note = ref('');
const receivedAtTs = ref<number | null>(null);
const evidence = ref('');
const deltaText = ref('');
const reason = ref('');
const submitting = ref(false);

watch(visible, val => {
  if (!val) return;
  amountText.value = '';
  note.value = '';
  receivedAtTs.value = null;
  evidence.value = '';
  deltaText.value = '';
  reason.value = '';
  submitting.value = false;
});

const grantYuan = computed(() => parsePositiveYuan(amountText.value));
const topupYuan = computed(() => parsePositiveYuan(amountText.value));
const deltaYuan = computed(() => parseSignedYuan(deltaText.value));

const isValid = computed(() => {
  if (props.action === 'grant') {
    return grantYuan.value !== null && note.value.trim().length > 0;
  }
  if (props.action === 'manualTopup') {
    return (
      topupYuan.value !== null &&
      receivedAtTs.value !== null &&
      evidence.value.trim().length > 0 &&
      note.value.trim().length > 0
    );
  }
  if (props.action === 'adjust') {
    return deltaYuan.value !== null && reason.value.trim().length > 0;
  }
  return false;
});

const modalTitle = computed(() => {
  if (props.action === 'grant') return $t('page.aiplatform.user.modal.grantTitle');
  if (props.action === 'manualTopup') return $t('page.aiplatform.user.modal.manualTopupTitle');
  return $t('page.aiplatform.user.modal.adjustTitle');
});

const modalTip = computed(() => {
  if (props.action === 'grant') return $t('page.aiplatform.user.modal.grantTip');
  if (props.action === 'manualTopup') return $t('page.aiplatform.user.modal.manualTopupTip');
  return $t('page.aiplatform.user.modal.adjustTip');
});

const positiveText = computed(() => {
  if (props.action === 'grant') return $t('page.aiplatform.user.modal.confirmGrant');
  if (props.action === 'manualTopup') return $t('page.aiplatform.user.modal.confirmManualTopup');
  return $t('page.aiplatform.user.modal.confirmAdjust');
});

async function handleConfirm() {
  if (!isValid.value || !props.action) return false;
  submitting.value = true;
  const accountId = props.accountId;
  const action = props.action;
  const { data, error } =
    action === 'grant'
      ? await fetchGrantAiplatformUserBilling(accountId, {
          amountFen: Math.round((grantYuan.value as number) * 100),
          note: note.value.trim()
        })
      : action === 'manualTopup'
        ? await fetchManualTopupAiplatformUserBilling(accountId, {
            receivedAmountFen: Math.round((topupYuan.value as number) * 100),
            receivedAt: tsToUtcInstant(receivedAtTs.value as number),
            evidence: evidence.value.trim(),
            note: note.value.trim()
          })
        : await fetchAdjustAiplatformUserBilling(accountId, {
            delta: Math.round((deltaYuan.value as number) * 100),
            reason: reason.value.trim()
          });
  submitting.value = false;
  if (!error && data) {
    visible.value = false;
    emit('success', action, data);
    return true;
  }
  // 失败：onError 已全局透传原文 toast；返回 false 阻止弹窗自动关闭，保留填写内容可修正重试
  return false;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="modalTitle"
    preset="dialog"
    type="warning"
    :positive-text="positiveText"
    :negative-text="$t('common.cancel')"
    :positive-button-props="{ disabled: !isValid, loading: submitting, type: 'warning' }"
    @positive-click="handleConfirm"
  >
    <p class="user-action-tip user-billing-action-tip py-8px text-13px text-#999">{{ modalTip }}</p>
    <div class="user-billing-action-account mb-8px text-12px text-#666">
      {{ $t('page.aiplatform.user.accountId') }}：<span class="font-mono">{{ accountId }}</span>
      <span v-if="displayName">（{{ displayName }}）</span>
    </div>

    <NForm label-placement="top" class="pt-8px user-billing-action-form">
      <!-- 赠送 -->
      <template v-if="action === 'grant'">
        <NFormItem :label="$t('page.aiplatform.user.modal.grantAmount')">
          <NInput
            v-model:value="amountText"
            class="user-grant-amount"
            :placeholder="$t('page.aiplatform.user.modal.grantAmountPlaceholder')"
            :input-props="{ inputmode: 'decimal' }"
            clearable
          />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.user.modal.note')">
          <NInput
            v-model:value="note"
            class="user-grant-note"
            :placeholder="$t('page.aiplatform.user.modal.grantNotePlaceholder')"
            clearable
          />
        </NFormItem>
      </template>

      <!-- 手动充值录入 -->
      <template v-else-if="action === 'manualTopup'">
        <NFormItem :label="$t('page.aiplatform.user.modal.receivedAmount')">
          <NInput
            v-model:value="amountText"
            class="user-topup-amount"
            :placeholder="$t('page.aiplatform.user.modal.receivedAmountPlaceholder')"
            :input-props="{ inputmode: 'decimal' }"
            clearable
          />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.user.modal.receivedAt')">
          <NDatePicker v-model:value="receivedAtTs" class="user-topup-received-at w-full" type="datetime" clearable />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.user.modal.evidence')">
          <NInput
            v-model:value="evidence"
            class="user-topup-evidence"
            :placeholder="$t('page.aiplatform.user.modal.evidencePlaceholder')"
            clearable
          />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.user.modal.manualTopupNote')">
          <NInput
            v-model:value="note"
            class="user-topup-note"
            :placeholder="$t('page.aiplatform.user.modal.manualTopupNotePlaceholder')"
            clearable
          />
        </NFormItem>
      </template>

      <!-- 余额调整 -->
      <template v-else>
        <NFormItem :label="$t('page.aiplatform.user.modal.delta')">
          <NInput
            v-model:value="deltaText"
            class="user-adjust-delta"
            :placeholder="$t('page.aiplatform.user.modal.deltaPlaceholder')"
            :input-props="{ inputmode: 'decimal' }"
            clearable
          />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.user.modal.reason')">
          <NInput
            v-model:value="reason"
            class="user-adjust-reason"
            :placeholder="$t('page.aiplatform.user.modal.reasonPlaceholder')"
            clearable
          />
        </NFormItem>
      </template>
    </NForm>
  </NModal>
</template>
