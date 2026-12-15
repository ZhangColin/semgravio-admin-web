<script setup lang="ts">
/**
 * 能力配置候选新增/编辑共用弹窗（#125）——新增：providerKey 必填（缺 400 PRJ_096）、priority
 * 留空＝追加队尾（显式 1..队尾+1 插位，越界 400 PRJ_098）、enabled 缺省 true；编辑：providerKey
 * 留空＝保持现值（命令肢 null）、priority 留空＝保持当前队列序（显式数字＝移动目标序）、enabled
 * 预填现值显式提交（换账号不存在 400 PRJ_071／重复 409 PRJ_099）。写成功由父页收口 toast＋
 * 回执整队列替换；失败留窗可重试（错误信封由 onError 统一透传原文）。
 */
import { computed, reactive, ref, watch } from 'vue';
import { NForm, NFormItem, NInput, NInputNumber, NModal, NSwitch } from 'naive-ui';
import { fetchCreateAiplatformCapabilityCandidate, fetchUpdateAiplatformCapabilityCandidate } from '@/service/api';
import { $t } from '@/locales';
import { trimmedOrNull } from '@/utils/common';

defineOptions({ name: 'CapabilityCandidateFormModal' });

const props = defineProps<{
  mode: 'create' | 'update';
  /** 目标能力卡（capabilityKey 寻址）。 */
  capability: Api.Aiplatform.CapabilityConfig | null;
  /** 编辑目标候选（priority 寻址＋现值预填）；新增态 null。 */
  target: Api.Aiplatform.CapabilityCandidate | null;
}>();

const emit = defineEmits<{
  /** 写成功（回执＝整队列；父页 toast＋整队列替换＋刷已载留痕）。 */
  success: [receipt: Api.Aiplatform.CapabilityCandidate[], mode: 'create' | 'update'];
}>();

const visible = defineModel<boolean>('visible', { default: false });

const form = reactive({
  providerKey: '',
  priority: null as number | null,
  enabled: true
});
const submitting = ref(false);

watch(visible, val => {
  if (!val) return;
  form.providerKey = '';
  form.priority = null;
  form.enabled = props.mode === 'update' ? (props.target?.enabled ?? true) : true;
});

const formValid = computed(() => props.mode === 'update' || form.providerKey.trim().length > 0);

const titleKey = computed<App.I18n.I18nKey>(() =>
  props.mode === 'create'
    ? 'page.aiplatform.capabilityConfig.form.createTitle'
    : 'page.aiplatform.capabilityConfig.form.updateTitle'
);
const confirmKey = computed<App.I18n.I18nKey>(() =>
  props.mode === 'create'
    ? 'page.aiplatform.capabilityConfig.form.createConfirm'
    : 'page.aiplatform.capabilityConfig.form.updateConfirm'
);
const providerPlaceholder = computed(() =>
  props.mode === 'create'
    ? $t('page.aiplatform.capabilityConfig.form.providerKeyPlaceholder')
    : $t('page.aiplatform.capabilityConfig.form.providerKeyUpdatePlaceholder', {
        providerKey: props.target?.providerKey ?? ''
      })
);
const priorityPlaceholder = computed(() =>
  props.mode === 'create'
    ? $t('page.aiplatform.capabilityConfig.form.priorityCreatePlaceholder')
    : $t('page.aiplatform.capabilityConfig.form.priorityUpdatePlaceholder', {
        priority: props.target?.priority ?? ''
      })
);
const priorityTip = computed(() =>
  props.mode === 'create'
    ? $t('page.aiplatform.capabilityConfig.form.priorityCreateTip')
    : $t('page.aiplatform.capabilityConfig.form.priorityUpdateTip')
);
const enabledTip = computed(() =>
  props.mode === 'create'
    ? $t('page.aiplatform.capabilityConfig.form.enabledCreateTip')
    : $t('page.aiplatform.capabilityConfig.form.enabledUpdateTip')
);

async function handleConfirm() {
  if (!formValid.value || !props.capability || (props.mode === 'update' && !props.target)) return false;
  const capabilityKey = props.capability.capabilityKey;
  submitting.value = true;
  const { data, error } =
    props.mode === 'create'
      ? await fetchCreateAiplatformCapabilityCandidate(capabilityKey, {
          providerKey: form.providerKey.trim(),
          priority: form.priority,
          enabled: form.enabled
        })
      : await fetchUpdateAiplatformCapabilityCandidate(capabilityKey, props.target!.priority, {
          providerKey: trimmedOrNull(form.providerKey),
          enabled: form.enabled,
          priority: form.priority
        });
  submitting.value = false;
  if (!error) {
    visible.value = false;
    emit('success', data ?? [], props.mode);
    return true;
  }
  // 失败：onError 已统一透传后端原文；返回 false 保留弹窗可修正重试
  return false;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="$t(titleKey)"
    preset="dialog"
    :positive-text="$t(confirmKey)"
    :negative-text="$t('common.cancel')"
    :positive-button-props="{ disabled: !formValid, loading: submitting }"
    @positive-click="handleConfirm"
  >
    <NForm label-placement="top" :show-feedback="false" class="flex-col-stretch gap-12px pt-8px">
      <NFormItem :label="$t('page.aiplatform.capabilityConfig.form.providerKey')" :required="mode === 'create'">
        <NInput v-model:value="form.providerKey" :placeholder="providerPlaceholder" class="w-full" />
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.capabilityConfig.form.priority')">
        <div class="w-full flex-col-stretch gap-4px">
          <NInputNumber
            v-model:value="form.priority"
            :min="1"
            :precision="0"
            clearable
            :placeholder="priorityPlaceholder"
            class="w-full"
          />
          <div class="text-12px text-gray-400">{{ priorityTip }}</div>
        </div>
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.capabilityConfig.form.enabled')">
        <div class="w-full flex-col-stretch gap-4px">
          <NSwitch v-model:value="form.enabled" />
          <div class="text-12px text-gray-400">{{ enabledTip }}</div>
        </div>
      </NFormItem>
    </NForm>
  </NModal>
</template>
