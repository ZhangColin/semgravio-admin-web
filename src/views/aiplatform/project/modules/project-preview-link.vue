<script setup lang="ts">
/**
 * 项目预览链接（#138）——项目详情头部与概览共用：未生成（previewUrl=null）不显示；
 * 生成后可复制链接／新窗口打开（纯页面跳转，不调用任何唤醒接口）。
 * 容器处于休眠（containerStatus=4）时附提示「首次打开可能等待容器启动」，仅提示不触发唤醒。
 */
import { computed } from 'vue';
import { NButton } from 'naive-ui';
import { $t } from '@/locales';

defineOptions({ name: 'ProjectPreviewLink' });

const props = defineProps<{
  previewUrl: string | null;
  /** 项目六档容器状态；沙箱详情等无项目容器状态处可不传（仅用于休眠提示） */
  containerStatus?: Api.Aiplatform.ProjectContainerStatus | null;
}>();

const isHibernated = computed(() => props.containerStatus === 4);

async function copyLink() {
  if (!props.previewUrl) return;
  try {
    await navigator.clipboard.writeText(props.previewUrl);
    window.$message?.success($t('page.aiplatform.project.previewCopied'));
  } catch {
    // clipboard 不可用时链接以可选中文本呈现，不报错
  }
}
</script>

<template>
  <div v-if="previewUrl" class="project-preview flex flex-wrap items-center gap-8px">
    <a
      class="project-preview-open break-all font-mono text-13px text-primary hover:underline"
      :href="previewUrl"
      target="_blank"
      rel="noopener noreferrer"
    >
      {{ previewUrl }}
    </a>
    <NButton size="tiny" ghost type="primary" class="project-preview-copy" @click="copyLink">
      {{ $t('page.aiplatform.project.previewCopy') }}
    </NButton>
    <span v-if="isHibernated" class="project-preview-hint w-full text-12px text-#d97706">
      {{ $t('page.aiplatform.project.previewHibernatedHint') }}
    </span>
  </div>
</template>
