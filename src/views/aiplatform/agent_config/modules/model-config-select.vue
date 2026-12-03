<script setup lang="ts">
/** 模型配置绑定下拉（#91；#111 改名 configKey）：停用配置如实呈现但不可新选；已绑定停用配置保留现值并旁挂警示。 */
import { computed, h } from 'vue';
import type { VNode } from 'vue';
import { NTag } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import { $t } from '@/locales';

interface ConfigOption extends SelectOption {
  config: Api.Aiplatform.ModelConfig;
}

const props = withDefaults(
  defineProps<{
    value: string | null;
    configs: Api.Aiplatform.ModelConfig[];
    loading?: boolean;
  }>(),
  { loading: false }
);

const emit = defineEmits<{
  'update:value': [value: string | null];
}>();

const options = computed<ConfigOption[]>(() =>
  props.configs.map(config => ({
    value: config.configKey,
    label: config.displayName ?? config.configKey,
    disabled: !config.enabled,
    config
  }))
);

function renderLabel(option: SelectOption) {
  const config = (option as ConfigOption).config as Api.Aiplatform.ModelConfig | undefined;
  // 配置先于共享清单返回时，Naive 会用原始 value 临时合成选中项；先如实显示，清单到后再补配置元信息。
  if (!config) return String(option.label ?? option.value ?? '');
  return h('div', { class: 'flex items-center gap-6px' }, [
    h('span', String(option.label ?? config.configKey)),
    config.enabled ? null : h(NTag, { size: 'small', type: 'warning' }, { default: () => $t('page.aiplatform.agentConfig.edit.configDisabled') })
  ]);
}

function renderOption({ node, option }: { node: VNode; option: SelectOption }) {
  const { config } = option as ConfigOption;
  return h('div', { class: 'min-w-0 py-2px' }, [
    node,
    h('div', { class: 'truncate text-12px text-gray-400 font-mono' }, config.modelName)
  ]);
}
</script>

<template>
  <div class="w-full">
    <NSelect
      class="w-full"
      :value="value"
      :options="options"
      :loading="loading"
      :render-label="renderLabel"
      :render-option="renderOption"
      clearable
      :placeholder="$t('page.aiplatform.agentConfig.edit.modelConfigKeyPlaceholder')"
      @update:value="emit('update:value', $event)"
    />
  </div>
</template>
