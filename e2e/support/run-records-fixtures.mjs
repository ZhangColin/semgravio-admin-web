/**
 * AI 平台生成过程统计域 mock fixtures（#121 验收——BFF #147 镜像 aiplatform #677/#682/#683）——
 * 字段形状对照 admin :8081 `/v3/api-docs`（BFF 契约测试 AiplatformRunRecordClientContractTest 同源）：
 * - `AiplatformErrorSummaryResponse`（from/to 回显 + rows〔category/count/projects/recovered/
 *   wastedMsApprox/byProject〔#144 补 projectName，缺档 null〕〕+ unclassifiedTopReasons〔tool/reason/count〕）
 * - `AiplatformSignalsResponse`（三信号各 triggered/runs/rate——rate 分母 0＝null 不伪装 0）
 * - `AiplatformTimeBreakdownResponse`（四桶 long→JSON string、proportions 0–1、commandByAction
 *   毫秒降序、handbacks）
 * - `AiplatformDistributionResponse`（runs string、durationMs{medianMs,p90Ms}、cost 按币种
 *   {runs string, median/p90 明文小数}）
 * - `AiplatformRunDailySummaryResponse`（days 升序：runs/byEnding/cost 键值 Map、durationMs）
 * - `PageResponse<AiplatformRunRecordResponse>`（items/total〔JSON string〕/page/size；
 *   行 runId/kind/kindName/createdAt/ending/continued/stats——stats 内层 long 亦 string）
 *
 * 空窗靶：VERSION_NO_MATCH（查无版本）→ 六口全部返回空形（rows 空/三信号 0·0·null/
 * 全 0＋空对象/runs 0＋分位 null＋费用空对象/days 空）——「不伪装」口径的 E2E 断言靶。
 * 透传靶：RUN_RECORDS_UPSTREAM_ERROR（500 上游不可用——onError toast 断言用）。
 */

/** 缺省窗口锚（近 7 天：mock 由查询实时推导回显，此串仅作筛选变体基准）。 */
export const WINDOW_FROM = '2026-12-03';
export const WINDOW_TO = '2026-12-09';

/** 错误下钻项目（errors byProject 首靶——3 行逐场记录含老档；#144 对齐 project-fixtures）。 */
export const DRILL_PROJECT_ID = '7392120209100200009';
export const DRILL_PROJECT_NAME = '教研备课知识库';
/** 错误下钻次项目（1 行失败留账）。 */
export const SECOND_PROJECT_ID = '7392120209100500010';
export const SECOND_PROJECT_NAME = '校园社团招新小程序';
/** 项目档案缺档靶（projectName 为 null——如实降级只显 projectId）。 */
export const MISSING_PROJECT_ID = '9677099';

/** 查无版本戳——六口空形（不伪装）靶。 */
export const VERSION_NO_MATCH = 'no-such-version';

/* ---- errors：三类行（总次数降序）＋未归类排前文案两条；#144 byProject 补 projectName ---- */
export const ERRORS = {
  from: WINDOW_FROM,
  to: WINDOW_TO,
  rows: [
    {
      category: 'timeout',
      count: '40',
      projects: 2,
      recovered: '29',
      wastedMsApprox: '4600000',
      byProject: [
        { projectId: DRILL_PROJECT_ID, projectName: DRILL_PROJECT_NAME, count: '30' },
        { projectId: SECOND_PROJECT_ID, projectName: SECOND_PROJECT_NAME, count: '10' }
      ]
    },
    {
      category: 'guard_rejected',
      count: '12',
      projects: 1,
      recovered: '9',
      wastedMsApprox: '900000',
      byProject: [{ projectId: DRILL_PROJECT_ID, projectName: DRILL_PROJECT_NAME, count: '12' }]
    },
    {
      category: 'unclassified',
      count: '5',
      projects: 1,
      recovered: '0',
      wastedMsApprox: '120000',
      byProject: [{ projectId: SECOND_PROJECT_ID, projectName: SECOND_PROJECT_NAME, count: '5' }]
    }
  ],
  unclassifiedTopReasons: [
    { tool: 'bash', reason: 'command not found', count: '3' },
    { tool: 'write_file', reason: 'disk quota exceeded', count: '2' }
  ]
};

/** runType=fix 筛选变体（单行不同数字——参数绑定断言靶；含一个项目缺档 projectName:null 靶）。 */
export const ERRORS_FIX = {
  from: WINDOW_FROM,
  to: WINDOW_TO,
  rows: [
    {
      category: 'file_not_found',
      count: '6',
      projects: 2,
      recovered: '6',
      wastedMsApprox: '30000',
      byProject: [
        { projectId: DRILL_PROJECT_ID, projectName: DRILL_PROJECT_NAME, count: '4' },
        { projectId: MISSING_PROJECT_ID, projectName: null, count: '2' }
      ]
    }
  ],
  unclassifiedTopReasons: []
};

/** projectId＋runKind=8 筛选变体（仅失败留账口径——errors 专属两参绑定靶）。 */
export const ERRORS_PROJECT_FILTERED = {
  from: WINDOW_FROM,
  to: WINDOW_TO,
  rows: [
    {
      category: 'timeout',
      count: '10',
      projects: 1,
      recovered: '7',
      wastedMsApprox: '1500000',
      byProject: [{ projectId: SECOND_PROJECT_ID, projectName: SECOND_PROJECT_NAME, count: '10' }]
    }
  ],
  unclassifiedTopReasons: []
};

/** 空窗（version 查无）：rows 空＋未归类空数组。 */
export const ERRORS_EMPTY = { from: WINDOW_FROM, to: WINDOW_TO, rows: [], unclassifiedTopReasons: [] };

/* ---- signals：三信号覆盖三态（有率 / 真 0% / 分母 0＝null） ---- */
export const SIGNALS = {
  from: WINDOW_FROM,
  to: WINDOW_TO,
  repeatReminders: { triggered: '7', runs: '42', rate: 0.17 },
  errorStreak: { triggered: '0', runs: '42', rate: 0 },
  todoStuck: { triggered: '0', runs: '0', rate: null }
};

export const SIGNALS_EMPTY = {
  from: WINDOW_FROM,
  to: WINDOW_TO,
  repeatReminders: { triggered: '0', runs: '0', rate: null },
  errorStreak: { triggered: '0', runs: '0', rate: null },
  todoStuck: { triggered: '0', runs: '0', rate: null }
};

/* ---- time-breakdown：四桶＋占比＋九动作分布＋交回 ---- */
export const TIME_BREAKDOWN = {
  from: WINDOW_FROM,
  to: WINDOW_TO,
  runs: '42',
  modelMs: '1500000',
  commandMs: '800000',
  toolMs: '50000',
  platformMs: '15000',
  totalMs: '2365000',
  proportions: { modelMs: 0.634, commandMs: 0.338, toolMs: 0.021, platformMs: 0.006 },
  commandByAction: {
    build: '500000',
    install: '180000',
    test: '80000',
    typecheck: '30000',
    db: '6000',
    http: '2500',
    script: '1000',
    dev: '500',
    other: '0'
  },
  handbacks: '17'
};

export const TIME_BREAKDOWN_EMPTY = {
  from: WINDOW_FROM,
  to: WINDOW_TO,
  runs: '0',
  modelMs: '0',
  commandMs: '0',
  toolMs: '0',
  platformMs: '0',
  totalMs: '0',
  proportions: {},
  commandByAction: {},
  handbacks: '0'
};

/* ---- distributions：时长中位/p90＋双币种费用分位 ---- */
export const DISTRIBUTIONS = {
  from: WINDOW_FROM,
  to: WINDOW_TO,
  runs: '42',
  durationMs: { medianMs: '1146000', p90Ms: '2750400' },
  cost: {
    USD: { runs: '12', median: 0.02, p90: 0.03 },
    CNY: { runs: '5', median: 1.5, p90: 2.88 }
  }
};

export const DISTRIBUTIONS_EMPTY = {
  from: WINDOW_FROM,
  to: WINDOW_TO,
  runs: '0',
  durationMs: null,
  cost: {}
};

/* ---- daily：两日（末日无费用空对象；首日 unknown 老档桶） ---- */
export const DAILY = {
  from: WINDOW_FROM,
  to: WINDOW_TO,
  days: [
    { date: '2026-12-07', runs: '1', byEnding: { unknown: '1' }, durationMs: '600000', cost: {} },
    {
      date: '2026-12-08',
      runs: '3',
      byEnding: { natural: '2', platform_interrupted: '1' },
      durationMs: '3600000',
      cost: { USD: 0.012 }
    }
  ]
};

export const DAILY_EMPTY = { from: WINDOW_FROM, to: WINDOW_TO, days: [] };

/* ---- 逐场下钻（projects/{id}）：DRILL 项目 3 行（新档 stats 全键 / fix 失败留账 / #677 前老档） ---- */
export const PROJECT_RUNS = [
  {
    runId: '6750001',
    kind: 5,
    kindName: '工作总结',
    createdAt: '2026-12-08T16:40:12',
    ending: 'natural',
    continued: true,
    stats: {
      runType: 'generate',
      platformVersion: 'e14b9c02',
      durationMs: '1146000',
      modelCalls: '42',
      handbacks: '1',
      repeatReminders: '0',
      errorCategories: { timeout: '2', file_not_found: '1' },
      recoveredByCategory: { timeout: '2' }
    }
  },
  {
    runId: '6750008',
    kind: 8,
    kindName: '失败留账',
    createdAt: '2026-12-07T11:00:00',
    ending: 'platform_interrupted',
    continued: null,
    stats: {
      runType: 'fix',
      platformVersion: 'e14b9c02',
      durationMs: '300000',
      modelCalls: '9',
      handbacks: '0',
      repeatReminders: '2',
      errorCategories: {},
      recoveredByCategory: {}
    }
  },
  {
    runId: '6740120',
    kind: 5,
    kindName: '工作总结',
    createdAt: '2026-11-02T09:10:00',
    ending: null,
    continued: null,
    stats: null
  }
];

/** SECOND 项目 1 行（失败留账）。 */
export const SECOND_PROJECT_RUNS = [
  {
    runId: '6750099',
    kind: 8,
    kindName: '失败留账',
    createdAt: '2026-12-08T09:30:00',
    ending: 'platform_interrupted',
    continued: false,
    stats: {
      runType: 'generate',
      platformVersion: 'e14b9c02',
      durationMs: '7200000',
      modelCalls: '120',
      handbacks: '3',
      repeatReminders: '5',
      errorCategories: { timeout: '10' },
      recoveredByCategory: { timeout: '10' }
    }
  }
];

/** 500 上游错（透传 toast 靶）。 */
export const RUN_RECORDS_UPSTREAM_ERROR = {
  code: 500,
  message: '生成过程统计上游暂不可用'
};
