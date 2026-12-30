<script setup lang="ts">
/**
 * AI 平台数据标注详情抽屉（#102）——人审判读面（真伪/重叠/血统可溯——判定是人审职责，
 * 前端仅呈现材料）。**任意状态可查**（终态留档——区别于技能草稿线抽屉只开在途行）。
 *
 * 720 五节：动作条（三键在途可按、终态置灰——重按必 409 KNW_009；逐写码 hasAuth `v-if`）/
 * 基本信息 desc-table（队列行同形＋血统三件，id mono）/ scanFindings 投影卡片（untyped map
 * 七键缺键跳过、值直显——file:line mono、matchText 代码块）/ payload 恒空面占位（一期恒空
 * ——非空生长面 pre JSON 直读兜底）/ 正文全文 pre（markdown 照 PRD 面直读——激活原样升格
 * 不改稿，审核面所见即入库内容）。终态留痕节：在途「待审」、终态回填（操作者/落定时刻/
 * 拒绝理由）。动作条 emit 回本页收口（workspace/技能草稿抽屉先例）；reload 暴露供写后回读
 * （写回执是详情形——抽屉开着二次回读拿终态事实，material 先例）。
 */
import { computed, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { NButton, NDrawer, NDrawerContent, NSpin, NTag } from 'naive-ui';
import {
  sedimentDraftKindLabel,
  sedimentDraftScanVerdictLabel,
  sedimentDraftScanVerdictTagColor,
  sedimentDraftSlotLabel,
  sedimentDraftStatusTagColor,
  sedimentDraftWriteAuth
} from '@/constants/aiplatform';
import { fetchGetAiplatformSedimentDraft } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';
import { formatDateTime } from '@/utils/common';

defineOptions({ name: 'SedimentDraftDetailDrawer' });

const router = useRouter();

const props = defineProps<{
  draftId: string;
}>();

const emit = defineEmits<{
  /** 请求三标注写之一（确认与请求在父页单点收口；draft 携标题/kind 供对账）。 */
  action: [action: Api.Aiplatform.SedimentDraftAction, draft: Api.Aiplatform.SedimentDraftSummary];
}>();

const visible = defineModel<boolean>('visible', { default: false });

const { hasAuth } = useAuth();

const detail = ref<Api.Aiplatform.SedimentDraftDetail | null>(null);
const loading = ref(false);

async function loadDetail() {
  loading.value = true;
  const { data, error } = await fetchGetAiplatformSedimentDraft(props.draftId);
  loading.value = false;
  if (!error) detail.value = data;
}

/** 写后回读入口（父页写成功时调——终态事实二次回读，material 抽屉先例）。 */
function reload() {
  loadDetail();
}

defineExpose({ reload });

watch(visible, val => {
  if (val) {
    detail.value = null;
    loadDetail();
  }
});

/** 投影键序（untyped map 缺键跳过——七键仅 swagger 描述层）。 */
const FINDING_KEYS = ['patternId', 'severity', 'category', 'file', 'line', 'matchText', 'description'] as const;

/** findings 投影：缺键跳过、值直显（string 原样 / number·boolean String / 其余 JSON 串）。 */
function fmtVal(value: unknown): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(value);
}

interface FindingView {
  patternId?: string;
  severity?: string;
  category?: string;
  file?: string;
  line?: string;
  matchText?: string;
  description?: string;
}

/** 七键投影（file+line 合成「位置」mono、matchText 单列代码块），缺键跳过。 */
const findings = computed<FindingView[]>(() =>
  (detail.value?.scanFindings ?? []).map(raw => {
    const out: FindingView = {};
    for (const key of FINDING_KEYS) {
      const value = raw[key];
      if (value !== undefined && value !== null) out[key] = fmtVal(value);
    }
    return out;
  })
);

/** payload 恒空面判定（null / 空对象＝一期恒空 → 占位；非空＝生长面 JSON 直读兜底）。 */
const payloadEmpty = computed(() => !detail.value?.payload || Object.keys(detail.value.payload).length === 0);

/** 三键可按＝在途行（终态重按必 409 KNW_009——按钮态由行 status 驱动）。 */
const actionable = computed(() => detail.value?.status === 1);

/** 来源槽位 label 投影（三把 main/executor/refinement；兜底原文防未知键）。 */
function formatSlot(slot: Api.Aiplatform.SedimentSlot): string {
  const key = sedimentDraftSlotLabel[slot];
  return key ? $t(key) : slot;
}
</script>

<template>
  <NDrawer v-model:show="visible" :width="720">
    <NDrawerContent :title="$t('page.aiplatform.sedimentDraft.detailTitle')" closable>
      <div v-if="loading" class="flex-center min-h-300px">
        <NSpin />
      </div>
      <div v-else-if="detail" class="flex-col-stretch gap-16px">
        <!-- 动作条：三键逐写码 v-if；仅在途可按（终态置灰——按钮态由行 status 驱动） -->
        <div
          v-if="hasAuth(sedimentDraftWriteAuth.activate) || hasAuth(sedimentDraftWriteAuth.reject) || hasAuth(sedimentDraftWriteAuth.relabel)"
          class="flex flex-wrap gap-8px"
        >
          <NButton
            v-if="hasAuth(sedimentDraftWriteAuth.activate)"
            type="primary"
            size="small"
            :disabled="!actionable"
            @click="emit('action', 'activate', detail)"
          >
            {{ $t('page.aiplatform.sedimentDraft.action.activate') }}
          </NButton>
          <NButton
            v-if="hasAuth(sedimentDraftWriteAuth.reject)"
            type="error"
            ghost
            size="small"
            :disabled="!actionable"
            @click="emit('action', 'reject', detail)"
          >
            {{ $t('page.aiplatform.sedimentDraft.action.reject') }}
          </NButton>
          <NButton
            v-if="hasAuth(sedimentDraftWriteAuth.relabel)"
            size="small"
            :disabled="!actionable"
            @click="emit('action', 'relabel', detail)"
          >
            {{ $t('page.aiplatform.sedimentDraft.action.relabel') }}
          </NButton>
        </div>

        <!-- 一、基本信息（队列行同形＋血统三件；id 为 TSID 串 mono 直读） -->
        <div>
          <div class="mb-8px font-600">{{ $t('page.aiplatform.sedimentDraft.basic') }}</div>
          <div class="grid grid-cols-[110px_1fr] gap-x-16px gap-y-10px text-14px">
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.id') }}</span>
            <span class="break-all font-mono">{{ detail.id }}</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.kind') }}</span>
            <span>{{ $t(sedimentDraftKindLabel[detail.kind]) }}</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.draftTitle') }}</span>
            <span>{{ detail.title }}</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.summary') }}</span>
            <span>{{ detail.summary }}</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.projectId') }}</span>
            <span class="break-all font-mono">{{ detail.projectId }}</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.projectName') }}</span>
            <span v-if="detail.projectName">
              <NButton
                text
                type="primary"
                class="sediment-project-link"
                @click="router.push(`/aiplatform/project/${detail.projectId}`)"
              >
                {{ detail.projectName }}
              </NButton>
            </span>
            <span v-else class="text-gray-400">—</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.runId') }}</span>
            <span class="break-all font-mono">{{ detail.runId }}</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.slot') }}</span>
            <span>{{ formatSlot(detail.slot) }}</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.sourceProjectName') }}</span>
            <span v-if="detail.sourceProjectName">
              <NButton
                text
                type="primary"
                class="sediment-source-project-link"
                @click="router.push(`/aiplatform/project/${detail.projectId}`)"
              >
                {{ detail.sourceProjectName }}
              </NButton>
            </span>
            <span v-else class="text-gray-400">—</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.sourceVersionNo') }}</span>
            <span v-if="detail.sourceVersionNo !== null && detail.sourceVersionNo !== undefined" class="font-mono">v{{ detail.sourceVersionNo }}</span>
            <span v-else class="text-gray-400">—</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.sourceCommitHash') }}</span>
            <span v-if="detail.sourceCommitHash" class="break-all font-mono">{{ detail.sourceCommitHash }}</span>
            <span v-else class="text-gray-400">—</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.sourceSentence') }}</span>
            <span v-if="detail.sourceSentence" class="break-all">{{ detail.sourceSentence }}</span>
            <span v-else class="text-gray-400">—</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.scanVerdict') }}</span>
            <span>
              <NTag :type="sedimentDraftScanVerdictTagColor[detail.scanVerdict]" size="small">
                {{ $t(sedimentDraftScanVerdictLabel[detail.scanVerdict]) }}
              </NTag>
            </span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.status') }}</span>
            <span>
              <NTag :type="sedimentDraftStatusTagColor[detail.status]" size="small">{{ detail.statusName }}</NTag>
            </span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.createdAt') }}</span>
            <span>{{ formatDateTime(detail.createdAt) }}</span>
          </div>
        </div>

        <!-- 二、scanFindings 投影（untyped map：缺键跳过、值直显；空列表＝无发现） -->
        <div>
          <div class="mb-8px font-600">{{ $t('page.aiplatform.sedimentDraft.finding.title') }}</div>
          <span v-if="findings.length === 0" class="text-13px text-gray-400">
            {{ $t('page.aiplatform.sedimentDraft.finding.empty') }}
          </span>
          <div v-else class="flex-col-stretch gap-8px">
            <div
              v-for="(finding, i) in findings"
              :key="i"
              class="rounded-8px border border-gray-200 px-12px py-10px dark:border-gray-700"
            >
              <div class="grid grid-cols-[70px_1fr] gap-x-12px gap-y-6px text-13px">
                <template v-if="finding.patternId">
                  <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.finding.patternId') }}</span>
                  <span class="break-all font-mono">{{ finding.patternId }}</span>
                </template>
                <template v-if="finding.severity">
                  <!-- severity 裸值直显不映射色（值域未文档化） -->
                  <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.finding.severity') }}</span>
                  <span>{{ finding.severity }}</span>
                </template>
                <template v-if="finding.category">
                  <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.finding.category') }}</span>
                  <span>{{ finding.category }}</span>
                </template>
                <template v-if="finding.file || finding.line">
                  <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.finding.location') }}</span>
                  <span class="break-all font-mono">{{ finding.line ? `${finding.file}:${finding.line}` : finding.file }}</span>
                </template>
                <template v-if="finding.description">
                  <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.finding.description') }}</span>
                  <span>{{ finding.description }}</span>
                </template>
              </div>
              <!-- 匹配片段：代码块 -->
              <pre
                v-if="finding.matchText"
                class="mt-8px overflow-auto whitespace-pre-wrap rounded-6px bg-#f5f5f5 p-8px text-12px leading-5"
              >{{ finding.matchText }}</pre>
            </div>
          </div>
        </div>

        <!-- 三、payload（一期恒空面占位；kind 开放生长面——非空 JSON 直读兜底） -->
        <div>
          <div class="mb-8px font-600">{{ $t('page.aiplatform.sedimentDraft.payload') }}</div>
          <span v-if="payloadEmpty" class="text-13px text-gray-400">
            {{ $t('page.aiplatform.sedimentDraft.payloadEmpty') }}
          </span>
          <pre v-else class="max-h-40vh overflow-auto whitespace-pre-wrap rounded-8px bg-#f5f5f5 p-12px text-13px leading-6">{{ JSON.stringify(detail.payload, null, 2) }}</pre>
        </div>

        <!-- 四、正文全文（markdown 照 PRD 面直读——激活原样升格不改稿，审核面所见即入库内容） -->
        <div>
          <div class="mb-8px font-600">{{ $t('page.aiplatform.sedimentDraft.content') }}</div>
          <pre class="max-h-60vh overflow-auto whitespace-pre-wrap rounded-8px bg-#f5f5f5 p-12px text-13px leading-6">{{ detail.content }}</pre>
        </div>

        <!-- 五、终态留痕（在途「待审」；已激活/已拒绝回填——操作者/落定时刻/拒绝理由） -->
        <div>
          <div class="mb-8px font-600">{{ $t('page.aiplatform.sedimentDraft.trace.title') }}</div>
          <div class="grid grid-cols-[110px_1fr] gap-x-16px gap-y-10px text-14px">
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.trace.operator') }}</span>
            <span v-if="detail.operatorName">
              {{ detail.operatorName }}
              <span class="font-mono text-12px text-gray-400">{{ detail.operatorId }}</span>
            </span>
            <span v-else class="text-gray-400">{{ $t('page.aiplatform.sedimentDraft.trace.pending') }}</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.trace.reviewedAt') }}</span>
            <span v-if="detail.reviewedAt">{{ formatDateTime(detail.reviewedAt) }}</span>
            <span v-else class="text-gray-400">{{ $t('page.aiplatform.sedimentDraft.trace.pending') }}</span>
            <span class="text-right text-#999">{{ $t('page.aiplatform.sedimentDraft.trace.rejectReason') }}</span>
            <span v-if="detail.rejectReason" class="break-all">{{ detail.rejectReason }}</span>
            <!-- 占位分态：在途 null＝「待审」；终态 null＝不适用「—」（已激活不携理由——契约仅已拒绝携带） -->
            <span v-else-if="detail.status === 1" class="text-gray-400">{{ $t('page.aiplatform.sedimentDraft.trace.pending') }}</span>
            <span v-else class="text-gray-400">—</span>
          </div>
        </div>
      </div>
    </NDrawerContent>
  </NDrawer>
</template>
