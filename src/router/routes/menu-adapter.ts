import type { RouteMeta } from 'vue-router';
import type { ElegantConstRoute } from '@elegant-router/types';

const ROUTE_DEGREE_SPLITTER = '_';
const BASE_LAYOUT_COMPONENT = 'layout.base';

/**
 * 动态菜单二级目录适配（手写本地路由适配层，#135）。
 *
 * 后端 `/menus/my` 的 AI 平台五分组是二级目录节点：routeName 含下划线（`aiplatform_operation` 等）、
 * component 为 `layout.base`（无 view）。elegant-router 生成产物 `src/router/elegant/transform.ts`
 * 会把「name 含下划线且带 children」的节点拍平：子叶直接挂到一级目录下，目录自身成为一个无子级的
 * layout 节点——直接访问目录路径会渲染嵌套双布局的空壳，一级路径 `/aiplatform` 还会 redirect 到
 * 这个目录壳。本文件在注册 Vue 路由前剥离此类目录节点、把子叶提升到父级（保住目录分组顺序：
 * 按目录序重排子叶 meta.order），侧栏分组与面包屑仍由未改写的菜单树（route store 的 sortRoutes）驱动。
 * 不修改 `src/router/elegant/*` 生成产物。
 */

/** 二级目录节点：routeName 含下划线（非一级）且 component 为 base layout（纯目录无页）。 */
function isSecondLevelDirectory(route: ElegantConstRoute): boolean {
  return (
    typeof route.name === 'string' &&
    route.name.includes(ROUTE_DEGREE_SPLITTER) &&
    route.component === BASE_LAYOUT_COMPONENT
  );
}

function routeMeta(route: ElegantConstRoute): RouteMeta {
  return route.meta ?? { title: route.name };
}

function withOrder(route: ElegantConstRoute, order: number): ElegantConstRoute {
  return { ...route, meta: { ...routeMeta(route), order } };
}

/** 过滤无子叶的二级目录节点（避免侧栏渲染出无落点的可点目录项）。 */
export function pruneEmptySecondLevelDirectories(routes: ElegantConstRoute[]): ElegantConstRoute[] {
  return routes.flatMap(route => {
    if (isSecondLevelDirectory(route) && !route.children?.length) return [];
    if (!route.children?.length) return [route];
    return [{ ...route, children: pruneEmptySecondLevelDirectories(route.children) }];
  });
}

/**
 * 注册 Vue 路由前调用：剥离二级目录壳并把其子叶提升为父级 children（顺序＝父级原 children 序，
 * 即 sortRoutesByOrder 后的目录序 + 目录内叶序）。返回新树，不改写入参（菜单树仍保留目录层级）。
 */
export function adaptMenuRoutesForVueRouter(routes: ElegantConstRoute[]): ElegantConstRoute[] {
  return routes.flatMap(route => {
    if (!route.children?.length) {
      return isSecondLevelDirectory(route) ? [] : [route];
    }

    // 极端拓扑：二级目录挂在顶层——直接提升其子叶
    if (isSecondLevelDirectory(route)) {
      return route.children.map((child, index) => withOrder(child, index + 1));
    }

    const children: ElegantConstRoute[] = [];
    for (const child of route.children) {
      if (isSecondLevelDirectory(child)) {
        (child.children ?? []).forEach(grandChild => {
          children.push(withOrder(grandChild, children.length + 1));
        });
      } else {
        children.push(withOrder(child, children.length + 1));
      }
    }

    return [{ ...route, meta: routeMeta(route), children }];
  });
}
