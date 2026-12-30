<script setup lang="ts">
/**
 * 项目可搜索下拉（#143，共享层组件）——知识素材／数据标注／知识观测的项目筛选共用。
 * 数据源复用项目清单读口 `GET /aiplatform/projects`（远程搜索项目名／所属用户显示名），
 * 不新增字典端点；回显当前选中值名称、可清空；提交值仍为 projectId 精确参数。
 *
 * 无 `project:read` 码时不发请求（降级为手输项目 ID 的 NInput——本组件从不绕开读码门控）。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NInput, NSelect } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import { PROJECT_READ_AUTH } from '@/constants/aiplatform';
import { fetchGetAiplatformProjectList } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';

defineOptions({ name: 'ProjectSelect' });

const props = defineProps<{
  /** 自定义占位文案（缺省：选择项目（可搜索））。 */
  placeholder?: string;
}>();

const value = defineModel<string | null>('value', { default: null });

const { hasAuth } = useAuth();
const canSearch = computed(() => hasAuth(PROJECT_READ_AUTH));

const options = ref<SelectOption[]>([]);
const loading = ref(false);
/** 已见过的项目标签缓存（远程搜索换关键词后仍能回显当前值的显示名）。 */
const labelCache = ref<Record<string, string>>({});

const selectOptions = computed<SelectOption[]>(() => {
  const list = [...options.value];
  const current = value.value;
  if (current && !list.some(item => item.value === current)) {
    list.unshift({ value: current, label: labelCache.value[current] ?? current });
  }
  return list;
});

const placeholderText = computed(
  () => props.placeholder ?? $t('page.aiplatform.project.projectSelect.placeholder')
);

let searchTimer: ReturnType<typeof setTimeout> | null = null;

async function load(projectKeyword: string) {
  if (!canSearch.value) return;
  const keyword = projectKeyword.trim();
  loading.value = true;
  const params: Api.Aiplatform.ProjectSearchParams = { page: 1, size: 20 };
  if (keyword) params.keyword = keyword;
  const { data, error } = await fetchGetAiplatformProjectList(params);
  loading.value = false;
  if (error || !data) return;
  const rows = data.items ?? [];
  const nextCache = { ...labelCache.value };
  rows.forEach(row => {
    nextCache[row.id] = `${row.name}（${row.id}）`;
  });
  labelCache.value = nextCache;
  options.value = rows.map(row => ({
    value: row.id,
    label: nextCache[row.id]
  }));
}

function handleSearch(query: string) {
  if (searchTimer) clearTimeout(searchTimer);
  searchTimer = setTimeout(() => load(query), 200);
}

onMounted(() => {
  if (canSearch.value) load('');
});

onBeforeUnmount(() => {
  if (searchTimer) clearTimeout(searchTimer);
});

watch(canSearch, next => {
  if (next) load('');
});
</script>

<template>
  <NInput
    v-if="!canSearch"
    v-model:value="value"
    :placeholder="$t('page.aiplatform.project.projectSelect.fallbackPlaceholder')"
    clearable
  />
  <NSelect
    v-else
    v-model:value="value"
    :options="selectOptions"
    :loading="loading"
    :placeholder="placeholderText"
    filterable
    remote
    clearable
    @search="handleSearch"
  />
</template>
