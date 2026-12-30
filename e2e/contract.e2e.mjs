/**
 * AI 平台合同域 E2E（#87 验收，#79 A 批 T1；#141 追平）——headless Chrome + page.route 全量 mock
 * （fixtures 派生自本地 BFF `/v3/api-docs`，见 support/contract-fixtures.mjs）。
 *
 * #141 覆盖：
 * - 清单：新增 projectId/projectName 列（缺档 null 如实 -），项目名可点击跳项目详情；
 *   五维筛选（status 多选逗号 / createdFrom·To / keyword 合同号·项目名·所属用户显示名（大小写不敏感）/
 *   orderId / contractNo）绑定查询参数；分页 1-based。
 * - 详情改独立页 `/aiplatform/contract/:contractId`（本地非菜单路由）：列表跳转／可直达／返回／面包屑；
 *   顶层 projectId/projectName（项目名可点击跳项目详情；缺档 null 如实 -）；原有详情三段（contract 全字段
 *   含 needsUpdate tag＋范围快照冻结三段＋双方签署位·时点＋版本读面（#113）／PRD 全文／transitions 时间线
 *   新→旧）保留；404 ORD_020 原文页内展示。
 * - 写码：常规写（创建／推进／失败／签署／重录）挂 contract:write；撤回挂 contract:withdraw、作废挂
 *   contract:void——两者二次确认（$dialog warning 展示合同号＋原因）并原因必填（空禁用确认）；
 *   六态×动作门控矩阵（草稿/签署态选项集互异）＋ advance 末边双签可观测门控＋failNext 竞态 409 ORD_027 透传＋
 *   sign 已落位 409 ORD_028 幂等拒透传＋record 五肢整组（v+1·needsUpdate 清零）。
 * - 读码 contract:read 门控（无码零请求＋403 提示）；写码独立门控（仅 read 无写入口；read+write 无撤回/作废；
 *   仅 withdraw 只显撤回；仅 void 只显作废）。
 * - 订单详情「创建合同」（contract:write 常给＋409 ORD_024 透传＋成功不跳转＋orderId 筛选可达新行＋
 *   新合同详情冻结单版本）。
 * - #113 七写口回执同带版本三件（wire 层逐口核）。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/contract.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import {
  collectReceipts,
  createHarness,
  gridValue,
  gridVersions,
  hasVersions,
  installAiplatformMocks,
  sleep,
  waitForMessage
} from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as projectFixtures from './support/project-fixtures.mjs';
import * as contractFixtures from './support/contract-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ROW = '.n-data-table-tbody .n-data-table-tr';
const DETAIL_ROOT = '.aiplatform-contract-detail-page';

/** 锚行（fixtures 单一事实源——断言用具体样本值）。 */
const DRAFT = contractFixtures.CONTRACT_ROWS[0]; // ……0012 准备中 v2 needsUpdate（重录靶；项目错题本同步工具）
const SIGNING = contractFixtures.CONTRACT_ROWS[1]; // ……0011 签署进行中 双方未签（签署→末边推进流；项目校园社团招新小程序）
const VERIFY = contractFixtures.CONTRACT_ROWS[2]; // ……0010 待核对与签署（advance 2→3 靶）
const A_SIGNED = contractFixtures.CONTRACT_ROWS[9]; // ……0003 签署进行中 仅甲方已签（ORD_028/fail 靶）
const TO_WITHDRAW = contractFixtures.CONTRACT_ROWS[7]; // ……0005 准备中（撤回靶——首屏内行）
const TO_VOID = contractFixtures.CONTRACT_ROWS[8]; // ……0004 待核对与签署（作废靶）
const MISSING_PROJECT = contractFixtures.CONTRACT_ROWS[10]; // ……0002 项目软引用缺档（projectId/projectName null）
/** 创建流订单（英语晨读陪练——已报价、旧合同已终态 ⇒ 可创建；二次创建撞 ORD_024）。 */
const CREATE_ORDER_ID = '7393120209092000006';

const h = createHarness();
let browser = null;

/** 取 calls 里最后一条合同清单请求（筛选/分页断言用）。 */
function lastListCall(calls) {
  return calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/contracts').at(-1);
}

/** 行定位器（按合同号锚定——mono 列唯一）。 */
function rowByNo(page, contractNo) {
  return page.locator(ROW).filter({ hasText: contractNo });
}

/** 轮询等待条件成立。 */
async function waitFor(predicate, timeoutMs = 8000) {
  const start = Date.now();
  for (;;) {
    if (await predicate()) return true;
    if (Date.now() - start >= timeoutMs) return false;
    await sleep(150);
  }
}

/** 等待详情独立页加载出基本栅格。 */
async function waitDetail(page) {
  await page.locator(`${DETAIL_ROOT} .contract-basic-grid`).waitFor({ timeout: 15000 });
}

/** 详情页栅格值（trim 后比对，空＝null）。 */
async function detailGrid(page, label) {
  const value = await gridValue(page.locator(DETAIL_ROOT), label);
  return value === null ? null : value.trim();
}

/** basis 必填 textarea（advance/fail/sign 共用 placeholder）。 */
const BASIS_PLACEHOLDER = '必填，至多 1000 字';
/** 撤回/作废原因必填 textarea（#141 显式标「原因」）。 */
const REASON_PLACEHOLDER = '原因（必填，至多 1000 字）';

/** 登录并等默认落点 /workbench，展开 AI 平台→业务运营分组。 */
async function loginAndExpandMenu(page) {
  await page.goto(`${BASE}/auth/login`);
  await page.getByPlaceholder('请输入用户名').fill('admin');
  await page.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await page.getByRole('button', { name: /确\s*认/ }).click();
  await page.waitForURL(/\/workbench/, { timeout: 15000 });
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('业务运营', { exact: true }).first().click();
  await sleep(300);
}

async function main() {
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-contract E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, {
    order: orderFixtures,
    contract: contractFixtures,
    project: projectFixtures
  });
  // #113 七写口回执收集（创建重建＋六写——回执＝单段合同体，前端不渲染回执）
  const contractReceipt = collectReceipts(
    page,
    /^\/aiplatform\/contracts\/(orders\/[^/]+|[^/]+\/(advance|fail|withdraw|void|sign|record))$/
  );

  /* ================= 1. 登录 → 动态菜单「合同管理」（V22 种子 260）→ 直达合同页 ================= */
  await loginAndExpandMenu(page);
  const menuTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「合同管理」叶子（V22 种子 260）', menuTexts.some(t => t.includes('合同管理')));

  await page.goto(`${BASE}/aiplatform/contract`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('合同页可达（/aiplatform/contract）', page.url().includes('/aiplatform/contract'));

  /* ================= 2. 清单契约字段渲染（新在前服务端序直读；#141 项目两件） ================= */
  h.check('首屏渲染 10 行（12 条 @size10）', (await page.locator(ROW).count()) === 10);
  const listCall = lastListCall(calls);
  h.check('初始请求 page=1&size=10（1-based 直传）', listCall?.query.includes('page=1') && listCall?.query.includes('size=10'), listCall?.query);
  const firstRow = page.locator(ROW).first();
  h.check('首行＝新在前（SG-8K3F2A）', await firstRow.getByText(DRAFT.contractNo).isVisible());
  h.check('合同号 mono 列渲染', await firstRow.getByText(DRAFT.contractNo).getAttribute('class').then(c => String(c).includes('font-mono')));
  h.check('订单号列渲染（TSID 串）', await firstRow.getByText(DRAFT.orderId).isVisible());
  h.check('项目 ID 列渲染（mono）', await firstRow.getByText(DRAFT.projectId).isVisible());
  h.check(
    '项目名可点击链接（contract-project-link）',
    (await firstRow.locator('.contract-project-link').count()) === 1 &&
      (await firstRow.locator('.contract-project-link').innerText()).trim() === DRAFT.projectName
  );
  h.check('statusName 直读 tag（准备中）', await firstRow.getByText('准备中', { exact: true }).isVisible());
  h.check('版本列渲染（v2）', await firstRow.getByText('2', { exact: true }).isVisible());
  h.check('金额按分格式化（¥750.00）', await firstRow.getByText('¥750.00').isVisible());

  // 2b. 项目名点击跳项目详情（/aiplatform/project/:projectId）
  await firstRow.locator('.contract-project-link').click();
  await page.waitForURL(new RegExp(`/aiplatform/project/${DRAFT.projectId}$`), { timeout: 15000 });
  await page.locator('.aiplatform-project-detail-page').waitFor({ timeout: 15000 });
  h.check('清单项目名点击跳项目详情', new URL(page.url()).pathname === `/aiplatform/project/${DRAFT.projectId}`);
  await page.goto(`${BASE}/aiplatform/contract`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });

  /* ================= 3. 五维筛选绑定查询参数（keyword / status / createdRange / orderId / contractNo） ================= */
  // 3a. keyword 按合同号（小写大小写不敏感）→ 命中 1 行（SG-8K3F2A）
  await page.getByPlaceholder('合同号 / 项目名 / 所属用户显示名').fill('sg-8k3f2a');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  let q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    'keyword 按合同号大小写不敏感过滤（sg-8k3f2a → SG-8K3F2A 1 行）',
    q.get('keyword') === 'sg-8k3f2a' && (await page.locator(ROW).count()) === 1 &&
      (await page.locator(ROW).first().getByText(DRAFT.contractNo).count()) > 0,
    lastListCall(calls)?.query
  );
  // 3b. keyword 按项目名 → 命中 2 行（教研备课知识库：0006/0005）
  await page.getByPlaceholder('合同号 / 项目名 / 所属用户显示名').fill('教研');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    'keyword 按项目名过滤（教研 → 教研备课知识库 2 行）',
    q.get('keyword') === '教研' && (await page.locator(ROW).count()) === 2 &&
      (await page.locator(ROW).first().getByText('教研备课知识库').count()) > 0,
    lastListCall(calls)?.query
  );
  // 3c. keyword 按所属用户显示名（赵六，经所属订单换算）→ 命中 1 行（0011）
  await page.getByPlaceholder('合同号 / 项目名 / 所属用户显示名').fill('赵六');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    'keyword 按所属用户显示名过滤（赵六 → SG-8K2QPD 1 行）',
    q.get('keyword') === '赵六' && (await page.locator(ROW).count()) === 1 &&
      (await page.locator(ROW).first().getByText(SIGNING.contractNo).count()) > 0,
    lastListCall(calls)?.query
  );
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);

  // 3d. 五维全组合：status 多选 + 创建区间 + keyword + orderId + contractNo
  await page.locator('.n-select').first().click();
  await page.locator('.n-base-select-option', { hasText: '准备中' }).click();
  await page.locator('.n-base-select-option', { hasText: '签署失败或过期' }).click();
  await page.keyboard.press('Escape');
  const rangeInputs = page.locator('.n-date-picker input');
  await rangeInputs.nth(0).click();
  await rangeInputs.nth(0).fill('2026-09-01 00:00:00');
  await rangeInputs.nth(0).press('Tab');
  await rangeInputs.nth(1).click();
  await rangeInputs.nth(1).fill('2026-11-30 23:59:59');
  await rangeInputs.nth(1).press('Tab');
  await page.getByPlaceholder('合同号 / 项目名 / 所属用户显示名').fill('英语');
  await page.getByPlaceholder('订单号（精确）').fill('7393120209092000006');
  await page.getByPlaceholder('合同号（精确）').fill('SG-8JX4KN');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  const filtered = lastListCall(calls);
  q = new URLSearchParams(filtered?.query ?? '');
  h.check(
    '五维筛选参数全绑定（status 多选逗号单值/createdFrom·To/keyword/orderId/contractNo）',
    q.get('status') === '1,5' &&
      q.get('createdFrom') === '2026-09-01T00:00:00' &&
      q.get('createdTo') === '2026-11-30T23:59:59' &&
      q.get('keyword') === '英语' &&
      q.get('orderId') === '7393120209092000006' &&
      q.get('contractNo') === 'SG-8JX4KN' &&
      (await page.locator(ROW).count()) === 1,
    filtered?.query
  );

  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  const reset = lastListCall(calls);
  q = new URLSearchParams(reset?.query ?? '');
  h.check(
    '重置后请求不带筛选参数',
    ['status', 'createdFrom', 'createdTo', 'keyword', 'orderId', 'contractNo'].every(k => q.get(k) === null),
    reset?.query
  );

  /* ================= 4. 分页 1-based：翻第 2 页 → 2 行（含缺档项目行） ================= */
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^2$/ }).click();
  await sleep(600);
  h.check('翻第 2 页请求 page=2（零 ±1）', lastListCall(calls)?.query.includes('page=2'), lastListCall(calls)?.query);
  h.check('第 2 页渲染 2 行（共 12 条）', (await page.locator(ROW).count()) === 2);
  const missingRow = rowByNo(page, MISSING_PROJECT.contractNo);
  h.check(
    '项目缺档行（SG-8JQL6B）：projectId/projectName 如实 - 且无项目链接',
    (await missingRow.locator('.contract-project-link').count()) === 0 &&
      (await missingRow.getByText('-', { exact: true }).count()) >= 2,
    await missingRow.innerText().catch(() => '')
  );
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^1$/ }).click();
  await sleep(600);

  /* ================= 5. 详情独立页（/aiplatform/contract/:contractId）：入口 / 基本字段 / 面包屑 ================= */
  await rowByNo(page, DRAFT.contractNo).locator('.contract-detail-btn').click();
  await page.waitForURL(new RegExp(`/aiplatform/contract/${DRAFT.id}$`), { timeout: 15000 });
  await waitDetail(page);
  const detailPage = page.locator(DETAIL_ROOT);
  h.check('列表「详情」跳独立详情页 /aiplatform/contract/:contractId', new URL(page.url()).pathname === `/aiplatform/contract/${DRAFT.id}`);
  const detailCalls = () => calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/contracts/${DRAFT.id}`);
  h.check('详情独立页发 GET /contracts/{id}', detailCalls().length >= 1);
  const detailBreadcrumb = ((await page.locator('.n-breadcrumb').first().innerText().catch(() => '')) ?? '').trim();
  h.check('详情页面包屑含 合同管理 与 合同详情', detailBreadcrumb.includes('合同管理') && detailBreadcrumb.includes('合同详情'), detailBreadcrumb);
  const headerText = await page.locator('.contract-detail-header').innerText();
  h.check(
    '头部：合同详情标题＋合同号＋状态标签（准备中）＋需更新 tag',
    headerText.includes('合同详情') &&
      headerText.includes(DRAFT.contractNo) &&
      (await page.locator('.contract-detail-header .contract-status-tag').innerText()).trim() === '准备中' &&
      (await page.locator('.contract-detail-header').getByText('需更新').count()) === 1,
    headerText
  );
  h.check('详情顶层项目 ID 渲染', (await detailGrid(page, '项目 ID')) === DRAFT.projectId);
  h.check(
    '详情顶层项目名可点击链接（contract-project-link）',
    (await detailPage.locator('.contract-basic-grid .contract-project-link').count()) === 1 &&
      (await detailPage.locator('.contract-basic-grid .contract-project-link').innerText()).trim() === DRAFT.projectName
  );
  h.check('详情订单号入口在场（contract-order-link）', (await detailPage.locator('.contract-order-link').innerText()).trim() === DRAFT.orderId);
  h.check('详情段：needsUpdate「需更新」warning tag', (await detailPage.getByText('需更新').count()) > 0);
  h.check(
    '详情段：范围快照冻结三段（交付/验收/工期）',
    (await detailPage.getByText('1. 管理后台 Web 端').count()) > 0 &&
      (await detailPage.getByText('范围快照（冻结）').count()) > 0 &&
      (await detailPage.getByText('工期口径').count()) > 0
  );
  h.check('详情段：预览字段未录入如实占位（-）', (await detailGrid(page, '甲方主体')) === '-');
  const legacyContractVersions = await gridVersions(detailPage);
  h.check(
    '详情段：版本读面（遗留合同）——已确认版本号 -／PRD 3／Demo 未引用 -',
    legacyContractVersions.join('|') === '-|3|-',
    legacyContractVersions.join('|')
  );
  h.check(
    '详情段：双方签署位未签如实呈现',
    (await detailGrid(page, '甲方签署位')) === '未签' && (await detailGrid(page, '乙方签署位')) === '未签'
  );
  h.check('PRD 段：确认版全文渲染', await detailPage.getByText('# 错题本同步工具 PRD（确认版 v3）').isVisible());
  h.check(
    '时间线段：留痕渲染（草稿重录·操作者·依据）',
    (await detailPage.getByText('草稿重录').count()) > 0 &&
      (await detailPage.getByText('运营甲').count()) > 0 &&
      (await detailPage.getByText('首次改价后重录').count()) > 0
  );

  /* 5a. 六态×动作门控（矩阵单点）：草稿态动作条——推进/重录/撤回/作废在，失败·签署标记不在 */
  h.check('草稿态动作条：推进在', (await detailPage.getByRole('button', { name: '推进', exact: true }).count()) === 1);
  h.check('草稿态动作条：草稿重录在', (await detailPage.getByRole('button', { name: '草稿重录' }).count()) === 1);
  h.check(
    '草稿态动作条：撤回/作废在',
    (await detailPage.getByRole('button', { name: '撤回' }).count()) === 1 &&
      (await detailPage.getByRole('button', { name: '作废' }).count()) === 1
  );
  h.check(
    '草稿态动作条：失败或过期/签署标记不在（矩阵门控）',
    (await detailPage.getByRole('button', { name: '失败或过期' }).count()) === 0 &&
      (await detailPage.getByRole('button', { name: '签署标记' }).count()) === 0
  );

  /* 5b. 返回合同列表 + 详情独立页可直达 */
  await page.locator('.contract-back-btn').click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('返回按钮回到合同列表页', new URL(page.url()).pathname === '/aiplatform/contract');
  await page.goto(`${BASE}/aiplatform/contract/${DRAFT.id}`);
  await waitDetail(page);
  h.check('详情独立页可直达（URL 保留）', new URL(page.url()).pathname === `/aiplatform/contract/${DRAFT.id}`);

  /* 5c. 版本读面（#113 新合同）与顶层项目链接跳项目详情 */
  await page.goto(`${BASE}/aiplatform/contract/${TO_WITHDRAW.id}`);
  await waitDetail(page);
  const newContractVersions = await gridVersions(page.locator(DETAIL_ROOT));
  h.check('详情段：版本读面（新合同）——已确认版本号 4／双版本 null -', newContractVersions.join('|') === '4|-|-', newContractVersions.join('|'));
  h.check(
    '新合同顶层项目（教研备课知识库）可点击',
    (await page.locator(`${DETAIL_ROOT} .contract-basic-grid .contract-project-link`).innerText()).trim() === TO_WITHDRAW.projectName
  );
  await page.locator(`${DETAIL_ROOT} .contract-basic-grid .contract-project-link`).click();
  await page.waitForURL(new RegExp(`/aiplatform/project/${TO_WITHDRAW.projectId}$`), { timeout: 15000 });
  await page.locator('.aiplatform-project-detail-page').waitFor({ timeout: 15000 });
  h.check('详情顶层项目名点击跳项目详情', new URL(page.url()).pathname === `/aiplatform/project/${TO_WITHDRAW.projectId}`);

  /* 5d. 项目缺档详情（null 如实 - 且无链接）＋ 404 ORD_020 原文 */
  await page.goto(`${BASE}/aiplatform/contract/${MISSING_PROJECT.id}`);
  await waitDetail(page);
  h.check(
    '项目缺档详情：项目 ID/项目名如实 - 且无项目链接',
    (await detailPage.locator('.contract-project-id').innerText()).trim() === '-' &&
      (await detailGrid(page, '项目')) === '-' &&
      (await detailPage.locator('.contract-project-link').count()) === 0
  );
  await page.goto(`${BASE}/aiplatform/contract/9999999999999999999`);
  await page.locator(`${DETAIL_ROOT} .contract-detail-error`).waitFor({ timeout: 15000 });
  h.check(
    '详情 404 ORD_020 原文页内展示',
    (await page.locator(`${DETAIL_ROOT} .contract-detail-error`).innerText()).includes('合同不存在（ORD_020）')
  );

  /* ================= 6. 行下拉入口：advance 2→3（basis 必填 → 成功 toast＋刷新） ================= */
  await page.goto(`${BASE}/aiplatform/contract`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  const verifyRow = rowByNo(page, VERIFY.contractNo);
  await verifyRow.getByRole('button', { name: /操\s*作/ }).click();
  await sleep(300);
  const verifyOptions = await page.locator('.n-dropdown-option').allTextContents();
  h.check(
    '行下拉选项按态（待核对与签署五写、无签署标记）',
    verifyOptions.length === 5 && ['推进', '失败或过期', '草稿重录', '撤回', '作废'].every(label => verifyOptions.some(t => t.includes(label))),
    JSON.stringify(verifyOptions)
  );
  await page.locator('.n-dropdown-option', { hasText: '推进' }).click();
  const advanceModal = page.locator('.n-modal');
  const advanceConfirm = advanceModal.getByRole('button', { name: '确认推进' });
  await advanceConfirm.waitFor({ timeout: 5000 });
  h.check('basis 空时确认禁用（必填前置拦截）', await advanceConfirm.isDisabled());
  await advanceModal.getByPlaceholder(BASIS_PLACEHOLDER).fill('内容核对完成，进入签署');
  await advanceConfirm.click();
  await sleep(800);
  const advanceCall = calls.findLast(c => c.path.endsWith('/advance') && c.method === 'POST');
  h.check('advance POST body {basis}', JSON.parse(advanceCall?.body ?? '{}').basis === '内容核对完成，进入签署', advanceCall?.body);
  const advanceToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('合同已推进')));
  h.check('advance 成功 toast', Boolean(advanceToast), JSON.stringify(advanceToast));
  h.check(
    'advance 成功后列表刷新（行转签署进行中）',
    await waitFor(async () => (await rowByNo(page, VERIFY.contractNo).getByText('签署进行中').count()) > 0)
  );

  /* ================= 7. 签署流（详情页动作条）：双方落签 → 推进钮出现（末边可观测门控） ================= */
  await rowByNo(page, SIGNING.contractNo).locator('.contract-detail-btn').click();
  await page.waitForURL(new RegExp(`/aiplatform/contract/${SIGNING.id}$`), { timeout: 15000 });
  await waitDetail(page);
  const signPage = page.locator(DETAIL_ROOT);
  h.check('状态3未双签：动作条无推进钮（可观测门控）', (await signPage.getByRole('button', { name: '推进', exact: true }).count()) === 0);
  h.check('状态3：签署标记/失败或过期在', (await signPage.getByRole('button', { name: '签署标记' }).count()) === 1);

  // 7a. 甲方落签（party 单选 + basis）
  await signPage.getByRole('button', { name: '签署标记' }).click();
  let signModal = page.locator('.n-modal');
  const signConfirm = signModal.getByRole('button', { name: '确认签署标记' });
  await signConfirm.waitFor({ timeout: 5000 });
  h.check('sign 确认禁用（party 未选＋basis 空）', await signConfirm.isDisabled());
  await signModal.getByText('甲方（客户方）').click();
  await signModal.getByPlaceholder(BASIS_PLACEHOLDER).fill('甲方签字扫描件收到');
  await signConfirm.click();
  await sleep(800);
  const signCall = calls.findLast(c => c.path.endsWith('/sign') && c.method === 'POST');
  h.check('sign POST body {party:1, basis}', JSON.parse(signCall?.body ?? '{}').party === 1 && JSON.parse(signCall?.body ?? '{}').basis === '甲方签字扫描件收到', signCall?.body);
  h.check(
    'sign 成功后详情回读（甲方已签＋时点）',
    await waitFor(async () => {
      const aSigned = await detailGrid(page, '甲方签署位');
      return aSigned !== null && aSigned.includes('已签') && aSigned.includes('2026-11-03 10:00:00');
    })
  );
  const signingVersions = await gridVersions(signPage);
  h.check('写成功回读后版本读面照读（遗留合同：已确认 -／PRD 2／Demo 1）', signingVersions.join('|') === '-|2|1', signingVersions.join('|'));
  h.check('仅甲方签：推进钮仍不出（末边须双签）', (await signPage.getByRole('button', { name: '推进', exact: true }).count()) === 0);

  // 7b. 乙方落签 → 双签达成 → 推进钮出现
  await signPage.getByRole('button', { name: '签署标记' }).click();
  signModal = page.locator('.n-modal');
  await signModal.getByText('乙方（服务方）').click();
  await signModal.getByPlaceholder(BASIS_PLACEHOLDER).fill('乙方盖章回传');
  await signModal.getByRole('button', { name: '确认签署标记' }).click();
  h.check(
    '双签达成：推进钮出现（末边解锁）',
    await waitFor(async () => (await signPage.getByRole('button', { name: '推进', exact: true }).count()) === 1)
  );

  /* ================= 8. advance 末边竞态：failNext 注入 409 ORD_027 透传 toast ================= */
  state.failNextContractWrite = true;
  await signPage.getByRole('button', { name: '推进', exact: true }).click();
  const raceModal = page.locator('.n-modal');
  await raceModal.getByPlaceholder(BASIS_PLACEHOLDER).fill('双方签署完成，合同生效');
  await raceModal.getByRole('button', { name: '确认推进' }).click();
  const raceToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('ORD_027')));
  h.check('advance 竞态 409 ORD_027 透传 toast（不判码）', Boolean(raceToast), JSON.stringify(raceToast));
  h.check('失败保持弹窗（可修正重试）', await raceModal.getByPlaceholder(BASIS_PLACEHOLDER).isVisible());
  await raceModal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  /* ================= 9. advance 末边成功：3→4 终态（toast＋回读＋返回列表刷新） ================= */
  await signPage.getByRole('button', { name: '推进', exact: true }).click();
  const finalModal = page.locator('.n-modal');
  await finalModal.getByPlaceholder(BASIS_PLACEHOLDER).fill('双方签署完成，合同生效');
  await finalModal.getByRole('button', { name: '确认推进' }).click();
  await sleep(800);
  const finalToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('合同已推进')));
  h.check('末边推进成功 toast', Boolean(finalToast), JSON.stringify(finalToast));
  h.check(
    '详情回读：签署完成 tag',
    await waitFor(async () => (await signPage.locator('.contract-status-tag').innerText()).trim() === '签署完成')
  );
  h.check('详情回读：留痕新→旧顶行＝推进 3→4', (await signPage.getByText('签署进行中 → 签署完成').count()) > 0);
  h.check('终态动作条清空（无可用写）', (await signPage.getByRole('button', { name: '撤回' }).count()) === 0);
  await page.locator('.contract-back-btn').click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check(
    '列表刷新：行转签署完成',
    await waitFor(async () => (await rowByNo(page, SIGNING.contractNo).getByText('签署完成').count()) > 0)
  );

  /* ================= 10. ORD_028 签署位幂等拒（自然裁决透传）：甲方重复落签 ================= */
  await rowByNo(page, A_SIGNED.contractNo).locator('.contract-detail-btn').click();
  await page.waitForURL(new RegExp(`/aiplatform/contract/${A_SIGNED.id}$`), { timeout: 15000 });
  await waitDetail(page);
  const aSignedPage = page.locator(DETAIL_ROOT);
  await aSignedPage.getByRole('button', { name: '签署标记' }).click();
  const reSignModal = page.locator('.n-modal');
  await reSignModal.getByText('甲方（客户方）').click();
  await reSignModal.getByPlaceholder(BASIS_PLACEHOLDER).fill('重复落签测试');
  await reSignModal.getByRole('button', { name: '确认签署标记' }).click();
  const reSignToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('ORD_028')));
  h.check('已落签署位幂等拒 409 ORD_028 透传 toast', Boolean(reSignToast), JSON.stringify(reSignToast));
  await reSignModal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  /* ================= 11. fail 自 3 旁落终态 5（详情页动作条入口） ================= */
  await aSignedPage.getByRole('button', { name: '失败或过期' }).click();
  const failModal = page.locator('.n-modal');
  await failModal.getByPlaceholder(BASIS_PLACEHOLDER).fill('客户超期未签，合同过期');
  await failModal.getByRole('button', { name: '确认失败或过期' }).click();
  await sleep(800);
  const failToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('签署失败或过期')));
  h.check('fail 成功 toast（旁落终态 5）', Boolean(failToast), JSON.stringify(failToast));
  h.check(
    '详情回读：状态转签署失败或过期',
    await waitFor(async () => (await aSignedPage.locator('.contract-status-tag').innerText()).trim() === '签署失败或过期')
  );
  await page.locator('.contract-back-btn').click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check(
    '列表刷新：行转签署失败或过期',
    await waitFor(async () => (await rowByNo(page, A_SIGNED.contractNo).getByText('签署失败或过期').count()) > 0)
  );

  /* ================= 12. withdraw / void（独立码＋二次确认＋原因必填；同去向不同留痕动作） ================= */
  // 12a. 撤回（详情页动作条入口）：原因空禁用 → 填原因 → 二次确认弹窗（合同号＋原因）→ 取消留窗 → 确认提交
  await rowByNo(page, TO_WITHDRAW.contractNo).locator('.contract-detail-btn').click();
  await page.waitForURL(new RegExp(`/aiplatform/contract/${TO_WITHDRAW.id}$`), { timeout: 15000 });
  await waitDetail(page);
  await page.locator(DETAIL_ROOT).getByRole('button', { name: '撤回' }).click();
  const withdrawModal = page.locator('.n-modal');
  const withdrawReason = withdrawModal.getByPlaceholder(REASON_PLACEHOLDER);
  await withdrawReason.waitFor({ timeout: 5000 });
  const withdrawConfirm = withdrawModal.getByRole('button', { name: '确认撤回' });
  h.check('撤回原因空时确认禁用（原因必填前置拦截）', await withdrawConfirm.isDisabled());
  await withdrawReason.fill('合同号变更，撤回重建');
  await withdrawConfirm.click();
  const withdrawDialog = page.locator('.n-dialog').filter({ hasText: '确认撤回合同' });
  await withdrawDialog.waitFor({ timeout: 5000 });
  const withdrawDialogText = await withdrawDialog.innerText();
  h.check(
    '撤回二次确认弹窗展示合同号、动作与原因',
    withdrawDialogText.includes(TO_WITHDRAW.contractNo) && withdrawDialogText.includes('撤回') && withdrawDialogText.includes('合同号变更，撤回重建'),
    withdrawDialogText
  );
  const withdrawPostsBefore = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/contracts/${TO_WITHDRAW.id}/withdraw`).length;
  h.check('二次确认前未发撤回 POST', withdrawPostsBefore === 0);
  await withdrawDialog.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);
  h.check(
    '取消二次确认：留在原因弹窗且未发撤回 POST',
    (await page.locator('.n-modal').count()) > 0 &&
      calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/contracts/${TO_WITHDRAW.id}/withdraw`).length === 0
  );
  await withdrawConfirm.click();
  const withdrawDialogAgain = page.locator('.n-dialog').filter({ hasText: '确认撤回合同' });
  await withdrawDialogAgain.waitFor({ timeout: 5000 });
  await withdrawDialogAgain.getByRole('button', { name: '确认撤回' }).click();
  await sleep(800);
  const withdrawCall = calls.findLast(c => c.path.endsWith('/withdraw') && c.method === 'POST');
  h.check('withdraw POST body {basis}', JSON.parse(withdrawCall?.body ?? '{}').basis === '合同号变更，撤回重建', withdrawCall?.body);
  const withdrawToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('合同已撤回')));
  h.check('withdraw 成功 toast', Boolean(withdrawToast), JSON.stringify(withdrawToast));
  h.check(
    '撤回成功后详情回读：状态转已撤回或作废、动作条清空',
    await waitFor(async () => {
      const status = (await page.locator(`${DETAIL_ROOT} .contract-status-tag`).innerText().catch(() => '')).trim();
      return status === '已撤回或作废' && (await page.locator(DETAIL_ROOT).getByRole('button', { name: '撤回' }).count()) === 0;
    })
  );
  await page.locator('.contract-back-btn').click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });

  // 12b. 作废（列表行下拉入口，同弹窗）：原因必填 → 二次确认 → 提交
  await rowByNo(page, TO_VOID.contractNo).getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option', { hasText: '作废' }).click();
  const voidModal = page.locator('.n-modal');
  const voidReason = voidModal.getByPlaceholder(REASON_PLACEHOLDER);
  await voidReason.waitFor({ timeout: 5000 });
  const voidConfirm = voidModal.getByRole('button', { name: '确认作废' });
  h.check('作废原因空时确认禁用（原因必填前置拦截）', await voidConfirm.isDisabled());
  await voidReason.fill('条款争议，作废重拟');
  await voidConfirm.click();
  const voidDialog = page.locator('.n-dialog').filter({ hasText: '确认作废合同' });
  await voidDialog.waitFor({ timeout: 5000 });
  h.check(
    '作废二次确认弹窗展示合同号与原因',
    (await voidDialog.innerText()).includes(TO_VOID.contractNo) && (await voidDialog.innerText()).includes('条款争议，作废重拟')
  );
  const voidPostsBefore = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/contracts/${TO_VOID.id}/void`).length;
  h.check('二次确认前未发作废 POST', voidPostsBefore === 0);
  await voidDialog.getByRole('button', { name: '确认作废' }).click();
  await sleep(800);
  const voidCall = calls.findLast(c => c.path.endsWith('/void') && c.method === 'POST');
  h.check('void POST body {basis}', JSON.parse(voidCall?.body ?? '{}').basis === '条款争议，作废重拟', voidCall?.body);
  const voidToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('合同已作废')));
  h.check('void 成功 toast（与撤回留痕分立）', Boolean(voidToast), JSON.stringify(voidToast));
  h.check(
    '列表刷新：两行均转已撤回或作废',
    await waitFor(async () => {
      const a = await rowByNo(page, TO_WITHDRAW.contractNo).getByText('已撤回或作废').count();
      const b = await rowByNo(page, TO_VOID.contractNo).getByText('已撤回或作废').count();
      return a > 0 && b > 0;
    })
  );

  /* ================= 13. record 整组重录五肢（「需更新」处置正路：v+1·needsUpdate 清零） ================= */
  await rowByNo(page, DRAFT.contractNo).locator('.contract-detail-btn').click();
  await page.waitForURL(new RegExp(`/aiplatform/contract/${DRAFT.id}$`), { timeout: 15000 });
  await waitDetail(page);
  const draftPage = page.locator(DETAIL_ROOT);
  await draftPage.getByRole('button', { name: '草稿重录' }).click();
  const recordModal = page.locator('.n-modal');
  const recordConfirm = recordModal.getByRole('button', { name: '确认重录' });
  await recordConfirm.waitFor({ timeout: 5000 });
  h.check('record basis 空时确认禁用', await recordConfirm.isDisabled());
  await recordModal.getByPlaceholder('选填，至多 200 字（甲方主体）').fill('李四');
  await recordModal.getByPlaceholder('选填，至多 200 字（乙方主体）').fill('语义引力科技有限公司');
  await recordModal.getByPlaceholder('选填，至多 2000 字（项目范围）').fill('错题本同步＋周报生成');
  await recordModal.getByPlaceholder('选填，至多 2000 字（付款计划文本）').fill('开工款 40%，验收 60%');
  await recordModal.getByPlaceholder(BASIS_PLACEHOLDER).fill('二次改价后重录');
  await recordConfirm.click();
  await sleep(800);
  const recordCall = calls.findLast(c => c.path.endsWith('/record') && c.method === 'POST');
  const recordBody = JSON.parse(recordCall?.body ?? '{}');
  h.check(
    'record POST body 五肢整组',
    recordBody.partyA === '李四' && recordBody.partyB === '语义引力科技有限公司' && recordBody.projectScope === '错题本同步＋周报生成' && recordBody.paymentPlan === '开工款 40%，验收 60%' && recordBody.basis === '二次改价后重录',
    recordCall?.body
  );
  const recordToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('草稿已重录')));
  h.check('record 成功 toast', Boolean(recordToast), JSON.stringify(recordToast));
  h.check(
    '详情回读：needsUpdate 清零（需更新 tag 消失）',
    await waitFor(async () => (await draftPage.getByText('需更新').count()) === 0)
  );
  h.check(
    '详情回读：版本 +1（v3）与预览字段落定',
    (await detailGrid(page, '版本')) === '3' && (await draftPage.getByText('李四').count()) > 0
  );
  h.check('详情回读：留痕顶行＝草稿重录', (await draftPage.getByText('二次改价后重录').count()) > 0);
  await page.locator('.contract-back-btn').click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });

  /* ================= 14. 订单详情独立页「创建合同」（contract:write；409 透传；成功不跳转） ================= */
  await page.goto(`${BASE}/aiplatform/order`);
  await rowByNo(page, CREATE_ORDER_ID).first().locator('.order-detail-btn').click();
  await page.waitForURL(new RegExp(`/aiplatform/order/${CREATE_ORDER_ID}$`), { timeout: 15000 });
  const orderDetail = page.locator('.aiplatform-order-detail-page');
  await orderDetail.getByText('英语晨读陪练', { exact: true }).waitFor({ timeout: 10000 });
  h.check('订单详情独立页动作行「创建合同」常给（contract:write 门控）', (await orderDetail.getByRole('button', { name: '创建合同' }).count()) === 1);
  await orderDetail.getByRole('button', { name: '创建合同' }).click();
  const createDialog = page.locator('.n-dialog');
  await createDialog.getByRole('button', { name: /确\s*认/ }).click();
  await sleep(800);
  h.check('创建 POST /aiplatform/contracts/orders/{orderId}（无请求体）', calls.some(c => c.method === 'POST' && c.path === `/aiplatform/contracts/orders/${CREATE_ORDER_ID}` && !c.body));
  const createToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('合同已创建')));
  h.check('创建成功 toast（回执不消费）', Boolean(createToast), JSON.stringify(createToast));
  h.check('成功不跳转（仍驻订单详情页）', page.url().includes(`/aiplatform/order/${CREATE_ORDER_ID}`));

  // 14b. 活跃唯一前置门 409 ORD_024 透传（在场由服务端裁决）
  await orderDetail.getByRole('button', { name: '创建合同' }).click();
  const dupDialog = page.locator('.n-dialog');
  await dupDialog.getByRole('button', { name: /确\s*认/ }).click();
  const dupToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('ORD_024')));
  h.check('重复创建 409 ORD_024 透传 toast', Boolean(dupToast), JSON.stringify(dupToast));
  await page.keyboard.press('Escape');
  await sleep(600);

  /* ================= 15. 创建落库可见（orderId 筛选自然可达新合同；顶层项目随订单换算） ================= */
  await page.goto(`${BASE}/aiplatform/contract`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await page.getByPlaceholder('订单号（精确）').fill(CREATE_ORDER_ID);
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  const createdRow = rowByNo(page, contractFixtures.CREATED_CONTRACT.contractNo);
  h.check(
    'orderId 筛选：新合同（SG-8K5W9E 准备中）＋旧终态行（SG-8JX4KN）同列',
    (await createdRow.getByText('准备中').count()) > 0 && (await rowByNo(page, 'SG-8JX4KN').count()) === 1
  );
  h.check(
    '创建的新合同行带所属项目（英语晨读陪练，可点击）',
    (await createdRow.locator('.contract-project-link').innerText()).trim() === '英语晨读陪练'
  );

  // 15b. #113 新合同详情：创建即冻结单个版本号（取订单现值）——已确认版本号有值、双版本 null -
  await createdRow.locator('.contract-detail-btn').click();
  await page.waitForURL(new RegExp(`/aiplatform/contract/${contractFixtures.CREATED_CONTRACT.id}$`), { timeout: 15000 });
  await waitDetail(page);
  const createdDetailPage = page.locator(DETAIL_ROOT);
  const createdVersions = await gridVersions(createdDetailPage);
  h.check('创建的新合同详情：已确认版本号 2／双版本 null -', createdVersions.join('|') === '2|-|-', createdVersions.join('|'));
  h.check(
    '创建的新合同详情顶层项目随订单换算（projectId＋projectName）',
    (await detailGrid(page, '项目 ID')) === '7392120209092000006' &&
      (await createdDetailPage.locator('.contract-basic-grid .contract-project-link').innerText()).trim() === '英语晨读陪练'
  );

  /* ================= 16. 七写口回执同带版本三件（#113：回执＝单段合同体、与详情 contract 段同构——前端不渲染回执，wire 层核） ================= */
  /** 回执版本三件期望值（字面量，不从 fixtures 派生）——参数序：已确认／PRD／Demo。 */
  const expectVersions = (confirmedVersionNo, prdVersionNo, demoVersionNo) => ({
    confirmedVersionNo,
    prdVersionNo,
    demoVersionNo
  });
  const RECEIPT_CASES = [
    [`orders/${CREATE_ORDER_ID}`, expectVersions(2, null, null), '创建重建（新合同）'],
    [`${VERIFY.id}/advance`, expectVersions(null, 4, 2), '推进（遗留合同）'],
    [`${SIGNING.id}/sign`, expectVersions(null, 2, 1), '签署标记（遗留合同）'],
    [`${SIGNING.id}/advance`, expectVersions(null, 2, 1), '末边推进'],
    [`${A_SIGNED.id}/fail`, expectVersions(null, 2, 1), '失败或过期'],
    [`${TO_WITHDRAW.id}/withdraw`, expectVersions(4, null, null), '撤回（新合同）'],
    [`${TO_VOID.id}/void`, expectVersions(null, 1, 1), '作废'],
    [`${DRAFT.id}/record`, expectVersions(null, 3, null), '草稿重录']
  ];
  for (const [suffix, versions, label] of RECEIPT_CASES) {
    const receipt = await contractReceipt(`/aiplatform/contracts/${suffix}`);
    h.check(`写回执同带版本三件——${label}`, hasVersions(receipt, versions), JSON.stringify(receipt));
  }

  /* ================= 17. 权限门控（读码 contract:read；常规写 contract:write；撤回/作废独立码） ================= */
  const permCodes = codes => ({ roleCodes: ['OPERATOR'], permissions: codes });
  async function withPermissions(codes, run) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const p = await ctx.newPage();
      p.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
      const mock = await installAiplatformMocks(p, {
        order: orderFixtures,
        contract: contractFixtures,
        project: projectFixtures,
        authOverride: permCodes(codes)
      });
      await loginAndExpandMenu(p);
      await run(p, mock);
    } finally {
      await ctx.close();
    }
  }

  // 17a. 仅 contract:read：列表可读、无行操作下拉；详情可读、无任何动作按钮；零写请求
  await withPermissions(['admin:aiplatform:contract:read'], async (p, mock) => {
    await p.goto(`${BASE}/aiplatform/contract`);
    await p.locator(ROW).first().waitFor({ timeout: 15000 });
    h.check(
      '仅 contract:read：列表照读，行操作下拉不出现（无写码）',
      (await p.locator(ROW).count()) === 10 &&
        (await p.locator(ROW).filter({ hasText: DRAFT.contractNo }).getByRole('button', { name: /操\s*作/ }).count()) === 0 &&
        (await p.locator(ROW).filter({ hasText: VERIFY.contractNo }).getByRole('button', { name: /操\s*作/ }).count()) === 0
    );
    await p.goto(`${BASE}/aiplatform/contract/${DRAFT.id}`);
    await waitDetail(p);
    const deniedDetail = p.locator(DETAIL_ROOT);
    h.check(
      '仅 contract:read：详情无任何写动作按钮（推进/重录/撤回/作废）',
      (await deniedDetail.getByRole('button', { name: '推进', exact: true }).count()) === 0 &&
        (await deniedDetail.getByRole('button', { name: '草稿重录' }).count()) === 0 &&
        (await deniedDetail.getByRole('button', { name: '撤回' }).count()) === 0 &&
        (await deniedDetail.getByRole('button', { name: '作废' }).count()) === 0
    );
    h.check(
      '仅 contract:read：零写请求',
      mock.calls.every(c => !(c.method === 'POST' && c.path.startsWith('/aiplatform/contracts')))
    );
  });

  // 17b. read + write：常规写可见，撤回/作废（独立码）不可见
  await withPermissions(['admin:aiplatform:contract:read', 'admin:aiplatform:contract:write'], async (p, mock) => {
    await p.goto(`${BASE}/aiplatform/contract`);
    await p.locator(ROW).first().waitFor({ timeout: 15000 });
    await p.locator(ROW).filter({ hasText: DRAFT.contractNo }).getByRole('button', { name: /操\s*作/ }).click();
    await sleep(300);
    const draftOpts = await p.locator('.n-dropdown-option:visible').allTextContents();
    h.check(
      'read+write：草稿行下拉仅常规写（推进/草稿重录），不含撤回/作废',
      draftOpts.length === 2 && draftOpts.some(t => t.includes('推进')) && draftOpts.some(t => t.includes('草稿重录')) &&
        draftOpts.every(t => !t.includes('撤回') && !t.includes('作废')),
      JSON.stringify(draftOpts)
    );
    await p.keyboard.press('Escape');
    await sleep(300);
    await p.locator(ROW).filter({ hasText: VERIFY.contractNo }).getByRole('button', { name: /操\s*作/ }).click();
    await sleep(300);
    const verifyWOpts = await p.locator('.n-dropdown-option:visible').allTextContents();
    h.check(
      'read+write：签署进行中行下拉为签署标记/失败或过期（无撤回/作废）',
      verifyWOpts.length === 2 && verifyWOpts.some(t => t.includes('签署标记')) && verifyWOpts.some(t => t.includes('失败或过期')) &&
        verifyWOpts.every(t => !t.includes('撤回') && !t.includes('作废')),
      JSON.stringify(verifyWOpts)
    );
    await p.goto(`${BASE}/aiplatform/contract/${DRAFT.id}`);
    await waitDetail(p);
    const wDetail = p.locator(DETAIL_ROOT);
    h.check(
      'read+write：详情草稿动作条只有推进/草稿重录（无撤回/作废）',
      (await wDetail.getByRole('button', { name: '推进', exact: true }).count()) === 1 &&
        (await wDetail.getByRole('button', { name: '草稿重录' }).count()) === 1 &&
        (await wDetail.getByRole('button', { name: '撤回' }).count()) === 0 &&
        (await wDetail.getByRole('button', { name: '作废' }).count()) === 0
    );
    h.check(
      'read+write：零写请求',
      mock.calls.every(c => !(c.method === 'POST' && c.path.startsWith('/aiplatform/contracts')))
    );
  });

  // 17c. read + withdraw：仅撤回可见（作废/常规写不可见）
  await withPermissions(
    ['admin:aiplatform:contract:read', 'admin:aiplatform:contract:withdraw', 'admin:aiplatform:order:read'],
    async p => {
      await p.goto(`${BASE}/aiplatform/contract/${DRAFT.id}`);
      await waitDetail(p);
      const withdrawOnly = p.locator(DETAIL_ROOT);
      h.check(
        'read+withdraw：详情动作条仅撤回（推进/重录/作废不在）',
        (await withdrawOnly.getByRole('button', { name: '撤回' }).count()) === 1 &&
          (await withdrawOnly.getByRole('button', { name: '作废' }).count()) === 0 &&
          (await withdrawOnly.getByRole('button', { name: '推进', exact: true }).count()) === 0 &&
          (await withdrawOnly.getByRole('button', { name: '草稿重录' }).count()) === 0
      );
      await p.goto(`${BASE}/aiplatform/contract`);
      await p.locator(ROW).first().waitFor({ timeout: 15000 });
      await p.locator(ROW).filter({ hasText: DRAFT.contractNo }).getByRole('button', { name: /操\s*作/ }).click();
      await sleep(300);
      const withdrawOnlyOpts = await p.locator('.n-dropdown-option').allTextContents();
      h.check(
        'read+withdraw：行下拉仅撤回',
        withdrawOnlyOpts.length === 1 && withdrawOnlyOpts[0].includes('撤回'),
        JSON.stringify(withdrawOnlyOpts)
      );
      // 创建合同入口挂 contract:write——缺写码不出现
      await p.goto(`${BASE}/aiplatform/order/${CREATE_ORDER_ID}`);
      await p.locator('.aiplatform-order-detail-page .order-basic-grid').waitFor({ timeout: 15000 });
      h.check(
        '缺 contract:write：订单详情「创建合同」不出现',
        (await p.getByRole('button', { name: '创建合同' }).count()) === 0
      );
    }
  );

  // 17d. read + void：仅作废可见
  await withPermissions(['admin:aiplatform:contract:read', 'admin:aiplatform:contract:void'], async p => {
    await p.goto(`${BASE}/aiplatform/contract/${DRAFT.id}`);
    await waitDetail(p);
    const voidOnly = p.locator(DETAIL_ROOT);
    h.check(
      'read+void：详情动作条仅作废（撤回/常规写不在）',
      (await voidOnly.getByRole('button', { name: '作废' }).count()) === 1 &&
        (await voidOnly.getByRole('button', { name: '撤回' }).count()) === 0 &&
        (await voidOnly.getByRole('button', { name: '推进', exact: true }).count()) === 0 &&
        (await voidOnly.getByRole('button', { name: '草稿重录' }).count()) === 0
    );
    await p.goto(`${BASE}/aiplatform/contract`);
    await p.locator(ROW).first().waitFor({ timeout: 15000 });
    await p.locator(ROW).filter({ hasText: DRAFT.contractNo }).getByRole('button', { name: /操\s*作/ }).click();
    await sleep(300);
    const voidOnlyOpts = await p.locator('.n-dropdown-option').allTextContents();
    h.check(
      'read+void：行下拉仅作废',
      voidOnlyOpts.length === 1 && voidOnlyOpts[0].includes('作废'),
      JSON.stringify(voidOnlyOpts)
    );
  });

  // 17e. 无 contract:read：列表与详情均 403 提示且零合同请求
  await withPermissions(['admin:aiplatform:user:read'], async (p, mock) => {
    await p.goto(`${BASE}/aiplatform/contract`);
    await p.locator('.contract-list-denied').waitFor({ timeout: 15000 });
    const listDenied = (await p.locator('.contract-list-denied').innerText()).trim();
    h.check('无 contract:read：列表呈现无权提示（含 contract:read 码）', listDenied.includes('无权查看合同') && listDenied.includes('contract:read'), listDenied);
    await p.goto(`${BASE}/aiplatform/contract/${DRAFT.id}`);
    await p.locator('.contract-detail-denied').waitFor({ timeout: 15000 });
    const detailDenied = (await p.locator('.contract-detail-denied').innerText()).trim();
    h.check('无 contract:read：详情呈现无权提示', detailDenied.includes('无权查看合同'), detailDenied);
    h.check(
      '无 contract:read：零合同请求',
      mock.calls.every(c => !c.path.startsWith('/aiplatform/contracts'))
    );
  });
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
    h.summary('aiplatform-contract E2E');
  });
