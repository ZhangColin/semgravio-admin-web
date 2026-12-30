<script setup lang="ts">
/**
 * 技能详情独立页（#145，本地非菜单路由 `/aiplatform/skill/:id`，带返回／面包屑、可直达）。
 *
 * id 为 opaque 串两形制（内置 `builtin:<技能名>` 含冒号 / 安装 TSID 十进制串）——路由段由调用方
 * `encodeURIComponent` 编码进入（vue-router 解码回 route.params.id 还原 opaque 原值），API 路径段同编码。
 * 页面承载原详情抽屉四节：基本信息（清单行全字段＋使用计数两行，id mono 直读）/ Frontmatter 泛型键值
 * （string/number/boolean/数组/对象分派）/ 正文全文 pre / scripts/ 资源面 NCollapse。
 * 行动作挂页头：安装（skillWriteAuth.install）／停用⇄启用（按状态互斥）／更新／卸载／留痕（后三者仅
 * 安装行 source=2 且有来源包）；写动作按 `skill:write` 逐码门控，留痕为读动作不门控；安装与更新回执态
 * modal、留痕时间线抽屉沿用原组件，卸载成功回技能管理列表。读码 `skill:read` 门控：无码不发请求并呈现无权提示；查无 404 SKL_001 原文页内展示。
 */
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NCard, NCollapse, NCollapseItem, NResult, NSpin, NTag } from 'naive-ui';
import { SKILL_READ_AUTH, skillStatusTagColor, skillWriteAuth } from '@/constants/aiplatform';
import {
  fetchDisableAiplatformSkill,
  fetchEnableAiplatformSkill,
  fetchGetAiplatformSkill,
  fetchUninstallAiplatformSkill,
  fetchUpdateAiplatformSkill
} from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';
import SkillInstallModal from './skill-install-modal.vue';
import SkillTracesDrawer from './skill-traces-drawer.vue';
import SkillUpdateReceiptModal from './skill-update-receipt-modal.vue';

defineOptions({ name: 'AiplatformSkillDetail' });

type RowWriteAction = Extract<Api.Aiplatform.SkillAction, 'disable' | 'enable' | 'uninstall'>;

/** 写请求映射（确认/toast 文案走 i18n `action.*` 同键；收口单点）。 */
const WRITE_FETCH: Record<RowWriteAction, (id: string) => ReturnType<typeof fetchDisableAiplatformSkill>> = {
  disable: fetchDisableAiplatformSkill,
  enable: fetchEnableAiplatformSkill,
  uninstall: fetchUninstallAiplatformSkill
};

const route = useRoute();
const router = useRouter();
const { hasAuth } = useAuth();

const canRead = computed(() => hasAuth(SKILL_READ_AUTH));

const skillId = computed(() => {
  const raw = route.params.id;
  return Array.isArray(raw) ? (raw[0] ?? '') : String(raw ?? '');
});

const detail = ref<Api.Aiplatform.SkillDetail | null>(null);
const loading = ref(false);
const loadError = ref<string | null>(null);

async function loadDetail() {
  if (!canRead.value || !skillId.value) return;
  loading.value = true;
  const { data, error } = await fetchGetAiplatformSkill(skillId.value);
  loading.value = false;
  if (error) {
    const respData = error.response?.data as { message?: string } | undefined;
    loadError.value = respData?.message ?? error.message;
    detail.value = null;
    return;
  }
  detail.value = data ?? null;
  loadError.value = null;
}

watch(
  skillId,
  () => {
    detail.value = null;
    loadError.value = null;
    loadDetail();
  },
  { immediate: true }
);

watch(canRead, readable => {
  if (readable) loadDetail();
});

function goBack() {
  router.push('/aiplatform/skill');
}

/** 安装行（source=2 且有来源包）才具更新／卸载／留痕入口（内置与自产无安装来源包）。 */
const isInstalled = computed(() => detail.value?.source === 2 && Boolean(detail.value.sourcePackage));

/** 停用⇄启用互斥侧（按 status；内置/自产行照给——provider 裁决透传，与清单先例一致）。 */
const toggleAction = computed<'disable' | 'enable' | null>(() => {
  if (!detail.value) return null;
  return detail.value.status === 1 ? 'disable' : 'enable';
});

const canToggle = computed(() => Boolean(toggleAction.value && hasAuth(skillWriteAuth[toggleAction.value])));
const canUpdate = computed(() => isInstalled.value && hasAuth(skillWriteAuth.update));
const canUninstall = computed(() => isInstalled.value && hasAuth(skillWriteAuth.uninstall));

/** 行内三写单点收口：$dialog.warning 二次确认 → 成功 toast＋刷新（卸载成功回列表）。 */
function handleAction(action: RowWriteAction, target: Api.Aiplatform.SkillDetail) {
  window.$dialog?.warning({
    title: $t(`page.aiplatform.skill.confirm.${action}`),
    content: `${$t('page.aiplatform.skill.confirm.target', { name: target.name })}\n${$t(`page.aiplatform.skill.confirm.${action}Tip`)}`,
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { error } = await WRITE_FETCH[action](target.id);
      if (!error) {
        window.$message?.success($t(`page.aiplatform.skill.success.${action}`));
        if (action === 'uninstall') {
          router.push('/aiplatform/skill');
        } else {
          loadDetail();
        }
      }
    }
  });
}

function handleToggle() {
  const d = detail.value;
  if (!d || !toggleAction.value) return;
  handleAction(toggleAction.value, d);
}

function handleUninstall() {
  const d = detail.value;
  if (!d) return;
  handleAction('uninstall', d);
}

/* ---- 安装 modal（单步表单；成功不关窗切回执态） ---- */
const installVisible = ref(false);

/* ---- 更新回执 modal（from→to + 移除名单 + 终态行集） ---- */
const updateReceiptVisible = ref(false);
const updateReceipt = ref<Api.Aiplatform.SkillUpdateReceipt | null>(null);

function handleUpdate() {
  const d = detail.value;
  if (!d?.sourcePackage) return;
  const sourcePackage = d.sourcePackage;
  window.$dialog?.warning({
    title: $t('page.aiplatform.skill.confirm.update'),
    content: `${$t('page.aiplatform.skill.confirm.updateTarget', { sourcePackage })}\n${$t('page.aiplatform.skill.confirm.updateTip')}`,
    positiveText: $t('common.confirm'),
    negativeText: $t('common.cancel'),
    onPositiveClick: async () => {
      const { data: receipt, error } = await fetchUpdateAiplatformSkill({ sourcePackage });
      if (!error && receipt) {
        updateReceipt.value = receipt;
        updateReceiptVisible.value = true;
        loadDetail();
      }
    }
  });
}

/* ---- 更新留痕抽屉（按来源包时间线倒序） ---- */
const tracesVisible = ref(false);
const tracesSourcePackage = ref('');

function openTraces() {
  if (!detail.value?.sourcePackage) return;
  tracesSourcePackage.value = detail.value.sourcePackage;
  tracesVisible.value = true;
}

/** frontmatter 自由 map → 键值对数组（原始键直出；插入序即渲染序）。 */
const frontmatterEntries = computed(() => (detail.value?.frontmatter ? Object.entries(detail.value.frontmatter) : []));

/** resources map → 键值对数组（相对路径→内容全文；空对象＝无，节不渲染）。 */
const resourceEntries = computed(() => (detail.value?.resources ? Object.entries(detail.value.resources) : []));

/** 使用次数三态：null＝内置不适用 / "0"＝从未加载 / 实值千分位（JSON string 形态）。 */
const loadCountText = computed(() => {
  const count = detail.value?.loadCount;
  if (count === null || count === undefined) return $t('page.aiplatform.skill.loadBuiltinNa');
  if (count === '0') return $t('page.aiplatform.skill.loadNever');
  return Number(count).toLocaleString('zh-CN');
});

/** 最近使用与 loadCount 三态同步（"0"/null 时 lastLoadedAt 亦 null——同文案呈现）。 */
const lastLoadedText = computed(() => {
  const count = detail.value?.loadCount;
  if (count === null || count === undefined) return $t('page.aiplatform.skill.loadBuiltinNa');
  if (count === '0' || !detail.value?.lastLoadedAt) return $t('page.aiplatform.skill.loadNever');
  return formatDateTime(detail.value.lastLoadedAt);
});

/** 值按类型格式化：string 原样 / number·boolean String / 数组逗号并（元素递归）/ 对象 JSON 串。 */
function formatFmValue(value: unknown): string {
  if (value === null || value === undefined) return '-';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map(item => formatFmValue(item)).join(', ');
  return JSON.stringify(value);
}
</script>

<template>
  <div class="aiplatform-skill-detail-page min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper skill-detail-denied">
      <NResult status="403" size="small" :title="$t('page.aiplatform.skill.noPermission')" />
    </NCard>

    <template v-else>
      <!-- 头部：返回／标题＋技能名＋opaque 柄＋状态 tag＋行动作（逐写码门控） -->
      <NCard :bordered="false" size="small" class="card-wrapper skill-detail-header">
        <div class="flex flex-wrap items-center justify-between gap-12px">
          <div class="flex flex-wrap items-center gap-12px">
            <NButton class="skill-back-btn" size="small" quaternary @click="goBack">
              {{ $t('page.aiplatform.skill.back') }}
            </NButton>
            <span class="skill-detail-title text-16px font-500">
              {{ $t('page.aiplatform.skill.detailTitle') }}
            </span>
            <span v-if="detail" class="skill-detail-name font-500">{{ detail.name }}</span>
            <span class="skill-detail-id break-all font-mono text-12px text-#999">{{ detail?.id ?? skillId }}</span>
            <NTag v-if="detail" class="skill-detail-status" :type="skillStatusTagColor[detail.status]" size="small">
              {{ detail.statusName }}
            </NTag>
          </div>
          <div v-if="detail" class="flex flex-wrap items-center gap-8px">
            <NButton
              v-if="hasAuth(skillWriteAuth.install)"
              class="skill-action-install"
              size="small"
              type="primary"
              @click="installVisible = true"
            >
              {{ $t('page.aiplatform.skill.install') }}
            </NButton>
            <NButton v-if="canToggle" class="skill-action-toggle" size="small" type="warning" @click="handleToggle">
              {{ $t(`page.aiplatform.skill.action.${toggleAction ?? 'enable'}`) }}
            </NButton>
            <NButton v-if="canUpdate" class="skill-action-update" size="small" type="primary" ghost @click="handleUpdate">
              {{ $t('page.aiplatform.skill.action.update') }}
            </NButton>
            <NButton v-if="canUninstall" class="skill-action-uninstall" size="small" type="error" ghost @click="handleUninstall">
              {{ $t('page.aiplatform.skill.action.uninstall') }}
            </NButton>
            <NButton v-if="isInstalled" class="skill-action-traces" size="small" @click="openTraces">
              {{ $t('page.aiplatform.skill.action.traces') }}
            </NButton>
          </div>
        </div>
      </NCard>

      <NCard v-if="loading && !detail" :bordered="false" size="small" class="card-wrapper">
        <div class="flex-center min-h-200px">
          <NSpin />
        </div>
      </NCard>

      <NCard v-else-if="loadError && !detail" :bordered="false" size="small" class="card-wrapper skill-detail-error">
        <NResult
          status="error"
          size="small"
          :title="$t('page.aiplatform.skill.loadErrorTitle')"
          :description="loadError"
        />
      </NCard>

      <NCard v-else-if="detail" :bordered="false" size="small" class="card-wrapper skill-detail-body">
        <div class="flex-col-stretch gap-16px">
          <!-- 一、基本信息（清单行全字段；id 为 opaque 串两形制 mono 直读） -->
          <div class="skill-detail-basic">
            <div class="mb-8px font-600">{{ $t('page.aiplatform.skill.drawer.basic') }}</div>
            <div class="grid grid-cols-[110px_1fr] gap-x-16px gap-y-10px text-14px">
              <span class="text-right text-#999">{{ $t('page.aiplatform.skill.id') }}</span>
              <span class="break-all font-mono">{{ detail.id }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.skill.name') }}</span>
              <span>{{ detail.name }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.skill.description') }}</span>
              <span>{{ detail.description }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.skill.source') }}</span>
              <span>{{ detail.sourceName }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.skill.sourcePackage') }}</span>
              <span v-if="detail.sourcePackage" class="break-all font-mono">{{ detail.sourcePackage }}</span>
              <span v-else>-</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.skill.version') }}</span>
              <span v-if="detail.version" class="break-all font-mono">{{ detail.version }}</span>
              <span v-else>-</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.skill.status') }}</span>
              <span>
                <NTag :type="skillStatusTagColor[detail.status]" size="small">{{ detail.statusName }}</NTag>
              </span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.skill.operator') }}</span>
              <span v-if="detail.operatorName" class="flex flex-col">
                <span>{{ detail.operatorName }}</span>
                <span class="font-mono text-12px text-gray-400">{{ detail.operatorId }}</span>
              </span>
              <span v-else>-</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.skill.updateAvailable') }}</span>
              <span>
                <NTag v-if="detail.updateAvailable === true" type="warning" size="small">
                  {{ $t('page.aiplatform.skill.updatable') }}
                </NTag>
                <span v-else>-</span>
              </span>
              <!-- 使用计数观测面（#71）：loadCount JSON string 三态——null＝内置不适用 / "0"＝从未加载 / 千分位 -->
              <span class="text-right text-#999">{{ $t('page.aiplatform.skill.loadCount') }}</span>
              <span>{{ loadCountText }}</span>
              <span class="text-right text-#999">{{ $t('page.aiplatform.skill.lastLoadedAt') }}</span>
              <span>{{ lastLoadedText }}</span>
            </div>
          </div>

          <!-- 二、Frontmatter 泛型键值（解析态自由 map——审核面所见即运行时注入面） -->
          <div class="skill-detail-frontmatter">
            <div class="mb-8px font-600">{{ $t('page.aiplatform.skill.drawer.frontmatter') }}</div>
            <div v-if="frontmatterEntries.length" class="grid grid-cols-[140px_1fr] gap-x-16px gap-y-10px text-14px">
              <template v-for="[key, value] in frontmatterEntries" :key="key">
                <span class="break-all text-right font-mono text-13px text-#999">{{ key }}</span>
                <span class="break-all">{{ formatFmValue(value) }}</span>
              </template>
            </div>
            <span v-else class="text-13px text-gray-400">{{ $t('page.aiplatform.skill.drawer.frontmatterEmpty') }}</span>
          </div>

          <!-- 三、正文全文（frontmatter 剥离后原文，只读） -->
          <div class="skill-detail-content">
            <div class="mb-8px font-600">{{ $t('page.aiplatform.skill.drawer.content') }}</div>
            <pre class="max-h-60vh overflow-auto whitespace-pre-wrap rounded-8px bg-#f5f5f5 p-12px text-13px leading-6">{{ detail.content }}</pre>
          </div>

          <!-- 四、scripts/ 资源面（相对路径 mono＝面板头、内容全文 pre；默认全收起；空对象不渲染节） -->
          <div v-if="resourceEntries.length" class="skill-detail-resources">
            <div class="mb-8px font-600">{{ $t('page.aiplatform.skill.drawer.resources') }}</div>
            <NCollapse>
              <NCollapseItem v-for="[filePath, fileContent] in resourceEntries" :key="filePath" :name="filePath">
                <template #header>
                  <span class="break-all font-mono text-13px">{{ filePath }}</span>
                </template>
                <pre class="max-h-40vh overflow-auto whitespace-pre-wrap rounded-8px bg-#f5f5f5 p-12px text-13px leading-6">{{ fileContent }}</pre>
              </NCollapseItem>
            </NCollapse>
          </div>
        </div>
      </NCard>

      <!-- 安装 modal（单步表单；成功不关窗切回执态） -->
      <SkillInstallModal v-model:visible="installVisible" />

      <!-- 更新回执 modal（from→to + 移除名单 + 终态行集） -->
      <SkillUpdateReceiptModal v-model:visible="updateReceiptVisible" :receipt="updateReceipt" />

      <!-- 更新留痕抽屉（按来源包时间线，倒序） -->
      <SkillTracesDrawer v-model:visible="tracesVisible" :source-package="tracesSourcePackage" />
    </template>
  </div>
</template>
