<script setup lang="tsx">
/**
 * 远端模型清单对照抽屉（#88）——行动作「拉取清单」的承载面：POST /{providerKey}/remote-models
 * **每次全量真拉无缓存**（手动同步——重开即再拉；loading 诚实），失败明确错误态＋重试入口
 * **不静默兜底空清单**（502 PRJ_077 / key 空 400 PRJ_076 走 onError 透传 toast）。
 *
 * 对照目录两区块：条目表（modelId mono／展示名／status **如实转述**——null/空＝活跃、其余
 * 原文；trackedConfigKeys 空＝「建议入库」可勾选，非空＝已入库配置键直读不可勾）；staleConfigs
 * 「已过时配置」区块（库内指向远端已无——过时判据 modelName 直读，升版/改指向前处置）。
 *
 * 入库＝**drawer 内嵌轻量表单**（勾选＋行内语义键输入 → 直接建配置，不跨页跳转）：复用配置
 * 创建写口 POST /model-configs（providerKey＝本供应商账号、modelName 预填所选 modelId、displayName/
 * enabled/thinkingEnabled 留空走缺省——hasAuth model-config:create 跨域码门控）。#128 输入模态：
 * 条目表新增输入模态列（空数组显「—」）；入库轻量表单预填条目 inputModalities（供应商未给为
 * 空数组），可增删/自定义，提交创建命令始终显式携带该数组。逐条顺序创建：成功条目本地转
 * 「已入库」态（trackedConfigKeys 补键）、失败条目留勾选可修正重试；回执不消费——toast＋本地
 * 对照态更新（重拉目录即服务端事实）。
 */
import { computed, ref, watch } from 'vue';
import { NAlert, NButton, NCheckbox, NInput, NSpin, NTag } from 'naive-ui';
import type { DataTableColumn } from 'naive-ui';
import { modelConfigWriteAuth } from '@/constants/aiplatform';
import { fetchCreateAiplatformModelConfig, fetchPullAiplatformProviderAccountRemoteModels } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import ModalityTagInput from '../../modules/modality-tag-input.vue';

defineOptions({ name: 'RemoteCatalogDrawer' });

const props = defineProps<{
  /** 拉取目标供应商账号（providerKey 寻址）。 */
  provider: Api.Aiplatform.ProviderAccount | null;
}>();

const visible = defineModel<boolean>('visible', { default: false });

const { hasAuth } = useAuth();

const loading = ref(false);
const pullFailed = ref(false);
const catalog = ref<Api.Aiplatform.RemoteModelCatalog | null>(null);

/* ---- 内嵌入库轻量表单态：勾选集＋行内语义键输入（modelId 键控） ---- */
const checkedModelIds = ref<string[]>([]);
const configKeyInputs = ref<Record<string, string>>({});
/** 入库表单逐条输入模态（modelId 键控；拉取后按条目 inputModalities 预填，未给为空数组）。 */
const modalityInputs = ref<Record<string, string[]>>({});
const ingesting = ref(false);

/** 拉取（每次真拉无缓存）：失败置错误态——onError 已透传 toast，本面给重试入口不兜底空表。 */
async function pull() {
  if (!props.provider) return;
  loading.value = true;
  pullFailed.value = false;
  catalog.value = null;
  const { data, error } = await fetchPullAiplatformProviderAccountRemoteModels(props.provider.providerKey);
  loading.value = false;
  if (!error && data) {
    catalog.value = data;
    // 入库表单预填：条目 inputModalities（供应商未给为空数组）复制进本地表单态
    modalityInputs.value = Object.fromEntries(
      data.remoteModels.map(entry => [entry.modelId, [...(entry.inputModalities ?? [])]])
    );
  } else pullFailed.value = true;
}

watch(visible, val => {
  if (!val) return;
  checkedModelIds.value = [];
  configKeyInputs.value = {};
  modalityInputs.value = {};
  pull();
});

/** 条目是否建议入库（trackedConfigKeys 空＝远端有库里无）。 */
function isSuggested(entry: Api.Aiplatform.RemoteModelEntry): boolean {
  return entry.trackedConfigKeys.length === 0;
}

/** 勾选目标须语义键已填（空键不入库——提交归一 trim；批量全填才放开确认）。 */
const canIngest = computed(
  () =>
    checkedModelIds.value.length > 0 &&
    checkedModelIds.value.every(id => (configKeyInputs.value[id] ?? '').trim().length > 0)
);

/**
 * 逐条顺序入库（回执不消费）：成功＝条目本地转已入库态（trackedConfigKeys 补键、清输入、出勾选集）
 * ＋toast 计数；失败＝该条留勾选可修正重试（onError 已透传——409 PRJ_068 撞名/400 PRJ_071 等）。
 */
async function handleIngest() {
  if (!canIngest.value || !props.provider || !catalog.value) return;
  ingesting.value = true;
  const providerKey = props.provider.providerKey;
  const targets = catalog.value.remoteModels.filter(entry => checkedModelIds.value.includes(entry.modelId));
  let done = 0;
  for (const entry of targets) {
    const configKey = (configKeyInputs.value[entry.modelId] ?? '').trim();
    const { error } = await fetchCreateAiplatformModelConfig({
      configKey,
      providerKey,
      modelName: entry.modelId,
      displayName: null,
      enabled: null,
      thinkingEnabled: null,
      // 预填模态（可编辑）；始终显式数组（供应商未给＝[]）
      inputModalities: [...(modalityInputs.value[entry.modelId] ?? entry.inputModalities ?? [])]
    });
    if (error) continue;
    done += 1;
    entry.trackedConfigKeys.push(configKey);
    // 已入库条目清输入态（置空等价删除——读路径 ?? '' 兜底，避动态 delete）
    configKeyInputs.value[entry.modelId] = '';
    checkedModelIds.value = checkedModelIds.value.filter(id => id !== entry.modelId);
  }
  ingesting.value = false;
  if (done > 0) {
    window.$message?.success($t('page.aiplatform.providerAccount.catalogDrawer.ingestSuccess', { count: done }));
  }
}

/** 勾选切换（建议行可勾；已入库行 checkbox 不渲染）。 */
function toggleCheck(modelId: string, checked: boolean) {
  checkedModelIds.value = checked ? [...checkedModelIds.value, modelId] : checkedModelIds.value.filter(id => id !== modelId);
}

/** 条目表 row-key（modelId 寻址——模板内联箭头函数引用 Api 命名空间会触发 vue/no-undef-properties）。 */
function entryRowKey(row: Api.Aiplatform.RemoteModelEntry): string {
  return row.modelId;
}

const entryColumns = computed<DataTableColumn<Api.Aiplatform.RemoteModelEntry>[]>(() => [
  {
    title: $t('page.aiplatform.providerAccount.catalogDrawer.modelId'),
    key: 'modelId',
    align: 'center',
    width: 240,
    render: (row: Api.Aiplatform.RemoteModelEntry) => <span class="break-all font-mono">{row.modelId}</span>
  },
  {
    title: $t('page.aiplatform.providerAccount.catalogDrawer.name'),
    key: 'name',
    align: 'center',
    width: 150,
    render: (row: Api.Aiplatform.RemoteModelEntry) => row.name ?? '—'
  },
  {
    // status 如实转述：null/空＝活跃（方舟口径），其余原文直读不代拍
    title: $t('page.aiplatform.providerAccount.catalogDrawer.status'),
    key: 'status',
    align: 'center',
    width: 110,
    render: (row: Api.Aiplatform.RemoteModelEntry) =>
      row.status ? <NTag size="small">{row.status}</NTag> : <NTag size="small" type="success">{$t('page.aiplatform.providerAccount.catalogDrawer.statusActive')}</NTag>
  },
  {
    title: $t('page.aiplatform.providerAccount.catalogDrawer.domain'),
    key: 'domain',
    align: 'center',
    width: 100,
    render: (row: Api.Aiplatform.RemoteModelEntry) => row.domain ?? '—'
  },
  {
    // #128 输入模态：逐项标签；空数组（供应商未给）显「—」
    title: $t('page.aiplatform.providerAccount.catalogDrawer.inputModalities'),
    key: 'inputModalities',
    align: 'center',
    width: 150,
    render: (row: Api.Aiplatform.RemoteModelEntry) =>
      row.inputModalities?.length ? (
        <div class="flex-center flex-wrap gap-4px">
          {row.inputModalities.map(modality => (
            <NTag key={modality} size="small" type="info">
              {modality}
            </NTag>
          ))}
        </div>
      ) : (
        <span class="text-gray-400">—</span>
      )
  },
  {
    title: $t('page.aiplatform.providerAccount.catalogDrawer.tracked'),
    key: 'trackedConfigKeys',
    align: 'center',
    minWidth: 150,
    render: (row: Api.Aiplatform.RemoteModelEntry) =>
      isSuggested(row) ? (
        <NTag size="small" type="info">
          {$t('page.aiplatform.providerAccount.catalogDrawer.suggestTag')}
        </NTag>
      ) : (
        <span class="break-all font-mono">{row.trackedConfigKeys.join('、')}</span>
      )
  },
  {
    // 勾选＋行内语义键输入（建议行专用）——入库轻量表单本体；已入库行占位
    title: $t('page.aiplatform.providerAccount.catalogDrawer.ingestColumn'),
    key: 'ingest',
    align: 'center',
    width: 320,
    render: (row: Api.Aiplatform.RemoteModelEntry) =>
      isSuggested(row) ? (
        <div class="flex-col-stretch gap-6px">
          <div class="flex-center gap-8px">
            <NCheckbox
              checked={checkedModelIds.value.includes(row.modelId)}
              onUpdate:checked={(v: boolean) => toggleCheck(row.modelId, v)}
            />
            <NInput
              value={configKeyInputs.value[row.modelId] ?? ''}
              onUpdate:value={(v: string) => (configKeyInputs.value[row.modelId] = v)}
              size="small"
              placeholder={$t('page.aiplatform.providerAccount.catalogDrawer.configKeyPlaceholder')}
            />
          </div>
          <ModalityTagInput
            size="small"
            value={modalityInputs.value[row.modelId] ?? []}
            onUpdate:value={(v: string[]) => (modalityInputs.value[row.modelId] = v)}
            placeholder={$t('page.aiplatform.providerAccount.catalogDrawer.inputModalitiesPlaceholder')}
          />
        </div>
      ) : (
        <span class="text-gray-400">—</span>
      )
  }
]);
</script>

<template>
  <NDrawer v-model:show="visible" :width="1100">
    <NDrawerContent :title="$t('page.aiplatform.providerAccount.catalogDrawer.title')" closable>
      <!-- 拉取中：loading 诚实（真拉走网络可慢） -->
      <div v-if="loading" class="flex-center min-h-300px">
        <NSpin />
      </div>
      <!-- 失败：错误态＋重试——不静默兜底空条目表（PRJ_077/076 已透传 toast） -->
      <div v-else-if="pullFailed" class="flex-col-center gap-12px min-h-300px">
        <NAlert type="error" :show-icon="false">{{ $t('page.aiplatform.providerAccount.catalogDrawer.errorState') }}</NAlert>
        <NButton size="small" @click="pull">{{ $t('page.aiplatform.providerAccount.catalogDrawer.retry') }}</NButton>
      </div>
      <template v-else-if="catalog">
        <div class="pb-8px text-12px text-gray-400">
          {{ $t('page.aiplatform.providerAccount.catalogDrawer.providerLine', { providerKey: catalog.providerKey }) }}
          · {{ $t('page.aiplatform.providerAccount.catalogDrawer.pulledAt') }} {{ formatDateTime(catalog.pulledAt) }}
        </div>
        <NDataTable
          :columns="entryColumns"
          :data="catalog.remoteModels"
          size="small"
          :scroll-x="1100"
          :row-key="entryRowKey"
        />
        <!-- staleConfigs「已过时」区块：库内指向远端已无（升模型版本/改配置指向后自然消除） -->
        <template v-if="catalog.staleConfigs.length">
          <div class="mt-16px mb-8px flex items-center gap-8px">
            <span class="font-500">{{ $t('page.aiplatform.providerAccount.catalogDrawer.staleTitle') }}</span>
            <span class="text-12px text-gray-400">{{ $t('page.aiplatform.providerAccount.catalogDrawer.staleHint') }}</span>
          </div>
          <div
            v-for="stale in catalog.staleConfigs"
            :key="stale.configKey"
            class="flex items-center gap-12px rounded-4px border border-gray-200 px-12px py-6px dark:border-gray-700"
          >
            <span class="font-mono">{{ stale.configKey }}</span>
            <span class="break-all font-mono text-12px text-gray-400">{{ stale.modelName }}</span>
            <NTag size="small" :type="stale.enabled ? 'success' : 'default'">
              {{ stale.enabled ? $t('page.aiplatform.providerAccount.enabledOn') : $t('page.aiplatform.providerAccount.enabledOff') }}
            </NTag>
          </div>
        </template>
      </template>
      <div v-else class="flex-center min-h-300px text-14px text-gray-400">
        {{ $t('page.aiplatform.providerAccount.catalogDrawer.empty') }}
      </div>
      <template #footer>
        <!-- 入库＝drawer 内嵌轻量表单收口（跨域码门控；勾选全填语义键才放开）——不跨页跳转 -->
        <NButton
          v-if="hasAuth(modelConfigWriteAuth.create) && catalog && !pullFailed && !loading"
          type="primary"
          size="small"
          :disabled="!canIngest"
          :loading="ingesting"
          @click="handleIngest"
        >
          {{ $t('page.aiplatform.providerAccount.catalogDrawer.ingest', { count: checkedModelIds.length }) }}
        </NButton>
      </template>
    </NDrawerContent>
  </NDrawer>
</template>
