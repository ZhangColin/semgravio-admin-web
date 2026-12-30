<script setup lang="tsx">
/**
 * AI 平台知识观测页「向量健康」页签（#136 并入；#117，BFF #145 镜像 aiplatform #639）。
 *
 * 置顶向量服务健康卡（`GET /aiplatform/knowledge-health` 当次探活三件：available / checkedAt /
 * elapsedMs〔JSON string〕）；探活失败只报不可用（`available=false` 照常 200），呈现「不可用」而非报错页；
 * HTTP 502 走报错态（与 200 不可用态区分）。权限码 `admin:aiplatform:knowledge:read` 由父页 shell 统一门控
 * （无码不挂载本页签＝零请求＋403 提示）。
 */
import { onMounted, ref } from 'vue';
import { NButton, NTag } from 'naive-ui';
import { fetchGetAiplatformKnowledgeHealth } from '@/service/api';
import { $t } from '@/locales';
import { formatCount, formatDateTime } from '@/utils/common';

defineOptions({ name: 'KnowledgeHealthPane' });

/* ---- 向量服务健康卡 ---- */
const health = ref<Api.Aiplatform.VectorHealth | null>(null);
const healthLoading = ref(false);
const healthError = ref(false);

async function loadHealth() {
  healthLoading.value = true;
  healthError.value = false;
  const { data, error } = await fetchGetAiplatformKnowledgeHealth();
  healthLoading.value = false;
  if (!error && data) {
    health.value = data;
  } else {
    healthError.value = true;
    health.value = null;
  }
}

/** 格式化探活耗时（JSON string 毫秒 → 千分位 + ms，兜底 '-'）。 */
function formatElapsedMs(value?: string | null): string {
  const formatted = formatCount(value);
  return formatted === '-' ? '-' : `${formatted} ms`;
}

onMounted(loadHealth);
</script>

<template>
  <!-- 向量服务健康卡（当次探活三件；200 available=false 呈现不可用而非报错页） -->
  <NCard
    :title="$t('page.aiplatform.knowledge.health.title')"
    :bordered="false"
    size="small"
    class="card-wrapper knowledge-health-card"
  >
    <template #header-extra>
      <NButton size="small" :loading="healthLoading" @click="loadHealth">
        {{ $t('page.aiplatform.knowledge.health.reprobe') }}
      </NButton>
    </template>

    <NResult
      v-if="healthError"
      status="error"
      size="small"
      :title="$t('page.aiplatform.knowledge.health.loadError')"
    />
    <NSpin v-else :show="healthLoading && !health">
      <div v-if="health" class="flex-col gap-12px">
        <NGrid :x-gap="16" :y-gap="12" cols="1 s:3" responsive="screen">
          <NGi>
            <div class="flex-col gap-4px">
              <span class="text-12px text-#999">{{ $t('page.aiplatform.knowledge.health.status') }}</span>
              <div>
                <NTag :type="health.available ? 'success' : 'error'" size="medium">
                  {{
                    health.available
                      ? $t('page.aiplatform.knowledge.health.available')
                      : $t('page.aiplatform.knowledge.health.unavailable')
                  }}
                </NTag>
              </div>
            </div>
          </NGi>
          <NGi>
            <div class="flex-col gap-4px">
              <span class="text-12px text-#999">{{ $t('page.aiplatform.knowledge.health.checkedAt') }}</span>
              <span class="text-16px font-mono">{{ formatDateTime(health.checkedAt) }}</span>
            </div>
          </NGi>
          <NGi>
            <div class="flex-col gap-4px">
              <span class="text-12px text-#999">{{ $t('page.aiplatform.knowledge.health.elapsedMs') }}</span>
              <span class="text-16px font-mono">{{ formatElapsedMs(health.elapsedMs) }}</span>
            </div>
          </NGi>
        </NGrid>
        <div v-if="!health.available" class="text-12px text-#d03050">
          {{ $t('page.aiplatform.knowledge.health.unavailableTip') }}
        </div>
      </div>
    </NSpin>
  </NCard>
</template>
