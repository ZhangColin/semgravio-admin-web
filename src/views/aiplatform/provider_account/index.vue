<script setup lang="tsx">
/**
 * AI 平台供应商账号页（#88 初建；#119 增量；#123 全链改名；#124 余额提醒；#145 详情独立页）。
 *
 * 列表 NDataTable **无分页**（有界目录全量直灌，技能页先例）——providerKey(mono)/vendor(mono)/
 * baseUrl/apiKeyMasked（掩码尾 4 位；null＝未配置「—」——读面零明文 key，铁律）/enabled tag/
 * 最近写者＋余额六列（查询能力/余额金额与币种/可用性/阈值/低余额·标红/查询时间——空值不伪装：
 * 未查询、不可查、可用性 null 显「—」，low/red 以后端布尔为准不自算）。列表行点击（或「详情」钮）
 * 进入独立详情页 `/aiplatform/provider/account/:providerKey`——账号资料、余额字段、提醒（刷新／阈值／
 * 收件邮箱设置与留痕）、远端模型清单、变更留痕、编辑／删除全部收口在详情页。
 *
 * 本页保留创建入口（创建 modal＝5 件、apiKey 明文唯一写口、vendor 缺省＝providerKey 同值——写口挂
 * `provider-account:write`）。读码 `provider-account:read` 门控（无码不发请求、呈现 403 无权提示）。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NResult, NTag } from 'naive-ui';
import { PROVIDER_ACCOUNT_READ_AUTH, providerAccountWriteAuth } from '@/constants/aiplatform';
import { fetchGetAiplatformProviderAccountList } from '@/service/api';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useNaiveTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import { formatAmount, formatBalanceAmount } from './modules/balance-format';
import ProviderAccountFormModal from './modules/provider-account-form-modal.vue';

defineOptions({ name: 'AiplatformProviderAccount' });

const router = useRouter();
const appStore = useAppStore();
const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(PROVIDER_ACCOUNT_READ_AUTH));

/** 清单无分页（有界目录）——useNaiveTable 非分页形：全量数组直灌，flex-height + sm:h-full。 */
const { columns, columnChecks, data, getData, loading, scrollX } = useNaiveTable({
  api: () => fetchGetAiplatformProviderAccountList(),
  immediate: canRead.value,
  transform: response => (response.error ? [] : response.data),
  columns: () => [
    {
      key: 'providerKey',
      title: $t('page.aiplatform.providerAccount.providerKey'),
      align: 'center',
      width: 140,
      render: row => <span class="font-mono">{row.providerKey}</span>
    },
    {
      // 归一供应商（计量按模型统计与单价/峰谷匹配的维度腿；同供应商多账号同填，≠providerKey）
      key: 'vendor',
      title: $t('page.aiplatform.providerAccount.vendor'),
      align: 'center',
      width: 130,
      render: row => <span class="font-mono">{row.vendor}</span>
    },
    {
      key: 'baseUrl',
      title: $t('page.aiplatform.providerAccount.baseUrl'),
      align: 'center',
      minWidth: 260,
      ellipsis: { tooltip: true },
      render: row => row.baseUrl
    },
    {
      // 掩码尾 4 位 mono；null＝未配置「—」（写面唯一明文口在创建/更新表单——读面零明文铁律）
      key: 'apiKeyMasked',
      title: $t('page.aiplatform.providerAccount.apiKeyMasked'),
      align: 'center',
      width: 140,
      render: row => (row.apiKeyMasked ? <span class="font-mono">{row.apiKeyMasked}</span> : <span class="text-gray-400">—</span>)
    },
    {
      key: 'enabled',
      title: $t('page.aiplatform.providerAccount.enabled'),
      align: 'center',
      width: 90,
      render: row => (
        <NTag type={row.enabled ? 'success' : 'default'} size="small">
          {row.enabled ? $t('page.aiplatform.providerAccount.enabledOn') : $t('page.aiplatform.providerAccount.enabledOff')}
        </NTag>
      )
    },
    {
      // 种子/迁移写入 null → '-'（技能/单价表 operator 先例）
      key: 'operator',
      title: $t('page.aiplatform.providerAccount.lastWrite'),
      align: 'center',
      width: 120,
      render: row => row.operatorName ?? '-'
    },
    {
      // 余额查询能力（#124）：balanceQueryable 原生 boolean——false 显「不可查」
      key: 'balanceQueryable',
      title: $t('page.aiplatform.providerAccount.balance.columns.queryable'),
      align: 'center',
      width: 100,
      render: row => (
        <NTag type={row.balanceQueryable ? 'info' : 'default'} size="small">
          {row.balanceQueryable
            ? $t('page.aiplatform.providerAccount.balance.columns.queryableOn')
            : $t('page.aiplatform.providerAccount.balance.columns.queryableOff')}
        </NTag>
      )
    },
    {
      // 余额金额＋币种：不可查优先判 → amount null 显「未查询」（绝不显 0）→ 金额＋币种
      key: 'balanceAmount',
      title: $t('page.aiplatform.providerAccount.balance.columns.amount'),
      align: 'center',
      width: 130,
      render: row => {
        if (!row.balanceQueryable) {
          return <span class="text-gray-400">{$t('page.aiplatform.providerAccount.balance.columns.notQueryable')}</span>;
        }
        if (row.balanceAmount === null) {
          return <span class="text-gray-400">{$t('page.aiplatform.providerAccount.balance.columns.unqueried')}</span>;
        }
        return <span class="font-mono">{formatBalanceAmount(row.balanceAmount, row.balanceCurrency)}</span>;
      }
    },
    {
      // 可用性：null＝尚未查询显「—」（不伪装 false）；boolean 如实显可用/不可用
      key: 'balanceAvailable',
      title: $t('page.aiplatform.providerAccount.balance.columns.available'),
      align: 'center',
      width: 90,
      render: row =>
        row.balanceAvailable === null ? (
          <span class="text-gray-400">—</span>
        ) : (
          <span>
            {row.balanceAvailable
              ? $t('page.aiplatform.providerAccount.balance.columns.availableOn')
              : $t('page.aiplatform.providerAccount.balance.columns.availableOff')}
          </span>
        )
    },
    {
      key: 'balanceThreshold',
      title: $t('page.aiplatform.providerAccount.balance.columns.threshold'),
      align: 'center',
      width: 120,
      render: row => (
        <span class="font-mono">
          {formatAmount(row.balanceThreshold)} {$t('page.aiplatform.providerAccount.balance.columns.yuan')}
        </span>
      )
    },
    {
      // 状态标签以后端 balanceLow/balanceRed 布尔为准（前端不自算）；均 false 显「—」
      key: 'balanceStatus',
      title: $t('page.aiplatform.providerAccount.balance.columns.status'),
      align: 'center',
      width: 130,
      render: row =>
        !row.balanceLow && !row.balanceRed ? (
          <span class="text-gray-400">—</span>
        ) : (
          <div class="flex-center gap-4px">
            {row.balanceLow && (
              <NTag type="warning" size="small">
                {$t('page.aiplatform.providerAccount.balance.columns.low')}
              </NTag>
            )}
            {row.balanceRed && (
              <NTag type="error" size="small">
                {$t('page.aiplatform.providerAccount.balance.columns.red')}
              </NTag>
            )}
          </div>
        )
    },
    {
      key: 'balanceCheckedAt',
      title: $t('page.aiplatform.providerAccount.balance.columns.checkedAt'),
      align: 'center',
      width: 160,
      render: row => (
        <span class="font-mono">{row.balanceCheckedAt ? formatDateTime(row.balanceCheckedAt) : '—'}</span>
      )
    },
    {
      key: 'operate',
      title: $t('common.operate'),
      align: 'center',
      width: 110,
      fixed: 'right',
      render: row => (
        <NButton type="primary" ghost size="small" class="provider-detail-btn" onClick={() => openDetail(row)}>
          {$t('page.aiplatform.providerAccount.detail')}
        </NButton>
      )
    }
  ]
});

/** 行点击进入详情页（按钮点击不触发——行内操作钮优先）。 */
function rowProps(row: Api.Aiplatform.ProviderAccount) {
  return {
    style: 'cursor: pointer',
    onClick: (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, a')) return;
      openDetail(row);
    }
  };
}

function openDetail(row: Api.Aiplatform.ProviderAccount) {
  router.push(`/aiplatform/provider/account/${encodeURIComponent(row.providerKey)}`);
}

/* ---- 创建弹窗（5 件；apiKey 全量明文＝写面唯一明文口；回执掩码行不消费） ---- */
const createModalVisible = ref(false);

function handleCreateSuccess(_mode: 'create' | 'update') {
  window.$message?.success($t('page.aiplatform.providerAccount.success.create'));
  getData();
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper provider-list-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.providerAccount.noPermission')" />
    </NCard>

    <template v-else>
      <NCard :title="$t('page.aiplatform.providerAccount.title')" :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
        <template #header-extra>
          <div class="flex items-center gap-8px">
            <!-- 创建入口（hasAuth create 门控；技能页安装钮先例） -->
            <NButton v-if="hasAuth(providerAccountWriteAuth.create)" type="primary" size="small" @click="createModalVisible = true">
              {{ $t('page.aiplatform.providerAccount.create') }}
            </NButton>
            <TableHeaderOperation
              v-model:columns="columnChecks"
              :hide-add="true"
              :hide-delete="true"
              :loading="loading"
              @refresh="getData"
            />
          </div>
        </template>
        <NDataTable
          :columns="columns"
          :data="data"
          size="small"
          :flex-height="!appStore.isMobile"
          class="sm:h-full"
          :scroll-x="scrollX"
          :loading="loading"
          :row-props="rowProps"
        />
      </NCard>

      <!-- 创建弹窗（apiKey 明文唯一写口） -->
      <ProviderAccountFormModal
        v-model:visible="createModalVisible"
        mode="create"
        :target="null"
        @success="handleCreateSuccess"
      />
    </template>
  </div>
</template>
