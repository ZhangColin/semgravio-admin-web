<script setup lang="ts">
/**
 * 平台用户可搜索下拉（#138，共享层组件）——项目清单「归属账号」筛选与项目资金签「扣减源改选」
 * 共用。数据源复用平台用户清单读口 `GET /aiplatform/users`（远程搜索显示名／登录标识），
 * 不新增字典端点；回显当前选中值名称、可清空。
 *
 * 无 `user:read` 码时不发请求（降级为手输账户 ID 的 NInput——本组件从不绕开读码门控）。
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NInput, NSelect } from 'naive-ui';
import type { SelectOption } from 'naive-ui';
import { USER_READ_AUTH } from '@/constants/aiplatform';
import { fetchGetAiplatformUserList } from '@/service/api';
import { useAuth } from '@/hooks/business/auth';
import { $t } from '@/locales';

defineOptions({ name: 'PlatformUserSelect' });

const props = defineProps<{
  /** 自定义占位文案（缺省：选择平台用户（可搜索））。 */
  placeholder?: string;
}>();

const value = defineModel<string | null>('value', { default: null });

const { hasAuth } = useAuth();
const canSearch = computed(() => hasAuth(USER_READ_AUTH));

const options = ref<SelectOption[]>([]);
const loading = ref(false);
/** 已见过的用户标签缓存（远程搜索换关键词后仍能回显当前值的显示名）。 */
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
  () => props.placeholder ?? $t('page.aiplatform.project.userSelect.placeholder')
);

let searchTimer: ReturnType<typeof setTimeout> | null = null;

async function load(accountKeyword: string) {
  if (!canSearch.value) return;
  const keyword = accountKeyword.trim();
  loading.value = true;
  const params: Api.Aiplatform.UserSearchParams = { page: 1, size: 20 };
  if (keyword) params.keyword = keyword;
  const { data, error } = await fetchGetAiplatformUserList(params);
  loading.value = false;
  if (error || !data) return;
  const rows = data.items ?? [];
  const nextCache = { ...labelCache.value };
  rows.forEach(row => {
    nextCache[row.accountId] = `${row.displayName}（${row.accountId}）`;
  });
  labelCache.value = nextCache;
  options.value = rows.map(row => ({
    value: row.accountId,
    label: nextCache[row.accountId]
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
    :placeholder="$t('page.aiplatform.project.userSelect.fallbackPlaceholder')"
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
