<script setup lang="ts">
/**
 * AI 平台数据标注改标签 modal（#102 初建；#119 拆在途名额上限与 KNW_012）——在途内调整类别
 * （纯队列分诊修正：不翻终态、不动正文、不占名额）。下拉三类（端侧 label 映射）；**同类别幂等
 * no-op**——选中当前类别即提交禁用（无可变更不发请求，服务端同类别本就 no-op）。
 *
 * 失败走 onError 统一透传 toast、无条件刷新队列（解他端审结 stale）并留窗可修正；
 * 成功关窗 emit settled（携新 kind）——父页刷新＋同目标抽屉回读。
 */
import { computed, ref, watch } from 'vue';
import { NForm, NFormItem, NModal, NSelect } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import { sedimentDraftKindLabel } from '@/constants/aiplatform';
import { fetchRelabelAiplatformSedimentDraft } from '@/service/api';
import { $t } from '@/locales';

defineOptions({ name: 'SedimentDraftRelabelModal' });

const props = defineProps<{
  /** 改标签目标（父页行/抽屉动作置入；null 时弹窗空态不渲染）。 */
  draft: Api.Aiplatform.SedimentDraftSummary | null;
}>();

const emit = defineEmits<{
  /** 写后回调（成功/失败均刷新——不判码；ok＝成功携新 kind，父页另回读同目标抽屉）。 */
  settled: [draftId: string, ok: boolean, kind: Api.Aiplatform.SedimentKind | null];
}>();

const visible = defineModel<boolean>('visible', { default: false });

const kind = ref<Api.Aiplatform.SedimentKind | null>(null);
const submitting = ref(false);

watch(visible, val => {
  if (!val) return;
  kind.value = props.draft?.kind ?? null;
});

/** 三类下拉（端侧 label 映射——渲染时翻译）。 */
const kindOptions = computed<SelectOption[]>(() =>
  (['CASE', 'MODULE', 'RULE'] as const).map(value => ({ value, label: $t(sedimentDraftKindLabel[value]) }))
);

/** 同类别幂等 no-op：选中当前类别＝无可变更（提交禁用、不发请求）。 */
const isSameKind = computed(() => !props.draft || kind.value === props.draft.kind);

async function handlePositiveClick() {
  if (!props.draft || !kind.value || isSameKind.value) return false;
  submitting.value = true;
  const { error } = await fetchRelabelAiplatformSedimentDraft(props.draft.id, { kind: kind.value });
  submitting.value = false;
  emit('settled', props.draft.id, !error, error ? null : kind.value);
  return !error;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="$t('page.aiplatform.sedimentDraft.relabelModal.title')"
    preset="dialog"
    :positive-text="$t('page.aiplatform.sedimentDraft.relabelModal.confirm')"
    :negative-text="$t('common.cancel')"
    :positive-button-props="{ disabled: isSameKind, loading: submitting }"
    @positive-click="handlePositiveClick"
  >
    <NForm v-if="draft" label-placement="top" class="pt-12px">
      <NFormItem :label="$t('page.aiplatform.sedimentDraft.relabelModal.kind')" required>
        <NSelect
          v-model:value="kind"
          :options="kindOptions"
          :placeholder="$t('page.aiplatform.sedimentDraft.relabelModal.kindPlaceholder')"
        />
      </NFormItem>
      <!-- 同类别幂等 no-op 提示（当前类别即所选——无需提交） -->
      <span v-if="isSameKind" class="text-13px text-gray-400">
        {{ $t('page.aiplatform.sedimentDraft.relabelModal.sameKind') }}
      </span>
    </NForm>
  </NModal>
</template>
