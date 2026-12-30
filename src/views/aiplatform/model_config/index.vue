<script setup lang="tsx">
/**
 * AI 平台模型配置页（#111——#554 改名整体替换模型档位页，无兼容期；#146 详情独立页）。
 *
 * 列表 NDataTable **无分页**（有界目录全量直灌，技能页先例）——configKey(mono)/providerKey/
 * modelName(mono)/displayName（null 回落 configKey 灰显）/enabled tag/thinkingEnabled tag/输入模态
 * 标签（#128，空数组显「未填」）/最近写者。列表行点击（或「详情」钮）进入独立详情页
 * `/aiplatform/model/config/:configKey`——配置概览、候选队列（增改删/队序/启停/留痕）、编排留痕、
 * 配置变更留痕（含回滚）、编辑／删除全部收口详情页。
 *
 * 本页保留创建入口（创建 modal＝创建即可被绑定；写口挂 `model-config:write`）。读码
 * `model-config:read` 门控（无码不发请求、呈现 403 无权提示）。
 */
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NResult, NTag } from 'naive-ui';
import { MODEL_CONFIG_READ_AUTH, modelConfigWriteAuth } from '@/constants/aiplatform';
import { fetchGetAiplatformModelConfigList } from '@/service/api';
import { useAppStore } from '@/store/modules/app';
import { useAuth } from '@/hooks/business/auth';
import { useNaiveTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import ConfigFormModal from './modules/config-form-modal.vue';

defineOptions({ name: 'AiplatformModelConfig' });

const router = useRouter();
const appStore = useAppStore();
const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(MODEL_CONFIG_READ_AUTH));

/** 清单无分页（有界目录）——useNaiveTable 非分页形：全量数组直灌，flex-height + sm:h-full。 */
const { columns, columnChecks, data, getData, loading, scrollX } = useNaiveTable({
  api: () => fetchGetAiplatformModelConfigList(),
  immediate: canRead.value,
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
      width: 110,
      fixed: 'right',
      render: row => (
        <NButton type="primary" ghost size="small" class="model-detail-btn" onClick={() => openDetail(row)}>
          {$t('page.aiplatform.modelConfig.detail')}
        </NButton>
      )
    }
  ]
});

/** 行点击进入详情页（按钮点击不触发——行内操作钮优先）。 */
function rowProps(row: Api.Aiplatform.ModelConfig) {
  return {
    style: 'cursor: pointer',
    onClick: (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest('button, a')) return;
      openDetail(row);
    }
  };
}

function openDetail(row: Api.Aiplatform.ModelConfig) {
  router.push(`/aiplatform/model/config/${encodeURIComponent(row.configKey)}`);
}

/* ---- 创建弹窗（保留在列表页入口；回执不消费：toast＋刷新） ---- */
const createModalVisible = ref(false);

function handleCreateSuccess(_mode: 'create' | 'update') {
  window.$message?.success($t('page.aiplatform.modelConfig.success.create'));
  getData();
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px overflow-hidden lt-sm:overflow-auto">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper model-list-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.modelConfig.noPermission')" />
    </NCard>

    <template v-else>
      <NCard :title="$t('page.aiplatform.modelConfig.title')" :bordered="false" size="small" class="card-wrapper sm:flex-1-hidden">
        <template #header-extra>
          <div class="flex items-center gap-8px">
            <!-- 创建入口（hasAuth create 门控；技能页安装钮先例） -->
            <NButton v-if="hasAuth(modelConfigWriteAuth.create)" type="primary" size="small" class="model-create-btn" @click="createModalVisible = true">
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
          :row-props="rowProps"
        />
      </NCard>

      <!-- 创建弹窗 -->
      <ConfigFormModal
        v-model:visible="createModalVisible"
        mode="create"
        :target="null"
        :prefill="null"
        @success="handleCreateSuccess"
      />
    </template>
  </div>
</template>
