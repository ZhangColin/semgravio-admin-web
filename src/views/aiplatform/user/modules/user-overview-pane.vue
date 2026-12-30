<script setup lang="ts">
/**
 * 用户详情「概览」页签（#137）——列表字段全量＋活跃／归档项目数＋登录标识与方式
 * （providerName 直读，缺省按码兜底 1=OIDC 2=EMAIL 3=PHONE）。
 */
import { NTag } from 'naive-ui';
import { loginProviderFallbackLabel } from '@/constants/aiplatform';
import { $t } from '@/locales';
import { formatCount, formatDateTime, formatMoney } from '@/utils/common';

defineOptions({ name: 'UserOverviewPane' });

const props = defineProps<{
  user: Api.Aiplatform.UserDetail;
}>();

function providerLabel(item: Api.Aiplatform.LoginIdentifier): string {
  if (item.providerName) return item.providerName;
  const key = loginProviderFallbackLabel[item.provider];
  return key ? $t(key) : String(item.provider);
}
</script>

<template>
  <div class="user-overview desc-table">
    <div class="desc-row">
      <div class="desc-label">{{ $t('page.aiplatform.user.accountId') }}</div>
      <div class="desc-value">
        <span class="user-overview-account-id font-mono text-14px">{{ props.user.accountId }}</span>
      </div>
    </div>
    <div class="desc-row">
      <div class="desc-label">{{ $t('page.aiplatform.user.displayName') }}</div>
      <div class="desc-value">
        <span class="user-overview-display-name text-14px">{{ props.user.displayName }}</span>
      </div>
    </div>
    <div class="desc-row">
      <div class="desc-label">{{ $t('page.aiplatform.user.loginIdentifiers') }}</div>
      <div class="desc-value">
        <div v-if="(props.user.loginIdentifiers ?? []).length" class="user-overview-identifiers flex-col gap-6px">
          <div
            v-for="(item, idx) in props.user.loginIdentifiers ?? []"
            :key="`${item.provider}-${idx}`"
            class="flex flex-wrap items-center gap-8px"
          >
            <NTag type="info" size="small" :bordered="false">{{ providerLabel(item) }}</NTag>
            <span class="font-mono text-13px">{{ item.identifier }}</span>
          </div>
        </div>
        <span v-else class="text-14px text-#999">—</span>
      </div>
    </div>
    <div class="desc-row">
      <div class="desc-label">{{ $t('page.aiplatform.user.language') }}</div>
      <div class="desc-value">
        <span class="text-14px">{{ props.user.language ?? '—' }}</span>
      </div>
    </div>
    <div class="desc-row">
      <div class="desc-label">{{ $t('page.aiplatform.user.createdAt') }}</div>
      <div class="desc-value">
        <span class="text-14px">{{ formatDateTime(props.user.createdAt) }}</span>
      </div>
    </div>
    <div class="desc-row">
      <div class="desc-label">{{ $t('page.aiplatform.user.balance') }}</div>
      <div class="desc-value">
        <span class="user-overview-balance font-mono text-14px">{{ formatMoney(props.user.balance) }}</span>
      </div>
    </div>
    <div class="desc-row">
      <div class="desc-label">{{ $t('page.aiplatform.user.projectCount') }}</div>
      <div class="desc-value">
        <span class="font-mono text-14px">{{ formatCount(props.user.projectCount) }}</span>
      </div>
    </div>
    <div class="desc-row">
      <div class="desc-label">{{ $t('page.aiplatform.user.activeProjectCount') }}</div>
      <div class="desc-value">
        <span class="user-overview-active-projects font-mono text-14px">{{ formatCount(props.user.activeProjectCount) }}</span>
      </div>
    </div>
    <div class="desc-row">
      <div class="desc-label">{{ $t('page.aiplatform.user.archivedProjectCount') }}</div>
      <div class="desc-value">
        <span class="user-overview-archived-projects font-mono text-14px">{{ formatCount(props.user.archivedProjectCount) }}</span>
      </div>
    </div>
  </div>
</template>
