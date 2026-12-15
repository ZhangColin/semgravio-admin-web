<script setup lang="ts">
/**
 * AI 平台能力配置页（#125，BFF #149 镜像 aiplatform #708；菜单叶 350，路由
 * `/aiplatform/capability/config`）——两类固定能力（web_search／web_fetch，标题直读响应
 * `displayName`，不硬编码能力名映射）各一张能力卡片，卡片内编排供应商账号候选队列：
 * - 进入页面读 `GET /capability-configs`（清单内嵌各能力候选队列；priority 升序、首位首选、含停用行）；
 * - 新增候选（POST，缺省追加队尾且启用）／编辑（PUT，换账号键／启停／移动优先级；留空保持现值）／
 *   删除（DELETE，确认后允许删空并显示空态）——增/改/删回执同形＝整队列，直接替换本地队列；
 * - 写成功后若该能力留痕已载则同步回读（未载不触碰留痕读口）；
 * - 编排留痕抽屉（GET `/{capabilityKey}/traces`）时间倒序、按变化项过滤展示旧/新优先级、账号键、启停；
 * - 三读（清单/候选队列/留痕）共用权限码 `admin:aiplatform:capability-config:read`——无码时
 *   不发请求、呈现 403 无权回退；三写各一码 `capability-config:{create,update,delete}` 门控；
 *   错误信封由统一 onError 原文透传，表单失败留窗可重试。读面与留痕仅 apiKeyMasked（无明文 key）。
 */
import { computed, onMounted, reactive, ref } from 'vue';
import { NCard, NResult, NSpin } from 'naive-ui';
import { CAPABILITY_CONFIG_READ_AUTH } from '@/constants/aiplatform';
import {
  fetchDeleteAiplatformCapabilityCandidate,
  fetchGetAiplatformCapabilityCandidates,
  fetchGetAiplatformCapabilityConfigList,
  fetchGetAiplatformCapabilityTraces
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import CapabilityCard from './modules/capability-card.vue';
import CapabilityTracesDrawer from './modules/capability-traces-drawer.vue';
import CandidateFormModal from './modules/candidate-form-modal.vue';

defineOptions({ name: 'AiplatformCapabilityConfig' });

const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(CAPABILITY_CONFIG_READ_AUTH));

const loading = ref(false);
const capabilities = ref<Api.Aiplatform.CapabilityConfig[]>([]);

/** 队列稳定按 priority 升序（回执整队列直灌；服务端本就定序，端侧兜底保证呈现序）。 */
function sortQueue(queue: Api.Aiplatform.CapabilityCandidate[]) {
  return [...queue].sort((a, b) => a.priority - b.priority);
}

async function loadCapabilities() {
  if (!canRead.value) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformCapabilityConfigList();
  loading.value = false;
  if (!error && data) {
    capabilities.value = data.map(cap => ({ ...cap, candidates: sortQueue(cap.candidates) }));
  }
}

/** 以整队列回执替换指定能力的本地队列（增/改/删/刷新共用）。 */
function replaceQueue(capabilityKey: string, queue: Api.Aiplatform.CapabilityCandidate[]) {
  capabilities.value = capabilities.value.map(cap =>
    cap.capabilityKey === capabilityKey ? { ...cap, candidates: sortQueue(queue) } : cap
  );
}

/* ---- 编排留痕（按能力缓存；写成功后仅对已载能力同步回读） ---- */
const tracesVisible = ref(false);
const tracesTarget = ref<Api.Aiplatform.CapabilityConfig | null>(null);
const tracesLoading = ref(false);
const tracesByKey = reactive<Record<string, Api.Aiplatform.CapabilityCandidateTrace[]>>({});
const tracesLoaded = reactive<Record<string, boolean>>({});

async function loadTraces(capabilityKey: string) {
  tracesLoading.value = true;
  const { data, error } = await fetchGetAiplatformCapabilityTraces(capabilityKey);
  tracesLoading.value = false;
  if (!error) {
    tracesByKey[capabilityKey] = data ?? [];
    tracesLoaded[capabilityKey] = true;
  }
}

function openTraces(config: Api.Aiplatform.CapabilityConfig) {
  tracesTarget.value = config;
  tracesVisible.value = true;
  loadTraces(config.capabilityKey);
}

/* ---- 刷新队列读（GET /{capabilityKey}/candidates）——回执整队列替换 ---- */
async function handleRefresh(config: Api.Aiplatform.CapabilityConfig) {
  const { data, error } = await fetchGetAiplatformCapabilityCandidates(config.capabilityKey);
  if (!error && data) {
    replaceQueue(config.capabilityKey, data);
    window.$message?.success($t('page.aiplatform.capabilityConfig.refreshSuccess'));
  }
}

/* ---- 新增/编辑共用弹窗（写成功由弹窗 emit 回执整队列） ---- */
const formVisible = ref(false);
const formMode = ref<'create' | 'update'>('create');
const formCapability = ref<Api.Aiplatform.CapabilityConfig | null>(null);
const formTarget = ref<Api.Aiplatform.CapabilityCandidate | null>(null);

function openCreate(config: Api.Aiplatform.CapabilityConfig) {
  formMode.value = 'create';
  formCapability.value = config;
  formTarget.value = null;
  formVisible.value = true;
}

function openEdit(config: Api.Aiplatform.CapabilityConfig, row: Api.Aiplatform.CapabilityCandidate) {
  formMode.value = 'update';
  formCapability.value = config;
  formTarget.value = row;
  formVisible.value = true;
}

/** 写成功统一收口：toast＋回执整队列替换；该能力留痕已载则同步回读。 */
function handleFormSuccess(receipt: Api.Aiplatform.CapabilityCandidate[], mode: 'create' | 'update') {
  const capabilityKey = formCapability.value?.capabilityKey;
  if (!capabilityKey) return;
  window.$message?.success($t(`page.aiplatform.capabilityConfig.success.${mode}`));
  replaceQueue(capabilityKey, receipt);
  if (tracesLoaded[capabilityKey]) loadTraces(capabilityKey);
}

/**
 * 删除：$dialog.warning 二次确认 → DELETE 挂 priority 路径段；允许删空（回执空队列呈现空态）。
 * 错误（404 PRJ_097 等）由 onError 统一透传 toast，行留列不吞。
 */
function handleRemove(config: Api.Aiplatform.CapabilityConfig, row: Api.Aiplatform.CapabilityCandidate) {
  const capabilityKey = config.capabilityKey;
  window.$dialog?.warning({
    title: $t('page.aiplatform.capabilityConfig.confirm.delete'),
    content: $t('page.aiplatform.capabilityConfig.confirm.deleteTip', {
      displayName: config.displayName,
      providerKey: row.providerKey,
      priority: row.priority
    }),
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { data, error } = await fetchDeleteAiplatformCapabilityCandidate(capabilityKey, row.priority);
      if (!error) {
        window.$message?.success($t('page.aiplatform.capabilityConfig.success.delete'));
        replaceQueue(capabilityKey, data ?? []);
        if (tracesLoaded[capabilityKey]) loadTraces(capabilityKey);
      }
    }
  });
}

onMounted(() => {
  if (canRead.value) loadCapabilities();
});
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper">
      <NResult status="403" size="small" :title="$t('page.aiplatform.capabilityConfig.noPermission')" />
    </NCard>

    <template v-else>
      <div v-if="loading && !capabilities.length" class="flex-center min-h-300px">
        <NSpin />
      </div>
      <div v-else class="capability-cards flex-col-stretch gap-16px">
        <CapabilityCard
          v-for="cap in capabilities"
          :key="cap.capabilityKey"
          :config="cap"
          @refresh="handleRefresh"
          @traces="openTraces"
          @create="openCreate"
          @edit="openEdit"
          @remove="handleRemove"
        />
      </div>

      <!-- 新增/编辑候选弹窗（回执整队列替换；失败留窗可重试） -->
      <CandidateFormModal
        v-model:visible="formVisible"
        :mode="formMode"
        :capability="formCapability"
        :target="formTarget"
        @success="handleFormSuccess"
      />

      <!-- 编排留痕抽屉（时间倒序、按变化项过滤；已载则写后同步回读） -->
      <CapabilityTracesDrawer
        v-model:visible="tracesVisible"
        :capability="tracesTarget"
        :traces="tracesByKey[tracesTarget?.capabilityKey ?? ''] ?? []"
        :loading="tracesLoading"
      />
    </template>
  </div>
</template>
