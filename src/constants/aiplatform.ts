/**
 * AI 平台领域常量（aiplatform，#56/#57/#58/#60/#61/#62/#63/#64/#67/#68/#69）——订单域 + 项目域 + 沙箱域 + 成本域 + 单价表域 + 素材域 + 技能域 + 指派域 + 智能体配置域。
 *
 * `status` 是 Integer code，响应带 `statusName` 中文名（ADR-0009 直读）——
 * 列表/详情/下拉标签文案直接用响应 `statusName` 原值（aiplatform 链路有 *Name，与 account 域
 * 无 *Name、需 record 映射不同，故本域无 statusRecord）；
 * 本文件只服务**筛选下拉选项与标签配色**（按钮门控用 `status` code：未支付=1|2 可报价/取消；3 已支付可重试归档）。
 * 整数枚举范式：手写 options、不走 transformRecordToOption（number 键运行时被压 string，破坏 NSelect）。
 */

/** 订单读权限码（列表与详情页读面共用；#133 新码）。 */
export const ORDER_READ_AUTH = 'admin:aiplatform:order:read';

/** 订单常规写权限码（报价／范围录入／取消／重试归档——#135 收拢；创建合同挂 CONTRACT_CREATE_AUTH）。 */
export const ORDER_WRITE_AUTH = 'admin:aiplatform:order:write';

/** 订单详情页签（query `tab` 值；缺省首签 basic）：基本信息／付款核验。 */
export const ORDER_DETAIL_TABS = ['basic', 'payment'] as const;

export type OrderDetailTab = (typeof ORDER_DETAIL_TABS)[number];

/** 订单状态标签色（语义：待报价信息 / 已报价主色 / 已支付成功 / 终态灰 / 取消红）。 */
export const orderStatusTagColor: Record<Api.Aiplatform.OrderStatus, NaiveUI.ThemeColor> = {
  1: 'info',
  2: 'primary',
  3: 'success',
  4: 'default',
  5: 'error'
};

/**
 * 交付物类型标签色（系统单值 2=系统 success——设计线已随平台重设退役）。
 * 文案走响应 deliverableTypeName 直读（ADR-0009，无端侧映射）——本 Record 只配色。
 */
export const orderDeliverableTypeTagColor: Record<Api.Aiplatform.OrderDeliverableType, NaiveUI.ThemeColor> = {
  2: 'success'
};

/** 状态筛选下拉（多选；手写 number options，组件内渲染时翻译）。 */
export const orderStatusOptions: CommonType.Option<Api.Aiplatform.OrderStatus, App.I18n.I18nKey>[] = [
  { value: 1, label: 'page.aiplatform.order.statusEnum.pendingQuote' },
  { value: 2, label: 'page.aiplatform.order.statusEnum.quoted' },
  { value: 3, label: 'page.aiplatform.order.statusEnum.paid' },
  { value: 4, label: 'page.aiplatform.order.statusEnum.archived' },
  { value: 5, label: 'page.aiplatform.order.statusEnum.cancelled' }
];

/** 项目状态标签色（语义：进行中主色 / 已归档终态灰）。 */
export const projectStatusTagColor: Record<Api.Aiplatform.ProjectStatus, NaiveUI.ThemeColor> = {
  1: 'primary',
  3: 'default'
};

/** 项目读权限码（列表与详情页读面共用；#133 新码）。 */
export const PROJECT_READ_AUTH = 'admin:aiplatform:project:read';

/** 余额与流水读权限码（项目详情「资金」签读面 GET /projects/{id}/billing 共用）。 */
export const BILLING_READ_AUTH = 'admin:aiplatform:billing:read';

/** 项目详情页签（query `tab` 值；缺省首签 overview）：概览／对话／PRD／版本／文件／生产承接／资金。 */
export const PROJECT_DETAIL_TABS = [
  'overview',
  'conversation',
  'prd',
  'versions',
  'files',
  'production',
  'billing'
] as const;

export type ProjectDetailTab = (typeof PROJECT_DETAIL_TABS)[number];

/**
 * 项目容器状态六档（#133）：1 未生成 2 启动中 3 已封存 4 休眠 5 运行中 6 异常。
 * 文案走响应 containerStatusName 直读；本 Record 只配色，options 服务筛选下拉。
 */
export const projectContainerStatusTagColor: Record<Api.Aiplatform.ProjectContainerStatus, NaiveUI.ThemeColor> = {
  1: 'default',
  2: 'warning',
  3: 'default',
  4: 'info',
  5: 'success',
  6: 'error'
};

export const projectContainerStatusOptions: CommonType.Option<
  Api.Aiplatform.ProjectContainerStatus,
  App.I18n.I18nKey
>[] = [
  { value: 1, label: 'page.aiplatform.project.containerStatusEnum.notGenerated' },
  { value: 2, label: 'page.aiplatform.project.containerStatusEnum.starting' },
  { value: 3, label: 'page.aiplatform.project.containerStatusEnum.sealed' },
  { value: 4, label: 'page.aiplatform.project.containerStatusEnum.hibernated' },
  { value: 5, label: 'page.aiplatform.project.containerStatusEnum.running' },
  { value: 6, label: 'page.aiplatform.project.containerStatusEnum.error' }
];

/**
 * 项目状态筛选三档单选（全部='all' 占位缺省不传参；与订单多选有意不同——provider 项目清单只收单值）。
 * 整数枚举手写 options 先例；「全部」用 'all' 哨兵字符串（NRadio value 不收 null）。
 */
export const projectStatusRadioOptions: { value: 'all' | Api.Aiplatform.ProjectStatus; label: App.I18n.I18nKey }[] = [
  { value: 'all', label: 'page.aiplatform.project.statusEnum.all' },
  { value: 1, label: 'page.aiplatform.project.statusEnum.inProgress' },
  { value: 3, label: 'page.aiplatform.project.statusEnum.archived' }
];

/**
 * 保持运行筛选三态单选（#132：全部='all' 缺省不传参 / on 传 true / off 传 false；重置回全部）。
 * 与项目状态三档同型——NRadio value 不收 null，用 'all' 哨兵。label 组件内渲染时翻译。
 */
export const projectKeepRunningRadioOptions: {
  value: 'all' | 'on' | 'off';
  label: App.I18n.I18nKey;
}[] = [
  { value: 'all', label: 'page.aiplatform.project.keepRunning.filter.all' },
  { value: 'on', label: 'page.aiplatform.project.keepRunning.filter.on' },
  { value: 'off', label: 'page.aiplatform.project.keepRunning.filter.off' }
];

/** 保持运行开关写权限码（#132；#135 权限收拢：保持运行并入 project:write，不再单独授码）。 */
export const PROJECT_KEEP_RUNNING_AUTH = 'admin:aiplatform:project:write';

/**
 * 对话史 kind 标签色（语义：用户主色 / 智能体成功 / 问答卡 warning / 作答 info / 收尾卡红 /
 * 平台引导灰 / 报价卡主色——订单语义事件，与用户发言共用 primary 作金额类高亮）。
 */
export const conversationKindTagColor: Record<Api.Aiplatform.ConversationEntryKind, NaiveUI.ThemeColor> = {
  1: 'primary',
  2: 'success',
  3: 'warning',
  4: 'info',
  5: 'error',
  6: 'default',
  7: 'primary',
  8: 'error'
};

/** 账户动账与计费参数敏感写权限码（hasAuth 门控用；账户级三操作在平台用户详情、计费参数在余额与流水页、扣减源在项目详情资金签，见 ADR-0004）。 */
export const billingWriteAuth: Record<Api.Aiplatform.BillingAction, string> = {
  grant: 'admin:aiplatform:billing:grant',
  manualTopup: 'admin:aiplatform:billing:manual-topup',
  adjust: 'admin:aiplatform:billing:adjust',
  deductionSource: 'admin:aiplatform:billing:deduction-source',
  param: 'admin:aiplatform:billing:param'
};

/** 扣减源单选选项（1=账户余额 2=项目余额）。 */
export const billingDeductionSourceOptions: CommonType.Option<
  Api.Aiplatform.BillingDeductionSource,
  App.I18n.I18nKey
>[] = [
  { value: 1, label: 'page.aiplatform.project.billing.sourceAccount' },
  { value: 2, label: 'page.aiplatform.project.billing.sourceProject' }
];

/* ---- 沙箱域（#60）---- */

/** 期望态筛选下拉（单选；手写 number options，组件内渲染时翻译；漂移清单=运行(1)+无容器(3) 组合）。 */
export const desiredStateOptions: CommonType.Option<Api.Aiplatform.WorkspaceDesiredState, App.I18n.I18nKey>[] = [
  { value: 1, label: 'page.aiplatform.workspace.desiredEnum.running' },
  { value: 2, label: 'page.aiplatform.workspace.desiredEnum.hibernated' },
  { value: 3, label: 'page.aiplatform.workspace.desiredEnum.sealed' }
];

/** 实态筛选下拉（单选；探查一瞥不落库——UNKNOWN 是诚实位，探查失败≠容器不在）。 */
export const containerStateOptions: CommonType.Option<Api.Aiplatform.WorkspaceContainerState, App.I18n.I18nKey>[] = [
  { value: 1, label: 'page.aiplatform.workspace.actualEnum.running' },
  { value: 2, label: 'page.aiplatform.workspace.actualEnum.stopped' },
  { value: 3, label: 'page.aiplatform.workspace.actualEnum.absent' },
  { value: 4, label: 'page.aiplatform.workspace.actualEnum.unknown' }
];

/** 置备状态标签色（语义：置备中 warning / 就绪成功 / 失败红）。 */
export const provisioningStatusTagColor: Record<Api.Aiplatform.WorkspaceProvisioningStatus, NaiveUI.ThemeColor> = {
  1: 'warning',
  2: 'success',
  3: 'error'
};

/** 期望态标签色（语义：运行主色 / 休眠 info / 封存终态灰——意图侧）。 */
export const desiredStateTagColor: Record<Api.Aiplatform.WorkspaceDesiredState, NaiveUI.ThemeColor> = {
  1: 'primary',
  2: 'info',
  3: 'default'
};

/** 实态标签色（语义：运行中成功 / 已停止 warning / 无容器红（期望运行时即漂移）/ 未知灰）。 */
export const containerStateTagColor: Record<Api.Aiplatform.WorkspaceContainerState, NaiveUI.ThemeColor> = {
  1: 'success',
  2: 'warning',
  3: 'error',
  4: 'default'
};

/**
 * 中间件资源 kind 端侧映射（1=PostgreSQL 2=Redis）——resources[].kind 契约**无 *Name 字段**
 * （区别于其余枚举 ADR-0009 直读）；两值是语言无关专有名词，端侧小映射不构成 i18n 负担。
 */
export const middlewareKindLabel: Record<1 | 2, string> = {
  1: 'PostgreSQL',
  2: 'Redis'
};

/**
 * 沙箱四写可用性（列表行下拉与详情抽屉共用单点，防两处门控漂移）。
 * 契约守卫链 WSP_001→007→015→009→017 的**可前置观测子集**（kind/status/desiredState 三要素）：
 * - 非 DEV（WSP_007）：四写全拒（v1 仅 DEV；TEST/PROD 纯运行不开放干预）——不可达操作不出现。
 * - 唤醒：无状态限制——封存态走深度唤醒、漂移/已死容器走幂等重建、run 在途不受限（不动数据面）。
 * - 休眠/重建/封存（重活三写同守卫 WSP_009）：置备中(1)/封存态(3) 拒——封存态卷已删（先唤醒）、
 *   置备在途不可打断。休眠对「已休眠」幂等成功（补删残留容器），照常给——期望休眠而实态运行
 *   的残留容器行正需要它。
 * run 在途(WSP_015)/收敛任务在途(WSP_017) 不在本函数可见字段内，留给服务端裁决走透传 toast。
 */
export function availableWorkspaceActions(meta: {
  kind: Api.Aiplatform.WorkspaceEnvKind;
  status: Api.Aiplatform.WorkspaceProvisioningStatus;
  desiredState: Api.Aiplatform.WorkspaceDesiredState;
}): Api.Aiplatform.WorkspaceAction[] {
  if (meta.kind !== 1) return [];
  const heavyAllowed = meta.status !== 1 && meta.desiredState !== 3;
  return heavyAllowed ? ['wake', 'hibernate', 'rebuild', 'seal'] : ['wake'];
}

/**
 * 沙箱四写权限码（hasAuth 门控用；与门控 helper 同居单点——列表页与抽屉共用）。
 * #135：唤醒／休眠／重建／封存收拢至域写码 workspace:write（回收另走独立敏感码 workspace:reclaim）。
 */
export const workspaceWriteAuth: Record<Api.Aiplatform.WorkspaceAction, string> = {
  wake: 'admin:aiplatform:workspace:write',
  hibernate: 'admin:aiplatform:workspace:write',
  rebuild: 'admin:aiplatform:workspace:write',
  seal: 'admin:aiplatform:workspace:write'
};

/* ---- 一键回收域（#105——BFF #129 镜像 aiplatform #490/ADR-0045；项目/沙箱两端点同形回执）---- */

/**
 * 回收逐面结果标签色（语义：已清 success / 残留 error〔归收编通道，如实红不报错重试〕/
 * 未知 warning〔不算清——residueFree=false〕/ 未触碰 default〔工作区级项目面恒此值〕）。
 */
export const reclaimFaceTagColor: Record<Api.Aiplatform.ReclaimFaceStatus, NaiveUI.ThemeColor> = {
  CLEAN: 'success',
  RESIDUE: 'error',
  UNKNOWN: 'warning',
  UNTOUCHED: 'default'
};

/** 回收逐面结果 label（端侧四值映射——响应无 *Name；sedimentDraftScanVerdictLabel 先例）。 */
export const reclaimFaceStatusLabel: Record<Api.Aiplatform.ReclaimFaceStatus, App.I18n.I18nKey> = {
  CLEAN: 'page.aiplatform.reclaim.faceStatus.clean',
  RESIDUE: 'page.aiplatform.reclaim.faceStatus.residue',
  UNKNOWN: 'page.aiplatform.reclaim.faceStatus.unknown',
  UNTOUCHED: 'page.aiplatform.reclaim.faceStatus.untouched'
};

/** 回收范围 label（端侧两值映射——响应无 *Name）。 */
export const reclaimScopeLabel: Record<Api.Aiplatform.ReclaimScope, App.I18n.I18nKey> = {
  PROJECT: 'page.aiplatform.reclaim.scopeProject',
  WORKSPACE: 'page.aiplatform.reclaim.scopeWorkspace'
};

/**
 * 回收两写权限码（动刀类各一独立写码，ADR-0045——与读码/其余写码互不串）：
 * 项目详情抽屉回收钮 / 沙箱详情抽屉回收钮＋清单失联行「确认回收」按码显隐。
 */
export const PROJECT_RECLAIM_AUTH = 'admin:aiplatform:project:reclaim';
export const WORKSPACE_RECLAIM_AUTH = 'admin:aiplatform:workspace:reclaim';

/* ---- 成本域（#61）---- */

/** token 用量五档键序（stat tile / 柱状图系列 / 表格列统一顺序）。 */
export const TOKEN_TIER_KEYS = ['input', 'output', 'cacheRead', 'cacheWrite', 'reasoning'] as const;

export type TokenTierKey = (typeof TOKEN_TIER_KEYS)[number];

/** 五档档位名（i18n key；tile 标签与图表系列名共用单点）。 */
export const tokenTierLabel: Record<TokenTierKey, App.I18n.I18nKey> = {
  input: 'page.aiplatform.cost.tier.input',
  output: 'page.aiplatform.cost.tier.output',
  cacheRead: 'page.aiplatform.cost.tier.cacheRead',
  cacheWrite: 'page.aiplatform.cost.tier.cacheWrite',
  reasoning: 'page.aiplatform.cost.tier.reasoning'
};

/** 成本观测切片桶标签色（1=获客成本 info / 2=用户费用 success；文案直读 bucketName，不做端侧映射）。 */
export const costSliceBucketTagColor: Record<Api.Aiplatform.CostBucketCode, NaiveUI.ThemeColor> = {
  1: 'info',
  2: 'success'
};

/* ---- 单价表域（#62）---- */

/**
 * 计费项标签色（#129：billingItem 1–7 映射；未知码由调用方回退默认色）：1=输入（缓存未命中）info /
 * 2=输出 primary / 3=输入（缓存命中）success / 4=缓存写 warning / 5=思考 error / 6=按张 default /
 * 7=网页搜索 info（NaiveUI 六色已占满，按次工具类复用 info，非默认灰档）。
 */
export const priceBillingItemTagColor: Record<number, NaiveUI.ThemeColor> = {
  1: 'info',
  2: 'primary',
  3: 'success',
  4: 'warning',
  5: 'error',
  6: 'default',
  7: 'info'
};

/** 单价表页签（#136：单价表／时段规则两签；query `tab` 值，首签 list）。 */
export const PRICE_ENTRY_TABS = ['list', 'time-band'] as const;

export type PriceEntryTab = (typeof PRICE_ENTRY_TABS)[number];

/** 单价表两写动作（改价/停用；权限码 Record 的键约束）。 */
export type PriceEntryAction = 'reprice' | 'deactivate';

/** 单价表两写权限码（hasAuth 门控用；与沙箱域 workspaceWriteAuth 同型单点；#135 收拢至 price-entry:write）。 */
export const priceEntryWriteAuth: Record<PriceEntryAction, string> = {
  reprice: 'admin:aiplatform:price-entry:write',
  deactivate: 'admin:aiplatform:price-entry:write'
};

/* ---- 时段规则域（#106 时段规则——峰谷运营位；METER 域同门，单价表域同形）---- */

/**
 * 时段带标签色（语义：峰＝高价时段 warning 警示 / 谷＝低价时段 success——bandName 中文名随行
 * 直读，此处只管色；单价表计费项标签色映射先例的峰谷语义版）。
 */
export const timeBandTagColor: Record<Api.Aiplatform.TimeBand, NaiveUI.ThemeColor> = {
  1: 'warning',
  2: 'success'
};

/** 时段带下拉选项（单选必填；组件内渲染时翻译）。 */
export const timeBandOptions: CommonType.Option<Api.Aiplatform.TimeBand, App.I18n.I18nKey>[] = [
  { value: 1, label: 'page.aiplatform.timeBandRule.bandEnum.peak' },
  { value: 2, label: 'page.aiplatform.timeBandRule.bandEnum.valley' }
];

/**
 * 星期口径复选七项（bitmask 单值：Mon=1 Tue=2 … Sun=64——勾选集按位或编码成 dayMask，
 * 如工作日＝31；表单专用，清单 dayMaskName 压缩名服务端随行直读）。
 */
export const timeBandWeekdayOptions: CommonType.Option<number, App.I18n.I18nKey>[] = [
  { value: 1, label: 'page.aiplatform.timeBandRule.weekday.mon' },
  { value: 2, label: 'page.aiplatform.timeBandRule.weekday.tue' },
  { value: 4, label: 'page.aiplatform.timeBandRule.weekday.wed' },
  { value: 8, label: 'page.aiplatform.timeBandRule.weekday.thu' },
  { value: 16, label: 'page.aiplatform.timeBandRule.weekday.fri' },
  { value: 32, label: 'page.aiplatform.timeBandRule.weekday.sat' },
  { value: 64, label: 'page.aiplatform.timeBandRule.weekday.sun' }
];

/**
 * 时段规则三写权限码（hasAuth 门控用；#135 权限收拢：开行／调窗／停用并入 price-entry:write，
 * 与单价表共用单价域写码；read 码无页内落点——菜单可见性归 RBAC/种子）。
 */
export const timeBandRuleWriteAuth: Record<Api.Aiplatform.TimeBandRuleAction, string> = {
  open: 'admin:aiplatform:price-entry:write',
  rewindow: 'admin:aiplatform:price-entry:write',
  deactivate: 'admin:aiplatform:price-entry:write'
};

/* ---- 素材域（#63）---- */

/** 素材读码（#143：无读码不发请求、呈现 403 无权提示）。 */
export const MATERIAL_READ_AUTH = 'admin:aiplatform:material:read';

/** 素材状态标签色（语义：启用成功（命中中）/ 停用终态灰（已退出命中））。 */
export const materialStatusTagColor: Record<Api.Aiplatform.MaterialStatus, NaiveUI.ThemeColor> = {
  1: 'success',
  2: 'default'
};

/** 素材状态筛选下拉（单选；手写 number options，组件内渲染时翻译；缺省＝全部）。 */
export const materialStatusOptions: CommonType.Option<Api.Aiplatform.MaterialStatus, App.I18n.I18nKey>[] = [
  { value: 1, label: 'page.aiplatform.material.statusEnum.enabled' },
  { value: 2, label: 'page.aiplatform.material.statusEnum.disabled' }
];

/** 素材三写权限码（hasAuth 门控用；与前两域同型单点——列表页与抽屉共用；#135 收拢至 material:write）。 */
export const materialWriteAuth: Record<Api.Aiplatform.MaterialAction, string> = {
  disable: 'admin:aiplatform:material:write',
  enable: 'admin:aiplatform:material:write',
  delete: 'admin:aiplatform:material:write'
};

/* ---- 技能域（#67；#145 技能详情独立页）---- */

/** 技能读码（#145：列表与详情读面共用；无读码不发请求、呈现 403 无权提示）。 */
export const SKILL_READ_AUTH = 'admin:aiplatform:skill:read';

/** 技能状态标签色（语义：启用成功（装配候选）/ 停用终态灰——与素材域同构）。 */
export const skillStatusTagColor: Record<Api.Aiplatform.SkillStatus, NaiveUI.ThemeColor> = {
  1: 'success',
  2: 'default'
};

/** 技能管理页签（#136：技能列表／指派配置两签；query `tab` 值，首签 list）。 */
export const SKILL_MANAGE_TABS = ['list', 'assignment'] as const;

export type SkillManageTab = (typeof SKILL_MANAGE_TABS)[number];

/** 技能五写权限码（hasAuth 门控用；install 门控安装触发按钮、余四写门控操作下拉逐项；#135 收拢至 skill:write）。 */
export const skillWriteAuth: Record<Api.Aiplatform.SkillAction, string> = {
  install: 'admin:aiplatform:skill:write',
  disable: 'admin:aiplatform:skill:write',
  enable: 'admin:aiplatform:skill:write',
  uninstall: 'admin:aiplatform:skill:write',
  update: 'admin:aiplatform:skill:write'
};

/* ---- 沉淀草稿域（#102 数据标注）---- */

/** 标注读码（#143：无读码不发请求、呈现 403 无权提示）。 */
export const SEDIMENT_DRAFT_READ_AUTH = 'admin:aiplatform:sediment-draft:read';

/** 沉淀类别 label（端侧三值映射——响应无 *Name；队列列/改标签下拉/成功 toast 插值共用单点）。 */
export const sedimentDraftKindLabel: Record<Api.Aiplatform.SedimentKind, App.I18n.I18nKey> = {
  CASE: 'page.aiplatform.sedimentDraft.kindLabel.case',
  MODULE: 'page.aiplatform.sedimentDraft.kindLabel.module',
  RULE: 'page.aiplatform.sedimentDraft.kindLabel.rule'
};

/** 沉淀类别筛选下拉（单选；原始值直显＝专有名词不翻译，material kind "PRD" 先例；缺省＝全部）。 */
export const sedimentKindOptions: CommonType.Option<Api.Aiplatform.SedimentKind, string>[] = [
  { value: 'CASE', label: 'CASE' },
  { value: 'MODULE', label: 'MODULE' },
  { value: 'RULE', label: 'RULE' }
];

/** 标注状态标签色（三态）：在途 info（待审）/ 已激活 success / 已拒绝 error（终态不逆）。 */
export const sedimentDraftStatusTagColor: Record<Api.Aiplatform.SedimentDraftStatus, NaiveUI.ThemeColor> = {
  1: 'info',
  2: 'success',
  3: 'error'
};

/** 标注状态筛选下拉（单选；缺省视角＝在途 1——待办优先，可清空切全部看终态留档）。 */
export const sedimentStatusOptions: CommonType.Option<Api.Aiplatform.SedimentDraftStatus, App.I18n.I18nKey>[] = [
  { value: 1, label: 'page.aiplatform.sedimentDraft.statusEnum.inflight' },
  { value: 2, label: 'page.aiplatform.sedimentDraft.statusEnum.activated' },
  { value: 3, label: 'page.aiplatform.sedimentDraft.statusEnum.rejected' }
];

/** 扫描判定标签色（语义同技能草稿线：SAFE 安全 success / CAUTION 注意 warning——DANGEROUS 不可达）。 */
export const sedimentDraftScanVerdictTagColor: Record<Api.Aiplatform.SedimentScanVerdict, NaiveUI.ThemeColor> = {
  SAFE: 'success',
  CAUTION: 'warning'
};

/** 扫描判定 label（端侧两值映射——响应无 *Name）。 */
export const sedimentDraftScanVerdictLabel: Record<Api.Aiplatform.SedimentScanVerdict, App.I18n.I18nKey> = {
  SAFE: 'page.aiplatform.sedimentDraft.verdict.safe',
  CAUTION: 'page.aiplatform.sedimentDraft.verdict.caution'
};

/** 沉淀来源槽位 label（端侧三值映射——独立于指派域 SkillSlot，增 refinement＝事后提炼）。 */
export const sedimentDraftSlotLabel: Record<Api.Aiplatform.SedimentSlot, App.I18n.I18nKey> = {
  main: 'page.aiplatform.sedimentDraft.slotLabel.main',
  executor: 'page.aiplatform.sedimentDraft.slotLabel.executor',
  refinement: 'page.aiplatform.sedimentDraft.slotLabel.refinement'
};

/**
 * 标注三写权限码（hasAuth 门控用）——行内三键与抽屉动作条双入口共用单点（workspaceWriteAuth
 * 先例：逐码 `v-if`，read 码无页内落点——菜单可见性归 RBAC/种子）。#135 收拢至 sediment-draft:write。
 */
export const sedimentDraftWriteAuth: Record<Api.Aiplatform.SedimentDraftAction, string> = {
  activate: 'admin:aiplatform:sediment-draft:write',
  reject: 'admin:aiplatform:sediment-draft:write',
  relabel: 'admin:aiplatform:sediment-draft:write'
};

/* ---- 指派域（#68）---- */

/**
 * 指派上下文状态标签色（与技能清单 skillStatusTagColor 有意不同）：停用行升级 warning
 * （「指派了但已停用」＝装配退化警示，终态语义——停用不解除指派）；启用 success 同技能清单。
 */
export const skillAssignmentStatusTagColor: Record<Api.Aiplatform.SkillStatus, NaiveUI.ThemeColor> = {
  1: 'success',
  2: 'warning'
};

/** 指派槽位两签（NTabs 顺序；路径段寻址，未知槽位 404 SKL_010——前端两槽固定不可达）。 */
export const SKILL_SLOTS: readonly Api.Aiplatform.SkillSlot[] = ['main', 'executor'];

/** 槽位签 label（端侧两值映射——响应无 slotName；签名与 toast 插值共用单点）。 */
export const skillSlotLabel: Record<Api.Aiplatform.SkillSlot, App.I18n.I18nKey> = {
  main: 'page.aiplatform.skillAssignment.slot.main',
  executor: 'page.aiplatform.skillAssignment.slot.executor'
};

/** 指派保存权限码（hasAuth 门控每签保存钮；#135 权限收拢：指派并入 skill:write）。 */
export const SKILL_ASSIGN_AUTH = 'admin:aiplatform:skill:write';

/* ---- 智能体配置域（#69 初建；#118 重设改版；#127 追平——两座＋四把边缘点＋工具双槽位）---- */

/** 配置座两键（NTabs 前两签顺序；路径段寻址，未知键 404 PRJ_033——前端两键固定不可达）。 */
export const AGENT_KEYS: readonly Api.Aiplatform.AgentKey[] = ['main', 'executor'];

/** 配置座签 label（端侧两值映射——签渲染先于读面到手；读面到手后编辑卡题直读 agentName）。 */
export const agentKeyLabel: Record<Api.Aiplatform.AgentKey, App.I18n.I18nKey> = {
  main: 'page.aiplatform.agentConfig.agent.main',
  executor: 'page.aiplatform.agentConfig.agent.executor'
};

/** 边缘调用点四键（合一签内纵排顺序；#118 增 refinement 删 precheck；各点缺省全部 flash）。 */
export const EDGE_KEYS: readonly Api.Aiplatform.EdgeKey[] = ['naming', 'compaction', 'classification', 'refinement'];

/** 边缘点 label（响应 agentName 到手前的回落；与配置座签分 namespace 防混称）。 */
export const edgeKeyLabel: Record<Api.Aiplatform.EdgeKey, App.I18n.I18nKey> = {
  naming: 'page.aiplatform.agentConfig.edge.naming',
  compaction: 'page.aiplatform.agentConfig.edge.compaction',
  classification: 'page.aiplatform.agentConfig.edge.classification',
  refinement: 'page.aiplatform.agentConfig.edge.refinement'
};

/** 工具面类别端侧三值映射（kind string 裸值无 *Name——skillSlotLabel 先例：i18n key 单点）。 */
export const agentToolKindLabel: Record<Api.Aiplatform.AgentToolKind, App.I18n.I18nKey> = {
  SKELETON: 'page.aiplatform.agentConfig.tool.kindLabel.skeleton',
  ENHANCEMENT: 'page.aiplatform.agentConfig.tool.kindLabel.enhancement',
  HARNESS_BUILTIN: 'page.aiplatform.agentConfig.tool.kindLabel.builtin'
};

/** 工具面类别标签色（语义：骨架 info（编排链路）/ 增强 warning（唯一可开关位）/ 内建终态灰）。 */
export const agentToolKindTagColor: Record<Api.Aiplatform.AgentToolKind, NaiveUI.ThemeColor> = {
  SKELETON: 'info',
  ENHANCEMENT: 'warning',
  HARNESS_BUILTIN: 'default'
};

/** 配置读权限码（#146：列表页与详情页读面门控；无码不发请求、呈现 403 无权提示）。 */
export const AGENT_CONFIG_READ_AUTH = 'admin:aiplatform:agent-config:read';

/** 配置写权限码（#135：配置更新收拢至 agent-config:write；门控编辑卡保存钮、显式清空覆盖钮与留痕条目「回滚」）。 */
export const AGENT_CONFIG_UPDATE_AUTH = 'admin:aiplatform:agent-config:write';

/** 工具开关权限码（门控增强工具 NSwitch 可操作；无码 disabled 呈现态；#135：工具面并入 agent-config:write）。 */
export const AGENT_TOOL_TOGGLE_AUTH = 'admin:aiplatform:agent-config:write';

/** 智能体配置详情页签（#146：配置／变更留痕／边缘调用点／工具面四签；query `tab` 值，首签 config）。 */
export const AGENT_CONFIG_DETAIL_TABS = ['config', 'traces', 'edge', 'tools'] as const;

export type AgentConfigDetailTab = (typeof AGENT_CONFIG_DETAIL_TABS)[number];

/* ---- 合同域（#87 A 批 T1——六态人工承接；门控矩阵单点＝workspace 先例；#141 追平）---- */

/** 合同读权限码（列表与详情独立页读面共用；无码不发请求）。 */
export const CONTRACT_READ_AUTH = 'admin:aiplatform:contract:read';

/**
 * 合同状态标签色（语义：准备中 info（新稿）/ 待核对与签署 primary（操作主位）/ 签署进行中
 * warning（等待外部签署）/ 签署完成 success / 失败或过期红 / 终态灰）。
 */
export const contractStatusTagColor: Record<Api.Aiplatform.ContractStatus, NaiveUI.ThemeColor> = {
  1: 'info',
  2: 'primary',
  3: 'warning',
  4: 'success',
  5: 'error',
  6: 'default'
};

/** 状态筛选下拉（多选；手写 number options，组件内渲染时翻译——同订单域多选逗号串）。 */
export const contractStatusOptions: CommonType.Option<Api.Aiplatform.ContractStatus, App.I18n.I18nKey>[] = [
  { value: 1, label: 'page.aiplatform.contract.statusEnum.preparing' },
  { value: 2, label: 'page.aiplatform.contract.statusEnum.pendingSign' },
  { value: 3, label: 'page.aiplatform.contract.statusEnum.signing' },
  { value: 4, label: 'page.aiplatform.contract.statusEnum.signed' },
  { value: 5, label: 'page.aiplatform.contract.statusEnum.failed' },
  { value: 6, label: 'page.aiplatform.contract.statusEnum.withdrawn' }
];

/**
 * 六态×七写门控矩阵（行下拉与抽屉动作条双入口共用单点，防两处门控漂移——workspace 先例）。
 * 守卫链全在 provider（ORD_021 无边等兜底透传），本函数只收**可前置观测子集**：
 * - 终态（4/5/6）：七写全拒（4 永不删、5/6 重建走订单抽屉创建口）。
 * - advance：线性单步 1→2→3；末边 3→4 须双方均签（ORD_027）——签署位仅详情可观测，
 *   **行清单 wire 无此字段 → 传 undefined 时 3 态不出推进**（保守门控，末边推进走抽屉）。
 * - fail：仅自 2/3 可达（用户放弃核对或超期未签）。
 * - sign：仅 3（签署进行中）可落签；已落签署位幂等拒（ORD_028 服务端裁决）。
 * - record：仅草稿态 1/2（「需更新」处置正路；3 起 ORD_031 变动走撤回/作废重建）。
 * - withdraw/void：自任何非终态可达（守卫同、留痕 action 分立可审计）。
 */
export function availableContractActions(meta: {
  status: Api.Aiplatform.ContractStatus;
  /** 末边双签门控观测位——行清单无签署位传 undefined（3 态不出推进）；抽屉传详情实值。 */
  partyASigned?: boolean;
  partyBSigned?: boolean;
}): Api.Aiplatform.ContractAction[] {
  const { status } = meta;
  if (status === 4 || status === 5 || status === 6) return [];
  const actions: Api.Aiplatform.ContractAction[] = [];
  if (status === 1 || status === 2) actions.push('advance');
  if (status === 3 && meta.partyASigned === true && meta.partyBSigned === true) actions.push('advance');
  if (status === 3) actions.push('sign');
  if (status === 1 || status === 2) actions.push('record');
  if (status === 2 || status === 3) actions.push('fail');
  actions.push('withdraw', 'void');
  return actions;
}

/**
 * 合同六写权限码（hasAuth 逐写门控；#135 权限收拢：推进／失败／签署标记／草稿重录并入 contract:write，
 * 撤回／作废保留敏感动作独立码；#141：撤回/作废另走二次确认＋原因必填）。
 */
export const contractWriteAuth: Record<Api.Aiplatform.ContractAction, string> = {
  advance: 'admin:aiplatform:contract:write',
  fail: 'admin:aiplatform:contract:write',
  withdraw: 'admin:aiplatform:contract:withdraw',
  void: 'admin:aiplatform:contract:void',
  sign: 'admin:aiplatform:contract:write',
  record: 'admin:aiplatform:contract:write'
};

/** 创建/重建权限码（订单抽屉动作行「创建合同」入口常给门控——在场/可建由服务端 409 裁决透传；#135 并入 contract:write）。 */
export const CONTRACT_CREATE_AUTH = 'admin:aiplatform:contract:write';

/* ---- 付款核验域（#89 A 批 T2——嵌订单详情独立页「付款核验」签；读码门控签显隐、三写逐码 hasAuth）---- */

/**
 * 付款节点状态标签色（五态语义：待支付 info／支付处理中 warning（渠道在途）／支付失败或
 * 关闭 error（渠道终局）／线下转账待核验 primary（核验操作主位）／已到账 success）。
 * 文案走响应 statusName 直读（ADR-0009，无端侧映射）——本 Record 只配色；v1 只走 1→4→5，
 * 2/3 为渠道真接后的保留位（配色先行，渲染零分支）。
 */
export const paymentNodeStatusTagColor: Record<Api.Aiplatform.PaymentNodeStatus, NaiveUI.ThemeColor> = {
  1: 'info',
  2: 'warning',
  3: 'error',
  4: 'primary',
  5: 'success'
};

/** 付款核验读码（订单详情「付款核验」签显隐——无码不渲染签，项目详情生产承接签先例）。 */
export const PAYMENT_READ_AUTH = 'admin:aiplatform:payment:read';

/**
 * 付款三写权限码（hasAuth 逐写门控；#135 权限收拢：节点录入／打回并入 payment:write，
 * 到账核验保留敏感动作独立码 payment:verify）。
 * 录入/重录按钮常给（不预判重录窗口——ORD_044 服务端裁决）；核验/打回按钮另按节点 4 态门控。
 */
export const PAYMENT_NODES_AUTH = 'admin:aiplatform:payment:write';
export const PAYMENT_VERIFY_AUTH = 'admin:aiplatform:payment:verify';
export const PAYMENT_REJECT_AUTH = 'admin:aiplatform:payment:write';

/* ---- 生产承接域（#92 A 批 T3——嵌项目抽屉第六签；两态直读 statusName）---- */

/** 生产承接状态标签色（待安排生产 warning／生产中 success）；文案走响应 statusName 直读。 */
export const productionStatusTagColor: Record<Api.Aiplatform.ProductionStatus, NaiveUI.ThemeColor> = {
  1: 'warning',
  2: 'success'
};

export const PRODUCTION_READ_AUTH = 'admin:aiplatform:production:read';
/** #135 权限收拢：信息更新／推进／需用户补充置位并入 production:write。 */
export const PRODUCTION_UPDATE_AUTH = 'admin:aiplatform:production:write';
export const PRODUCTION_ADVANCE_AUTH = 'admin:aiplatform:production:write';
export const PRODUCTION_SUPPLEMENT_AUTH = 'admin:aiplatform:production:write';

/* ---- 供应商账号域（#88 初建／#123 全链改名／#145 详情独立页——供应商账号 CRUD/远端清单拉取对照/留痕；读写分权、每写一码）---- */

/** 供应商账号读码（#145：列表与详情读面共用；无读码不发请求、呈现 403 无权提示）。 */
export const PROVIDER_ACCOUNT_READ_AUTH = 'admin:aiplatform:provider-account:read';

/** 供应商账号详情页签（#145：概览／余额提醒两签；query `tab` 值，首签 overview）。 */
export const PROVIDER_ACCOUNT_DETAIL_TABS = ['overview', 'alerts'] as const;

export type ProviderAccountDetailTab = (typeof PROVIDER_ACCOUNT_DETAIL_TABS)[number];

/** 供应商账号三写动作（权限码 Record 的键约束；读面四端点共用 read 一码不逐项门控）。 */
export type ProviderAccountAction = 'create' | 'update' | 'delete';

/** 供应商账号三写权限码（hasAuth 门控——创建钮/编辑·删除下拉项/留痕回滚钮；#135 收拢至 provider-account:write）。 */
export const providerAccountWriteAuth: Record<ProviderAccountAction, string> = {
  create: 'admin:aiplatform:provider-account:write',
  update: 'admin:aiplatform:provider-account:write',
  delete: 'admin:aiplatform:provider-account:write'
};

/** 余额提醒三写码（#124——hasAuth 门控：立即查询余额／收件邮箱设置输入与保存清空／行内设阈值；#135 并入 provider-account:write）。 */
export const providerAccountBalanceAuth = {
  refresh: 'admin:aiplatform:provider-account:write',
  alertSettings: 'admin:aiplatform:provider-account:write',
  threshold: 'admin:aiplatform:provider-account:write'
} as const;

/* ---- 模型配置域（#111 模型配置域；CRUD/停用态/留痕回滚；
 * 读写分权、每写一码；#146 详情独立页）---- */

/** 模型配置读权限码（#146：列表与详情读面共用；无码不发请求、呈现 403 无权提示）。 */
export const MODEL_CONFIG_READ_AUTH = 'admin:aiplatform:model-config:read';

/** 模型配置详情页签（#146：概览／候选队列／编排留痕／变更留痕四签；query `tab` 值，首签 overview）。 */
export const MODEL_CONFIG_DETAIL_TABS = ['overview', 'candidates', 'candidate-traces', 'traces'] as const;

export type ModelConfigDetailTab = (typeof MODEL_CONFIG_DETAIL_TABS)[number];

/** 配置三写动作（权限码 Record 的键约束；读面三端点共用 read 一码不逐项门控）。 */
export type ModelConfigAction = 'create' | 'update' | 'delete';

/**
 * 配置三写权限码（hasAuth 门控——创建钮/编辑·删除下拉项/留痕回滚钮（回滚＝打开预填表单，
 * 行在走 PUT/行已删走创建重建，两路均 update 或 create 码——按目标形态分别门控））。
 * 供应商账号页对照 drawer 内嵌「入库」复用 create 键（跨域写口自然拦截）。
 */
export const modelConfigWriteAuth: Record<ModelConfigAction, string> = {
  create: 'admin:aiplatform:model-config:write',
  update: 'admin:aiplatform:model-config:write',
  delete: 'admin:aiplatform:model-config:write'
};

/* ---- 候选队列域（#111／BFF #139——模型配置子资源；写码收拢至 model-config:write，
 * 读复用 model-config:read 不立读码）---- */

/** 候选三写动作（权限码 Record 的键约束）。 */
export type CandidateAction = 'create' | 'update' | 'delete';

/** 候选三写权限码（hasAuth 门控——候选抽屉增/改/删钮；#135 权限收拢：候选队列并入 model-config:write）。 */
export const candidateWriteAuth: Record<CandidateAction, string> = {
  create: 'admin:aiplatform:model-config:write',
  update: 'admin:aiplatform:model-config:write',
  delete: 'admin:aiplatform:model-config:write'
};

/* ---- 资源面域（#108——BFF #128 镜像 aiplatform #489/ADR-0045；观测读码/动刀写码分权）---- */

/** 资源面读权限码（大盘观测读口——页面路由由菜单授权承载，读码单点留档与 harness 种子对齐）。 */
export const RESOURCE_READ_AUTH = 'admin:aiplatform:resource:read';

/**
 * 手动清扫权限码（动刀写码——与观测读码分权独立授受，ADR-0045 动刀类走 admin 手动＋留痕；
 * 只给值班员配大盘查看而不给清扫的场景由两码分离承载）。清扫钮按码显隐。
 */
export const RESOURCE_SWEEP_AUTH = 'admin:aiplatform:resource:sweep';

/** 清扫处置标签色（语义：已收编 success／跳过 default〔在册·宽限·时刻不可读三类如实分示〕/ 删除未成 error〔下轮扫描自愈，不虚报全清〕）。 */
export const resourceSweepDispositionTagColor: Record<Api.Aiplatform.ResourceSweepDisposition, NaiveUI.ThemeColor> = {
  SWEPT: 'success',
  SKIPPED: 'default',
  FAILED: 'error'
};

/** 清扫处置 label（端侧三值映射——响应裸值无 *Name；reclaimFaceStatusLabel 先例）。 */
export const resourceSweepDispositionLabel: Record<Api.Aiplatform.ResourceSweepDisposition, App.I18n.I18nKey> = {
  SWEPT: 'page.aiplatform.resource.sweep.disposition.swept',
  SKIPPED: 'page.aiplatform.resource.sweep.disposition.skipped',
  FAILED: 'page.aiplatform.resource.sweep.disposition.failed'
};

/**
 * 跳过原因 label（端侧三值映射）：REGISTERED=在册〔含休眠保卷——ADR-0016 用户数据不动〕/
 * GRACE_WINDOW=宽限窗内〔新建 10 分钟窗口保护〕/ TIMESTAMP_UNREADABLE=时刻不可读〔无从判宽限〕。
 * SWEPT/FAILED 恒 null 不至此（呈现 '-' 占位）。
 */
export const resourceSweepSkipReasonLabel: Record<Api.Aiplatform.ResourceSweepSkipReason, App.I18n.I18nKey> = {
  REGISTERED: 'page.aiplatform.resource.sweep.skipReason.registered',
  GRACE_WINDOW: 'page.aiplatform.resource.sweep.skipReason.graceWindow',
  TIMESTAMP_UNREADABLE: 'page.aiplatform.resource.sweep.skipReason.timestampUnreadable'
};

/** 清扫资源类 label（端侧两值映射——CONTAINER/VOLUME 裸值无 *Name）。 */
export const resourceSweepKindLabel: Record<Api.Aiplatform.ResourceSweepKind, App.I18n.I18nKey> = {
  CONTAINER: 'page.aiplatform.resource.sweep.kind.container',
  VOLUME: 'page.aiplatform.resource.sweep.kind.volume'
};

/** docker 四类用量键序（tile 渲染序＝镜像 docker system df 呈现习惯：镜像/容器/卷/build cache）。 */
export const RESOURCE_DOCKER_FACES = [
  { key: 'image', countKey: 'imageCount', sizeKey: 'imageSizeBytes' },
  { key: 'container', countKey: 'containerCount', sizeKey: 'containerSizeBytes' },
  { key: 'volume', countKey: 'volumeCount', sizeKey: 'volumeSizeBytes' },
  { key: 'buildCache', countKey: 'buildCacheCount', sizeKey: 'buildCacheSizeBytes' }
] as const;

export type ResourceDockerFaceKey = (typeof RESOURCE_DOCKER_FACES)[number]['key'];

/* ---- 知识观测域（#117——BFF #145 镜像 aiplatform #639；#136 三签合一：命中留痕／向量健康／飞轮三个数）---- */

/**
 * 知识观测页签（#136：命中留痕／向量健康／飞轮三个数三签；query `tab` 值，首签 retrievals）。
 * 三签读口共用 knowledge:read（#135 飞轮统计并入知识观测读码）。
 */
export const KNOWLEDGE_TABS = ['retrievals', 'health', 'flywheel'] as const;

export type KnowledgeTab = (typeof KNOWLEDGE_TABS)[number];

/** 知识观测读权限码（hasAuth 门控用；三签读口共用一码，与菜单叶 330 RBAC 口径同源）。 */
export const KNOWLEDGE_READ_AUTH = 'admin:aiplatform:knowledge:read';

/* ---- 生成过程统计域（#121——BFF #147 镜像 aiplatform #677/#682/#683；六读口一页一码）----
 * 本域后端不回枚举中文名（错误类别码/动作键/结束方式原值均为裸码）——code→I18nKey 记录
 * ＋渲染时 $t（account 域 paymentStatusRecord 先例），未收录码原样呈现码。 */

/** 生成过程统计读权限码（hasAuth 门控用；五聚合口＋逐场下钻六口共用一码，与菜单叶 340 RBAC 口径同源）。 */
export const RUN_RECORDS_READ_AUTH = 'admin:aiplatform:run-records:read';

/** 错误类别机制码 → 文案键（九类，码跨场次同名同义、新机制加新类别而老记录保持原码）。 */
export const RUN_RECORD_ERROR_CATEGORY_RECORD: Record<string, App.I18n.I18nKey> = {
  timeout: 'page.aiplatform.runRecords.enums.category.timeout',
  guard_rejected: 'page.aiplatform.runRecords.enums.category.guardRejected',
  invalid_params: 'page.aiplatform.runRecords.enums.category.invalidParams',
  replacement_not_found: 'page.aiplatform.runRecords.enums.category.replacementNotFound',
  read_out_of_range: 'page.aiplatform.runRecords.enums.category.readOutOfRange',
  file_not_found: 'page.aiplatform.runRecords.enums.category.fileNotFound',
  non_utf8: 'page.aiplatform.runRecords.enums.category.nonUtf8',
  env_failure: 'page.aiplatform.runRecords.enums.category.envFailure',
  unclassified: 'page.aiplatform.runRecords.enums.category.unclassified'
};

/** 耗时四桶键 → 文案键（modelMs 模型等待 / commandMs 命令执行 / toolMs 其余工具 / platformMs 平台开销）。 */
export const RUN_RECORD_BUCKET_RECORD: Record<string, App.I18n.I18nKey> = {
  modelMs: 'page.aiplatform.runRecords.enums.bucket.model',
  commandMs: 'page.aiplatform.runRecords.enums.bucket.command',
  toolMs: 'page.aiplatform.runRecords.enums.bucket.tool',
  platformMs: 'page.aiplatform.runRecords.enums.bucket.platform'
};

/** 命令动作类型键 → 文案键（归组口径同 stats.time.commandMs）。 */
export const RUN_RECORD_ACTION_RECORD: Record<string, App.I18n.I18nKey> = {
  install: 'page.aiplatform.runRecords.enums.action.install',
  build: 'page.aiplatform.runRecords.enums.action.build',
  typecheck: 'page.aiplatform.runRecords.enums.action.typecheck',
  dev: 'page.aiplatform.runRecords.enums.action.dev',
  test: 'page.aiplatform.runRecords.enums.action.test',
  db: 'page.aiplatform.runRecords.enums.action.db',
  http: 'page.aiplatform.runRecords.enums.action.http',
  script: 'page.aiplatform.runRecords.enums.action.script',
  other: 'page.aiplatform.runRecords.enums.action.other'
};

/** 结束方式原值 → 文案键（无 ending 的老档归 unknown 桶；未知名原样呈现码）。 */
export const RUN_RECORD_ENDING_RECORD: Record<string, App.I18n.I18nKey> = {
  natural: 'page.aiplatform.runRecords.enums.ending.natural',
  platform_interrupted: 'page.aiplatform.runRecords.enums.ending.platformInterrupted',
  unknown: 'page.aiplatform.runRecords.enums.ending.unknown'
};

/** 生成种类（stats.runType）→ 文案键：generate 首建（含「接着做」续场）/ fix 迭代修改。 */
export const RUN_RECORD_RUN_TYPE_RECORD: Record<string, App.I18n.I18nKey> = {
  generate: 'page.aiplatform.runRecords.enums.runType.generate',
  fix: 'page.aiplatform.runRecords.enums.runType.fix'
};

/** 记录种类码（kind）：5=工作总结 8=失败留账（errors 过滤参数与逐场行同值）。 */
export const RUN_RECORD_KINDS = { summary: 5, failureLedger: 8 } as const;

/** 记录种类码 → 文案键（行内已携 kindName 中文名直读——此记录服务筛选下拉）。 */
export const RUN_RECORD_KIND_RECORD: Record<number, App.I18n.I18nKey> = {
  5: 'page.aiplatform.runRecords.enums.kind.summary',
  8: 'page.aiplatform.runRecords.enums.kind.failureLedger'
};

/* ---- 能力配置域（#125——BFF #149 镜像 aiplatform #708；六端点挂 /capability-configs；
 * 三读（能力清单/候选队列/留痕）共用 read 一码，三写口各一码）---- */

/** 能力配置读权限码（hasAuth 门控用；清单/候选队列/留痕三读共用一码，与菜单叶 350 RBAC 口径同源）。 */
export const CAPABILITY_CONFIG_READ_AUTH = 'admin:aiplatform:capability-config:read';

/** 能力配置详情页签（#146：候选队列／编排留痕两签；query `tab` 值，首签 candidates）。 */
export const CAPABILITY_CONFIG_DETAIL_TABS = ['candidates', 'traces'] as const;

export type CapabilityConfigDetailTab = (typeof CAPABILITY_CONFIG_DETAIL_TABS)[number];

/** 能力配置三写动作（权限码 Record 的键约束）。 */
export type CapabilityConfigAction = 'create' | 'update' | 'delete';

/** 能力配置三写权限码（hasAuth 门控——新增候选／编辑／删除共用一码；#135 收拢至 capability-config:write）。 */
export const capabilityConfigWriteAuth: Record<CapabilityConfigAction, string> = {
  create: 'admin:aiplatform:capability-config:write',
  update: 'admin:aiplatform:capability-config:write',
  delete: 'admin:aiplatform:capability-config:write'
};

/* ---- 审核计数域（#126——BFF #157 镜像 aiplatform #715；weekly-counts 单读口，一读码）---- */

/** 审核计数读权限码（hasAuth 门控用；与菜单叶 360 RBAC 口径同源）。 */
export const SAFETY_RECORD_READ_AUTH = 'admin:aiplatform:safety-record:read';

/** 审核记录类型 code → 文案键（1=用户的话被挡下 2=回答或图片被拦 3=超限后不带审核重发 4=供应商不支持所以没审核；未收录码原样显示）。 */
export const SAFETY_RECORD_TYPE_RECORD: Record<number, App.I18n.I18nKey> = {
  1: 'page.aiplatform.safetyRecord.typeEnum.inputBlocked',
  2: 'page.aiplatform.safetyRecord.typeEnum.outputFiltered',
  3: 'page.aiplatform.safetyRecord.typeEnum.overLimitRetry',
  4: 'page.aiplatform.safetyRecord.typeEnum.unsupportedVendor'
};

/** 审核记录类型标签色（按类型 code 配色；未知码走默认色）。 */
export const safetyRecordTypeTagColor: Record<number, NaiveUI.ThemeColor> = {
  1: 'error',
  2: 'warning',
  3: 'info',
  4: 'default'
};

/** 审核类型筛选下拉（可清空＝不带 type；手写 number options，组件内渲染时翻译）。 */
export const safetyRecordTypeOptions: CommonType.Option<number, App.I18n.I18nKey>[] = [
  { value: 1, label: 'page.aiplatform.safetyRecord.typeEnum.inputBlocked' },
  { value: 2, label: 'page.aiplatform.safetyRecord.typeEnum.outputFiltered' },
  { value: 3, label: 'page.aiplatform.safetyRecord.typeEnum.overLimitRetry' },
  { value: 4, label: 'page.aiplatform.safetyRecord.typeEnum.unsupportedVendor' }
];

/* ---- 工作台域（#134——BFF #166 工作台待办聚合总览；登录即可见、无新权限码）---- */

/** 工作台待办块键（固定声明序：付款凭证 → 数据标注 → 余额告警 → 资源异常 → 启动中项目 → 处理中合同/订单）。 */
export type WorkbenchBlockKey =
  | 'pendingPaymentVouchers'
  | 'pendingSedimentDrafts'
  | 'providerBalanceAlerts'
  | 'resourceAnomalies'
  | 'keepRunningStartingProjects'
  | 'inProgressContractsOrders';

/** 工作台待办块声明序（响应中不存在的块不占位，渲染顺序与后端组装顺序一致）。 */
export const WORKBENCH_BLOCK_ORDER: WorkbenchBlockKey[] = [
  'pendingPaymentVouchers',
  'pendingSedimentDrafts',
  'providerBalanceAlerts',
  'resourceAnomalies',
  'keepRunningStartingProjects',
  'inProgressContractsOrders'
];

/** 工作台快捷入口：按对应读码显隐，跳对应列表页（平台用户／项目／余额与流水／订单等固定入口）。 */
export const workbenchQuickEntries: { key: string; label: App.I18n.I18nKey; path: string; auth: string }[] = [
  { key: 'user', label: 'page.workbench.quick.user', path: '/aiplatform/user', auth: 'admin:aiplatform:user:read' },
  { key: 'project', label: 'page.workbench.quick.project', path: '/aiplatform/project', auth: 'admin:aiplatform:project:read' },
  { key: 'billing', label: 'page.workbench.quick.billing', path: '/aiplatform/billing', auth: 'admin:aiplatform:billing:read' },
  { key: 'order', label: 'page.workbench.quick.order', path: '/aiplatform/order', auth: 'admin:aiplatform:order:read' },
  { key: 'contract', label: 'page.workbench.quick.contract', path: '/aiplatform/contract', auth: 'admin:aiplatform:contract:read' },
  {
    key: 'providerAccount',
    label: 'page.workbench.quick.providerAccount',
    path: '/aiplatform/provider/account',
    auth: 'admin:aiplatform:provider-account:read'
  },
  { key: 'resource', label: 'page.workbench.quick.resource', path: '/aiplatform/resource', auth: 'admin:aiplatform:resource:read' }
];

/* ---- 平台用户域（#137——新叶 380 用户列表＋详情独立页四页签＋三账户动账写口）---- */

/** 平台用户读权限码（列表与详情读面共用）。 */
export const USER_READ_AUTH = 'admin:aiplatform:user:read';

/** 用户详情页签（query `tab` 值：overview／billing／actions／projects；缺省首签 overview）。 */
export const USER_DETAIL_TABS = ['overview', 'billing', 'actions', 'projects'] as const;

export type UserDetailTab = (typeof USER_DETAIL_TABS)[number];

/** 登录方式码兜底标签（providerName 缺省时用；1=OIDC 2=EMAIL 3=PHONE）。 */
export const loginProviderFallbackLabel: Record<Api.Aiplatform.LoginProvider, App.I18n.I18nKey> = {
  1: 'page.aiplatform.user.provider.oidc',
  2: 'page.aiplatform.user.provider.email',
  3: 'page.aiplatform.user.provider.phone'
};

/* ---- 余额与流水域（#139——新叶 381 余额池／流水／操作记录／计费参数）---- */

/** 余额与流水页签（query `tab` 值：pools／actions／params；缺省首签 pools）。 */
export const BILLING_TABS = ['pools', 'actions', 'params'] as const;

export type BillingTab = (typeof BILLING_TABS)[number];

/** 流水类型筛选下拉（可清空＝不带 kind；1=入账 2=扣减 3=调整）。 */
export const billingEntryKindOptions: CommonType.Option<Api.Aiplatform.BillingEntryKind, App.I18n.I18nKey>[] = [
  { value: 1, label: 'page.aiplatform.billing.entries.kindIn' },
  { value: 2, label: 'page.aiplatform.billing.entries.kindDeduct' },
  { value: 3, label: 'page.aiplatform.billing.entries.kindAdjust' }
];

/** 操作记录类型筛选下拉（可清空＝不带 actionType；1=赠送 2=手动充值 3=余额调整 4=扣减源调整）。 */
export const billingActionTypeOptions: CommonType.Option<Api.Aiplatform.BillingActionType, App.I18n.I18nKey>[] = [
  { value: 1, label: 'page.aiplatform.billing.actions.typeGrant' },
  { value: 2, label: 'page.aiplatform.billing.actions.typeManualTopup' },
  { value: 3, label: 'page.aiplatform.billing.actions.typeAdjust' },
  { value: 4, label: 'page.aiplatform.billing.actions.typeDeductionSource' }
];
