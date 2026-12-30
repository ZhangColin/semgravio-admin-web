<script setup lang="ts">
/**
 * 模型配置详情独立页（#146，本地非菜单路由 `/aiplatform/model/config/:configKey`，带返回／面包屑、可直达）。
 *
 * 四页签（query `?tab=overview|candidates|candidate-traces|traces` 直达／刷新保留，缺省首签 overview）：
 * - 概览：配置资料全字段（configKey／providerKey／modelName／displayName 回落灰显／enabled／
 *   thinkingEnabled／输入模态标签／最近写者／更新时间）。
 * - 候选队列：候选增改删、队序（主备前两名）、启停（回执＝整队列）。
 * - 编排留痕：候选编排时间线（身份轴前后快照）。
 * - 变更留痕：配置变更留痕时间线＋per-trace 回滚（打开预填表单非直接写回）。
 * 头部行动作：编辑（轻量弹窗，回滚复用预填）／删除（二次确认）。删除成功后停留在详情页的
 * 已删除态——变更留痕跨行存活仍可读，按删除痕回滚＝创建按旧值预填重建（POST）。
 * 写口挂 `model-config:write`；读码 `model-config:read` 门控：无码不发请求并呈现无权提示；
 * 单行读失败（404 PRJ_066 等）原文页内展示。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NResult, NSpin, NTabPane, NTabs, NTag } from 'naive-ui';
import {
  MODEL_CONFIG_DETAIL_TABS,
  MODEL_CONFIG_READ_AUTH,
  modelConfigWriteAuth
} from '@/constants/aiplatform';
import type { ModelConfigDetailTab } from '@/constants/aiplatform';
import { fetchDeleteAiplatformModelConfig, fetchGetAiplatformModelConfig } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { useQueryTab } from '@/hooks/common/query-tab';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import CandidateTracesPanel from './candidate-traces-panel.vue';
import CandidatesPanel from './candidates-panel.vue';
import ConfigFormModal from './config-form-modal.vue';
import ConfigTracesPanel from './config-traces-panel.vue';

defineOptions({ name: 'AiplatformModelConfigDetail' });

/** 表单预填形（行现值或留痕旧值快照共用——回滚/编辑两入口同形）。 */
interface ConfigPrefill {
  providerKey: string;
  modelName: string;
  displayName: string | null;
  enabled: boolean;
  thinkingEnabled: boolean;
  inputModalities: string[];
}

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

const canRead = computed(() => hasAuth(MODEL_CONFIG_READ_AUTH));
const canEdit = computed(() => hasAuth(modelConfigWriteAuth.update));
const canDelete = computed(() => hasAuth(modelConfigWriteAuth.delete));

const configKey = computed(() => {
  const raw = route.params.configKey;
  return Array.isArray(raw) ? (raw[0] ?? '') : String(raw ?? '');
});

const { activeTab, setTab } = useQueryTab<ModelConfigDetailTab>(MODEL_CONFIG_DETAIL_TABS, 'overview');

function onTabUpdate(value: string | number) {
  setTab(value as ModelConfigDetailTab);
}

/* ---- 单行读面（不存在 404 PRJ_066 原文页内展示） ---- */
const detail = ref<Api.Aiplatform.ModelConfig | null>(null);
const loading = ref(false);
const loadError = ref<string | null>(null);
/** 删除成功后停留在已删除态：变更留痕跨行存活可读，回滚按旧值重建（POST）。 */
const deleted = ref(false);

const tracesPanelRef = ref<InstanceType<typeof ConfigTracesPanel> | null>(null);

async function loadDetail() {
  if (!canRead.value || !configKey.value) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformModelConfig(configKey.value);
  loading.value = false;
  if (error) {
    const respData = error.response?.data as { message?: string } | undefined;
    loadError.value = respData?.message ?? error.message;
    detail.value = null;
    return;
  }
  detail.value = data ?? null;
  loadError.value = null;
  deleted.value = false;
}

watch(
  configKey,
  () => {
    detail.value = null;
    loadError.value = null;
    deleted.value = false;
    loadDetail();
  },
  { immediate: true }
);

watch(canRead, readable => {
  if (readable) loadDetail();
});

function goBack() {
  router.push('/aiplatform/model/config');
}

/* ---- 创建（仅回滚重建）/更新共用弹窗（三肢终态替换＋enabled/thinkingEnabled 显式传） ---- */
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

/** 写成功统一收口：toast＋单行回读；变更留痕签已挂则同步回读（回滚/编辑叠在痕上）。 */
function handleFormSuccess(mode: 'create' | 'update') {
  window.$message?.success($t(`page.aiplatform.modelConfig.success.${mode}`));
  deleted.value = false;
  loadDetail();
  tracesPanelRef.value?.reload();
}

/**
 * 留痕回滚＝打开预填表单（非直接 PUT）：按该痕 old* 快照预填；**行在＝编辑预填旧值、行已删＝
 * 创建按旧值预填重建**（皆一次新变更、将留新痕）。配置域无 apiKey 肢，旧值六件全可恢复。
 */
function handleTraceRollback(trace: Api.Aiplatform.ModelConfigTrace) {
  const prefill: ConfigPrefill = {
    providerKey: trace.oldProviderKey ?? '',
    modelName: trace.oldModelName ?? '',
    displayName: trace.oldDisplayName,
    enabled: trace.oldEnabled ?? true,
    thinkingEnabled: trace.oldThinkingEnabled ?? false,
    // 旧 null（旧痕/创建痕）按清空处理——绝不把 null 传回表单/请求
    inputModalities: trace.oldInputModalities ? [...trace.oldInputModalities] : []
  };
  if (detail.value) openUpdate(detail.value, prefill);
  else openCreate({ configKey: configKey.value, ...prefill });
}

/**
 * 删除：$dialog.warning 二次确认（键名对账＋「临时下线用停用」指路）→ DELETE；被绑定引用
 * 409 PRJ_073 走 onError 透传 toast（行留页不吞）；删成 toast＋转入已删除态（变更留痕可回滚重建）。
 */
function handleDelete() {
  const row = detail.value;
  if (!row) return;
  window.$dialog?.warning({
    title: $t('page.aiplatform.modelConfig.confirm.delete'),
    content: $t('page.aiplatform.modelConfig.confirm.deleteTip', { configKey: row.configKey }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error } = await fetchDeleteAiplatformModelConfig(row.configKey);
      if (!error) {
        window.$message?.success($t('page.aiplatform.modelConfig.success.delete'));
        detail.value = null;
        loadError.value = null;
        deleted.value = true;
      }
    }
  });
}
</script>

<template>
  <div class="aiplatform-model-config-detail-page min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper model-detail-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.modelConfig.noPermission')" />
    </NCard>

    <template v-else>
      <!-- 头部：返回／标题＋语义键＋状态 tag＋行动作（逐写码门控） -->
      <NCard :bordered="false" size="small" class="card-wrapper model-detail-header">
        <div class="flex flex-wrap items-center justify-between gap-12px">
          <div class="flex flex-wrap items-center gap-12px">
            <NButton class="model-config-back-btn" size="small" quaternary @click="goBack">
              {{ $t('page.aiplatform.modelConfig.back') }}
            </NButton>
            <span class="model-detail-title text-16px font-500">
              {{ $t('page.aiplatform.modelConfig.detailTitle') }}
            </span>
            <span class="model-detail-key break-all font-mono text-12px text-#999">{{ detail?.configKey ?? configKey }}</span>
            <NTag v-if="detail" :type="detail.enabled ? 'success' : 'default'" size="small">
              {{
                detail.enabled
                  ? $t('page.aiplatform.modelConfig.enabledOn')
                  : $t('page.aiplatform.modelConfig.enabledOff')
              }}
            </NTag>
            <NTag v-if="deleted" type="error" size="small">
              {{ $t('page.aiplatform.modelConfig.deletedTitle') }}
            </NTag>
          </div>
          <div v-if="detail" class="flex flex-wrap items-center gap-8px">
            <NButton v-if="canEdit" class="model-config-action-edit" size="small" @click="openUpdate(detail)">
              {{ $t('page.aiplatform.modelConfig.edit') }}
            </NButton>
            <NButton v-if="canDelete" class="model-config-action-delete" size="small" type="error" ghost @click="handleDelete">
              {{ $t('page.aiplatform.modelConfig.remove') }}
            </NButton>
          </div>
        </div>
      </NCard>

      <NCard v-if="loading && !detail && !deleted" :bordered="false" size="small" class="card-wrapper">
        <div class="flex-center min-h-200px">
          <NSpin />
        </div>
      </NCard>

      <NCard v-else-if="loadError && !detail && !deleted" :bordered="false" size="small" class="card-wrapper model-detail-error">
        <NResult
          status="error"
          size="small"
          :title="$t('page.aiplatform.modelConfig.loadErrorTitle')"
          :description="loadError"
        />
      </NCard>

      <!-- 已删除态：留痕跨行存活可读，回滚按旧值重建（POST） -->
      <template v-else-if="deleted">
        <NCard :bordered="false" size="small" class="card-wrapper model-deleted-card">
          <NResult
            status="info"
            size="small"
            :title="$t('page.aiplatform.modelConfig.deletedTitle')"
            :description="$t('page.aiplatform.modelConfig.deletedTip')"
          />
        </NCard>
        <NCard :title="$t('page.aiplatform.modelConfig.tracesDrawer.title')" :bordered="false" size="small" class="card-wrapper">
          <ConfigTracesPanel :config-key="configKey" :row-exists="false" @rollback="handleTraceRollback" />
        </NCard>
      </template>

      <NCard v-else-if="detail" :bordered="false" size="small" class="card-wrapper model-detail-tabs-card">
        <NTabs :value="activeTab" type="line" @update:value="onTabUpdate">
          <NTabPane name="overview" :tab="$t('page.aiplatform.modelConfig.detailTabs.overview')">
            <div class="model-basic-grid grid grid-cols-[130px_1fr] gap-x-16px gap-y-10px text-14px">
              <span class="text-right text-#999">{{ $t('page.aiplatform.modelConfig.configKey') }}</span>
              <span class="model-detail-configKey break-all font-mono">{{ detail.configKey }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.modelConfig.providerKey') }}</span>
              <span class="model-detail-providerKey break-all font-mono">{{ detail.providerKey }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.modelConfig.modelName') }}</span>
              <span class="model-detail-modelName break-all font-mono">{{ detail.modelName }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.modelConfig.displayName') }}</span>
              <span v-if="detail.displayName" class="model-detail-displayName">{{ detail.displayName }}</span>
              <span
                v-else
                class="model-detail-displayName text-gray-400"
                :title="$t('page.aiplatform.modelConfig.displayNameFallback')"
              >
                {{ detail.configKey }}
              </span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.modelConfig.enabled') }}</span>
              <span class="model-detail-enabled">
                <NTag :type="detail.enabled ? 'success' : 'default'" size="small">
                  {{
                    detail.enabled
                      ? $t('page.aiplatform.modelConfig.enabledOn')
                      : $t('page.aiplatform.modelConfig.enabledOff')
                  }}
                </NTag>
              </span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.modelConfig.thinkingEnabled') }}</span>
              <span class="model-detail-thinking">
                <NTag :type="detail.thinkingEnabled ? 'info' : 'default'" size="small">
                  {{
                    detail.thinkingEnabled
                      ? $t('page.aiplatform.modelConfig.thinkingOn')
                      : $t('page.aiplatform.modelConfig.thinkingOff')
                  }}
                </NTag>
              </span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.modelConfig.inputModalities') }}</span>
              <span class="model-detail-inputModalities">
                <div v-if="(detail.inputModalities ?? []).length > 0" class="flex-center flex-wrap gap-4px">
                  <NTag v-for="modality in detail.inputModalities ?? []" :key="modality" size="small" type="info">
                    {{ modality }}
                  </NTag>
                </div>
                <span v-else class="text-gray-400">{{ $t('page.aiplatform.modelConfig.inputModalitiesEmpty') }}</span>
              </span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.modelConfig.lastWrite') }}</span>
              <span class="model-detail-operator">{{ detail.operatorName ?? '-' }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.modelConfig.updatedAt') }}</span>
              <span class="model-detail-updatedAt font-mono">{{ formatDateTime(detail.updatedAt) }}</span>
            </div>
          </NTabPane>
          <NTabPane name="candidates" :tab="$t('page.aiplatform.modelConfig.detailTabs.candidates')">
            <CandidatesPanel :key="`candidates-${configKey}`" :config="detail" />
          </NTabPane>
          <NTabPane name="candidate-traces" :tab="$t('page.aiplatform.modelConfig.detailTabs.candidateTraces')">
            <CandidateTracesPanel :key="`candidate-traces-${configKey}`" :config-key="configKey" />
          </NTabPane>
          <NTabPane name="traces" :tab="$t('page.aiplatform.modelConfig.detailTabs.traces')">
            <ConfigTracesPanel
              :key="`traces-${configKey}`"
              ref="tracesPanelRef"
              :config-key="configKey"
              :row-exists="true"
              @rollback="handleTraceRollback"
            />
          </NTabPane>
        </NTabs>
      </NCard>

      <!-- 创建（回滚重建）/更新共用弹窗（三肢终态替换；回滚两路按 target/prefill 预填） -->
      <ConfigFormModal
        v-model:visible="formModalVisible"
        :mode="formMode"
        :target="formTarget"
        :prefill="formPrefill"
        @success="handleFormSuccess"
      />
    </template>
  </div>
</template>
