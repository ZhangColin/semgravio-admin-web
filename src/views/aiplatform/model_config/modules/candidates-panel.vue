<script setup lang="tsx">
/**
 * 模型配置候选队列面板（#111／BFF #139；#146 移入详情页「候选队列」签）。
 *
 * 候选＝供应商账号×实际模型名（队列内唯一 409 PRJ_091）；priority 升序＝队列序（主备＝
 * 前两名；配置行现列恒＝队列头）；行级 enabled（false＝读面剔除不参队，清单含停用行如实呈现）。
 * 增/改/删回执同形＝整队列——写成功直接以回执替换本地队列（不回读清单）。增缺省＝追加队尾、
 * 改缺省＝原地不动；寻址＝队列序（PUT/DELETE 挂 priority 路径段）。最后一个候选不可删
 * （409 PRJ_092 透传——前端不预判，整队下线走配置停用）。写钮按 candidate:* 三码门控
 * （#135 收拢至 model-config:write），读复用 model-config:read（详情页已挂）。
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { NButton, NDataTable, NForm, NFormItem, NInput, NInputNumber, NModal, NSpin, NSwitch, NTag } from 'naive-ui';
import type { DataTableColumn } from 'naive-ui';
import { candidateWriteAuth } from '@/constants/aiplatform';
import {
  fetchCreateAiplatformModelConfigCandidate,
  fetchDeleteAiplatformModelConfigCandidate,
  fetchGetAiplatformModelConfigCandidates,
  fetchUpdateAiplatformModelConfigCandidate
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';

defineOptions({ name: 'ModelConfigCandidatesPanel' });

const props = defineProps<{
  /** 主体配置（configKey 寻址——候选是其子资源）。 */
  config: Api.Aiplatform.ModelConfig;
}>();

const { hasAuth } = useAuth();

const loading = ref(false);
const candidates = ref<Api.Aiplatform.ModelConfigCandidate[]>([]);

async function load() {
  loading.value = true;
  const { data, error } = await fetchGetAiplatformModelConfigCandidates(props.config.configKey);
  loading.value = false;
  if (!error) candidates.value = data ?? [];
}

/** 写成功统一收口：回执＝整队列直接替换本地队列。 */
function applyQueueReceipt(queue: Api.Aiplatform.ModelConfigCandidate[] | null) {
  candidates.value = queue ?? [];
}

/* ---- 增/改共用弹窗：增缺省＝追加队尾、改缺省＝原地不动（priority 留空语义两态随注） ---- */
const formVisible = ref(false);
const formMode = ref<'create' | 'update'>('create');
/** 改寻址队列序（PUT 挂路径段；create 态 null）。 */
const formTarget = ref<number | null>(null);
const submitting = ref(false);

const form = reactive({
  providerKey: '',
  modelName: '',
  priority: null as number | null,
  enabled: true
});

function openCreate() {
  formMode.value = 'create';
  formTarget.value = null;
  form.providerKey = '';
  form.modelName = '';
  form.priority = null;
  form.enabled = true;
  formVisible.value = true;
}

function openUpdate(row: Api.Aiplatform.ModelConfigCandidate) {
  formMode.value = 'update';
  formTarget.value = row.priority;
  form.providerKey = row.providerKey;
  form.modelName = row.modelName;
  // 改缺省＝原地不动——priority 留空（显式填值才是移动排序）
  form.priority = null;
  form.enabled = row.enabled;
  formVisible.value = true;
}

const formValid = computed(() => form.providerKey.trim().length > 0 && form.modelName.trim().length > 0);

async function handleFormConfirm() {
  if (!formValid.value) return false;
  const configKey = props.config.configKey;
  submitting.value = true;
  const { data, error } =
    formMode.value === 'create'
      ? await fetchCreateAiplatformModelConfigCandidate(configKey, {
          providerKey: form.providerKey.trim(),
          modelName: form.modelName.trim(),
          priority: form.priority,
          enabled: form.enabled
        })
      : await fetchUpdateAiplatformModelConfigCandidate(configKey, formTarget.value!, {
          providerKey: form.providerKey.trim(),
          modelName: form.modelName.trim(),
          enabled: form.enabled,
          priority: form.priority
        });
  submitting.value = false;
  if (!error) {
    formVisible.value = false;
    window.$message?.success($t(`page.aiplatform.modelConfig.candidatesDrawer.success.${formMode.value}`));
    applyQueueReceipt(data);
    return true;
  }
  // 失败保持弹窗（onError 已统一透传——PRJ_071/088/090/091 不判码）
  return false;
}

/**
 * 删除：$dialog.warning 二次确认 → DELETE 挂 priority 路径段；最后一个候选 409 PRJ_092 走
 * onError 透传 toast（前端不预判——整队下线指路在 message 原文），删成回执＝压实后整队列直接替换。
 */
function handleDelete(row: Api.Aiplatform.ModelConfigCandidate) {
  const configKey = props.config.configKey;
  window.$dialog?.warning({
    title: $t('page.aiplatform.modelConfig.candidatesDrawer.confirm.delete'),
    content: $t('page.aiplatform.modelConfig.candidatesDrawer.confirm.deleteTip', {
      providerKey: row.providerKey,
      modelName: row.modelName
    }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { data, error } = await fetchDeleteAiplatformModelConfigCandidate(configKey, row.priority);
      if (!error) {
        window.$message?.success($t('page.aiplatform.modelConfig.candidatesDrawer.success.delete'));
        applyQueueReceipt(data);
      }
    }
  });
}

/** 队列表 row-key（priority 寻址——模板内联箭头函数引用 Api 命名空间会触发 vue/no-undef-properties）。 */
function candidateRowKey(row: Api.Aiplatform.ModelConfigCandidate): number {
  return row.priority;
}

const queueColumns = computed<DataTableColumn<Api.Aiplatform.ModelConfigCandidate>[]>(() => [
  {
    // 队列序小者先（服务端定序直灌）；主备＝前两名——头两名旁挂「主/备」tag
    title: $t('page.aiplatform.modelConfig.candidatesDrawer.priority'),
    key: 'priority',
    align: 'center',
    width: 110,
    render: row => (
      <div class="flex-center gap-6px">
        <span class="model-candidate-priority font-mono">{row.priority}</span>
        {row.priority <= 2 && (
          <NTag size="tiny" type={row.priority === 1 ? 'primary' : 'info'}>
            {row.priority === 1
              ? $t('page.aiplatform.modelConfig.candidatesDrawer.primaryTag')
              : $t('page.aiplatform.modelConfig.candidatesDrawer.backupTag')}
          </NTag>
        )}
      </div>
    )
  },
  {
    title: $t('page.aiplatform.modelConfig.candidatesDrawer.providerKey'),
    key: 'providerKey',
    align: 'center',
    width: 140,
    render: row => <span class="font-mono">{row.providerKey}</span>
  },
  {
    title: $t('page.aiplatform.modelConfig.candidatesDrawer.modelName'),
    key: 'modelName',
    align: 'center',
    minWidth: 220,
    ellipsis: { tooltip: true },
    render: row => <span class="font-mono">{row.modelName}</span>
  },
  {
    title: $t('page.aiplatform.modelConfig.candidatesDrawer.enabled'),
    key: 'enabled',
    align: 'center',
    width: 90,
    render: row => (
      <NTag type={row.enabled ? 'success' : 'default'} size="small">
        {row.enabled
          ? $t('page.aiplatform.modelConfig.candidatesDrawer.enabledOn')
          : $t('page.aiplatform.modelConfig.candidatesDrawer.enabledOff')}
      </NTag>
    )
  },
  {
    title: $t('page.aiplatform.modelConfig.candidatesDrawer.lastWrite'),
    key: 'operator',
    align: 'center',
    width: 110,
    render: row => row.operatorName ?? '-'
  },
  {
    title: $t('common.operate'),
    key: 'operate',
    align: 'center',
    width: 130,
    render: row => (
      <div class="flex-center gap-8px whitespace-nowrap">
        {hasAuth(candidateWriteAuth.update) && (
          <NButton
            size="tiny"
            quaternary
            type="primary"
            class="model-candidate-edit"
            onClick={() => openUpdate(row)}
          >
            {$t('page.aiplatform.modelConfig.candidatesDrawer.edit')}
          </NButton>
        )}
        {hasAuth(candidateWriteAuth.delete) && (
          <NButton
            size="tiny"
            quaternary
            type="error"
            class="model-candidate-delete"
            onClick={() => handleDelete(row)}
          >
            {$t('page.aiplatform.modelConfig.candidatesDrawer.remove')}
          </NButton>
        )}
      </div>
    )
  }
]);

onMounted(load);
</script>

<template>
  <div class="model-candidates-panel flex-col-stretch gap-12px">
    <div class="flex items-center justify-between">
      <!-- 空队列语义随注：配置行现列即隐式首选候选（先进队列再插新行不被顶掉） -->
      <span class="text-12px text-gray-400">{{ $t('page.aiplatform.modelConfig.candidatesDrawer.queueHint') }}</span>
      <NButton
        v-if="hasAuth(candidateWriteAuth.create)"
        type="primary"
        size="small"
        class="model-candidate-create"
        @click="openCreate"
      >
        {{ $t('page.aiplatform.modelConfig.candidatesDrawer.create') }}
      </NButton>
    </div>
    <div v-if="loading" class="flex-center min-h-300px">
      <NSpin />
    </div>
    <NDataTable
      v-else
      :columns="queueColumns"
      :data="candidates"
      size="small"
      :scroll-x="860"
      :row-key="candidateRowKey"
    />

    <!-- 增/改共用弹窗：增 priority 留空＝追加队尾；改 priority 留空＝原地不动（显式值＝移动） -->
    <NModal
      v-model:show="formVisible"
      :title="$t(formMode === 'create' ? 'page.aiplatform.modelConfig.candidatesDrawer.form.createTitle' : 'page.aiplatform.modelConfig.candidatesDrawer.form.updateTitle')"
      preset="dialog"
      :positive-text="$t(formMode === 'create' ? 'page.aiplatform.modelConfig.candidatesDrawer.form.createConfirm' : 'page.aiplatform.modelConfig.candidatesDrawer.form.updateConfirm')"
      :negative-text="$t('common.cancel')"
      :positive-button-props="{ disabled: !formValid, loading: submitting }"
      @positive-click="handleFormConfirm"
    >
      <NForm label-placement="top" :show-feedback="false" class="flex-col-stretch gap-12px pt-8px">
        <NFormItem :label="$t('page.aiplatform.modelConfig.candidatesDrawer.form.providerKey')" required>
          <NInput
            v-model:value="form.providerKey"
            :placeholder="$t('page.aiplatform.modelConfig.candidatesDrawer.form.providerKeyPlaceholder')"
            class="w-full"
          />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.modelConfig.candidatesDrawer.form.modelName')" required>
          <NInput
            v-model:value="form.modelName"
            :placeholder="$t('page.aiplatform.modelConfig.candidatesDrawer.form.modelNamePlaceholder')"
            class="w-full"
          />
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.modelConfig.candidatesDrawer.form.priority')">
          <div class="w-full flex-col-stretch gap-4px">
            <NInputNumber
              v-model:value="form.priority"
              :min="1"
              :precision="0"
              clearable
              :placeholder="$t('page.aiplatform.modelConfig.candidatesDrawer.form.priorityPlaceholder')"
              class="w-full"
            />
            <div class="text-12px text-gray-400">
              {{ $t(formMode === 'create' ? 'page.aiplatform.modelConfig.candidatesDrawer.form.priorityCreateTip' : 'page.aiplatform.modelConfig.candidatesDrawer.form.priorityUpdateTip') }}
            </div>
          </div>
        </NFormItem>
        <NFormItem :label="$t('page.aiplatform.modelConfig.candidatesDrawer.form.enabled')">
          <div class="w-full flex-col-stretch gap-4px">
            <NSwitch v-model:value="form.enabled" />
            <div class="text-12px text-gray-400">{{ $t('page.aiplatform.modelConfig.candidatesDrawer.form.enabledTip') }}</div>
          </div>
        </NFormItem>
      </NForm>
    </NModal>
  </div>
</template>
