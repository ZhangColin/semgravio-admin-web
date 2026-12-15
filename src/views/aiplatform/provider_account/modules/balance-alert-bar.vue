<script setup lang="ts">
/**
 * 余额告警条（#124）——页面顶部只呈现后端 GET /provider-accounts/balance-alerts 返回的告警项：
 * 仅在 alerts 非空时渲染；逐条展示账号键、余额＋币种、阈值、低余额／标红标签（后端布尔直读，
 * 不自算）、查询时间。recipientEmail 为 null 时在条内提示未配置收件邮箱；读面失败由父页置 null
 * （条隐藏、不伪造数据）。
 */
import { NAlert, NTag } from 'naive-ui';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import { formatAmount, formatBalanceAmount } from './balance-format';

defineOptions({ name: 'BalanceAlertBar' });

defineProps<{
  /** 告警读面回执（null＝未加载或读失败——不渲染条，不伪造数据）。 */
  alerts: Api.Aiplatform.ProviderAccountBalanceAlerts | null;
}>();
</script>

<template>
  <NAlert v-if="alerts && alerts.alerts.length > 0" type="warning" :bordered="false" class="balance-alert-bar">
    <template #header>
      {{ $t('page.aiplatform.providerAccount.balance.alert.title') }}
    </template>
    <div v-if="alerts.recipientEmail === null" class="balance-alert-unconfigured mb-6px text-13px font-medium">
      {{ $t('page.aiplatform.providerAccount.balance.alert.unconfiguredEmail') }}
    </div>
    <div class="flex-col-stretch gap-6px">
      <div
        v-for="alert in alerts.alerts"
        :key="alert.providerKey"
        class="balance-alert-row flex flex-wrap items-center gap-x-12px gap-y-4px text-13px"
        :data-key="alert.providerKey"
      >
        <span class="font-mono font-medium">{{ alert.providerKey }}</span>
        <span>
          {{ $t('page.aiplatform.providerAccount.balance.alert.balanceLabel') }}：
          <span class="font-mono">{{ formatBalanceAmount(alert.balanceAmount, alert.balanceCurrency) }}</span>
        </span>
        <span>
          {{ $t('page.aiplatform.providerAccount.balance.alert.thresholdLabel') }}：
          <span class="font-mono">
            {{ formatAmount(alert.balanceThreshold) }} {{ $t('page.aiplatform.providerAccount.balance.columns.yuan') }}
          </span>
        </span>
        <NTag v-if="alert.low" type="warning" size="small">
          {{ $t('page.aiplatform.providerAccount.balance.columns.low') }}
        </NTag>
        <NTag v-if="alert.red" type="error" size="small">
          {{ $t('page.aiplatform.providerAccount.balance.columns.red') }}
        </NTag>
        <span>
          {{ $t('page.aiplatform.providerAccount.balance.alert.checkedAtLabel') }}：
          <span class="font-mono">{{ alert.checkedAt ? formatDateTime(alert.checkedAt) : '—' }}</span>
        </span>
      </div>
    </div>
  </NAlert>
</template>
