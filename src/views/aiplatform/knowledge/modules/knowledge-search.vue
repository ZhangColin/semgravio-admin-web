<script setup lang="ts">
/**
 * AI 平台知识观测筛选条（#117，BFF #145 镜像 aiplatform #639；#143 项目筛选改可搜索项目下拉）——
 * 两维检索，均可缺省、可组合：
 * - `projectId`：项目 id 精确（#143 改可搜索项目下拉，选项源项目清单，清空不传；查无＝空清单 200）
 * - `from` / `to`：检索时间**闭区间含两端**（ISO-8601 Instant UTC 带 Z，经 `tsToUtcInstant` 序列化）
 */
import { reactive } from 'vue';
import { NButton, NDatePicker, NForm, NFormItemGi, NGrid } from 'naive-ui';
import { $t } from '@/locales';
import { tsToUtcInstant } from '@/utils/common';
import ProjectSelect from '../../modules/project-select.vue';

defineOptions({ name: 'AiplatformKnowledgeSearch' });

const emit = defineEmits<{
  search: [filter: Api.Aiplatform.KnowledgeRetrievalFilter];
}>();

interface LocalFilter {
  projectId: string | null;
  timeRange: [number, number] | null;
}

const model = reactive<LocalFilter>({
  projectId: null,
  timeRange: null
});

function buildFilter(): Api.Aiplatform.KnowledgeRetrievalFilter {
  const filter: Api.Aiplatform.KnowledgeRetrievalFilter = {};
  if (model.projectId) filter.projectId = model.projectId;
  if (model.timeRange) {
    filter.from = tsToUtcInstant(model.timeRange[0]);
    filter.to = tsToUtcInstant(model.timeRange[1]);
  }
  return filter;
}

function handleSubmit() {
  emit('search', buildFilter());
}

function handleReset() {
  model.projectId = null;
  model.timeRange = null;
  emit('search', {});
}
</script>

<template>
  <NCard :title="$t('page.aiplatform.knowledge.filter.title')" :bordered="false" size="small" class="card-wrapper">
    <NForm label-placement="left" :show-feedback="false">
      <NGrid x-gap="12px" y-gap="12px" item-responsive responsive="screen" cols="1 s:2 m:3">
        <NFormItemGi span="1" :label="$t('page.aiplatform.knowledge.filter.projectId')" path="projectId">
          <ProjectSelect
            v-model:value="model.projectId"
            :placeholder="$t('page.aiplatform.knowledge.filter.projectIdPlaceholder')"
          />
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.knowledge.filter.timeRange')" path="timeRange">
          <NDatePicker v-model:value="model.timeRange" type="datetimerange" clearable class="w-full" />
        </NFormItemGi>
        <NFormItemGi span="1" class="flex justify-end">
          <NButton type="primary" ghost @click="handleSubmit">
            {{ $t('common.search') }}
          </NButton>
          <NButton quaternary class="ml-12px" @click="handleReset">
            {{ $t('common.reset') }}
          </NButton>
        </NFormItemGi>
      </NGrid>
    </NForm>
  </NCard>
</template>
