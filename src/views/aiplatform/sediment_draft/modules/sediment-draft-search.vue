<script setup lang="ts">
/**
 * AI 平台数据标注筛选条（#102；#143 四过滤）——字段平铺不折叠（订单/素材筛选条先例）。
 *
 * 契约参数（admin #124 `GET /aiplatform/sediment-drafts`）：projectId 来源项目 id 精确
 * **宽松口径**（#143 改可搜索项目下拉，选项源项目清单，清空不传）/ kind 单选（CASE/MODULE/RULE
 * 原始值直显＝专有名词）/ status 单选（在途·已激活·已拒绝）/ keyword 标题包含匹配（#143）。
 * **缺省视角＝在途（待办优先）**——队列缺省含终态行（终态留档可查），待办视角须显式
 * status=1；清空即切「全部」看终态留档。重置回缺省（status 复位 1，非 null）。
 */
import { computed, reactive } from 'vue';
import { NButton, NForm, NFormItemGi, NGrid, NInput, NSelect } from 'naive-ui';
import { sedimentKindOptions, sedimentStatusOptions } from '@/constants/aiplatform';
import { $t } from '@/locales';
import ProjectSelect from '../../modules/project-select.vue';

defineOptions({ name: 'AiplatformSedimentDraftSearch' });

const emit = defineEmits<{
  search: [filter: Api.Aiplatform.SedimentDraftFilter];
}>();

interface LocalFilter {
  /** 来源项目 id（#143 可搜索项目下拉；null＝不限） */
  projectId: string | null;
  /** 类别单选（null＝全部类别） */
  kind: Api.Aiplatform.SedimentKind | null;
  /** 状态单选（null＝全部＝含终态留档；**缺省 1 在途＝待办优先**） */
  status: Api.Aiplatform.SedimentDraftStatus | null;
  /** 标题关键字 */
  keyword: string;
}

const model = reactive<LocalFilter>({
  projectId: null,
  kind: null,
  status: 1,
  keyword: ''
});

/** NSelect 选项渲染时翻译（语言切换可响应；kind 原始值不翻译——专有名词直显）。 */
const statusSelectOptions = computed(() => sedimentStatusOptions.map(o => ({ ...o, label: $t(o.label) })));

function buildFilter(): Api.Aiplatform.SedimentDraftFilter {
  const filter: Api.Aiplatform.SedimentDraftFilter = {};
  if (model.projectId) filter.projectId = model.projectId;
  if (model.kind) filter.kind = model.kind;
  if (model.status !== null) filter.status = model.status;
  if (model.keyword.trim()) filter.keyword = model.keyword.trim();
  return filter;
}

function handleSubmit() {
  emit('search', buildFilter());
}

/** 重置回缺省视角（status 复位 1——待办优先，非「全部」；emit 复位后的筛选而非空对象）。 */
function handleReset() {
  model.projectId = null;
  model.kind = null;
  model.status = 1;
  model.keyword = '';
  emit('search', buildFilter());
}
</script>

<template>
  <NCard :title="$t('page.aiplatform.sedimentDraft.filterTitle')" :bordered="false" size="small" class="card-wrapper">
    <NForm label-placement="left" :show-feedback="false">
      <NGrid x-gap="12px" y-gap="12px" item-responsive responsive="screen" cols="1 s:2 m:3">
        <NFormItemGi span="1" :label="$t('page.aiplatform.sedimentDraft.projectId')" path="projectId">
          <ProjectSelect
            v-model:value="model.projectId"
            :placeholder="$t('page.aiplatform.sedimentDraft.filter.projectIdPlaceholder')"
          />
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.sedimentDraft.kind')" path="kind">
          <NSelect
            v-model:value="model.kind"
            :options="sedimentKindOptions"
            :placeholder="$t('page.aiplatform.sedimentDraft.filter.kindPlaceholder')"
            clearable
          />
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.sedimentDraft.status')" path="status">
          <NSelect
            v-model:value="model.status"
            :options="statusSelectOptions"
            :placeholder="$t('page.aiplatform.sedimentDraft.filter.statusPlaceholder')"
            clearable
          />
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.sedimentDraft.filter.keyword')" path="keyword">
          <NInput
            v-model:value="model.keyword"
            :placeholder="$t('page.aiplatform.sedimentDraft.filter.keywordPlaceholder')"
            clearable
          />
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
