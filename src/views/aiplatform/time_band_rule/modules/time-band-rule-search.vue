<script setup lang="ts">
/**
 * AI 平台时段规则筛选条（#106）——provider 单维精确过滤，字段平铺不折叠（单价表筛选条先例）。
 *
 * 契约参数（admin #130 `GET /aiplatform/time-band-rules`）：provider 为匹配键＝**精确等值**过滤、
 * 可缺省（缺省＝全量行，现行与历史版本全列＝规则史全貌）。trim 后空串不传参。
 */
import { reactive } from 'vue';
import { NButton, NForm, NFormItemGi, NGrid, NInput } from 'naive-ui';
import { $t } from '@/locales';

defineOptions({ name: 'AiplatformTimeBandRuleSearch' });

const emit = defineEmits<{
  search: [filter: Api.Aiplatform.TimeBandRuleFilter];
}>();

const model = reactive({ provider: '' });

function buildFilter(): Api.Aiplatform.TimeBandRuleFilter {
  const filter: Api.Aiplatform.TimeBandRuleFilter = {};
  const provider = model.provider.trim();
  if (provider) filter.provider = provider;
  return filter;
}

function handleSubmit() {
  emit('search', buildFilter());
}

function handleReset() {
  model.provider = '';
  emit('search', {});
}
</script>

<template>
  <NCard :title="$t('page.aiplatform.timeBandRule.filterTitle')" :bordered="false" size="small" class="card-wrapper">
    <NForm label-placement="left" :show-feedback="false">
      <NGrid x-gap="12px" y-gap="12px" item-responsive responsive="screen" cols="1 s:2 m:3">
        <NFormItemGi span="1" :label="$t('page.aiplatform.timeBandRule.provider')" path="provider">
          <NInput
            v-model:value="model.provider"
            :placeholder="$t('page.aiplatform.timeBandRule.form.providerPlaceholder')"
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
