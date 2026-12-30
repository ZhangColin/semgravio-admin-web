<script setup lang="tsx">
/**
 * 项目详情·概览页签（#138）——预览＋容器状态、所属用户（归属人四字段：账号可点跳平台用户详情、
 * 访客不可点）、项目基础字段、保持运行开关（project:write 门控）与操作记录
 * （GET /projects/{id}/keep-running-actions，分页新在前，action 1=打开 2=关闭）。
 * 保持运行写成功：PUT 响应直填详情（父页 detail 更新）并刷新操作记录。
 */
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDataTable, NEmpty, NForm, NFormItem, NInput, NModal, NTag } from 'naive-ui';
import {
  PROJECT_KEEP_RUNNING_AUTH,
  orderStatusTagColor,
  projectContainerStatusTagColor,
  projectStatusTagColor
} from '@/constants/aiplatform';
import { fetchGetAiplatformProjectKeepRunningActions, fetchSetAiplatformProjectKeepRunning } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import CostBuckets from '../../cost/modules/cost-buckets.vue';
import ProjectPreviewLink from './project-preview-link.vue';

defineOptions({ name: 'ProjectOverviewPane' });

const props = defineProps<{
  project: Api.Aiplatform.ProjectDetail;
}>();

const emit = defineEmits<{
  /** 保持运行写成功——PUT 响应即更新后的项目详情，直填父页。 */
  updated: [detail: Api.Aiplatform.ProjectDetail];
}>();

const router = useRouter();
const { hasAuth } = useAuth();
/** 保持运行开关挂 project:write（#135 收拢；读面沿用 project:read）。 */
const canKeepRunning = computed(() => hasAuth(PROJECT_KEEP_RUNNING_AUTH));

/* ---- 保持运行开关操作记录（#138 新读口）：分页 1-based 新在前 ---- */
const actionParams = ref({ page: 1, size: 5 });

const {
  columns: actionColumns,
  data: actionRows,
  getDataByPage: getActionsByPage,
  loading: actionsLoading,
  mobilePagination: actionsPagination,
  scrollX: actionsScrollX
} = useNaivePaginatedTable({
  api: () => fetchGetAiplatformProjectKeepRunningActions(props.project.id, actionParams.value),
  paginationProps: { pageSizes: [5, 10, 20] },
  transform: response => {
    const { data: resData, error } = response;
    if (!error && resData) {
      return {
        data: resData.items,
        pageNum: resData.page,
        pageSize: resData.size,
        total: Number(resData.total)
      };
    }
    return { data: [], pageNum: actionParams.value.page, pageSize: actionParams.value.size, total: 0 };
  },
  onPaginationParamsChange: params => {
    actionParams.value.page = params.page ?? 1;
    actionParams.value.size = params.pageSize ?? 5;
  },
  columns: () => [
    {
      key: 'actedAt',
      title: $t('page.aiplatform.project.keepRunningActions.actedAt'),
      align: 'center',
      width: 170,
      render: row => formatDateTime(row.actedAt)
    },
    {
      key: 'actionName',
      title: $t('page.aiplatform.project.keepRunningActions.action'),
      align: 'center',
      width: 90,
      render: row => (
        <NTag type={row.action === 1 ? 'success' : 'warning'} size="small">
          {row.actionName}
        </NTag>
      )
    },
    {
      key: 'note',
      title: $t('page.aiplatform.project.keepRunningActions.note'),
      align: 'left',
      minWidth: 180,
      render: row => row.note ?? '—'
    },
    {
      key: 'operator',
      title: $t('page.aiplatform.project.keepRunningActions.operator'),
      align: 'center',
      width: 120,
      render: row => row.operatorName ?? row.operatorId ?? '—'
    }
  ]
});

function getActionRowKey(row: Api.Aiplatform.KeepRunningAction) {
  return row.id;
}

/* ---- 保持运行开关（#132）：打开弹层填备注 + 关闭二次确认；响应直填详情 ---- */
const keepRunningModalVisible = ref(false);
const keepRunningNote = ref('');
const keepRunningSubmitting = ref(false);

function openKeepRunningModal() {
  keepRunningNote.value = '';
  keepRunningModalVisible.value = true;
}

/** 保持运行写口单点：PUT → 响应直填详情 + toast + 刷新操作记录；失败由 onError 透传原文，返回 false 留窗可重试。 */
async function submitKeepRunning(payload: Api.Aiplatform.ProjectKeepRunningPayload, successKey: App.I18n.I18nKey) {
  const { data, error } = await fetchSetAiplatformProjectKeepRunning(props.project.id, payload);
  if (!error && data) {
    emit('updated', data);
    window.$message?.success($t(successKey));
    getActionsByPage(1);
    return true;
  }
  return false;
}

async function handleEnableKeepRunning() {
  const note = keepRunningNote.value.trim();
  const payload: Api.Aiplatform.ProjectKeepRunningPayload = note ? { enabled: true, note } : { enabled: true };
  keepRunningSubmitting.value = true;
  const ok = await submitKeepRunning(payload, 'page.aiplatform.project.keepRunning.success.enabled');
  keepRunningSubmitting.value = false;
  if (ok) keepRunningModalVisible.value = false;
  return ok;
}

function handleDisableKeepRunning() {
  window.$dialog?.warning({
    title: $t('page.aiplatform.project.keepRunning.disableConfirm.title'),
    content: `${props.project.name}（${props.project.id}）\n${$t('page.aiplatform.project.keepRunning.disableConfirm.tip')}`,
    positiveText: $t('page.aiplatform.project.keepRunning.disableConfirm.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: () => submitKeepRunning({ enabled: false }, 'page.aiplatform.project.keepRunning.success.disabled')
  });
}

function openOwnerDetail() {
  if (props.project.ownerAccountId) router.push(`/aiplatform/user/${props.project.ownerAccountId}`);
}

onMounted(() => {
  getActionsByPage(1);
});
</script>

<template>
  <div class="project-overview flex-col-stretch gap-16px">
    <div class="desc-table">
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.projectId') }}</div>
        <div class="desc-value"><span class="font-mono text-14px">{{ project.id }}</span></div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.name') }}</div>
        <div class="desc-value"><span class="text-14px">{{ project.name }}</span></div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.owner') }}</div>
        <div class="desc-value">
          <NButton
            v-if="project.ownerKind === 1 && project.ownerAccountId"
            text
            type="primary"
            class="project-owner-link"
            @click="openOwnerDetail"
          >
            {{ project.ownerDisplayName ?? project.ownerAccountId }}
          </NButton>
          <span v-else class="text-14px text-#999">
            {{ project.ownerKindName || $t('page.aiplatform.project.ownerGuest') }}
          </span>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.type') }}</div>
        <div class="desc-value"><span class="text-14px">{{ project.typeName }}</span></div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.status') }}</div>
        <div class="desc-value">
          <NTag :type="projectStatusTagColor[project.status] ?? 'default'" size="small">{{ project.statusName }}</NTag>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.containerStatus') }}</div>
        <div class="desc-value">
          <NTag :type="projectContainerStatusTagColor[project.containerStatus] ?? 'default'" size="small">
            {{ project.containerStatusName }}
          </NTag>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.preview') }}</div>
        <div class="desc-value">
          <ProjectPreviewLink
            v-if="project.previewUrl"
            :preview-url="project.previewUrl"
            :container-status="project.containerStatus"
          />
          <span v-else class="text-14px text-#999">{{ $t('page.aiplatform.project.previewNotGenerated') }}</span>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.archived') }}</div>
        <div class="desc-value">
          <span class="text-14px">{{ project.archived ? $t('page.aiplatform.project.archivedYes') : $t('page.aiplatform.project.archivedNo') }}</span>
        </div>
      </div>
      <!-- 保持运行（#132）：状态 + 正在启动标记 + 开关动作（按 project:write 码显隐） -->
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.keepRunning.column') }}</div>
        <div class="desc-value">
          <div class="flex-col items-start gap-4px">
            <div class="flex flex-wrap items-center gap-8px">
              <NTag v-if="project.keepRunning" type="success" size="small">
                {{ $t('page.aiplatform.project.keepRunning.label') }}
              </NTag>
              <span v-else class="text-14px text-#999">{{ $t('page.aiplatform.project.keepRunning.off') }}</span>
              <NTag v-if="project.keepRunning && project.keepRunningStarting" type="warning" size="small">
                {{ $t('page.aiplatform.project.keepRunning.starting') }}
              </NTag>
              <NButton
                v-if="canKeepRunning"
                size="tiny"
                ghost
                :type="project.keepRunning ? 'warning' : 'primary'"
                @click="project.keepRunning ? handleDisableKeepRunning() : openKeepRunningModal()"
              >
                {{
                  project.keepRunning
                    ? $t('page.aiplatform.project.keepRunning.disableAction')
                    : $t('page.aiplatform.project.keepRunning.enableAction')
                }}
              </NButton>
            </div>
            <span v-if="project.keepRunning && project.keepRunningStarting" class="text-12px text-#999">
              {{ $t('page.aiplatform.project.keepRunning.startingHint') }}
            </span>
          </div>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.keepRunning.note') }}</div>
        <div class="desc-value">
          <span class="break-all text-14px">{{ project.keepRunningNote ?? $t('page.aiplatform.project.keepRunning.placeholder') }}</span>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.keepRunning.enabledAt') }}</div>
        <div class="desc-value">
          <span class="text-14px">{{ formatDateTime(project.keepRunningEnabledAt) }}</span>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.drawer.workspaceId') }}</div>
        <div class="desc-value"><span class="font-mono text-14px">{{ project.workspaceId }}</span></div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.drawer.activeOrder') }}</div>
        <div class="desc-value">
          <span v-if="project.activeOrder" class="flex items-center gap-8px">
            <span class="font-mono text-14px">{{ project.activeOrder.id }}</span>
            <NTag :type="orderStatusTagColor[project.activeOrder.status]" size="small">{{ project.activeOrder.statusName }}</NTag>
          </span>
          <span v-else class="text-14px text-#999">{{ $t('page.aiplatform.project.drawer.noActiveOrder') }}</span>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.drawer.latestOrder') }}</div>
        <div class="desc-value">
          <span v-if="project.latestOrder" class="flex items-center gap-8px">
            <span class="font-mono text-14px">{{ project.latestOrder.id }}</span>
            <NTag :type="orderStatusTagColor[project.latestOrder.status]" size="small">{{ project.latestOrder.statusName }}</NTag>
          </span>
          <span v-else class="text-14px text-#999">{{ $t('page.aiplatform.project.drawer.noOrder') }}</span>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.drawer.costSummary') }}</div>
        <div class="desc-value">
          <!-- 币种桶（admin#75 点亮：金额直读不折算；空对象＝空态文案不伪装 0）+ unpriced 完整性标记 -->
          <div class="flex flex-wrap items-center gap-6px">
            <CostBuckets :cost="project.costSummary.cost" />
            <NTag v-if="project.costSummary.unpriced" type="warning" size="small">
              {{ $t('page.aiplatform.project.drawer.costUnpriced') }}
            </NTag>
            <NTag v-else type="success" size="small">{{ $t('page.aiplatform.project.drawer.costComplete') }}</NTag>
          </div>
        </div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.drawer.prdProducedAt') }}</div>
        <div class="desc-value"><span class="text-14px">{{ formatDateTime(project.prdProducedAt) }}</span></div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.drawer.generatedAt') }}</div>
        <div class="desc-value"><span class="text-14px">{{ formatDateTime(project.generatedAt) }}</span></div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.createdAt') }}</div>
        <div class="desc-value"><span class="text-14px">{{ formatDateTime(project.createdAt) }}</span></div>
      </div>
      <div class="desc-row">
        <div class="desc-label">{{ $t('page.aiplatform.project.updatedAt') }}</div>
        <div class="desc-value"><span class="text-14px">{{ formatDateTime(project.updatedAt) }}</span></div>
      </div>
    </div>

    <!-- 保持运行开关操作记录（#138 新读口；分页新在前） -->
    <section class="keep-running-actions">
      <div class="mb-8px font-600">{{ $t('page.aiplatform.project.keepRunningActions.title') }}</div>
      <NDataTable
        class="keep-running-actions-table"
        :columns="actionColumns"
        :data="actionRows"
        size="small"
        :scroll-x="actionsScrollX"
        :loading="actionsLoading"
        remote
        :row-key="getActionRowKey"
        :pagination="actionsPagination"
        :bordered="false"
      >
        <template #empty>
          <NEmpty :description="$t('page.aiplatform.project.keepRunningActions.empty')" />
        </template>
      </NDataTable>
    </section>

    <!-- 保持运行·打开弹层（#132）：备注可留空、至多 200 字；确认调 PUT 并用响应直填详情 -->
    <NModal
      v-model:show="keepRunningModalVisible"
      :title="$t('page.aiplatform.project.keepRunning.modal.title')"
      preset="dialog"
      :positive-text="$t('page.aiplatform.project.keepRunning.modal.confirm')"
      :negative-text="$t('common.cancel')"
      :positive-button-props="{ loading: keepRunningSubmitting }"
      @positive-click="handleEnableKeepRunning"
    >
      <NForm label-placement="top" :show-feedback="false" class="flex-col-stretch gap-12px pt-8px">
        <NFormItem :label="$t('page.aiplatform.project.keepRunning.modal.noteLabel')">
          <NInput
            v-model:value="keepRunningNote"
            type="textarea"
            :maxlength="200"
            show-count
            :placeholder="$t('page.aiplatform.project.keepRunning.modal.notePlaceholder')"
          />
        </NFormItem>
      </NForm>
    </NModal>
  </div>
</template>

<style scoped>
.desc-table {
  border: 1px solid var(--n-border-color);
  border-radius: var(--n-border-radius);
}
.desc-row {
  display: flex;
  border-bottom: 1px solid var(--n-border-color);
}
.desc-row:last-child {
  border-bottom: none;
}
.desc-label {
  flex-shrink: 0;
  width: 120px;
  padding: 8px 12px;
  font-size: 13px;
  color: var(--n-text-color-3);
  background: var(--n-color-embedded);
  border-right: 1px solid var(--n-border-color);
}
.desc-value {
  flex: 1;
  min-width: 0;
  padding: 8px 12px;
  display: flex;
  align-items: center;
}

@media (max-width: 639px) {
  .desc-row {
    flex-direction: column;
  }
  .desc-label {
    width: 100%;
    border-right: none;
    border-bottom: 1px solid var(--n-border-color);
  }
}
</style>
