<script setup lang="tsx">
/**
 * 能力配置候选队列面板（#125；#146 移入详情页「候选队列」签）。
 *
 * 候选队列（priority 升序、首位标「首选」、含停用行）：账号键／归一供应商／接入地址／掩码 key
 * （null＝「—」）／启停／写者／更新时间；增缺省追加队尾且启用、改缺省保持现值/原地、删允许删空。
 * 增/改/删/刷新读回执同形＝整队列——直接替换本地队列（emit 回父页）。三写钮按
 * capability-config:write 门控；刷新与队列读复用 capability-config:read（详情页已挂）。
 */
import { computed, ref } from 'vue';
import { NButton, NDataTable, NTag } from 'naive-ui';
import type { DataTableColumn } from 'naive-ui';
import { capabilityConfigWriteAuth } from '@/constants/aiplatform';
import {
  fetchDeleteAiplatformCapabilityCandidate,
  fetchGetAiplatformCapabilityCandidates
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import CandidateFormModal from './candidate-form-modal.vue';

defineOptions({ name: 'CapabilityCandidatesPanel' });

const props = defineProps<{
  /** 当前能力配置（capabilityKey 寻址＋内嵌队列现值）。 */
  capability: Api.Aiplatform.CapabilityConfig;
}>();

const emit = defineEmits<{
  /** 队列整包更新（刷新／增／改／删回执＝整队列）。 */
  queueUpdated: [queue: Api.Aiplatform.CapabilityCandidate[]];
}>();

const { hasAuth } = useAuth();

/** 队列表 row-key（providerKey 队列内唯一）。 */
function rowKey(row: Api.Aiplatform.CapabilityCandidate) {
  return row.providerKey;
}

/* ---- 刷新队列读（GET /{capabilityKey}/candidates）——回执整队列替换 ---- */
const refreshing = ref(false);

async function handleRefresh() {
  refreshing.value = true;
  const { data, error } = await fetchGetAiplatformCapabilityCandidates(props.capability.capabilityKey);
  refreshing.value = false;
  if (!error && data) {
    emit('queueUpdated', data);
    window.$message?.success($t('page.aiplatform.capabilityConfig.refreshSuccess'));
  }
}

/* ---- 新增/编辑共用弹窗（写成功由弹窗 emit 回执整队列） ---- */
const formVisible = ref(false);
const formMode = ref<'create' | 'update'>('create');
const formTarget = ref<Api.Aiplatform.CapabilityCandidate | null>(null);

function openCreate() {
  formMode.value = 'create';
  formTarget.value = null;
  formVisible.value = true;
}

function openEdit(row: Api.Aiplatform.CapabilityCandidate) {
  formMode.value = 'update';
  formTarget.value = row;
  formVisible.value = true;
}

/** 写成功统一收口：toast＋回执整队列替换。 */
function handleFormSuccess(receipt: Api.Aiplatform.CapabilityCandidate[], mode: 'create' | 'update') {
  window.$message?.success($t(`page.aiplatform.capabilityConfig.success.${mode}`));
  emit('queueUpdated', receipt);
}

/**
 * 删除：$dialog.warning 二次确认 → DELETE 挂 priority 路径段；允许删空（回执空队列呈现空态）。
 * 错误（404 PRJ_097 等）由 onError 统一透传 toast，行留列不吞。
 */
function handleRemove(row: Api.Aiplatform.CapabilityCandidate) {
  const capabilityKey = props.capability.capabilityKey;
  window.$dialog?.warning({
    title: $t('page.aiplatform.capabilityConfig.confirm.delete'),
    content: $t('page.aiplatform.capabilityConfig.confirm.deleteTip', {
      displayName: props.capability.displayName,
      providerKey: row.providerKey,
      priority: row.priority
    }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { data, error } = await fetchDeleteAiplatformCapabilityCandidate(capabilityKey, row.priority);
      if (!error) {
        window.$message?.success($t('page.aiplatform.capabilityConfig.success.delete'));
        emit('queueUpdated', data ?? []);
      }
    }
  });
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
          <NButton size="tiny" quaternary type="primary" class="capability-edit" onClick={() => openEdit(row)}>
            {$t('page.aiplatform.capabilityConfig.edit')}
          </NButton>
        )}
        {hasAuth(capabilityConfigWriteAuth.delete) && (
          <NButton size="tiny" quaternary type="error" class="capability-delete" onClick={() => handleRemove(row)}>
            {$t('page.aiplatform.capabilityConfig.remove')}
          </NButton>
        )}
      </div>
    )
  }
]);
</script>

<template>
  <div class="capability-candidates-panel flex-col-stretch gap-12px">
    <div class="flex flex-wrap items-center justify-between gap-8px">
      <span class="capability-queue-hint text-12px text-gray-400">
        {{ $t('page.aiplatform.capabilityConfig.queueHint') }}
      </span>
      <div class="flex items-center gap-8px">
        <!-- 刷新队列（读动作：回执整队列替换本地队列） -->
        <NButton size="small" class="capability-refresh" :loading="refreshing" @click="handleRefresh">
          {{ $t('page.aiplatform.capabilityConfig.refresh') }}
        </NButton>
        <!-- 新增候选（create 码门控） -->
        <NButton
          v-if="hasAuth(capabilityConfigWriteAuth.create)"
          type="primary"
          size="small"
          class="capability-create"
          @click="openCreate"
        >
          {{ $t('page.aiplatform.capabilityConfig.create') }}
        </NButton>
      </div>
    </div>

    <div v-if="!capability.candidates.length" class="capability-empty flex-center min-h-100px text-14px text-gray-400">
      {{ $t('page.aiplatform.capabilityConfig.empty') }}
    </div>
    <NDataTable
      v-else
      :columns="columns"
      :data="capability.candidates"
      size="small"
      :scroll-x="1220"
      :row-key="rowKey"
    />

    <!-- 新增/编辑候选弹窗（回执整队列替换；失败留窗可重试） -->
    <CandidateFormModal
      v-model:visible="formVisible"
      :mode="formMode"
      :capability="capability"
      :target="formTarget"
      @success="handleFormSuccess"
    />
  </div>
</template>
