<script setup lang="ts">
/**
 * 项目详情·资金页签（#138）——只读展示项目余额池／扣减源／来源账户
 * （`GET /projects/{projectId}/billing`，项目池可 null；404 PRJ_001/4001 原文展示）＋
 * 修改扣减源（新路径 `POST /projects/{projectId}/billing/deduction-source`，
 * 门控 `billing:deduction-source`，二次确认；选「账户余额」用可搜索平台用户下拉选账户）。
 * 账户级动账与计费参数在平台用户详情／余额与流水页（ADR-0004），项目详情不再提供。
 */
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NAlert, NButton, NForm, NFormItem, NRadio, NRadioGroup } from 'naive-ui';
import { billingDeductionSourceOptions, billingWriteAuth } from '@/constants/aiplatform';
import { fetchGetAiplatformProjectBilling, fetchReselectAiplatformProjectDeductionSource } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime, formatMoney } from '@/utils/common';
import PlatformUserSelect from '../../modules/platform-user-select.vue';

defineOptions({ name: 'ProjectBillingPane' });

const props = defineProps<{
  projectId: string;
}>();

const router = useRouter();
const { hasAuth } = useAuth();

/** 扣减源修改挂独立敏感码 billing:deduction-source。 */
const canModify = computed(() => hasAuth(billingWriteAuth.deductionSource));

const sourceOptions = computed(() =>
  billingDeductionSourceOptions.map(opt => ({
    value: opt.value,
    label: $t(opt.label)
  }))
);

const billing = ref<Api.Aiplatform.ProjectBilling | null>(null);
const loading = ref(false);
const loadError = ref<string | null>(null);

const form = ref<{
  source: Api.Aiplatform.BillingDeductionSource;
  accountId: string | null;
}>({
  source: 2,
  accountId: null
});

function initForm(data: Api.Aiplatform.ProjectBilling) {
  form.value = {
    source: data.deductionSource ?? 2,
    accountId: data.sourceAccountId ?? null
  };
}

async function loadBilling() {
  loading.value = true;
  const { data, error } = await fetchGetAiplatformProjectBilling(props.projectId);
  loading.value = false;
  if (error) {
    const respData = error.response?.data as { message?: string } | undefined;
    loadError.value = respData?.message ?? error.message;
    billing.value = null;
    return;
  }
  loadError.value = null;
  billing.value = data ?? null;
  if (billing.value) initForm(billing.value);
}

function sourceLabel(value: Api.Aiplatform.BillingDeductionSource) {
  return sourceOptions.value.find(opt => opt.value === value)?.label ?? String(value);
}

function openSourceAccount() {
  if (billing.value?.sourceAccountId) router.push(`/aiplatform/user/${billing.value.sourceAccountId}`);
}

const submitting = ref(false);
const canSubmit = computed(() => {
  if (submitting.value) return false;
  const { source, accountId } = form.value;
  return source === 2 || Boolean(accountId);
});

/** 扣减源修改单点：二次确认（展示目标源／账户）→ POST 新路径 → 成功 toast＋回读只读面。 */
function handleSubmit() {
  if (!canSubmit.value) return;
  const payload: Api.Aiplatform.BillingReselectSourceCommand = {
    source: form.value.source,
    accountId: form.value.source === 1 ? form.value.accountId : null
  };
  const accountPart =
    payload.source === 1 ? `\n${$t('page.aiplatform.project.billing.selectedAccount')}：${payload.accountId ?? '—'}` : '';
  window.$dialog?.warning({
    title: $t('page.aiplatform.project.billing.confirmTitle'),
    content: `${$t('page.aiplatform.project.billing.projectIdLabel')}：${props.projectId}\n${$t('page.aiplatform.project.billing.newSource')}：${sourceLabel(payload.source)}${accountPart}\n${$t('page.aiplatform.project.billing.confirmTip')}`,
    positiveText: $t('page.aiplatform.project.billing.confirmSubmit'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      submitting.value = true;
      const { error } = await fetchReselectAiplatformProjectDeductionSource(props.projectId, payload);
      submitting.value = false;
      if (error) {
        // 错误信封由全局 onError 原样透传；返回 false 保留确认窗可修正重试
        return false;
      }
      window.$message?.success($t('page.aiplatform.project.billing.success'));
      await loadBilling();
      return true;
    }
  });
}

watch(
  () => props.projectId,
  () => {
    billing.value = null;
    loadError.value = null;
    loadBilling();
  },
  { immediate: true }
);
</script>

<template>
  <div class="project-billing-pane flex-col-stretch gap-16px">
    <!-- 加载失败：404 PRJ_001（4001）等原文展示 -->
    <NAlert v-if="loadError" type="error" :show-icon="false" class="project-billing-error">
      {{ loadError }}
    </NAlert>

    <!-- 只读：项目余额池／扣减源／来源账户 -->
    <div v-if="billing" class="desc-table">
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.billing.pool') }}</div>
        <div class="desc-value project-billing-pool">
          <div v-if="billing.pool" class="flex flex-wrap items-center gap-12px text-14px">
            <span class="font-mono">{{ billing.pool.poolId }}</span>
            <span class="font-mono font-600">{{ formatMoney(billing.pool.balance) }}</span>
            <span class="text-12px text-#999">{{ billing.pool.currency }}</span>
          </div>
          <span v-else class="text-#999">{{ $t('page.aiplatform.project.billing.poolEmpty') }}</span>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.billing.source') }}</div>
        <div class="desc-value project-billing-source">
          <span v-if="billing.deductionSourceName" class="text-14px">{{ billing.deductionSourceName }}</span>
          <span v-else class="text-#999">{{ $t('page.aiplatform.project.billing.sourceEmpty') }}</span>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.billing.sourceAccountLabel') }}</div>
        <div class="desc-value project-billing-account">
          <NButton
            v-if="billing.sourceAccountId"
            text
            type="primary"
            class="project-billing-source-account"
            @click="openSourceAccount"
          >
            {{ billing.sourceAccountName ?? billing.sourceAccountId }}
          </NButton>
          <span v-else class="text-#999">—</span>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.billing.sourceSelectedAt') }}</div>
        <div class="desc-value">
          <span class="text-14px">{{ billing.sourceSelectedAt ? formatDateTime(billing.sourceSelectedAt) : '—' }}</span>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.billing.paidState') }}</div>
        <div class="desc-value">
          <span class="text-14px">
            {{ billing.paid ? $t('page.aiplatform.project.billing.paid') : $t('page.aiplatform.project.billing.trial') }}
          </span>
        </div>
      </div>
    </div>

    <!-- 修改扣减源：独立敏感码 billing:deduction-source；选账户用可搜索平台用户下拉 -->
    <NCard v-if="billing && canModify" size="small" :title="$t('page.aiplatform.project.billing.modifyTitle')">
      <div class="mb-12px text-12px text-#999">{{ $t('page.aiplatform.project.billing.modifyHint') }}</div>
      <NForm class="deduction-source-form" label-placement="left" :label-width="110" size="small">
        <NFormItem :label="$t('page.aiplatform.project.billing.source')">
          <NRadioGroup v-model:value="form.source">
            <NRadio v-for="opt in sourceOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</NRadio>
          </NRadioGroup>
        </NFormItem>
        <NFormItem v-if="form.source === 1" :label="$t('page.aiplatform.project.billing.sourceAccountLabel')">
          <div class="deduction-source-user-select w-full">
            <PlatformUserSelect v-model:value="form.accountId" />
          </div>
        </NFormItem>
        <div class="flex justify-end">
          <NButton
            type="primary"
            size="small"
            class="deduction-source-submit"
            :loading="submitting"
            :disabled="!canSubmit"
            @click="handleSubmit"
          >
            {{ $t('page.aiplatform.project.billing.modifySubmit') }}
          </NButton>
        </div>
      </NForm>
    </NCard>
  </div>
</template>

<style scoped>
.desc-table {
  border: 1px solid var(--n-border-color);
  border-radius: var(--n-border-radius);
}
.desc-row {
  display: flex;
  border-bottom: 1px solid var(--n-border-color);
}
.desc-row:last-child {
  border-bottom: none;
}
.desc-label {
  flex-shrink: 0;
  width: 120px;
  padding: 8px 12px;
  font-size: 13px;
  color: var(--n-text-color-3);
  background: var(--n-color-embedded);
  border-right: 1px solid var(--n-border-color);
}
.desc-value {
  flex: 1;
  min-width: 0;
  padding: 8px 12px;
  display: flex;
  align-items: center;
}

@media (max-width: 639px) {
  .desc-row {
    flex-direction: column;
  }
  .desc-label {
    width: 100%;
    border-right: none;
    border-bottom: 1px solid var(--n-border-color);
  }
}
</style>
