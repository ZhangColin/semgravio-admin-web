<script setup lang="tsx">
/**
 * 配置创建/更新共用弹窗（#111）——升模型版本/换供应商＝改指向而绑定自动跟上的维护入口。
 *
 * 创建：configKey＋providerKey（**先建供应商账号再挂配置**——供应商账号不存在 400 PRJ_071 透传）＋modelName
 * ＋displayName（可空＝回落语义键）＋enabled（缺省开）＋thinkingEnabled（缺省 false＝显式关）。
 * 更新三肢**不同语义**：configKey 固定显（寻址键不可改）、providerKey/modelName **终态替换预填**、
 * displayName **空＝清空回落**（表单明示——与供应商账号 apiKey「留空＝保持」有意不同：清空无副作用）、
 * enabled/thinkingEnabled 开关**预填显式传**（停用配置换指向不被意外复启、开思考配置换模型名
 * 不被意外关）。#128 输入模态：多选标签输入（可增删与自定义），创建/更新提交**始终显式携带
 * inputModalities 数组**——清空提交 []（绝不归一 null/省略，更新态 []＝清空、null/缺省＝保持
 * 现值），未修改提交当前数组。回滚入口＝按留痕旧值快照预填（行在＝本表单编辑、行已删＝本表单
 * 创建按旧值重建——配置域无 apiKey 肢，旧值六件全可恢复）。回执不消费：成功关窗 emit 回父页
 * （toast＋刷新）；失败保持弹窗可修正重试（onError 已统一透传——PRJ_066/068/070/071 不判码）。
 */
import { computed, reactive, ref, watch } from 'vue';
import { NForm, NFormItem, NInput, NModal, NSwitch } from 'naive-ui';
import { fetchCreateAiplatformModelConfig, fetchUpdateAiplatformModelConfig } from '@/service/api';
import { $t } from '@/locales';
import { trimmedOrNull } from '@/utils/common';
import ModalityTagInput from '../../modules/modality-tag-input.vue';

defineOptions({ name: 'ConfigFormModal' });

/** 表单预填形（行现值或留痕旧值快照——index.vue ConfigPrefill 同构）。 */
interface ConfigPrefill {
  providerKey: string;
  modelName: string;
  displayName: string | null;
  enabled: boolean;
  thinkingEnabled: boolean;
  inputModalities: string[];
}

const props = defineProps<{
  /** 表单模式：create＝空表单（或回滚重建预填）；update＝按 prefill 预填（可为留痕回滚旧值）。 */
  mode: 'create' | 'update';
  /** 寻址键（update＝行 configKey 固定显；create＝回滚重建时的痕主体 configKey，常规创建 null）。 */
  target: { configKey: string } | null;
  /** 预填源（行现值或留痕旧值快照；null＝常规创建空表单）。 */
  prefill: ConfigPrefill | null;
}>();

const emit = defineEmits<{
  /** 创建/更新成功（父页 toast＋刷新；回执行不消费）。 */
  success: [mode: 'create' | 'update'];
}>();

const visible = defineModel<boolean>('visible', { default: false });

const model = reactive({
  configKey: '',
  providerKey: '',
  modelName: '',
  displayName: '',
  enabled: true,
  thinkingEnabled: false,
  inputModalities: [] as string[]
});
const submitting = ref(false);

watch(visible, val => {
  if (!val) return;
  // 预填源三态：回滚重建（configKey＋五肢旧值）/ 常规创建（空）/ 编辑或回滚编辑（target＋prefill）
  model.configKey = props.target?.configKey ?? '';
  model.providerKey = props.prefill?.providerKey ?? '';
  model.modelName = props.prefill?.modelName ?? '';
  model.displayName = props.prefill?.displayName ?? '';
  model.enabled = props.prefill?.enabled ?? true;
  model.thinkingEnabled = props.prefill?.thinkingEnabled ?? false;
  // 输入模态：预填即复制数组（旧 null/缺省按空数组＝清空处理）
  model.inputModalities = [...(props.prefill?.inputModalities ?? [])];
});

/** configKey（仅常规创建可输）/providerKey/modelName 必填非空白（PRJ_068/070/071 前端先行拦截，服务端兜底）；displayName 可空（清空回落语义）。 */
const isValid = computed(() => {
  const base = model.providerKey.trim().length > 0 && model.modelName.trim().length > 0;
  return props.target ? base : base && model.configKey.trim().length > 0;
});

async function handleConfirm() {
  if (!isValid.value) return false;
  submitting.value = true;
  const { error } =
    props.mode === 'create'
      ? await fetchCreateAiplatformModelConfig({
          configKey: (props.target?.configKey ?? model.configKey).trim(),
          providerKey: model.providerKey.trim(),
          modelName: model.modelName.trim(),
          displayName: trimmedOrNull(model.displayName),
          enabled: model.enabled,
          thinkingEnabled: model.thinkingEnabled,
          // 创建同样发显式数组（空＝[]，不省略）
          inputModalities: [...model.inputModalities]
        })
      : await fetchUpdateAiplatformModelConfig(props.target!.configKey, {
          providerKey: model.providerKey.trim(),
          modelName: model.modelName.trim(),
          displayName: trimmedOrNull(model.displayName),
          enabled: model.enabled,
          thinkingEnabled: model.thinkingEnabled,
          // 显式数组：清空发 []（非 null/省略）；未修改发当前数组
          inputModalities: [...model.inputModalities]
        });
  submitting.value = false;
  if (!error) {
    visible.value = false;
    emit('success', props.mode);
    return true;
  }
  // 失败保持弹窗（onError 已统一透传 toast——PRJ_066/068/070/071 不判码）
  return false;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="$t(mode === 'create' ? 'page.aiplatform.modelConfig.form.createTitle' : 'page.aiplatform.modelConfig.form.updateTitle')"
    preset="dialog"
    :positive-text="$t(mode === 'create' ? 'page.aiplatform.modelConfig.form.createConfirm' : 'page.aiplatform.modelConfig.form.updateConfirm')"
    :negative-text="$t('common.cancel')"
    :positive-button-props="{ disabled: !isValid, loading: submitting }"
    @positive-click="handleConfirm"
  >
    <NForm label-placement="top" :show-feedback="false" class="flex-col-stretch gap-12px pt-8px">
      <NFormItem v-if="mode === 'create' && !target" :label="$t('page.aiplatform.modelConfig.form.configKey')" required>
        <NInput
          v-model:value="model.configKey"
          :placeholder="$t('page.aiplatform.modelConfig.form.configKeyPlaceholder')"
          class="w-full"
        />
      </NFormItem>
      <NFormItem v-else :label="$t('page.aiplatform.modelConfig.form.configKey')">
        <!-- 寻址键不可改（PUT 挂路径段；回滚重建＝痕主体键定格）——固定显 mono 直读 -->
        <span class="break-all font-mono">{{ model.configKey }}</span>
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.modelConfig.form.providerKey')" required>
        <div class="w-full flex-col-stretch gap-4px">
          <NInput
            v-model:value="model.providerKey"
            :placeholder="$t('page.aiplatform.modelConfig.form.providerKeyPlaceholder')"
            class="w-full"
          />
          <div class="text-12px text-gray-400">{{ $t('page.aiplatform.modelConfig.form.providerKeyTip') }}</div>
        </div>
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.modelConfig.form.modelName')" required>
        <NInput
          v-model:value="model.modelName"
          :placeholder="$t('page.aiplatform.modelConfig.form.modelNamePlaceholder')"
          class="w-full"
        />
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.modelConfig.form.displayName')">
        <div class="w-full flex-col-stretch gap-4px">
          <NInput
            v-model:value="model.displayName"
            :placeholder="$t('page.aiplatform.modelConfig.form.displayNamePlaceholder')"
            class="w-full"
          />
          <div class="text-12px text-gray-400">{{ $t('page.aiplatform.modelConfig.form.displayNameTip') }}</div>
        </div>
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.modelConfig.form.enabled')">
        <div class="w-full flex-col-stretch gap-4px">
          <NSwitch v-model:value="model.enabled" />
          <!-- 停用配置语义呈现：不可作新绑定、既有引用保留——页内文案注 -->
          <div class="text-12px text-gray-400">{{ $t('page.aiplatform.modelConfig.form.disableTip') }}</div>
        </div>
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.modelConfig.form.thinkingEnabled')">
        <div class="w-full flex-col-stretch gap-4px">
          <NSwitch v-model:value="model.thinkingEnabled" />
          <!-- 深度思考语义随注：缺省关＝不拖慢首 token；开态影响首轮延迟/质量/token -->
          <div class="text-12px text-gray-400">{{ $t('page.aiplatform.modelConfig.form.thinkingTip') }}</div>
        </div>
      </NFormItem>
      <!-- 输入模态（#128）：多选标签输入，可增删与自定义；空＝未填（当作不支持看图） -->
      <NFormItem :label="$t('page.aiplatform.modelConfig.form.inputModalities')">
        <div class="w-full flex-col-stretch gap-4px">
          <ModalityTagInput
            v-model:value="model.inputModalities"
            :placeholder="$t('page.aiplatform.modelConfig.form.inputModalitiesPlaceholder')"
          />
          <div class="text-12px text-gray-400">{{ $t('page.aiplatform.modelConfig.form.inputModalitiesTip') }}</div>
        </div>
      </NFormItem>
    </NForm>
  </NModal>
</template>
