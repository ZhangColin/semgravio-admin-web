/**
 * 技能域 E2E mock fixtures（#67）——字段形状派生自 admin :8081 `/v3/api-docs`：
 * - `AiplatformSkillSummaryResponse`（列表行 = install 回执条目 = update 终态行集，同 schema）：
 *   id/name/description/source·sourceName/sourcePackage/version/status·statusName/
 *   operatorId/operatorName/updateAvailable/loadCount·lastLoadedAt
 * - `AiplatformSkillDetailResponse`（清单行超集 + frontmatter 自由 map + content 正文 + resources）
 * - `AiplatformSkillUpdateTraceResponse`（from/to/operator 两列/operatedAt）
 * - #68 指派：`AiplatformSlotAssignmentResponse` / `AiplatformSkillAssignCommand`
 * - #69 智能体配置：`AiplatformAgentConfigResponse` / `AiplatformAgentConfigUpdateCommand` /
 *   `AiplatformAgentConfigTraceResponse` / `AiplatformAgentToolResponse` /
 *   `AiplatformAgentToolSlotResponse` / `AiplatformAgentToolToggleCommand`
 *
 * 契约要点（api-docs 实读，2026-09-24；#71 观测扩展 2026-09-29）：id 为 **opaque 串两形制**
 * （内置＝`builtin:<技能名>` / 安装＝TSID 十进制串——一律 string，勿做数值假设）；source
 * 1=内置 2=安装 3=自产、status 1=启用 2=停用（内置恒 1）＋`*Name` 中文名随行直读；
 * sourcePackage/version 内置为 null、**自产＝固定虚拟值 `self`**；updateAvailable 为来源包级
 * 标记（true=远端 HEAD≠装时版本 / null=未检查过——按包统一才符合「包级」语义）。
 * 清单无分页、服务端排序内置在前（fixtures 预排：内置 3 行在前，安装行随后，自产行末）。
 *
 * 观测面（#71）：`loadCount` **JSON string 三态**（"5"/"0"/null——null＝内置不适用、
 * "0"＝从未加载，口径＝load 实际发生）；`lastLoadedAt` null＝从未加载。`resources`
 * `Map<String,String>` **仅 Detail**（无 scripts/内置恒空对象 `{}`）。
 *
 * 覆盖矩阵：内置 ×3（下拉仅停用——更新/卸载/留痕不可达；loadCount null＝内置不适用靶）；
 * 安装三包——PACK_A ×3（禁用行＝启用靶 + 可更新 true + 更新靶：from→to 翻新两行/移除
 * sql-helper/新增 diagram-draw；a1 loadCount "12345"＝千分位靶 + resources 1 文件靶）、
 * PACK_B ×1（装者留痕、可更新 false、卸载靶）、PACK_C ×1（可更新 null＝未检查、no-op 更新靶
 * from==to；loadCount "0"＝从未加载靶）；自产 ×1（source=3、sourcePackage/version=self、
 * 下拉仅停用——更新/卸载/留痕不可达、resources {} 无 scripts、详情 self 如实直读靶）。
 * frontmatter 四型值（string/number/array/object）钉泛型键值格式化分派。
 */

/** 停用靶：PACK_A 行 a1（启用态、可更新 true——抽屉停用链 + 更新入口同包）。 */
export const DISABLE_ID = '740223456789000101';

/** 启用靶：PACK_A 行 a2（停用态、陈运营停用痕）。 */
export const ENABLE_ID = '740223456789000102';

/** 卸载靶：PACK_B 行 b1（装者王建设留痕、可更新 false）。 */
export const UNINSTALL_ID = '740223456789000201';

/** 更新移除靶：PACK_A 行 a3（启用态——真更新后被移除，removedSkillNames 断言锚）。 */
export const REMOVED_ID = '740223456789000103';

/** 更新靶（真更新 from→to + 移除 + 新增）/ 留痕靶（预排 2 条 + 更新后 3 条）。 */
export const PACK_A = 'https://github.com/acme/skill-pack-a';

/** no-op 更新靶（远端未前进 from==to，未落痕——留痕恒空态）。 */
export const PACK_C = 'https://github.com/acme/skill-pack-c';

/** 安装命令靶（install mock 按此 repoUrl 装入 2 行）。 */
export const INSTALL_REPO_URL = 'https://github.com/acme/e2e-new-pack';

/** PACK_A 装时版本（更新前）/ 更新后版本（远端 HEAD 前进）。 */
export const PACK_A_FROM = 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0';
export const PACK_A_TO = '0b9a8f7e6d5c4b3a29180f7e6d5c4b3a2918076e';

/** 自产行 id（#71 观测扩展靶：source=3、self 虚拟值、无 scripts、loadCount "5"）。 */
export const SELF_SKILL_ID = '740223456789000601';

/** 正文全文锚点（frontmatter 剥离后的 SKILL.md 原文断言用）。 */
export const CONTENT_MARK = 'E2E-SKILL-CONTENT-ANCHOR';

/** 内置行（服务端排序内置在前——fixtures 预排前三）。 */
const BUILTIN_ROWS = [
  {
    id: 'builtin:web-search',
    name: 'web-search',
    description: '联网搜索增强工具技能（平台内置）',
    source: 1,
    sourceName: '内置',
    sourcePackage: null,
    version: null,
    status: 1,
    statusName: '启用',
    operatorId: null,
    operatorName: null,
    updateAvailable: null,
    loadCount: null,
    lastLoadedAt: null
  },
  {
    id: 'builtin:fetch-url',
    name: 'fetch-url',
    description: '网页抓取增强工具技能（平台内置）',
    source: 1,
    sourceName: '内置',
    sourcePackage: null,
    version: null,
    status: 1,
    statusName: '启用',
    operatorId: null,
    operatorName: null,
    updateAvailable: null,
    loadCount: null,
    lastLoadedAt: null
  },
  {
    id: 'builtin:project-context',
    name: 'project-context',
    description: '项目事实只读件技能（平台内置）',
    source: 1,
    sourceName: '内置',
    sourcePackage: null,
    version: null,
    status: 1,
    statusName: '启用',
    operatorId: null,
    operatorName: null,
    updateAvailable: null,
    loadCount: null,
    lastLoadedAt: null
  }
];

/** 安装行（PACK_A 可更新 true / PACK_B false / PACK_C null——包级统一）。 */
const INSTALLED_ROWS = [
  {
    id: DISABLE_ID,
    name: 'pdf-export',
    description: '将项目交付文档导出为 PDF 并打包下载',
    source: 2,
    sourceName: '安装',
    sourcePackage: PACK_A,
    version: PACK_A_FROM,
    status: 1,
    statusName: '启用',
    operatorId: '1',
    operatorName: '王建设',
    updateAvailable: true,
    loadCount: '12345',
    lastLoadedAt: '2026-09-21T06:40:00'
  },
  {
    id: ENABLE_ID,
    name: 'csv-analyzer',
    description: '解析 CSV 数据并生成统计摘要',
    source: 2,
    sourceName: '安装',
    sourcePackage: PACK_A,
    version: PACK_A_FROM,
    status: 2,
    statusName: '停用',
    operatorId: '3',
    operatorName: '陈运营',
    updateAvailable: true,
    loadCount: '0',
    lastLoadedAt: null
  },
  {
    id: REMOVED_ID,
    name: 'sql-helper',
    description: '辅助编写与校验 SQL 查询',
    source: 2,
    sourceName: '安装',
    sourcePackage: PACK_A,
    version: PACK_A_FROM,
    status: 1,
    statusName: '启用',
    operatorId: '1',
    operatorName: '王建设',
    updateAvailable: true,
    loadCount: '7',
    lastLoadedAt: '2026-09-18T03:20:00'
  },
  {
    id: UNINSTALL_ID,
    name: 'seo-audit',
    description: '对站点做 SEO 基线审计并出报告',
    source: 2,
    sourceName: '安装',
    sourcePackage: 'https://github.com/acme/skill-pack-b',
    version: '112233445566778899aabbccddeeff0011223344',
    status: 1,
    statusName: '启用',
    operatorId: '1',
    operatorName: '王建设',
    updateAvailable: false,
    loadCount: '3',
    lastLoadedAt: '2026-09-20T08:11:00'
  },
  {
    id: '740223456789000301',
    name: 'doc-writer',
    description: '按模板撰写技术文档初稿',
    source: 2,
    sourceName: '安装',
    sourcePackage: PACK_C,
    version: 'ccdd00112233445566778899aabbccddeeff0011',
    status: 1,
    statusName: '启用',
    operatorId: null,
    operatorName: null,
    updateAvailable: null,
    loadCount: '0',
    lastLoadedAt: null
  }
];

/** 自产行（#71）：source=3、sourcePackage/version＝虚拟值 self、无 scripts（resources {}）、loadCount "5"。 */
const SELF_ROW = {
  id: SELF_SKILL_ID,
  name: 'api-doc-gen',
  description: '按项目事实生成 API 文档初稿（自产晋升入池）',
  source: 3,
  sourceName: '自产',
  sourcePackage: 'self',
  version: 'self',
  status: 1,
  statusName: '启用',
  operatorId: '700200',
  operatorName: '运营·技能管理员',
  updateAvailable: null,
  loadCount: '5',
  lastLoadedAt: '2026-09-22T02:15:00'
};

/** 技能清单（harness 写变异就地改；内置在前预排、安装随后、自产收尾）。 */
export const SKILL_ROWS = [...BUILTIN_ROWS, ...INSTALLED_ROWS, SELF_ROW];

/** 造 SKILL.md 正文（frontmatter 剥离后原文，多段 + 断言锚点）。 */
function skillContent(id) {
  return [
    `# ${id}`,
    '',
    `## 职能`,
    `${CONTENT_MARK} 本技能按指令执行其专职动作，输入输出遵循 SKILL.md 约定。`,
    '',
    '## 使用约束',
    '仅在明确指令下调用；失败时如实回报，不静默重试。',
    '',
    '## 参考',
    '详见来源仓库 README。'
  ].join('\n');
}

/**
 * 详情（清单行超集 + frontmatter 自由 map + content + resources）。安装行 frontmatter 四型值
 * （string/number/array/object）钉泛型键值格式化分派；内置行极简两键；resources 仅 a1 带
 * 1 文件（NCollapse 靶——E2E-RESOURCE-ANCHOR）、其余恒空对象 {}（无 scripts/内置契约形）。
 */
export const SKILL_DETAILS = {
  [DISABLE_ID]: {
    ...INSTALLED_ROWS[0],
    frontmatter: {
      name: 'pdf-export',
      description: 'PDF 导出技能（acme 技能包）',
      version: 2,
      license: 'MIT',
      'allowed-tools': ['Read', 'Write', 'Bash'],
      strict: true,
      metadata: { owner: 'acme', tier: 'gold' }
    },
    content: skillContent('pdf-export'),
    resources: {
      'scripts/export.sh': '#!/usr/bin/env bash\n# E2E-RESOURCE-ANCHOR 打包导出 PDF\nset -euo pipefail\nnpm run export -- --out "$1"\n'
    }
  },
  [ENABLE_ID]: { ...INSTALLED_ROWS[1], frontmatter: { name: 'csv-analyzer', license: 'Apache-2.0' }, content: skillContent('csv-analyzer'), resources: {} },
  [REMOVED_ID]: { ...INSTALLED_ROWS[2], frontmatter: { name: 'sql-helper' }, content: skillContent('sql-helper'), resources: {} },
  [UNINSTALL_ID]: {
    ...INSTALLED_ROWS[3],
    frontmatter: { name: 'seo-audit', description: 'SEO 审计技能', version: 1 },
    content: skillContent('seo-audit'),
    resources: {}
  },
  '740223456789000301': {
    ...INSTALLED_ROWS[4],
    frontmatter: { name: 'doc-writer' },
    content: skillContent('doc-writer'),
    resources: {}
  },
  'builtin:web-search': {
    ...BUILTIN_ROWS[0],
    frontmatter: { name: 'web-search', description: '内置联网搜索技能' },
    content: skillContent('builtin:web-search'),
    resources: {}
  },
  'builtin:fetch-url': { ...BUILTIN_ROWS[1], frontmatter: { name: 'fetch-url' }, content: skillContent('builtin:fetch-url'), resources: {} },
  'builtin:project-context': {
    ...BUILTIN_ROWS[2],
    frontmatter: { name: 'project-context' },
    content: skillContent('builtin:project-context'),
    resources: {}
  },
  [SELF_SKILL_ID]: {
    ...SELF_ROW,
    frontmatter: { name: 'api-doc-gen', license: 'Internal' },
    content: skillContent('api-doc-gen'),
    resources: {}
  }
};

/** 更新留痕（按来源包；倒序预排——最近在前。harness 真更新后 unshift 第三条）。 */
export const UPDATE_TRACES = {
  [PACK_A]: [
    {
      sourcePackage: PACK_A,
      fromVersion: '9988776655443322110099aabbccddeeff001122',
      toVersion: PACK_A_FROM,
      operatorId: '1',
      operatorName: '王建设',
      operatedAt: '2026-09-10T08:00:00Z'
    },
    {
      sourcePackage: PACK_A,
      fromVersion: '556677889900112233445566778899aabbccdde0',
      toVersion: '9988776655443322110099aabbccddeeff001122',
      operatorId: '3',
      operatorName: '陈运营',
      operatedAt: '2026-09-03T06:30:00Z'
    }
  ]
};

/** install mock 装入条目（e2e-new-pack 2 行——版本＝装时 HEAD）。 */
export const INSTALL_ROWS = [
  {
    id: '740223456789000401',
    name: 'chart-render',
    description: '将数据表渲染为图表组件',
    source: 2,
    sourceName: '安装',
    sourcePackage: INSTALL_REPO_URL,
    version: 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
    status: 1,
    statusName: '启用',
    operatorId: '1',
    operatorName: 'E2E Mock',
    updateAvailable: null,
    loadCount: '0',
    lastLoadedAt: null
  },
  {
    id: '740223456789000402',
    name: 'slide-builder',
    description: '按大纲生成演示幻灯片',
    source: 2,
    sourceName: '安装',
    sourcePackage: INSTALL_REPO_URL,
    version: 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef',
    status: 1,
    statusName: '启用',
    operatorId: '1',
    operatorName: 'E2E Mock',
    updateAvailable: null
  }
];

/** 真更新后 PACK_A 新增行（同名行原地翻新、消失行移除之外的新插入行）。 */
export const UPDATE_ADDED_ROW = {
  id: '740223456789000501',
  name: 'diagram-draw',
  description: '绘制架构图与流程图',
  source: 2,
  sourceName: '安装',
  sourcePackage: PACK_A,
  version: PACK_A_TO,
  status: 1,
  statusName: '启用',
  operatorId: '1',
  operatorName: 'E2E Mock',
  updateAvailable: false
};

/* ---- 指派域（#68；`AiplatformSlotAssignmentResponse`={slot, skills[]} 与 PUT 回执同形、
 * `AiplatformSkillAssignCommand`={skillIds[]}——api-docs 实读）。#112：subagent 槽已拆
 * （平台 404），槽位只余 main/executor 两座。初始态覆盖两签用例靶：
 * main 两项含停用行 csv-analyzer（「指派了但已停用」warning 呈现靶）/ executor 一项（清空靶）。
 * PUT 由 harness 就地整包替换（回读如实）。 ---- */

/** 指派槽位两键（路径段寻址；mock 对未知槽位回 404 SKL_010=7010）。 */
export const ASSIGN_SLOTS = ['main', 'executor'];

/** 初始指派态（安装行 TSID id 数组——GET 时映射 SKILL_ROWS 行）。 */
export const SKILL_ASSIGNMENTS = {
  main: [DISABLE_ID, ENABLE_ID],
  executor: [UNINSTALL_ID]
};

/** executor 空→非空靶（doc-writer 行 id——PUT body 断言锚）。 */
export const EMPTY_SLOT_ROW_ID = '740223456789000301';

/* ---- 智能体配置域（#69 初建；#91 档位化＋designer＋边缘四点）。契约要点：
 * 三座默认档 main/executor=flash、designer=pro，强档默认均 pro；边缘四点默认均 flash；
 * PUT 五字段全量终态（null/缺省/纯空白＝清覆盖回落默认、两 flag 缺省＝true 开）；
 * 工具开关窄幅写口挂 **main 行开关列**，main 槽增强件挂载态由 harness 按 main 配置 flag 派生。
 * 覆盖矩阵：main＝prompt/主档/强档三覆盖（主档 legacy-pro 已停用、fetchUrl 关）/executor、
 * designer＝全默认；边缘 naming=pro 覆盖，其余默认。留痕覆盖变化项过滤＋null「（默认）」。
 * ---- */

/* ---- #100 提速批次十件（#432 V53–V57，BFF admin#122 镜像）：
 * 仅 executor 行消费；三座读面同扩列。缺省方向**不一致**：webSearch 类（singleSession/
 * decisionHints/verifySelfDecision）缺省开；三闸与 parallelSliceMachine 缺省关；三闸
 * null＝关（#435 归一口径）。决策注入三键带 Overridden 标记＋defaultDecisionHint* 预览；
 * 留痕 decisionHintDisabled 为存储形逗号串（读面 string[] 异形——回滚写回须 split）。
 * 覆盖矩阵：executor＝提速十件覆盖靶（三闸开其二/并行切片开/连败 5/栈帽 2/禁用二元组）/
 * main·designer＝提速十件全缺省靶。 ---- */

/** 提速十件缺省态（main/designer 靶——读面带全列但全缺省回落）。 */
export const SPEEDUP_DEFAULTS = {
  verificationPresenceGateEnabled: false,
  proofOfOutputGateEnabled: false,
  finalVerificationGateEnabled: false,
  singleSessionGenerationEnabled: true,
  parallelSliceMachineEnabled: false,
  decisionHintsEnabled: true,
  decisionHintErrorStreak: null,
  decisionHintStackCap: null,
  decisionHintDisabled: null,
  verifySelfDecisionEnabled: true,
  decisionHintErrorStreakOverridden: false,
  decisionHintStackCapOverridden: false,
  decisionHintDisabledOverridden: false,
  defaultDecisionHintErrorStreak: 3,
  defaultDecisionHintStackCap: 3
};

/** 提速十件覆盖靶（executor——E2E 编辑区预填/PUT body/回滚转换断言锚）。 */
export const EXECUTOR_SPEEDUP_OVERRIDES = {
  verificationPresenceGateEnabled: true,
  proofOfOutputGateEnabled: true,
  finalVerificationGateEnabled: false,
  singleSessionGenerationEnabled: true,
  parallelSliceMachineEnabled: true,
  decisionHintsEnabled: true,
  decisionHintErrorStreak: 5,
  decisionHintStackCap: 2,
  decisionHintDisabled: ['anti_mock', 'parallel_tools'],
  verifySelfDecisionEnabled: true,
  decisionHintErrorStreakOverridden: true,
  decisionHintStackCapOverridden: true,
  decisionHintDisabledOverridden: true,
  defaultDecisionHintErrorStreak: 3,
  defaultDecisionHintStackCap: 3
};

/** 提速十件写面缺省投影（PUT body 非 executor 座透传靶——SPEEDUP_DEFAULTS 去掉读面专属 Overridden/default* 五列；e2e 单源引用勿重抄）。 */
export const SPEEDUP_COMMAND_DEFAULTS = {
  verificationPresenceGateEnabled: false,
  proofOfOutputGateEnabled: false,
  finalVerificationGateEnabled: false,
  singleSessionGenerationEnabled: true,
  parallelSliceMachineEnabled: false,
  decisionHintsEnabled: true,
  decisionHintErrorStreak: null,
  decisionHintStackCap: null,
  decisionHintDisabled: null,
  verifySelfDecisionEnabled: true
};

/* ---- #101 路由结构性信号开关两枚（#454 V58/ADR-0037，BFF admin#123 镜像）：
 * 仅 executor 行消费（main/designer 编辑区隐藏）；读面两枚**原生 boolean 恒在场**（无
 * Overridden/default* 伴随件——非提速批次形制）；命令 Boolean 装箱 **null＝false 同向**
 * （无提速批次方向陷阱）；留痕 old/new 四枚恒有值（缺省态恒 false）。覆盖矩阵：三座初始
 * 皆缺省关（executor 覆盖行系 V58 前写入，迁移缺省 false）——e2e 在 executor 座现场
 * 开两枚（写读＋留痕＋回滚靶），main/designer 以 GET 回显值透传。 ---- */

/** 路由信号两枚缺省态（三座读面同值；PUT body 非 executor 座透传靶——读面/写面同投影，单源）。 */
export const ROUTING_SIGNAL_DEFAULTS = {
  routingFileCountSignalEnabled: false,
  routingSizeLabelSignalEnabled: false
};

/** 路由信号留痕侧投影（四枚恒有值 boolean 直投影——无提速批次逗号串异形）。 */
export function routingSignalTraceSide(prefix, values) {
  return {
    [`${prefix}RoutingFileCountSignalEnabled`]: values.routingFileCountSignalEnabled ?? false,
    [`${prefix}RoutingSizeLabelSignalEnabled`]: values.routingSizeLabelSignalEnabled ?? false
  };
}

/** main 座枚举默认 prompt（覆盖预览/回落落点断言锚——清空覆盖即回此值）。 */
export const MAIN_DEFAULT_PROMPT = '你是主智能体：负责需求梳理、答询与迭代受理，永不读写沙箱代码。（E2E 默认 prompt 锚）';

/** main 座覆盖 prompt（编辑态预填/回滚写回断言锚）。 */
export const MAIN_OVERRIDE_PROMPT = '定制版主智能体提示词：聚焦电商交付话术。（E2E 覆盖 prompt 锚）';

/** executor 座枚举默认 prompt（全默认靶——生效值＝默认原文）。 */
export const EXECUTOR_DEFAULT_PROMPT = '你是 run 执行体：负责生成/更新 run 的执行侧读写。（E2E 默认 prompt 锚）';

/** main 座覆盖模型配置（已绑定后遭停用的警示靶；回滚 PUT body 断言锚）。 */
export const MAIN_OVERRIDE_MODEL = 'legacy-pro';

/** 配置读面（harness 写变异就地改；executor 无覆盖行＝写者 null 全回落）。 */
export const AGENT_CONFIGS = {
  main: {
    agentKey: 'main',
    agentName: '主智能体',
    systemPrompt: MAIN_OVERRIDE_PROMPT,
    modelId: MAIN_OVERRIDE_MODEL,
    systemPromptOverridden: true,
    modelIdOverridden: true,
    defaultSystemPrompt: MAIN_DEFAULT_PROMPT,
    defaultModelId: 'flash',
    webSearchEnabled: true,
    fetchUrlEnabled: false,
    routingStrongModelId: 'doubao-flagship',
    routingStrongModelIdOverridden: true,
    defaultRoutingStrongModelId: 'pro',
    operatorId: '700200',
    operatorName: '运营·技能管理员',
    updatedAt: '2026-09-20T09:30:00Z',
    ...SPEEDUP_DEFAULTS,
    ...ROUTING_SIGNAL_DEFAULTS
  },
  executor: {
    agentKey: 'executor',
    agentName: 'run 执行体',
    systemPrompt: EXECUTOR_DEFAULT_PROMPT,
    modelId: 'flash',
    systemPromptOverridden: false,
    modelIdOverridden: false,
    defaultSystemPrompt: EXECUTOR_DEFAULT_PROMPT,
    defaultModelId: 'flash',
    webSearchEnabled: true,
    fetchUrlEnabled: true,
    routingStrongModelId: 'pro',
    routingStrongModelIdOverridden: false,
    defaultRoutingStrongModelId: 'pro',
    operatorId: '700210',
    operatorName: '运营·智能体管理员',
    updatedAt: '2026-11-05T09:00:00Z',
    ...EXECUTOR_SPEEDUP_OVERRIDES,
    // V58 前写入的覆盖行——路由信号两列迁移缺省 false（开关化后可现场开启）
    ...ROUTING_SIGNAL_DEFAULTS
  },
  designer: {
    agentKey: 'designer',
    agentName: '设计执行体',
    systemPrompt: '你是设计执行体：负责页面与视觉方案产出。（E2E 默认 prompt 锚）',
    modelId: 'pro',
    systemPromptOverridden: false,
    modelIdOverridden: false,
    defaultSystemPrompt: '你是设计执行体：负责页面与视觉方案产出。（E2E 默认 prompt 锚）',
    defaultModelId: 'pro',
    webSearchEnabled: true,
    fetchUrlEnabled: true,
    routingStrongModelId: 'pro',
    routingStrongModelIdOverridden: false,
    defaultRoutingStrongModelId: 'pro',
    operatorId: null,
    operatorName: null,
    updatedAt: null,
    ...SPEEDUP_DEFAULTS,
    ...ROUTING_SIGNAL_DEFAULTS
  }
};

/** 配置座三键（路径段寻址；mock 对未知键 404 PRJ_033＝4033）。 */
export const AGENT_KEYS = ['main', 'executor', 'designer'];

/**
 * 配置变更留痕（operatedAt 倒序预排——最近在前；harness 写变异 unshift 新痕）。
 * t2（新）＝仅 fetchUrl 关——「只渲染变化项」靶；t1（旧）＝prompt+主档+强档三覆盖——
 * 多字段变化＋null 显「（默认）」靶（两 flag 未动不显）。
 * #100：十件留痕列并入——main 两痕十件 old==new（未动不显靶）；executor 一痕＝提速
 * 批次覆盖（三闸开其二/并行切片开/连败 5/栈帽 2/禁用存储形逗号串——渲染原样呈现靶）。
 */

/** 提速十件留痕侧投影（decisionHintDisabled 恒存储形逗号串——读面 string[] 异形，勿直塞）。 */
export function speedupTraceSide(prefix, values) {
  const disabled = values.decisionHintDisabled;
  return {
    [`${prefix}VerificationPresenceGateEnabled`]: values.verificationPresenceGateEnabled,
    [`${prefix}ProofOfOutputGateEnabled`]: values.proofOfOutputGateEnabled,
    [`${prefix}FinalVerificationGateEnabled`]: values.finalVerificationGateEnabled,
    [`${prefix}SingleSessionGenerationEnabled`]: values.singleSessionGenerationEnabled,
    [`${prefix}ParallelSliceMachineEnabled`]: values.parallelSliceMachineEnabled,
    [`${prefix}DecisionHintsEnabled`]: values.decisionHintsEnabled,
    [`${prefix}DecisionHintErrorStreak`]: values.decisionHintErrorStreak,
    [`${prefix}DecisionHintStackCap`]: values.decisionHintStackCap,
    [`${prefix}DecisionHintDisabled`]: disabled == null ? null : disabled.join(','),
    [`${prefix}VerifySelfDecisionEnabled`]: values.verifySelfDecisionEnabled
  };
}

export const AGENT_TRACES = {
  main: [
    {
      id: '740224000000000002',
      oldSystemPrompt: MAIN_OVERRIDE_PROMPT,
      oldModelId: MAIN_OVERRIDE_MODEL,
      oldWebSearchEnabled: true,
      oldFetchUrlEnabled: true,
      oldRoutingStrongModelId: 'doubao-flagship',
      ...speedupTraceSide('old', SPEEDUP_DEFAULTS),
      ...routingSignalTraceSide('old', ROUTING_SIGNAL_DEFAULTS),
      newSystemPrompt: MAIN_OVERRIDE_PROMPT,
      newModelId: MAIN_OVERRIDE_MODEL,
      newWebSearchEnabled: true,
      newFetchUrlEnabled: false,
      newRoutingStrongModelId: 'doubao-flagship',
      ...speedupTraceSide('new', SPEEDUP_DEFAULTS),
      ...routingSignalTraceSide('new', ROUTING_SIGNAL_DEFAULTS),
      operatorId: '700200',
      operatorName: '运营·技能管理员',
      operatedAt: '2026-09-20T09:30:00Z'
    },
    {
      id: '740224000000000001',
      oldSystemPrompt: null,
      oldModelId: null,
      oldWebSearchEnabled: true,
      oldFetchUrlEnabled: true,
      oldRoutingStrongModelId: null,
      ...speedupTraceSide('old', SPEEDUP_DEFAULTS),
      ...routingSignalTraceSide('old', ROUTING_SIGNAL_DEFAULTS),
      newSystemPrompt: MAIN_OVERRIDE_PROMPT,
      newModelId: MAIN_OVERRIDE_MODEL,
      newWebSearchEnabled: true,
      newFetchUrlEnabled: true,
      newRoutingStrongModelId: 'doubao-flagship',
      ...speedupTraceSide('new', SPEEDUP_DEFAULTS),
      ...routingSignalTraceSide('new', ROUTING_SIGNAL_DEFAULTS),
      operatorId: '1',
      operatorName: '王建设',
      operatedAt: '2026-09-10T08:00:00Z'
    }
  ],
  executor: [
    {
      id: '740224000000000201',
      oldSystemPrompt: null,
      oldModelId: null,
      oldWebSearchEnabled: true,
      oldFetchUrlEnabled: true,
      oldRoutingStrongModelId: null,
      ...speedupTraceSide('old', SPEEDUP_DEFAULTS),
      ...routingSignalTraceSide('old', ROUTING_SIGNAL_DEFAULTS),
      newSystemPrompt: null,
      newModelId: null,
      newWebSearchEnabled: true,
      newFetchUrlEnabled: true,
      newRoutingStrongModelId: null,
      ...speedupTraceSide('new', EXECUTOR_SPEEDUP_OVERRIDES),
      // 提速痕系 V58 前写入——路由信号两侧恒迁移缺省 false（未动不显）
      ...routingSignalTraceSide('new', ROUTING_SIGNAL_DEFAULTS),
      operatorId: '700210',
      operatorName: '运营·智能体管理员',
      operatedAt: '2026-11-05T09:00:00Z'
    }
  ],
  designer: []
};

/** 边缘调用点四键（值面仅 modelId；缺省全部 flash）。 */
export const EDGE_KEYS = ['naming', 'compaction', 'classification', 'precheck'];

/** 边缘四点读面：naming=pro 覆盖靶，其余三点全默认。 */
export const EDGE_CONFIGS = {
  naming: {
    agentKey: 'naming',
    agentName: '项目取名',
    modelId: 'pro',
    modelIdOverridden: true,
    defaultModelId: 'flash',
    operatorId: '700210',
    operatorName: '运营·智能体管理员',
    updatedAt: '2026-10-20T10:00:00Z'
  },
  compaction: {
    agentKey: 'compaction',
    agentName: '上下文压缩',
    modelId: 'flash',
    modelIdOverridden: false,
    defaultModelId: 'flash',
    operatorId: null,
    operatorName: null,
    updatedAt: null
  },
  classification: {
    agentKey: 'classification',
    agentName: '入口分类',
    modelId: 'flash',
    modelIdOverridden: false,
    defaultModelId: 'flash',
    operatorId: null,
    operatorName: null,
    updatedAt: null
  },
  precheck: {
    agentKey: 'precheck',
    agentName: '技能预检',
    modelId: 'flash',
    modelIdOverridden: false,
    defaultModelId: 'flash',
    operatorId: null,
    operatorName: null,
    updatedAt: null
  }
};

/** 边缘留痕与三座同 DTO（#100 十件列并入——边缘点不消费十件，old==new 未动不显）；非档位快照件恒缺省态。 */
export const EDGE_TRACES = {
  naming: [
    {
      id: '740224000000000101',
      oldSystemPrompt: null,
      oldModelId: null,
      oldWebSearchEnabled: true,
      oldFetchUrlEnabled: true,
      oldRoutingStrongModelId: null,
      ...speedupTraceSide('old', SPEEDUP_DEFAULTS),
      ...routingSignalTraceSide('old', ROUTING_SIGNAL_DEFAULTS),
      newSystemPrompt: null,
      newModelId: 'pro',
      newWebSearchEnabled: true,
      newFetchUrlEnabled: true,
      newRoutingStrongModelId: null,
      ...speedupTraceSide('new', SPEEDUP_DEFAULTS),
      ...routingSignalTraceSide('new', ROUTING_SIGNAL_DEFAULTS),
      operatorId: '700210',
      operatorName: '运营·智能体管理员',
      operatedAt: '2026-10-20T10:00:00Z'
    }
  ],
  compaction: [],
  classification: [],
  precheck: []
};

/**
 * 工具面三槽位（`AiplatformAgentToolSlotResponse` 形状——slotName 契约直读；呈现序＝平台资产
 * 在前、harness 内建在后）。main 槽两增强件 enabled 为占位——harness 读面按 main 配置 flag
 * 派生（同源不漂移）；骨架/harness 内建恒 true 锁死（PRJ_036）。
 */
export const AGENT_TOOL_SLOTS = [
  {
    slot: 'main',
    slotName: '主智能体',
    tools: [
      { name: 'ask_user', kind: 'SKELETON', enabled: true, description: '每轮一问的澄清工具（问答挂起的唯一起源——编排链路）' },
      { name: 'savePrd', kind: 'SKELETON', enabled: true, description: 'PRD 产出/修订落盘＋业务登记（编排链路）' },
      { name: 'saveBuildPlan', kind: 'SKELETON', enabled: true, description: '切片计划事实登记（生成编排的切片输入——编排链路）' },
      { name: 'list_workspace_files', kind: 'SKELETON', enabled: true, description: '工作区文件清单（答询查证只读件）' },
      { name: 'read_workspace_file', kind: 'SKELETON', enabled: true, description: '读工作区文件内容（答询查证只读件）' },
      { name: 'query_project_facts', kind: 'SKELETON', enabled: true, description: '查项目事实含系统访问地址（答询查证只读件）' },
      { name: 'fetch_url', kind: 'ENHANCEMENT', enabled: true, description: '读用户贴的 http/https 地址内容（增强可关）' },
      { name: 'web_search', kind: 'ENHANCEMENT', enabled: true, description: '自主搜索调研补缺口（增强可关——成本与滥用可控）' }
    ]
  },
  {
    slot: 'executor',
    slotName: 'run 执行体',
    tools: [
      { name: 'finish_edit', kind: 'SKELETON', enabled: true, description: '更新收口结束工具（编排链路）' },
      { name: 'update_plan', kind: 'SKELETON', enabled: true, description: 'run 级步骤清单的全量快照（编排链路）' },
      { name: 'read_file', kind: 'HARNESS_BUILTIN', enabled: true, description: 'harness 内建：读文件（呈现口径，不可开关）' },
      { name: 'execute', kind: 'HARNESS_BUILTIN', enabled: true, description: 'harness 内建：执行命令（呈现口径，不可开关）' }
    ]
  },
  {
    slot: 'subagent',
    slotName: '子智能体',
    tools: [
      { name: 'read_file', kind: 'HARNESS_BUILTIN', enabled: true, description: 'self-test 子智能体声明工具面（只读交付代码＋跑测试＋报告写隔离根）' },
      { name: 'execute', kind: 'HARNESS_BUILTIN', enabled: true, description: 'self-test 子智能体声明工具面（只读交付代码＋跑测试＋报告写隔离根）' }
    ]
  }
];
