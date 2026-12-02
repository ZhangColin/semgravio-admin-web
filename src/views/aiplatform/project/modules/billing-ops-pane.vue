<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import {
  fetchAiplatformBillingAdjust,
  fetchAiplatformBillingAdjustParam,
  fetchAiplatformBillingDeductionSource,
  fetchAiplatformBillingGrant,
  fetchAiplatformBillingManualTopup
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { billingDeductionSourceOptions, billingWriteAuth } from '@/constants/aiplatform';

defineOptions({ name: 'ProjectBillingOpsPane' });

const props = defineProps<{
  projectId: string;
}>();

const { hasAuth } = useAuth();

const canGrant = computed(() => hasAuth(billingWriteAuth.grant));
const canManualTopup = computed(() => hasAuth(billingWriteAuth.manualTopup));
const canAdjust = computed(() => hasAuth(billingWriteAuth.adjust));
const canDeductionSource = computed(() => hasAuth(billingWriteAuth.deductionSource));
const canParam = computed(() => hasAuth(billingWriteAuth.param));

const sourceOptions = computed(() =>
  billingDeductionSourceOptions.map(opt => ({
    value: opt.value,
    label: $t(opt.label)
  }))
);

const receipt = ref<Api.Aiplatform.BillingActionResponse | null>(null);

/* ---- 1. 赠送 ---- */
const grantSubmitting = ref(false);
const grantForm = reactive<{
  target: 'account' | 'project';
  accountId: string;
  amountFen: number | null;
  note: string;
}>({
  target: 'account',
  accountId: '',
  amountFen: null,
  note: ''
});

async function submitGrant() {
  grantSubmitting.value = true;
  const payload: Api.Aiplatform.BillingGrantCommand = {
    accountId: grantForm.target === 'account' ? grantForm.accountId.trim() || null : null,
    projectId: grantForm.target === 'project' ? props.projectId : null,
    amountFen: grantForm.amountFen as number,
    note: grantForm.note.trim() || null
  };
  const { data, error } = await fetchAiplatformBillingGrant(payload);
  grantSubmitting.value = false;
  if (!error) {
    receipt.value = data;
    window.$message?.success($t('page.aiplatform.project.billing.successAction', { type: data.actionTypeName }));
  }
}

/* ---- 2. 手动充值录入 ---- */
const topupSubmitting = ref(false);
const topupForm = reactive<{
  target: 'account' | 'project';
  accountId: string;
  receivedAmountFen: number | null;
  receivedAtTs: number | null;
  evidence: string;
  note: string;
}>({
  target: 'account',
  accountId: '',
  receivedAmountFen: null,
  receivedAtTs: null,
  evidence: '',
  note: ''
});

async function submitManualTopup() {
  topupSubmitting.value = true;
  const payload: Api.Aiplatform.BillingManualTopupCommand = {
    accountId: topupForm.target === 'account' ? topupForm.accountId.trim() || null : null,
    projectId: topupForm.target === 'project' ? props.projectId : null,
    receivedAmountFen: topupForm.receivedAmountFen as number,
    receivedAt: topupForm.receivedAtTs != null ? new Date(topupForm.receivedAtTs).toISOString() : '',
    evidence: topupForm.evidence.trim(),
    note: topupForm.note.trim() || null
  };
  const { data, error } = await fetchAiplatformBillingManualTopup(payload);
  topupSubmitting.value = false;
  if (!error) {
    receipt.value = data;
    window.$message?.success($t('page.aiplatform.project.billing.successAction', { type: data.actionTypeName }));
  }
}

/* ---- 3. 余额调整 ---- */
const adjustSubmitting = ref(false);
const adjustForm = reactive<{
  target: 'account' | 'project';
  accountId: string;
  delta: number | null;
  reason: string;
}>({
  target: 'account',
  accountId: '',
  delta: null,
  reason: ''
});

async function submitAdjust() {
  adjustSubmitting.value = true;
  const payload: Api.Aiplatform.BillingBalanceAdjustCommand = {
    accountId: adjustForm.target === 'account' ? adjustForm.accountId.trim() || null : null,
    projectId: adjustForm.target === 'project' ? props.projectId : null,
    delta: adjustForm.delta as number,
    reason: adjustForm.reason.trim()
  };
  const { data, error } = await fetchAiplatformBillingAdjust(payload);
  adjustSubmitting.value = false;
  if (!error) {
    receipt.value = data;
    window.$message?.success($t('page.aiplatform.project.billing.successAction', { type: data.actionTypeName }));
  }
}

/* ---- 4. 扣减源调整 ---- */
const sourceSubmitting = ref(false);
const sourceForm = reactive<{
  source: Api.Aiplatform.BillingDeductionSource;
  accountId: string;
}>({
  source: 2,
  accountId: ''
});

async function submitDeductionSource() {
  sourceSubmitting.value = true;
  const payload: Api.Aiplatform.BillingReselectSourceCommand = {
    source: sourceForm.source,
    accountId: sourceForm.source === 1 ? sourceForm.accountId.trim() || null : null
  };
  const { data, error } = await fetchAiplatformBillingDeductionSource(props.projectId, payload);
  sourceSubmitting.value = false;
  if (!error) {
    receipt.value = data;
    window.$message?.success($t('page.aiplatform.project.billing.successAction', { type: data.actionTypeName }));
  }
}

/* ---- 5. 计费运营参数调整 ---- */
const paramSubmitting = ref(false);
const paramForm = reactive<{
  paramKey: string;
  value: number | null;
}>({
  paramKey: 'conversion_rate',
  value: null
});

async function submitParam() {
  paramSubmitting.value = true;
  const key = paramForm.paramKey.trim();
  const { error } = await fetchAiplatformBillingAdjustParam(key, { value: paramForm.value as number });
  paramSubmitting.value = false;
  if (!error) {
    window.$message?.success($t('page.aiplatform.project.billing.successParam'));
  }
}
</script>

<template>
  <div class="flex-col-stretch gap-16px">
    <!-- 最近一次动作回执（六件：actionId / actionType·actionTypeName / entryId / poolId / balanceAfter） -->
    <NCard v-if="receipt" size="small" :title="$t('page.aiplatform.project.billing.receiptTitle')" data-testid="billing-receipt">
      <div class="grid grid-cols-2 gap-8px text-13px">
        <div>
          <span class="text-#999">{{ $t('page.aiplatform.project.billing.receiptActionId') }}：</span>
          <span class="font-mono">{{ receipt.actionId }}</span>
        </div>
        <div>
          <span class="text-#999">{{ $t('page.aiplatform.project.billing.receiptActionType') }}：</span>
          <NTag size="small" type="info" :bordered="false">{{ receipt.actionTypeName }}</NTag>
        </div>
        <div>
          <span class="text-#999">{{ $t('page.aiplatform.project.billing.receiptEntryId') }}：</span>
          <span class="font-mono">{{ receipt.entryId ?? '-' }}</span>
        </div>
        <div>
          <span class="text-#999">{{ $t('page.aiplatform.project.billing.receiptPoolId') }}：</span>
          <span class="font-mono">{{ receipt.poolId ?? '-' }}</span>
        </div>
        <div>
          <span class="text-#999">{{ $t('page.aiplatform.project.billing.receiptBalanceAfter') }}：</span>
          <span class="font-mono">{{ receipt.balanceAfter ?? '-' }}</span>
        </div>
      </div>
    </NCard>

    <!-- 1. 赠送 -->
    <NCard v-if="canGrant" size="small" :title="$t('page.aiplatform.project.billing.grantTitle')" data-testid="billing-grant-card">
      <div class="mb-12px text-12px text-#999">{{ $t('page.aiplatform.project.billing.grantHint') }}</div>
      <NForm label-placement="left" :label-width="110" size="small">
        <NFormItem :label="$t('page.aiplatform.project.billing.targetPool')">
          <NRadioGroup v-model:value="grantForm.target">
            <NRadio value="account">{{ $t('page.aiplatform.project.billing.targetAccount') }}</NRadio>
            <NRadio value="project">{{ $t('page.aiplatform.project.billing.targetProject') }}</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem v-if="grantForm.target === 'account'" :label="$t('page.aiplatform.project.billing.accountId')">
          <NInput v-model:value="grantForm.accountId" :placeholder="$t('page.aiplatform.project.billing.accountIdPlaceholder')" />
        </NFormItem>
        <NFormItem v-else :label="$t('page.aiplatform.project.billing.projectIdLabel')">
          <span class="font-mono text-13px">{{ projectId }}</span>
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.project.billing.amountFen')">
          <NInputNumber v-model:value="grantForm.amountFen" :min="1" :precision="0" class="w-full" />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.project.billing.note')">
          <NInput v-model:value="grantForm.note" :placeholder="$t('page.aiplatform.project.billing.notePlaceholder')" />
        </NFormItem>
        <div class="flex justify-end">
          <NButton type="primary" size="small" :loading="grantSubmitting" @click="submitGrant">
            {{ $t('page.aiplatform.project.billing.grantSubmit') }}
          </NButton>
        </div>
      </NForm>
    </NCard>

    <!-- 2. 手动充值录入 -->
    <NCard v-if="canManualTopup" size="small" :title="$t('page.aiplatform.project.billing.manualTopupTitle')" data-testid="billing-topup-card">
      <div class="mb-12px text-12px text-#999">{{ $t('page.aiplatform.project.billing.manualTopupHint') }}</div>
      <NForm label-placement="left" :label-width="110" size="small">
        <NFormItem :label="$t('page.aiplatform.project.billing.targetPool')">
          <NRadioGroup v-model:value="topupForm.target">
            <NRadio value="account">{{ $t('page.aiplatform.project.billing.targetAccount') }}</NRadio>
            <NRadio value="project">{{ $t('page.aiplatform.project.billing.targetProject') }}</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem v-if="topupForm.target === 'account'" :label="$t('page.aiplatform.project.billing.accountId')">
          <NInput v-model:value="topupForm.accountId" :placeholder="$t('page.aiplatform.project.billing.accountIdPlaceholder')" />
        </NFormItem>
        <NFormItem v-else :label="$t('page.aiplatform.project.billing.projectIdLabel')">
          <span class="font-mono text-13px">{{ projectId }}</span>
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.project.billing.receivedAmountFen')">
          <NInputNumber v-model:value="topupForm.receivedAmountFen" :min="1" :precision="0" class="w-full" />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.project.billing.receivedAt')">
          <NDatePicker v-model:value="topupForm.receivedAtTs" type="datetime" clearable class="w-full" />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.project.billing.evidence')">
          <NInput v-model:value="topupForm.evidence" :placeholder="$t('page.aiplatform.project.billing.evidencePlaceholder')" />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.project.billing.note')">
          <NInput v-model:value="topupForm.note" :placeholder="$t('page.aiplatform.project.billing.notePlaceholder')" />
        </NFormItem>
        <div class="flex justify-end">
          <NButton type="primary" size="small" :loading="topupSubmitting" @click="submitManualTopup">
            {{ $t('page.aiplatform.project.billing.manualTopupSubmit') }}
          </NButton>
        </div>
      </NForm>
    </NCard>

    <!-- 3. 余额调整 -->
    <NCard v-if="canAdjust" size="small" :title="$t('page.aiplatform.project.billing.adjustTitle')" data-testid="billing-adjust-card">
      <div class="mb-12px text-12px text-#999">{{ $t('page.aiplatform.project.billing.adjustHint') }}</div>
      <NForm label-placement="left" :label-width="110" size="small">
        <NFormItem :label="$t('page.aiplatform.project.billing.targetPool')">
          <NRadioGroup v-model:value="adjustForm.target">
            <NRadio value="account">{{ $t('page.aiplatform.project.billing.targetAccount') }}</NRadio>
            <NRadio value="project">{{ $t('page.aiplatform.project.billing.targetProject') }}</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem v-if="adjustForm.target === 'account'" :label="$t('page.aiplatform.project.billing.accountId')">
          <NInput v-model:value="adjustForm.accountId" :placeholder="$t('page.aiplatform.project.billing.accountIdPlaceholder')" />
        </NFormItem>
        <NFormItem v-else :label="$t('page.aiplatform.project.billing.projectIdLabel')">
          <span class="font-mono text-13px">{{ projectId }}</span>
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.project.billing.delta')">
          <NInputNumber v-model:value="adjustForm.delta" :precision="0" :placeholder="$t('page.aiplatform.project.billing.deltaHint')" class="w-full" />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.project.billing.reason')">
          <NInput v-model:value="adjustForm.reason" :placeholder="$t('page.aiplatform.project.billing.reasonPlaceholder')" />
        </NFormItem>
        <div class="flex justify-end">
          <NButton type="primary" size="small" :loading="adjustSubmitting" @click="submitAdjust">
            {{ $t('page.aiplatform.project.billing.adjustSubmit') }}
          </NButton>
        </div>
      </NForm>
    </NCard>

    <!-- 4. 扣减源调整 -->
    <NCard v-if="canDeductionSource" size="small" :title="$t('page.aiplatform.project.billing.deductionSourceTitle')" data-testid="billing-source-card">
      <div class="mb-12px text-12px text-#999">{{ $t('page.aiplatform.project.billing.deductionSourceHint') }}</div>
      <NForm label-placement="left" :label-width="110" size="small">
        <NFormItem :label="$t('page.aiplatform.project.billing.projectIdLabel')">
          <span class="font-mono text-13px">{{ projectId }}</span>
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.project.billing.source')">
          <NRadioGroup v-model:value="sourceForm.source">
            <NRadio v-for="opt in sourceOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem v-if="sourceForm.source === 1" :label="$t('page.aiplatform.project.billing.accountId')">
          <NInput v-model:value="sourceForm.accountId" :placeholder="$t('page.aiplatform.project.billing.accountIdPlaceholder')" />
        </NFormItem>
        <div class="flex justify-end">
          <NButton type="primary" size="small" :loading="sourceSubmitting" @click="submitDeductionSource">
            {{ $t('page.aiplatform.project.billing.deductionSourceSubmit') }}
          </NButton>
        </div>
      </NForm>
    </NCard>

    <!-- 5. 计费运营参数调整 -->
    <NCard v-if="canParam" size="small" :title="$t('page.aiplatform.project.billing.paramTitle')" data-testid="billing-param-card">
      <div class="mb-12px text-12px text-#999">{{ $t('page.aiplatform.project.billing.paramHint') }}</div>
      <NForm label-placement="left" :label-width="110" size="small">
        <NFormItem :label="$t('page.aiplatform.project.billing.paramKey')">
          <NInput v-model:value="paramForm.paramKey" :placeholder="$t('page.aiplatform.project.billing.paramKeyPlaceholder')" />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.project.billing.paramValue')">
          <NInputNumber v-model:value="paramForm.value" :min="0.0001" :step="0.1" class="w-full" />
        </NFormItem>
        <div class="flex justify-end">
          <NButton type="primary" size="small" :loading="paramSubmitting" @click="submitParam">
            {{ $t('page.aiplatform.project.billing.paramSubmit') }}
          </NButton>
        </div>
      </NForm>
    </NCard>
  </div>
</template>
