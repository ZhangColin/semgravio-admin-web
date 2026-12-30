<script setup lang="tsx">
/**
 * 计费参数页签（#139）——`GET /billing/params` 不分页全量（服务端定序按 paramKey 升序，端侧不重排）；
 * 行展示参数键、参数值、最近操作者、更新时间。「修改参数」挂敏感码 billing:param（无码不显入口、
 * 不发写请求）；弹窗参数项用枚举下拉（选项＝已加载参数清单，不手输键名）＋二次确认＋原因；
 * 写成功 toast＋重读参数清单，错误原文走全局 onError 透传（弹窗保留可修正重试）。
 */
import { computed, onMounted, ref } from 'vue';
import type { DataTableColumns } from 'naive-ui';
import { NButton, NDataTable, NEmpty } from 'naive-ui';
import { billingWriteAuth } from '@/constants/aiplatform';
import { fetchGetAiplatformBillingParams } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import BillingParamModal from './billing-param-modal.vue';

defineOptions({ name: 'BillingParamsPane' });

const { hasAuth } = useAuth();
/** 计费参数修改挂敏感码 billing:param。 */
const canEdit = computed(() => hasAuth(billingWriteAuth.param));

const loading = ref(false);
const params = ref<Api.Aiplatform.BillingParam[]>([]);

/** 读全量参数（服务端按 paramKey 升序定死，端侧不重排）。 */
async function loadParams() {
  loading.value = true;
  const { data, error } = await fetchGetAiplatformBillingParams();
  loading.value = false;
  if (error) return;
  params.value = data ?? [];
}

const columns = computed<DataTableColumns<Api.Aiplatform.BillingParam>>(() => [
  {
    key: 'paramKey',
    title: $t('page.aiplatform.billing.params.paramKey'),
    align: 'left',
    minWidth: 200,
    render: row => <span class="billing-param-key font-mono">{row.paramKey}</span>
  },
  {
    key: 'paramValue',
    title: $t('page.aiplatform.billing.params.paramValue'),
    align: 'right',
    width: 160,
    render: row => <span class="billing-param-value font-mono">{String(row.paramValue)}</span>
  },
  {
    key: 'operator',
    title: $t('page.aiplatform.billing.params.operator'),
    align: 'center',
    width: 150,
    render: row => row.operatorName ?? row.operatorId ?? '—'
  },
  {
    key: 'updatedAt',
    title: $t('page.aiplatform.billing.params.updatedAt'),
    align: 'center',
    width: 180,
    render: row => formatDateTime(row.updatedAt)
  }
]);

function getRowKey(row: Api.Aiplatform.BillingParam) {
  return row.paramKey;
}

const modalVisible = ref(false);

function openModal() {
  modalVisible.value = true;
}

async function handleSuccess() {
  window.$message?.success($t('page.aiplatform.billing.params.success'));
  await loadParams();
}

onMounted(loadParams);
</script>

<template>
  <div class="billing-params-pane flex-col-stretch gap-16px">
    <NCard
      :title="$t('page.aiplatform.billing.params.listTitle')"
      :bordered="false"
      size="small"
      class="card-wrapper"
    >
      <template #header-extra>
        <NButton
          v-if="canEdit"
          type="warning"
          size="small"
          class="billing-param-edit-btn"
          @click="openModal"
        >
          {{ $t('page.aiplatform.billing.params.edit') }}
        </NButton>
      </template>
      <NDataTable
        class="billing-params-table"
        :columns="columns"
        :data="params"
        size="small"
        :loading="loading"
        :row-key="getRowKey"
        :bordered="false"
      >
        <template #empty>
          <NEmpty :description="$t('page.aiplatform.billing.params.empty')" />
        </template>
      </NDataTable>
    </NCard>

    <BillingParamModal v-model:visible="modalVisible" :params="params" @success="handleSuccess" />
  </div>
</template>
