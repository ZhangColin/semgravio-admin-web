import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

/**
 * 页签状态与 URL query 同步（#136）：`?tab=` 可直达、刷新／分享保留；切签写回 query（replace 不增历史栈）。
 * 缺省或未收录值回落首签（默认首签正确）。仅管状态与 URL 同步，页签内容由调用页 NTabs 承载
 * （display-directive 缺省 if：切签卸载重挂＝进入／切签即加载对应数据）。
 */
export function useQueryTab<T extends string>(tabs: readonly T[], defaultTab: T, queryKey = 'tab') {
  const route = useRoute();
  const router = useRouter();

  function normalize(value: unknown): T {
    return typeof value === 'string' && (tabs as readonly string[]).includes(value) ? (value as T) : defaultTab;
  }

  const activeTab = ref<T>(normalize(route.query[queryKey]));

  watch(
    () => route.query[queryKey],
    value => {
      activeTab.value = normalize(value);
    }
  );

  function setTab(tab: T) {
    activeTab.value = tab;
    if (route.query[queryKey] === tab) return;
    router.replace({ query: { ...route.query, [queryKey]: tab } });
  }

  return { activeTab, setTab };
}
