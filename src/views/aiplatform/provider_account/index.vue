<script setup lang="tsx">
/**
 * AI 平台供应商账号页（#88 初建；#119 增量——供应商账号行 8 件增 vendor、留痕 12 件含 old/newVendor、
 * 远端清单 trackedConfigKeys/staleConfigs/configKey、4072 新文案透传；#123 全链改名；#124 余额提醒——
 * 顶部告警条＋六操作＋账号行 8 余额字段）——供应商账号维护工作台。
 *
 * 列表 NDataTable **无分页**（有界目录全量直灌，技能页先例）——providerKey(mono)/vendor(mono)/
 * baseUrl/apiKeyMasked（掩码尾 4 位；null＝未配置「—」——读面零明文 key，铁律）/enabled tag/
 * 最近写者＋余额六列（查询能力/余额金额与币种/可用性/阈值/低余额·标红/查询时间——空值不伪装：
 * 未查询、不可查、可用性 null 显「—」，low/red 以后端布尔为准不自算）。供应商账号 CRUD（创建
 * modal＝5 件、apiKey 明文唯一写口、vendor 缺省＝providerKey 同值；更新 modal＝4 件、vendor/apiKey
 * 留空保持现值）＋远端清单拉取对照（勾选入库＝drawer 内嵌轻量表单，复用模型配置创建写口）＋
 * 变更留痕（12 件时间倒序、apiKey 快照恒掩码、per-trace 回滚＝打开预填表单非直接 PUT）。写回执
 * 不消费——toast＋刷新；错误信封透传不判码。
 *
 * 余额提醒（#124）：页面加载与清单并行读告警与收件邮箱设置；告警读面失败条隐藏不伪造数据；
 * 「立即查询余额」（balance-refresh 码）回执整列表替换并重读告警；行内「设阈值」（balance-threshold
 * 码）弹窗预填提交 {threshold}，回执刷新该行并重读告警；收件邮箱设置（balance-alert-settings 码）
 * 保存/清空提交 {recipientEmail}，回执刷新设置区并重读告警；设置留痕抽屉 id 按数字呈现。
 */
import { onMounted, ref } from 'vue';
import { NButton, NDropdown, NTag } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import { providerAccountBalanceAuth, providerAccountWriteAuth } from '@/constants/aiplatform';
import {
  fetchDeleteAiplatformProviderAccount,
  fetchGetAiplatformProviderAccountBalanceAlerts,
  fetchGetAiplatformProviderAccountList,
  fetchRefreshAiplatformProviderAccountBalances
} from '@/service/api';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useNaiveTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import BalanceAlertBar from './modules/balance-alert-bar.vue';
import BalanceAlertSettingsCard from './modules/balance-alert-settings-card.vue';
import BalanceAlertTracesDrawer from './modules/balance-alert-traces-drawer.vue';
import { formatAmount, formatBalanceAmount } from './modules/balance-format';
import BalanceThresholdModal from './modules/balance-threshold-modal.vue';
import ProviderAccountFormModal from './modules/provider-account-form-modal.vue';
import type { ProviderAccountFormTarget } from './modules/provider-account-form-modal.vue';
import RemoteCatalogDrawer from './modules/remote-catalog-drawer.vue';
import ProviderAccountTracesDrawer from './modules/provider-account-traces-drawer.vue';

defineOptions({ name: 'AiplatformProviderAccount' });

const appStore = useAppStore();
const { hasAuth } = useAuth();

/** 清单无分页（有界目录）——useNaiveTable 非分页形：全量数组直灌，flex-height + sm:h-full。 */
const { columns, columnChecks, data, getData, loading, scrollX } = useNaiveTable({
  api: () => fetchGetAiplatformProviderAccountList(),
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
      width: 230,
      fixed: 'right',
      render: row => {
        const opts = rowOptions();
        return (
          <div class="flex-center gap-8px whitespace-nowrap">
            {/* 拉取清单＝行动作（POST 真拉无缓存；读动作不逐码门控——页面已挂 read） */}
            <NButton type="primary" ghost size="small" onClick={() => openCatalog(row)}>
              {$t('page.aiplatform.providerAccount.pull')}
            </NButton>
            {opts.length > 0 && (
              <NDropdown trigger="click" options={opts} onSelect={key => onRowAction(row, key as RowAction)}>
                <NButton size="small">{$t('page.aiplatform.providerAccount.more')}</NButton>
              </NDropdown>
            )}
          </div>
        );
      }
    }
  ]
});

/* ---- 创建/更新共用弹窗（apiKey 全量明文＝写面唯一明文口；回滚入口传留痕旧值预填） ---- */
const formModalVisible = ref(false);
const formMode = ref<'create' | 'update'>('create');
const formTarget = ref<ProviderAccountFormTarget | null>(null);

function openCreate() {
  formMode.value = 'create';
  formTarget.value = null;
  formModalVisible.value = true;
}

function openUpdate(
  row: Api.Aiplatform.ProviderAccount,
  prefill?: { vendor?: string | null; baseUrl: string; enabled: boolean }
) {
  formMode.value = 'update';
  // 编辑：vendor 留空＝保持现值（placeholder 明示当前现值）；回滚：带 oldVendor 时预填旧值，V80 前 null 留空保持
  formTarget.value = {
    providerKey: row.providerKey,
    currentVendor: row.vendor,
    vendor: prefill?.vendor ?? '',
    baseUrl: prefill?.baseUrl ?? row.baseUrl,
    enabled: prefill?.enabled ?? row.enabled
  };
  formModalVisible.value = true;
}

/* ---- 远端清单对照抽屉（行动作拉取→对照→勾选入库内嵌收口） ---- */
const catalogVisible = ref(false);
const catalogTarget = ref<Api.Aiplatform.ProviderAccount | null>(null);

function openCatalog(row: Api.Aiplatform.ProviderAccount) {
  catalogTarget.value = row;
  catalogVisible.value = true;
}

/* ---- 变更留痕抽屉（时间倒序、掩码恒显；回滚＝按旧值开更新表单） ---- */
const tracesVisible = ref(false);
const tracesTarget = ref<Api.Aiplatform.ProviderAccount | null>(null);
const tracesDrawerRef = ref<InstanceType<typeof ProviderAccountTracesDrawer> | null>(null);

function openTraces(row: Api.Aiplatform.ProviderAccount) {
  tracesTarget.value = row;
  tracesVisible.value = true;
}

/**
 * 留痕回滚＝打开预填表单（非直接 PUT）：vendor/baseUrl/enabled 按该痕 old* 快照预填、apiKey 恒空
 * （留痕只有掩码，须重输全量——表单 placeholder 明示）；提交即一次新变更、将留新痕。
 */
function handleTraceRollback(trace: Api.Aiplatform.ProviderAccountTrace) {
  if (!tracesTarget.value) return;
  const current = data.value.find(r => r.providerKey === tracesTarget.value?.providerKey) ?? tracesTarget.value;
  openUpdate(current, {
    vendor: trace.oldVendor,
    baseUrl: trace.oldBaseUrl ?? current.baseUrl,
    enabled: trace.oldEnabled ?? current.enabled
  });
}

/** 行动作键（两写＋设阈值＋留痕读动作——拉取清单是独立行动作钮）。 */
type RowAction = 'edit' | 'threshold' | 'delete' | 'traces';

/**
 * 行下拉选项矩阵：编辑/设阈值/删除逐码 hasAuth（读写分权）；留痕是读动作不门控——页面已挂
 * provider-account:read（技能页先例）。
 */
function rowOptions(): DropdownOption[] {
  const opts: DropdownOption[] = [];
  if (hasAuth(providerAccountWriteAuth.update)) {
    opts.push({ key: 'edit', label: $t('page.aiplatform.providerAccount.edit') });
  }
  if (hasAuth(providerAccountBalanceAuth.threshold)) {
    opts.push({ key: 'threshold', label: $t('page.aiplatform.providerAccount.balance.setThreshold') });
  }
  if (hasAuth(providerAccountWriteAuth.delete)) {
    opts.push({ key: 'delete', label: $t('page.aiplatform.providerAccount.remove') });
  }
  opts.push({ key: 'traces', label: $t('page.aiplatform.providerAccount.traces') });
  return opts;
}

function onRowAction(row: Api.Aiplatform.ProviderAccount, action: RowAction) {
  if (action === 'edit') openUpdate(row);
  else if (action === 'threshold') openThreshold(row);
  else if (action === 'traces') openTraces(row);
  else handleDelete(row);
}

/**
 * 删除：$dialog.warning 二次确认（键名对账）→ DELETE；被档位引用 409 PRJ_072 走 onError
 * 透传 toast（先解除引用指路在 message 原文），行留列不吞；删成 toast＋刷新（DELETE 回执
 * data＝null，信封即回执）。删除痕 new 全 null、留痕 append-only 跨行存活。
 */
function handleDelete(row: Api.Aiplatform.ProviderAccount) {
  window.$dialog?.warning({
    title: $t('page.aiplatform.providerAccount.confirm.delete'),
    content: $t('page.aiplatform.providerAccount.confirm.deleteTip', { providerKey: row.providerKey }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error } = await fetchDeleteAiplatformProviderAccount(row.providerKey);
      if (!error) {
        window.$message?.success($t('page.aiplatform.providerAccount.success.delete'));
        getData();
      }
    }
  });
}

/** 写成功统一收口：toast（回执掩码行不消费）＋清单刷新；留痕抽屉开着则同步回读（modal 叠 drawer）。 */
function handleFormSuccess(mode: 'create' | 'update') {
  window.$message?.success($t(`page.aiplatform.providerAccount.success.${mode}`));
  getData();
  if (tracesVisible.value) {
    tracesDrawerRef.value?.reload();
  }
}

/* ---- 余额告警条（#124）：读面失败置 null（条隐藏、不伪造数据）；任何余额操作成功均重读告警 ---- */
const balanceAlerts = ref<Api.Aiplatform.ProviderAccountBalanceAlerts | null>(null);

async function loadBalanceAlerts() {
  const { data: receipt, error } = await fetchGetAiplatformProviderAccountBalanceAlerts();
  if (error) {
    balanceAlerts.value = null;
    return;
  }
  balanceAlerts.value = receipt;
}

/* ---- 立即查询余额（balance-refresh 码门控）：回执整列表替换清单并重读告警（不另发清单 GET） ---- */
const refreshingBalances = ref(false);

async function handleRefreshBalances() {
  if (refreshingBalances.value) return;
  refreshingBalances.value = true;
  const { data: receipt, error } = await fetchRefreshAiplatformProviderAccountBalances();
  refreshingBalances.value = false;
  if (!error && receipt) {
    data.value = receipt;
    window.$message?.success($t('page.aiplatform.providerAccount.balance.toolbar.refreshSuccess'));
    loadBalanceAlerts();
  }
}

/* ---- 设置留痕抽屉 ---- */
const balanceTracesVisible = ref(false);
const balanceTracesDrawerRef = ref<InstanceType<typeof BalanceAlertTracesDrawer> | null>(null);

function openBalanceTraces() {
  balanceTracesVisible.value = true;
}

/** 收件邮箱设置保存/清空成功：重读告警条；留痕抽屉开着则同步回读。 */
function handleBalanceSettingsUpdated() {
  loadBalanceAlerts();
  if (balanceTracesVisible.value) {
    balanceTracesDrawerRef.value?.reload();
  }
}

/* ---- 设阈值（balance-threshold 码门控；回执刷新该行并重读告警） ---- */
const thresholdModalVisible = ref(false);
const thresholdTarget = ref<Api.Aiplatform.ProviderAccount | null>(null);

function openThreshold(row: Api.Aiplatform.ProviderAccount) {
  thresholdTarget.value = row;
  thresholdModalVisible.value = true;
}

function handleThresholdSuccess(receipt: Api.Aiplatform.ProviderAccount) {
  data.value = data.value.map(row => (row.providerKey === receipt.providerKey ? receipt : row));
  window.$message?.success($t('page.aiplatform.providerAccount.balance.thresholdModal.success'));
  loadBalanceAlerts();
  if (balanceTracesVisible.value) {
    balanceTracesDrawerRef.value?.reload();
  }
}

onMounted(() => {
  loadBalanceAlerts();
});
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <!-- 顶部余额告警条（仅存在告警项时渲染；无告警/读失败不显示） -->
    <BalanceAlertBar :alerts="balanceAlerts" />

    <!-- 余额告警收件邮箱设置区（读回显；输入与保存/清空按 balance-alert-settings 码门控） -->
    <BalanceAlertSettingsCard @updated="handleBalanceSettingsUpdated" @open-traces="openBalanceTraces" />

    <NCard :title="$t('page.aiplatform.providerAccount.title')" :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
      <template #header-extra>
        <div class="flex items-center gap-8px">
          <!-- 立即查询余额（balance-refresh 码门控；回执整列表替换＋重读告警） -->
          <NButton
            v-if="hasAuth(providerAccountBalanceAuth.refresh)"
            size="small"
            :loading="refreshingBalances"
            @click="handleRefreshBalances"
          >
            {{ $t('page.aiplatform.providerAccount.balance.toolbar.refresh') }}
          </NButton>
          <!-- 创建入口（hasAuth create 门控；技能页安装钮先例） -->
          <NButton v-if="hasAuth(providerAccountWriteAuth.create)" type="primary" size="small" @click="openCreate">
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
      />
    </NCard>

    <!-- 创建/更新共用弹窗（apiKey 明文唯一写口；更新/回滚按 target 预填） -->
    <ProviderAccountFormModal v-model:visible="formModalVisible" :mode="formMode" :target="formTarget" @success="handleFormSuccess" />

    <!-- 远端清单对照抽屉（每次真拉无缓存；勾选入库＝内嵌轻量表单） -->
    <RemoteCatalogDrawer v-model:visible="catalogVisible" :provider="catalogTarget" />

    <!-- 变更留痕抽屉（时间倒序、apiKey 快照恒掩码；回滚 emit 回本页开预填表单） -->
    <ProviderAccountTracesDrawer
      ref="tracesDrawerRef"
      v-model:visible="tracesVisible"
      :provider="tracesTarget"
      @rollback="handleTraceRollback"
    />

    <!-- 余额告警设置变更留痕抽屉（append-only 最近先；id 按数字呈现） -->
    <BalanceAlertTracesDrawer ref="balanceTracesDrawerRef" v-model:visible="balanceTracesVisible" />

    <!-- 设阈值弹窗（预填当前阈值；回执刷新该行＋重读告警；失败留窗透传） -->
    <BalanceThresholdModal
      v-model:visible="thresholdModalVisible"
      :provider="thresholdTarget"
      @success="handleThresholdSuccess"
    />
  </div>
</template>
