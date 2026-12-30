<script setup lang="ts">
/**
 * 生成过程统计筛选条（#121）——一页五聚合口共用一排筛选（变更即整页重查）：
 * - `from`/`to`：统计窗口 **yyyy-MM-dd 闭区间**、可清空——清空＝缺省（服务端近 7 天，
 *   回执回显生效窗口）；区别于知识观测的 Instant UTC 闭区间（本域是本地日期口径）。
 * - `runType` / `version`：取自 stats 的筛选键（generate 首建 / fix 迭代；版本戳精确匹配）。
 * - `projectId` / `runKind`：**仅错误类别视图消费**（errors 口专属参数——其余四口不带）；
 *   #144 projectId 改可搜索项目下拉（选项源项目清单 `GET /projects` 远程搜索，提交 projectId 精确、
 *   清空不传；无 project:read 时由 ProjectSelect 降级手输，不绕开读码门控）。
 */
import { reactive } from 'vue';
import dayjs from 'dayjs';
import { NButton, NDatePicker, NForm, NFormItemGi, NGrid, NInput, NSelect } from 'naive-ui';
import { RUN_RECORD_KIND_RECORD, RUN_RECORD_RUN_TYPE_RECORD } from '@/constants/aiplatform';
import { $t } from '@/locales';
import ProjectSelect from '../../modules/project-select.vue';

defineOptions({ name: 'AiplatformRunRecordsSearch' });

const emit = defineEmits<{
  search: [filter: Api.Aiplatform.RunRecordsErrorParams];
}>();

interface LocalFilter {
  timeRange: [number, number] | null;
  runType: string | null;
  version: string | null;
  projectId: string | null;
  runKind: number | null;
}

const model = reactive<LocalFilter>({
  timeRange: null,
  runType: null,
  version: null,
  projectId: null,
  runKind: null
});

/** 下拉 options（label＝I18nKey 渲染翻译——orderStatusOptions 先例）。 */
const runTypeOptions = Object.entries(RUN_RECORD_RUN_TYPE_RECORD).map(([value, label]) => ({ value, label: $t(label) }));
const runKindOptions = Object.entries(RUN_RECORD_KIND_RECORD).map(([value, label]) => ({ value: Number(value), label: $t(label) }));

function buildFilter(): Api.Aiplatform.RunRecordsErrorParams {
  const filter: Api.Aiplatform.RunRecordsErrorParams = {};
  if (model.timeRange) {
    filter.from = dayjs(model.timeRange[0]).format('YYYY-MM-DD');
    filter.to = dayjs(model.timeRange[1]).format('YYYY-MM-DD');
  }
  if (model.runType) filter.runType = model.runType;
  if (model.version?.trim()) filter.version = model.version.trim();
  // 可搜索下拉选中即精确 id；无 project:read 降级手输时按原口径 trim（清空＝null 不传）
  const projectId = model.projectId?.trim();
  if (projectId) filter.projectId = projectId;
  if (model.runKind != null) filter.runKind = model.runKind;
  return filter;
}

function handleSubmit() {
  emit('search', buildFilter());
}

function handleReset() {
  model.timeRange = null;
  model.runType = null;
  model.version = null;
  model.projectId = null;
  model.runKind = null;
  emit('search', {});
}
</script>

<template>
  <NCard :title="$t('page.aiplatform.runRecords.filter.title')" :bordered="false" size="small" class="card-wrapper">
    <NForm label-placement="left" :show-feedback="false">
      <NGrid x-gap="12px" y-gap="12px" item-responsive responsive="screen" cols="1 s:2 m:3 l:5">
        <NFormItemGi span="1" :label="$t('page.aiplatform.runRecords.filter.timeRange')" path="timeRange">
          <NDatePicker v-model:value="model.timeRange" type="daterange" clearable class="w-full" />
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.runRecords.filter.runType')" path="runType">
          <NSelect
            v-model:value="model.runType"
            class="run-run-type-select"
            :options="runTypeOptions"
            :placeholder="$t('page.aiplatform.runRecords.filter.runTypePlaceholder')"
            clearable
          />
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.runRecords.filter.version')" path="version">
          <NInput
            v-model:value="model.version"
            :placeholder="$t('page.aiplatform.runRecords.filter.versionPlaceholder')"
            clearable
            @keyup.enter="handleSubmit"
          />
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.runRecords.filter.projectId')" path="projectId">
          <ProjectSelect
            v-model:value="model.projectId"
            :placeholder="$t('page.aiplatform.runRecords.filter.projectIdPlaceholder')"
          />
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.runRecords.filter.runKind')" path="runKind">
          <NSelect
            v-model:value="model.runKind"
            class="run-kind-select"
            :options="runKindOptions"
            :placeholder="$t('page.aiplatform.runRecords.filter.runKindPlaceholder')"
            clearable
          />
        </NFormItemGi>
      </NGrid>
      <div class="mt-12px flex justify-end gap-12px">
        <NButton type="primary" ghost @click="handleSubmit">
          {{ $t('common.search') }}
        </NButton>
        <NButton quaternary @click="handleReset">
          {{ $t('common.reset') }}
        </NButton>
      </div>
    </NForm>
  </NCard>
</template>
