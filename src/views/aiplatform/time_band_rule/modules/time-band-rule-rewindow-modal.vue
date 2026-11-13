<script setup lang="ts">
/**
 * 时段规则原子改窗弹窗（#106）——单调用关当前版本全部行＋开新版本，回执 {closed, opened} 双段。
 *
 * 预填＝被关版本全部窗口（**整版本替换**语义的底稿——新版本窗口清单即终态，被关版本的全部
 * 窗口不再延续）。版本行集**不回读父页当前页**（分页可能把版本切开）——打开时以 provider 过滤
 * 重拉清单（size=100 上界）derive：同通道＋同生效起点＋effectiveTo null＝当前版本全部行
 * （一版本多窗口行共享起点；契约排序同起点相邻）。拉取失败走 onError 透传 toast 并关窗。
 *
 * effectiveFrom 可空＝缺省即时（ISO-8601 Instant UTC 带 Z；含未来时点＝预发布）；早于被关版本
 * 起点 400 METER_014、目标非当前行 409 METER_016、区间重叠 409 METER_008 均透传。回执双段
 * 呈现库内事实：被关行保留**原**操作者（不被改写）、effectiveTo＝新起点；新开行落 X-User 头痕。
 *
 * **预填截断守卫**（code-review 收口）：版本行集回读以 size=100（契约上界）拉取——若通道行数
 * 触顶（items＝100），被关版本可能未取全，而整版本替换语义下**缺窗即丢窗**（提交即静默丢
 * 窗口），故触顶即阻断提交（错误面＋仅可关闭），不拿不完整的预填冒险。
 *
 * 成功后弹窗**不关**切回执视图（改价弹窗先例）；列表刷新由父页 success 钩子承担。
 */
import { ref, watch } from 'vue';
import { NAlert, NDatePicker, NForm, NFormItem, NModal, NSpin } from 'naive-ui';
import { fetchGetAiplatformTimeBandRuleList, fetchRewindowAiplatformTimeBandRule } from '@/service/api';
import { $t } from '@/locales';
import { formatDateTime, tsToUtcInstant } from '@/utils/common';
import TimeBandWindowsEditor from './time-band-windows-editor.vue';
import TimeBandReceiptSection from './time-band-receipt-section.vue';
import {
  timeBandWindowDraftFromRow,
  timeBandWindowDraftToCommand,
  validateTimeBandWindowDraft,
  type TimeBandWindowDraft
} from './time-band-window';

defineOptions({ name: 'TimeBandRuleRewindowModal' });

const props = defineProps<{
  /** 改窗目标（当前版本任一行——版本级操作皆可达；打开时必有值） */
  target: Api.Aiplatform.TimeBandRuleRow | null;
}>();

const emit = defineEmits<{
  /** 改窗成功（父页 toast + 刷列表；回执呈现留本弹窗） */
  success: [];
}>();

const visible = defineModel<boolean>('visible', { default: false });

const windows = ref<TimeBandWindowDraft[]>([]);
/** 生效起点毫秒时间戳（null＝缺省即时——契约可空） */
const effectiveFromTs = ref<number | null>(null);
/** 版本行集拉取中（预填未就绪——确认钮禁用） */
const loadingVersion = ref(false);
const submitting = ref(false);
/** 确认尝试后置位——编辑器逐行内联校验提示的门 */
const showErrors = ref(false);
/** 成功回执（非 null 即回执视图态）＝ {closed, opened} 双段库内事实 */
const receipt = ref<Api.Aiplatform.TimeBandRewindowReceipt | null>(null);
/** 预填截断守卫（通道行数触 size=100 上界——版本可能未取全，整版本替换下缺窗即丢窗，阻断提交） */
const versionTruncated = ref(false);

watch(visible, async val => {
  if (!val || !props.target) return;
  receipt.value = null;
  showErrors.value = false;
  effectiveFromTs.value = null;
  windows.value = [];
  versionTruncated.value = false;
  // 回读被关版本全部窗口（provider 过滤重拉 derive——不依赖父页当前页的分页切片）
  loadingVersion.value = true;
  const { data, error } = await fetchGetAiplatformTimeBandRuleList({ page: 1, size: 100, provider: props.target.provider });
  loadingVersion.value = false;
  if (error || !data) {
    visible.value = false;
    return;
  }
  // 触顶＝通道行数 ≥ 上界，版本行集可能不全——阻断提交（缺窗即丢窗红线）
  if (data.items.length >= 100) {
    versionTruncated.value = true;
    return;
  }
  const versionRows = data.items.filter(
    row => row.provider === props.target!.provider && row.effectiveFrom === props.target!.effectiveFrom && row.effectiveTo === null
  );
  windows.value = versionRows.map(timeBandWindowDraftFromRow);
});

/** 回执/截断视图态：正按钮=完成（自动关）；表单态：确认改窗（成功后 return false 留弹窗切回执）。 */
async function handlePositiveClick() {
  if (receipt.value || versionTruncated.value) return true;
  if (loadingVersion.value || !props.target) return false;
  showErrors.value = true;
  const windowsOk = windows.value.length > 0 && windows.value.every(draft => validateTimeBandWindowDraft(draft) === null);
  if (!windowsOk) return false;
  const command: Api.Aiplatform.RewindowTimeBandRuleCommand = {
    windows: windows.value.map(timeBandWindowDraftToCommand),
    effectiveFrom: effectiveFromTs.value === null ? null : tsToUtcInstant(effectiveFromTs.value)
  };
  submitting.value = true;
  const { data, error } = await fetchRewindowAiplatformTimeBandRule(props.target.id, command);
  submitting.value = false;
  if (!error && data) {
    receipt.value = data;
    emit('success');
    return false;
  }
  // 失败：onError 已统一弹透传 message；返回 false 阻止自动关（用户可修正重试）
  return false;
}
</script>

<template>
  <NModal
    v-model:show="visible"
    :title="receipt ? $t('page.aiplatform.timeBandRule.rewindowModal.receiptTitle') : $t('page.aiplatform.timeBandRule.rewindowModal.title')"
    preset="dialog"
    :positive-text="receipt || versionTruncated ? $t('page.aiplatform.timeBandRule.rewindowModal.done') : $t('page.aiplatform.timeBandRule.rewindowModal.confirm')"
    :negative-text="receipt || versionTruncated ? undefined : $t('common.cancel')"
    :positive-button-props="{ disabled: loadingVersion, loading: submitting }"
    @positive-click="handlePositiveClick"
  >
    <!-- 回执视图：closed/opened 双段（同事务库内事实——被关行保留原操作者） -->
    <template v-if="receipt">
      <NAlert type="success" :show-icon="false" class="mb-12px">
        {{ $t('page.aiplatform.timeBandRule.rewindowModal.receiptNote') }}
      </NAlert>
      <TimeBandReceiptSection
        :label="$t('page.aiplatform.timeBandRule.rewindowModal.receiptClosed')"
        tag-type="default"
        :rows="receipt.closed"
      />
      <TimeBandReceiptSection
        :label="$t('page.aiplatform.timeBandRule.rewindowModal.receiptOpened')"
        tag-type="success"
        :rows="receipt.opened"
      />
    </template>
    <!-- 预填截断守卫面：通道行数触上界——缺窗即丢窗红线，阻断提交仅可关闭 -->
    <NAlert v-else-if="versionTruncated" type="error" :show-icon="false" class="mt-12px">
      {{ $t('page.aiplatform.timeBandRule.rewindowModal.versionTruncated') }}
    </NAlert>
    <!-- 表单视图（预填＝被关版本全部窗口） -->
    <NSpin v-else :show="loadingVersion">
      <NForm label-placement="top" class="pt-12px">
        <div class="mb-12px text-13px text-gray-500">
          {{
            $t('page.aiplatform.timeBandRule.target', {
              provider: target?.provider,
              effectiveFrom: target ? formatDateTime(target.effectiveFrom) : '-'
            })
          }}
        </div>
        <NAlert type="warning" :show-icon="false" class="mb-12px">
          {{ $t('page.aiplatform.timeBandRule.rewindowModal.tip') }}
        </NAlert>
        <TimeBandWindowsEditor v-model:windows="windows" v-model:show-errors="showErrors" />
        <NFormItem :label="$t('page.aiplatform.timeBandRule.form.effectiveFrom')" class="mt-12px">
          <NDatePicker
            v-model:value="effectiveFromTs"
            type="datetime"
            clearable
            :placeholder="$t('page.aiplatform.timeBandRule.form.effectiveFromPlaceholder')"
            class="w-260px"
          />
        </NFormItem>
      </NForm>
    </NSpin>
  </NModal>
</template>
