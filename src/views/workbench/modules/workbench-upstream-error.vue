<script setup lang="ts">
/**
 * 工作台降级错误原文（#134）——上游错误信封三件原样呈现（httpStatus/code/message，不映射不顶替）；
 * 非信封异常仅 message 有值、两码位显占位「—」。
 */
import { computed } from 'vue';
import { $t } from '@/locales';

defineOptions({ name: 'WorkbenchUpstreamErrorText' });

const props = defineProps<{
  error?: Api.Aiplatform.WorkbenchUpstreamError | null;
}>();

const rows = computed(() => [
  { key: 'httpStatus', label: $t('page.workbench.error.httpStatus'), value: props.error?.httpStatus ?? '—' },
  { key: 'code', label: $t('page.workbench.error.code'), value: props.error?.code ?? '—' },
  { key: 'message', label: $t('page.workbench.error.message'), value: props.error?.message ?? '—' }
]);
</script>

<template>
  <div class="workbench-upstream-error flex-col-stretch gap-4px">
    <div class="text-13px font-500">{{ $t('page.workbench.degradedTitle') }}</div>
    <div v-for="row in rows" :key="row.key" :class="`degraded-${row.key}`">
      {{ row.label }}：{{ row.value }}
    </div>
  </div>
</template>
