<script setup lang="ts">
/**
 * AI 平台数据标注拒绝 modal（#102）——表单态单弹窗（区别于技能草稿线的回执态双态：
 * 本域详情抽屉任意状态可查且队列含终态行——终态留痕呈现归抽屉回读，modal 无须自带回执面）。
 *
 * 拒绝理由必填（终态留档拒绝须有据——前端 trim 拦截，空白 400 KNW_010 兜底走 onError
 * 透传）；成功关窗 emit settled——父页刷新队列＋同目标抽屉回读终态事实。失败留表单态
 * 可修正重试（onError 已统一弹透传 message）。
 */
import { computed, ref, watch } from 'vue';
import { NForm, NFormItem, NInput, NModal } from 'naive-ui';
import { fetchRejectAiplatformSedimentDraft } from '@/service/api';
import { $t } from '@/locales';

defineOptions({ name: 'SedimentDraftRejectModal' });

const props = defineProps<{
  /** 拒绝目标（父页行/抽屉动作置入；null 时弹窗空态不渲染）。 */
  draft: Api.Aiplatform.SedimentDraftSummary | null;
}>();

const emit = defineEmits<{
  /** 写后回调（成功/失败均刷新——不判码；ok＝成功，父页另回读同目标抽屉）。 */
  settled: [draftId: string, ok: boolean];
}>();

const visible = defineModel<boolean>('visible', { default: false });

const reason = ref('');
const submitting = ref(false);

watch(visible, val => {
  if (!val) return;
  reason.value = '';
});

/** 必填前端拦截：纯空白禁提交（KNW_010 服务端兜底不触达）。 */
const isValid = computed(() => reason.value.trim() !== '');

async function handlePositiveClick() {
  if (!props.draft || !isValid.value) return false;
  submitting.value = true;
  const { error } = await fetchRejectAiplatformSedimentDraft(props.draft.id, { reason: reason.value.trim() });
  submitting.value = false;
  emit('settled', props.draft.id, !error);
  // 成功关窗（终态呈现归抽屉回读）；失败返回 false 留表单态可修正重试
  return !error;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="$t('page.aiplatform.sedimentDraft.rejectModal.title')"
    preset="dialog"
    :positive-text="$t('page.aiplatform.sedimentDraft.rejectModal.confirm')"
    :negative-text="$t('common.cancel')"
    :positive-button-props="{ disabled: !isValid, loading: submitting }"
    @positive-click="handlePositiveClick"
  >
    <NForm v-if="draft" label-placement="top" class="pt-12px">
      <NFormItem :label="$t('page.aiplatform.sedimentDraft.rejectModal.reason')" required>
        <NInput
          v-model:value="reason"
          type="textarea"
          :rows="3"
          :placeholder="$t('page.aiplatform.sedimentDraft.rejectModal.reasonPlaceholder')"
        />
      </NFormItem>
    </NForm>
  </NModal>
</template>
