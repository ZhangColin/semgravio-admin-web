<script setup lang="tsx">
/**
 * AI 平台知识观测页（#117，BFF #145 镜像 aiplatform #639）——向量健康探活＋命中留痕清单合一页：
 * - 上方置顶向量服务健康卡（`GET /aiplatform/knowledge-health` 当次探活三件：available / checkedAt / elapsedMs〔JSON string〕）；
 *   探活失败只报不可用（`available=false` 照常 200），呈现「不可用」而非报错页。
 * - 下方命中留痕筛选与分页表（`GET /aiplatform/knowledge-retrievals` cartisan `PageResponse`）：
 *   行内 tag 明确区分「已命中」「无命中（真没有）」「已降级（服务挂了）」三态；命中条目呈现
 *   类别／来源项目展示名／标题／片段四件；分页 1-based，行序服务端定死＝检索时间倒序（表格不开排序）。
 * - 两读口共用权限码 `admin:aiplatform:knowledge:read`（无码不发请求、呈现 403 无权提示）。
 */
import { computed, onMounted, ref } from 'vue';
import { NButton, NEllipsis, NTag } from 'naive-ui';
import { KNOWLEDGE_READ_AUTH } from '@/constants/aiplatform';
import { fetchGetAiplatformKnowledgeHealth, fetchGetAiplatformKnowledgeRetrievals } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { useNaivePaginatedTable } from '@/hooks/common/table';
import { $t } from '@/locales';
import { formatCount, formatDateTime } from '@/utils/common';
import AiplatformKnowledgeSearch from './modules/knowledge-search.vue';

defineOptions({ name: 'AiplatformKnowledge' });

const { hasAuth } = useAuth();
const canRead = computed(() => hasAuth(KNOWLEDGE_READ_AUTH));

/* ---- 向量服务健康卡 ---- */
const health = ref<Api.Aiplatform.VectorHealth | null>(null);
const healthLoading = ref(false);
const healthError = ref(false);

async function loadHealth() {
  if (!canRead.value) return;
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

onMounted(() => {
  if (canRead.value) {
    loadHealth();
  }
});

/* ---- 命中留痕分页表（cartisan PageResponse，1-based，无 sort） ---- */
const searchParams = ref<Api.Aiplatform.KnowledgeRetrievalSearchParams>({ page: 1, size: 10 });

const { columns, columnChecks, data, getData, getDataByPage, loading, mobilePagination, scrollX } = useNaivePaginatedTable({
  api: () => fetchGetAiplatformKnowledgeRetrievals(searchParams.value),
  immediate: canRead.value,
  paginationProps: {
    pageSizes: [10, 20, 50, 100]
  },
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
    return {
      data: [],
      pageNum: searchParams.value.page,
      pageSize: searchParams.value.size,
      total: 0
    };
  },
  onPaginationParamsChange: params => {
    searchParams.value.page = params.page ?? 1;
    searchParams.value.size = params.pageSize ?? 10;
  },
  columns: () => [
    {
      key: 'recordedAt',
      title: $t('page.aiplatform.knowledge.table.recordedAt'),
      align: 'center',
      width: 170,
      render: row => formatDateTime(row.recordedAt)
    },
    {
      key: 'projectId',
      title: $t('page.aiplatform.knowledge.table.projectId'),
      align: 'center',
      width: 190,
      render: row => <span class="font-mono">{row.projectId}</span>
    },
    {
      key: 'id',
      title: $t('page.aiplatform.knowledge.table.id'),
      align: 'center',
      width: 190,
      render: row => <span class="font-mono text-12px text-#666">{row.id}</span>
    },
    {
      key: 'state',
      title: $t('page.aiplatform.knowledge.table.state'),
      align: 'center',
      width: 110,
      render: row => {
        if (row.degraded) {
          return (
            <NTag type="error" size="small">
              {$t('page.aiplatform.knowledge.stateEnum.degraded')}
            </NTag>
          );
        }
        const hits = row.hits ?? [];
        if (hits.length > 0) {
          return (
            <NTag type="success" size="small">
              {$t('page.aiplatform.knowledge.stateEnum.hit')}
            </NTag>
          );
        }
        return (
          <NTag type="default" size="small">
            {$t('page.aiplatform.knowledge.stateEnum.noHits')}
          </NTag>
        );
      }
    },
    {
      key: 'hits',
      title: $t('page.aiplatform.knowledge.table.hits'),
      align: 'left',
      minWidth: 460,
      render: row => {
        const hits = row.hits ?? [];
        if (hits.length === 0) {
          return row.degraded ? (
            <span class="text-12px text-#d03050">{$t('page.aiplatform.knowledge.table.emptyDegraded')}</span>
          ) : (
            <span class="text-12px text-#999">{$t('page.aiplatform.knowledge.table.emptyNoHits')}</span>
          );
        }
        return (
          <div class="flex-col gap-6px py-2px">
            {hits.map((hit, idx) => (
              <div key={`${row.id}-${idx}`} class="rounded-4px bg-#f7f8fa px-8px py-6px dark:bg-white/5">
                <div class="flex flex-wrap items-center gap-6px">
                  <NTag type="info" size="small">
                    {hit.kind}
                  </NTag>
                  <span class="font-medium">{hit.title || '-'}</span>
                  <span class="text-12px text-#666">
                    {$t('page.aiplatform.knowledge.table.sourceProject')}: {hit.sourceProjectName || '-'}
                  </span>
                </div>
                <div class="mt-4px text-12px text-#555 dark:text-#bbb">
                  <NEllipsis lineClamp={3} expandTrigger="click" tooltip={false} class="whitespace-pre-wrap break-words">
                    {hit.chunk || '-'}
                  </NEllipsis>
                </div>
              </div>
            ))}
          </div>
        );
      }
    }
  ]
});

function getRowKey(row: Api.Aiplatform.KnowledgeRetrieval) {
  return row.id;
}

/** 接筛选条提交：清空旧筛选、并入新筛选，回到第一页。 */
function handleSearch(filter: Api.Aiplatform.KnowledgeRetrievalFilter) {
  searchParams.value = { page: 1, size: searchParams.value.size, ...filter };
  getDataByPage(1);
}
</script>

<template>
  <div class="min-h-500px flex-col-stretch gap-16px">
    <NCard v-if="!canRead" :bordered="false" size="small" class="card-wrapper">
      <NResult status="403" size="small" :title="$t('page.aiplatform.knowledge.noPermission')" />
    </NCard>

    <template v-else>
      <!-- 置顶：向量服务健康卡（当次探活三件；200 available=false 呈现不可用而非报错页） -->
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

      <!-- 中段：命中留痕两维筛选（projectId 精确＋from/to 检索时间闭区间，均可缺省） -->
      <AiplatformKnowledgeSearch @search="handleSearch" />

      <!-- 下方：命中留痕分页表（行序服务端定死＝检索时间倒序，表格不开排序） -->
      <NCard :title="$t('page.aiplatform.knowledge.table.title')" :bordered="false" size="small" class="card-wrapper">
        <template #header-extra>
          <TableHeaderOperation
            v-model:columns="columnChecks"
            :hide-add="true"
            :hide-delete="true"
            :loading="loading"
            @refresh="getData"
          />
        </template>
        <NDataTable
          :columns="columns"
          :data="data"
          size="small"
          :scroll-x="scrollX"
          :loading="loading"
          remote
          :row-key="getRowKey"
          :pagination="mobilePagination"
          :bordered="false"
        />
      </NCard>
    </template>
  </div>
</template>
