<script setup lang="ts">
/**
 * AI 平台一键回收回执 modal（#105，BFF #129 镜像 aiplatform #490/ADR-0045）——项目级/工作区级
 * 两端点同形回执共用呈现（skill-draft-promote-receipt-modal 先例：$dialog 确认与请求收口在父页，
 * 本弹窗纯回执态）。
 *
 * 票面语义红线：
 * - UNKNOWN 不算清——任一面 RESIDUE/UNKNOWN → residueFree=false，如实呈现「回收未全成、
 *   残留归收编通道」，不得当成功静默；
 * - RESIDUE 如实红不报错重试——只展示「残留待收编」提示，不提供重试按钮（仅「知道了」收口）；
 * - 工作区级 projectRow 恒 UNTOUCHED 如实分示（非清非残留）。
 * 错误（404 PRJ_001/WSP_001、500 销毁自身失败）走 onError 透传 toast，不至此。
 */
import { NAlert, NModal, NTag } from 'naive-ui';
import { reclaimFaceStatusLabel, reclaimFaceTagColor, reclaimScopeLabel } from '@/constants/aiplatform';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';

defineOptions({ name: 'AiplatformReclaimReceiptModal' });

defineProps<{
  /** 回收回执（父页 $dialog 确认→请求成功后置入；null 时弹窗空态不渲染）。 */
  receipt: Api.Aiplatform.ReclaimResponse | null;
}>();

const visible = defineModel<boolean>('visible', { default: false });

/** 逐面键序（container/volume/registryRow/projectRow——回执四面固定序）。 */
const RECLAIM_FACES = ['container', 'volume', 'registryRow', 'projectRow'] as const;
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="$t('page.aiplatform.reclaim.receiptTitle')"
    preset="dialog"
    :positive-text="$t('page.aiplatform.reclaim.done')"
  >
    <div v-if="receipt" class="flex-col-stretch gap-12px pt-8px">
      <!-- 零残留判据（UNKNOWN 不算清：任一面 RESIDUE/UNKNOWN → residueFree=false 如实红，不当成功静默） -->
      <NAlert :type="receipt.residueFree ? 'success' : 'warning'" :show-icon="false">
        {{ receipt.residueFree ? $t('page.aiplatform.reclaim.allClean') : $t('page.aiplatform.reclaim.residueWarning') }}
      </NAlert>

      <div class="grid grid-cols-[110px_1fr] gap-x-12px gap-y-8px text-14px">
        <span class="text-right text-#999">{{ $t('page.aiplatform.reclaim.scope') }}</span>
        <span>{{ $t(reclaimScopeLabel[receipt.scope]) }}</span>
        <span class="text-right text-#999">{{ $t('page.aiplatform.reclaim.projectId') }}</span>
        <span class="break-all font-mono">{{ receipt.projectId ?? '-' }}</span>
        <span class="text-right text-#999">{{ $t('page.aiplatform.reclaim.workspaceId') }}</span>
        <span class="break-all font-mono">{{ receipt.workspaceId }}</span>
        <span class="text-right text-#999">{{ $t('page.aiplatform.reclaim.runsStopped') }}</span>
        <span>{{ receipt.runsStopped ? $t('page.aiplatform.reclaim.yes') : $t('page.aiplatform.reclaim.no') }}</span>
        <span class="text-right text-#999">{{ $t('page.aiplatform.reclaim.residueFree') }}</span>
        <span>{{ receipt.residueFree ? $t('page.aiplatform.reclaim.yes') : $t('page.aiplatform.reclaim.no') }}</span>
        <span class="text-right text-#999">{{ $t('page.aiplatform.reclaim.operator') }}</span>
        <span>{{ receipt.operatorName ?? '-' }}</span>
        <span class="text-right text-#999">{{ $t('page.aiplatform.reclaim.reclaimedAt') }}</span>
        <span>{{ formatDateTime(receipt.reclaimedAt) }}</span>
      </div>

      <!-- 逐面结果（RESIDUE 如实红不报错重试；工作区级项目面恒 UNTOUCHED 如实分示） -->
      <div>
        <div class="mb-8px font-600">{{ $t('page.aiplatform.reclaim.faces') }}</div>
        <div class="grid grid-cols-[110px_1fr] gap-x-12px gap-y-8px text-14px">
          <template v-for="face in RECLAIM_FACES" :key="face">
            <span class="text-right text-#999">{{ $t(`page.aiplatform.reclaim.face.${face}`) }}</span>
            <span>
              <NTag :type="reclaimFaceTagColor[receipt[face]]" size="small">
                {{ $t(reclaimFaceStatusLabel[receipt[face]]) }}
              </NTag>
            </span>
          </template>
        </div>
      </div>
    </div>
  </NModal>
</template>
