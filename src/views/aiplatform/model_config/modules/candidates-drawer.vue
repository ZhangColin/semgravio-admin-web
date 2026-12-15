<script setup lang="tsx">
/**
 * 候选队列抽屉（#111／BFF #139）——模型配置子资源的编排面：行操作「候选」开启，不立菜单叶。
 *
 * 候选＝供应商账号×实际模型名（队列内唯一 409 PRJ_091——同故障物理单元无备胎价值）；priority
 * 升序＝队列序（小者先、主备＝前两名；配置行现列恒＝队列头）；行级 enabled（false＝读面
 * 剔除不参队，清单含停用行如实呈现）。**增/改/删回执同形＝整队列**——写成功直接以回执
 * 替换本地队列（一次刷新，不回读清单）。增缺省＝追加队尾（priority 留空）、改缺省＝原地
 * 不动（priority 留空；显式值＝移动排序）；寻址＝队列序（PUT/DELETE 挂 priority 路径段）。
 * 最后一个候选不可删（409 PRJ_092 透传——前端不预判，整队下线走配置停用）。写钮按
 * candidate:{create,update,delete} 三码门控，读复用 model-config:read（页面已挂）。
 * 「留痕」签＝编排留痕时间线（身份轴前后快照，时间倒序），写成功后同步回读。
 */
import { computed, reactive, ref, watch } from 'vue';
import { NButton, NDataTable, NDrawer, NDrawerContent, NForm, NFormItem, NInput, NInputNumber, NModal, NSpin, NSwitch, NTabPane, NTabs, NTag, NTimeline, NTimelineItem } from 'naive-ui';
import type { DataTableColumn } from 'naive-ui';
import { candidateWriteAuth } from '@/constants/aiplatform';
import {
  fetchCreateAiplatformModelConfigCandidate,
  fetchDeleteAiplatformModelConfigCandidate,
  fetchGetAiplatformModelConfigCandidateTraces,
  fetchGetAiplatformModelConfigCandidates,
  fetchUpdateAiplatformModelConfigCandidate
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';

defineOptions({ name: 'CandidatesDrawer' });

const props = defineProps<{
  /** 主体配置（configKey 寻址——候选是其子资源）。 */
  config: Api.Aiplatform.ModelConfig | null;
}>();

const visible = defineModel<boolean>('visible', { default: false });

const { hasAuth } = useAuth();

const activeTab = ref<'queue' | 'traces'>('queue');
const loading = ref(false);
const candidates = ref<Api.Aiplatform.ModelConfigCandidate[]>([]);

async function load() {
  if (!props.config) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformModelConfigCandidates(props.config.configKey);
  loading.value = false;
  if (!error) candidates.value = data ?? [];
}

/* ---- 编排留痕（切签即拉；写成功后若留痕签已载则同步回读） ---- */
const tracesLoading = ref(false);
const traces = ref<Api.Aiplatform.ModelConfigCandidateTrace[]>([]);
const tracesLoaded = ref(false);

async function loadTraces() {
  if (!props.config) return;
  tracesLoading.value = true;
  const { data, error } = await fetchGetAiplatformModelConfigCandidateTraces(props.config.configKey);
  tracesLoading.value = false;
  if (!error) {
    traces.value = data ?? [];
    tracesLoaded.value = true;
  }
}

watch(activeTab, tab => {
  if (visible.value && tab === 'traces' && !tracesLoaded.value) loadTraces();
});

watch(visible, val => {
  if (!val) return;
  activeTab.value = 'queue';
  candidates.value = [];
  traces.value = [];
  tracesLoaded.value = false;
  load();
});

/** 写成功统一收口：回执＝整队列直接替换本地队列；留痕签已载则同步回读（编排留新痕）。 */
function applyQueueReceipt(queue: Api.Aiplatform.ModelConfigCandidate[] | null) {
  candidates.value = queue ?? [];
  if (tracesLoaded.value) loadTraces();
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
  if (!formValid.value || !props.config) return false;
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
  if (!props.config) return;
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
        <span class="font-mono">{row.priority}</span>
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
          <NButton size="tiny" quaternary type="primary" onClick={() => openUpdate(row)}>
            {$t('page.aiplatform.modelConfig.candidatesDrawer.edit')}
          </NButton>
        )}
        {hasAuth(candidateWriteAuth.delete) && (
          <NButton size="tiny" quaternary type="error" onClick={() => handleDelete(row)}>
            {$t('page.aiplatform.modelConfig.candidatesDrawer.remove')}
          </NButton>
        )}
      </div>
    )
  }
]);

/* ---- 留痕时间线：身份轴前后快照（新增痕 old 全 null／删除痕 new 全 null；换指向两痕成对） ---- */
type CandidateTraceFieldKey = 'priority' | 'providerKey' | 'modelName' | 'enabled';

interface CandidateTraceFieldChange {
  key: CandidateTraceFieldKey;
  from: string | number | boolean | null;
  to: string | number | boolean | null;
}

const TRACE_FIELD_LABEL: Record<CandidateTraceFieldKey, App.I18n.I18nKey> = {
  priority: 'page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.field.priority',
  providerKey: 'page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.field.providerKey',
  modelName: 'page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.field.modelName',
  enabled: 'page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.field.enabled'
};

function changedFields(trace: Api.Aiplatform.ModelConfigCandidateTrace): CandidateTraceFieldChange[] {
  const pairs: CandidateTraceFieldChange[] = [
    { key: 'priority', from: trace.oldPriority, to: trace.newPriority },
    { key: 'providerKey', from: trace.oldProviderKey, to: trace.newProviderKey },
    { key: 'modelName', from: trace.oldModelName, to: trace.newModelName },
    { key: 'enabled', from: trace.oldEnabled, to: trace.newEnabled }
  ];
  return pairs.filter(pair => pair.from !== pair.to);
}

function formatTraceField(value: string | number | boolean | null): string {
  if (value === null) {
    return $t('page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.nullValue');
  }
  if (typeof value === 'boolean') {
    return $t(
      value
        ? 'page.aiplatform.modelConfig.candidatesDrawer.enabledOn'
        : 'page.aiplatform.modelConfig.candidatesDrawer.enabledOff'
    );
  }
  return String(value);
}

/** 新增痕＝old 四件全 null；删除痕＝new 四件全 null（身份轴——换指向＝两痕成对）。 */
function isCreateTrace(trace: Api.Aiplatform.ModelConfigCandidateTrace): boolean {
  return trace.oldPriority === null && trace.oldProviderKey === null && trace.oldModelName === null && trace.oldEnabled === null;
}
function isDeleteTrace(trace: Api.Aiplatform.ModelConfigCandidateTrace): boolean {
  return trace.newPriority === null && trace.newProviderKey === null && trace.newModelName === null && trace.newEnabled === null;
}
</script>

<template>
  <NDrawer v-model:show="visible" :width="860">
    <NDrawerContent :title="$t('page.aiplatform.modelConfig.candidatesDrawer.title')" closable>
      <div class="pb-8px text-12px text-gray-400">
        {{ $t('page.aiplatform.modelConfig.candidatesDrawer.configLine', { configKey: config?.configKey ?? '' }) }}
      </div>
      <NTabs v-model:value="activeTab" type="line" animated>
        <NTabPane name="queue" :tab="$t('page.aiplatform.modelConfig.candidatesDrawer.queueTab')">
          <div class="flex-col-stretch gap-12px">
            <div class="flex items-center justify-between">
              <!-- 空队列语义随注：配置行现列即隐式首选候选（先进队列再插新行不被顶掉） -->
              <span class="text-12px text-gray-400">{{ $t('page.aiplatform.modelConfig.candidatesDrawer.queueHint') }}</span>
              <NButton v-if="hasAuth(candidateWriteAuth.create)" type="primary" size="small" @click="openCreate">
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
          </div>
        </NTabPane>
        <NTabPane name="traces" :tab="$t('page.aiplatform.modelConfig.candidatesDrawer.tracesTab')">
          <div v-if="tracesLoading" class="flex-center min-h-300px">
            <NSpin />
          </div>
          <div v-else-if="traces.length" class="pt-8px">
            <!-- 服务端倒序（最近先）——身份轴前后快照如实渲染 -->
            <NTimeline size="large">
              <NTimelineItem
                v-for="trace in traces"
                :key="trace.id"
                type="info"
                :time="formatDateTime(trace.operatedAt)"
              >
                <div class="flex items-center gap-8px">
                  <NTag v-if="isCreateTrace(trace)" size="small" type="success">
                    {{ $t('page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.createTag') }}
                  </NTag>
                  <NTag v-else-if="isDeleteTrace(trace)" size="small" type="error">
                    {{ $t('page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.deleteTag') }}
                  </NTag>
                  <span v-for="field in changedFields(trace)" :key="field.key" class="mt-2px text-13px">
                    <span class="text-[var(--n-text-color-3)]">{{ $t(TRACE_FIELD_LABEL[field.key]) }}：</span>
                    <span class="break-all font-mono">{{ formatTraceField(field.from) }}</span>
                    <span class="mx-4px">→</span>
                    <span class="break-all font-mono">{{ formatTraceField(field.to) }}</span>
                  </span>
                </div>
                <div class="mt-4px text-12px text-[var(--n-text-color-3)]">{{ trace.operatorName }}</div>
              </NTimelineItem>
            </NTimeline>
          </div>
          <div v-else class="flex-center min-h-300px text-14px text-gray-400">
            {{ $t('page.aiplatform.modelConfig.candidatesDrawer.tracesDrawer.empty') }}
          </div>
        </NTabPane>
      </NTabs>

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
    </NDrawerContent>
  </NDrawer>
</template>
