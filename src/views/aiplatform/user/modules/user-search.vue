<script setup lang="ts">
/**
 * 平台用户筛选条（#137）——keyword 单维（匹配显示名或任一登录标识，大小写不敏感，由服务端裁决）；
 * 空串不传参、重置清筛选回第一页。
 */
import { reactive } from 'vue';
import { NButton, NForm, NFormItem, NInput } from 'naive-ui';
import { $t } from '@/locales';

defineOptions({ name: 'AiplatformUserSearch' });

const emit = defineEmits<{
  search: [filter: Api.Aiplatform.UserFilter];
}>();

const model = reactive<{ keyword: string }>({ keyword: '' });

function handleSubmit() {
  const keyword = model.keyword.trim();
  emit('search', keyword ? { keyword } : {});
}

function handleReset() {
  model.keyword = '';
  emit('search', {});
}
</script>

<template>
  <NCard :title="$t('page.aiplatform.user.title')" :bordered="false" size="small" class="card-wrapper user-search-card">
    <NForm label-placement="left" inline :show-feedback="false">
      <NFormItem :label="$t('page.aiplatform.user.keyword')" path="keyword">
        <NInput
          v-model:value="model.keyword"
          class="user-keyword-input w-300px"
          :placeholder="$t('page.aiplatform.user.keywordPlaceholder')"
          clearable
          @keyup.enter="handleSubmit"
        />
      </NFormItem>
      <NFormItem>
        <NButton type="primary" ghost class="user-search-btn" @click="handleSubmit">
          {{ $t('common.search') }}
        </NButton>
        <NButton quaternary class="user-reset-btn ml-12px" @click="handleReset">
          {{ $t('common.reset') }}
        </NButton>
      </NFormItem>
    </NForm>
  </NCard>
</template>
