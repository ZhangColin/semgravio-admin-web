/**
 * 成本域 E2E mock fixtures（#61/#64/#109/#115/#130/#144）——字段形状派生自 admin :8081 `/v3/api-docs`：
 * - `AiplatformCostOverviewResponse`（from/to 回显 + total 五档 + cost 币种桶 + byModel + byAgentKind
 *   + byBillingItem 按计费项聚合 + byModelCost 分模型金额按带拆 + byBucket 成本观测切片桶）
 * - `AiplatformUnpricedUsageResponse`（items 元素 `UnpricedTier`【#130 八件】：provider/model/
 *   billingItem/billingItemName/meteringUnit/band/bandName/quantity）
 * - `AiplatformProjectCostResponse`（清单行：projectId/projectName/total 五档/cost 币种桶/allUnpriced/byBucket
 *   ——#144 补 projectName〔项目档案缺档为 null〕；#130 无 byBillingItem）
 * - `AiplatformProjectCostDetailResponse`（下钻：+ unpriced 计费项清单【#130 八件，含 quantity】+
 *   byModel + byAgentKind + byBillingItem；不含 byBucket）
 *
 * 契约要点（api-docs 实测 + admin#75 @Schema 文档化）：五档 token 经 BFF ToStringSerializer
 * 序列化为 JSON string（fixtures 混含 string 与 number 覆盖兼容路径）；`cost` 按币种分桶——键 = ISO 4217 币种码、值 = 金额 **swagger
 * number 直读不折算**（非订单 Long 分口径，勿 ÷100）；**空对象 = 无用量或全未配价**（fixtures 带
 * `{}` 钉死「空态文案、不伪装 0」——下钻零档与全未配价行两处）；byAgentKind 的 agentKindName 可为
 * null（辅助标记——前端落「—」桶）；项目清单排序服务端定死成本降序（fixtures 行序即服务端序）；
 * 时间窗 from/to 必填（ISO-8601 Instant UTC 带 Z，半开 [from,to)）。
 * #130：byBillingItem 每项 `{billingItem, billingItemName, meteringUnit, quantity（int64 JSON
 * number）, cost}`——缺价项 cost 空对象不伪装 0；unpriced 八件 quantity 替代旧 tokens／
 * tokenKindName（旧 tokenKind 字段清场）。
 *
 * 与订单/项目/沙箱域 fixtures 交叉一致：projectId 复用 project-fixtures 同批 TSID
 * （教研备课知识库/校园社团招新小程序/口算天天练……），跨域排查叙事连贯。
 */

/** 五档 distinct 数值（千分位断言锚点：1,234,567 / 987,654 / 456,789 / 123,456 / 234,567）。 */
export const OVERVIEW = {
  from: '2026-08-18T00:00:00Z',
  to: '2026-09-17T00:00:00Z',
  total: { input: 1234567, output: 987654, cacheRead: 456789, cacheWrite: 123456, reasoning: 234567 },
  // 双币种桶（直读不折算断言锚点：CNY 89.5 / USD 12.34——金额降序 CNY 在前）
  cost: { CNY: 89.5, USD: 12.34 },
  byModel: [
    {
      provider: 'anthropic',
      model: 'claude-sonnet-5',
      tokens: { input: '800000', output: '600000', cacheRead: '300000', cacheWrite: '80000', reasoning: '200000' }
    },
    {
      provider: 'openai',
      model: 'gpt-5-mini',
      tokens: { input: 300000, output: 250000, cacheRead: 100000, cacheWrite: 30000, reasoning: 20000 }
    },
    {
      provider: 'deepseek',
      model: 'deepseek-v4',
      tokens: { input: 134567, output: 137654, cacheRead: 56789, cacheWrite: 13456, reasoning: 14567 }
    }
  ],
  byAgentKind: [
    { agentKind: 'naming', agentKindName: '命名', tokens: { input: '500000', output: '400000', cacheRead: '200000', cacheWrite: '60000', reasoning: '100000' } },
    { agentKind: 'classify', agentKindName: '分类', tokens: { input: 400000, output: 300000, cacheRead: 150000, cacheWrite: 40000, reasoning: 80000 } },
    // 辅助标记：agentKindName 为 null → 前端落「—」桶（aiplatform#186 口径）
    { agentKind: 'internal-review', agentKindName: null, tokens: { input: 334567, output: 287654, cacheRead: 106789, cacheWrite: 23456, reasoning: 54567 } }
  ],
  // #130 按计费项聚合：billingItemName 直读＋计量单位＋quantity 数字＋按币种成本；
  // 已配价两行币种桶直加回全局 cost（CNY 61.5+28=89.5 / USD 8.5+3.84=12.34）；
  // 缺价两项 cost 空对象——显「未配价」不显 0（按张 2600 张／网页搜索 1500 次非 token 计量单位靶）。
  byBillingItem: [
    { billingItem: 1, billingItemName: '输入（缓存未命中）', meteringUnit: 'token', quantity: 1234567, cost: { USD: 8.5, CNY: 61.5 } },
    { billingItem: 2, billingItemName: '输出', meteringUnit: 'token', quantity: 987654, cost: { CNY: 28, USD: 3.84 } },
    { billingItem: 6, billingItemName: '按张', meteringUnit: '张', quantity: 2600, cost: {} },
    { billingItem: 7, billingItemName: '网页搜索', meteringUnit: '次', quantity: 1500, cost: {} }
  ],
  // 成本观测切片桶（#115；输入故意倒序 [2, 1]，验证前端稳定排为 1→2；各桶五档与币种直加严格等于 total/cost）
  byBucket: [
    {
      bucket: 2,
      bucketName: '用户费用',
      tokens: { input: 800000, output: 600000, cacheRead: 300000, cacheWrite: 80000, reasoning: 150000 },
      cost: { CNY: 50, USD: 8 }
    },
    {
      bucket: 1,
      bucketName: '获客成本',
      tokens: { input: 434567, output: 387654, cacheRead: 156789, cacheWrite: 43456, reasoning: 84567 },
      cost: { CNY: 39.5, USD: 4.34 }
    }
  ]
};

/** 单桶未配价总览时点（窗口仅覆盖此时点时触发：仅 1 桶、无桶 2、桶 cost 空对象显「未配价」）。 */
export const UNPRICED_BUCKET_EVENT_AT = '2026-08-03T00:00:00Z';

/** 总览单桶未配价样本（五档用 string 镜像真链 Long→ToStringSerializer 序列化）。 */
export const OVERVIEW_UNPRICED_BUCKET = {
  from: '2026-08-01T00:00:00Z',
  to: '2026-08-05T00:00:00Z',
  total: { input: '10000', output: '8000', cacheRead: '2000', cacheWrite: '500', reasoning: '1000' },
  cost: {},
  byModel: [],
  byAgentKind: [],
  byBillingItem: [
    { billingItem: 1, billingItemName: '输入（缓存未命中）', meteringUnit: 'token', quantity: 10000, cost: {} }
  ],
  byModelCost: [],
  byBucket: [
    {
      bucket: 1,
      bucketName: '获客成本',
      tokens: { input: '10000', output: '8000', cacheRead: '2000', cacheWrite: '500', reasoning: '1000' },
      cost: {}
    }
  ]
};

/** 窄窗无用量范围（落在此区间内且避开 UNPRICED_EVENT_AT 时返回 OVERVIEW_EMPTY）。 */
export const NARROW_EMPTY_WINDOW = { from: '2026-09-13T00:00:00Z', to: '2026-09-16T00:00:00Z' };

/** 总览无用量空态样本（窄窗避开全部事件时点：byBucket/byBillingItem 空数组，不伪装 0）。 */
export const OVERVIEW_EMPTY = {
  from: '2026-09-14T00:00:00Z',
  to: '2026-09-15T00:00:00Z',
  total: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0 },
  cost: {},
  byModel: [],
  byAgentKind: [],
  byBillingItem: [],
  byModelCost: [],
  byBucket: []
};

/** 未配价事件时点（窗口含该时点才出警示——用量驱动，窄窗避开即收起）。 */
export const UNPRICED_EVENT_AT = '2026-09-10T00:00:00Z';

/**
 * 分模型金额按带拆（#109 byModelCost；窗口含用量事件时点才非空——与 unpriced 同锚，窄窗避开
 * 即空清单＝空态靶）。**服务端不承诺顺序**（BFF 纯透传 provider 序）——fixtures 故意乱序，
 * 前端「模型分组＋组间首币种桶金额降序＋组内峰→谷→不区分」排序正确性由 E2E 钉死；
 * 期望呈现序：anthropic 峰(CNY 50.25)→anthropic 谷(CNY 30.75)→openai 不区分(USD 12.34)
 * →deepseek 谷(CNY 9.15/USD 0.8 多币种堆叠)。
 */
export const BY_MODEL_COST_ROWS = [
  { provider: 'deepseek', model: 'deepseek-v4', band: 2, bandName: '谷', cost: { CNY: 9.15, USD: 0.8 } },
  { provider: 'openai', model: 'gpt-5-mini', band: null, bandName: null, cost: { USD: 12.34 } },
  { provider: 'anthropic', model: 'claude-sonnet-5', band: 2, bandName: '谷', cost: { CNY: 30.75 } },
  { provider: 'anthropic', model: 'claude-sonnet-5', band: 1, bandName: '峰', cost: { CNY: 50.25 } }
];

/**
 * 全局 unpriced 计费项清单（#130 八件口径：provider/model/billingItem/billingItemName/
 * meteringUnit/band/bandName/quantity——quantity 只计无价分量，单位随 meteringUnit：
 * 按张行 quantity=张数 2600 张、token 行 88,000/12,000 token）。#109 带两列：峰行有谷行无时
 * 谷段分量按 band=2 单列（claude-opus-5 谷缺价——不伪装 0）、deepseek 峰缺价、按张行不受带影响
 * 恒 null。**行序故意打乱**（null/谷/峰）——前端分组（峰→谷→不区分时段）正确性由 E2E 钉死。
 * 旧 tokenKind/tokenKindName/tokens 已清场。
 */
export const UNPRICED_ROWS = [
  { provider: 'openai', model: 'gpt-image-1', billingItem: 6, billingItemName: '按张', meteringUnit: '张', band: null, bandName: null, quantity: 2600 },
  { provider: 'anthropic', model: 'claude-opus-5', billingItem: 2, billingItemName: '输出', meteringUnit: 'token', band: 2, bandName: '谷', quantity: 88000 },
  { provider: 'deepseek', model: 'deepseek-v4', billingItem: 1, billingItemName: '输入（缓存未命中）', meteringUnit: 'token', band: 1, bandName: '峰', quantity: 12000 }
];

/**
 * 项目成本清单（12 行 = 两页 @size10；行序即服务端成本降序——全未配价排后）。
 * cost 币种桶随行：教研 USD 12.34（下钻同值锚定）、智能排课双币种（多桶降序断言）、
 * 校园 `{}`（零用量——与下钻 ZERO_DETAIL 叙事一致）、全未配价行 `{}`（空对象断言）。
 * #144 projectName 对齐 project-fixtures（前 10 行按 id 回查项目档案现名）；末两行
 * （7392120209090000002／7392120209089500001）项目档案缺档——projectName 为 null 的如实呈现靶。
 */
export const PROJECT_COST_ROWS = [
  {
    projectId: '7392120209100200009',
    projectName: '教研备课知识库',
    total: { input: 600000, output: 500000, cacheRead: 250000, cacheWrite: 70000, reasoning: 150000 },
    cost: { USD: 12.34 },
    allUnpriced: false,
    // 故意倒序 [2, 1]，验证行内稳定排为 获客成本→用户费用；五档/金额直加等于 total/cost
    byBucket: [
      {
        bucket: 2,
        bucketName: '用户费用',
        tokens: { input: 400000, output: 320000, cacheRead: 160000, cacheWrite: 45000, reasoning: 95000 },
        cost: { USD: 8 }
      },
      {
        bucket: 1,
        bucketName: '获客成本',
        tokens: { input: 200000, output: 180000, cacheRead: 90000, cacheWrite: 25000, reasoning: 55000 },
        cost: { USD: 4.34 }
      }
    ]
  },
  {
    projectId: '7392120209100500010',
    projectName: '校园社团招新小程序',
    total: { input: 400000, output: 320000, cacheRead: 140000, cacheWrite: 40000, reasoning: 90000 },
    cost: {},
    allUnpriced: false,
    byBucket: [
      {
        bucket: 1,
        bucketName: '获客成本',
        tokens: { input: 400000, output: 320000, cacheRead: 140000, cacheWrite: 40000, reasoning: 90000 },
        cost: {}
      }
    ]
  },
  {
    projectId: '7392120209101200012',
    projectName: '智能排课助手',
    total: { input: 150000, output: 120000, cacheRead: 40000, cacheWrite: 9000, reasoning: 20000 },
    cost: { CNY: 208.5, USD: 1.05 },
    allUnpriced: false,
    byBucket: [
      {
        bucket: 1,
        bucketName: '获客成本',
        tokens: { input: 60000, output: 50000, cacheRead: 15000, cacheWrite: 4000, reasoning: 8000 },
        cost: { CNY: 80.5, USD: 0.45 }
      },
      {
        bucket: 2,
        bucketName: '用户费用',
        tokens: { input: 90000, output: 70000, cacheRead: 25000, cacheWrite: 5000, reasoning: 12000 },
        cost: { CNY: 128, USD: 0.6 }
      }
    ]
  },
  {
    // 缺桶样本 A：未翻转项目，仅获客成本桶（用户费用桶不出现）
    projectId: '7392120209100800011',
    projectName: '幼儿绘本共读机器人',
    total: { input: 50000, output: 30000, cacheRead: 12000, cacheWrite: 3000, reasoning: 6000 },
    cost: { CNY: 30.4 },
    allUnpriced: false,
    byBucket: [
      {
        bucket: 1,
        bucketName: '获客成本',
        tokens: { input: 50000, output: 30000, cacheRead: 12000, cacheWrite: 3000, reasoning: 6000 },
        cost: { CNY: 30.4 }
      }
    ]
  },
  {
    // 缺桶样本 B：窗口落在支付翻转后，仅用户费用桶（获客成本桶不出现）
    projectId: '7392120209092800008',
    projectName: '家校沟通助手',
    total: { input: 20000, output: 15000, cacheRead: 5000, cacheWrite: 1000, reasoning: 2000 },
    cost: { CNY: 22.1 },
    allUnpriced: false,
    byBucket: [
      {
        bucket: 2,
        bucketName: '用户费用',
        tokens: { input: 20000, output: 15000, cacheRead: 5000, cacheWrite: 1000, reasoning: 2000 },
        cost: { CNY: 22.1 }
      }
    ]
  },
  {
    // 桶级未配价混合样本：获客成本桶 cost 空对象（显「未配价」）、用户费用桶已配价
    projectId: '7392120209092500007',
    projectName: '口算天天练',
    total: { input: 18000, output: 14000, cacheRead: 4000, cacheWrite: 900, reasoning: 1800 },
    cost: { CNY: 18.9 },
    allUnpriced: false,
    byBucket: [
      {
        bucket: 1,
        bucketName: '获客成本',
        tokens: { input: 6000, output: 4000, cacheRead: 1000, cacheWrite: 300, reasoning: 600 },
        cost: {}
      },
      {
        bucket: 2,
        bucketName: '用户费用',
        tokens: { input: 12000, output: 10000, cacheRead: 3000, cacheWrite: 600, reasoning: 1200 },
        cost: { CNY: 18.9 }
      }
    ]
  },
  {
    // 直读 bucketName 探针 + string 五档求和探针（防止端侧硬编码映射或字符串拼接）
    projectId: '7392120209092000006',
    projectName: '英语晨读陪练',
    total: { input: '12000', output: '9000', cacheRead: '3000', cacheWrite: '700', reasoning: '1200' },
    cost: { CNY: 15.2 },
    allUnpriced: false,
    byBucket: [
      {
        bucket: 1,
        bucketName: '获客成本（直读）',
        tokens: { input: '12000', output: '9000', cacheRead: '3000', cacheWrite: '700', reasoning: '1200' },
        cost: { CNY: 15.2 }
      }
    ]
  },
  {
    projectId: '7392120209091500005',
    projectName: '实验报告批改助手',
    total: { input: 9000, output: 6000, cacheRead: 2000, cacheWrite: 500, reasoning: 900 },
    cost: { CNY: 11.8 },
    allUnpriced: false,
    byBucket: [
      {
        bucket: 1,
        bucketName: '获客成本',
        tokens: { input: 9000, output: 6000, cacheRead: 2000, cacheWrite: 500, reasoning: 900 },
        cost: { CNY: 11.8 }
      }
    ]
  },
  {
    projectId: '7392120209091000004',
    projectName: '班会课素材生成器',
    total: { input: 6000, output: 4000, cacheRead: 1500, cacheWrite: 300, reasoning: 600 },
    cost: { CNY: 9.6 },
    allUnpriced: false,
    byBucket: [
      {
        bucket: 1,
        bucketName: '获客成本',
        tokens: { input: 6000, output: 4000, cacheRead: 1500, cacheWrite: 300, reasoning: 600 },
        cost: { CNY: 9.6 }
      }
    ]
  },
  {
    projectId: '7392120209090500003',
    projectName: '错题本同步工具',
    total: { input: 4000, output: 2500, cacheRead: 800, cacheWrite: 200, reasoning: 400 },
    cost: { CNY: 7.3 },
    allUnpriced: false,
    byBucket: [
      {
        bucket: 1,
        bucketName: '获客成本',
        tokens: { input: 4000, output: 2500, cacheRead: 800, cacheWrite: 200, reasoning: 400 },
        cost: { CNY: 7.3 }
      }
    ]
  },
  {
    projectId: '7392120209090000002',
    projectName: null,
    total: { input: 2000, output: 1200, cacheRead: 400, cacheWrite: 100, reasoning: 200 },
    cost: { CNY: 5.1 },
    allUnpriced: false,
    byBucket: [
      {
        bucket: 1,
        bucketName: '获客成本',
        tokens: { input: 2000, output: 1200, cacheRead: 400, cacheWrite: 100, reasoning: 200 },
        cost: { CNY: 5.1 }
      }
    ]
  },
  // 全未配价行（有用量但无任何已配价分量——成本标量缺失排后 + allUnpriced=true 标注 + cost 空对象）
  {
    projectId: '7392120209089500001',
    projectName: null,
    total: { input: 1000, output: 800, cacheRead: 300, cacheWrite: 80, reasoning: 150 },
    cost: {},
    allUnpriced: true,
    byBucket: [
      {
        bucket: 1,
        bucketName: '获客成本',
        tokens: { input: 1000, output: 800, cacheRead: 300, cacheWrite: 80, reasoning: 150 },
        cost: {}
      }
    ]
  }
];

/** 零用量下钻（查无此号/无用量 = 全零 total + 空结构，明确空态非 404）。 */
export const ZERO_DETAIL = projectId => ({
  projectId,
  from: '2026-08-18T00:00:00Z',
  to: '2026-09-17T00:00:00Z',
  total: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0 },
  cost: {},
  unpriced: [],
  byModel: [],
  byAgentKind: [],
  byBillingItem: []
});

/**
 * 单项目下钻 fixtures（E2E 下钻两目标）：教研备课知识库（富分解 + 按计费项 + 未配价计费项）、
 * 校园社团招新小程序（零用量空态）。#130：unpriced 元素八件口径（含 quantity 与 meteringUnit，
 * 与全局 unpriced 同形）；byBillingItem 缺价项 cost 空对象。
 */
export const PROJECT_COST_DETAILS = {
  '7392120209100200009': {
    projectId: '7392120209100200009',
    from: '2026-08-18T00:00:00Z',
    to: '2026-09-17T00:00:00Z',
    total: { input: 500000, output: 420000, cacheRead: 210000, cacheWrite: 60000, reasoning: 130000 },
    cost: { USD: 12.34 },
    unpriced: [
      // #130 八件口径＋#109 带两列：谷缺价 tag 追加带名靶（非 null）＋按次/按张 null 不追加靶
      { provider: 'anthropic', model: 'claude-opus-5', billingItem: 2, billingItemName: '输出', meteringUnit: 'token', band: 2, bandName: '谷', quantity: 42000 },
      { provider: 'deepseek', model: 'deepseek-v4', billingItem: 7, billingItemName: '网页搜索', meteringUnit: '次', band: null, bandName: null, quantity: 9 },
      { provider: 'openai', model: 'gpt-image-1', billingItem: 6, billingItemName: '按张', meteringUnit: '张', band: null, bandName: null, quantity: 137 }
    ],
    byModel: [
      { provider: 'anthropic', model: 'claude-sonnet-5', tokens: { input: 400000, output: 350000, cacheRead: 180000, cacheWrite: 50000, reasoning: 110000 } },
      { provider: 'deepseek', model: 'deepseek-v4', tokens: { input: 100000, output: 70000, cacheRead: 30000, cacheWrite: 10000, reasoning: 20000 } }
    ],
    byAgentKind: [
      { agentKind: 'naming', agentKindName: '命名', tokens: { input: 300000, output: 250000, cacheRead: 120000, cacheWrite: 35000, reasoning: 80000 } },
      { agentKind: 'internal-review', agentKindName: null, tokens: { input: 200000, output: 170000, cacheRead: 90000, cacheWrite: 25000, reasoning: 50000 } }
    ],
    // #130 按计费项（下钻）：已配价两行分桶直加回 detail.cost（USD 9.5+2.84=12.34）；按张缺价 cost {}
    byBillingItem: [
      { billingItem: 1, billingItemName: '输入（缓存未命中）', meteringUnit: 'token', quantity: 500000, cost: { USD: 9.5 } },
      { billingItem: 2, billingItemName: '输出', meteringUnit: 'token', quantity: 420000, cost: { USD: 2.84 } },
      { billingItem: 6, billingItemName: '按张', meteringUnit: '张', quantity: 137, cost: {} }
    ]
  },
  '7392120209100500010': ZERO_DETAIL('7392120209100500010')
};
