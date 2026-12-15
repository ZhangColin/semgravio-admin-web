<script setup lang="ts">
/**
 * 输入模态多选标签输入（#128）——模型配置创建/更新弹窗与供应商账号远端清单入库表单共用。
 *
 * NSelect multiple＋filterable＋tag：预置 text / image 两个常见值，也可直接输入自定义模态
 * （回车创建标签）；标签可增删、可清空。v-model 恒为 string[]：清空/空选一律归一为空数组 []
 * （绝不向上吐 null／undefined——上层更新命令必须把空列表显式发成 []，不能被当成 null「保持现值」）。
 */
import { computed } from 'vue';
import { NSelect } from 'naive-ui';

defineOptions({ name: 'ModalityTagInput' });

const props = withDefaults(
  defineProps<{
    /** 已选输入模态（string[]；空数组＝未填）。 */
    value?: string[];
    /** 占位文案（可空标签）。 */
    placeholder?: string;
    /** 尺寸（弹窗默认 medium；表格内嵌表单用 small）。 */
    size?: 'small' | 'medium' | 'large';
  }>(),
  { value: () => [], placeholder: '', size: 'medium' }
);

const emit = defineEmits<{
  'update:value': [value: string[]];
}>();

/** 常见模态预置项（可自定义追加任意值）。 */
const PRESET_MODALITIES = ['text', 'image'];

/** 选项＝预置 ∪ 当前已选（自定义值也保持标签文字稳定）。 */
const options = computed(() => {
  const merged = Array.from(new Set([...PRESET_MODALITIES, ...(props.value ?? [])]));
  return merged.map(item => ({ label: item, value: item }));
});

/** 归一：去首尾空白、去空串、去重保序；null/undefined 归一 []（清空语义）。 */
function normalizeModalities(values: Array<string | number> | null | undefined): string[] {
  const result: string[] = [];
  for (const raw of values ?? []) {
    const value = String(raw ?? '').trim();
    if (value && !result.includes(value)) result.push(value);
  }
  return result;
}

function handleUpdate(values: Array<string | number> | null) {
  emit('update:value', normalizeModalities(values));
}
</script>

<template>
  <NSelect
    class="w-full"
    :value="props.value ?? []"
    :options="options"
    :placeholder="props.placeholder"
    :size="props.size"
    multiple
    filterable
    tag
    clearable
    @update:value="handleUpdate"
  />
</template>
