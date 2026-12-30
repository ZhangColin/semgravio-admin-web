<script setup lang="ts">
/**
 * AI 平台项目筛选条（#58；#132 增保持运行三态；#138 七维筛选）——字段平铺不折叠（照订单域先例）。
 *
 * 契约参数（admin :8081 /v3/api-docs `GET /aiplatform/projects`）：
 * status（Integer code 三档单选，全部=缺省不传）/ createdFrom·createdTo（ISO-8601 本地串，含两端）/
 * ownerAccountId（归属账号 id 精确——可搜索选平台用户）/ projectId（项目 id 精确）/
 * keepRunning（三态：全部=缺省不传，开着=true，关闭=false）/ keyword（项目名或所属用户显示名）/
 * containerStatus（容器状态六档 1–6，缺省=全部）。externalId 已随新契约删除。
 */
import { computed, reactive } from 'vue';
import { NButton, NDatePicker, NForm, NFormItemGi, NGrid, NInput, NRadioButton, NRadioGroup, NSelect } from 'naive-ui';
import dayjs from 'dayjs';
import {
  projectContainerStatusOptions,
  projectKeepRunningRadioOptions,
  projectStatusRadioOptions
} from '@/constants/aiplatform';
import { $t } from '@/locales';
import PlatformUserSelect from '../../modules/platform-user-select.vue';

defineOptions({ name: 'AiplatformProjectSearch' });

const emit = defineEmits<{
  search: [filter: Api.Aiplatform.ProjectFilter];
}>();

interface LocalFilter {
  /** 状态三档单选（'all'=全部，缺省不传参） */
  status: 'all' | Api.Aiplatform.ProjectStatus;
  /** 保持运行三态单选（'all'=全部不传参 / 'on'=true / 'off'=false） */
  keepRunning: 'all' | 'on' | 'off';
  createdRange: [number, number] | null;
  projectId: string | null;
  keyword: string;
  ownerAccountId: string | null;
  containerStatus: Api.Aiplatform.ProjectContainerStatus | null;
}

const model = reactive<LocalFilter>({
  status: 'all',
  keepRunning: 'all',
  createdRange: null,
  projectId: null,
  keyword: '',
  ownerAccountId: null,
  containerStatus: null
});

/** NRadio 选项渲染时翻译（语言切换可响应；number 值不走 translateOptions）。 */
const statusRadioOptions = computed(() =>
  projectStatusRadioOptions.map(o => ({ ...o, label: $t(o.label) }))
);
const keepRunningRadioOptions = computed(() =>
  projectKeepRunningRadioOptions.map(o => ({ ...o, label: $t(o.label) }))
);
const containerStatusSelectOptions = computed(() =>
  projectContainerStatusOptions.map(o => ({ ...o, label: $t(o.label) }))
);

/** 与 account/payment 域 tsToIso 同形：时间戳 → ISO-8601 本地串。 */
function tsToIso(ts: number): string {
  return dayjs(ts).format('YYYY-MM-DDTHH:mm:ss');
}

function buildFilter(): Api.Aiplatform.ProjectFilter {
  const filter: Api.Aiplatform.ProjectFilter = {};
  if (model.status !== 'all') filter.status = model.status;
  if (model.keepRunning === 'on') filter.keepRunning = true;
  if (model.keepRunning === 'off') filter.keepRunning = false;
  if (model.createdRange) {
    filter.createdFrom = tsToIso(model.createdRange[0]);
    filter.createdTo = tsToIso(model.createdRange[1]);
  }
  if (model.keyword.trim()) filter.keyword = model.keyword.trim();
  if (model.ownerAccountId?.trim()) filter.ownerAccountId = model.ownerAccountId.trim();
  if (model.containerStatus !== null) filter.containerStatus = model.containerStatus;
  if (model.projectId?.trim()) filter.projectId = model.projectId.trim();
  return filter;
}

function handleSubmit() {
  emit('search', buildFilter());
}

function handleReset() {
  model.status = 'all';
  model.keepRunning = 'all';
  model.createdRange = null;
  model.projectId = null;
  model.keyword = '';
  model.ownerAccountId = null;
  model.containerStatus = null;
  emit('search', {});
}
</script>

<template>
  <NCard :title="$t('page.aiplatform.project.title')" :bordered="false" size="small" class="card-wrapper">
    <NForm label-placement="left" :show-feedback="false">
      <NGrid x-gap="12px" y-gap="12px" item-responsive responsive="screen" cols="1 s:2 m:3">
        <NFormItemGi span="1" :label="$t('page.aiplatform.project.status')" path="status">
          <NRadioGroup v-model:value="model.status">
            <NRadioButton v-for="opt in statusRadioOptions" :key="String(opt.value)" :value="opt.value">
              {{ opt.label }}
            </NRadioButton>
          </NRadioGroup>
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.project.keepRunning.column')" path="keepRunning">
          <NRadioGroup v-model:value="model.keepRunning">
            <NRadioButton v-for="opt in keepRunningRadioOptions" :key="opt.value" :value="opt.value">
              {{ opt.label }}
            </NRadioButton>
          </NRadioGroup>
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.project.form.createdRange')" path="createdRange">
          <NDatePicker v-model:value="model.createdRange" type="datetimerange" clearable class="w-full" />
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.project.form.keyword')" path="keyword">
          <NInput
            v-model:value="model.keyword"
            :placeholder="$t('page.aiplatform.project.form.keywordPlaceholder')"
            clearable
          />
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.project.ownerAccountId')" path="ownerAccountId">
          <PlatformUserSelect v-model:value="model.ownerAccountId" />
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.project.form.containerStatus')" path="containerStatus">
          <NSelect
            v-model:value="model.containerStatus"
            :options="containerStatusSelectOptions"
            :placeholder="$t('page.aiplatform.project.form.containerStatusPlaceholder')"
            clearable
          />
        </NFormItemGi>
        <NFormItemGi span="1" :label="$t('page.aiplatform.project.projectId')" path="projectId">
          <NInput v-model:value="model.projectId" :placeholder="$t('page.aiplatform.project.form.projectId')" clearable />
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
