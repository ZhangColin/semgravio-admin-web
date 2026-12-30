<script setup lang="ts">
/**
 * 合同详情独立页（#141，本地非菜单路由 `/aiplatform/contract/:contractId`，带返回／面包屑、可直达）。
 *
 * 头部：返回合同列表按钮、合同号与状态标签（含「需更新」warning tag）。
 * 顶层所属项目两件（`projectId`/`projectName`，缺档 null，项目名可点击跳项目详情）＋原有详情三段：
 * ① contract 全字段（六态＋needsUpdate＋四预览字段未录入如实 -＋范围快照冻结三段＋冻结金额＋
 *    版本引用（已确认版本号＋遗留 PRD/Demo 双版本）＋双方签署位/落签时点＋版本/创建时点）；
 * ② prdSnapshot——PRD 确认版全文冗余拷贝（pre 原样呈现）；
 * ③ transitions——动作留痕时间线（服务端新→旧直读，六类 actionName/basis/操作者两肢/时间）。
 *
 * 写入口（详情页动作条）：矩阵单点 `availableContractActions`（详情带签署位 → 末边 3→4 双签
 * 可观测门控）∩ 逐写 hasAuth（常规写 contract:write、撤回 contract:withdraw、作废 contract:void
 * ——撤回/作废二次确认＋原因必填在弹窗内收口）。读码 `contract:read` 门控：无码不发请求并呈现
 * 无权提示；详情失败（404 ORD_020 等）原文页内展示。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NResult, NSpin, NTag, NTimeline, NTimelineItem } from 'naive-ui';
import {
  CONTRACT_READ_AUTH,
  availableContractActions,
  contractStatusTagColor,
  contractWriteAuth
} from '@/constants/aiplatform';
import { fetchGetAiplatformContract } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime, formatMoney } from '@/utils/common';
import ContractActionModal from './contract-action-modal.vue';
import ContractRecordModal from './contract-record-modal.vue';

defineOptions({ name: 'AiplatformContractDetail' });

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

const canRead = computed(() => hasAuth(CONTRACT_READ_AUTH));

const contractId = computed(() => {
  const raw = route.params.contractId;
  return Array.isArray(raw) ? (raw[0] ?? '') : String(raw ?? '');
});

const detail = ref<Api.Aiplatform.ContractDetail | null>(null);
const loading = ref(false);
const loadError = ref<string | null>(null);

async function loadDetail() {
  if (!canRead.value || !contractId.value) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformContract(contractId.value);
  loading.value = false;
  if (error) {
    const respData = error.response?.data as { message?: string } | undefined;
    loadError.value = respData?.message ?? error.message;
    detail.value = null;
    return;
  }
  detail.value = data ?? null;
  loadError.value = null;
}

watch(
  contractId,
  () => {
    detail.value = null;
    loadError.value = null;
    loadDetail();
  },
  { immediate: true }
);

watch(canRead, readable => {
  if (readable) loadDetail();
});

function goBack() {
  router.push('/aiplatform/contract');
}

function goProject() {
  const d = detail.value;
  if (d?.projectId) router.push(`/aiplatform/project/${d.projectId}`);
}

function goOrder() {
  const d = detail.value;
  if (d?.contract.orderId) router.push(`/aiplatform/order/${d.contract.orderId}`);
}

/** 动作条＝矩阵（详情含签署位——末边双签门控在此可观测）∩ 逐写 hasAuth。 */
const availableActions = computed(() => {
  const c = detail.value?.contract;
  if (!c) return [];
  return availableContractActions({ status: c.status, partyASigned: c.partyASigned, partyBSigned: c.partyBSigned }).filter(
    action => hasAuth(contractWriteAuth[action])
  );
});

/** 动作条按钮配色（语义：推进主色 / 签署·重录 info / 失败·撤回 warning / 作废 error）。 */
const ACTION_BUTTON_TYPE: Record<Api.Aiplatform.ContractAction, 'primary' | 'info' | 'warning' | 'error'> = {
  advance: 'primary',
  sign: 'info',
  record: 'info',
  fail: 'warning',
  withdraw: 'warning',
  void: 'error'
};

/** 时间线节点色（语义：推进 info / 撤回·失败 warning / 作废 error / 签署 success / 重录 info）。 */
const TRANSITION_TIMELINE_TYPE: Record<Api.Aiplatform.ContractTransitionAction, 'info' | 'success' | 'warning' | 'error'> = {
  1: 'info',
  2: 'warning',
  3: 'error',
  4: 'success',
  5: 'info',
  6: 'error'
};

/* ---- 写弹窗（详情页自持；成功 toast＋回读详情） ---- */
const actionModalVisible = ref(false);
const actionKind = ref<Exclude<Api.Aiplatform.ContractAction, 'record'>>('advance');
const recordModalVisible = ref(false);

const currentContract = computed(() => detail.value?.contract ?? null);

function handleAction(action: Api.Aiplatform.ContractAction) {
  if (action === 'record') {
    recordModalVisible.value = true;
    return;
  }
  actionKind.value = action;
  actionModalVisible.value = true;
}

function handleWriteSuccess(action: Api.Aiplatform.ContractAction) {
  window.$message?.success($t(`page.aiplatform.contract.success.${action}`));
  loadDetail();
}
</script>

<template>
  <div class="aiplatform-contract-detail-page min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper contract-detail-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.contract.noPermission')" />
    </NCard>

    <template v-else>
      <!-- 头部：返回／合同详情＋合同号＋状态 -->
      <NCard :bordered="false" size="small" class="card-wrapper contract-detail-header">
        <div class="flex flex-wrap items-center justify-between gap-12px">
          <div class="flex flex-wrap items-center gap-12px">
            <NButton class="contract-back-btn" size="small" quaternary @click="goBack">
              {{ $t('page.aiplatform.contract.back') }}
            </NButton>
            <span class="contract-detail-title text-16px font-500">
              {{ $t('page.aiplatform.contract.detailTitle') }}
            </span>
            <span v-if="detail" class="contract-detail-no font-mono text-12px text-#999">
              {{ detail.contract.contractNo }}
            </span>
            <NTag
              v-if="detail"
              class="contract-status-tag"
              :type="contractStatusTagColor[detail.contract.status]"
              size="small"
            >
              {{ detail.contract.statusName }}
            </NTag>
            <!-- 「需更新」处置线索：改价/改范围后草稿待重录（record 即清零） -->
            <NTag v-if="detail?.contract.needsUpdate" class="contract-needs-update" type="warning" size="small">
              {{ $t('page.aiplatform.contract.needsUpdate') }}
            </NTag>
          </div>
        </div>
      </NCard>

      <NCard v-if="loading && !detail" :bordered="false" size="small" class="card-wrapper">
        <div class="flex-center min-h-200px">
          <NSpin />
        </div>
      </NCard>

      <NCard v-else-if="loadError && !detail" :bordered="false" size="small" class="card-wrapper contract-detail-error">
        <NResult
          status="error"
          size="small"
          :title="$t('page.aiplatform.contract.loadErrorTitle')"
          :description="loadError"
        />
      </NCard>

      <NCard v-else-if="detail" :bordered="false" size="small" class="card-wrapper contract-detail-body">
        <div class="flex-col-stretch gap-16px">
          <!-- 动作条：矩阵含末边双签可观测门控；逐写 hasAuth（撤回/作废独立码） -->
          <div v-if="availableActions.length" class="action-row contract-action-row flex flex-wrap gap-8px">
            <NButton
              v-for="action in availableActions"
              :key="action"
              :type="ACTION_BUTTON_TYPE[action]"
              :ghost="action === 'sign' || action === 'record' || action === 'withdraw'"
              size="small"
              @click="handleAction(action)"
            >
              {{ $t(`page.aiplatform.contract.action.${action}`) }}
            </NButton>
          </div>

          <!-- 一、合同全字段（顶层所属项目两件＋contract 全字段含范围快照冻结面） -->
          <div>
            <div class="mb-8px font-600">{{ $t('page.aiplatform.contract.drawer.basic') }}</div>
            <div class="contract-basic-grid grid grid-cols-[120px_1fr] gap-x-16px gap-y-10px text-14px">
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.projectId') }}</span>
              <span class="contract-project-id break-all font-mono">{{ detail.projectId ?? '-' }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.projectName') }}</span>
              <span>
                <NButton
                  v-if="detail.projectName && detail.projectId"
                  text
                  type="primary"
                  class="contract-project-link"
                  @click="goProject"
                >
                  {{ detail.projectName }}
                </NButton>
                <span v-else-if="detail.projectName">{{ detail.projectName }}</span>
                <span v-else class="text-#999">-</span>
              </span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.contractId') }}</span>
              <span class="break-all font-mono">{{ detail.contract.id }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.contractNo') }}</span>
              <span class="font-mono">{{ detail.contract.contractNo }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.orderId') }}</span>
              <span>
                <NButton text type="primary" class="contract-order-link" @click="goOrder">
                  <span class="break-all font-mono">{{ detail.contract.orderId }}</span>
                </NButton>
              </span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.status') }}</span>
              <span class="flex items-center gap-8px">
                <NTag :type="contractStatusTagColor[detail.contract.status]" size="small">
                  {{ detail.contract.statusName }}
                </NTag>
                <NTag v-if="detail.contract.needsUpdate" type="warning" size="small">
                  {{ $t('page.aiplatform.contract.needsUpdate') }}
                </NTag>
              </span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.version') }}</span>
              <span>{{ detail.contract.version }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.amount') }}</span>
              <span>{{ formatMoney(detail.contract.amount) }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.drawer.confirmedVersionNo') }}</span>
              <span>{{ detail.contract.confirmedVersionNo ?? '-' }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.drawer.prdVersionNo') }}</span>
              <span>{{ detail.contract.prdVersionNo ?? '-' }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.drawer.demoVersionNo') }}</span>
              <span>{{ detail.contract.demoVersionNo ?? '-' }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.drawer.partyA') }}</span>
              <span>{{ detail.contract.partyA ?? '-' }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.drawer.partyB') }}</span>
              <span>{{ detail.contract.partyB ?? '-' }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.drawer.projectScope') }}</span>
              <span>{{ detail.contract.projectScope ?? '-' }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.drawer.paymentPlan') }}</span>
              <span>{{ detail.contract.paymentPlan ?? '-' }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.drawer.partyASigned') }}</span>
              <span>
                {{ detail.contract.partyASigned ? $t('page.aiplatform.contract.drawer.signedYes') : $t('page.aiplatform.contract.drawer.signedNo') }}
                <template v-if="detail.contract.partyASignedAt">（{{ formatDateTime(detail.contract.partyASignedAt) }}）</template>
              </span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.drawer.partyBSigned') }}</span>
              <span>
                {{ detail.contract.partyBSigned ? $t('page.aiplatform.contract.drawer.signedYes') : $t('page.aiplatform.contract.drawer.signedNo') }}
                <template v-if="detail.contract.partyBSignedAt">（{{ formatDateTime(detail.contract.partyBSignedAt) }}）</template>
              </span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.createdAt') }}</span>
              <span>{{ formatDateTime(detail.contract.createdAt) }}</span>
            </div>
          </div>

          <!-- 范围快照冻结三段（创建/重录时取订单范围文本定格，此后不漂移——冻结集非空直读） -->
          <div class="contract-scope-section">
            <div class="mb-8px font-600">{{ $t('page.aiplatform.contract.drawer.scopeSnapshot') }}</div>
            <div class="grid grid-cols-[120px_1fr] gap-x-16px gap-y-10px text-14px">
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.drawer.scopeDeliverables') }}</span>
              <span class="whitespace-pre-wrap">{{ detail.contract.scopeDeliverables }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.drawer.scopeAcceptance') }}</span>
              <span class="whitespace-pre-wrap">{{ detail.contract.scopeAcceptance }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.contract.drawer.scopeTimeline') }}</span>
              <span class="whitespace-pre-wrap">{{ detail.contract.scopeTimeline }}</span>
            </div>
          </div>

          <!-- 二、PRD 确认版全文（冗余拷贝，报价/录内容的依据面） -->
          <div class="contract-prd-section">
            <div class="mb-8px font-600">{{ $t('page.aiplatform.contract.drawer.prdSnapshot') }}</div>
            <pre class="max-h-320px overflow-auto whitespace-pre-wrap rounded-8px bg-#f5f5f5 p-12px text-13px leading-6">{{ detail.prdSnapshot }}</pre>
          </div>

          <!-- 三、动作留痕时间线（服务端新→旧直读；非迁移动作 from=to 如实呈现） -->
          <div class="contract-transitions-section">
            <div class="mb-8px font-600">{{ $t('page.aiplatform.contract.drawer.transitions') }}</div>
            <div v-if="detail.transitions.length" class="pt-8px">
              <NTimeline size="large">
                <NTimelineItem
                  v-for="(trace, i) in detail.transitions"
                  :key="`${trace.createdAt}-${i}`"
                  :type="TRANSITION_TIMELINE_TYPE[trace.action]"
                  :time="formatDateTime(trace.createdAt)"
                >
                  <div class="flex items-center gap-8px">
                    <NTag size="small">{{ trace.actionName }}</NTag>
                    <span class="text-13px">{{ trace.fromStatusName }} → {{ trace.toStatusName }}</span>
                  </div>
                  <div class="mt-2px text-13px">{{ trace.basis }}</div>
                  <div class="mt-2px text-12px text-gray-400">
                    {{ trace.operatorName }}
                    <span class="font-mono">{{ trace.operatorId }}</span>
                  </div>
                </NTimelineItem>
              </NTimeline>
            </div>
            <span v-else class="text-13px text-gray-400">{{ $t('page.aiplatform.contract.drawer.transitionsEmpty') }}</span>
          </div>
        </div>
      </NCard>

      <!-- 写弹窗（独立页自持；成功 toast＋回读详情；撤回/作废二次确认在 action-modal 内收口） -->
      <ContractActionModal
        v-model:visible="actionModalVisible"
        :action="actionKind"
        :contract="currentContract"
        @success="handleWriteSuccess"
      />
      <ContractRecordModal v-model:visible="recordModalVisible" :contract="currentContract" @success="handleWriteSuccess('record')" />
    </template>
  </div>
</template>
