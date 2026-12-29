<script setup lang="ts">
/**
 * 项目详情抽屉（#58/#59，#64 成本指针币种桶点亮，#92 生产承接第六签）——六 tab：基本信息（订单引用双档/成本指针/工作区引用）/ 对话史 / PRD / 版本 / 交付文件 / 生产承接。
 *
 * 项目域纯读、各 tab 数据各自独立端点——除基本信息外均「v-if 按 tab 挂载即加载」
 * （切 tab 卸载重挂，天然重置；抽屉每次打开 activeTab 回 basic）。对话史/PRD/版本/交付文件
 * 归档项目照读（工作区保留）。
 * 一键回收（#105）与保持运行开关（#132）是项目域页内动作：回收钮按 project:reclaim 码显隐
 * （不按状态——清理出口恒可达），$dialog 确认（展示回收范围：项目连同工作区全删）与请求收口在父页列表页。
 * 保持运行开关（#132）：基本信息展示状态/备注/打开时间与「正在启动」标记；打开弹层填备注
 * （可留空、至多 200 字）→ PUT 响应直填详情；关闭走 $dialog 二次确认（说明回收语义）。
 * 开关动作按 project:keep-running 码显隐（读面沿用 project:read）；失败走 onError 透传不吞。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NForm, NFormItem, NInput, NModal, NTag } from 'naive-ui';
import { fetchGetAiplatformProject, fetchSetAiplatformProjectKeepRunning } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import {
  PRODUCTION_READ_AUTH,
  PROJECT_KEEP_RUNNING_AUTH,
  PROJECT_RECLAIM_AUTH,
  billingWriteAuth,
  orderStatusTagColor,
  projectStatusTagColor
} from '@/constants/aiplatform';
import { formatDateTime } from '@/utils/common';
import BillingOpsPane from './billing-ops-pane.vue';
import ConversationPane from './conversation-pane.vue';
import FilesPane from './files-pane.vue';
import PrdPane from './prd-pane.vue';
import VersionsPane from './versions-pane.vue';
import ProductionHandoffPane from './production-handoff-pane.vue';
import CostBuckets from '../../cost/modules/cost-buckets.vue';
import AccountProfile from '../../modules/account-profile.vue';

defineOptions({ name: 'ProjectDetailDrawer' });

const props = defineProps<{
  projectId: string;
  /** 列表页 externalId 筛选值——账号档案嵌件查询锚（详情响应不带 externalId，契约如此）。 */
  externalId?: string | null;
}>();

const visible = defineModel<boolean>('visible', { default: false });

const emit = defineEmits<{
  /** 请求一键回收（#105：$dialog 确认 + 请求 + 回执 modal 在父页列表页单点收口）。 */
  reclaim: [projectId: string, projectName: string];
}>();

const detail = ref<Api.Aiplatform.ProjectDetail | null>(null);
const loading = ref(false);
// 盖帽布尔三态（#97）：详情下发真值初始化，null＝未知；本抽屉内已确认目标值切签重挂不丢。
const productionSupplementRequired = ref<boolean | null>(null);

async function loadDetail() {
  loading.value = true;
  const { data, error } = await fetchGetAiplatformProject(props.projectId);
  loading.value = false;
  if (!error) {
    detail.value = data;
    // BFF 详情已含盖帽布尔（admin #119 遗留接线）：真值初始化，写后盲写收敛为「写后本抽屉可见」。
    // `?? null`：旧 BFF 缺字段时 undefined 归一为未知，不冒充 false。
    productionSupplementRequired.value = data.needsUserSupplement ?? null;
  }
}

const activeTab = ref<'basic' | 'conversation' | 'prd' | 'versions' | 'files' | 'production' | 'billing'>('basic');
const { hasAuth } = useAuth();
const canReadProduction = hasAuth(PRODUCTION_READ_AUTH);
/** 回收钮按码显隐（#105——动刀类独立写码 ADR-0045；不按项目状态门控，清理出口恒可达）。 */
const canReclaim = hasAuth(PROJECT_RECLAIM_AUTH);
/** 保持运行开关按独立写码显隐（#132；读面沿用 project:read）。 */
const canKeepRunning = hasAuth(PROJECT_KEEP_RUNNING_AUTH);
const canBillingOps = computed(() => Object.values(billingWriteAuth).some(code => hasAuth(code)));

/* ---- 保持运行开关（#132）：打开弹层填备注 + 关闭二次确认；响应直填详情 ---- */
const keepRunningModalVisible = ref(false);
const keepRunningNote = ref('');
const keepRunningSubmitting = ref(false);

function openKeepRunningModal() {
  keepRunningNote.value = '';
  keepRunningModalVisible.value = true;
}

/** 保持运行写口单点：PUT → 响应直填详情 + 成功 toast；失败由 onError 透传原文，返回 false 留窗可重试。 */
async function submitKeepRunning(payload: Api.Aiplatform.ProjectKeepRunningPayload, successKey: App.I18n.I18nKey) {
  const { data, error } = await fetchSetAiplatformProjectKeepRunning(props.projectId, payload);
  if (!error && data) {
    detail.value = data;
    window.$message?.success($t(successKey));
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
  const target = detail.value;
  if (!target) return;
  window.$dialog?.warning({
    title: $t('page.aiplatform.project.keepRunning.disableConfirm.title'),
    content: `${target.name}（${target.id}）\n${$t('page.aiplatform.project.keepRunning.disableConfirm.tip')}`,
    positiveText: $t('page.aiplatform.project.keepRunning.disableConfirm.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: () => submitKeepRunning({ enabled: false }, 'page.aiplatform.project.keepRunning.success.disabled')
  });
}

watch(visible, val => {
  if (val) {
    detail.value = null;
    activeTab.value = 'basic';
    productionSupplementRequired.value = null;
    keepRunningModalVisible.value = false;
    keepRunningNote.value = '';
    loadDetail();
  }
});
</script>

<template>
  <NDrawer v-model:show="visible" :width="720">
    <NDrawerContent :title="$t('page.aiplatform.project.detailTitle')" closable>
      <!-- 一键回收（#105）：项目连同工作区全删——详情加载成功后按码显隐；确认与请求收口在父页 -->
      <div v-if="detail && canReclaim" class="mb-12px flex justify-end">
        <NButton type="error" size="small" @click="emit('reclaim', detail.id, detail.name)">
          {{ $t('page.aiplatform.project.reclaim') }}
        </NButton>
      </div>
      <NTabs v-model:value="activeTab" type="line" animated>
        <!-- 基本信息：清单字段全量 + 订单引用双档 + 成本指针 + 工作区引用 -->
        <NTabPane name="basic" :tab="$t('page.aiplatform.project.drawer.tabs.basic')">
          <div v-if="loading" class="flex-center min-h-300px">
            <NSpin />
          </div>
          <div v-else-if="detail" class="desc-table">
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.projectId') }}</div>
              <div class="desc-value"><span class="font-mono text-14px">{{ detail.id }}</span></div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.name') }}</div>
              <div class="desc-value"><span class="text-14px">{{ detail.name }}</span></div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.owner') }}</div>
              <div class="desc-value"><span class="text-14px">{{ detail.ownerDisplayName ?? '-' }}</span></div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.type') }}</div>
              <div class="desc-value"><span class="text-14px">{{ detail.typeName }}</span></div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.status') }}</div>
              <div class="desc-value">
                <NTag :type="projectStatusTagColor[detail.status]" size="small">{{ detail.statusName }}</NTag>
              </div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.archived') }}</div>
              <div class="desc-value">
                <span class="text-14px">{{ detail.archived ? $t('page.aiplatform.project.archivedYes') : $t('page.aiplatform.project.archivedNo') }}</span>
              </div>
            </div>
            <!-- 保持运行（#132）：状态 + 正在启动标记 + 开关动作（按 project:keep-running 码显隐） -->
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.keepRunning.column') }}</div>
              <div class="desc-value">
                <div class="flex-col items-start gap-4px">
                  <div class="flex flex-wrap items-center gap-8px">
                    <NTag v-if="detail.keepRunning" type="success" size="small">
                      {{ $t('page.aiplatform.project.keepRunning.label') }}
                    </NTag>
                    <span v-else class="text-14px text-#999">{{ $t('page.aiplatform.project.keepRunning.off') }}</span>
                    <NTag v-if="detail.keepRunning && detail.keepRunningStarting" type="warning" size="small">
                      {{ $t('page.aiplatform.project.keepRunning.starting') }}
                    </NTag>
                    <NButton
                      v-if="canKeepRunning"
                      size="tiny"
                      ghost
                      :type="detail.keepRunning ? 'warning' : 'primary'"
                      @click="detail.keepRunning ? handleDisableKeepRunning() : openKeepRunningModal()"
                    >
                      {{
                        detail.keepRunning
                          ? $t('page.aiplatform.project.keepRunning.disableAction')
                          : $t('page.aiplatform.project.keepRunning.enableAction')
                      }}
                    </NButton>
                  </div>
                  <span
                    v-if="detail.keepRunning && detail.keepRunningStarting"
                    class="text-12px text-#999"
                  >
                    {{ $t('page.aiplatform.project.keepRunning.startingHint') }}
                  </span>
                </div>
              </div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.keepRunning.note') }}</div>
              <div class="desc-value">
                <span class="break-all text-14px">{{ detail.keepRunningNote ?? $t('page.aiplatform.project.keepRunning.placeholder') }}</span>
              </div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.keepRunning.enabledAt') }}</div>
              <div class="desc-value">
                <span class="text-14px">{{ formatDateTime(detail.keepRunningEnabledAt) }}</span>
              </div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.drawer.workspaceId') }}</div>
              <div class="desc-value"><span class="font-mono text-14px">{{ detail.workspaceId }}</span></div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.drawer.activeOrder') }}</div>
              <div class="desc-value">
                <span v-if="detail.activeOrder" class="flex items-center gap-8px">
                  <span class="font-mono text-14px">{{ detail.activeOrder.id }}</span>
                  <NTag :type="orderStatusTagColor[detail.activeOrder.status]" size="small">{{ detail.activeOrder.statusName }}</NTag>
                </span>
                <span v-else class="text-14px text-#999">{{ $t('page.aiplatform.project.drawer.noActiveOrder') }}</span>
              </div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.drawer.latestOrder') }}</div>
              <div class="desc-value">
                <span v-if="detail.latestOrder" class="flex items-center gap-8px">
                  <span class="font-mono text-14px">{{ detail.latestOrder.id }}</span>
                  <NTag :type="orderStatusTagColor[detail.latestOrder.status]" size="small">{{ detail.latestOrder.statusName }}</NTag>
                </span>
                <span v-else class="text-14px text-#999">{{ $t('page.aiplatform.project.drawer.noOrder') }}</span>
              </div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.drawer.costSummary') }}</div>
              <div class="desc-value">
                <!-- 币种桶（admin#75 点亮：金额直读不折算；空对象＝空态文案不伪装 0）+ unpriced 完整性标记 -->
                <div class="flex flex-wrap items-center gap-6px">
                  <CostBuckets :cost="detail.costSummary.cost" />
                  <NTag v-if="detail.costSummary.unpriced" type="warning" size="small">
                    {{ $t('page.aiplatform.project.drawer.costUnpriced') }}
                  </NTag>
                  <NTag v-else type="success" size="small">{{ $t('page.aiplatform.project.drawer.costComplete') }}</NTag>
                </div>
              </div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.drawer.prdProducedAt') }}</div>
              <div class="desc-value"><span class="text-14px">{{ formatDateTime(detail.prdProducedAt) }}</span></div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.drawer.generatedAt') }}</div>
              <div class="desc-value"><span class="text-14px">{{ formatDateTime(detail.generatedAt) }}</span></div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.createdAt') }}</div>
              <div class="desc-value"><span class="text-14px">{{ formatDateTime(detail.createdAt) }}</span></div>
            </div>
            <div class="desc-row">
              <div class="desc-label">{{ $t('page.aiplatform.project.updatedAt') }}</div>
              <div class="desc-value"><span class="text-14px">{{ formatDateTime(detail.updatedAt) }}</span></div>
            </div>
          </div>

          <NEmpty v-else :description="$t('common.noData')" />

          <!-- 账号档案（externalId 筛选驱动；筛选缺省/无读码不渲染；加载/空态分支外恒可挂） -->
          <AccountProfile v-if="detail" class="mt-16px" :external-id="externalId" />
        </NTabPane>

        <!-- 对话史（全量同序；v-if 挂载即加载） -->
        <NTabPane name="conversation" :tab="$t('page.aiplatform.project.drawer.tabs.conversation')">
          <ConversationPane v-if="activeTab === 'conversation'" :project-id="projectId" />
        </NTabPane>

        <!-- PRD 全文（v-if 挂载即加载；未产出 404 PRJ_015 走 onError 透传 toast） -->
        <NTabPane name="prd" :tab="$t('page.aiplatform.project.drawer.tabs.prd')">
          <PrdPane v-if="activeTab === 'prd'" :project-id="projectId" />
        </NTabPane>

        <!-- 版本列表/详情（新→旧，锚定收尾卡；v-if 挂载即加载） -->
        <NTabPane name="versions" :tab="$t('page.aiplatform.project.drawer.tabs.versions')">
          <VersionsPane v-if="activeTab === 'versions'" :project-id="projectId" />
        </NTabPane>

        <!-- 交付文件（文件树 + 文本查看器 + 下载文件包；v-if 挂载即加载） -->
        <NTabPane name="files" :tab="$t('page.aiplatform.project.drawer.tabs.files')">
          <FilesPane v-if="activeTab === 'files'" :project-id="projectId" />
        </NTabPane>

        <!-- 生产承接（#92：production:read 门控显隐；v-if 切签挂载即加载） -->
        <NTabPane v-if="canReadProduction" name="production" :tab="$t('page.aiplatform.production.tab')">
          <ProductionHandoffPane
            v-if="activeTab === 'production'"
            v-model:supplement-required="productionSupplementRequired"
            :project-id="projectId"
          />
        </NTabPane>

        <!-- 计费运营（#114：零读面五写口，有任一 billing 写码即显签） -->
        <NTabPane v-if="canBillingOps" name="billing" :tab="$t('page.aiplatform.project.drawer.tabs.billing')">
          <BillingOpsPane v-if="activeTab === 'billing'" :project-id="projectId" />
        </NTabPane>
      </NTabs>
    </NDrawerContent>
  </NDrawer>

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
