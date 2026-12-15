<script setup lang="tsx">
/**
 * 能力配置卡（#125）——单能力卡（标题直读 displayName、capabilityKey mono）＋候选队列表：
 * priority 升序（首位标「首选」）、账号键／归一供应商／接入地址／掩码 key（null＝「—」）／启停／
 * 写者（null＝「-」）／更新时间；停用行如实呈现；空队列呈现空态。
 * 读入口「刷新队列」「编排留痕」不逐码门控（页面已挂 capability-config:read）；
 * 三写钮按 create／update／delete 各自门控。
 */
import { computed } from 'vue';
import { NButton, NCard, NDataTable, NTag } from 'naive-ui';
import type { DataTableColumn } from 'naive-ui';
import { capabilityConfigWriteAuth } from '@/constants/aiplatform';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';

defineOptions({ name: 'CapabilityConfigCard' });

const props = defineProps<{
  config: Api.Aiplatform.CapabilityConfig;
}>();

const emit = defineEmits<{
  refresh: [config: Api.Aiplatform.CapabilityConfig];
  traces: [config: Api.Aiplatform.CapabilityConfig];
  create: [config: Api.Aiplatform.CapabilityConfig];
  edit: [config: Api.Aiplatform.CapabilityConfig, row: Api.Aiplatform.CapabilityCandidate];
  remove: [config: Api.Aiplatform.CapabilityConfig, row: Api.Aiplatform.CapabilityCandidate];
}>();

const { hasAuth } = useAuth();

/** 队列表 row-key（providerKey 队列内唯一）。 */
function rowKey(row: Api.Aiplatform.CapabilityCandidate) {
  return row.providerKey;
}

const columns = computed<DataTableColumn<Api.Aiplatform.CapabilityCandidate>[]>(() => [
  {
    key: 'priority',
    title: $t('page.aiplatform.capabilityConfig.columns.priority'),
    align: 'center',
    width: 120,
    render: row => (
      <div class="flex-center gap-6px">
        <span class="capability-priority-value font-mono">{row.priority}</span>
        {row.priority === 1 && (
          <NTag size="small" type="primary">
            {$t('page.aiplatform.capabilityConfig.primaryTag')}
          </NTag>
        )}
      </div>
    )
  },
  {
    key: 'providerKey',
    title: $t('page.aiplatform.capabilityConfig.columns.providerKey'),
    align: 'center',
    width: 140,
    render: row => <span class="font-mono">{row.providerKey}</span>
  },
  {
    key: 'vendor',
    title: $t('page.aiplatform.capabilityConfig.columns.vendor'),
    align: 'center',
    width: 130,
    render: row => <span class="font-mono">{row.vendor}</span>
  },
  {
    key: 'baseUrl',
    title: $t('page.aiplatform.capabilityConfig.columns.baseUrl'),
    align: 'center',
    minWidth: 260,
    ellipsis: { tooltip: true },
    render: row => row.baseUrl
  },
  {
    // 掩码尾 4 位 mono；null＝未配置「—」（读面零明文 key 铁律）
    key: 'apiKeyMasked',
    title: $t('page.aiplatform.capabilityConfig.columns.apiKeyMasked'),
    align: 'center',
    width: 140,
    render: row =>
      row.apiKeyMasked ? (
        <span class="font-mono">{row.apiKeyMasked}</span>
      ) : (
        <span class="text-gray-400">—</span>
      )
  },
  {
    key: 'enabled',
    title: $t('page.aiplatform.capabilityConfig.columns.enabled'),
    align: 'center',
    width: 90,
    render: row => (
      <NTag type={row.enabled ? 'success' : 'default'} size="small">
        {row.enabled
          ? $t('page.aiplatform.capabilityConfig.enabledOn')
          : $t('page.aiplatform.capabilityConfig.enabledOff')}
      </NTag>
    )
  },
  {
    // 种子/迁移写入 null → '-'（供应商账号/候选队列 operator 先例）
    key: 'operator',
    title: $t('page.aiplatform.capabilityConfig.columns.lastWrite'),
    align: 'center',
    width: 120,
    render: row => row.operatorName ?? '-'
  },
  {
    key: 'updatedAt',
    title: $t('page.aiplatform.capabilityConfig.columns.updatedAt'),
    align: 'center',
    width: 170,
    render: row => <span class="font-mono">{formatDateTime(row.updatedAt)}</span>
  },
  {
    key: 'operate',
    title: $t('common.operate'),
    align: 'center',
    width: 130,
    fixed: 'right',
    render: row => (
      <div class="flex-center gap-8px whitespace-nowrap">
        {hasAuth(capabilityConfigWriteAuth.update) && (
          <NButton size="tiny" quaternary type="primary" class="capability-edit" onClick={() => emit('edit', props.config, row)}>
            {$t('page.aiplatform.capabilityConfig.edit')}
          </NButton>
        )}
        {hasAuth(capabilityConfigWriteAuth.delete) && (
          <NButton size="tiny" quaternary type="error" class="capability-delete" onClick={() => emit('remove', props.config, row)}>
            {$t('page.aiplatform.capabilityConfig.remove')}
          </NButton>
        )}
      </div>
    )
  }
]);
</script>

<template>
  <div class="capability-card" :data-capability-key="config.capabilityKey">
    <NCard :title="config.displayName" :bordered="false" size="small" class="card-wrapper">
      <template #header-extra>
        <div class="flex items-center gap-8px">
          <!-- 刷新队列（读动作：回执整队列替换本地队列） -->
          <NButton size="small" class="capability-refresh" @click="emit('refresh', config)">
            {{ $t('page.aiplatform.capabilityConfig.refresh') }}
          </NButton>
          <!-- 编排留痕（读动作：抽屉时间倒序、按变化项过滤） -->
          <NButton size="small" class="capability-traces" @click="emit('traces', config)">
            {{ $t('page.aiplatform.capabilityConfig.traces') }}
          </NButton>
          <!-- 新增候选（create 码门控） -->
          <NButton
            v-if="hasAuth(capabilityConfigWriteAuth.create)"
            type="primary"
            size="small"
            class="capability-create"
            @click="emit('create', config)"
          >
            {{ $t('page.aiplatform.capabilityConfig.create') }}
          </NButton>
        </div>
      </template>

      <div class="mb-8px flex flex-wrap items-center gap-12px text-12px text-gray-400">
        <span class="capability-key font-mono">{{ config.capabilityKey }}</span>
        <span class="capability-queue-hint">{{ $t('page.aiplatform.capabilityConfig.queueHint') }}</span>
      </div>

      <div
        v-if="!config.candidates.length"
        class="capability-empty flex-center min-h-100px text-14px text-gray-400"
      >
        {{ $t('page.aiplatform.capabilityConfig.empty') }}
      </div>
      <NDataTable
        v-else
        :columns="columns"
        :data="config.candidates"
        size="small"
        :scroll-x="1220"
        :row-key="rowKey"
      />
    </NCard>
  </div>
</template>
