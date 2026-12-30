import type { RouteRecordRaw } from 'vue-router';
import BaseLayout from '@/layouts/base-layout/index.vue';

/**
 * 本地常驻详情路由（非菜单，手写，不改 `src/router/elegant/*` 生成产物；#137 起）。
 *
 * 复杂对象的独立详情页不进菜单树、也不进 `GET /menus/my` 动态树，但需「登录即可直达」并随
 * 动态模式的常量路由一起注册：在 route store 的 `handleConstantAndAuthRoutes` 里追加到注册表
 * （每次重置/初始化路由都在场，避免被 resetVueRoutes 清掉）。meta 不带 `constant: true`——
 * 路由守卫仍校验登录；页内按读码 `hasAuth` 门控（无读码不发请求、呈现无权提示）。
 * `meta.activeMenu` 指向所属列表页路由键，全局面包屑据此补全「目录 → 列表 → 详情」层级。
 *
 * 路径约定（#133 spec）：`/aiplatform/<domain>/:id`；后续项目／订单／合同／供应商账号／技能／
 * 智能体配置／模型配置／能力配置详情页按票追加于此。非菜单清单页 `/aiplatform/payment/pending`
 * （#142 待核验付款清单）也走本表：不进菜单树、带返回／面包屑、读码 `payment:read` 页内门控。
 */
export function createAiplatformLocalDetailRoutes(): RouteRecordRaw[] {
  return [
    {
      path: '/aiplatform/user/:accountId',
      component: BaseLayout,
      children: [
        {
          name: 'aiplatform_user_detail',
          path: '',
          component: () => import('@/views/aiplatform/user/modules/user-detail-page.vue'),
          meta: {
            title: '用户详情',
            i18nKey: 'page.aiplatform.user.detailTitle',
            activeMenu: 'aiplatform_user',
            hideInMenu: true
          }
        }
      ]
    },
    {
      path: '/aiplatform/project/:projectId',
      component: BaseLayout,
      children: [
        {
          name: 'aiplatform_project_detail',
          path: '',
          component: () => import('@/views/aiplatform/project/modules/project-detail-page.vue'),
          meta: {
            title: '项目详情',
            i18nKey: 'page.aiplatform.project.detailTitle',
            activeMenu: 'aiplatform_project',
            hideInMenu: true
          }
        }
      ]
    },
    {
      path: '/aiplatform/order/:orderId',
      component: BaseLayout,
      children: [
        {
          name: 'aiplatform_order_detail',
          path: '',
          component: () => import('@/views/aiplatform/order/modules/order-detail-page.vue'),
          meta: {
            title: '订单详情',
            i18nKey: 'page.aiplatform.order.detailTitle',
            activeMenu: 'aiplatform_order',
            hideInMenu: true
          }
        }
      ]
    },
    {
      path: '/aiplatform/contract/:contractId',
      component: BaseLayout,
      children: [
        {
          name: 'aiplatform_contract_detail',
          path: '',
          component: () => import('@/views/aiplatform/contract/modules/contract-detail-page.vue'),
          meta: {
            title: '合同详情',
            i18nKey: 'page.aiplatform.contract.detailTitle',
            activeMenu: 'aiplatform_contract',
            hideInMenu: true
          }
        }
      ]
    },
    {
      // #145 供应商账号详情：providerKey 路径段寻址（协议路由前缀；encodeURIComponent 编码）。
      path: '/aiplatform/provider/account/:providerKey',
      component: BaseLayout,
      children: [
        {
          name: 'aiplatform_provider_account_detail',
          path: '',
          component: () => import('@/views/aiplatform/provider_account/modules/provider-account-detail-page.vue'),
          meta: {
            title: '供应商账号详情',
            i18nKey: 'page.aiplatform.providerAccount.detailTitle',
            activeMenu: 'aiplatform_provider_account',
            hideInMenu: true
          }
        }
      ]
    },
    {
      // #145 技能详情：id 为 opaque 串（可含 `builtin:` 前缀），路由段 URL 编码。
      // 自定义参数正则排除退役旧深链 `/aiplatform/skill/assignment`（保持原地 404，不重定向）——
      // vue-router tokenizer 以第一个未转义 `)` 结束自定义正则，内层需转义。
      path: '/aiplatform/skill/:id((?!assignment\\).+)',
      component: BaseLayout,
      children: [
        {
          name: 'aiplatform_skill_detail',
          path: '',
          component: () => import('@/views/aiplatform/skill/modules/skill-detail-page.vue'),
          meta: {
            title: '技能详情',
            i18nKey: 'page.aiplatform.skill.detailTitle',
            activeMenu: 'aiplatform_skill',
            hideInMenu: true
          }
        }
      ]
    },
    {
      // #146 模型配置详情：configKey 路径段寻址（概览／候选队列／编排留痕／变更留痕四签）。
      path: '/aiplatform/model/config/:configKey',
      component: BaseLayout,
      children: [
        {
          name: 'aiplatform_model_config_detail',
          path: '',
          component: () => import('@/views/aiplatform/model_config/modules/model-config-detail-page.vue'),
          meta: {
            title: '模型配置详情',
            i18nKey: 'page.aiplatform.modelConfig.detailTitle',
            activeMenu: 'aiplatform_model_config',
            hideInMenu: true
          }
        }
      ]
    },
    {
      // #146 能力配置详情：capabilityKey 路径段寻址（无单行读口，清单取对应能力）。
      path: '/aiplatform/capability/config/:capabilityKey',
      component: BaseLayout,
      children: [
        {
          name: 'aiplatform_capability_config_detail',
          path: '',
          component: () => import('@/views/aiplatform/capability_config/modules/capability-config-detail-page.vue'),
          meta: {
            title: '能力配置详情',
            i18nKey: 'page.aiplatform.capabilityConfig.detailTitle',
            activeMenu: 'aiplatform_capability_config',
            hideInMenu: true
          }
        }
      ]
    },
    {
      // #146 智能体配置详情：agentKey（main／executor）路径段寻址（配置／变更留痕／边缘调用点／工具面四签）。
      path: '/aiplatform/agent/config/:agentKey',
      component: BaseLayout,
      children: [
        {
          name: 'aiplatform_agent_config_detail',
          path: '',
          component: () => import('@/views/aiplatform/agent_config/modules/agent-config-detail-page.vue'),
          meta: {
            title: '智能体配置详情',
            i18nKey: 'page.aiplatform.agentConfig.detailTitle',
            activeMenu: 'aiplatform_agent_config',
            hideInMenu: true
          }
        }
      ]
    },
    {
      // #142 待核验付款清单（非菜单本地路由，与工作台 pendingPaymentVouchers.entry.routePath 一致）：
      // 路由名 parentKey（aiplatform_finance）＝activeMenu → 面包屑「AI 平台 → 资金与成本 → 待核验付款清单」。
      path: '/aiplatform/payment/pending',
      component: BaseLayout,
      children: [
        {
          name: 'aiplatform_finance_pending',
          path: '',
          component: () => import('@/views/aiplatform/payment/modules/pending-payment-page.vue'),
          meta: {
            title: '待核验付款清单',
            i18nKey: 'page.aiplatform.payment.pendingTitle',
            activeMenu: 'aiplatform_finance',
            hideInMenu: true
          }
        }
      ]
    }
  ];
}
