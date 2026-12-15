<script lang="tsx">
export interface ProviderAccountFormTarget {
  providerKey: string;
  currentVendor: string;
  vendor: string;
  baseUrl: string;
  enabled: boolean;
}
</script>

<script setup lang="tsx">
/**
 * 供应商账号创建/更新共用弹窗（#88 初建；#119 增 vendor）——apiKey 全量明文输入＝**写面唯一明文口**
 * （读面/留痕一律掩码，全链铁律；无「显示明文」交互是设计而非缺陷）。
 *
 * 创建（5 件）：providerKey＋vendor（留空＝providerKey 同值；同供应商多账号显式同填）＋baseUrl＋
 * apiKey（null/空白＝暂不配置）＋enabled（缺省开）；更新（4 件）：providerKey 固定显（寻址键不可改）、
 * vendor 留空＝保持现值（placeholder 明示现值，填新值＝切换归一）、baseUrl **预填终态替换**、
 * apiKey 留空＝保持现值（placeholder 明示——掩码回显的必然对偶，防「读一次即丢 key」）、enabled
 * 开关**预填显式传**（停用供应商账号换 key 不被意外复启）。回滚入口＝按留痕旧值快照预填（含 oldVendor；
 * apiKey 除外——留痕只有掩码须重输全量）。回执不消费：成功关窗 emit 回父页（toast＋刷新）；
 * 失败保持弹窗可修正重试（onError 已统一透传——PRJ_067/069/087 不判码）。换 key/地址即时生效不重启。
 */
import { computed, reactive, ref, watch } from 'vue';
import { NForm, NFormItem, NInput, NModal, NSwitch } from 'naive-ui';
import { fetchCreateAiplatformProviderAccount, fetchUpdateAiplatformProviderAccount } from '@/service/api';
import { $t } from '@/locales';
import { trimmedOrNull } from '@/utils/common';

defineOptions({ name: 'ProviderAccountFormModal' });

const props = defineProps<{
  /** 表单模式：create＝空表单五件；update＝按 target 预填（target.vendor/baseUrl/enabled 可为留痕回滚旧值）。 */
  mode: 'create' | 'update';
  /** 更新目标（providerKey 寻址＋currentVendor 现值提示＋vendor/baseUrl/enabled 预填源；创建传 null）。 */
  target: ProviderAccountFormTarget | null;
}>();

const emit = defineEmits<{
  /** 创建/更新成功（父页 toast＋刷新；回执掩码行不消费）。 */
  success: [mode: 'create' | 'update'];
}>();

const visible = defineModel<boolean>('visible', { default: false });

const model = reactive({
  providerKey: '',
  vendor: '',
  baseUrl: '',
  apiKey: '',
  enabled: true
});
const submitting = ref(false);

watch(visible, val => {
  if (!val) return;
  if (props.mode === 'update') {
    // 预填终态替换；vendor 编辑默认空（留空＝保持现值；回滚带 oldVendor 预填）；apiKey 恒不预填
    model.providerKey = props.target?.providerKey ?? '';
    model.vendor = props.target?.vendor ?? '';
    model.baseUrl = props.target?.baseUrl ?? '';
    model.apiKey = '';
    model.enabled = props.target?.enabled ?? true;
  } else {
    model.providerKey = '';
    model.vendor = '';
    model.baseUrl = '';
    model.apiKey = '';
    model.enabled = true;
  }
});

/** providerKey/baseUrl 必填非空白（PRJ_069 前端先行拦截，服务端兜底）；vendor/apiKey 可空（缺省语义见 placeholder）。 */
const isValid = computed(() => {
  const base = model.baseUrl.trim().length > 0;
  return props.mode === 'create' ? base && model.providerKey.trim().length > 0 : base;
});

async function handleConfirm() {
  if (!isValid.value) return false;
  submitting.value = true;
  const { error } =
    props.mode === 'create'
      ? await fetchCreateAiplatformProviderAccount({
          providerKey: model.providerKey.trim(),
          vendor: trimmedOrNull(model.vendor),
          baseUrl: model.baseUrl.trim(),
          apiKey: trimmedOrNull(model.apiKey),
          enabled: model.enabled
        })
      : await fetchUpdateAiplatformProviderAccount(props.target!.providerKey, {
          vendor: trimmedOrNull(model.vendor),
          baseUrl: model.baseUrl.trim(),
          apiKey: trimmedOrNull(model.apiKey),
          enabled: model.enabled
        });
  submitting.value = false;
  if (!error) {
    visible.value = false;
    emit('success', props.mode);
    return true;
  }
  // 失败保持弹窗（onError 已统一透传 toast——PRJ_067/069/087 不判码）
  return false;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="$t(mode === 'create' ? 'page.aiplatform.providerAccount.form.createTitle' : 'page.aiplatform.providerAccount.form.updateTitle')"
    preset="dialog"
    :positive-text="$t(mode === 'create' ? 'page.aiplatform.providerAccount.form.createConfirm' : 'page.aiplatform.providerAccount.form.updateConfirm')"
    :negative-text="$t('common.cancel')"
    :positive-button-props="{ disabled: !isValid, loading: submitting }"
    @positive-click="handleConfirm"
  >
    <NForm label-placement="top" :show-feedback="false" class="flex-col-stretch gap-12px pt-8px">
      <NFormItem v-if="mode === 'create'" :label="$t('page.aiplatform.providerAccount.form.providerKey')" required>
        <NInput
          v-model:value="model.providerKey"
          :placeholder="$t('page.aiplatform.providerAccount.form.providerKeyPlaceholder')"
          class="w-full"
        />
      </NFormItem>
      <NFormItem v-else :label="$t('page.aiplatform.providerAccount.form.providerKey')">
        <!-- 寻址键不可改（PUT 挂路径段）——固定显 mono 直读 -->
        <span class="break-all font-mono">{{ model.providerKey }}</span>
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.providerAccount.form.vendor')">
        <NInput
          v-model:value="model.vendor"
          :placeholder="
            mode === 'create'
              ? $t('page.aiplatform.providerAccount.form.vendorCreatePlaceholder')
              : $t('page.aiplatform.providerAccount.form.vendorUpdatePlaceholder', { vendor: props.target?.currentVendor ?? '' })
          "
          class="w-full"
        />
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.providerAccount.form.baseUrl')" required>
        <NInput
          v-model:value="model.baseUrl"
          :placeholder="$t('page.aiplatform.providerAccount.form.baseUrlPlaceholder')"
          class="w-full"
        />
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.providerAccount.form.apiKey')">
        <div class="w-full flex-col-stretch gap-4px">
          <NInput
            v-model:value="model.apiKey"
            :placeholder="$t(mode === 'create' ? 'page.aiplatform.providerAccount.form.apiKeyCreatePlaceholder' : 'page.aiplatform.providerAccount.form.apiKeyUpdatePlaceholder')"
            class="w-full"
          />
          <div class="text-12px text-gray-400">{{ $t('page.aiplatform.providerAccount.form.effectTip') }}</div>
        </div>
      </NFormItem>
      <NFormItem :label="$t('page.aiplatform.providerAccount.form.enabled')">
        <NSwitch v-model:value="model.enabled" />
      </NFormItem>
    </NForm>
  </NModal>
</template>
