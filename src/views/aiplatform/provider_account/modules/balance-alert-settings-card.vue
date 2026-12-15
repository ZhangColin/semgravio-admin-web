<script setup lang="ts">
/**
 * 余额告警收件邮箱设置区（#124）——读面 GET /provider-accounts/balance-alert-settings 回显当前邮箱
 * （null 显「未配置」）、操作者、更新时间；输入与保存／清空钮按 `balance-alert-settings` 写码门控。
 * 保存提交 `{recipientEmail}`（空/空白→null＝清空，只提示不发邮件）；清空钮直接提交 null；
 * 成功以回执刷新设置区并 emit 通知父页重读告警；失败保留输入态并由全局 onError 透传原文
 * （400 PRJ_108／PRJ_034 等）。设置留痕入口（读动作，页面 read 已挂）。
 */
import { onMounted, ref } from 'vue';
import { NButton, NCard, NInput } from 'naive-ui';
import { providerAccountBalanceAuth } from '@/constants/aiplatform';
import {
  fetchGetAiplatformProviderAccountBalanceAlertSettings,
  fetchUpdateAiplatformProviderAccountBalanceAlertSettings
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime, trimmedOrNull } from '@/utils/common';

defineOptions({ name: 'BalanceAlertSettingsCard' });

const emit = defineEmits<{
  /** 保存/清空成功（父页重读告警条并可同步刷新留痕抽屉）。 */
  updated: [];
  /** 打开设置留痕抽屉。 */
  openTraces: [];
}>();

const { hasAuth } = useAuth();

const settings = ref<Api.Aiplatform.ProviderAccountBalanceAlertSettings | null>(null);
const recipientEmailInput = ref('');
const saving = ref(false);

async function loadSettings() {
  const { data, error } = await fetchGetAiplatformProviderAccountBalanceAlertSettings();
  if (!error && data) {
    settings.value = data;
    recipientEmailInput.value = data.recipientEmail ?? '';
  }
}

onMounted(loadSettings);

async function saveSettings() {
  if (saving.value) return;
  saving.value = true;
  const { data: receipt, error } = await fetchUpdateAiplatformProviderAccountBalanceAlertSettings({
    recipientEmail: trimmedOrNull(recipientEmailInput.value)
  });
  saving.value = false;
  if (!error && receipt) {
    settings.value = receipt;
    recipientEmailInput.value = receipt.recipientEmail ?? '';
    window.$message?.success($t('page.aiplatform.providerAccount.balance.settings.saved'));
    emit('updated');
  }
}

async function clearSettings() {
  if (saving.value) return;
  saving.value = true;
  const { data: receipt, error } = await fetchUpdateAiplatformProviderAccountBalanceAlertSettings({ recipientEmail: null });
  saving.value = false;
  if (!error && receipt) {
    settings.value = receipt;
    recipientEmailInput.value = '';
    window.$message?.success($t('page.aiplatform.providerAccount.balance.settings.cleared'));
    emit('updated');
  }
}
</script>

<template>
  <NCard
    :title="$t('page.aiplatform.providerAccount.balance.settings.title')"
    size="small"
    :bordered="false"
    class="card-wrapper balance-settings-card"
  >
    <template #header-extra>
      <!-- 设置留痕入口（读动作——页面 read 已挂） -->
      <NButton size="small" @click="emit('openTraces')">
        {{ $t('page.aiplatform.providerAccount.balance.toolbar.traces') }}
      </NButton>
    </template>

    <div class="flex flex-wrap items-center gap-x-24px gap-y-4px text-13px">
      <span>
        <span class="text-[var(--n-text-color-3)]">
          {{ $t('page.aiplatform.providerAccount.balance.settings.currentEmail') }}：
        </span>
        <span class="balance-settings-email font-mono">
          {{
            settings
              ? (settings.recipientEmail ?? $t('page.aiplatform.providerAccount.balance.settings.notConfigured'))
              : '—'
          }}
        </span>
      </span>
      <span>
        <span class="text-[var(--n-text-color-3)]">
          {{ $t('page.aiplatform.providerAccount.balance.settings.operator') }}：
        </span>
        <span class="balance-settings-operator">{{ settings?.operatorName ?? '—' }}</span>
      </span>
      <span>
        <span class="text-[var(--n-text-color-3)]">
          {{ $t('page.aiplatform.providerAccount.balance.settings.updatedAt') }}：
        </span>
        <span class="balance-settings-updated font-mono">
          {{ settings?.updatedAt ? formatDateTime(settings.updatedAt) : '—' }}
        </span>
      </span>
    </div>

    <!-- 写口按 balance-alert-settings 码门控（无码仅读回显） -->
    <div v-if="hasAuth(providerAccountBalanceAuth.alertSettings)" class="mt-12px flex flex-wrap items-center gap-8px">
      <NInput
        v-model:value="recipientEmailInput"
        :placeholder="$t('page.aiplatform.providerAccount.balance.settings.placeholder')"
        class="max-w-360px"
      />
      <NButton type="primary" size="small" :loading="saving" @click="saveSettings">
        {{ $t('page.aiplatform.providerAccount.balance.settings.save') }}
      </NButton>
      <NButton size="small" :loading="saving" @click="clearSettings">
        {{ $t('page.aiplatform.providerAccount.balance.settings.clear') }}
      </NButton>
      <span class="text-12px text-gray-400">{{ $t('page.aiplatform.providerAccount.balance.settings.tip') }}</span>
    </div>
  </NCard>
</template>
