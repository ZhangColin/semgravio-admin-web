/**
 * E2E 公共 harness（#57 落地、#58 泛化，#60/#61/#62/#63 扩沙箱/成本/单价表/素材域，#67 扩技能域（#68 指派、#69 智能体配置；#71 草稿域已随 #112 下线），#87 扩合同域，#88 扩供应商账号域（#123 全链改名），#89 扩付款核验域，#90 扩模型档位域（#111 改名模型配置域＋候选队列），#106 扩时段规则域，#108 扩资源面域，共用 seam）——page.route mock + 断言汇总。
 *
 * mock 派生自 admin :8081 `/v3/api-docs`（fixtures 见各域 support/*-fixtures.mjs）；
 * 错误信封按 AiplatformUpstreamErrorAdvice 形状：HTTP 状态照抄 provider、
 * body.code＝provider 数字业务码（域码×1000＋序号：PRJ→4xxx / ORD→5xxx / WSP→1xxx / MET→3xxx / KNW→2xxx / IDN→6xxx / SKL→7xxx）、message 原文。
 */
import zlib from 'node:zlib';

/** 断言台账：PASS/FAIL 汇总，exit code 收口。 */
export function createHarness() {
  const results = [];
  return {
    /** @param name 断言名 @param cond 真值 @param detail 失败时的上下文 */
    check(name, cond, detail = '') {
      results.push({ name, pass: Boolean(cond), detail: cond ? '' : detail });
      const mark = cond ? 'PASS' : 'FAIL';
      console.log(`  [${mark}] ${name}${cond ? '' : ` —— ${detail}`}`);
    },
    summary(label) {
      const failed = results.filter(r => !r.pass);
      console.log(`\n${label}: ${results.length - failed.length}/${results.length} 通过`);
      if (failed.length) {
        process.exitCode = 1;
      }
      return failed.length === 0;
    }
  };
}

/** 延迟：Naive UI 动画/请求节流需要真实等待。 */
export function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 轮询抓 toast 闪现（Naive message 生命周期 ~3s，单点 isVisible/waitFor 易错过）。
 * @param page playwright page
 * @param predicate 命中函数（收到消息文本数组）
 * @param timeoutMs 最长等待（默认 10s，300ms 步进）
 * @returns 命中的消息数组；未命中返回 null
 */
export async function waitForMessage(page, predicate, timeoutMs = 10000) {
  const steps = Math.ceil(timeoutMs / 300);
  for (let i = 0; i < steps; i += 1) {
    await sleep(300);
    const msgs = await page.locator('.n-message').allTextContents();
    if (msgs.length && predicate(msgs)) return msgs;
  }
  const last = await page.locator('.n-message').allTextContents();
  return last.length && predicate(last) ? last : null;
}

/**
 * 抽屉「基本信息」栅格项取值（label/value 成对——取 label 的右邻单元文本；label 不在场返回 null）。
 * @param scope playwright locator（抽屉容器）
 * @param label 栅格 label 文案（全等匹配）
 */
export async function gridValue(scope, label) {
  return scope
    .getByText(label, { exact: true })
    .locator('xpath=following-sibling::*[1]')
    .textContent({ timeout: 5000 })
    .catch(() => null);
}

/**
 * 写回执收集器（按写口收集 2xx 回执，供逐口核对回执字段）。监听命中 pathPattern 的 2xx POST，
 * 记 归一 path → 回执 data（失败信封非 2xx 不计）；回执 body 异步解析，读取时统一等齐。
 * @param page playwright page（须在触发写之前挂载）
 * @param pathPattern 匹配归一 path 的正则（如 /\/aiplatform\/contracts\/[^/]+\/(advance|record)$/）
 * @returns {(path: string) => Promise<object | undefined>} 按 path 取回执 data（未命中＝undefined）
 */
export function collectReceipts(page, pathPattern) {
  const receipts = new Map();
  const pending = [];
  page.on('response', resp => {
    if (resp.request().method() !== 'POST' || !resp.ok()) return;
    const path = new URL(resp.url()).pathname.replace('/proxy-default', '');
    if (!pathPattern.test(path)) return;
    pending.push(resp.json().then(body => receipts.set(path, body.data)));
  });
  return async path => {
    await Promise.all(pending);
    return receipts.get(path);
  };
}

/** 版本三件键序（订单/合同的详情与写回执同构）。 */
const VERSION_KEYS = ['confirmedVersionNo', 'prdVersionNo', 'demoVersionNo'];

/** 回执版本三件核对（逐件全等——undefined≠null，缺字段不算 null；expected 须给全三件）。 */
export function hasVersions(receipt, expected) {
  return VERSION_KEYS.every(key => receipt?.[key] === expected[key]);
}

/**
 * 抽屉「版本三行」栅格文本，顺序同回执三件：[已确认版本号, PRD 版本号, Demo 版本号]（缺行＝null）。
 * @param scope playwright locator（订单/合同详情抽屉容器）
 */
export function gridVersions(scope) {
  return Promise.all(['已确认版本号', 'PRD 版本号', 'Demo 版本号'].map(label => gridValue(scope, label)));
}

/**
 * 安装 /proxy-default/** 全量 mock（auth / menus.my / aiplatform 各域）。
 *
 * @param page playwright page
 * @param fixtures { order?, project?, workspace?, cost?, priceEntry?, material?, skill?, contract?, providerAccount?, modelConfig?, capabilityConfig?, payment?, sedimentDraft?, timeBandRule?, resource?, flywheel?, knowledge?, runRecords?, safetyRecord?, workbench?, user?, billing?, authOverride? } 各域 fixtures（见 support/*-fixtures.mjs；域缺省＝不挂该域路由；workbench＝{ OVERVIEW }，按 authOverride 读码过滤块；user＝用户域 fixtures，覆盖用户五读口＋三动账写口；billing＝余额与流水域 fixtures，覆盖余额池／流水／操作记录／计费参数四读口＋参数写口）
 * @returns {{calls: Array, state: {failNextQuote: boolean, failNextWorkspaceWrite: boolean, failNextReprice: boolean, failNextRepriceError: string | null, failNextMaterialWrite: boolean, failNextSkillInstall: boolean, failNextSkillWrite: boolean, failNextSkillUninstall: boolean, failNextSkillUpdate: boolean, failNextSkillAssign: boolean, failNextAgentConfigUpdate: boolean, failNextAgentConfigMissingConfig: boolean, failNextAgentConfigDisabledConfig: boolean, failNextAgentConfigDecimalLimit: boolean, failNextAgentToolToggle: boolean, failNextAgentToolError: string | null, delayNextAgentToolToggleMs: number, failNextContractWrite: boolean, failNextProviderDelete: boolean, failNextRemotePull: boolean, failNextConfigCreate: boolean, failNextConfigDelete: boolean, delayNextConfigList: boolean, failNextPaymentNodes: boolean, failNextPaymentVerify: boolean, failNextSweep: boolean, sweepRegistryUnreachable: boolean, dockerUnreachable: boolean, neverSampled: boolean, lastSweepNone: boolean, failNextSafetyRecordError: string | null }}}
 *          calls=拦截到的请求流水（断言查询参数用）；state.failNext*＝下一次对应写抛业务错误信封
 *          （quote/workspaceWrite/reprice 抛 409，material 抛 400/404，skill 按动作族抛 502/400/409/409/400，
 *          reprice 另以 failNextRepriceError='METER_019'|'METER_020'|'METER_022' 抛 400 原文透传靶，
 *          agentConfigUpdate 抛 400、agentToolToggle 抛 403——透传 toast 断言用；
 *          contractWrite 抛 409 ORD_027 双签门禁竞态——advance 末边可观测门控的兜底透传靶；
 *          providerDelete 抛 409 PRJ_072 被档位引用、remotePull 抛 502 PRJ_077 上游不可用、
 *          tierCreate 抛 409 PRJ_068 撞名——B 批 T1 透传 toast 断言靶；
 *          tierDelete 抛 409 PRJ_073 被绑定引用——B 批 T2 删除竞态透传靶；
 *          paymentNodes 抛 409 ORD_044 重录窗口、paymentVerify 抛 400 ORD_041 录入无效——
 *          A 批 T2 写失败代表样 409/400 透传 toast 断言靶；failNextSweep 抛 500 WSP_002——
 *          #108 资源面透传靶；sweepRegistryUnreachable＝库不可达一刀未动回执（计数全零＋items 空）；
 *          dockerUnreachable/neverSampled/lastSweepNone＝大盘缺测·采样中·从未清扫三态读面靶；
 *          failNextSafetyRecordError='400'|'404'＝审核计数下一次读抛 400 类型非法／404 绑定失败原文透传靶；
 *          failNextKeepRunning='PRJ_109'|'PRJ_110'|'PRJ_111'＝保持运行 PUT 下一次抛对应错误信封透传靶）
 */
export async function installAiplatformMocks(page, fixtures) {
  const calls = [];
  const state = {
    failNextQuote: false,
    failNextOrderScope: false,
    failNextCancelSigned: false,
    /** #132 保持运行：注入下一次 PUT 的业务错误码 'PRJ_109'|'PRJ_110'|'PRJ_111'（不吞错透传靶） */
    failNextKeepRunning: null,
    failNextWorkspaceWrite: false,
    failNextReprice: false,
    failNextRepriceError: null,
    failNextMaterialWrite: false,
    failNextSkillInstall: false,
    failNextSkillWrite: false,
    failNextSkillUninstall: false,
    failNextSkillUpdate: false,
    failNextSkillAssign: false,
    failNextSedimentActivate: false,
    failNextSedimentReject: false,
    failNextSedimentRelabel: false,
    failNextAgentConfigUpdate: false,
    failNextAgentConfigMissingConfig: false,
    failNextAgentConfigDisabledConfig: false,
    failNextAgentConfigDecimalLimit: false,
    failNextAgentToolToggle: false,
    failNextAgentToolError: null,
    delayNextAgentToolToggleMs: 0,
    failNextContractWrite: false,
    failNextProviderDelete: false,
    failNextRemotePull: false,
    failNextConfigCreate: false,
    failNextConfigDelete: false,
    delayNextConfigList: false,
    failNextPaymentNodes: false,
    failNextPaymentVerify: false,
    failNextProductionAdvance: false,
    failNextTimeBandRewindow: false,
    failNextTimeBandDeactivate: false,
    failNextSweep: false,
    sweepRegistryUnreachable: false,
    dockerUnreachable: false,
    neverSampled: false,
    lastSweepNone: false,
    emptyFlywheelStats: false,
    failNextFlywheelStats: false,
    vectorHealthUnavailable: false,
    failNextKnowledgeHealth: false,
    failNextKnowledgeRetrievals: false,
    failNextRunRecordsStats: false,
    failNextBalanceThresholdError: null,
    failNextBalanceAlertSettingsError: null,
    failNextBalanceAlerts: false,
    emptyBalanceAlerts: false,
    failNextCapabilityError: null,
    failNextSafetyRecordError: null,
    /** #137 用户账户三动账写口：下一次 POST 抛对应 BILL 错误信封（'BILL_002'|'BILL_005'|'BILL_021'|'BILL_022'|'BILL_028'） */
    failNextUserBillingError: null,
    /** #138 项目资金读口：下一次 GET /projects/{id}/billing 抛 'PRJ_001'（404 原文透传靶） */
    failNextProjectBilling: null,
    /** #138 扣减源修改：下一次 POST 抛 'BILL_009'|'BILL_024'|'BILL_028' 错误信封 */
    failNextDeductionSource: null,
    /** #139 计费参数修改：下一次 POST /billing/params/{key} 抛 'BILL_016'|'BILL_028' 错误信封 */
    failNextBillingParamError: null
  };

  const json = (route, status, body) =>
    route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

  /** 时间区间过滤（含两端，字符串比较即可——fixtures/查询均为 ISO-8601 同形本地串）。 */
  function filterByCreatedRange(rows, query) {
    const from = query.get('createdFrom');
    const to = query.get('createdTo');
    let out = rows;
    if (from) out = out.filter(row => row.createdAt >= from);
    if (to) out = out.filter(row => row.createdAt <= to);
    return out;
  }

  /** 分页切片（1-based，镜像 PageResponse wire：total 为字符串）。 */
  function paginate(rows, query) {
    const pageNum = Math.max(1, Number(query.get('page') ?? '1'));
    const size = Math.max(1, Number(query.get('size') ?? '10'));
    return {
      code: 200,
      message: 'ok',
      data: {
        items: rows.slice((pageNum - 1) * size, pageNum * size),
        total: String(rows.length),
        page: pageNum,
        size
      },
      requestId: 'e2e-mock',
      errors: null
    };
  }

  /* ---- 平台用户域（#137）辅助：五读口＋三动账写口就地变异 ---- */

  /** 用户域写口错误信封表（BILL_* 原文透传靶）。 */
  const USER_BILLING_ERRORS = {
    'BILL_002': { status: 400, code: 8002, message: '金额须为正数（BILL_002）' },
    'BILL_003': { status: 400, code: 8003, message: '调整额须为非零带符号金额（BILL_003）' },
    'BILL_005': { status: 400, code: 8005, message: '余额调整原因必填（BILL_005）' },
    'BILL_006': { status: 400, code: 8006, message: '备注或原因超过 500 字（BILL_006）' },
    'BILL_021': { status: 400, code: 8021, message: '手动充值实到金额、到账时间与依据均为必填（BILL_021）' },
    'BILL_022': { status: 404, code: 8022, message: '账户余额池不存在，请先入账（BILL_022）' },
    'BILL_028': { status: 400, code: 8028, message: '操作者信息缺失（BILL_028）' }
  };

  /** 写口落痕时间（新流水/新动作统一固定时刻，E2E 断言锚点）。 */
  const USER_WRITE_AT = '2026-12-30T10:30:00';
  let userEntrySeq = 5;
  let userActionSeq = 5;

  function findUser(accountId) {
    return fixtures.user?.USERS.find(row => row.accountId === accountId) ?? null;
  }

  function userDetailOf(row) {
    const extras = fixtures.user.USER_DETAIL_EXTRAS?.[row.accountId] ?? {};
    return {
      ...row,
      activeProjectCount: extras.activeProjectCount ?? '0',
      archivedProjectCount: extras.archivedProjectCount ?? '0'
    };
  }

  function userPoolOf(accountId) {
    return fixtures.user.USER_POOLS?.[accountId] ?? '7396120209210100001';
  }

  /**
   * 账户动账写口公共变异：校验通过后同一事务落流水行＋动作留痕＋更新余额，回执六件。
   * @param kind 'grant' | 'manualTopup' | 'adjust'
   */
  function applyUserBilling(accountId, user, kind, command) {
    const before = Number(user.balance);
    const poolId = userPoolOf(accountId);
    let after = before;
    let amount;
    let actionType;
    let actionTypeName;
    let entryKind;
    let entryKindName;
    let source = null;
    let sourceName = null;
    let note = null;
    let detail = null;

    if (kind === 'grant') {
      const fen = Number(command.amountFen);
      after = before + fen;
      amount = String(fen);
      actionType = 1;
      actionTypeName = '赠送';
      entryKind = 1;
      entryKindName = '入账';
      source = 2;
      sourceName = '赠送';
      note = command.note?.trim() || null;
    } else if (kind === 'manualTopup') {
      const fen = Number(command.receivedAmountFen);
      after = before + fen;
      amount = String(fen);
      actionType = 2;
      actionTypeName = '手动充值';
      entryKind = 1;
      entryKindName = '入账';
      source = 3;
      sourceName = '手动充值';
      note = command.note?.trim() || '对公转账手动充值';
      detail = {
        receivedAmount: String(fen),
        receivedAt: command.receivedAt,
        evidence: String(command.evidence).trim()
      };
    } else {
      const delta = Number(command.delta);
      after = before + delta;
      amount = String(delta);
      actionType = 3;
      actionTypeName = '余额调整';
      entryKind = 3;
      entryKindName = '调整';
      note = String(command.reason).trim();
      detail = { reason: String(command.reason).trim() };
    }

    user.balance = String(after);

    const entry = {
      entryId: `73941202092001000${String(userEntrySeq).padStart(2, '0')}`,
      poolId,
      kind: entryKind,
      kindName: entryKindName,
      source,
      sourceName,
      amount,
      balanceAfter: String(after),
      currency: 'CNY',
      accountId,
      accountName: user.displayName,
      projectId: null,
      projectName: null,
      note,
      operatorId: '1',
      operatorName: 'E2E Mock',
      createdAt: USER_WRITE_AT
    };
    userEntrySeq += 1;

    const action = {
      id: `73971202092201000${String(userActionSeq).padStart(2, '0')}`,
      actionType,
      actionTypeName,
      accountId,
      accountName: user.displayName,
      projectId: null,
      projectName: null,
      poolId,
      amount,
      balanceBefore: String(before),
      balanceAfter: String(after),
      detail,
      operatorId: '1',
      operatorName: 'E2E Mock',
      createdAt: USER_WRITE_AT
    };
    userActionSeq += 1;

    fixtures.user.USER_BILLING_ENTRIES.unshift(entry);
    fixtures.user.USER_BILLING_ACTIONS.unshift(action);

    return {
      actionId: action.id,
      actionType,
      actionTypeName,
      entryId: entry.entryId,
      poolId,
      balanceAfter: String(after)
    };
  }

  /** 订单列表 mock（#140 五维筛选）：status 多选／createdFrom·To／ownerAccountId 精确／orderId 精确／keyword（项目名或所属用户显示名，大小写不敏感）；缺省＝全量，分页 1-based 切片回显。 */
  function orderListResponse(query) {
    let rows = [...fixtures.order.ORDER_ROWS];
    const status = query.get('status');
    if (status) {
      const codes = status.split(',').map(Number);
      rows = rows.filter(row => codes.includes(row.status));
    }
    const ownerAccountId = query.get('ownerAccountId');
    if (ownerAccountId) {
      rows = rows.filter(row => row.ownerAccountId === ownerAccountId);
    }
    const orderId = query.get('orderId');
    if (orderId) {
      rows = rows.filter(row => row.id === orderId);
    }
    const keyword = (query.get('keyword') ?? '').trim().toLowerCase();
    if (keyword) {
      rows = rows.filter(
        row =>
          String(row.projectName ?? '').toLowerCase().includes(keyword) ||
          String(row.ownerDisplayName ?? '').toLowerCase().includes(keyword)
      );
    }
    rows = filterByCreatedRange(rows, query);
    return paginate(rows, query);
  }

  /** 项目列表 mock（#138 七维筛选）：status 三档单值／keepRunning 三态／ownerAccountId 精确／projectId 精确／keyword 包含／containerStatus 六档／创建时间区间；支持 containerStatus 非法码 400 PRJ_014。 */
  function projectListResponse(query) {
    let rows = [...fixtures.project.PROJECT_ROWS];
    const status = query.get('status');
    if (status) {
      rows = rows.filter(row => row.status === Number(status));
    }
    const keepRunning = query.get('keepRunning');
    if (keepRunning === 'true') rows = rows.filter(row => row.keepRunning === true);
    if (keepRunning === 'false') rows = rows.filter(row => row.keepRunning === false);
    const ownerAccountId = query.get('ownerAccountId');
    if (ownerAccountId) {
      rows = rows.filter(row => row.ownerAccountId === ownerAccountId);
    }
    const projectId = query.get('projectId');
    if (projectId) {
      rows = rows.filter(row => row.id === projectId);
    }
    const keyword = (query.get('keyword') ?? '').trim().toLowerCase();
    if (keyword) {
      rows = rows.filter(
        row =>
          String(row.name ?? '').toLowerCase().includes(keyword) ||
          String(row.ownerDisplayName ?? '').toLowerCase().includes(keyword)
      );
    }
    const containerStatus = query.get('containerStatus');
    if (containerStatus) {
      const code = Number(containerStatus);
      if (!Number.isInteger(code) || code < 1 || code > 6) {
        return {
          code: 4014,
          message: '容器状态取值非法（PRJ_014）',
          data: null,
          requestId: 'e2e-mock',
          errors: null
        };
      }
      rows = rows.filter(row => row.containerStatus === code);
    }
    rows = filterByCreatedRange(rows, query);
    return paginate(rows, query);
  }

  /** 沙箱清单 mock：desired/actual 单选可组合＋projectId 精确（缺省＝全量），分页 1-based 切片回显。 */
  function workspaceListResponse(query) {
    let rows = [...fixtures.workspace.WORKSPACE_ROWS];
    const desired = query.get('desired');
    if (desired) rows = rows.filter(row => row.desiredState === Number(desired));
    const actual = query.get('actual');
    if (actual) rows = rows.filter(row => row.containerState === Number(actual));
    const projectId = query.get('projectId');
    if (projectId) rows = rows.filter(row => row.project?.projectId === projectId);
    return paginate(rows, query);
  }

  /**
   * 四写响应＝动作后的观测详情（provider 契约：响应即新事实）——按 action 变异基档：
   * 唤醒→运行/运行中/就绪（封存深度唤醒清封存字段）；休眠→休眠/无容器（卷保留）；
   * 重建→运行中/就绪；封存→封存＋包元数据＋卷容缺。
   */
  function applyWorkspaceAction(base, action) {
    const after = JSON.parse(JSON.stringify(base));
    after.lastTouchAt = '2026-09-16T12:00:00';
    after.updatedAt = '2026-09-16T12:00:00';
    if (action === 'wake') {
      after.desiredState = 1;
      after.desiredStateName = '运行';
      after.containerState = 1;
      after.containerStateName = '运行中';
      after.status = 2;
      after.statusName = '就绪';
      after.sealedAt = null;
      after.archivePath = null;
      after.archiveSizeBytes = null;
      after.volumeSizeBytes = after.volumeSizeBytes ?? '2147483648';
    } else if (action === 'hibernate') {
      after.desiredState = 2;
      after.desiredStateName = '休眠';
      after.containerState = 3;
      after.containerStateName = '无容器';
    } else if (action === 'rebuild') {
      after.containerState = 1;
      after.containerStateName = '运行中';
      after.status = 2;
      after.statusName = '就绪';
    } else if (action === 'seal') {
      after.desiredState = 3;
      after.desiredStateName = '封存';
      after.containerState = 3;
      after.containerStateName = '无容器';
      after.sealedAt = '2026-09-16T12:00:00';
      after.archivePath = `workspace-sealed/${after.workspaceId}.tar.gz`;
      after.archiveSizeBytes = '52428800';
      after.volumeSizeBytes = null;
    }
    return after;
  }

  /** 单价表清单 mock：provider/model 精确等值过滤（缺省＝全量行），分页 1-based 切片回显。 */
  function priceEntryListResponse(query) {
    let rows = [...fixtures.priceEntry.PRICE_ENTRY_ROWS];
    const provider = query.get('provider');
    if (provider) rows = rows.filter(row => row.provider === provider);
    const model = query.get('model');
    if (model) rows = rows.filter(row => row.model === model);
    return paginate(rows, query);
  }

  let repriceSeq = 0;

  /**
   * 原子改价（库内两步）——就地变异 fixture 行：被关行 effectiveTo=新起点（保留原开行操作者
   * 不被改写），新行敞口生效、落写头痕、unshift 清单首（生效起点倒序，刷新后如实呈现）。
   * #107：band/bandName 照抄被关行（带是匹配键成分不可漂移，命令体不含 band——provider 沿用语义）。
   * #129：billingItem/billingItemName/meteringUnit 照抄被关行；unitSize 取命令、null／缺省沿用被关行
   * （契约 RepricePriceEntryCommand）。每次改价产出唯一新行 id（openedRowId(seq)）。
   */
  function applyReprice(row, command) {
    row.effectiveTo = command.effectiveFrom;
    const opened = {
      id: fixtures.priceEntry.openedRowId(repriceSeq),
      provider: row.provider,
      model: row.model,
      billingItem: row.billingItem,
      billingItemName: row.billingItemName,
      meteringUnit: row.meteringUnit,
      band: row.band,
      bandName: row.bandName,
      unitPrice: String(command.unitPrice),
      unitSize: command.unitSize == null ? row.unitSize : command.unitSize,
      currency: command.currency,
      effectiveFrom: command.effectiveFrom,
      effectiveTo: null,
      operatorId: '1',
      operatorName: 'E2E Mock'
    };
    repriceSeq += 1;
    fixtures.priceEntry.PRICE_ENTRY_ROWS.unshift(opened);
    return { closed: { ...row }, opened };
  }

  /** 停用（即时关行不接新行）——就地变异 fixture 行；被关行是操作者唯一落点。 */
  function applyDeactivate(row) {
    row.effectiveTo = fixtures.priceEntry.DEACTIVATED_AT;
    row.operatorId = '1';
    row.operatorName = 'E2E Mock';
    return { ...row };
  }

  /* ---- 时段规则域（#106）---- */

  const TIME_BAND_DAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  /** 星期口径压缩名（镜像 provider dayMaskName 口径：连续段压缩——31→「周一至周五」、96→「周六至周日」、127→「每天」、单天→「周X」、多段「、」连）。 */
  function timeBandDayMaskName(mask) {
    if (mask === 127) return '每天';
    const runs = [];
    let start = -1;
    for (let bit = 0; bit <= 7; bit += 1) {
      const on = bit < 7 && (mask & (1 << bit)) !== 0;
      if (on && start < 0) start = bit;
      if (!on && start >= 0) {
        runs.push([start, bit - 1]);
        start = -1;
      }
    }
    return runs
      .map(([from, to]) => (from === to ? TIME_BAND_DAY_NAMES[from] : `${TIME_BAND_DAY_NAMES[from]}至${TIME_BAND_DAY_NAMES[to]}`))
      .join('、');
  }

  /** 时段规则清单 mock：provider 精确等值过滤（缺省＝全量行）；每次请求重排生效起点倒序、同起点 id 倒序（镜像 provider 定死排序——变异 unshift 后不漂移）。 */
  function timeBandRuleListResponse(query) {
    let rows = [...fixtures.timeBandRule.TIME_BAND_RULE_ROWS];
    const provider = query.get('provider');
    if (provider) rows = rows.filter(row => row.provider === provider);
    rows.sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom) || b.id.localeCompare(a.id));
    return paginate(rows, query);
  }

  /** 时段规则新行 id 发号器（harness 固定段 3577010999……，E2E 刷新断言锚点）。 */
  let timeBandOpenedSeq = 0;
  function nextTimeBandRowId() {
    timeBandOpenedSeq += 1;
    return `3577010999${String(timeBandOpenedSeq).padStart(8, '0')}`;
  }

  /** 窗口写项 → 规则行（bandName/dayMaskName 随行——provider 落名口径的 mock 等价）。 */
  function timeBandRowOf(provider, windowCommand, effectiveFrom, operator) {
    return {
      id: nextTimeBandRowId(),
      provider,
      band: windowCommand.band,
      bandName: windowCommand.band === 1 ? '峰' : '谷',
      dayMask: windowCommand.dayMask,
      dayMaskName: timeBandDayMaskName(windowCommand.dayMask),
      startMinute: windowCommand.startMinute,
      endMinute: windowCommand.endMinute,
      effectiveFrom,
      effectiveTo: null,
      operatorId: operator.id,
      operatorName: operator.name
    };
  }

  /** 区间重叠裁决（镜像 provider METER_008 语义）：新版本恒敞口 [from, ∞)——与既有行 [from, to) 交叠 iff from < to（to null＝+∞）。 */
  function timeBandOverlap(provider, effectiveFrom) {
    return fixtures.timeBandRule.TIME_BAND_RULE_ROWS.some(
      row => row.provider === provider && (row.effectiveTo === null || effectiveFrom < row.effectiveTo)
    );
  }

  /** 版本行集（同通道＋同生效起点＋当前行——一版本多窗口行共享起点）。 */
  function timeBandVersionRows(row) {
    return fixtures.timeBandRule.TIME_BAND_RULE_ROWS.filter(
      r => r.provider === row.provider && r.effectiveFrom === row.effectiveFrom && r.effectiveTo === null
    );
  }

  /**
   * 开行（一单 N 窗口＝一个规则版本）——新行落 X-User 头痕（mock 等价）、unshift 清单（重排后
   * 如实呈现）；区间重叠 409 METER_008 自然裁决（同通道已有现行/交叠版本即拦）。
   */
  function applyTimeBandOpen(command) {
    const effectiveFrom = command.effectiveFrom ?? fixtures.timeBandRule.DEFAULT_EFFECTIVE_FROM;
    const rows = command.windows.map(w => timeBandRowOf(command.provider, w, effectiveFrom, { id: '1', name: 'E2E Mock' }));
    fixtures.timeBandRule.TIME_BAND_RULE_ROWS.unshift(...rows);
    return rows;
  }

  /**
   * 原子改窗（同事务两段）——被关版本全部行 effectiveTo＝新起点（**保留原操作者**不被改写），
   * 新版本各行落写头痕、unshift 清单；回执 {closed, opened} 双段＝库内事实。
   */
  function applyTimeBandRewindow(row, command) {
    const effectiveFrom = command.effectiveFrom ?? fixtures.timeBandRule.DEFAULT_EFFECTIVE_FROM;
    const closedRows = timeBandVersionRows(row);
    closedRows.forEach(r => {
      r.effectiveTo = effectiveFrom;
    });
    const opened = command.windows.map(w => timeBandRowOf(row.provider, w, effectiveFrom, { id: '1', name: 'E2E Mock' }));
    fixtures.timeBandRule.TIME_BAND_RULE_ROWS.unshift(...opened);
    return { closed: closedRows.map(r => ({ ...r })), opened };
  }

  /** 停用（即时关版本不接新行）——被关版本全部行 effectiveTo＝停用时刻＋落写头痕（被关行是唯一落点）；回执＝被关版本全部行。 */
  function applyTimeBandDeactivate(row) {
    const closedRows = timeBandVersionRows(row);
    closedRows.forEach(r => {
      r.effectiveTo = fixtures.timeBandRule.DEACTIVATED_AT;
      r.operatorId = '1';
      r.operatorName = 'E2E Mock';
    });
    return closedRows.map(r => ({ ...r }));
  }

  /** 素材清单 mock：status 单选/沉淀时间闭区间（Instant UTC 字符串比较）/projectId 精确/keyword 标题包含（#143），四维可组合。 */
  function materialListResponse(query) {
    let rows = [...fixtures.material.MATERIAL_ROWS];
    const status = query.get('status');
    if (status) rows = rows.filter(row => row.status === Number(status));
    const sunkFrom = query.get('sunkFrom');
    const sunkTo = query.get('sunkTo');
    if (sunkFrom) rows = rows.filter(row => row.sunkAt >= sunkFrom);
    if (sunkTo) rows = rows.filter(row => row.sunkAt <= sunkTo);
    const projectId = query.get('projectId');
    if (projectId) rows = rows.filter(row => row.projectId === projectId);
    const keyword = (query.get('keyword') ?? '').trim().toLowerCase();
    if (keyword) rows = rows.filter(row => String(row.title ?? '').toLowerCase().includes(keyword));
    return paginate(rows, query);
  }

  /**
   * 素材启停（可逆开关、重复幂等）——行·详情同步就地变异（抽屉 reload 后拿到新事实）、
   * 操作者留最近一次（X-User 头落痕的 mock 等价）。
   */
  function applyMaterialToggle(row, enabled) {
    row.status = enabled ? 1 : 2;
    row.statusName = enabled ? '启用' : '停用';
    row.operatorId = '1';
    row.operatorName = 'E2E Mock';
    const detail = fixtures.material.MATERIAL_DETAILS[row.id];
    if (detail) {
      detail.status = row.status;
      detail.statusName = row.statusName;
      detail.operatorId = row.operatorId;
      detail.operatorName = row.operatorName;
    }
    return { ...row };
  }

  /** 素材删除（治理移除不可逆）——回执＝删除前终态；行·详情双删（此后清单/详情均不可见）。 */
  function applyMaterialDelete(row) {
    const receipt = { ...row };
    const idx = fixtures.material.MATERIAL_ROWS.indexOf(row);
    if (idx >= 0) fixtures.material.MATERIAL_ROWS.splice(idx, 1);
    delete fixtures.material.MATERIAL_DETAILS[row.id];
    return receipt;
  }

  /** 沉淀草稿队列 mock：projectId 精确/kind·status 单选/keyword 标题包含（#143）四维可组合（缺省＝全量含终态行）。 */
  function sedimentDraftListResponse(query) {
    let rows = [...fixtures.sedimentDraft.SEDIMENT_DRAFT_ROWS];
    const projectId = query.get('projectId');
    if (projectId) rows = rows.filter(row => row.projectId === projectId);
    const kind = query.get('kind');
    if (kind) rows = rows.filter(row => row.kind === kind);
    const status = query.get('status');
    if (status) rows = rows.filter(row => row.status === Number(status));
    const keyword = (query.get('keyword') ?? '').trim().toLowerCase();
    if (keyword) rows = rows.filter(row => String(row.title ?? '').toLowerCase().includes(keyword));
    return paginate(rows, query);
  }

  /** 沉淀行·详情同步取详情形（详情＝行超集——变异后回执与回读同源）。 */
  function sedimentDetailOf(id) {
    return fixtures.sedimentDraft.SEDIMENT_DRAFT_DETAILS[id];
  }

  /**
   * 沉淀审结（激活/拒绝共用的终态翻行）——行翻 status/statusName；详情另回填终态留痕四件
   * （操作者留痕＝X-User-* 头 mock 等价；拒绝携 rejectReason）。回执＝详情形。
   */
  function applySedimentTerminal(row, rejected, reason) {
    row.status = rejected ? 3 : 2;
    row.statusName = rejected ? '已拒绝' : '已激活';
    const detail = sedimentDetailOf(row.id);
    if (detail) {
      detail.status = row.status;
      detail.statusName = row.statusName;
      detail.operatorId = '1';
      detail.operatorName = 'E2E Mock';
      detail.reviewedAt = '2026-11-12T10:00:00';
      detail.rejectReason = rejected ? reason : null;
      return { ...detail };
    }
    return { ...row };
  }

  /**
   * 沉淀改标签（在途内调整类别——#119 起在途名额机制已拆，不占名额不设上限）；
   * 行·详情同步；回执＝详情（新类别直读）。
   */
  function applySedimentRelabel(row, kind) {
    row.kind = kind;
    const detail = sedimentDetailOf(row.id);
    if (detail) {
      detail.kind = kind;
    }
    return { ...detail ?? row };
  }

  /** 技能启停（可逆开关）——行·详情同步就地变异（抽屉 reload 后拿到新事实）、操作者留最近一次。 */
  function applySkillToggle(row, enabled) {
    row.status = enabled ? 1 : 2;
    row.statusName = enabled ? '启用' : '停用';
    row.operatorId = '1';
    row.operatorName = 'E2E Mock';
    const detail = fixtures.skill.SKILL_DETAILS[row.id];
    if (detail) {
      detail.status = row.status;
      detail.statusName = row.statusName;
      detail.operatorId = row.operatorId;
      detail.operatorName = row.operatorName;
    }
    return { ...row };
  }

  /** 技能卸载（库行删除不可逆）——回执＝删除前终态；行·详情双删。 */
  function applySkillUninstall(row) {
    const receipt = { ...row };
    const idx = fixtures.skill.SKILL_ROWS.indexOf(row);
    if (idx >= 0) fixtures.skill.SKILL_ROWS.splice(idx, 1);
    delete fixtures.skill.SKILL_DETAILS[row.id];
    return receipt;
  }

  /** 安装（git 快照固化）——按 repoUrl 落包：装入条目 append 清单尾（内置在前序不动）、详情随建。 */
  function applySkillInstall(command) {
    const rows = fixtures.skill.INSTALL_ROWS.map(row => ({ ...row, sourcePackage: command.repoUrl }));
    for (const row of rows) {
      fixtures.skill.SKILL_ROWS.push(row);
      fixtures.skill.SKILL_DETAILS[row.id] = { ...row, frontmatter: { name: row.name }, content: `e2e mock ${row.name}`, resources: {} };
    }
    return rows.map(row => ({ ...row }));
  }

  /**
   * 显式更新（重拉快照＋版本留痕）——PACK_A 靶：同名行原地翻新（版本→to、可更新标记回落
   * false、操作者落痕）+ 移除 sql-helper + 新增 diagram-draw + 留痕 unshift；其余包＝远端
   * 未前进（from==to 幂等回执，未落痕未写行、终态行集原样）。
   */
  function applySkillUpdate(sourcePackage) {
    const S = fixtures.skill;
    if (sourcePackage !== S.PACK_A) {
      const rows = S.SKILL_ROWS.filter(row => row.sourcePackage === sourcePackage).map(row => ({ ...row }));
      const version = rows[0]?.version ?? 'unknown';
      return { sourcePackage, fromVersion: version, toVersion: version, removedSkillNames: [], operatorId: '1', operatorName: 'E2E Mock', skills: rows };
    }
    const removedSkillNames = [];
    for (let i = S.SKILL_ROWS.length - 1; i >= 0; i -= 1) {
      const row = S.SKILL_ROWS[i];
      if (row.sourcePackage !== sourcePackage) continue;
      if (row.name === 'sql-helper') {
        removedSkillNames.push(row.name);
        S.SKILL_ROWS.splice(i, 1);
        delete S.SKILL_DETAILS[row.id];
      } else {
        row.version = S.PACK_A_TO;
        row.updateAvailable = false;
        row.operatorId = '1';
        row.operatorName = 'E2E Mock';
        const detail = S.SKILL_DETAILS[row.id];
        if (detail) {
          detail.version = row.version;
          detail.updateAvailable = false;
          detail.operatorId = row.operatorId;
          detail.operatorName = row.operatorName;
        }
      }
    }
    S.SKILL_ROWS.push({ ...S.UPDATE_ADDED_ROW });
    S.SKILL_DETAILS[S.UPDATE_ADDED_ROW.id] = { ...S.UPDATE_ADDED_ROW, frontmatter: { name: 'diagram-draw' }, content: 'e2e mock diagram-draw', resources: {} };
    (S.UPDATE_TRACES[sourcePackage] ??= []).unshift({
      sourcePackage,
      fromVersion: S.PACK_A_FROM,
      toVersion: S.PACK_A_TO,
      operatorId: '1',
      operatorName: 'E2E Mock',
      operatedAt: '2026-09-24T10:00:00Z'
    });
    return {
      sourcePackage,
      fromVersion: S.PACK_A_FROM,
      toVersion: S.PACK_A_TO,
      removedSkillNames,
      operatorId: '1',
      operatorName: 'E2E Mock',
      skills: S.SKILL_ROWS.filter(row => row.sourcePackage === sourcePackage).map(row => ({ ...row }))
    };
  }

  /* ---- 智能体配置域变异（#69 初建；#118 重设改版；#127 追平——两座＋23 件读面＋8 件全量 PUT＋20 件留痕＋工具双槽位）---- */

  /** 配置写归一（provider blankToNull 镜像）：null/纯空白 → null（清空回落；首尾空白去除）。 */
  function blankToNull(value) {
    return value == null || String(value).trim() === '' ? null : String(value).trim();
  }

  /** 上限数值归一（provider intLimit/longLimit 镜像）：null/缺省 → null；否则数字（不整由调用方先拒）。 */
  function limitNumber(value) {
    return value == null ? null : Number(value);
  }

  /** 现行值面 8 件（覆盖行 or 全回落缺省态）——留痕前态与比对基准（provider currentOf 镜像）。 */
  function agentFacets(key) {
    const row = fixtures.skill.AGENT_CONFIGS[key];
    return {
      systemPrompt: row.systemPromptOverridden ? row.systemPrompt : null,
      modelConfigKey: row.modelConfigKeyOverridden ? row.modelConfigKey : null,
      webSearchEnabled: row.webSearchEnabled,
      fetchUrlEnabled: row.fetchUrlEnabled,
      safetyCheckEnabled: row.safetyCheckEnabled,
      roundsLimit: row.roundsLimitOverridden ? row.roundsLimit : null,
      durationLimitMinutes: row.durationLimitMinutesOverridden ? row.durationLimitMinutes : null,
      promptTokensLimit: row.promptTokensLimitOverridden ? row.promptTokensLimit : null
    };
  }

  /** 上限整性守卫（#669／PRJ_093＝4093）：小数/非数拒——返回首个非法字段的原文标签与值。 */
  function firstDecimalLimit(command) {
    const labels = [
      ['roundsLimit', '轮数上限'],
      ['durationLimitMinutes', '时长上限（分钟）'],
      ['promptTokensLimit', '单场 prompt token 上限']
    ];
    for (const [key, label] of labels) {
      const raw = command[key];
      if (raw == null) continue;
      if (!Number.isInteger(Number(raw))) return { label, value: String(raw) };
    }
    return null;
  }

  /**
   * 配置全量写 8 件（PUT，provider update 镜像）：命令归一（空白 null、三开关缺省 true＝开、
   * 三上限 null＝清空覆盖回落缺省）→ 值面比对，无动＝幂等回执零写入；有动＝行 upsert＋
   * 留痕 20 件 unshift（变更前后八件对快照＋操作者）。
   */
  function applyAgentConfigUpdate(key, command) {
    const row = fixtures.skill.AGENT_CONFIGS[key];
    const old = agentFacets(key);
    const next = {
      systemPrompt: blankToNull(command.systemPrompt),
      modelConfigKey: blankToNull(command.modelConfigKey),
      webSearchEnabled: command.webSearchEnabled ?? true,
      fetchUrlEnabled: command.fetchUrlEnabled ?? true,
      safetyCheckEnabled: command.safetyCheckEnabled == null ? true : command.safetyCheckEnabled,
      roundsLimit: limitNumber(command.roundsLimit),
      durationLimitMinutes: limitNumber(command.durationLimitMinutes),
      promptTokensLimit: limitNumber(command.promptTokensLimit)
    };
    if (JSON.stringify(old) === JSON.stringify(next)) return;
    row.systemPrompt = next.systemPrompt ?? row.defaultSystemPrompt;
    row.systemPromptOverridden = next.systemPrompt != null;
    row.modelConfigKey = next.modelConfigKey ?? row.defaultModelConfigKey;
    row.modelConfigKeyOverridden = next.modelConfigKey != null;
    row.webSearchEnabled = next.webSearchEnabled;
    row.fetchUrlEnabled = next.fetchUrlEnabled;
    row.safetyCheckEnabled = next.safetyCheckEnabled;
    row.roundsLimitOverridden = next.roundsLimit != null;
    row.roundsLimit = next.roundsLimit ?? row.defaultRoundsLimit;
    row.durationLimitMinutesOverridden = next.durationLimitMinutes != null;
    row.durationLimitMinutes = next.durationLimitMinutes ?? row.defaultDurationLimitMinutes;
    row.promptTokensLimitOverridden = next.promptTokensLimit != null;
    row.promptTokensLimit = next.promptTokensLimit ?? row.defaultPromptTokensLimit;
    row.operatorId = '1';
    row.operatorName = 'E2E Mock';
    row.updatedAt = '2026-11-24T12:00:00Z';
    (fixtures.skill.AGENT_TRACES[key] ??= []).unshift({
      id: `7402240000000009${String(fixtures.skill.AGENT_TRACES[key].length).padStart(2, '0')}`,
      oldSystemPrompt: old.systemPrompt,
      oldModelConfigKey: old.modelConfigKey,
      oldWebSearchEnabled: old.webSearchEnabled,
      oldFetchUrlEnabled: old.fetchUrlEnabled,
      oldSafetyCheckEnabled: old.safetyCheckEnabled,
      oldRoundsLimit: old.roundsLimit,
      oldDurationLimitMinutes: old.durationLimitMinutes,
      oldPromptTokensLimit: old.promptTokensLimit,
      newSystemPrompt: next.systemPrompt,
      newModelConfigKey: next.modelConfigKey,
      newWebSearchEnabled: next.webSearchEnabled,
      newFetchUrlEnabled: next.fetchUrlEnabled,
      newSafetyCheckEnabled: next.safetyCheckEnabled,
      newRoundsLimit: next.roundsLimit,
      newDurationLimitMinutes: next.durationLimitMinutes,
      newPromptTokensLimit: next.promptTokensLimit,
      operatorId: '1',
      operatorName: 'E2E Mock',
      operatedAt: '2026-11-24T12:00:00Z'
    });
  }

  /** 边缘点窄写（provider 镜像）：仅 modelConfigKey；null/空白回落 flash，同值幂等零落痕；留痕 20 件（新件恒缺省态）。 */
  function applyEdgeModelUpdate(key, command) {
    const row = fixtures.skill.EDGE_CONFIGS[key];
    const oldModelConfigKey = row.modelConfigKeyOverridden ? row.modelConfigKey : null;
    const nextModelConfigKey = blankToNull(command.modelConfigKey);
    if (oldModelConfigKey === nextModelConfigKey) return;
    row.modelConfigKey = nextModelConfigKey ?? row.defaultModelConfigKey;
    row.modelConfigKeyOverridden = nextModelConfigKey != null;
    row.operatorId = '1';
    row.operatorName = 'E2E Mock';
    row.updatedAt = '2026-11-24T12:00:00Z';
    fixtures.skill.EDGE_TRACES[key].unshift({
      id: `7402240000000002${String(fixtures.skill.EDGE_TRACES[key].length).padStart(2, '0')}`,
      oldSystemPrompt: null,
      oldModelConfigKey,
      oldWebSearchEnabled: true,
      oldFetchUrlEnabled: true,
      oldSafetyCheckEnabled: true,
      oldRoundsLimit: null,
      oldDurationLimitMinutes: null,
      oldPromptTokensLimit: null,
      newSystemPrompt: null,
      newModelConfigKey: nextModelConfigKey,
      newWebSearchEnabled: true,
      newFetchUrlEnabled: true,
      newSafetyCheckEnabled: true,
      newRoundsLimit: null,
      newDurationLimitMinutes: null,
      newPromptTokensLimit: null,
      operatorId: '1',
      operatorName: 'E2E Mock',
      operatedAt: '2026-11-24T12:00:00Z'
    });
  }

  /**
   * 工具面清单读面（provider inventory 镜像）：main 与 executor 两行各自派生——增强件挂载态＝
   * 本槽位配置 flag（同源不漂移、两行同名工具独立）；骨架/harness 内建恒挂载。
   */
  function agentToolSlots() {
    return fixtures.skill.AGENT_TOOL_SLOTS.map(block => {
      const cfg = fixtures.skill.AGENT_CONFIGS[block.slot];
      return {
        ...block,
        tools: block.tools.map(tool => ({
          ...tool,
          enabled:
            tool.kind === 'ENHANCEMENT'
              ? tool.name === 'web_search'
                ? cfg.webSearchEnabled
                : cfg.fetchUrlEnabled
              : tool.enabled
        }))
      };
    });
  }

  /* ---- 合同域变异（#87；provider BackofficeContract 六态推进镜像——行·详情双端就地变异，
   * 列表刷新与抽屉回读均拿到新事实；守卫族自然裁决：ORD_021 无边/ORD_024 活跃唯一/ORD_025 无报价/
   * ORD_027 双签门禁/ORD_028 签署位幂等/ORD_031 重录窗口/ORD_022 依据缺失）---- */

  const ordError = (route, status, code, message) =>
    json(route, status, { code, message, data: null, requestId: 'e2e-mock', errors: null });

  /** 合同详情体（detail 三段的 contract 段——七写回执同形：单段合同体非三段）。 */
  function contractOf(id) {
    return fixtures.contract.CONTRACT_DETAILS[id]?.contract ?? null;
  }

  /** 行·详情同步落留痕（unshift 新→旧；操作者 E2E Mock 模拟 X-User 头落痕）。 */
  function pushContractTransition(id, action, from, to, basis) {
    const d = fixtures.contract.CONTRACT_DETAILS[id];
    d.transitions.unshift({
      action,
      actionName: fixtures.contract.CONTRACT_ACTION_NAMES[action],
      fromStatus: from,
      fromStatusName: fixtures.contract.CONTRACT_STATUS_NAMES[from],
      toStatus: to,
      toStatusName: fixtures.contract.CONTRACT_STATUS_NAMES[to],
      basis,
      operatorId: '1',
      operatorName: 'E2E Mock',
      createdAt: fixtures.contract.CONTRACT_ACTION_AT
    });
  }

  /** 状态迁移共肢：行·详情同步改 status/statusName＋落推进类留痕。 */
  function applyContractTransition(id, action, to, basis) {
    const d = fixtures.contract.CONTRACT_DETAILS[id];
    const from = d.contract.status;
    d.contract.status = to;
    d.contract.statusName = fixtures.contract.CONTRACT_STATUS_NAMES[to];
    const row = fixtures.contract.CONTRACT_ROWS.find(r => r.id === id);
    if (row) {
      row.status = to;
      row.statusName = d.contract.statusName;
    }
    pushContractTransition(id, action, from, to, basis);
    return { ...d.contract };
  }

  /** advance：线性单步 1→2→3→4；末边 3→4 双签守卫（ORD_027——可观测门控的兜底竞态靶）。 */
  function applyContractAdvance(id, basis) {
    const c = contractOf(id);
    if (!c) return { error: [404, 5020, '合同不存在（ORD_020）'] };
    if (c.status < 1 || c.status > 3) return { error: [409, 5021, '合同已终态，无推进边（ORD_021）'] };
    if (c.status === 3 && !(c.partyASigned && c.partyBSigned)) {
      return { error: [409, 5027, '双方签署位未均签，不可推进至签署完成（ORD_027）'] };
    }
    return { receipt: applyContractTransition(id, 1, c.status + 1, basis) };
  }

  /** fail：旁落终态 5，仅自 2/3 可达。 */
  function applyContractFail(id, basis) {
    const c = contractOf(id);
    if (!c) return { error: [404, 5020, '合同不存在（ORD_020）'] };
    if (c.status !== 2 && c.status !== 3) return { error: [409, 5021, '当前状态不可旁落失败或过期（ORD_021）'] };
    return { receipt: applyContractTransition(id, 6, 5, basis) };
  }

  /** withdraw/void：守卫同（自任何非终态）、去向同（6），仅留痕 action 分立可审计。 */
  function applyContractSide(id, action, basis) {
    const c = contractOf(id);
    if (!c) return { error: [404, 5020, '合同不存在（ORD_020）'] };
    if (c.status < 1 || c.status > 3) return { error: [409, 5021, '合同已终态，不可再动（ORD_021）'] };
    return { receipt: applyContractTransition(id, action, 6, basis) };
  }

  /** sign：仅签署进行中可落；已落签署位幂等拒（ORD_028——自然裁决，不靠注入）。 */
  function applyContractSign(id, party, basis) {
    const c = contractOf(id);
    if (!c) return { error: [404, 5020, '合同不存在（ORD_020）'] };
    if (c.status !== 3) return { error: [409, 5021, '仅签署进行中可落签署位（ORD_021）'] };
    const signedKey = party === 1 ? 'partyASigned' : 'partyBSigned';
    const atKey = party === 1 ? 'partyASignedAt' : 'partyBSignedAt';
    if (c[signedKey]) return { error: [409, 5028, '该方签署位已落定，幂等拒绝（ORD_028）'] };
    c[signedKey] = true;
    c[atKey] = fixtures.contract.CONTRACT_ACTION_AT;
    pushContractTransition(id, 4, 3, 3, basis);
    return { receipt: { ...c } };
  }

  /**
   * record：仅草稿态（1/2）可达（ORD_031）；四预览字段整组录入＋version+1＋needsUpdate 清零＋
   * 留痕非迁移 from=to（冻结集重取现值 mock 不复算——amount/scope 原样定格）。
   */
  function applyContractRecord(id, command) {
    const c = contractOf(id);
    if (!c) return { error: [404, 5020, '合同不存在（ORD_020）'] };
    if (c.status !== 1 && c.status !== 2) return { error: [409, 5031, '签署进行中起变动走撤回/作废重建（ORD_031）'] };
    c.partyA = command.partyA ?? null;
    c.partyB = command.partyB ?? null;
    c.projectScope = command.projectScope ?? null;
    c.paymentPlan = command.paymentPlan ?? null;
    c.needsUpdate = false;
    c.version += 1;
    const row = fixtures.contract.CONTRACT_ROWS.find(r => r.id === id);
    if (row) row.version = c.version;
    pushContractTransition(id, 5, c.status, c.status, command.basis);
    return { receipt: { ...c } };
  }

  /**
   * 创建/重建：前置门自然裁决——订单不存在（ORD_001）/未报价（ORD_025）/已有活跃合同（ORD_024，
   * 预检语义＝部分唯一索引）；成功＝新号新合同 unshift 清单首＋详情随建（旧合同终态保留不动）。
   */
  function applyContractCreate(orderId) {
    const order = fixtures.order?.ORDER_DETAILS[orderId] ?? fixtures.order?.ORDER_ROWS.find(r => r.id === orderId);
    if (!order) return { error: [404, 5001, '订单不存在（ORD_001）'] };
    if (order.status === 1) return { error: [409, 5025, '尚无报价，先报价再创建合同（ORD_025）'] };
    const active = fixtures.contract.CONTRACT_ROWS.some(r => r.orderId === orderId && r.status >= 1 && r.status <= 3);
    if (active) return { error: [409, 5024, '该订单已有活跃合同（ORD_024）'] };
    const created = { ...fixtures.contract.CREATED_CONTRACT, orderId };
    if (order.amount) created.amount = order.amount;
    created.projectId = order.projectId ?? null;
    created.projectName = order.projectName ?? null;
    fixtures.contract.CONTRACT_ROWS.unshift(created);
    const { projectId, projectName, ...contractRow } = created;
    fixtures.contract.CONTRACT_DETAILS[created.id] = {
      // 详情顶层所属项目两件（经所属订单换算）＋ contract 全字段＝CREATED_DETAIL 预览字段集 + 新行摘要字段
      projectId: projectId ?? null,
      projectName: projectName ?? null,
      contract: { ...fixtures.contract.CREATED_DETAIL.contract, ...contractRow },
      prdSnapshot: fixtures.contract.CREATED_DETAIL.prdSnapshot,
      transitions: []
    };
    return { receipt: { ...fixtures.contract.CONTRACT_DETAILS[created.id].contract } };
  }

  /* ---- 付款核验域变异（#89；provider BackofficePayment 聚合镜像——plan/trails 就地变异，
   * 回读 detail 均拿到新事实；守卫族自然裁决：ORD_036 无计划/ORD_037 节点无/ORD_038 状态守卫/
   * ORD_039 录入无效/ORD_041 核验无效/ORD_042 打回依据/ORD_044 重录窗口/ORD_045 凭证归属；
   * **verify 累计核到账模拟**＝全额判定 provider 侧镜像（settled≥amount 自动转已到账、不足回
   * 待支付不清零；percentage/totalAmount/totalSettled 随行重算）---- */

  /** 计划占比/总额重算（整组替换与录入序派生的展示换算面）。 */
  function recalcPaymentPlan(plan) {
    const total = plan.nodes.reduce((sum, node) => sum + Number(node.amount), 0);
    plan.totalAmount = String(total);
    plan.nodes.forEach(node => {
      node.percentage = total > 0 ? Math.round((Number(node.amount) / total) * 100) : null;
      node.remainingAmount = String(Math.max(0, Number(node.amount) - Number(node.settledAmount)));
    });
    plan.totalSettled = String(plan.nodes.reduce((sum, node) => sum + Number(node.settledAmount), 0));
    return plan;
  }

  /** 留痕行 unshift（新→旧；操作者 E2E Mock 模拟 X-User 头落痕）。 */
  function pushPaymentTrail(detailOfPlan, nodeId, action, from, to, actualAmount, arrivedAt, voucherId, basis) {
    detailOfPlan.trails.unshift({
      id: fixtures.payment.nextTrailId(),
      nodeId,
      action,
      actionName: fixtures.payment.PAYMENT_ACTION_NAMES[action],
      fromStatus: from,
      toStatus: to,
      actualAmount,
      arrivedAt,
      voucherId,
      basis,
      operatorId: '1',
      operatorName: 'E2E Mock',
      createdAt: fixtures.payment.PAYMENT_ACTION_AT
    });
  }

  /** 节点录入（整组替换）：录入无效 ORD_039 自然裁决；重录唯一窗口＝支付活动未开始（任一
   * 节点非待支付/有凭证/有留痕即 409 ORD_044——**可观测推导的 mock 镜像**，注入之外的自然靶）。 */
  function applyPaymentNodes(detailOfPlan, command) {
    const plan = detailOfPlan.plan;
    const started =
      plan.nodes.some(node => node.status !== 1 || node.vouchers.length > 0) || detailOfPlan.trails.length > 0;
    if (started) return { error: [409, 5044, '支付活动已开始，不可重录付款节点（ORD_044）'] };
    const specs = command.nodes ?? [];
    if (
      specs.length === 0 ||
      specs.some(spec => !spec.name || String(spec.name).trim() === '' || !Number.isFinite(spec.amount) || spec.amount <= 0)
    ) {
      return { error: [400, 5039, '节点录入无效：至少一条、名称必填、金额为正（ORD_039）'] };
    }
    plan.nodes = specs.map((spec, i) => ({
      id: fixtures.payment.nextEnteredNodeId(),
      seq: i + 1,
      name: String(spec.name).trim(),
      amount: String(spec.amount),
      percentage: null,
      status: 1,
      statusName: fixtures.payment.PAYMENT_NODE_STATUS_NAMES[1],
      remarkCode: `${plan.contractNo}-K${i + 1}`,
      kickoffGate: Boolean(spec.kickoffGate),
      channelType: 1,
      channelTypeName: '线下转账',
      channelRefNo: null,
      settledAmount: '0',
      remainingAmount: String(spec.amount),
      receivedAt: null,
      vouchers: []
    }));
    return { receipt: { ...recalcPaymentPlan(plan) } };
  }

  /** 到账核验（provider 全额判定镜像）：settled 累积→足额转已到账（receivedAt＝实到时间）/
   *  不足回待支付不清零；渠道流水号落值；留痕 append。守卫：ORD_038/041/045 自然裁决。 */
  function applyPaymentVerify(detailOfPlan, nodeId, command) {
    const plan = detailOfPlan.plan;
    const node = plan.nodes.find(n => n.id === nodeId);
    if (!node) return { error: [404, 5037, '付款节点不存在或不属活跃计划（ORD_037）'] };
    if (node.status !== 4) return { error: [409, 5038, '仅线下转账待核验态可核验（ORD_038）'] };
    if (!Number.isFinite(command.actualAmount) || command.actualAmount <= 0 || !command.arrivedAt) {
      return { error: [400, 5041, '核验录入无效：实到金额须为正、实到时间必填（ORD_041）'] };
    }
    if (command.voucherId && !node.vouchers.some(v => v.id === command.voucherId)) {
      return { error: [404, 5045, '关联凭证不存在或不属该节点（ORD_045）'] };
    }
    const from = node.status;
    const settled = Number(node.settledAmount) + command.actualAmount;
    node.settledAmount = String(settled);
    if (settled >= Number(node.amount)) {
      node.status = 5;
      node.statusName = fixtures.payment.PAYMENT_NODE_STATUS_NAMES[5];
      node.receivedAt = command.arrivedAt;
    } else {
      node.status = 1;
      node.statusName = fixtures.payment.PAYMENT_NODE_STATUS_NAMES[1];
    }
    if (command.channelRefNo) node.channelRefNo = command.channelRefNo;
    pushPaymentTrail(
      detailOfPlan,
      nodeId,
      1,
      from,
      node.status,
      String(command.actualAmount),
      command.arrivedAt,
      command.voucherId ?? null,
      command.basis ?? null
    );
    return { receipt: { ...recalcPaymentPlan(plan) } };
  }

  /** 打回：回待支付、累计不动；依据必填 ORD_042 自然裁决（前端必填先行——此为 wire 诚实兜底）。 */
  function applyPaymentReject(detailOfPlan, nodeId, command) {
    const plan = detailOfPlan.plan;
    const node = plan.nodes.find(n => n.id === nodeId);
    if (!node) return { error: [404, 5037, '付款节点不存在或不属活跃计划（ORD_037）'] };
    if (node.status !== 4) return { error: [409, 5038, '仅线下转账待核验态可打回（ORD_038）'] };
    if (!command.basis || String(command.basis).trim() === '') {
      return { error: [400, 5042, '打回依据必填（ORD_042）'] };
    }
    const from = node.status;
    node.status = 1;
    node.statusName = fixtures.payment.PAYMENT_NODE_STATUS_NAMES[1];
    pushPaymentTrail(detailOfPlan, nodeId, 2, from, node.status, null, null, command.voucherId ?? null, String(command.basis).trim());
    return { receipt: { ...recalcPaymentPlan(plan) } };
  }

  /* ---- 供应商账号域变异（#88；provider 供应商账号聚合镜像——行·留痕双端就地变异，apiKey 即入即掩
   * （铁律：明文只经写命令入、掩码出，fixture 永不存明文）；值面无动＝幂等回执零写入零落痕；
   * 删除痕 new 全 null、留痕 append-only 跨行存活（行删留痕仍可读）。配置入库挂 CONFIG_ROWS＋
   * 对照目录 trackedConfigKeys 双端同步（再拉目录即见新配置）---- */

  const prj = (status, code, message) => [status, code, message];
  /** 归一供应商受控值正则（小写字母/数字/连字符 1-50 位，字母数字起止——非法 400 PRJ_087＝4087）。 */
  const VENDOR_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/;

  /** 供应商账号留痕 unshift（12 件，时间倒序最近先；操作者 E2E Mock 模拟 X-User 头落痕）。 */
  function pushProviderAccountTrace(providerKey, oldPart, newPart) {
    (fixtures.providerAccount.PROVIDER_ACCOUNT_TRACES[providerKey] ??= []).unshift({
      id: `7402250000000002${String(fixtures.providerAccount.PROVIDER_ACCOUNT_TRACES[providerKey]?.length ?? 0).padStart(3, '0')}`,
      oldVendor: null,
      oldBaseUrl: null,
      oldApiKeyMasked: null,
      oldEnabled: null,
      newVendor: null,
      newBaseUrl: null,
      newApiKeyMasked: null,
      newEnabled: null,
      ...oldPart,
      ...newPart,
      ...fixtures.providerAccount.PROVIDER_ACCOUNT_WRITE_OPERATOR,
      operatedAt: fixtures.providerAccount.PROVIDER_ACCOUNT_WRITE_AT
    });
  }

  /** 余额设置留痕 unshift（#124：int64 JSON number id、kind 1=收件邮箱 2=阈值、kindName 直读）。 */
  function pushBalanceAlertTrace(kind, kindName, providerKey, oldValue, newValue) {
    const traces = fixtures.providerAccount.BALANCE_ALERT_TRACES;
    const nextId = traces.reduce((max, t) => Math.max(max, Number(t.id) || 0), 0) + 1;
    traces.unshift({
      id: nextId,
      kind,
      kindName,
      providerKey,
      oldValue,
      newValue,
      ...fixtures.providerAccount.PROVIDER_ACCOUNT_WRITE_OPERATOR,
      createdAt: fixtures.providerAccount.PROVIDER_ACCOUNT_WRITE_AT
    });
  }

  /** 创建：键唯一（PRJ_067）、baseUrl 必填（PRJ_069）、vendor 受控值（PRJ_087，缺省＝providerKey 同值）——apiKey 即入即掩；创建即落痕（old 全 null）。 */
  function applyProviderAccountCreate(command) {
    if (fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.some(r => r.providerKey === command.providerKey)) {
      return { error: prj(409, 4067, '供应商账号键已存在（PRJ_067）') };
    }
    if (!command.baseUrl || String(command.baseUrl).trim() === '') {
      return { error: prj(400, 4069, 'baseUrl 不能为空（PRJ_069）') };
    }
    const vendorRaw = String(command.vendor ?? '').trim();
    const vendor = vendorRaw === '' ? command.providerKey : vendorRaw;
    if (!VENDOR_PATTERN.test(vendor)) {
      return { error: prj(400, 4087, '归一供应商格式非法，须为 1-50 位小写字母/数字/连字符（PRJ_087）') };
    }
    const apiKey = String(command.apiKey ?? '').trim();
    const apiKeyMasked = apiKey === '' ? null : fixtures.providerAccount.maskApiKey(apiKey);
    const row = {
      providerKey: command.providerKey,
      vendor,
      baseUrl: String(command.baseUrl).trim(),
      apiKeyMasked,
      enabled: command.enabled ?? true,
      ...fixtures.providerAccount.PROVIDER_ACCOUNT_WRITE_OPERATOR,
      updatedAt: fixtures.providerAccount.PROVIDER_ACCOUNT_WRITE_AT,
      balanceQueryable: apiKeyMasked !== null,
      balanceThreshold: 100,
      balanceAmount: null,
      balanceCurrency: null,
      balanceAvailable: null,
      balanceLow: false,
      balanceRed: false,
      balanceCheckedAt: null
    };
    fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.push(row);
    fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.sort((a, b) => a.providerKey.localeCompare(b.providerKey));
    pushProviderAccountTrace(row.providerKey, {}, {
      newVendor: row.vendor,
      newBaseUrl: row.baseUrl,
      newApiKeyMasked: row.apiKeyMasked,
      newEnabled: row.enabled
    });
    return { receipt: { ...row } };
  }

  /**
   * 更新（PUT 全量语义＋缺省肢保持特例）：baseUrl 终态替换；vendor null/空白＝保持现值（非法 400
   * PRJ_087）；apiKey null/空白/等于现值掩码形＝保持现值（round-trip 安全），携全量新值才换（即入即掩）；
   * enabled null＝保持、显式才翻转；四肢全无动＝幂等回执零落痕。
   */
  function applyProviderAccountUpdate(row, command) {
    if (!command.baseUrl || String(command.baseUrl).trim() === '') {
      return { error: prj(400, 4069, 'baseUrl 不能为空（PRJ_069）') };
    }
    const vendorRaw = String(command.vendor ?? '').trim();
    if (vendorRaw !== '' && !VENDOR_PATTERN.test(vendorRaw)) {
      return { error: prj(400, 4087, '归一供应商格式非法，须为 1-50 位小写字母/数字/连字符（PRJ_087）') };
    }
    const apiKeyRaw = String(command.apiKey ?? '').trim();
    const oldFacets = { vendor: row.vendor, baseUrl: row.baseUrl, apiKeyMasked: row.apiKeyMasked, enabled: row.enabled };
    const next = {
      vendor: vendorRaw === '' ? row.vendor : vendorRaw,
      baseUrl: String(command.baseUrl).trim(),
      apiKeyMasked:
        apiKeyRaw === '' || apiKeyRaw === row.apiKeyMasked ? row.apiKeyMasked : fixtures.providerAccount.maskApiKey(apiKeyRaw),
      enabled: command.enabled == null ? row.enabled : command.enabled
    };
    if (JSON.stringify(oldFacets) !== JSON.stringify(next)) {
      Object.assign(row, next, fixtures.providerAccount.PROVIDER_ACCOUNT_WRITE_OPERATOR, { updatedAt: fixtures.providerAccount.PROVIDER_ACCOUNT_WRITE_AT });
      pushProviderAccountTrace(
        row.providerKey,
        {
          oldVendor: oldFacets.vendor,
          oldBaseUrl: oldFacets.baseUrl,
          oldApiKeyMasked: oldFacets.apiKeyMasked,
          oldEnabled: oldFacets.enabled
        },
        {
          newVendor: next.vendor,
          newBaseUrl: next.baseUrl,
          newApiKeyMasked: next.apiKeyMasked,
          newEnabled: next.enabled
        }
      );
    }
    return { receipt: { ...row } };
  }

  /** 删除：仍被模型配置或候选行引用即拒（PRJ_072——CONFIG_ROWS 自然裁决）；删成落删除痕（new 全 null、留痕跨行存活）。 */
  function applyProviderAccountDelete(row) {
    if (fixtures.providerAccount.CONFIG_ROWS.some(t => t.providerKey === row.providerKey)) {
      return { error: prj(409, 4072, '该供应商账号仍被模型配置或候选行引用，先删除或改挂其下配置（PRJ_072）') };
    }
    const receipt = { ...row };
    const idx = fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.indexOf(row);
    if (idx >= 0) fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.splice(idx, 1);
    pushProviderAccountTrace(
      row.providerKey,
      { oldVendor: row.vendor, oldBaseUrl: row.baseUrl, oldApiKeyMasked: row.apiKeyMasked, oldEnabled: row.enabled },
      {}
    );
    return { receipt };
  }

  /* ---- 模型配置域变异（#111——#554 改名替换档位域；与供应商账号页共用 POST 创建写口——目标行集
   * 按测试域选择：供应商页＝providerAccount.CONFIG_ROWS（对照目录同步），配置页＝modelConfig.CONFIG_ROWS
   * （页面回读）；配置留痕 unshift 时间倒序，append-only 跨行存活；六件对含深度思考开关与输入模态）---- */

  const configStore = fixtures.modelConfig ?? fixtures.providerAccount;
  const configWriteOperator = fixtures.modelConfig?.CONFIG_WRITE_OPERATOR ?? fixtures.providerAccount?.PROVIDER_ACCOUNT_WRITE_OPERATOR;
  const configWriteAt = fixtures.modelConfig?.CONFIG_WRITE_AT ?? fixtures.providerAccount?.PROVIDER_ACCOUNT_WRITE_AT;

  /** 配置留痕 unshift（操作者 E2E Mock 模拟 X-User 头；创建 old 六件全 null、删除 new 六件全 null）。 */
  function pushConfigTrace(configKey, oldPart, newPart) {
    if (!fixtures.modelConfig) return;
    const traces = (fixtures.modelConfig.CONFIG_TRACES[configKey] ??= []);
    traces.unshift({
      id: `7402260000000002${String(traces.length).padStart(3, '0')}`,
      oldProviderKey: null,
      oldModelName: null,
      oldDisplayName: null,
      oldEnabled: null,
      oldThinkingEnabled: null,
      oldInputModalities: null,
      newProviderKey: null,
      newModelName: null,
      newDisplayName: null,
      newEnabled: null,
      newThinkingEnabled: null,
      newInputModalities: null,
      ...oldPart,
      ...newPart,
      ...configWriteOperator,
      operatedAt: configWriteAt
    });
  }

  /** 创建：撞名 PRJ_068 / 供应商账号不存在 PRJ_071 / 模型名缺失 PRJ_070；创建即落痕、清单按键序。 */
  function applyConfigCreate(command) {
    if (configStore.CONFIG_ROWS.some(t => t.configKey === command.configKey)) {
      return { error: prj(409, 4068, '配置语义键已存在（PRJ_068）') };
    }
    if (!fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.some(r => r.providerKey === command.providerKey)) {
      return { error: prj(400, 4071, '所属供应商账号不存在，先建供应商账号再挂配置（PRJ_071）') };
    }
    if (!command.modelName || String(command.modelName).trim() === '') {
      return { error: prj(400, 4070, '实际模型名不能为空（PRJ_070）') };
    }
    const row = {
      configKey: command.configKey,
      providerKey: command.providerKey,
      modelName: String(command.modelName).trim(),
      displayName: command.displayName ?? null,
      enabled: command.enabled ?? true,
      thinkingEnabled: command.thinkingEnabled ?? false,
      inputModalities: Array.isArray(command.inputModalities) ? [...command.inputModalities] : [],
      ...configWriteOperator,
      updatedAt: configWriteAt
    };
    configStore.CONFIG_ROWS.push(row);
    configStore.CONFIG_ROWS.sort((a, b) => a.configKey.localeCompare(b.configKey));
    pushConfigTrace(row.configKey, {}, {
      newProviderKey: row.providerKey,
      newModelName: row.modelName,
      newDisplayName: row.displayName,
      newEnabled: row.enabled,
      newThinkingEnabled: row.thinkingEnabled,
      newInputModalities: [...row.inputModalities]
    });
    // 对照目录同步（trackedConfigKeys 单一事实源对齐——再拉目录即见新配置）
    const entry = fixtures.providerAccount.REMOTE_CATALOGS[row.providerKey]?.remoteModels.find(m => m.modelId === row.modelName);
    if (entry && !entry.trackedConfigKeys.includes(row.configKey)) entry.trackedConfigKeys.push(row.configKey);
    return { receipt: { ...row } };
  }

  /**
   * 更新：providerKey/modelName/displayName 终态替换（displayName 空＝清空）；enabled/thinkingEnabled
   * 缺省保持；inputModalities 语义＝null/缺省保持现值、显式 [] 清空（两态可区分不归一）；
   * 无动幂等零落痕。
   */
  function applyConfigUpdate(row, command) {
    if (!fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.some(r => r.providerKey === command.providerKey)) {
      return { error: prj(400, 4071, '所属供应商账号不存在，先建供应商账号再挂配置（PRJ_071）') };
    }
    if (!command.modelName || String(command.modelName).trim() === '') {
      return { error: prj(400, 4070, '实际模型名不能为空（PRJ_070）') };
    }
    const oldFacets = {
      providerKey: row.providerKey,
      modelName: row.modelName,
      displayName: row.displayName,
      enabled: row.enabled,
      thinkingEnabled: row.thinkingEnabled,
      inputModalities: [...(row.inputModalities ?? [])]
    };
    const displayName = String(command.displayName ?? '').trim();
    const next = {
      providerKey: command.providerKey,
      modelName: String(command.modelName).trim(),
      displayName: displayName === '' ? null : displayName,
      enabled: command.enabled == null ? row.enabled : command.enabled,
      thinkingEnabled: command.thinkingEnabled == null ? row.thinkingEnabled : command.thinkingEnabled,
      inputModalities: Array.isArray(command.inputModalities) ? [...command.inputModalities] : [...(row.inputModalities ?? [])]
    };
    if (JSON.stringify(oldFacets) !== JSON.stringify(next)) {
      Object.assign(row, next, configWriteOperator, { updatedAt: configWriteAt });
      pushConfigTrace(
        row.configKey,
        {
          oldProviderKey: oldFacets.providerKey,
          oldModelName: oldFacets.modelName,
          oldDisplayName: oldFacets.displayName,
          oldEnabled: oldFacets.enabled,
          oldThinkingEnabled: oldFacets.thinkingEnabled,
          oldInputModalities: [...oldFacets.inputModalities]
        },
        {
          newProviderKey: next.providerKey,
          newModelName: next.modelName,
          newDisplayName: next.displayName,
          newEnabled: next.enabled,
          newThinkingEnabled: next.thinkingEnabled,
          newInputModalities: [...next.inputModalities]
        }
      );
    }
    return { receipt: { ...row } };
  }

  /** 删除：被绑定引用 409 PRJ_073；删成落删除痕（new 全 null）、留痕跨行存活。 */
  function applyConfigDelete(row) {
    if (fixtures.modelConfig.BOUND_CONFIG_KEYS.includes(row.configKey)) {
      return { error: prj(409, 4073, '配置仍被智能体配置绑定，先改绑或清空绑定（PRJ_073）') };
    }
    const idx = configStore.CONFIG_ROWS.indexOf(row);
    if (idx >= 0) configStore.CONFIG_ROWS.splice(idx, 1);
    pushConfigTrace(row.configKey, {
      oldProviderKey: row.providerKey,
      oldModelName: row.modelName,
      oldDisplayName: row.displayName,
      oldEnabled: row.enabled,
      oldThinkingEnabled: row.thinkingEnabled,
      oldInputModalities: [...(row.inputModalities ?? [])]
    }, {});
    return { receipt: null };
  }

  /* ---- 候选队列变异（#111／BFF #139——模型配置子资源；身份＝供应商账号×实际模型名队列内唯一；
   * priority 升序＝队列序、增缺省队尾/改缺省原地；最后一个候选不可删 PRJ_092；
   * 增/改/删回执同形＝整队列；编排留痕身份轴快照 unshift 时间倒序）---- */

  /** 编排留痕 unshift（新增痕 old 四件全 null、删除痕 new 四件全 null）。 */
  function pushCandidateTrace(configKey, oldPart, newPart) {
    if (!fixtures.modelConfig) return;
    const traces = (fixtures.modelConfig.CANDIDATE_TRACES[configKey] ??= []);
    traces.unshift({
      id: `7402270000000003${String(traces.length).padStart(3, '0')}`,
      oldPriority: null,
      oldProviderKey: null,
      oldModelName: null,
      oldEnabled: null,
      newPriority: null,
      newProviderKey: null,
      newModelName: null,
      newEnabled: null,
      ...oldPart,
      ...newPart,
      ...configWriteOperator,
      operatedAt: configWriteAt
    });
  }

  const candidateQueue = configKey => (fixtures.modelConfig.CANDIDATE_QUEUES[configKey] ??= []);

  /** 队列压实（priority 密集无空洞——删/移后顺移补位）。 */
  function compactCandidateQueue(queue) {
    queue.sort((a, b) => a.priority - b.priority);
    queue.forEach((row, i) => {
      row.priority = i + 1;
    });
  }

  const candidateFacets = row => ({ priority: row.priority, providerKey: row.providerKey, modelName: row.modelName, enabled: row.enabled });
  const candidateOldPart = f => ({ oldPriority: f.priority, oldProviderKey: f.providerKey, oldModelName: f.modelName, oldEnabled: f.enabled });
  const candidateNewPart = f => ({ newPriority: f.priority, newProviderKey: f.providerKey, newModelName: f.modelName, newEnabled: f.enabled });

  /** 增：必填 PRJ_088 / 供应商账号不存在 PRJ_071 / 身份撞队 PRJ_091 / 插位越界 PRJ_090；缺省＝追加队尾；回执＝整队列。 */
  function applyCandidateCreate(configKey, command) {
    if (!command.providerKey || String(command.providerKey).trim() === '' || !command.modelName || String(command.modelName).trim() === '') {
      return { error: prj(400, 4088, '候选供应商账号与实际模型名必填（PRJ_088）') };
    }
    if (!fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.some(r => r.providerKey === command.providerKey)) {
      return { error: prj(400, 4071, '候选供应商账号不存在，先建供应商账号行（PRJ_071）') };
    }
    const queue = candidateQueue(configKey);
    const providerKey = String(command.providerKey).trim();
    const modelName = String(command.modelName).trim();
    if (queue.some(r => r.providerKey === providerKey && r.modelName === modelName)) {
      return { error: prj(409, 4091, '候选身份（供应商账号×实际模型名）队列内已存在（PRJ_091）') };
    }
    const priority = command.priority ?? queue.length + 1;
    if (!Number.isInteger(priority) || priority < 1 || priority > queue.length + 1) {
      return { error: prj(400, 4090, '队列序越界——须为 1..队尾+1（PRJ_090）') };
    }
    queue.forEach(r => {
      if (r.priority >= priority) r.priority += 1;
    });
    const row = { priority, providerKey, modelName, enabled: command.enabled ?? true, ...configWriteOperator, updatedAt: configWriteAt };
    queue.push(row);
    compactCandidateQueue(queue);
    pushCandidateTrace(configKey, {}, candidateNewPart(row));
    return { receipt: queue.map(r => ({ ...r })).sort((a, b) => a.priority - b.priority) };
  }

  /** 改：寻址＝队列序（无行 PRJ_089）；四肢缺省＝保持/原地；换指向撞身份 PRJ_091；移动越界 PRJ_090；回执＝整队列。 */
  function applyCandidateUpdate(configKey, priority, command) {
    const queue = candidateQueue(configKey);
    const row = queue.find(r => r.priority === priority);
    if (!row) return { error: prj(404, 4089, '该队列序无候选行（PRJ_089）') };
    const nextProviderKey = command.providerKey == null ? row.providerKey : String(command.providerKey).trim();
    const nextModelName = command.modelName == null ? row.modelName : String(command.modelName).trim();
    if (nextProviderKey !== row.providerKey && !fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.some(r => r.providerKey === nextProviderKey)) {
      return { error: prj(400, 4071, '候选供应商账号不存在，先建供应商账号行（PRJ_071）') };
    }
    if (queue.some(r => r !== row && r.providerKey === nextProviderKey && r.modelName === nextModelName)) {
      return { error: prj(409, 4091, '候选身份（供应商账号×实际模型名）队列内已存在（PRJ_091）') };
    }
    const target = command.priority ?? priority;
    if (!Number.isInteger(target) || target < 1 || target > queue.length) {
      return { error: prj(400, 4090, '移动目标队列序越界（PRJ_090）') };
    }
    const oldFacets = candidateFacets(row);
    const identityChanged = nextProviderKey !== row.providerKey || nextModelName !== row.modelName;
    row.providerKey = nextProviderKey;
    row.modelName = nextModelName;
    row.enabled = command.enabled == null ? row.enabled : command.enabled;
    Object.assign(row, configWriteOperator, { updatedAt: configWriteAt });
    if (target !== priority) {
      // 区间候选顺移补位（排序即此）
      queue.forEach(r => {
        if (r === row) return;
        if (target < priority && r.priority >= target && r.priority < priority) r.priority += 1;
        if (target > priority && r.priority <= target && r.priority > priority) r.priority -= 1;
      });
      row.priority = target;
    }
    compactCandidateQueue(queue);
    if (identityChanged) {
      // 换指向即换身份：旧身份删除痕＋新身份新增痕两痕成对
      pushCandidateTrace(configKey, candidateOldPart(oldFacets), {});
      pushCandidateTrace(configKey, {}, candidateNewPart(row));
    } else if (JSON.stringify(oldFacets) !== JSON.stringify(candidateFacets(row))) {
      pushCandidateTrace(configKey, candidateOldPart(oldFacets), candidateNewPart(row));
    }
    return { receipt: queue.map(r => ({ ...r })).sort((a, b) => a.priority - b.priority) };
  }

  /** 删：无行 PRJ_089；最后一个候选不可删 PRJ_092；后续候选顺移补位；回执＝整队列。 */
  function applyCandidateDelete(configKey, priority) {
    const queue = candidateQueue(configKey);
    const row = queue.find(r => r.priority === priority);
    if (!row) return { error: prj(404, 4089, '该队列序无候选行（PRJ_089）') };
    if (queue.length === 1) {
      return { error: prj(409, 4092, '最后一个候选不可删——整队下线走配置停用（PRJ_092）') };
    }
    queue.splice(queue.indexOf(row), 1);
    compactCandidateQueue(queue);
    pushCandidateTrace(configKey, candidateOldPart(candidateFacets(row)), {});
    return { receipt: queue.map(r => ({ ...r })).sort((a, b) => a.priority - b.priority) };
  }

  /* ---- 能力配置域变异（#125——BFF #149 镜像 aiplatform #708；两固定能力键 web_search/web_fetch；
   * 候选身份＝供应商账号 providerKey 队列内唯一 PRJ_099；priority 升序、增缺省追加队尾/显式插位；
   * 改缺省保持现值、priority 显式值移动（区间顺移）；删允许删空；增/改/删回执同形＝整队列；
   * 候选 vendor/baseUrl/apiKeyMasked 从供应商账号行快照派生（apiKey 恒掩码、零明文）---- */

  const capabilityStore = () => fixtures.capabilityConfig;
  const findCapability = key => capabilityStore().CAPABILITY_CONFIGS.find(c => c.capabilityKey === key);
  const capabilitySort = queue => queue.sort((a, b) => a.priority - b.priority);
  const capabilitySnapshot = queue => {
    capabilitySort(queue);
    return queue.map(r => ({ ...r }));
  };
  const capabilityFacets = row => ({ priority: row.priority, providerKey: row.providerKey, enabled: row.enabled });
  const capabilityOldPart = f => ({ oldPriority: f.priority, oldProviderKey: f.providerKey, oldEnabled: f.enabled });
  const capabilityNewPart = f => ({ newPriority: f.priority, newProviderKey: f.providerKey, newEnabled: f.enabled });
  const findCapabilityAccount = key => fixtures.providerAccount?.PROVIDER_ACCOUNT_ROWS.find(r => r.providerKey === key);
  const capabilityProviderExists = key => !fixtures.providerAccount || Boolean(findCapabilityAccount(key));
  const capabilityAccountFields = (providerKey, fallback = {}) => {
    const account = findCapabilityAccount(providerKey);
    if (!account) {
      return {
        vendor: fallback.vendor ?? providerKey,
        baseUrl: fallback.baseUrl ?? '',
        apiKeyMasked: fallback.apiKeyMasked ?? null
      };
    }
    return { vendor: account.vendor, baseUrl: account.baseUrl, apiKeyMasked: account.apiKeyMasked };
  };

  /** 编排留痕 unshift（新增痕 old 三件全 null、删除痕 new 三件全 null；时间倒序）。 */
  function pushCapabilityTrace(capabilityKey, oldPart, newPart) {
    const traces = (capabilityStore().CAPABILITY_TRACES[capabilityKey] ??= []);
    traces.unshift({
      id: `7402280000000009${String(traces.length).padStart(2, '0')}`,
      oldPriority: null,
      oldProviderKey: null,
      oldEnabled: null,
      newPriority: null,
      newProviderKey: null,
      newEnabled: null,
      ...oldPart,
      ...newPart,
      ...capabilityStore().CAPABILITY_WRITE_OPERATOR,
      operatedAt: capabilityStore().CAPABILITY_WRITE_AT
    });
  }

  /** 增：能力键 PRJ_095／缺 providerKey PRJ_096／账号不存在 PRJ_071／重复 PRJ_099／越界 PRJ_098；
   * 缺省 priority＝追加队尾、enabled 缺省 true；回执＝整队列。 */
  function applyCapabilityCreate(capabilityKey, command) {
    const cap = findCapability(capabilityKey);
    if (!cap) return { error: prj(404, 4095, '能力配置不存在（PRJ_095）') };
    const providerKey = String(command.providerKey ?? '').trim();
    if (!providerKey) return { error: prj(400, 4096, '候选供应商账号键必填（PRJ_096）') };
    if (!capabilityProviderExists(providerKey)) {
      return { error: prj(400, 4071, '候选供应商账号不存在，先建供应商账号行（PRJ_071）') };
    }
    const queue = cap.candidates;
    if (queue.some(r => r.providerKey === providerKey)) {
      return { error: prj(409, 4099, '同一能力队列内候选供应商账号不可重复（PRJ_099）') };
    }
    const priority = command.priority ?? queue.length + 1;
    if (!Number.isInteger(priority) || priority < 1 || priority > queue.length + 1) {
      return { error: prj(400, 4098, '队列序越界——须为 1..队尾+1（PRJ_098）') };
    }
    queue.forEach(r => {
      if (r.priority >= priority) r.priority += 1;
    });
    const row = {
      priority,
      providerKey,
      ...capabilityAccountFields(providerKey),
      enabled: command.enabled == null ? true : Boolean(command.enabled),
      ...capabilityStore().CAPABILITY_WRITE_OPERATOR,
      updatedAt: capabilityStore().CAPABILITY_WRITE_AT
    };
    queue.push(row);
    capabilitySort(queue);
    pushCapabilityTrace(capabilityKey, {}, capabilityNewPart(row));
    return { receipt: capabilitySnapshot(queue) };
  }

  /** 改：能力键 PRJ_095／队列序无行 PRJ_097／换账号不存在 PRJ_071／重复 PRJ_099／移动越界 PRJ_098；
   * 三肢缺省保持现值/原地；同值幂等零写入零留痕；回执＝整队列。 */
  function applyCapabilityUpdate(capabilityKey, priority, command) {
    const cap = findCapability(capabilityKey);
    if (!cap) return { error: prj(404, 4095, '能力配置不存在（PRJ_095）') };
    const queue = cap.candidates;
    const row = queue.find(r => r.priority === priority);
    if (!row) return { error: prj(404, 4097, '该队列序无候选（PRJ_097）') };
    const oldFacets = capabilityFacets(row);
    let nextProviderKey = row.providerKey;
    if (command.providerKey !== null && command.providerKey !== undefined) {
      nextProviderKey = String(command.providerKey).trim();
      if (!nextProviderKey) return { error: prj(400, 4096, '候选供应商账号键必填（PRJ_096）') };
    }
    const providerChanged = nextProviderKey !== row.providerKey;
    if (providerChanged) {
      if (!capabilityProviderExists(nextProviderKey)) {
        return { error: prj(400, 4071, '候选供应商账号不存在，先建供应商账号行（PRJ_071）') };
      }
      if (queue.some(r => r !== row && r.providerKey === nextProviderKey)) {
        return { error: prj(409, 4099, '同一能力队列内候选供应商账号不可重复（PRJ_099）') };
      }
    }
    const nextEnabled = command.enabled == null ? row.enabled : Boolean(command.enabled);
    const target = command.priority == null ? priority : command.priority;
    if (!Number.isInteger(target) || target < 1 || target > queue.length) {
      return { error: prj(400, 4098, '移动目标队列序越界（PRJ_098）') };
    }
    const nextFacets = { priority: target, providerKey: nextProviderKey, enabled: nextEnabled };
    if (JSON.stringify(oldFacets) === JSON.stringify(nextFacets)) {
      return { receipt: capabilitySnapshot(queue) };
    }
    row.providerKey = nextProviderKey;
    if (providerChanged) Object.assign(row, capabilityAccountFields(nextProviderKey, row));
    row.enabled = nextEnabled;
    Object.assign(row, capabilityStore().CAPABILITY_WRITE_OPERATOR, { updatedAt: capabilityStore().CAPABILITY_WRITE_AT });
    if (target !== priority) {
      queue.forEach(r => {
        if (r === row) return;
        if (target < priority && r.priority >= target && r.priority < priority) r.priority += 1;
        if (target > priority && r.priority <= target && r.priority > priority) r.priority -= 1;
      });
      row.priority = target;
    }
    capabilitySort(queue);
    pushCapabilityTrace(capabilityKey, capabilityOldPart(oldFacets), capabilityNewPart(nextFacets));
    return { receipt: capabilitySnapshot(queue) };
  }

  /** 删：能力键 PRJ_095／队列序无行 PRJ_097；后续候选顺移补位；允许删空；回执＝整队列。 */
  function applyCapabilityDelete(capabilityKey, priority) {
    const cap = findCapability(capabilityKey);
    if (!cap) return { error: prj(404, 4095, '能力配置不存在（PRJ_095）') };
    const queue = cap.candidates;
    const row = queue.find(r => r.priority === priority);
    if (!row) return { error: prj(404, 4097, '该队列序无候选（PRJ_097）') };
    const oldFacets = capabilityFacets(row);
    queue.splice(queue.indexOf(row), 1);
    queue.forEach((r, i) => {
      r.priority = i + 1;
    });
    capabilitySort(queue);
    pushCapabilityTrace(capabilityKey, capabilityOldPart(oldFacets), {});
    return { receipt: capabilitySnapshot(queue) };
  }

  await page.route('**/proxy-default/**', async route => {
    const url = new URL(route.request().url());
    const path = url.pathname.replace('/proxy-default', '');
    const method = route.request().method();
    calls.push({
      method,
      path,
      query: url.search,
      body: route.request().postData(),
      headers: route.request().headers()
    });

    // ---- 认证 ----
    if (path === '/auth/login' && method === 'POST') {
      return json(route, 200, {
        code: 200,
        message: 'ok',
        data: { token: 'e2e-mock-token', loginId: '1', expireTime: Date.now() + 86_400_000 },
        requestId: 'e2e-mock',
        errors: null
      });
    }
    if (path === '/auth/current' && method === 'GET') {
      return json(route, 200, {
        code: 200,
        message: 'ok',
        data: {
          user: { id: '1', username: 'admin', nickname: 'E2E Mock', email: null, phone: null, avatar: null },
          roleCodes: fixtures.authOverride?.roleCodes ?? ['SUPER_ADMIN'],
          permissions: fixtures.authOverride?.permissions ?? [
            { code: 'admin:aiplatform:agent-config:read', name: 'AI 平台 / 智能体配置查看' },
            { code: 'admin:aiplatform:agent-config:write', name: 'AI 平台 / 智能体配置维护' },
            { code: 'admin:aiplatform:billing:adjust', name: 'AI 平台 / 余额调整' },
            { code: 'admin:aiplatform:billing:deduction-source', name: 'AI 平台 / 扣减源调整' },
            { code: 'admin:aiplatform:billing:grant', name: 'AI 平台 / 账户赠送' },
            { code: 'admin:aiplatform:billing:manual-topup', name: 'AI 平台 / 手动充值录入' },
            { code: 'admin:aiplatform:billing:param', name: 'AI 平台 / 计费运营参数调整' },
            { code: 'admin:aiplatform:billing:read', name: 'AI 平台 / 余额与流水查看' },
            { code: 'admin:aiplatform:capability-config:read', name: 'AI 平台 / 能力配置查看' },
            { code: 'admin:aiplatform:capability-config:write', name: 'AI 平台 / 能力配置维护' },
            { code: 'admin:aiplatform:contract:read', name: 'AI 平台 / 合同查看' },
            { code: 'admin:aiplatform:contract:void', name: 'AI 平台 / 合同作废' },
            { code: 'admin:aiplatform:contract:withdraw', name: 'AI 平台 / 合同撤回' },
            { code: 'admin:aiplatform:contract:write', name: 'AI 平台 / 合同维护' },
            { code: 'admin:aiplatform:cost:read', name: 'AI 平台 / 成本查看' },
            { code: 'admin:aiplatform:knowledge:read', name: 'AI 平台 / 知识观测查看' },
            { code: 'admin:aiplatform:material:read', name: 'AI 平台 / 知识素材查看' },
            { code: 'admin:aiplatform:material:write', name: 'AI 平台 / 知识素材维护' },
            { code: 'admin:aiplatform:model-config:read', name: 'AI 平台 / 模型配置查看' },
            { code: 'admin:aiplatform:model-config:write', name: 'AI 平台 / 模型配置维护' },
            { code: 'admin:aiplatform:order:read', name: 'AI 平台 / 订单查看' },
            { code: 'admin:aiplatform:order:write', name: 'AI 平台 / 订单维护' },
            { code: 'admin:aiplatform:payment:read', name: 'AI 平台 / 付款核验查看' },
            { code: 'admin:aiplatform:payment:verify', name: 'AI 平台 / 付款到账核验' },
            { code: 'admin:aiplatform:payment:write', name: 'AI 平台 / 付款核验维护' },
            { code: 'admin:aiplatform:price-entry:read', name: 'AI 平台 / 单价表查看' },
            { code: 'admin:aiplatform:price-entry:write', name: 'AI 平台 / 单价表维护' },
            { code: 'admin:aiplatform:production:read', name: 'AI 平台 / 生产承接查看' },
            { code: 'admin:aiplatform:production:write', name: 'AI 平台 / 生产承接维护' },
            { code: 'admin:aiplatform:project:read', name: 'AI 平台 / 项目查看' },
            { code: 'admin:aiplatform:project:reclaim', name: 'AI 平台 / 项目回收' },
            { code: 'admin:aiplatform:project:write', name: 'AI 平台 / 项目维护' },
            { code: 'admin:aiplatform:provider-account:read', name: 'AI 平台 / 供应商账号查看' },
            { code: 'admin:aiplatform:provider-account:write', name: 'AI 平台 / 供应商账号维护' },
            { code: 'admin:aiplatform:resource:read', name: 'AI 平台 / 资源大盘查看' },
            { code: 'admin:aiplatform:resource:sweep', name: 'AI 平台 / 资源清扫' },
            { code: 'admin:aiplatform:run-records:read', name: 'AI 平台 / 生成过程统计查看' },
            { code: 'admin:aiplatform:safety-record:read', name: 'AI 平台 / 审核记录计数查看' },
            { code: 'admin:aiplatform:sediment-draft:read', name: 'AI 平台 / 数据标注查看' },
            { code: 'admin:aiplatform:sediment-draft:write', name: 'AI 平台 / 数据标注维护' },
            { code: 'admin:aiplatform:skill:read', name: 'AI 平台 / 技能管理查看' },
            { code: 'admin:aiplatform:skill:write', name: 'AI 平台 / 技能管理维护' },
            { code: 'admin:aiplatform:user:read', name: 'AI 平台 / 平台用户查看' },
            { code: 'admin:aiplatform:workspace:read', name: 'AI 平台 / 沙箱查看' },
            { code: 'admin:aiplatform:workspace:reclaim', name: 'AI 平台 / 沙箱回收' },
            { code: 'admin:aiplatform:workspace:write', name: 'AI 平台 / 沙箱维护' }
          ],
          menus: []
        },
        requestId: 'e2e-mock',
        errors: null
      });
    }
    // ---- 动态菜单（#134 工作台叶 sort 1 为第一个可见叶，home=null 兜底落工作台；#135 AI 平台五分组目录树） ----
    if (path === '/menus/my' && method === 'GET') {
      return json(route, 200, {
        code: 200,
        message: 'ok',
        data: {
          home: null,
          menus: [
            {
              // #134 工作台叶：id 50，routeName workbench，不挂权限码，sort 1
              id: '50',
              menuName: '工作台',
              routeName: 'workbench',
              routePath: '/workbench',
              component: 'layout.base$view.workbench',
              icon: 'mdi:monitor-dashboard',
              iconType: 1,
              i18nKey: 'route.workbench',
              parentId: null,
              sortOrder: 1,
              menuType: 2,
              status: 1
            },
            {
              // #135 分组树：AI 平台下 5 个二级目录（370–374）+ 既有叶与真实 /menus/my 逐字段对齐；
              // #136 退役三叶（230 指派配置／310 时段规则／320 飞轮三个数）已移除（能力并入对应页签）；
              // #137 加入新叶 380 用户（真实 /menus/my：menuName 用户／icon carbon:user-profile／sort 1）；
              // #139 加入新叶 381 余额与流水（真实 /menus/my：menuName 余额与流水／icon carbon:wallet／
              // parentId 371 资金与成本／sort 1）。
              id: '82',
              menuName: 'AI 平台',
              routeName: 'aiplatform',
              routePath: '/aiplatform',
              component: 'layout.base',
              icon: 'carbon:machine-learning-model',
              iconType: 1,
              i18nKey: 'route.aiplatform',
              parentId: null,
              sortOrder: 3,
              menuType: 1,
              status: 1,
              children: [
                {
                  id: '370',
                  menuName: '业务运营',
                  routeName: 'aiplatform_operation',
                  routePath: '/aiplatform/operation',
                  component: 'layout.base',
                  icon: 'carbon:operation',
                  iconType: 1,
                  i18nKey: 'route.aiplatform_operation',
                  parentId: '82',
                  sortOrder: 1,
                  menuType: 1,
                  status: 1,
                  children: [
                    {
                      id: '380',
                      menuName: '用户',
                      routeName: 'aiplatform_user',
                      routePath: '/aiplatform/user',
                      component: 'view.aiplatform_user',
                      icon: 'carbon:user-profile',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_user',
                      parentId: '370',
                      sortOrder: 1,
                      menuType: 2,
                      status: 1
                    },
                    {
                      id: '170',
                      menuName: '项目管理',
                      routeName: 'aiplatform_project',
                      routePath: '/aiplatform/project',
                      component: 'view.aiplatform_project',
                      icon: 'carbon:catalog',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_project',
                      parentId: '370',
                      sortOrder: 2,
                      menuType: 2,
                      status: 1
                    }
,                    {
                      id: '180',
                      menuName: '沙箱管理',
                      routeName: 'aiplatform_workspace',
                      routePath: '/aiplatform/workspace',
                      component: 'view.aiplatform_workspace',
                      icon: 'carbon:virtual-machine',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_workspace',
                      parentId: '370',
                      sortOrder: 3,
                      menuType: 2,
                      status: 1
                    }
,                    {
                      id: '160',
                      menuName: '订单管理',
                      routeName: 'aiplatform_order',
                      routePath: '/aiplatform/order',
                      component: 'view.aiplatform_order',
                      icon: 'carbon:shopping-cart',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_order',
                      parentId: '370',
                      sortOrder: 4,
                      menuType: 2,
                      status: 1
                    }
,                    {
                      id: '260',
                      menuName: '合同管理',
                      routeName: 'aiplatform_contract',
                      routePath: '/aiplatform/contract',
                      component: 'view.aiplatform_contract',
                      icon: 'carbon:document-signed',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_contract',
                      parentId: '370',
                      sortOrder: 5,
                      menuType: 2,
                      status: 1
                    }
                  ]
                },
                {
                  id: '371',
                  menuName: '资金与成本',
                  routeName: 'aiplatform_finance',
                  routePath: '/aiplatform/finance',
                  component: 'layout.base',
                  icon: 'carbon:finance',
                  iconType: 1,
                  i18nKey: 'route.aiplatform_finance',
                  parentId: '82',
                  sortOrder: 2,
                  menuType: 1,
                  status: 1,
                  children: [
                    {
                      id: '381',
                      menuName: '余额与流水',
                      routeName: 'aiplatform_billing',
                      routePath: '/aiplatform/billing',
                      component: 'view.aiplatform_billing',
                      icon: 'carbon:wallet',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_billing',
                      parentId: '371',
                      sortOrder: 1,
                      menuType: 2,
                      status: 1
                    },
                    {
                      id: '190',
                      menuName: '成本中心',
                      routeName: 'aiplatform_cost',
                      routePath: '/aiplatform/cost',
                      component: 'view.aiplatform_cost',
                      icon: 'carbon:analytics',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_cost',
                      parentId: '371',
                      sortOrder: 2,
                      menuType: 2,
                      status: 1
                    }
,                    {
                      id: '200',
                      menuName: '单价表',
                      routeName: 'aiplatform_price_entry',
                      routePath: '/aiplatform/price/entry',
                      component: 'view.aiplatform_price_entry',
                      icon: 'carbon:currency',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_price_entry',
                      parentId: '371',
                      sortOrder: 3,
                      menuType: 2,
                      status: 1
                    }
                  ]
                },
                {
                  id: '372',
                  menuName: '内容与知识',
                  routeName: 'aiplatform_content',
                  routePath: '/aiplatform/content',
                  component: 'layout.base',
                  icon: 'carbon:document-view',
                  iconType: 1,
                  i18nKey: 'route.aiplatform_content',
                  parentId: '82',
                  sortOrder: 3,
                  menuType: 1,
                  status: 1,
                  children: [
                    {
                      id: '210',
                      menuName: '知识素材',
                      routeName: 'aiplatform_material',
                      routePath: '/aiplatform/material',
                      component: 'view.aiplatform_material',
                      icon: 'carbon:document-multiple-01',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_material',
                      parentId: '372',
                      sortOrder: 1,
                      menuType: 2,
                      status: 1
                    }
,                    {
                      id: '290',
                      menuName: '数据标注',
                      routeName: 'aiplatform_sediment_draft',
                      routePath: '/aiplatform/sediment/draft',
                      component: 'view.aiplatform_sediment_draft',
                      icon: 'carbon:tag',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_sediment_draft',
                      parentId: '372',
                      sortOrder: 2,
                      menuType: 2,
                      status: 1
                    }
,                    {
                      id: '330',
                      menuName: '知识观测',
                      routeName: 'aiplatform_knowledge',
                      routePath: '/aiplatform/knowledge',
                      component: 'view.aiplatform_knowledge',
                      icon: 'carbon:radar',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_knowledge',
                      parentId: '372',
                      sortOrder: 3,
                      menuType: 2,
                      status: 1
                    }
                  ]
                },
                {
                  id: '373',
                  menuName: '平台配置',
                  routeName: 'aiplatform_config',
                  routePath: '/aiplatform/config',
                  component: 'layout.base',
                  icon: 'carbon:settings',
                  iconType: 1,
                  i18nKey: 'route.aiplatform_config',
                  parentId: '82',
                  sortOrder: 4,
                  menuType: 1,
                  status: 1,
                  children: [
                    {
                      id: '270',
                      menuName: '供应商账号',
                      routeName: 'aiplatform_provider_account',
                      routePath: '/aiplatform/provider/account',
                      component: 'view.aiplatform_provider_account',
                      icon: 'carbon:gateway',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_provider_account',
                      parentId: '373',
                      sortOrder: 1,
                      menuType: 2,
                      status: 1
                    }
,                    {
                      id: '280',
                      menuName: '模型配置',
                      routeName: 'aiplatform_model_config',
                      routePath: '/aiplatform/model/config',
                      component: 'view.aiplatform_model_config',
                      icon: 'carbon:layers',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_model_config',
                      parentId: '373',
                      sortOrder: 2,
                      menuType: 2,
                      status: 1
                    }
,                    {
                      id: '350',
                      menuName: '能力配置',
                      routeName: 'aiplatform_capability_config',
                      routePath: '/aiplatform/capability/config',
                      component: 'view.aiplatform_capability_config',
                      icon: 'carbon:connect',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_capability_config',
                      parentId: '373',
                      sortOrder: 3,
                      menuType: 2,
                      status: 1
                    }
,                    {
                      id: '220',
                      menuName: '技能管理',
                      routeName: 'aiplatform_skill',
                      routePath: '/aiplatform/skill',
                      component: 'view.aiplatform_skill',
                      icon: 'carbon:tools',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_skill',
                      parentId: '373',
                      sortOrder: 4,
                      menuType: 2,
                      status: 1
                    }
,                    {
                      id: '240',
                      menuName: '智能体配置',
                      routeName: 'aiplatform_agent_config',
                      routePath: '/aiplatform/agent/config',
                      component: 'view.aiplatform_agent_config',
                      icon: 'carbon:prompt-session',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_agent_config',
                      parentId: '373',
                      sortOrder: 5,
                      menuType: 2,
                      status: 1
                    }
                  ]
                },
                {
                  id: '374',
                  menuName: '观测与治理',
                  routeName: 'aiplatform_observability',
                  routePath: '/aiplatform/observability',
                  component: 'layout.base',
                  icon: 'carbon:ai-observability',
                  iconType: 1,
                  i18nKey: 'route.aiplatform_observability',
                  parentId: '82',
                  sortOrder: 5,
                  menuType: 1,
                  status: 1,
                  children: [
                    {
                      id: '340',
                      menuName: '生成过程统计',
                      routeName: 'aiplatform_run_records',
                      routePath: '/aiplatform/run/records',
                      component: 'view.aiplatform_run_records',
                      icon: 'carbon:analytics',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_run_records',
                      parentId: '374',
                      sortOrder: 1,
                      menuType: 2,
                      status: 1
                    }
,                    {
                      id: '360',
                      menuName: '审核计数',
                      routeName: 'aiplatform_safety_record',
                      routePath: '/aiplatform/safety/record',
                      component: 'view.aiplatform_safety_record',
                      icon: 'carbon:security',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_safety_record',
                      parentId: '374',
                      sortOrder: 2,
                      menuType: 2,
                      status: 1
                    }
,                    {
                      id: '300',
                      menuName: '资源面',
                      routeName: 'aiplatform_resource',
                      routePath: '/aiplatform/resource',
                      component: 'view.aiplatform_resource',
                      icon: 'carbon:data-center',
                      iconType: 1,
                      i18nKey: 'route.aiplatform_resource',
                      parentId: '374',
                      sortOrder: 3,
                      menuType: 2,
                      status: 1
                    }
                  ]
                }
              ]
            }
          ]
        },
        requestId: 'e2e-mock',
        errors: null
      });
    }

    // ---- 工作台聚合（#134——GET /aiplatform/workbench/overview；按调用者读码过滤块，mirror BFF）----
    if (fixtures.workbench && path === '/aiplatform/workbench/overview' && method === 'GET') {
      const source = fixtures.workbench.OVERVIEW;
      const roleCodes = fixtures.authOverride?.roleCodes ?? ['SUPER_ADMIN'];
      const isSuper = roleCodes.includes('SUPER_ADMIN');
      let data = source;
      if (!isSuper) {
        const codes = new Set(
          (fixtures.authOverride?.permissions ?? []).map(p => (typeof p === 'string' ? p : p.code))
        );
        const can = code => codes.has(code);
        data = { generatedAt: source.generatedAt };
        if (can('admin:aiplatform:payment:read') && source.pendingPaymentVouchers) {
          data.pendingPaymentVouchers = source.pendingPaymentVouchers;
        }
        if (can('admin:aiplatform:sediment-draft:read') && source.pendingSedimentDrafts) {
          data.pendingSedimentDrafts = source.pendingSedimentDrafts;
        }
        if (can('admin:aiplatform:provider-account:read') && source.providerBalanceAlerts) {
          data.providerBalanceAlerts = source.providerBalanceAlerts;
        }
        if (can('admin:aiplatform:resource:read') && source.resourceAnomalies) {
          data.resourceAnomalies = source.resourceAnomalies;
        }
        if (can('admin:aiplatform:project:read') && source.keepRunningStartingProjects) {
          data.keepRunningStartingProjects = source.keepRunningStartingProjects;
        }
        const canContract = can('admin:aiplatform:contract:read');
        const canOrder = can('admin:aiplatform:order:read');
        const srcBlock = source.inProgressContractsOrders;
        if ((canContract || canOrder) && srcBlock) {
          const contracts = canContract ? srcBlock.contracts : undefined;
          const orders = canOrder ? srcBlock.orders : undefined;
          if (contracts || orders) {
            const parts = [contracts, orders].filter(Boolean);
            const degradedPart = parts.find(p => p.degraded);
            const degraded = Boolean(degradedPart);
            const count = degraded ? undefined : String(parts.reduce((sum, p) => sum + Number(p.count ?? 0), 0));
            data.inProgressContractsOrders = {
              degraded,
              ...(count !== undefined ? { count } : {}),
              ...(degradedPart ? { error: degradedPart.error } : {}),
              ...(contracts ? { contracts } : {}),
              ...(orders ? { orders } : {})
            };
          }
        }
      }
      return json(route, 200, { code: 200, message: 'ok', data, requestId: 'e2e-mock', errors: null });
    }

    // ---- 订单域 ----
    if (fixtures.order && path === '/aiplatform/orders' && method === 'GET') {
      return json(route, 200, orderListResponse(url.searchParams));
    }
    if (fixtures.order) {
      const orderMatch = path.match(
        /^\/aiplatform\/orders\/([^/]+)(\/(quote|scope|cancel|retry-archive|source-package))?$/
      );
      if (orderMatch) {
        const [, id, , action] = orderMatch;

        if (!action && method === 'GET') {
          const detail = fixtures.order.ORDER_DETAILS[id];
          if (detail) return json(route, 200, { code: 200, message: 'ok', data: detail, requestId: 'e2e-mock', errors: null });
          return json(route, 404, { code: 5001, message: '订单不存在（ORD_001）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (action === 'scope' && method === 'POST') {
          const detail = fixtures.order.ORDER_DETAILS[id];
          if (!detail) return json(route, 404, { code: 5001, message: '订单不存在（ORD_001）', data: null, requestId: 'e2e-mock', errors: null });
          if (state.failNextOrderScope || (detail.status !== 1 && detail.status !== 2)) {
            state.failNextOrderScope = false;
            return json(route, 409, { code: 5033, message: '订单已支付或已终结，无法录入范围（ORD_033）', data: null, requestId: 'e2e-mock', errors: null });
          }
          const command = JSON.parse(route.request().postData() ?? '{}');
          detail.scopeDeliverables = command.scopeDeliverables;
          detail.scopeAcceptance = command.scopeAcceptance;
          detail.scopeTimeline = command.scopeTimeline;
          return json(route, 200, fixtures.order.writeAck(id));
        }
        if (action === 'quote' && method === 'POST') {
          if (state.failNextQuote) {
            state.failNextQuote = false;
            // AiplatformUpstreamErrorAdvice 形状：HTTP 409 + 数字业务码 5007（ORD_007）+ 原文 message
            return json(route, 409, { code: 5007, message: '订单已支付或已终结，无法报价（ORD_007）', data: null, requestId: 'e2e-mock', errors: null });
          }
          return json(route, 200, fixtures.order.writeAck(id));
        }
        if (action === 'cancel' && method === 'POST') {
          if (state.failNextCancelSigned) {
            state.failNextCancelSigned = false;
            return json(route, 409, { code: 5047, message: '合同已签署完成，订单无法取消；需求变化请在对话区沟通（ORD_047）', data: null, requestId: 'e2e-mock', errors: null });
          }
          return json(route, 200, fixtures.order.writeAck(id));
        }
        if (action === 'retry-archive' && method === 'POST') {
          return json(route, 200, fixtures.order.writeAck(id));
        }
        if (action === 'source-package' && method === 'GET') {
          const gzip = zlib.gzipSync(`e2e-mock-source-package-for-${id}`);
          return route.fulfill({
            status: 200,
            headers: {
              'content-type': 'application/gzip',
              'content-disposition': `attachment; filename="${id}-source.tar.gz"`
            },
            body: gzip
          });
        }
      }
    }

    // ---- 生产承接域（#92；详情读面——两态/四段/留痕时间线） ----
    if (fixtures.productionHandoff) {
      const productionMatch = path.match(/^\/aiplatform\/projects\/([^/]+)\/production-handoff$/);
      if (productionMatch && method === 'GET') {
        const detail = fixtures.productionHandoff.PRODUCTION_HANDOFFS[productionMatch[1]];
        if (detail) return json(route, 200, { code: 200, message: 'ok', data: detail, requestId: 'e2e-mock', errors: null });
        return json(route, 404, { code: 4055, message: '生产承接记录不存在（PRJ_055）', data: null, requestId: 'e2e-mock', errors: null });
      }
      const productionUpdateMatch = path.match(/^\/aiplatform\/projects\/([^/]+)\/production-handoff\/update$/);
      if (productionUpdateMatch && method === 'POST') {
        const detail = fixtures.productionHandoff.PRODUCTION_HANDOFFS[productionUpdateMatch[1]];
        if (!detail) return json(route, 404, { code: 4055, message: '生产承接记录不存在（PRJ_055）', data: null, requestId: 'e2e-mock', errors: null });
        const command = JSON.parse(route.request().postData() ?? '{}');
        if (!command.basis?.trim()) {
          return json(route, 400, { code: 4057, message: '生产承接动作依据必填（PRJ_057）', data: null, requestId: 'e2e-mock', errors: null });
        }
        detail.contact = command.contact;
        detail.nextStep = command.nextStep;
        detail.progressNote = command.progressNote;
        detail.estimatedStartAt = command.estimatedStartAt;
        detail.transitions.unshift({
          action: 3,
          actionName: '信息更新',
          fromStatus: detail.status,
          fromStatusName: detail.statusName,
          toStatus: detail.status,
          toStatusName: detail.statusName,
          basis: command.basis.trim(),
          operatorId: '1',
          operatorName: 'E2E Mock',
          createdAt: '2026-11-04T12:00:00'
        });
        return json(route, 200, { code: 200, message: 'ok', data: detail, requestId: 'e2e-mock', errors: null });
      }
      const productionAdvanceMatch = path.match(/^\/aiplatform\/projects\/([^/]+)\/production-handoff\/advance$/);
      if (productionAdvanceMatch && method === 'POST') {
        const detail = fixtures.productionHandoff.PRODUCTION_HANDOFFS[productionAdvanceMatch[1]];
        if (!detail) return json(route, 404, { code: 4055, message: '生产承接记录不存在（PRJ_055）', data: null, requestId: 'e2e-mock', errors: null });
        const command = JSON.parse(route.request().postData() ?? '{}');
        if (!command.basis?.trim()) {
          return json(route, 400, { code: 4057, message: '生产承接动作依据必填（PRJ_057）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (state.failNextProductionAdvance || detail.status !== 1) {
          state.failNextProductionAdvance = false;
          return json(route, 409, { code: 4056, message: '生产承接当前状态不允许该操作（PRJ_056）', data: null, requestId: 'e2e-mock', errors: null });
        }
        const fromStatus = detail.status;
        const fromStatusName = detail.statusName;
        detail.status = 2;
        detail.statusName = '生产中';
        detail.transitions.unshift({
          action: 2,
          actionName: '推进',
          fromStatus,
          fromStatusName,
          toStatus: 2,
          toStatusName: '生产中',
          basis: command.basis.trim(),
          operatorId: '1',
          operatorName: 'E2E Mock',
          createdAt: '2026-11-04T12:10:00'
        });
        return json(route, 200, { code: 200, message: 'ok', data: detail, requestId: 'e2e-mock', errors: null });
      }
      const supplementMatch = path.match(/^\/aiplatform\/projects\/([^/]+)\/production-handoff\/needs-user-supplement$/);
      if (supplementMatch && method === 'POST') {
        const detail = fixtures.productionHandoff.PRODUCTION_HANDOFFS[supplementMatch[1]];
        if (!detail) return json(route, 404, { code: 4001, message: '项目不存在（PRJ_001）', data: null, requestId: 'e2e-mock', errors: null });
        // 项目级盖帽存于 project 而非 handoff 读面（admin HEAD 契约如此）；回执 data=null。
        return json(route, 200, { code: 200, message: 'ok', data: null, requestId: 'e2e-mock', errors: null });
      }
    }

    // ---- 项目域（#138：七维筛选＋保持运行动作记录＋项目资金读面与扣减源新路径；旧混合写口/旧扣减源路径已退场）----
    if (fixtures.project && path === '/aiplatform/projects' && method === 'GET') {
      return json(route, 200, projectListResponse(url.searchParams));
    }
    if (fixtures.project) {
      const keepRunningActionsMatch = path.match(/^\/aiplatform\/projects\/([^/]+)\/keep-running-actions$/);
      if (keepRunningActionsMatch && method === 'GET') {
        const id = keepRunningActionsMatch[1];
        if (!fixtures.project.PROJECT_DETAILS[id]) {
          return json(route, 404, { code: 4001, message: '项目不存在（PRJ_001）', data: null, requestId: 'e2e-mock', errors: null });
        }
        const rows = fixtures.project.KEEP_RUNNING_ACTIONS?.[id] ?? [];
        return json(route, 200, paginate(rows, url.searchParams));
      }
      const projectBillingMatch = path.match(/^\/aiplatform\/projects\/([^/]+)\/billing$/);
      if (projectBillingMatch && method === 'GET') {
        const projectId = projectBillingMatch[1];
        if (state.failNextProjectBilling === 'PRJ_001') {
          state.failNextProjectBilling = null;
          return json(route, 404, { code: 4001, message: '项目不存在（PRJ_001）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (!fixtures.project.PROJECT_DETAILS[projectId]) {
          return json(route, 404, { code: 4001, message: '项目不存在（PRJ_001）', data: null, requestId: 'e2e-mock', errors: null });
        }
        const billing = fixtures.project.PROJECT_BILLINGS?.[projectId] ?? {
          projectId,
          pool: null,
          deductionSource: null,
          deductionSourceName: null,
          sourceAccountId: null,
          sourceAccountName: null,
          sourceSelectedAt: null,
          flippedAt: null,
          paid: false
        };
        return json(route, 200, { code: 200, message: 'ok', data: billing, requestId: 'e2e-mock', errors: null });
      }
      const newDeductionSourceMatch = path.match(/^\/aiplatform\/projects\/([^/]+)\/billing\/deduction-source$/);
      if (newDeductionSourceMatch && method === 'POST') {
        const projectId = newDeductionSourceMatch[1];
        const billing = fixtures.project.PROJECT_BILLINGS?.[projectId];
        if (!fixtures.project.PROJECT_DETAILS[projectId] || !billing) {
          return json(route, 404, { code: 4001, message: '项目不存在（PRJ_001）', data: null, requestId: 'e2e-mock', errors: null });
        }
        const command = route.request().postDataJSON() ?? {};
        if (state.failNextDeductionSource) {
          const code = state.failNextDeductionSource;
          state.failNextDeductionSource = null;
          const errMap = {
            BILL_009: { status: 400, code: 8009, message: '选账户余额须指定账户（BILL_009）' },
            BILL_024: { status: 400, code: 8024, message: '扣减源取值非法（BILL_024）' },
            BILL_028: { status: 400, code: 8028, message: '操作者信息缺失（BILL_028）' }
          };
          const err = errMap[code] ?? errMap.BILL_024;
          return json(route, err.status, { code: err.code, message: err.message, data: null, requestId: 'e2e-mock', errors: null });
        }
        const source = Number(command.source);
        if (source !== 1 && source !== 2) {
          return json(route, 400, { code: 8024, message: '扣减源取值非法（BILL_024）', data: null, requestId: 'e2e-mock', errors: null });
        }
        const accountId = command.accountId == null || command.accountId === '' ? null : String(command.accountId);
        if (source === 1 && !accountId) {
          return json(route, 400, { code: 8009, message: '选账户余额须指定账户（BILL_009）', data: null, requestId: 'e2e-mock', errors: null });
        }
        billing.deductionSource = source;
        billing.deductionSourceName = source === 1 ? '账户余额' : '项目余额';
        billing.sourceAccountId = source === 1 ? accountId : null;
        billing.sourceAccountName =
          source === 1 ? (findUser(accountId)?.displayName ?? '未知账户') : null;
        billing.sourceSelectedAt = '2026-12-30T10:30:00';
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: {
            actionId: '3869300001111004',
            actionType: 4,
            actionTypeName: '扣减源调整',
            entryId: null,
            poolId: null,
            balanceAfter: null
          },
          requestId: 'e2e-mock',
          errors: null
        });
      }
      const projectReclaimMatch = path.match(/^\/aiplatform\/projects\/([^/]+)\/reclaim$/);
      if (projectReclaimMatch && method === 'POST') {
        // 项目级一键回收（#105，BFF #129＝aiplatform #490/ADR-0045）：在飞 run 级联停止→工作区
        // 销毁→prj_* 真删级联（受理即删）——同形回执四面全 CLEAN、residueFree=true。
        const id = projectReclaimMatch[1];
        const rowIndex = fixtures.project.PROJECT_ROWS.findIndex(p => p.id === id);
        const detail = fixtures.project.PROJECT_DETAILS[id];
        if (rowIndex === -1 || !detail) {
          return json(route, 404, { code: 4001, message: '项目不存在（PRJ_001）', data: null, requestId: 'e2e-mock', errors: null });
        }
        const receipt = {
          scope: 'PROJECT',
          projectId: id,
          workspaceId: detail.workspaceId,
          runsStopped: true,
          container: 'CLEAN',
          volume: 'CLEAN',
          registryRow: 'CLEAN',
          projectRow: 'CLEAN',
          residueFree: true,
          operatorId: '1',
          operatorName: 'E2E Mock',
          reclaimedAt: '2026-11-13T10:00:00'
        };
        fixtures.project.PROJECT_ROWS.splice(rowIndex, 1);
        delete fixtures.project.PROJECT_DETAILS[id];
        // 项目连同工作区全删——工作域 fixtures 挂载时连同其工作区行一并移除
        if (fixtures.workspace) {
          const wsIndex = fixtures.workspace.WORKSPACE_ROWS.findIndex(w => w.workspaceId === detail.workspaceId);
          if (wsIndex !== -1) fixtures.workspace.WORKSPACE_ROWS.splice(wsIndex, 1);
          delete fixtures.workspace.WORKSPACE_DETAILS[detail.workspaceId];
        }
        return json(route, 200, { code: 200, message: 'ok', data: receipt, requestId: 'e2e-mock', errors: null });
      }
      const keepRunningMatch = path.match(/^\/aiplatform\/projects\/([^/]+)\/keep-running$/);
      if (keepRunningMatch && method === 'PUT') {
        // 保持运行开关（#132，admin #159＝aiplatform #739–#743）：body {enabled, note?}；幂等；
        // 响应＝更新后的项目详情（含 keepRunningStarting 正在启动标记）；错误信封原文透传。
        const id = keepRunningMatch[1];
        const body = route.request().postDataJSON() ?? {};
        const detail = fixtures.project.PROJECT_DETAILS[id];
        if (!detail) {
          return json(route, 404, { code: 4001, message: '项目不存在（PRJ_001）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (state.failNextKeepRunning) {
          const code = state.failNextKeepRunning;
          state.failNextKeepRunning = null;
          if (code === 'PRJ_109') {
            return json(route, 400, { code: 4109, message: '操作者缺失（PRJ_109）', data: null, requestId: 'e2e-mock', errors: null });
          }
          if (code === 'PRJ_110') {
            return json(route, 400, { code: 4110, message: '保持运行备注至多 200 字（PRJ_110）', data: null, requestId: 'e2e-mock', errors: null });
          }
          return json(route, 409, { code: 4111, message: '项目尚未生成过系统，不能开启保持运行（PRJ_111）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (typeof body.enabled !== 'boolean') {
          return json(route, 400, { code: 4112, message: '缺少 enabled（PRJ_112）', data: null, requestId: 'e2e-mock', errors: null });
        }
        const note = typeof body.note === 'string' && body.note.trim() ? body.note.trim() : null;
        if (note && note.length > 200) {
          return json(route, 400, { code: 4110, message: '保持运行备注至多 200 字（PRJ_110）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (body.enabled && detail.generatedAt === null) {
          return json(route, 409, { code: 4111, message: '项目尚未生成过系统，不能开启保持运行（PRJ_111）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (body.enabled) {
          // 幂等：重复打开保持首次 keepRunningEnabledAt；打开即置 keepRunningStarting=true（异步唤醒）
          detail.keepRunning = true;
          detail.keepRunningNote = note;
          detail.keepRunningEnabledAt = detail.keepRunningEnabledAt ?? '2026-12-29T10:00:00';
          detail.keepRunningStarting = true;
        } else {
          detail.keepRunning = false;
          detail.keepRunningNote = null;
          detail.keepRunningEnabledAt = null;
          detail.keepRunningStarting = false;
        }
        const row = fixtures.project.PROJECT_ROWS.find(p => p.id === id);
        if (row) row.keepRunning = detail.keepRunning;
        // #138：每次调用（含重复同态）落一条操作记录（新在前）
        const actionLog = fixtures.project.KEEP_RUNNING_ACTIONS?.[id];
        if (actionLog) {
          actionLog.unshift({
            id: `73971202091029990${String(actionLog.length).padStart(2, '0')}`,
            action: body.enabled ? 1 : 2,
            actionName: body.enabled ? '打开' : '关闭',
            note,
            operatorId: '1',
            operatorName: 'E2E Mock',
            actedAt: '2026-12-30T10:00:00'
          });
        }
        return json(route, 200, { code: 200, message: 'ok', data: detail, requestId: 'e2e-mock', errors: null });
      }
      const versionMatch = path.match(/^\/aiplatform\/projects\/([^/]+)\/versions\/([^/]+)$/);
      if (versionMatch && method === 'GET') {
        const [, id, ref] = versionMatch;
        const detail = fixtures.project.VERSION_DETAILS[`${id}:${ref}`];
        if (detail) return json(route, 200, { code: 200, message: 'ok', data: detail, requestId: 'e2e-mock', errors: null });
        return json(route, 404, { code: 4028, message: '版本不存在（PRJ_028）', data: null, requestId: 'e2e-mock', errors: null });
      }
      const projectMatch = path.match(
        /^\/aiplatform\/projects\/([^/]+)(\/(conversation|prd|versions|files\/content|files\/package|files))?$/
      );
      if (projectMatch) {
        const [, id, , action] = projectMatch;

        if (!action && method === 'GET') {
          const detail = fixtures.project.PROJECT_DETAILS[id];
          if (detail) return json(route, 200, { code: 200, message: 'ok', data: detail, requestId: 'e2e-mock', errors: null });
          return json(route, 404, { code: 4001, message: '项目不存在（PRJ_001）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (action === 'conversation' && method === 'GET') {
          const entries = fixtures.project.CONVERSATIONS[id] ?? [];
          return json(route, 200, { code: 200, message: 'ok', data: entries, requestId: 'e2e-mock', errors: null });
        }
        if (action === 'prd' && method === 'GET') {
          const prd = fixtures.project.PRDS[id];
          if (prd) return json(route, 200, { code: 200, message: 'ok', data: prd, requestId: 'e2e-mock', errors: null });
          // PRD 未产出口径（工作区无 docs/PRD.md）——区别于项目不存在的 PRJ_001
          return json(route, 404, { code: 4015, message: 'PRD 尚未产出（PRJ_015）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (action === 'versions' && method === 'GET') {
          const versions = fixtures.project.VERSIONS[id] ?? [];
          return json(route, 200, { code: 200, message: 'ok', data: versions, requestId: 'e2e-mock', errors: null });
        }
        if (action === 'files' && method === 'GET') {
          const tree = fixtures.project.FILE_TREES[id];
          if (tree) return json(route, 200, { code: 200, message: 'ok', data: tree, requestId: 'e2e-mock', errors: null });
          return json(route, 404, { code: 4001, message: '项目不存在（PRJ_001）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (action === 'files/content' && method === 'GET') {
          const filePath = url.searchParams.get('path') ?? '';
          const content = fixtures.project.FILE_CONTENTS[`${id}:${filePath}`];
          if (content) return json(route, 200, { code: 200, message: 'ok', data: content, requestId: 'e2e-mock', errors: null });
          const rejection = fixtures.project.FILE_REJECTIONS[`${id}:${filePath}`];
          if (rejection) {
            return json(route, rejection.status, {
              code: rejection.code,
              message: rejection.message,
              data: null,
              requestId: 'e2e-mock',
              errors: null
            });
          }
          return json(route, 404, { code: 4021, message: '文件不存在（PRJ_021）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (action === 'files/package' && method === 'GET') {
          // tar.gz 二进制流（无 ApiResponse 信封）；文件名 provider 决定（Content-Disposition 透传）
          const gzip = zlib.gzipSync(`e2e-mock-project-files-package-for-${id}`);
          return route.fulfill({
            status: 200,
            headers: {
              'content-type': 'application/gzip',
              'content-disposition': `attachment; filename="${id}-source.tar.gz"`
            },
            body: gzip
          });
        }
      }
    }

    // ---- 沙箱域（#60）----
    if (fixtures.workspace && path === '/aiplatform/workspaces' && method === 'GET') {
      return json(route, 200, workspaceListResponse(url.searchParams));
    }
    if (fixtures.workspace) {
      const writeMatch = path.match(/^\/aiplatform\/workspaces\/([^/]+)\/(wake|hibernate|rebuild|seal)$/);
      if (writeMatch && method === 'POST') {
        const [, id, action] = writeMatch;
        const base = fixtures.workspace.WORKSPACE_DETAILS[id];
        if (!base) {
          return json(route, 404, { code: 1001, message: '工作区不存在（WSP_001）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (state.failNextWorkspaceWrite) {
          state.failNextWorkspaceWrite = false;
          // run 在途拒（守卫链 WSP_015）：HTTP 409 + 数字业务码 1015 + 原文 message
          return json(route, 409, { code: 1015, message: '沙箱有正在进行的生成任务，暂不能执行该操作（WSP_015）', data: null, requestId: 'e2e-mock', errors: null });
        }
        return json(route, 200, { code: 200, message: 'ok', data: applyWorkspaceAction(base, action), requestId: 'e2e-mock', errors: null });
      }
      const reclaimMatch = path.match(/^\/aiplatform\/workspaces\/([^/]+)\/reclaim$/);
      if (reclaimMatch && method === 'POST') {
        // 工作区级一键回收（#105，BFF #129＝aiplatform #490/ADR-0045）：单台三清，项目仍在——
        // 同形回执（逐面 CLEAN/RESIDUE/UNKNOWN＋residueFree；项目面恒 UNTOUCHED）。
        const id = reclaimMatch[1];
        const rowIndex = fixtures.workspace.WORKSPACE_ROWS.findIndex(w => w.workspaceId === id);
        if (rowIndex === -1) {
          return json(route, 404, { code: 1001, message: '工作区不存在（WSP_001）', data: null, requestId: 'e2e-mock', errors: null });
        }
        const row = fixtures.workspace.WORKSPACE_ROWS[rowIndex];
        // 残留靶（探查失败未知行）：卷 RESIDUE＋注册表行 UNKNOWN——residueFree=false 如实红
        // （UNKNOWN 不算清），残留归收编通道：注册行保留待扫描轮复扫，不提供重试。
        const residue = id === '7394120209092800001';
        const receipt = {
          scope: 'WORKSPACE',
          projectId: row.project?.projectId ?? null,
          workspaceId: id,
          runsStopped: false,
          container: 'CLEAN',
          volume: residue ? 'RESIDUE' : 'CLEAN',
          registryRow: residue ? 'UNKNOWN' : 'CLEAN',
          projectRow: 'UNTOUCHED',
          residueFree: !residue,
          operatorId: '1',
          operatorName: 'E2E Mock',
          reclaimedAt: '2026-11-13T10:00:00'
        };
        if (!residue) {
          // 受理即删：注册行级联消亡——清单/详情同步移除
          fixtures.workspace.WORKSPACE_ROWS.splice(rowIndex, 1);
          delete fixtures.workspace.WORKSPACE_DETAILS[id];
        }
        return json(route, 200, { code: 200, message: 'ok', data: receipt, requestId: 'e2e-mock', errors: null });
      }
      const detailMatch = path.match(/^\/aiplatform\/workspaces\/([^/]+)$/);
      if (detailMatch && method === 'GET') {
        const detail = fixtures.workspace.WORKSPACE_DETAILS[detailMatch[1]];
        if (detail) return json(route, 200, { code: 200, message: 'ok', data: detail, requestId: 'e2e-mock', errors: null });
        return json(route, 404, { code: 1001, message: '工作区不存在（WSP_001）', data: null, requestId: 'e2e-mock', errors: null });
      }
    }

    // ---- 资源面域（#108；resources/overview 大盘读口＋resources/sweep 手动清扫写口——观测读码/
    // 动刀写码分权 ADR-0045。null＝缺测≠0＝真零两态分示：neverSampled 整面 null「采样中」/
    // dockerUnreachable docker 列 null「缺测」（orphans 面不动＝缺测≠零断言锚）；sweep 受理即
    // 收编——orphans 清零（真零呈现靶）＋lastSweep 定格回执摘要；failNextSweep＝500 WSP_002 透传靶；
    // sweepRegistryUnreachable＝库不可达一刀未动靶（计数全零、items 空、警示如实呈报））----
    if (fixtures.resource && path === '/aiplatform/resources/overview' && method === 'GET') {
      const base = fixtures.resource.OVERVIEW;
      if (state.neverSampled) {
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: { host: null, docker: null, orphans: null, lostWorkspaceCount: base.lostWorkspaceCount, sampledAt: null, lastSweep: base.lastSweep },
          requestId: 'e2e-mock',
          errors: null
        });
      }
      // docker 不可达采样轮：docker 面各列 null（缺测），host/orphans/sampledAt 照常——两态分示锚
      const docker = state.dockerUnreachable
        ? {
            imageCount: null, imageSizeBytes: null,
            containerCount: null, containerSizeBytes: null,
            volumeCount: null, volumeSizeBytes: null,
            buildCacheCount: null, buildCacheSizeBytes: null
          }
        : base.docker;
      return json(route, 200, {
        code: 200,
        message: 'ok',
        data: { ...base, docker, lastSweep: state.lastSweepNone ? null : base.lastSweep },
        requestId: 'e2e-mock',
        errors: null
      });
    }

    // ---- 飞轮三个数域（#116；BFF #145 镜像 aiplatform #643／ADR-0058；#143 keyword 筛选）：
    // 自定义分页对象 {items, total(JSON string), page, size, summary}，非 cartisan PageResponse；
    // keyword 项目名包含匹配（缺省不限），total/summary 按筛选后项目口径（不随 page/size 变化）；
    // 行序服务端定死＝项目 id 倒序（无 sort）----
    if (fixtures.flywheel && path === '/aiplatform/flywheel-stats' && method === 'GET') {
      if (state.failNextFlywheelStats) {
        state.failNextFlywheelStats = false;
        const e = fixtures.flywheel.FLYWHEEL_BAD_REQUEST_ERROR;
        return json(route, 400, { code: e.code, message: e.message, data: null, requestId: 'e2e-mock', errors: null });
      }
      const pageNum = Math.max(1, Number(url.searchParams.get('page') ?? '1'));
      const size = Math.min(100, Math.max(1, Number(url.searchParams.get('size') ?? '20')));
      if (state.emptyFlywheelStats) {
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: {
            items: [],
            total: '0',
            page: pageNum,
            size,
            summary: { ...fixtures.flywheel.FLYWHEEL_EMPTY_SUMMARY }
          },
          requestId: 'e2e-mock',
          errors: null
        });
      }
      const keyword = (url.searchParams.get('keyword') ?? '').trim().toLowerCase();
      let rows = [...fixtures.flywheel.FLYWHEEL_ROWS];
      if (keyword) rows = rows.filter(r => String(r.projectName ?? '').toLowerCase().includes(keyword));
      const withHit = rows.filter(r => r.hasHit);
      const withoutHit = rows.filter(r => !r.hasHit);
      const avg = (list, key) => (list.length ? list.reduce((sum, r) => sum + r[key], 0) / list.length : 0);
      const round2 = value => Math.round(value * 100) / 100;
      const summary = {
        withHitProjectCount: withHit.length,
        withoutHitProjectCount: withoutHit.length,
        withHitAverageModificationRounds: round2(avg(withHit, 'modificationRounds')),
        withHitAverageMissedRounds: round2(avg(withHit, 'missedRounds')),
        withoutHitAverageModificationRounds: round2(avg(withoutHit, 'modificationRounds')),
        withoutHitAverageMissedRounds: round2(avg(withoutHit, 'missedRounds'))
      };
      return json(route, 200, {
        code: 200,
        message: 'ok',
        data: {
          items: rows.slice((pageNum - 1) * size, pageNum * size),
          total: String(rows.length),
          page: pageNum,
          size,
          summary
        },
        requestId: 'e2e-mock',
        errors: null
      });
    }

    // ---- 知识观测域（#117；BFF #145 镜像 aiplatform #639）：向量健康探活＋命中留痕清单两读口
    // 共用 knowledge:read；探活失败只报 available=false 照常 200，elapsedMs 出 JSON string；
    // 命中留痕走 cartisan PageResponse，projectId 精确＋from/to 检索时间闭区间含两端（ISO Instant UTC）----
    if (fixtures.knowledge && path === '/aiplatform/knowledge-health' && method === 'GET') {
      if (state.failNextKnowledgeHealth) {
        state.failNextKnowledgeHealth = false;
        const e = fixtures.knowledge.KNOWLEDGE_HEALTH_UPSTREAM_ERROR;
        return json(route, 502, { code: e.code, message: e.message, data: null, requestId: 'e2e-mock', errors: null });
      }
      const health = state.vectorHealthUnavailable
        ? fixtures.knowledge.HEALTH_UNAVAILABLE
        : fixtures.knowledge.HEALTH_AVAILABLE;
      return json(route, 200, { code: 200, message: 'ok', data: { ...health }, requestId: 'e2e-mock', errors: null });
    }
    if (fixtures.knowledge && path === '/aiplatform/knowledge-retrievals' && method === 'GET') {
      if (state.failNextKnowledgeRetrievals) {
        state.failNextKnowledgeRetrievals = false;
        const e = fixtures.knowledge.KNOWLEDGE_BAD_REQUEST_ERROR;
        return json(route, 400, { code: e.code, message: e.message, data: null, requestId: 'e2e-mock', errors: null });
      }
      let rows = [...fixtures.knowledge.KNOWLEDGE_RETRIEVAL_ROWS];
      const projectId = url.searchParams.get('projectId');
      if (projectId) rows = rows.filter(r => r.projectId === projectId);
      const from = url.searchParams.get('from');
      if (from) rows = rows.filter(r => Date.parse(r.recordedAt) >= Date.parse(from));
      const to = url.searchParams.get('to');
      if (to) rows = rows.filter(r => Date.parse(r.recordedAt) <= Date.parse(to));
      return json(route, 200, paginate(rows, url.searchParams));
    }

    // ---- 生成过程统计域（#121；BFF #147 镜像 aiplatform #677/#682/#683；#144 byProject 补 projectName）：五聚合读口＋逐场下钻共一码
    // run-records:read；from/to 为 yyyy-MM-dd 闭区间、均可缺省（缺省＝近 7 天，回执回显生效窗口）；
    // version=VERSION_NO_MATCH → 六口空形（「不伪装」口径靶）；runType=fix / projectId＋runKind=8 →
    // errors 筛选变体（参数绑定靶）；long 一律 JSON string、int（projects）为 number、费用为明文小数。----
    if (fixtures.runRecords && path.startsWith('/aiplatform/run-records')) {
      const RR = fixtures.runRecords;
      const query = url.searchParams;
      // 缺省窗口推导（镜像 provider：to 缺省＝今天〔UTC 切日〕、from 缺省＝to 往前 6 天）——回执回显
      const effectiveTo = query.get('to') ?? new Date().toISOString().slice(0, 10);
      const effectiveFrom =
        query.get('from') ?? new Date(Date.parse(`${effectiveTo}T00:00:00Z`) - 6 * 86400_000).toISOString().slice(0, 10);
      const emptyWindow = query.get('version') === RR.VERSION_NO_MATCH;
      const echo = body =>
        json(route, 200, {
          code: 200,
          message: 'ok',
          data: { ...body, from: effectiveFrom, to: effectiveTo },
          requestId: 'e2e-mock',
          errors: null
        });
      const failIfAsked = () => {
        if (!state.failNextRunRecordsStats) return false;
        state.failNextRunRecordsStats = false;
        const e = RR.RUN_RECORDS_UPSTREAM_ERROR;
        json(route, 500, { code: e.code, message: e.message, data: null, requestId: 'e2e-mock', errors: null });
        return true;
      };

      const projectRunsMatch = path.match(/^\/aiplatform\/run-records\/projects\/([^/]+)$/);
      if (projectRunsMatch && method === 'GET') {
        const projectId = projectRunsMatch[1];
        const rows =
          projectId === RR.DRILL_PROJECT_ID
            ? RR.PROJECT_RUNS
            : projectId === RR.SECOND_PROJECT_ID
              ? RR.SECOND_PROJECT_RUNS
              : [];
        return json(route, 200, paginate(rows, query));
      }

      if (method === 'GET' && path === '/aiplatform/run-records/errors') {
        if (failIfAsked()) return;
        if (emptyWindow) return echo(RR.ERRORS_EMPTY);
        if (query.get('projectId') || query.get('runKind')) return echo(RR.ERRORS_PROJECT_FILTERED);
        if (query.get('runType')) return echo(RR.ERRORS_FIX);
        return echo(RR.ERRORS);
      }
      if (method === 'GET' && path === '/aiplatform/run-records/signals') {
        if (failIfAsked()) return;
        return echo(emptyWindow ? RR.SIGNALS_EMPTY : RR.SIGNALS);
      }
      if (method === 'GET' && path === '/aiplatform/run-records/time-breakdown') {
        if (failIfAsked()) return;
        return echo(emptyWindow ? RR.TIME_BREAKDOWN_EMPTY : RR.TIME_BREAKDOWN);
      }
      if (method === 'GET' && path === '/aiplatform/run-records/distributions') {
        if (failIfAsked()) return;
        return echo(emptyWindow ? RR.DISTRIBUTIONS_EMPTY : RR.DISTRIBUTIONS);
      }
      if (method === 'GET' && path === '/aiplatform/run-records/daily') {
        if (failIfAsked()) return;
        return echo(emptyWindow ? RR.DAILY_EMPTY : RR.DAILY);
      }
    }
    if (fixtures.resource && path === '/aiplatform/resources/sweep' && method === 'POST') {
      if (state.failNextSweep) {
        state.failNextSweep = false;
        // docker CLI 自身失败 500 WSP_002（域码 2×1000＋2）——未执行完的清扫不留痕不定格
        const e = fixtures.resource.SWEEP_DOCKER_CLI_ERROR;
        return json(route, 500, { code: e.code, message: e.message, data: null, requestId: 'e2e-mock', errors: null });
      }
      const receipt = state.sweepRegistryUnreachable
        ? fixtures.resource.SWEEP_REGISTRY_UNREACHABLE
        : fixtures.resource.SWEEP_RECEIPT;
      state.sweepRegistryUnreachable = false;
      // 受理即收编：无主计数清零（真零呈现靶——区别于缺测 null）＋最近清扫定格回执摘要
      fixtures.resource.OVERVIEW.orphans = { containerCount: '0', volumeCount: '0' };
      fixtures.resource.OVERVIEW.lastSweep = {
        sweptAt: receipt.sweptAt,
        operatorId: receipt.operatorId,
        operatorName: receipt.operatorName,
        registryReachable: receipt.registryReachable,
        sweptContainers: receipt.sweptContainers,
        sweptVolumes: receipt.sweptVolumes,
        skippedCount: receipt.skippedCount,
        failedCount: receipt.failedCount
      };
      return json(route, 200, { code: 200, message: 'ok', data: receipt, requestId: 'e2e-mock', errors: null });
    }

    // ---- 成本域（#61；四读口 from/to 必填——缺参镜像 BFF 400 框架信封；#144 清单 keyword 项目名包含过滤）----
    if (fixtures.cost && path.startsWith('/aiplatform/costs')) {
      const query = url.searchParams;
      const from = query.get('from');
      const to = query.get('to');
      const ok = body => json(route, 200, { code: 200, message: 'ok', data: body, requestId: 'e2e-mock', errors: null });
      if (!from || !to) {
        return json(route, 400, { code: 400, message: 'Required parameter missing', data: null, requestId: 'e2e-mock', errors: null });
      }

      // 用量事件锚：窗口含 UNPRICED_EVENT_AT 才出带拆行/警示（窄窗避开即空——byModelCost 空态靶与警示收起靶共用）
      const coversUsageEvent = from <= fixtures.cost.UNPRICED_EVENT_AT && to > fixtures.cost.UNPRICED_EVENT_AT;
      const coversUnpricedBucketOnly =
        !coversUsageEvent &&
        from <= fixtures.cost.UNPRICED_BUCKET_EVENT_AT &&
        to > fixtures.cost.UNPRICED_BUCKET_EVENT_AT;
      const isNarrowEmptyWindow =
        !coversUsageEvent &&
        from >= fixtures.cost.NARROW_EMPTY_WINDOW.from &&
        to <= fixtures.cost.NARROW_EMPTY_WINDOW.to;
      if (path === '/aiplatform/costs/overview' && method === 'GET') {
        if (coversUnpricedBucketOnly) return ok({ ...fixtures.cost.OVERVIEW_UNPRICED_BUCKET, from, to });
        if (isNarrowEmptyWindow) return ok({ ...fixtures.cost.OVERVIEW_EMPTY, from, to });
        return ok({ ...fixtures.cost.OVERVIEW, from, to, byModelCost: coversUsageEvent ? fixtures.cost.BY_MODEL_COST_ROWS : [] });
      }
      if (path === '/aiplatform/costs/unpriced' && method === 'GET') {
        return ok({ from, to, items: coversUsageEvent ? fixtures.cost.UNPRICED_ROWS : [] });
      }
      if (path === '/aiplatform/costs/projects' && method === 'GET') {
        // #144：keyword 项目名包含匹配（大小写不敏感；缺省不限；projectName null 行不命中）
        let rows = [...fixtures.cost.PROJECT_COST_ROWS];
        const keyword = (query.get('keyword') ?? '').trim().toLowerCase();
        if (keyword) rows = rows.filter(row => String(row.projectName ?? '').toLowerCase().includes(keyword));
        return json(route, 200, paginate(rows, query));
      }
      const costDetailMatch = path.match(/^\/aiplatform\/costs\/projects\/([^/]+)$/);
      if (costDetailMatch && method === 'GET') {
        const detail = fixtures.cost.PROJECT_COST_DETAILS[costDetailMatch[1]];
        // 查无此号 = 全零 total + 空结构（明确空态非 404——provider 契约）
        return ok(detail ?? fixtures.cost.ZERO_DETAIL(costDetailMatch[1]));
      }
    }

    // ---- 单价表域（#62）----
    if (fixtures.priceEntry && path === '/aiplatform/price-entries' && method === 'GET') {
      return json(route, 200, priceEntryListResponse(url.searchParams));
    }
    if (fixtures.priceEntry) {
      const meter404 = () =>
        json(route, 404, { code: 3006, message: '单价行不存在（METER_006）', data: null, requestId: 'e2e-mock', errors: null });
      const repriceMatch = path.match(/^\/aiplatform\/price-entries\/([^/]+)\/reprice$/);
      if (repriceMatch && method === 'POST') {
        const row = fixtures.priceEntry.PRICE_ENTRY_ROWS.find(r => r.id === repriceMatch[1]);
        if (!row) return meter404();
        if (state.failNextReprice) {
          state.failNextReprice = false;
          // 区间重叠（同键既有行交叠）：HTTP 409 + 数字业务码 3008（MET 域）+ 原文 message
          return json(route, 409, { code: 3008, message: '目标区间与既有单价行重叠（METER_008）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (state.failNextRepriceError) {
          // #129：400 METER_019／020／022（业务码 3019／3020／3022）——BFF 透传 provider 原文 message
          const code = state.failNextRepriceError;
          state.failNextRepriceError = null;
          const errors = {
            METER_019: { code: 3019, message: '单价计量单位数（每 N 个单位）必须为正整数' },
            METER_020: { code: 3020, message: '思考与安全审核 token 只记参考数，不单独定价' },
            METER_022: { code: 3022, message: '按次/按张计费项不分时段，单价行时段带须为空' }
          };
          const envelope = errors[code];
          if (envelope) {
            return json(route, 400, { code: envelope.code, message: envelope.message, data: null, requestId: 'e2e-mock', errors: null });
          }
        }
        const command = JSON.parse(route.request().postData() ?? '{}');
        return json(route, 200, { code: 200, message: 'ok', data: applyReprice(row, command), requestId: 'e2e-mock', errors: null });
      }
      const deactivateMatch = path.match(/^\/aiplatform\/price-entries\/([^/]+)\/deactivate$/);
      if (deactivateMatch && method === 'POST') {
        const row = fixtures.priceEntry.PRICE_ENTRY_ROWS.find(r => r.id === deactivateMatch[1]);
        if (!row) return meter404();
        return json(route, 200, { code: 200, message: 'ok', data: applyDeactivate(row), requestId: 'e2e-mock', errors: null });
      }
    }

    // ---- 时段规则域（#106；time-band-rules 4 端点——清单含历史版本分页 1-based、一单 N 窗口＝
    // 一个版本、改窗回执 closed/opened 双段、停用无 body；METER 域错误码原样透传） ----
    if (fixtures.timeBandRule && path === '/aiplatform/time-band-rules' && method === 'GET') {
      return json(route, 200, timeBandRuleListResponse(url.searchParams));
    }
    if (fixtures.timeBandRule && path === '/aiplatform/time-band-rules' && method === 'POST') {
      const command = JSON.parse(route.request().postData() ?? '{}');
      // 区间重叠自然裁决（同通道既有现行/交叠版本即拦——deepseek 现行在 ⇒ 首开 deepseek 必 409）
      const effectiveFrom = command.effectiveFrom ?? fixtures.timeBandRule.DEFAULT_EFFECTIVE_FROM;
      if (timeBandOverlap(command.provider, effectiveFrom)) {
        return json(route, 409, { code: 3008, message: '目标区间与既有规则版本重叠（METER_008）', data: null, requestId: 'e2e-mock', errors: null });
      }
      return json(route, 200, { code: 200, message: 'ok', data: applyTimeBandOpen(command), requestId: 'e2e-mock', errors: null });
    }
    if (fixtures.timeBandRule) {
      const meterRule404 = () =>
        json(route, 404, { code: 3015, message: '时段规则行不存在（METER_015）', data: null, requestId: 'e2e-mock', errors: null });
      const rewindowMatch = path.match(/^\/aiplatform\/time-band-rules\/([^/]+)\/rewindow$/);
      if (rewindowMatch && method === 'POST') {
        const row = fixtures.timeBandRule.TIME_BAND_RULE_ROWS.find(r => r.id === rewindowMatch[1]);
        if (!row) return meterRule404();
        if (state.failNextTimeBandRewindow) {
          state.failNextTimeBandRewindow = false;
          // 竞态：他端已改窗/停用（目标非当前行 409 METER_016）——透传 toast 断言靶
          return json(route, 409, { code: 3016, message: '目标行非当前版本成员（METER_016）', data: null, requestId: 'e2e-mock', errors: null });
        }
        const command = JSON.parse(route.request().postData() ?? '{}');
        // 关行时点自然裁决：新起点早于被关版本起点 400 METER_014
        const effectiveFrom = command.effectiveFrom ?? fixtures.timeBandRule.DEFAULT_EFFECTIVE_FROM;
        if (effectiveFrom < row.effectiveFrom) {
          return json(route, 400, { code: 3014, message: '新版本起点早于被关版本起点（METER_014）', data: null, requestId: 'e2e-mock', errors: null });
        }
        return json(route, 200, { code: 200, message: 'ok', data: applyTimeBandRewindow(row, command), requestId: 'e2e-mock', errors: null });
      }
      const deactivateBandMatch = path.match(/^\/aiplatform\/time-band-rules\/([^/]+)\/deactivate$/);
      if (deactivateBandMatch && method === 'POST') {
        const row = fixtures.timeBandRule.TIME_BAND_RULE_ROWS.find(r => r.id === deactivateBandMatch[1]);
        if (!row) return meterRule404();
        if (row.effectiveTo !== null) {
          // 目标非当前行 409 METER_016（自然裁决——历史行直调兜底；UI 不出按钮不可达）
          return json(route, 409, { code: 3016, message: '目标行非当前版本成员（METER_016）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (state.failNextTimeBandDeactivate) {
          state.failNextTimeBandDeactivate = false;
          return json(route, 409, { code: 3016, message: '目标行非当前版本成员（METER_016）', data: null, requestId: 'e2e-mock', errors: null });
        }
        return json(route, 200, { code: 200, message: 'ok', data: applyTimeBandDeactivate(row), requestId: 'e2e-mock', errors: null });
      }
    }

    // ---- 素材域（#63）----
    if (fixtures.material && path === '/aiplatform/materials' && method === 'GET') {
      return json(route, 200, materialListResponse(url.searchParams));
    }
    if (fixtures.material) {
      const knw404 = () =>
        json(route, 404, { code: 2005, message: '素材不存在（KNW_005）', data: null, requestId: 'e2e-mock', errors: null });
      const writeMatch = path.match(/^\/aiplatform\/materials\/([^/]+)\/(disable|enable)$/);
      if (writeMatch && method === 'POST') {
        const [, id, action] = writeMatch;
        const row = fixtures.material.MATERIAL_ROWS.find(r => r.id === id);
        if (!row) return knw404();
        if (state.failNextMaterialWrite) {
          state.failNextMaterialWrite = false;
          // 治理动作缺留痕头口径（KNW_006）：HTTP 400 + 数字业务码 2006 + 原文 message
          return json(route, 400, { code: 2006, message: '知识治理动作必须留痕（KNW_006）', data: null, requestId: 'e2e-mock', errors: null });
        }
        return json(route, 200, { code: 200, message: 'ok', data: applyMaterialToggle(row, action === 'enable'), requestId: 'e2e-mock', errors: null });
      }
      const deleteMatch = path.match(/^\/aiplatform\/materials\/([^/]+)$/);
      if (deleteMatch && method === 'DELETE') {
        const row = fixtures.material.MATERIAL_ROWS.find(r => r.id === deleteMatch[1]);
        if (!row) return knw404();
        if (state.failNextMaterialWrite) {
          state.failNextMaterialWrite = false;
          return knw404();
        }
        return json(route, 200, { code: 200, message: 'ok', data: applyMaterialDelete(row), requestId: 'e2e-mock', errors: null });
      }
      if (deleteMatch && method === 'GET') {
        const detail = fixtures.material.MATERIAL_DETAILS[deleteMatch[1]];
        if (detail) return json(route, 200, { code: 200, message: 'ok', data: detail, requestId: 'e2e-mock', errors: null });
        return knw404();
      }
    }

    // ---- 合同域（#87；#141 五维检索/详情独立页新字段/创建重建/六写口。
    // 守卫族自然裁决（ORD_020/021/022/024/025/027/028/031）＋failNextContractWrite 竞态注入；
    // 行·详情双端就地变异——列表刷新与详情回读均拿到新事实；keyword 覆盖合同号·项目名·所属用户
    // 显示名（所属用户经订单 fixtures 换算，大小写不敏感）----
    if (fixtures.contract) {
      const ord = (status, code, message) => ordError(route, status, code, message);
      const query = url.searchParams;
      if (path === '/aiplatform/contracts' && method === 'GET') {
        let rows = [...fixtures.contract.CONTRACT_ROWS];
        const status = query.get('status');
        if (status) {
          const codes = status.split(',').map(Number);
          rows = rows.filter(row => codes.includes(row.status));
        }
        const orderId = query.get('orderId');
        if (orderId) rows = rows.filter(row => row.orderId === orderId);
        const contractNo = query.get('contractNo');
        if (contractNo) rows = rows.filter(row => row.contractNo === contractNo);
        const keyword = (query.get('keyword') ?? '').trim().toLowerCase();
        if (keyword) {
          rows = rows.filter(row => {
            const matchedOrder =
              fixtures.order?.ORDER_DETAILS?.[row.orderId] ??
              fixtures.order?.ORDER_ROWS?.find(o => o.id === row.orderId);
            const ownerName = matchedOrder?.ownerDisplayName ?? '';
            return (
              String(row.contractNo ?? '').toLowerCase().includes(keyword) ||
              String(row.projectName ?? '').toLowerCase().includes(keyword) ||
              String(ownerName).toLowerCase().includes(keyword)
            );
          });
        }
        rows = filterByCreatedRange(rows, query);
        return json(route, 200, paginate(rows, query));
      }
      // 创建/重建（无请求体；先于 /{id} 与 /{id}/{action} 匹配——路径两段不互叠，稳妥起见置前）
      const contractCreateMatch = path.match(/^\/aiplatform\/contracts\/orders\/([^/]+)$/);
      if (contractCreateMatch && method === 'POST') {
        const result = applyContractCreate(contractCreateMatch[1]);
        if (result.error) return ord(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
      const contractMatch = path.match(/^\/aiplatform\/contracts\/([^/]+)(\/(advance|fail|withdraw|void|sign|record))?$/);
      if (contractMatch) {
        const [, id, , action] = contractMatch;
        const detail = fixtures.contract.CONTRACT_DETAILS[id];
        if (!detail) return ord(404, 5020, '合同不存在（ORD_020）');
        if (!action && method === 'GET') {
          return json(route, 200, { code: 200, message: 'ok', data: detail, requestId: 'e2e-mock', errors: null });
        }
        if (action && method === 'POST') {
          const command = JSON.parse(route.request().postData() ?? '{}');
          // 依据必填（ORD_022——前端必填先行拦截，此为 wire 诚实兜底）
          if (!command.basis || String(command.basis).trim() === '') {
            return ord(400, 5022, '操作依据不能为空白（ORD_022）');
          }
          // 竞态注入：双签门禁 ORD_027 兜底透传靶（按钮可观测门控之外的服务端裁决）
          if (state.failNextContractWrite) {
            state.failNextContractWrite = false;
            return ord(409, 5027, '双方签署位未均签，不可推进至签署完成（ORD_027）');
          }
          const basis = String(command.basis).trim();
          let result;
          if (action === 'advance') result = applyContractAdvance(id, basis);
          else if (action === 'fail') result = applyContractFail(id, basis);
          else if (action === 'withdraw') result = applyContractSide(id, 2, basis);
          else if (action === 'void') result = applyContractSide(id, 3, basis);
          else if (action === 'sign') {
            if (command.party !== 1 && command.party !== 2) {
              return ord(400, 400, 'party 取值非法（1=甲方 2=乙方）');
            }
            result = applyContractSign(id, command.party, basis);
          } else {
            result = applyContractRecord(id, command);
          }
          if (result.error) return ord(...result.error);
          return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
        }
      }
    }

    // ---- 付款核验域（#89；#140 计划详情顶层项目/归属人；#142 待核验清单第 6 端点——6 端点：计划详情读＋
    // 待核验节点清单读＋节点录入/核验/打回三写口＋凭证内容直出。
    // 守卫族 ORD_036/037/038/039/041/042/045 自然裁决＋failNext 注入（409 ORD_044 重录窗口/
    // 400 ORD_041 核验无效——写失败代表样 409/400）；plan/trails 就地变异——签内回读均拿到新事实）----
    if (fixtures.payment) {
      const ordPay = (status, code, message) => ordError(route, status, code, message);
      const planOf = orderId => fixtures.payment.PAYMENT_PLANS[orderId] ?? null;
      // 待核验节点清单（#142）：跨订单分页 1-based；服务端定序 submittedAt 升序（同刻 nodeId 升序）
      // ——fixtures 乱序存放，mock 排序后切片（端侧应原样呈现不重排）；空清单＝空页 200。
      if (path === '/aiplatform/payment-nodes/pending' && method === 'GET') {
        const rows = [...(fixtures.payment.PENDING_PAYMENT_NODES ?? [])].sort((a, b) => {
          if (a.submittedAt !== b.submittedAt) return a.submittedAt < b.submittedAt ? -1 : 1;
          return String(a.nodeId).localeCompare(String(b.nodeId));
        });
        return json(route, 200, paginate(rows, url.searchParams));
      }
      const planMatch = path.match(/^\/aiplatform\/orders\/([^/]+)\/payment-plan$/);
      if (planMatch && method === 'GET') {
        const d = planOf(planMatch[1]);
        if (d) return json(route, 200, { code: 200, message: 'ok', data: d, requestId: 'e2e-mock', errors: null });
        const orderKnown =
          Boolean(fixtures.order?.ORDER_DETAILS[planMatch[1]]) ||
          Boolean(fixtures.order?.ORDER_ROWS.some(r => r.id === planMatch[1]));
        if (!orderKnown) return ordPay(404, 5001, '订单不存在（ORD_001）');
        // 无计划＝尚无合同（正常态非错误——前端面板缺席 NEmpty；toast 透传由 onError 落）
        return ordPay(404, 5036, '该订单名下无付款计划（ORD_036）');
      }
      const nodesMatch = path.match(/^\/aiplatform\/orders\/([^/]+)\/payment-plan\/nodes$/);
      if (nodesMatch && method === 'POST') {
        const d = planOf(nodesMatch[1]);
        if (!d) return ordPay(404, 5036, '该订单名下无付款计划（ORD_036）');
        if (state.failNextPaymentNodes) {
          state.failNextPaymentNodes = false;
          // 重录窗口已关（注入代表样 409）：HTTP 409 + 数字业务码 5044 + 原文 message
          return ordPay(409, 5044, '支付活动已开始，不可重录付款节点（ORD_044）');
        }
        const result = applyPaymentNodes(d, JSON.parse(route.request().postData() ?? '{}'));
        if (result.error) return ordPay(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
      const nodeWriteMatch = path.match(/^\/aiplatform\/orders\/([^/]+)\/payment-nodes\/([^/]+)\/(verify|reject)$/);
      if (nodeWriteMatch && method === 'POST') {
        const d = planOf(nodeWriteMatch[1]);
        if (!d) return ordPay(404, 5036, '该订单名下无付款计划（ORD_036）');
        const command = JSON.parse(route.request().postData() ?? '{}');
        if (nodeWriteMatch[3] === 'verify') {
          if (state.failNextPaymentVerify) {
            state.failNextPaymentVerify = false;
            // 核验录入无效（注入代表样 400——前端正数/必填先行拦截，此为服务端裁决透传靶）
            return ordPay(400, 5041, '核验录入无效：实到金额须为正、实到时间必填（ORD_041）');
          }
          const result = applyPaymentVerify(d, nodeWriteMatch[2], command);
          if (result.error) return ordPay(...result.error);
          return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
        }
        const result = applyPaymentReject(d, nodeWriteMatch[2], command);
        if (result.error) return ordPay(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
      const voucherMatch = path.match(/^\/aiplatform\/payment-vouchers\/([^/]+)\/content$/);
      if (voucherMatch && method === 'GET') {
        const voucher = Object.values(fixtures.payment.PAYMENT_PLANS)
          .flatMap(d => d.plan.nodes)
          .flatMap(node => node.vouchers)
          .find(v => v.id === voucherMatch[1]);
        // 错误路径不走二进制（JSON 信封走 onError）；成功＝字节直出＋元数据行头透传
        if (!voucher) return ordPay(404, 5045, '付款凭证不存在（ORD_045）');
        return route.fulfill({
          status: 200,
          headers: {
            'content-type': voucher.contentType,
            'content-disposition': `attachment; filename="${voucher.fileName}"`
          },
          body: fixtures.payment.VOUCHER_BYTES
        });
      }
    }

    // ---- 供应商账号域（#88 初建／#123 改名；7 端点——清单无分页全量直出、providerKey 路径段寻址；守卫族
    // PRJ_065/067/069/072/076/077 自然裁决＋failNext 注入；对照 drawer 入库复用 POST /model-configs）----
    if (fixtures.providerAccount) {
      const prjErr = (status, code, message) =>
        json(route, status, { code, message, data: null, requestId: 'e2e-mock', errors: null });
      const prj404 = () => prjErr(404, 4065, '供应商账号不存在（PRJ_065）');
      const findProviderAccount = key => fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.find(r => r.providerKey === key);
      // ---- 余额提醒（#124）六操作——置前于单行 `/provider-accounts/{providerKey}` 匹配（balance-alert-* 同为单段）----
      if (path === '/aiplatform/provider-accounts/balances/refresh' && method === 'POST') {
        const at = fixtures.providerAccount.BALANCE_REFRESH_AT;
        for (const row of fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS) {
          if (!row.balanceQueryable) continue;
          const next =
            fixtures.providerAccount.BALANCE_REFRESH_RESULTS[row.providerKey] ?? fixtures.providerAccount.BALANCE_REFRESH_FALLBACK;
          Object.assign(row, next, { balanceCheckedAt: at });
        }
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.map(r => ({ ...r })),
          requestId: 'e2e-mock',
          errors: null
        });
      }
      if (path === '/aiplatform/provider-accounts/balance-alerts' && method === 'GET') {
        if (state.failNextBalanceAlerts) {
          state.failNextBalanceAlerts = false;
          return prjErr(500, 500, '余额告警查询失败，请稍后重试');
        }
        const settings = fixtures.providerAccount.BALANCE_ALERT_SETTINGS;
        const alerts = state.emptyBalanceAlerts
          ? []
          : fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.filter(r => r.balanceLow || r.balanceRed).map(r => ({
              providerKey: r.providerKey,
              balanceAmount: r.balanceAmount,
              balanceCurrency: r.balanceCurrency,
              balanceThreshold: r.balanceThreshold,
              low: r.balanceLow,
              red: r.balanceRed,
              checkedAt: r.balanceCheckedAt
            }));
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: { recipientEmail: settings.recipientEmail, alerts },
          requestId: 'e2e-mock',
          errors: null
        });
      }
      if (path === '/aiplatform/provider-accounts/balance-alert-traces' && method === 'GET') {
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: fixtures.providerAccount.BALANCE_ALERT_TRACES.map(t => ({ ...t })),
          requestId: 'e2e-mock',
          errors: null
        });
      }
      if (path === '/aiplatform/provider-accounts/balance-alert-settings' && method === 'GET') {
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: { ...fixtures.providerAccount.BALANCE_ALERT_SETTINGS },
          requestId: 'e2e-mock',
          errors: null
        });
      }
      if (path === '/aiplatform/provider-accounts/balance-alert-settings' && method === 'PUT') {
        if (state.failNextBalanceAlertSettingsError === 'PRJ_108') {
          state.failNextBalanceAlertSettingsError = null;
          return prjErr(400, 4108, '收件邮箱格式不正确（PRJ_108）');
        }
        if (state.failNextBalanceAlertSettingsError === 'PRJ_034') {
          state.failNextBalanceAlertSettingsError = null;
          return prjErr(400, 4034, '缺少操作者请求头（PRJ_034）');
        }
        const command = JSON.parse(route.request().postData() ?? '{}');
        const raw = command.recipientEmail;
        let nextEmail = raw === null || raw === undefined ? null : String(raw).trim();
        if (nextEmail === '') nextEmail = null;
        if (nextEmail !== null && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
          return prjErr(400, 4108, '收件邮箱格式不正确（PRJ_108）');
        }
        const settings = fixtures.providerAccount.BALANCE_ALERT_SETTINGS;
        const oldEmail = settings.recipientEmail;
        settings.recipientEmail = nextEmail;
        Object.assign(settings, fixtures.providerAccount.PROVIDER_ACCOUNT_WRITE_OPERATOR, {
          updatedAt: fixtures.providerAccount.PROVIDER_ACCOUNT_WRITE_AT
        });
        pushBalanceAlertTrace(1, '收件邮箱', null, oldEmail, nextEmail);
        return json(route, 200, { code: 200, message: 'ok', data: { ...settings }, requestId: 'e2e-mock', errors: null });
      }
      const balanceThresholdMatch = path.match(/^\/aiplatform\/provider-accounts\/([^/]+)\/balance-threshold$/);
      if (balanceThresholdMatch && method === 'PUT') {
        const row = findProviderAccount(balanceThresholdMatch[1]);
        if (!row) return prj404();
        if (state.failNextBalanceThresholdError) {
          const code = state.failNextBalanceThresholdError;
          state.failNextBalanceThresholdError = null;
          if (code === 'PRJ_065') return prjErr(404, 4065, '供应商账号不存在（PRJ_065）');
          if (code === 'PRJ_034') return prjErr(400, 4034, '缺少操作者请求头（PRJ_034）');
          return prjErr(400, 4107, '余额阈值必须大于 0（PRJ_107）');
        }
        const command = JSON.parse(route.request().postData() ?? '{}');
        const value = command.threshold;
        if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
          return prjErr(400, 4107, '余额阈值必须大于 0（PRJ_107）');
        }
        const oldThreshold = row.balanceThreshold;
        const nextThreshold = Math.round(value * 100) / 100;
        row.balanceThreshold = nextThreshold;
        pushBalanceAlertTrace(2, '阈值', row.providerKey, Number(oldThreshold).toFixed(2), nextThreshold.toFixed(2));
        return json(route, 200, { code: 200, message: 'ok', data: { ...row }, requestId: 'e2e-mock', errors: null });
      }
      if (path === '/aiplatform/provider-accounts' && method === 'GET') {
        return json(route, 200, { code: 200, message: 'ok', data: fixtures.providerAccount.PROVIDER_ACCOUNT_ROWS.map(r => ({ ...r })), requestId: 'e2e-mock', errors: null });
      }
      if (path === '/aiplatform/provider-accounts' && method === 'POST') {
        const result = applyProviderAccountCreate(JSON.parse(route.request().postData() ?? '{}'));
        if (result.error) return prjErr(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
      const remoteMatch = path.match(/^\/aiplatform\/provider-accounts\/([^/]+)\/remote-models$/);
      if (remoteMatch && method === 'POST') {
        const row = findProviderAccount(remoteMatch[1]);
        if (!row) return prj404();
        if (state.failNextRemotePull) {
          state.failNextRemotePull = false;
          // 上游不可用明确报错不静默（PRJ_077）：HTTP 502 + 数字业务码 4077 + 原文 message（透传 toast 靶）
          return prjErr(502, 4077, '远端模型清单拉取失败：上游服务不可用（PRJ_077）');
        }
        // 供应商账号 key 空 400 PRJ_076——无凭证不打上游（moonshot 未配置 key 态的自然守卫）
        if (!row.apiKeyMasked) return prjErr(400, 4076, '供应商账号未配置 apiKey，无法拉取远端清单（PRJ_076）');
        const catalog = fixtures.providerAccount.REMOTE_CATALOGS[row.providerKey];
        if (!catalog) return prj404();
        return json(route, 200, { code: 200, message: 'ok', data: JSON.parse(JSON.stringify(catalog)), requestId: 'e2e-mock', errors: null });
      }
      const tracesMatch = path.match(/^\/aiplatform\/provider-accounts\/([^/]+)\/traces$/);
      if (tracesMatch && method === 'GET') {
        // 留痕 append-only 跨行存活：行删后留痕仍可读（有痕即回）；无痕且无行＝从未有行 404
        const traces = fixtures.providerAccount.PROVIDER_ACCOUNT_TRACES[tracesMatch[1]];
        if (traces) return json(route, 200, { code: 200, message: 'ok', data: traces.map(t => ({ ...t })), requestId: 'e2e-mock', errors: null });
        if (!findProviderAccount(tracesMatch[1])) return prj404();
        return json(route, 200, { code: 200, message: 'ok', data: [], requestId: 'e2e-mock', errors: null });
      }
      const providerAccountMatch = path.match(/^\/aiplatform\/provider-accounts\/([^/]+)$/);
      if (providerAccountMatch && method === 'PUT') {
        const row = findProviderAccount(providerAccountMatch[1]);
        if (!row) return prj404();
        const result = applyProviderAccountUpdate(row, JSON.parse(route.request().postData() ?? '{}'));
        if (result.error) return prjErr(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
      if (providerAccountMatch && method === 'DELETE') {
        const row = findProviderAccount(providerAccountMatch[1]);
        if (!row) return prj404();
        if (state.failNextProviderDelete) {
          state.failNextProviderDelete = false;
          // 被配置/候选行引用（PRJ_072）：HTTP 409 + 数字业务码 4072 + 原文 message（注入竞态靶——
          // CONFIG_ROWS 自然守卫之外，先删配置再删供应商账号的时序窗）
          return prjErr(409, 4072, '该供应商账号仍被模型配置或候选行引用，先删除或改挂其下配置（PRJ_072）');
        }
        const result = applyProviderAccountDelete(row);
        if (result.error) return prjErr(...result.error);
        // DELETE 回执 data＝null（信封即回执）
        return json(route, 200, { code: 200, message: 'ok', data: null, requestId: 'e2e-mock', errors: null });
      }
      if (providerAccountMatch && method === 'GET') {
        const row = findProviderAccount(providerAccountMatch[1]);
        if (!row) return prj404();
        return json(route, 200, { code: 200, message: 'ok', data: { ...row }, requestId: 'e2e-mock', errors: null });
      }
      // 配置入库（对照 drawer 内嵌写口——跨域端点挂本域 fixtures 门控）
      if (path === '/aiplatform/model-configs' && method === 'POST') {
        if (state.failNextConfigCreate) {
          state.failNextConfigCreate = false;
          return prjErr(409, 4068, '配置语义键已存在（PRJ_068）');
        }
        const result = applyConfigCreate(JSON.parse(route.request().postData() ?? '{}'));
        if (result.error) return prjErr(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
    }

    // ---- 审核计数域（#126——BFF #157 镜像 aiplatform #715）：weekly-counts 单读口（四类审核记录
    // 按 UTC 周与类型聚合计数，按周倒序、同周类型升序；无数据 200 []）；type/from/to 均可缺省、
    // 未选不出站；from/to 半开 [from, to) UTC Instant；自然守卫 type 非法 400＋failNextSafetyRecordError
    // 注入 400/404 信封原文（透传 toast 靶）----
    if (fixtures.safetyRecord && path === '/aiplatform/safety-records/weekly-counts' && method === 'GET') {
      const srErr = (status, e) =>
        json(route, status, { code: e.code, message: e.message, data: null, requestId: 'e2e-mock', errors: null });
      if (state.failNextSafetyRecordError) {
        const key = state.failNextSafetyRecordError;
        state.failNextSafetyRecordError = null;
        if (key === '400') return srErr(400, fixtures.safetyRecord.SAFETY_RECORD_BAD_REQUEST_ERROR);
        if (key === '404') return srErr(404, fixtures.safetyRecord.SAFETY_RECORD_NOT_FOUND_ERROR);
      }
      const query = url.searchParams;
      let rows = fixtures.safetyRecord.SAFETY_RECORD_WEEKLY_COUNT_ROWS.map(r => ({ ...r }));
      const typeParam = query.get('type');
      if (typeParam !== null) {
        if (!/^[1-4]$/.test(typeParam)) {
          return srErr(400, fixtures.safetyRecord.SAFETY_RECORD_BAD_REQUEST_ERROR);
        }
        rows = rows.filter(r => r.type === Number(typeParam));
      }
      const from = query.get('from');
      const to = query.get('to');
      if (from || to) {
        const fromMs = from ? Date.parse(from) : null;
        const toMs = to ? Date.parse(to) : null;
        if ((from && Number.isNaN(fromMs)) || (to && Number.isNaN(toMs))) {
          return srErr(400, fixtures.safetyRecord.SAFETY_RECORD_BAD_REQUEST_ERROR);
        }
        rows = rows.filter(r => {
          const ws = Date.parse(`${r.weekStart}T00:00:00Z`);
          if (fromMs != null && ws < fromMs) return false;
          if (toMs != null && ws >= toMs) return false;
          return true;
        });
      }
      return json(route, 200, { code: 200, message: 'ok', data: rows, requestId: 'e2e-mock', errors: null });
    }

    // ---- 能力配置域（#125——BFF #149 镜像 aiplatform #708；两固定能力键 web_search/web_fetch，
    // 6 端点挂 /capability-configs：清单／候选队列／增／改／删／留痕；增/改/删回执＝整队列；
    // 守卫 PRJ_095/096/097/098/099/071 自然裁决＋failNextCapabilityError 注入（PRJ_034/095/096/097 透传靶）----
    if (fixtures.capabilityConfig) {
      const prjErr = (status, code, message) =>
        json(route, status, { code, message, data: null, requestId: 'e2e-mock', errors: null });
      const capabilityErrorMessages = {
        PRJ_034: [400, 4034, '缺少操作者请求头（PRJ_034）'],
        PRJ_071: [400, 4071, '候选供应商账号不存在，先建供应商账号行（PRJ_071）'],
        PRJ_095: [404, 4095, '能力配置不存在（PRJ_095）'],
        PRJ_096: [400, 4096, '候选供应商账号键必填（PRJ_096）'],
        PRJ_097: [404, 4097, '该队列序无候选（PRJ_097）'],
        PRJ_098: [400, 4098, '队列序越界——须为 1..队尾+1（PRJ_098）'],
        PRJ_099: [409, 4099, '同一能力队列内候选供应商账号不可重复（PRJ_099）']
      };
      if (state.failNextCapabilityError) {
        const injected = capabilityErrorMessages[state.failNextCapabilityError];
        state.failNextCapabilityError = null;
        if (injected) return prjErr(...injected);
      }
      if (path === '/aiplatform/capability-configs' && method === 'GET') {
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: fixtures.capabilityConfig.CAPABILITY_CONFIGS.map(cap => ({
            capabilityKey: cap.capabilityKey,
            displayName: cap.displayName,
            candidates: capabilitySnapshot(cap.candidates)
          })),
          requestId: 'e2e-mock',
          errors: null
        });
      }
      const capTracesMatch = path.match(/^\/aiplatform\/capability-configs\/([^/]+)\/traces$/);
      if (capTracesMatch && method === 'GET') {
        const cap = findCapability(capTracesMatch[1]);
        if (!cap) return prjErr(404, 4095, '能力配置不存在（PRJ_095）');
        const traces = fixtures.capabilityConfig.CAPABILITY_TRACES[capTracesMatch[1]] ?? [];
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: traces.map(t => ({ ...t })),
          requestId: 'e2e-mock',
          errors: null
        });
      }
      const capRowMatch = path.match(/^\/aiplatform\/capability-configs\/([^/]+)\/candidates\/(\d+)$/);
      if (capRowMatch && method === 'PUT') {
        const result = applyCapabilityUpdate(capRowMatch[1], Number(capRowMatch[2]), JSON.parse(route.request().postData() ?? '{}'));
        if (result.error) return prjErr(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
      if (capRowMatch && method === 'DELETE') {
        const result = applyCapabilityDelete(capRowMatch[1], Number(capRowMatch[2]));
        if (result.error) return prjErr(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
      const capCandidatesMatch = path.match(/^\/aiplatform\/capability-configs\/([^/]+)\/candidates$/);
      if (capCandidatesMatch && method === 'GET') {
        const cap = findCapability(capCandidatesMatch[1]);
        if (!cap) return prjErr(404, 4095, '能力配置不存在（PRJ_095）');
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: capabilitySnapshot(cap.candidates),
          requestId: 'e2e-mock',
          errors: null
        });
      }
      if (capCandidatesMatch && method === 'POST') {
        const result = applyCapabilityCreate(capCandidatesMatch[1], JSON.parse(route.request().postData() ?? '{}'));
        if (result.error) return prjErr(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
    }

    // ---- 模型配置域（#111——#554 改名替换档位域；6 端点——configKey 路径段寻址，清单无分页；
    // 守卫 PRJ_066/070/071/073 自然裁决＋failNextConfigDelete 注入；留痕跨行存活：行删后仍可读，
    // 未知键空清单 200）＋候选队列子资源（#139，5 端点挂 /model-configs/{configKey}/candidates——
    // 增/改/删回执同形＝整队列；守卫 PRJ_088/089/090/091/092 自然裁决）----
    if (fixtures.modelConfig) {
      const prjErr = (status, code, message) =>
        json(route, status, { code, message, data: null, requestId: 'e2e-mock', errors: null });
      const findConfig = key => fixtures.modelConfig.CONFIG_ROWS.find(r => r.configKey === key);
      if (path === '/aiplatform/model-configs' && method === 'GET') {
        // 删除后清单/留痕并发回读的竞态靶：延迟下一次清单，让删除痕先可达（#90 review 回归）
        if (state.delayNextConfigList) {
          state.delayNextConfigList = false;
          await sleep(1000);
        }
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: fixtures.modelConfig.CONFIG_ROWS.map(r => ({ ...r })),
          requestId: 'e2e-mock',
          errors: null
        });
      }
      // ---- 候选队列子资源（先于 /traces 与单行匹配——路径更长优先）----
      const candidateTracesMatch = path.match(/^\/aiplatform\/model-configs\/([^/]+)\/candidates\/traces$/);
      if (candidateTracesMatch && method === 'GET') {
        const traces = fixtures.modelConfig.CANDIDATE_TRACES[candidateTracesMatch[1]] ?? [];
        return json(route, 200, { code: 200, message: 'ok', data: traces.map(t => ({ ...t })), requestId: 'e2e-mock', errors: null });
      }
      const candidateRowMatch = path.match(/^\/aiplatform\/model-configs\/([^/]+)\/candidates\/(\d+)$/);
      if (candidateRowMatch && method === 'PUT') {
        const configKey = candidateRowMatch[1];
        if (!findConfig(configKey)) return prjErr(404, 4066, '配置不存在（PRJ_066）');
        const result = applyCandidateUpdate(configKey, Number(candidateRowMatch[2]), JSON.parse(route.request().postData() ?? '{}'));
        if (result.error) return prjErr(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
      if (candidateRowMatch && method === 'DELETE') {
        const configKey = candidateRowMatch[1];
        if (!findConfig(configKey)) return prjErr(404, 4066, '配置不存在（PRJ_066）');
        const result = applyCandidateDelete(configKey, Number(candidateRowMatch[2]));
        if (result.error) return prjErr(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
      const candidatesMatch = path.match(/^\/aiplatform\/model-configs\/([^/]+)\/candidates$/);
      if (candidatesMatch && method === 'GET') {
        const configKey = candidatesMatch[1];
        if (!findConfig(configKey)) return prjErr(404, 4066, '配置不存在（PRJ_066）');
        const queue = (fixtures.modelConfig.CANDIDATE_QUEUES[configKey] ?? []).map(r => ({ ...r })).sort((a, b) => a.priority - b.priority);
        return json(route, 200, { code: 200, message: 'ok', data: queue, requestId: 'e2e-mock', errors: null });
      }
      if (candidatesMatch && method === 'POST') {
        const configKey = candidatesMatch[1];
        if (!findConfig(configKey)) return prjErr(404, 4066, '配置不存在（PRJ_066）');
        const result = applyCandidateCreate(configKey, JSON.parse(route.request().postData() ?? '{}'));
        if (result.error) return prjErr(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
      const configTracesMatch = path.match(/^\/aiplatform\/model-configs\/([^/]+)\/traces$/);
      if (configTracesMatch && method === 'GET') {
        const traces = fixtures.modelConfig.CONFIG_TRACES[configTracesMatch[1]] ?? [];
        return json(route, 200, { code: 200, message: 'ok', data: traces.map(t => ({ ...t })), requestId: 'e2e-mock', errors: null });
      }
      const configMatch = path.match(/^\/aiplatform\/model-configs\/([^/]+)$/);
      if (configMatch && method === 'PUT') {
        const row = findConfig(configMatch[1]);
        if (!row) return prjErr(404, 4066, '配置不存在（PRJ_066）');
        const result = applyConfigUpdate(row, JSON.parse(route.request().postData() ?? '{}'));
        if (result.error) return prjErr(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: result.receipt, requestId: 'e2e-mock', errors: null });
      }
      if (configMatch && method === 'DELETE') {
        const row = findConfig(configMatch[1]);
        if (!row) return prjErr(404, 4066, '配置不存在（PRJ_066）');
        if (state.failNextConfigDelete) {
          state.failNextConfigDelete = false;
          return prjErr(409, 4073, '配置仍被智能体配置绑定，先改绑或清空绑定（PRJ_073）');
        }
        const result = applyConfigDelete(row);
        if (result.error) return prjErr(...result.error);
        return json(route, 200, { code: 200, message: 'ok', data: null, requestId: 'e2e-mock', errors: null });
      }
      if (configMatch && method === 'GET') {
        const row = findConfig(configMatch[1]);
        if (!row) return prjErr(404, 4066, '配置不存在（PRJ_066）');
        return json(route, 200, { code: 200, message: 'ok', data: { ...row }, requestId: 'e2e-mock', errors: null });
      }
    }

    // ---- 技能域（#67；清单无分页全量直出、id＝opaque 串两形制路径段）----
    if (fixtures.skill) {
      const skl404 = () =>
        json(route, 404, { code: 7001, message: '技能不存在（SKL_001）', data: null, requestId: 'e2e-mock', errors: null });
      // ---- 指派域（#68；每槽位一个 GET/PUT——先于 /skills/{id} 匹配。GET/PUT 回执同形
      // {slot, skills[]}；PUT 整包替换 skillIds 就地变异（回读如实）、停用行照常随行返回）----
      const assignmentMatch = path.match(/^\/aiplatform\/skills\/assignments\/([^/]+)$/);
      if (assignmentMatch) {
        const slot = assignmentMatch[1];
        if (!fixtures.skill.ASSIGN_SLOTS.includes(slot)) {
          return json(route, 404, { code: 7010, message: '未知职能槽位（SKL_010）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (method === 'PUT') {
          if (state.failNextSkillAssign) {
            state.failNextSkillAssign = false;
            // 内置柄不可指派（SKL_011）：HTTP 400 + 数字业务码 7011 + 原文 message（失败注入代表样——
            // 页面选项集已排除 builtin，此分支模拟 provider 侧裁决的透传 toast 断言）
            return json(route, 400, { code: 7011, message: '内置技能不可指派，装配按配置挂载（SKL_011）', data: null, requestId: 'e2e-mock', errors: null });
          }
          const command = JSON.parse(route.request().postData() ?? '{}');
          fixtures.skill.SKILL_ASSIGNMENTS[slot] = command.skillIds ?? [];
        }
        const skills = fixtures.skill.SKILL_ASSIGNMENTS[slot]
          .map(id => fixtures.skill.SKILL_ROWS.find(row => row.id === id))
          .filter(Boolean)
          .map(row => ({ ...row }));
        return json(route, 200, { code: 200, message: 'ok', data: { slot, skills }, requestId: 'e2e-mock', errors: null });
      }
      // ---- 边缘调用点（#91；#118 四把含 refinement 删 precheck、窄命令体仅 modelConfigKey）----
      const edgeConfigMatch = path.match(/^\/aiplatform\/agent-configs\/edge\/([^/]+)(\/traces)?$/);
      if (edgeConfigMatch) {
        const key = edgeConfigMatch[1];
        if (!fixtures.skill.EDGE_KEYS.includes(key)) {
          return json(route, 404, { code: 4064, message: '边缘调用点不存在（PRJ_064）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (edgeConfigMatch[2] === '/traces' && method === 'GET') {
          return json(route, 200, { code: 200, message: 'ok', data: fixtures.skill.EDGE_TRACES[key].map(t => ({ ...t })), requestId: 'e2e-mock', errors: null });
        }
        if (method === 'PUT') applyEdgeModelUpdate(key, JSON.parse(route.request().postData() ?? '{}'));
        return json(route, 200, { code: 200, message: 'ok', data: { ...fixtures.skill.EDGE_CONFIGS[key] }, requestId: 'e2e-mock', errors: null });
      }
      // ---- 智能体配置域（#69；#118 两座＋13 件读面＋4 件全量 PUT＋12 件留痕；#127 23 件读面／
      // 8 件全量 PUT／20 件留痕／工具双槽位＋槽位级写口）----
      const agentConfigMatch = path.match(/^\/aiplatform\/agent-configs\/([^/]+)(\/traces)?$/);
      if (agentConfigMatch) {
        const key = agentConfigMatch[1];
        if (!fixtures.skill.AGENT_KEYS.includes(key)) {
          // 未知键（PRJ_033＝4033）：前端两键固定不可达——防御语义
          return json(route, 404, { code: 4033, message: '智能体不存在（PRJ_033）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (agentConfigMatch[2] === '/traces' && method === 'GET') {
          const traces = fixtures.skill.AGENT_TRACES[key] ?? [];
          return json(route, 200, { code: 200, message: 'ok', data: traces.map(t => ({ ...t })), requestId: 'e2e-mock', errors: null });
        }
        if (method === 'PUT') {
          const command = JSON.parse(route.request().postData() ?? '{}');
          if (state.failNextAgentConfigMissingConfig) {
            state.failNextAgentConfigMissingConfig = false;
            return json(route, 400, { code: 4074, message: '绑定的模型配置不存在：pro（先在模型配置面建行）（PRJ_074）', data: null, requestId: 'e2e-mock', errors: null });
          }
          if (state.failNextAgentConfigDisabledConfig) {
            state.failNextAgentConfigDisabledConfig = false;
            return json(route, 400, { code: 4075, message: '绑定的模型配置已停用：legacy-pro（启用该配置或改绑其他配置）（PRJ_075）', data: null, requestId: 'e2e-mock', errors: null });
          }
          if (state.failNextAgentConfigUpdate) {
            state.failNextAgentConfigUpdate = false;
            // 操作者缺留痕头（PRJ_034）：HTTP 400 + 数字业务码 4034 + 原文 message（失败注入代表样）
            return json(route, 400, { code: 4034, message: '操作者不能为空（PRJ_034）', data: null, requestId: 'e2e-mock', errors: null });
          }
          if (state.failNextAgentConfigDecimalLimit) {
            state.failNextAgentConfigDecimalLimit = false;
            // 生成上限小数（PRJ_093＝4093）：HTTP 400 + 原文 message（失败注入代表样）
            return json(route, 400, { code: 4093, message: '生成上限写法不对：轮数上限收到 1.5——必须是整数（不限写 0、清空不传）（PRJ_093）', data: null, requestId: 'e2e-mock', errors: null });
          }
          const badLimit = firstDecimalLimit(command);
          if (badLimit) {
            // 自然整性守卫（provider intLimit/longLimit 镜像）——小数 400 PRJ_093 原文
            return json(route, 400, { code: 4093, message: `生成上限写法不对：${badLimit.label}收到 ${badLimit.value}——必须是整数（不限写 0、清空不传）（PRJ_093）`, data: null, requestId: 'e2e-mock', errors: null });
          }
          applyAgentConfigUpdate(key, command);
        }
        return json(route, 200, { code: 200, message: 'ok', data: { ...fixtures.skill.AGENT_CONFIGS[key] }, requestId: 'e2e-mock', errors: null });
      }
      if (path === '/aiplatform/agent-tools' && method === 'GET') {
        return json(route, 200, { code: 200, message: 'ok', data: agentToolSlots(), requestId: 'e2e-mock', errors: null });
      }
      const agentToolSlotMatch = path.match(/^\/aiplatform\/agent-tools\/([^/]+)\/([^/]+)$/);
      const agentToolLegacyMatch = path.match(/^\/aiplatform\/agent-tools\/([^/]+)$/);
      if ((agentToolSlotMatch || agentToolLegacyMatch) && method === 'PUT') {
        const slot = agentToolSlotMatch ? agentToolSlotMatch[1] : 'main';
        const toolName = agentToolSlotMatch ? agentToolSlotMatch[2] : agentToolLegacyMatch[1];
        const block = fixtures.skill.AGENT_TOOL_SLOTS.find(b => b.slot === slot);
        const known = block?.tools.find(tool => tool.name === toolName);
        if (!known) {
          // 未知槽位/工具（PRJ_035＝4035）——前端按清单寻址不可达，防御语义
          return json(route, 404, { code: 4035, message: '工具不存在（PRJ_035）', data: null, requestId: 'e2e-mock', errors: null });
        }
        const command = JSON.parse(route.request().postData() ?? '{}');
        if (known.kind !== 'ENHANCEMENT') {
          // 骨架/harness 内建结构性锁死（PRJ_036＝4036）——前端对非增强行 disabled 恒开，不可达透传
          return json(route, 403, { code: 4036, message: '该工具不开放开关（PRJ_036）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (command.enabled == null) {
          // 目标态缺省无语义（PRJ_037＝4037）——前端必传，不可达透传
          return json(route, 400, { code: 4037, message: '开关目标态必填（PRJ_037）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (state.failNextAgentToolError) {
          const errCode = state.failNextAgentToolError;
          state.failNextAgentToolError = null;
          const errs = {
            PRJ_034: [400, 4034, '操作者不能为空（PRJ_034）'],
            PRJ_035: [404, 4035, '工具不存在（PRJ_035）'],
            PRJ_036: [403, 4036, '该工具不开放开关（PRJ_036）'],
            PRJ_037: [400, 4037, '开关目标态必填（PRJ_037）']
          };
          const [st, code, message] = errs[errCode];
          return json(route, st, { code, message, data: null, requestId: 'e2e-mock', errors: null });
        }
        if (state.failNextAgentToolToggle) {
          state.failNextAgentToolToggle = false;
          // 失败注入代表样（403 PRJ_036）——透传 toast＋受控开关视觉态回滚断言锚
          return json(route, 403, { code: 4036, message: '该工具不开放开关（PRJ_036）', data: null, requestId: 'e2e-mock', errors: null });
        }
        if (state.delayNextAgentToolToggleMs) {
          await sleep(state.delayNextAgentToolToggleMs);
          state.delayNextAgentToolToggleMs = 0;
        }
        // 槽位级窄幅写口（provider toggleTool 镜像）：只动目标槽位目标开关列、其余值面原样携带
        applyAgentConfigUpdate(slot, {
          ...agentFacets(slot),
          [toolName === 'web_search' ? 'webSearchEnabled' : 'fetchUrlEnabled']: command.enabled
        });
        return json(route, 200, { code: 200, message: 'ok', data: { ...known, enabled: command.enabled }, requestId: 'e2e-mock', errors: null });
      }
      if (path === '/aiplatform/skills' && method === 'GET') {
        return json(route, 200, { code: 200, message: 'ok', data: fixtures.skill.SKILL_ROWS.map(row => ({ ...row })), requestId: 'e2e-mock', errors: null });
      }
      if (path === '/aiplatform/skills/install' && method === 'POST') {
        if (state.failNextSkillInstall) {
          state.failNextSkillInstall = false;
          // 克隆失败/超时（安装失败族 SKL_004）：HTTP 502 + 数字业务码 7004 + 原文 message
          return json(route, 502, { code: 7004, message: '技能仓库克隆失败或超时（SKL_004）', data: null, requestId: 'e2e-mock', errors: null });
        }
        const command = JSON.parse(route.request().postData() ?? '{}');
        return json(route, 200, { code: 200, message: 'ok', data: applySkillInstall(command), requestId: 'e2e-mock', errors: null });
      }
      if (path === '/aiplatform/skills/update' && method === 'POST') {
        if (state.failNextSkillUpdate) {
          state.failNextSkillUpdate = false;
          // 远端已删且有指派在身（SKL_013）：HTTP 409 + 数字业务码 7013 + 原文 message（整体拒绝）
          return json(route, 409, { code: 7013, message: '远端已删除且被指派的技能无法移除，更新被整体拒绝（SKL_013）', data: null, requestId: 'e2e-mock', errors: null });
        }
        const command = JSON.parse(route.request().postData() ?? '{}');
        return json(route, 200, { code: 200, message: 'ok', data: applySkillUpdate(command.sourcePackage ?? ''), requestId: 'e2e-mock', errors: null });
      }
      if (path === '/aiplatform/skills/update-traces' && method === 'GET') {
        const sourcePackage = url.searchParams.get('sourcePackage') ?? '';
        const traces = fixtures.skill.UPDATE_TRACES[sourcePackage] ?? [];
        return json(route, 200, { code: 200, message: 'ok', data: traces.map(trace => ({ ...trace })), requestId: 'e2e-mock', errors: null });
      }
      const sklToggleMatch = path.match(/^\/aiplatform\/skills\/([^/]+)\/(disable|enable)$/);
      if (sklToggleMatch && method === 'POST') {
        // #145：技能柄路径段 URL 编码（builtin: 前缀）；解码还原 opaque 原值再匹配 fixtures
        const toggleId = decodeURIComponent(sklToggleMatch[1]);
        const row = fixtures.skill.SKILL_ROWS.find(r => r.id === toggleId);
        if (!row) return skl404();
        if (state.failNextSkillWrite) {
          state.failNextSkillWrite = false;
          // 写操作缺留痕头（SKL_009）：HTTP 400 + 数字业务码 7009 + 原文 message
          return json(route, 400, { code: 7009, message: '技能库写操作必须留痕（SKL_009）', data: null, requestId: 'e2e-mock', errors: null });
        }
        return json(route, 200, { code: 200, message: 'ok', data: applySkillToggle(row, sklToggleMatch[2] === 'enable'), requestId: 'e2e-mock', errors: null });
      }
      const sklIdMatch = path.match(/^\/aiplatform\/skills\/([^/]+)$/);
      if (sklIdMatch && method === 'DELETE') {
        const deleteId = decodeURIComponent(sklIdMatch[1]);
        const row = fixtures.skill.SKILL_ROWS.find(r => r.id === deleteId);
        if (!row) return skl404();
        if (state.failNextSkillUninstall) {
          state.failNextSkillUninstall = false;
          // 有指派在身（SKL_008）：HTTP 409 + 数字业务码 7008 + 原文 message（先解绑再卸）
          return json(route, 409, { code: 7008, message: '技能有指派在身，先解绑再卸载（SKL_008）', data: null, requestId: 'e2e-mock', errors: null });
        }
        return json(route, 200, { code: 200, message: 'ok', data: applySkillUninstall(row), requestId: 'e2e-mock', errors: null });
      }
      if (sklIdMatch && method === 'GET') {
        const detail = fixtures.skill.SKILL_DETAILS[decodeURIComponent(sklIdMatch[1])];
        if (detail) return json(route, 200, { code: 200, message: 'ok', data: detail, requestId: 'e2e-mock', errors: null });
        return skl404();
      }
    }
    // ---- 沉淀草稿域（#102 初建；#119 增量——15/22 字段含来源回溯四件、删 inflightSlot 与 KNW_012、
    // slot 三把 main/executor/refinement；守卫自然裁决：已审结 409 KNW_009、拒绝空白 400 KNW_010、
    // kind 非法 400 KNW_011、未寻址 404 KNW_008；failNext 注入＝KNW_009/010 透传靶）----
    if (fixtures.sedimentDraft && path === '/aiplatform/sediment-drafts' && method === 'GET') {
      return json(route, 200, sedimentDraftListResponse(url.searchParams));
    }
    if (fixtures.sedimentDraft) {
      const sedMatch = path.match(/^\/aiplatform\/sediment-drafts\/([^/]+)(\/(activate|reject|relabel))?$/);
      if (sedMatch) {
        const knw = (status, code, message) => json(route, status, { code, message, data: null, requestId: 'e2e-mock', errors: null });
        const row = fixtures.sedimentDraft.SEDIMENT_DRAFT_ROWS.find(r => r.id === sedMatch[1]);
        const detail = sedimentDetailOf(sedMatch[1]);
        if (!row || !detail) {
          return knw(404, 2008, '沉淀草稿不存在（KNW_008）');
        }
        if (sedMatch[3] === 'activate' && method === 'POST') {
          if (state.failNextSedimentActivate) {
            state.failNextSedimentActivate = false;
            return knw(409, 2009, '草稿已审结，不可重复处置（KNW_009）');
          }
          if (row.status !== 1) {
            return knw(409, 2009, '草稿已审结，不可重复处置（KNW_009）');
          }
          return json(route, 200, { code: 200, message: 'ok', data: applySedimentTerminal(row, false), requestId: 'e2e-mock', errors: null });
        }
        if (sedMatch[3] === 'reject' && method === 'POST') {
          const command = JSON.parse(route.request().postData() ?? '{}');
          if (!command.reason || String(command.reason).trim() === '') {
            return knw(400, 2010, '拒绝理由不能为空白（KNW_010）');
          }
          if (state.failNextSedimentReject) {
            state.failNextSedimentReject = false;
            return knw(400, 2010, '拒绝理由不能为空白（KNW_010）');
          }
          if (row.status !== 1) {
            return knw(409, 2009, '草稿已审结，不可重复处置（KNW_009）');
          }
          return json(route, 200, { code: 200, message: 'ok', data: applySedimentTerminal(row, true, String(command.reason).trim()), requestId: 'e2e-mock', errors: null });
        }
        if (sedMatch[3] === 'relabel' && method === 'POST') {
          const command = JSON.parse(route.request().postData() ?? '{}');
          const kind = String(command.kind ?? '');
          if (!['CASE', 'MODULE', 'RULE'].includes(kind)) {
            return knw(400, 2011, '沉淀类别非法（KNW_011）——合法取值 CASE/MODULE/RULE');
          }
          if (state.failNextSedimentRelabel) {
            state.failNextSedimentRelabel = false;
            return knw(409, 2009, '草稿已审结，不可重复处置（KNW_009）');
          }
          if (row.status !== 1) {
            return knw(409, 2009, '草稿已审结，不可重复处置（KNW_009）');
          }
          // 同类别幂等 no-op（不翻状态——回执照旧）
          if (row.kind === kind) {
            return json(route, 200, { code: 200, message: 'ok', data: { ...detail }, requestId: 'e2e-mock', errors: null });
          }
          return json(route, 200, { code: 200, message: 'ok', data: applySedimentRelabel(row, kind), requestId: 'e2e-mock', errors: null });
        }
        if (!sedMatch[3] && method === 'GET') {
          return json(route, 200, { code: 200, message: 'ok', data: { ...detail }, requestId: 'e2e-mock', errors: null });
        }
        }
      }

    // ---- 平台用户域（#137——五读口＋用户路径三动账写口；旧混合写口 /billing/* 不在此域）----
    if (fixtures.user && path === '/aiplatform/users' && method === 'GET') {
      let rows = [...fixtures.user.USERS];
      const keyword = (url.searchParams.get('keyword') ?? '').trim().toLowerCase();
      if (keyword) {
        rows = rows.filter(row => {
          const nameHit = String(row.displayName ?? '').toLowerCase().includes(keyword);
          const idHit = (row.loginIdentifiers ?? []).some(item =>
            String(item.identifier ?? '').toLowerCase().includes(keyword)
          );
          return nameHit || idHit;
        });
      }
      // 新在前（TSID 倒序，服务端定死）——fixture 按 accountId 倒序维护，mock 不重排
      return json(route, 200, paginate(rows, url.searchParams));
    }
    if (fixtures.user) {
      const userBillingEntriesMatch = path.match(/^\/aiplatform\/users\/([^/]+)\/billing\/entries$/);
      if (userBillingEntriesMatch && method === 'GET') {
        const accountId = userBillingEntriesMatch[1];
        const rows = fixtures.user.USER_BILLING_ENTRIES.filter(row => row.accountId === accountId);
        return json(route, 200, paginate(rows, url.searchParams));
      }
      const userBillingActionsMatch = path.match(/^\/aiplatform\/users\/([^/]+)\/billing\/actions$/);
      if (userBillingActionsMatch && method === 'GET') {
        const accountId = userBillingActionsMatch[1];
        const rows = fixtures.user.USER_BILLING_ACTIONS.filter(row => row.accountId === accountId);
        return json(route, 200, paginate(rows, url.searchParams));
      }
      const userBillingWriteMatch = path.match(
        /^\/aiplatform\/users\/([^/]+)\/billing\/(grant|manual-topups|adjustments)$/
      );
      if (userBillingWriteMatch && method === 'POST') {
        const [, accountId, action] = userBillingWriteMatch;
        const user = findUser(accountId);
        const fail = (status, code, message) =>
          json(route, status, { code, message, data: null, requestId: 'e2e-mock', errors: null });
        if (!user) return fail(404, 6004, '账号不存在（IDN_004）');
        if (state.failNextUserBillingError) {
          const err = USER_BILLING_ERRORS[state.failNextUserBillingError] ?? USER_BILLING_ERRORS['BILL_028'];
          state.failNextUserBillingError = null;
          return fail(err.status, err.code, err.message);
        }
        const command = JSON.parse(route.request().postData() ?? '{}');
        const str = value => (value == null ? '' : String(value).trim());
        const ok = data => json(route, 200, { code: 200, message: 'ok', data, requestId: 'e2e-mock', errors: null });

        if (action === 'grant') {
          if (
            command.amountFen == null ||
            !Number.isInteger(Number(command.amountFen)) ||
            Number(command.amountFen) <= 0
          ) {
            return fail(400, 8002, '赠送金额须为正整数（分）（BILL_002）');
          }
          if (str(command.note).length > 500) return fail(400, 8006, '备注超过 500 字（BILL_006）');
          return ok(applyUserBilling(accountId, user, 'grant', command));
        }
        if (action === 'manual-topups') {
          if (command.receivedAmountFen == null || !str(command.receivedAt) || !str(command.evidence)) {
            return fail(400, 8021, '手动充值实到金额、到账时间与依据均为必填（BILL_021）');
          }
          if (
            !Number.isInteger(Number(command.receivedAmountFen)) ||
            Number(command.receivedAmountFen) <= 0
          ) {
            return fail(400, 8002, '实到金额须为正整数（分）（BILL_002）');
          }
          if (str(command.evidence).length > 500 || str(command.note).length > 500) {
            return fail(400, 8006, '备注或依据超过 500 字（BILL_006）');
          }
          return ok(applyUserBilling(accountId, user, 'manualTopup', command));
        }
        const delta = Number(command.delta);
        if (command.delta == null || !Number.isInteger(delta) || delta === 0) {
          return fail(400, 8003, '调整额须为非零带符号金额（分）（BILL_003）');
        }
        if (!str(command.reason)) return fail(400, 8005, '余额调整原因必填（BILL_005）');
        if (str(command.reason).length > 500) return fail(400, 8006, '原因超过 500 字（BILL_006）');
        return ok(applyUserBilling(accountId, user, 'adjust', command));
      }
      const userProjectsMatch = path.match(/^\/aiplatform\/users\/([^/]+)\/projects$/);
      if (userProjectsMatch && method === 'GET') {
        const rows = fixtures.user.USER_PROJECTS?.[userProjectsMatch[1]] ?? [];
        return json(route, 200, paginate(rows, url.searchParams));
      }
      const userDetailMatch = path.match(/^\/aiplatform\/users\/([^/]+)$/);
      if (userDetailMatch && method === 'GET') {
        const user = findUser(userDetailMatch[1]);
        if (!user) {
          return json(route, 404, {
            code: 6004,
            message: '账号不存在（IDN_004）',
            data: null,
            requestId: 'e2e-mock',
            errors: null
          });
        }
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: userDetailOf(user),
          requestId: 'e2e-mock',
          errors: null
        });
      }
    }

    // ---- 余额与流水域（#139——新叶 381：余额池／流水／操作记录／计费参数四读口＋参数写口；旧混合写口不在此域）----
    if (fixtures.billing) {
      if (path === '/aiplatform/billing/pools' && method === 'GET') {
        let rows = [...fixtures.billing.BILLING_POOLS];
        const kind = url.searchParams.get('kind');
        if (kind) rows = rows.filter(row => String(row.kind) === kind);
        const keyword = (url.searchParams.get('keyword') ?? '').trim().toLowerCase();
        if (keyword) {
          rows = rows.filter(row => {
            const poolName = (row.kind === 1 ? row.accountName : row.projectName) ?? '';
            const nameHit = String(poolName).toLowerCase().includes(keyword);
            const loginHit =
              row.kind === 1 &&
              (fixtures.billing.ACCOUNT_LOGINS?.[row.accountId] ?? []).some(login =>
                String(login).toLowerCase().includes(keyword)
              );
            return nameHit || loginHit;
          });
        }
        return json(route, 200, paginate(rows, url.searchParams));
      }
      if (path === '/aiplatform/billing/entries' && method === 'GET') {
        let rows = [...fixtures.billing.BILLING_ENTRIES];
        const poolId = url.searchParams.get('poolId');
        const accountId = url.searchParams.get('accountId');
        const projectId = url.searchParams.get('projectId');
        const kind = url.searchParams.get('kind');
        if (poolId) rows = rows.filter(row => row.poolId === poolId);
        if (accountId) rows = rows.filter(row => row.accountId === accountId);
        if (projectId) rows = rows.filter(row => row.projectId === projectId);
        if (kind) rows = rows.filter(row => String(row.kind) === kind);
        return json(route, 200, paginate(rows, url.searchParams));
      }
      if (path === '/aiplatform/billing/actions' && method === 'GET') {
        let rows = [...fixtures.billing.BILLING_ACTIONS];
        const actionType = url.searchParams.get('actionType');
        if (actionType) rows = rows.filter(row => String(row.actionType) === actionType);
        const accountId = url.searchParams.get('accountId');
        if (accountId) rows = rows.filter(row => row.accountId === accountId);
        const projectId = url.searchParams.get('projectId');
        if (projectId) rows = rows.filter(row => row.projectId === projectId);
        return json(route, 200, paginate(rows, url.searchParams));
      }
      if (path === '/aiplatform/billing/params' && method === 'GET') {
        return json(route, 200, {
          code: 200,
          message: 'ok',
          data: fixtures.billing.BILLING_PARAMS.map(row => ({ ...row })),
          requestId: 'e2e-mock',
          errors: null
        });
      }
      const billingParamMatch = path.match(/^\/aiplatform\/billing\/params\/([^/]+)$/);
      if (billingParamMatch && method === 'POST') {
        const paramKey = decodeURIComponent(billingParamMatch[1]);
        const fail = (status, code, message) =>
          json(route, status, { code, message, data: null, requestId: 'e2e-mock', errors: null });
        if (state.failNextBillingParamError) {
          const errMap = {
            BILL_016: { status: 400, code: 8016, message: '参数值须为正数（BILL_016）' },
            BILL_028: { status: 400, code: 8028, message: '操作者信息缺失（BILL_028）' }
          };
          const err = errMap[state.failNextBillingParamError] ?? errMap.BILL_016;
          state.failNextBillingParamError = null;
          return fail(err.status, err.code, err.message);
        }
        const command = JSON.parse(route.request().postData() ?? '{}');
        const value = Number(command.value);
        if (command.value == null || !Number.isFinite(value) || value <= 0) {
          return fail(400, 8016, '参数值须为正数（BILL_016）');
        }
        const row = fixtures.billing.BILLING_PARAMS.find(item => item.paramKey === paramKey);
        if (!row) {
          return fail(404, 8015, '计费参数不存在（BILL_015）');
        }
        row.paramValue = value;
        row.operatorId = '1';
        row.operatorName = 'E2E Mock';
        row.updatedAt = '2026-12-30T10:30:00';
        return json(route, 200, { code: 200, message: 'ok', data: null, requestId: 'e2e-mock', errors: null });
      }
    }

    // 其余接口（本票范围外）benign 空成功，避免守卫/其他模块炸掉
    return json(route, 200, { code: 200, message: 'ok', data: null, requestId: 'e2e-mock', errors: null });
  });

  return { calls, state };
}
