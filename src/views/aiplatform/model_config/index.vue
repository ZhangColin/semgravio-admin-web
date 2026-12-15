<script setup lang="tsx">
/**
 * AI 平台模型配置页（#111——#554 改名整体替换模型档位页，无兼容期）——语义键配置维护工作台。
 *
 * 配置＝绑定引用腿（两座智能体/边缘点绑定的值）：升模型版本/换供应商＝改配置行指向
 * （providerKey/modelName 终态替换）而全部绑定自动跟上——本页即该维护入口。列表 NDataTable
 * **无分页**（有界目录全量直灌，技能页先例）——configKey(mono)/providerKey/modelName(mono)/
 * displayName（null 回落 configKey 灰显）/enabled tag/thinkingEnabled tag/输入模态标签（#128，空数组
 * 显「未填」）/最近写者。停用＝
 * 不可作新绑定、既有引用保留（临时下线用停用不删行——表单与删除确认文案随注）；删除被绑定
 * 引用 409 PRJ_073 透传。留痕时间倒序跨行存活（入口挂行、行删入口自然消失）；per-trace 回滚
 * ＝打开预填表单非直接 PUT：行在＝编辑预填旧值、行已删＝创建按旧值预填重建。行操作「候选」
 * 开候选队列抽屉（模型配置子资源，不立菜单叶）。写回执不消费——toast＋刷新（候选写口除外：
 * 回执＝整队列，抽屉内直接替换）。
 */
import { computed, ref } from 'vue';
import { NButton, NDropdown, NTag } from 'naive-ui';
import type { DropdownOption } from 'naive-ui';
import { modelConfigWriteAuth } from '@/constants/aiplatform';
import { fetchDeleteAiplatformModelConfig, fetchGetAiplatformModelConfigList } from '@/service/api';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useNaiveTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import ConfigFormModal from './modules/config-form-modal.vue';
import ConfigTracesDrawer from './modules/config-traces-drawer.vue';
import CandidatesDrawer from './modules/candidates-drawer.vue';

defineOptions({ name: 'AiplatformModelConfig' });

const appStore = useAppStore();
const { hasAuth } = useAuth();

/** 清单无分页（有界目录）——useNaiveTable 非分页形：全量数组直灌，flex-height + sm:h-full。 */
const { columns, columnChecks, data, getData, loading, scrollX } = useNaiveTable({
  api: () => fetchGetAiplatformModelConfigList(),
  transform: response => (response.error ? [] : response.data),
  columns: () => [
    {
      key: 'configKey',
      title: $t('page.aiplatform.modelConfig.configKey'),
      align: 'center',
      width: 160,
      render: row => <span class="font-mono">{row.configKey}</span>
    },
    {
      key: 'providerKey',
      title: $t('page.aiplatform.modelConfig.providerKey'),
      align: 'center',
      width: 130,
      render: row => row.providerKey
    },
    {
      key: 'modelName',
      title: $t('page.aiplatform.modelConfig.modelName'),
      align: 'center',
      minWidth: 240,
      ellipsis: { tooltip: true },
      render: row => <span class="font-mono">{row.modelName}</span>
    },
    {
      // null＝回落 configKey 展示（灰显区分「未设显示名」与显式命名——清空回落是显式特性）
      key: 'displayName',
      title: $t('page.aiplatform.modelConfig.displayName'),
      align: 'center',
      minWidth: 140,
      ellipsis: { tooltip: true },
      render: row =>
        row.displayName ? row.displayName : (
          <span class="text-gray-400" title={$t('page.aiplatform.modelConfig.displayNameFallback')}>
            {row.configKey}
          </span>
        )
    },
    {
      key: 'enabled',
      title: $t('page.aiplatform.modelConfig.enabled'),
      align: 'center',
      width: 90,
      render: row => (
        <NTag type={row.enabled ? 'success' : 'default'} size="small">
          {row.enabled ? $t('page.aiplatform.modelConfig.enabledOn') : $t('page.aiplatform.modelConfig.enabledOff')}
        </NTag>
      )
    },
    {
      // 深度思考开关如实呈现（跟配置/模型走；开态影响首轮延迟/质量/token）
      key: 'thinkingEnabled',
      title: $t('page.aiplatform.modelConfig.thinkingEnabled'),
      align: 'center',
      width: 100,
      render: row => (
        <NTag type={row.thinkingEnabled ? 'info' : 'default'} size="small">
          {row.thinkingEnabled
            ? $t('page.aiplatform.modelConfig.thinkingOn')
            : $t('page.aiplatform.modelConfig.thinkingOff')}
        </NTag>
      )
    },
    {
      // 输入模态（#128）：逐项标签；空数组＝未填（当作不支持看图），如实显「未填」
      key: 'inputModalities',
      title: $t('page.aiplatform.modelConfig.inputModalities'),
      align: 'center',
      minWidth: 150,
      render: row =>
        (row.inputModalities ?? []).length > 0 ? (
          <div class="flex-center flex-wrap gap-4px">
            {(row.inputModalities ?? []).map(modality => (
              <NTag key={modality} size="small" type="info">
                {modality}
              </NTag>
            ))}
          </div>
        ) : (
          <span class="text-gray-400">{$t('page.aiplatform.modelConfig.inputModalitiesEmpty')}</span>
        )
    },
    {
      // 种子/迁移写入 null → '-'（技能/单价表 operator 先例）
      key: 'operator',
      title: $t('page.aiplatform.modelConfig.lastWrite'),
      align: 'center',
      width: 120,
      render: row => row.operatorName ?? '-'
    },
    {
      key: 'operate',
      title: $t('common.operate'),
      align: 'center',
      width: 130,
      fixed: 'right',
      render: row => {
        const opts = rowOptions();
        return (
          <div class="flex-center gap-8px whitespace-nowrap">
            {opts.length > 0 && (
              <NDropdown trigger="click" options={opts} onSelect={key => onRowAction(row, key as RowAction)}>
                <NButton size="small">{$t('page.aiplatform.modelConfig.more')}</NButton>
              </NDropdown>
            )}
          </div>
        );
      }
    }
  ]
});

/** 表单预填形（行现值或留痕旧值快照共用——回滚/编辑两入口同形）。 */
interface ConfigPrefill {
  providerKey: string;
  modelName: string;
  displayName: string | null;
  enabled: boolean;
  thinkingEnabled: boolean;
  inputModalities: string[];
}

/* ---- 创建/更新共用弹窗（三肢终态替换＋enabled/thinkingEnabled 显式传；回滚两路预填） ---- */
const formModalVisible = ref(false);
const formMode = ref<'create' | 'update'>('create');
const formTarget = ref<{ configKey: string } | null>(null);
const formPrefill = ref<ConfigPrefill | null>(null);

function openCreate(prefill?: ConfigPrefill & { configKey: string }) {
  formMode.value = 'create';
  // 回滚·行已删路：按留痕旧值预填重建（configKey 亦来自痕主体）
  formTarget.value = prefill ? { configKey: prefill.configKey } : null;
  formPrefill.value = prefill ?? null;
  formModalVisible.value = true;
}

function openUpdate(row: Api.Aiplatform.ModelConfig, prefill?: ConfigPrefill) {
  formMode.value = 'update';
  // 预填源：行现值（编辑）或留痕旧值快照（回滚·行在路）
  formTarget.value = { configKey: row.configKey };
  formPrefill.value = prefill ?? {
    providerKey: row.providerKey,
    modelName: row.modelName,
    displayName: row.displayName,
    enabled: row.enabled,
    thinkingEnabled: row.thinkingEnabled,
    inputModalities: [...(row.inputModalities ?? [])]
  };
  formModalVisible.value = true;
}

/* ---- 变更留痕抽屉（时间倒序；跨行存活零特判——入口挂行、行删入口自然消失） ---- */
const tracesVisible = ref(false);
const tracesTarget = ref<Api.Aiplatform.ModelConfig | null>(null);
const tracesDrawerRef = ref<InstanceType<typeof ConfigTracesDrawer> | null>(null);

/** 留痕主体在清单现值中的行（null＝行已删）——回滚 PUT/POST 分流与逐码门控共用同一事实源。 */
const tracesCurrentRow = computed(
  () => data.value.find(item => item.configKey === tracesTarget.value?.configKey) ?? null
);

function openTraces(row: Api.Aiplatform.ModelConfig) {
  tracesTarget.value = row;
  tracesVisible.value = true;
}

/**
 * 留痕回滚＝打开预填表单（非直接 PUT）：按该痕 old* 快照预填；**行在＝编辑预填旧值、行已删＝
 * 创建按旧值预填重建**（皆一次新变更、将留新痕）。行存在性按清单现值判——drawer 开着时行被
 * 删（留痕跨行存活仍可读）即自然落重建路，零特判。配置域无 apiKey 肢，旧值六件全可恢复。
 */
function handleTraceRollback(trace: Api.Aiplatform.ModelConfigTrace) {
  if (!tracesTarget.value) return;
  const configKey = tracesTarget.value.configKey;
  const prefill: ConfigPrefill = {
    providerKey: trace.oldProviderKey ?? '',
    modelName: trace.oldModelName ?? '',
    displayName: trace.oldDisplayName,
    enabled: trace.oldEnabled ?? true,
    thinkingEnabled: trace.oldThinkingEnabled ?? false,
    // 旧 null（旧痕/创建痕）按清空处理——绝不把 null 传回表单/请求
    inputModalities: trace.oldInputModalities ? [...trace.oldInputModalities] : []
  };
  const row = tracesCurrentRow.value;
  if (row) openUpdate(row, prefill);
  else openCreate({ configKey, ...prefill });
}

/* ---- 候选队列抽屉（模型配置子资源——行操作「候选」开独立抽屉，不立菜单叶） ---- */
const candidatesVisible = ref(false);
const candidatesTarget = ref<Api.Aiplatform.ModelConfig | null>(null);

function openCandidates(row: Api.Aiplatform.ModelConfig) {
  candidatesTarget.value = row;
  candidatesVisible.value = true;
}

/** 行动作键（两写＋留痕读动作＋候选抽屉入口）。 */
type RowAction = 'edit' | 'delete' | 'traces' | 'candidates';

/**
 * 行下拉选项矩阵：编辑/删除逐码 hasAuth（读写分权）；候选抽屉入口读复用 model-config:read
 * （页面已挂读码，抽屉内写钮再按 candidate:* 逐码门控）；留痕是读动作不门控（技能页先例）。
 */
function rowOptions(): DropdownOption[] {
  const opts: DropdownOption[] = [];
  if (hasAuth(modelConfigWriteAuth.update)) {
    opts.push({ key: 'edit', label: $t('page.aiplatform.modelConfig.edit') });
  }
  if (hasAuth(modelConfigWriteAuth.delete)) {
    opts.push({ key: 'delete', label: $t('page.aiplatform.modelConfig.remove') });
  }
  opts.push({ key: 'candidates', label: $t('page.aiplatform.modelConfig.candidates') });
  opts.push({ key: 'traces', label: $t('page.aiplatform.modelConfig.traces') });
  return opts;
}

function onRowAction(row: Api.Aiplatform.ModelConfig, action: RowAction) {
  if (action === 'edit') openUpdate(row);
  else if (action === 'traces') openTraces(row);
  else if (action === 'candidates') openCandidates(row);
  else handleDelete(row);
}

/**
 * 删除：$dialog.warning 二次确认（键名对账＋「临时下线用停用」指路）→ DELETE；被绑定引用
 * 409 PRJ_073 走 onError 透传 toast（先改绑或清空绑定再删，指路在 message 原文），行留列
 * 不吞；删成 toast＋刷新（DELETE 回执 data＝null，信封即回执）＋留痕抽屉开着同步回读
 * （删除痕入列——跨行存活回滚重建的入口即在此）。删除痕 new 全 null。
 */
function handleDelete(row: Api.Aiplatform.ModelConfig) {
  window.$dialog?.warning({
    title: $t('page.aiplatform.modelConfig.confirm.delete'),
    content: $t('page.aiplatform.modelConfig.confirm.deleteTip', { configKey: row.configKey }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error } = await fetchDeleteAiplatformModelConfig(row.configKey);
      if (!error) {
        // 同步移除本地行：tracesCurrentRow 立即转 null，删除痕先回读时回滚也必走创建/POST，
        // 不被清单请求延迟误导成 PUT（权限门控同源切换）；随后再回读服务端对账。
        data.value = data.value.filter(item => item.configKey !== row.configKey);
        window.$message?.success($t('page.aiplatform.modelConfig.success.delete'));
        getData();
        if (tracesVisible.value) {
          tracesDrawerRef.value?.reload();
        }
      }
    }
  });
}

/** 写成功统一收口：toast（回执行不消费）＋清单刷新；留痕抽屉开着则同步回读（modal 叠 drawer）。 */
function handleFormSuccess(mode: 'create' | 'update') {
  window.$message?.success($t(`page.aiplatform.modelConfig.success.${mode}`));
  getData();
  if (tracesVisible.value) {
    tracesDrawerRef.value?.reload();
  }
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard :title="$t('page.aiplatform.modelConfig.title')" :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
      <template #header-extra>
        <div class="flex items-center gap-8px">
          <!-- 创建入口（hasAuth create 门控；技能页安装钮先例） -->
          <NButton v-if="hasAuth(modelConfigWriteAuth.create)" type="primary" size="small" @click="openCreate()">
            {{ $t('page.aiplatform.modelConfig.create') }}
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

    <!-- 创建/更新共用弹窗（三肢终态替换；回滚两路按 target/prefill 预填） -->
    <ConfigFormModal v-model:visible="formModalVisible" :mode="formMode" :target="formTarget" :prefill="formPrefill" @success="handleFormSuccess" />

    <!-- 变更留痕抽屉（时间倒序、跨行存活；回滚 emit 回本页按行在/行删分流预填表单） -->
    <ConfigTracesDrawer
      ref="tracesDrawerRef"
      v-model:visible="tracesVisible"
      :config="tracesTarget"
      :row-exists="tracesCurrentRow !== null"
      @rollback="handleTraceRollback"
    />

    <!-- 候选队列抽屉（模型配置子资源；增/改/删回执＝整队列，抽屉内一次刷新） -->
    <CandidatesDrawer v-model:visible="candidatesVisible" :config="candidatesTarget" />
  </div>
</template>
