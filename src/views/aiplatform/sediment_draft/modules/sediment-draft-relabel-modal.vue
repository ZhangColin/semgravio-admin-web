<script setup lang="ts">
/**
 * AI 平台数据标注改标签 modal（#102）——在途内调整类别（纯队列分诊修正：不翻终态、不动
 * 正文）。下拉三类（端侧 label 映射）；**同类别幂等 no-op**——选中当前类别即提交禁用
 * （无可变更不发请求，服务端同类别本就 no-op）。
 *
 * 占目标类别在途名额（每项目每 kind 上限 3 跨类别生效）——满 409 KNW_012（信封数字码
 * 2012）：**判码落地提示**「目标类别在途已满，先审结该类别草稿」（本域唯一判业务码分支
 * ——BFF @Operation 文档化的交互侧钉死；其余错误照 onError 透传不判码）。失败留窗可修正；
 * 成功关窗 emit settled（携新 kind）——父页刷新＋同目标抽屉回读。
 */
import { computed, ref, watch } from 'vue';
import { NAlert, NForm, NFormItem, NModal, NSelect } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import { SEDIMENT_RELABEL_FULL_CODE, sedimentDraftKindLabel } from '@/constants/aiplatform';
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
/** 目标类别满 3 提示（409 KNW_012 判码置位——重选类别或重开窗即清）。 */
const fullHint = ref(false);

watch(visible, val => {
  if (!val) return;
  kind.value = props.draft?.kind ?? null;
  fullHint.value = false;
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
  if (error) {
    // 信封数字码＝KNW_012 目标类别在途满——判码落地提示（本域唯一判业务码分支：#56 决策有据例外，
    // admin #124 @Operation 钉死；常量收编 SEDIMENT_RELABEL_FULL_CODE；余错误走 onError 透传）
    const envelope = error.response?.data as { code?: number } | undefined;
    fullHint.value = envelope?.code === SEDIMENT_RELABEL_FULL_CODE;
    return false;
  }
  emit('settled', props.draft.id, true, kind.value);
  return true;
}

/** 重选类别即清满额提示（可修正重试）。 */
function handleKindChange() {
  fullHint.value = false;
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
          @update:value="handleKindChange"
        />
      </NFormItem>
      <!-- 同类别幂等 no-op 提示（当前类别即所选——无需提交） -->
      <span v-if="isSameKind" class="text-13px text-gray-400">
        {{ $t('page.aiplatform.sedimentDraft.relabelModal.sameKind') }}
      </span>
      <!-- 目标类别在途满（KNW_012 判码提示——409 交互侧钉死文案） -->
      <NAlert v-if="fullHint" type="warning" :show-icon="false" class="mt-8px">
        {{ $t('page.aiplatform.sedimentDraft.relabelModal.fullHint') }}
      </NAlert>
    </NForm>
  </NModal>
</template>
