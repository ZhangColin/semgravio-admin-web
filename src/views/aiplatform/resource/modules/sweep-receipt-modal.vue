<script setup lang="ts">
/**
 * AI 平台手动清扫回执 modal（#108，BFF #128 镜像 aiplatform #489/ADR-0045）——reclaim-receipt-modal
 * 先例：$dialog 确认与请求收口在父页，本弹窗纯回执态。
 *
 * 票面语义红线：
 * - registryReachable=false＝库不可达一刀未动——error 警示如实呈报（不重试、不虚拟处置项）；
 * - items 逐项处置全量可审计：SWEPT/SKIPPED/FAILED 分色 tag＋skipReason 三因端侧映射
 *   （SWEPT/FAILED 恒 '-'——只有跳过才有原因）＋resourceCreatedAt 在册项 null '-';
 * - 计数四件（收编容器/收编卷/跳过/删除未成）与 items 逐项同源一致（服务端口径，前端不另算）。
 * 错误（500 WSP_002 docker CLI 失败——未执行完不留痕）走 onError 透传 toast，不至此。
 */
import { NAlert, NModal, NTag } from 'naive-ui';
import {
  resourceSweepDispositionLabel,
  resourceSweepDispositionTagColor,
  resourceSweepKindLabel,
  resourceSweepSkipReasonLabel
} from '@/constants/aiplatform';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';

defineOptions({ name: 'AiplatformSweepReceiptModal' });

defineProps<{
  /** 清扫回执（父页 $dialog 确认→请求成功后置入；null 时弹窗空态不渲染）。 */
  receipt: Api.Aiplatform.ResourceSweepResponse | null;
}>();

const emit = defineEmits<{
  /** 弹窗关闭（positive 收口）——父页回读大盘（lastSweep 定格＋orphans 如实变化）。 */
  closed: [];
}>();

const visible = defineModel<boolean>('visible', { default: false });

function onUpdateShow(show: boolean) {
  if (!show) emit('closed');
}
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="$t('page.aiplatform.resource.sweep.receiptTitle')"
    preset="dialog"
    :positive-text="$t('page.aiplatform.resource.sweep.done')"
    style="width: 720px"
    @update:show="onUpdateShow"
  >
    <div v-if="receipt" class="flex-col-stretch gap-12px pt-8px">
      <!-- 库不可达＝一刀未动如实呈报（不重试、不虚拟处置项） -->
      <NAlert v-if="!receipt.registryReachable" type="error" :show-icon="false">
        {{ $t('page.aiplatform.resource.sweep.registryUnreachable') }}
      </NAlert>

      <div class="grid grid-cols-[110px_1fr] gap-x-12px gap-y-8px text-14px">
        <span class="text-right text-#999">{{ $t('page.aiplatform.resource.sweep.operator') }}</span>
        <span>{{ receipt.operatorName ?? '-' }}</span>
        <span class="text-right text-#999">{{ $t('page.aiplatform.resource.sweep.sweptAt') }}</span>
        <span>{{ formatDateTime(receipt.sweptAt) }}</span>
        <span class="text-right text-#999">{{ $t('page.aiplatform.resource.sweep.graceLine') }}</span>
        <span>{{ formatDateTime(receipt.graceLine) }}</span>
        <span class="text-right text-#999">{{ $t('page.aiplatform.resource.sweep.sweptContainers') }}</span>
        <span>{{ receipt.sweptContainers }}</span>
        <span class="text-right text-#999">{{ $t('page.aiplatform.resource.sweep.sweptVolumes') }}</span>
        <span>{{ receipt.sweptVolumes }}</span>
        <span class="text-right text-#999">{{ $t('page.aiplatform.resource.sweep.skippedCount') }}</span>
        <span>{{ receipt.skippedCount }}</span>
        <span class="text-right text-#999">{{ $t('page.aiplatform.resource.sweep.failedCount') }}</span>
        <span>{{ receipt.failedCount }}</span>
      </div>

      <!-- 逐项处置（动了没动都可审计；空态＝一刀未动的如实面） -->
      <div>
        <div class="mb-8px font-600">{{ $t('page.aiplatform.resource.sweep.items') }}</div>
        <NEmpty
          v-if="receipt.items.length === 0"
          size="small"
          :description="$t('page.aiplatform.resource.sweep.itemsEmpty')"
        />
        <div v-else class="sweep-items flex-col-stretch gap-6px">
          <div
            v-for="(item, index) in receipt.items"
            :key="`${item.kind}-${item.identifier}-${index}`"
            class="grid grid-cols-[52px_1fr_76px_92px_150px] items-center gap-x-8px text-13px"
          >
            <span>{{ $t(resourceSweepKindLabel[item.kind]) }}</span>
            <span class="break-all font-mono">{{ item.identifier }}</span>
            <span>
              <NTag :type="resourceSweepDispositionTagColor[item.disposition]" size="small">
                {{ $t(resourceSweepDispositionLabel[item.disposition]) }}
              </NTag>
            </span>
            <span>
              <NTag v-if="item.skipReason" size="small">
                {{ $t(resourceSweepSkipReasonLabel[item.skipReason]) }}
              </NTag>
              <span v-else class="text-#999">-</span>
            </span>
            <span class="text-12px text-#999">{{ item.resourceCreatedAt ? formatDateTime(item.resourceCreatedAt) : '-' }}</span>
          </div>
        </div>
      </div>
    </div>
  </NModal>
</template>
