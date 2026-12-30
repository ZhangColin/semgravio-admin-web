<script setup lang="ts">
/**
 * AI 平台沙箱详情抽屉（#60）——观测面全量字段：期望态/实态两列分示 + 置备状态（失败带原因）+
 * 卷用量/封存信息 + 中间件资源清单（连接串原文）+ 所属项目引用（软引用可空）。
 *
 * 四写按钮按态门控（availableWorkspaceActions 单点）+ hasAuth 逐写码；确认与请求收口在父页
 * （$dialog 单点，行下拉与抽屉共用）；写成功父页直接 applyDetail(动作后观测详情)——响应即新事实，免二次回读。
 * 一键回收（#105）另立 reclaim-row（不进 action-row——四写按态门控、回收不按态：清理出口恒可达），
 * 按 workspace:reclaim 码显隐；确认/请求/回执 modal 收口在父页。
 */
import { computed, ref, watch } from 'vue';
import { NButton, NDrawer, NDrawerContent, NEmpty, NTag } from 'naive-ui';
import {
  containerStateTagColor,
  desiredStateTagColor,
  middlewareKindLabel,
  provisioningStatusTagColor,
  availableWorkspaceActions,
  WORKSPACE_RECLAIM_AUTH,
  workspaceWriteAuth
} from '@/constants/aiplatform';
import { fetchGetAiplatformWorkspace } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime, formatFileSize, formatLostAgo, formatSampledAgo } from '@/utils/common';
import ProjectPreviewLink from '../../project/modules/project-preview-link.vue';

defineOptions({ name: 'WorkspaceDetailDrawer' });

const props = defineProps<{
  workspaceId: string;
}>();

const emit = defineEmits<{
  /** 请求四写之一（$dialog 确认 + 请求在父页单点收口；containerName 供确认框对账锚点）。 */
  action: [action: Api.Aiplatform.WorkspaceAction, workspaceId: string, containerName: string];
  /** 请求一键回收（#105：$dialog 确认 + 请求 + 回执 modal 在父页单点收口；不按态门控——清理出口恒可达）。 */
  reclaim: [workspaceId: string, containerName: string];
}>();

const visible = defineModel<boolean>('visible', { default: false });

const { hasAuth } = useAuth();

const detail = ref<Api.Aiplatform.WorkspaceDetail | null>(null);
const loading = ref(false);

async function loadDetail() {
  loading.value = true;
  const { data, error } = await fetchGetAiplatformWorkspace(props.workspaceId);
  loading.value = false;
  if (!error) detail.value = data;
}

watch(visible, val => {
  if (val) {
    detail.value = null;
    loadDetail();
  }
});

/** 四写按态门控（单点 helper）∩ 逐写 hasAuth——不可达/无权限不出现。 */
const availableActions = computed(() => {
  const d = detail.value;
  if (!d) return [];
  return availableWorkspaceActions(d).filter(action => hasAuth(workspaceWriteAuth[action]));
});

const resourceRows = computed(() =>
  (detail.value?.resources ?? []).map(r => ({
    kind: middlewareKindLabel[r.kind],
    containerName: r.containerName,
    internalUrl: r.internalUrl
  }))
);

defineExpose({
  reload: loadDetail,
  /** 写成功直填（四写响应＝动作后的观测详情，免二次回读）。 */
  applyDetail: (next: Api.Aiplatform.WorkspaceDetail) => {
    detail.value = next;
  }
});
</script>

<template>
  <NDrawer v-model:show="visible" :width="720">
    <NDrawerContent :title="$t('page.aiplatform.workspace.detailTitle')" closable>
      <div v-if="detail" class="flex-col-stretch gap-16px">
        <!-- 操作行：按态 + hasAuth 门控（唤醒恒在——封存走深度唤醒、漂移走幂等重建；重活三写拒置备中/封存态） -->
        <div class="action-row flex flex-wrap gap-8px">
          <NButton
            v-for="action in availableActions"
            :key="action"
            :type="action === 'seal' ? 'warning' : action === 'rebuild' ? 'error' : 'primary'"
            :ghost="action === 'hibernate' || action === 'seal'"
            size="small"
            @click="emit('action', action, detail.workspaceId, detail.containerName)"
          >
            {{ $t(`page.aiplatform.workspace.action.${action}`) }}
          </NButton>
        </div>

        <!--
          一键回收（#105）：另立危险区行（不进 action-row——四写按态门控、回收不按态）；
          工作区级＝只删单台沙箱、项目仍在，在册失联行的人工裁决出口
        -->
        <div v-if="hasAuth(WORKSPACE_RECLAIM_AUTH)" class="reclaim-row border-t border-#00000010 pt-12px dark:border-#ffffff10">
          <NButton type="error" size="small" @click="emit('reclaim', detail.workspaceId, detail.containerName)">
            {{ $t('page.aiplatform.workspace.reclaim') }}
          </NButton>
        </div>

        <!-- 基本信息（观测面全量字段） -->
        <div class="grid grid-cols-[110px_1fr] gap-x-16px gap-y-10px text-14px">
          <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.workspaceId') }}</span>
          <span class="font-mono">{{ detail.workspaceId }}</span>
          <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.containerName') }}</span>
          <span class="font-mono">{{ detail.containerName }}</span>
          <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.networkName') }}</span>
          <span class="font-mono">{{ detail.networkName }}</span>
          <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.kind') }}</span>
          <span>{{ detail.kindName }}</span>
          <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.status') }}</span>
          <span>
            <NTag :type="provisioningStatusTagColor[detail.status]" size="small">{{ detail.statusName }}</NTag>
          </span>
          <template v-if="detail.provisionError">
            <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.provisionError') }}</span>
            <span>{{ detail.provisionError }}</span>
          </template>
          <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.desiredState') }}</span>
          <span>
            <NTag :type="desiredStateTagColor[detail.desiredState]" size="small">{{ detail.desiredStateName }}</NTag>
          </span>
          <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.containerState') }}</span>
          <!-- 采样快照口径（BFF #126/#103）：未采样 →「未采样」占位；已采样 → tag + 新鲜度小字 -->
          <span v-if="detail.sampledAt !== null && detail.containerState !== null">
            <NTag :type="containerStateTagColor[detail.containerState]" size="small">
              {{ detail.containerStateName }}
            </NTag>
            <span class="ml-8px text-12px text-#999">{{ formatSampledAgo(detail.sampledAt) }}</span>
          </span>
          <span v-else class="text-#999">{{ $t('page.aiplatform.workspace.notSampled') }}</span>
          <!--
            在册失联（BFF #127/#104）：lostAt 非 null 才渲染（照封存字段条件渲染口径）——
            项目行已删而物理资源仍在的静止现场；处置出口＝一键回收（#105）
          -->
          <template v-if="detail.lostAt">
            <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.lostAt') }}</span>
            <span>
              <NTag type="error" size="small">{{ $t('page.aiplatform.workspace.lostAt') }}</NTag>
              <span class="ml-8px text-12px text-#999">{{ formatLostAgo(detail.lostAt) }}</span>
            </span>
          </template>
          <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.lastTouchAt') }}</span>
          <span>{{ formatDateTime(detail.lastTouchAt) }}</span>
          <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.volumeSize') }}</span>
          <span>{{ formatFileSize(detail.volumeSizeBytes) }}</span>
          <template v-if="detail.sealedAt">
            <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.sealedAt') }}</span>
            <span>{{ formatDateTime(detail.sealedAt) }}</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.archivePath') }}</span>
            <span class="break-all font-mono">{{ detail.archivePath }}</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.archiveSize') }}</span>
            <span>{{ formatFileSize(detail.archiveSizeBytes) }}</span>
          </template>
          <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.createdAt') }}</span>
          <span>{{ formatDateTime(detail.createdAt) }}</span>
          <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.updatedAt') }}</span>
          <span>{{ formatDateTime(detail.updatedAt) }}</span>
        </div>

        <!-- 所属项目引用（软引用可空——工作区先于项目存在） -->
        <div>
          <div class="mb-8px font-600">{{ $t('page.aiplatform.workspace.drawer.project') }}</div>
          <template v-if="detail.project">
            <div class="grid grid-cols-[110px_1fr] gap-x-16px gap-y-10px text-14px">
              <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.drawer.projectId') }}</span>
              <span class="font-mono">{{ detail.project.projectId }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.drawer.projectName') }}</span>
              <span>
                {{ detail.project.name }}
                <!-- 所属项目保持运行标记（#132） -->
                <NTag v-if="detail.project.keepRunning" type="success" size="small" class="ml-8px">
                  {{ $t('page.aiplatform.workspace.keepRunning') }}
                </NTag>
              </span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.workspace.drawer.projectArchived') }}</span>
              <span>
                {{ detail.project.archived ? $t('page.aiplatform.workspace.drawer.projectArchivedYes') : $t('page.aiplatform.workspace.drawer.projectArchivedNo') }}
              </span>
              <!-- 所属项目预览链接：同项目详情口径——未生成显占位；休眠（期望态 2）附提示不调唤醒 -->
              <span class="text-right text-#999">{{ $t('page.aiplatform.project.preview') }}</span>
              <ProjectPreviewLink
                v-if="detail.previewUrl"
                :preview-url="detail.previewUrl"
                :container-status="detail.desiredState === 2 ? 4 : null"
              />
              <span v-else class="text-#999">{{ $t('page.aiplatform.project.previewNotGenerated') }}</span>
            </div>
          </template>
          <NEmpty v-else :description="$t('page.aiplatform.workspace.drawer.noProject')" size="small" />
        </div>

        <!-- 中间件资源清单（连接串原文，容器内回环形态——排障用） -->
        <div>
          <div class="mb-8px font-600">{{ $t('page.aiplatform.workspace.drawer.resources') }}</div>
          <NEmpty v-if="resourceRows.length === 0" :description="$t('page.aiplatform.workspace.drawer.resourcesEmpty')" size="small" />
          <div v-else class="flex-col-stretch gap-8px">
            <div v-for="r in resourceRows" :key="r.containerName" class="grid grid-cols-[90px_1fr] gap-x-12px text-13px">
              <NTag size="small">{{ r.kind }}</NTag>
              <div class="flex flex-col">
                <span class="font-mono">{{ r.containerName }}</span>
                <span class="break-all font-mono text-#999">{{ r.internalUrl }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </NDrawerContent>
  </NDrawer>
</template>
