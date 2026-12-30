/**
 * AI 平台订单域 E2E（#57 验收；#140 追平）——headless Chrome（playwright-core 系统 channel，免下载浏览器）
 * + page.route 全量 mock（fixtures 派生自 /v3/api-docs，见 support/order-fixtures.mjs）。
 *
 * #140 覆盖：
 * - 订单清单：归属人四字段（账号可点击跳平台用户详情／访客 ownerKind=2 不可点显示访客）＋项目名可点跳项目详情；
 *   筛选五维（status 多选/createdFrom·To/keyword 项目名或所属用户显示名/ownerAccountId 平台用户可搜索下拉/orderId 精确），
 *   externalId 筛选已删除；
 * - 订单详情独立页 `/aiplatform/order/:orderId`（本地非菜单路由）：列表详情跳转／可直达／返回／面包屑；
 *   基本信息（操作行、归属人、项目链接、价目史、PRD 快照、scope 三段、版本读面）＋写口（报价·改价／范围录入／取消／重试归档）
 *   按 order:write 门控；付款核验签内嵌（payment:read，计划详情顶层 projectId/projectName＋归属四字段，项目名／归属人可点；
 *   `?tab=payment&nodeId=` 直达并定位高亮节点）；源码包下载；
 * - 账号档案嵌件退场负向：详情无「账号档案」区、全程零 GET /aiplatform/accounts/*、列表无 externalId 筛选；
 * - 读码 order:read 门控（无码零请求＋403 提示）；写码 order:write 门控（仅读无写按钮、零写请求）。
 * - 既有覆盖回归：价目史/PRD/scope 整组录入与 ORD_033·047 透传/报价金额元转分/取消 reason 必填/源码包二进制流/
 *   写回执版本三件（wire 层核）。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/order.e2e.mjs`。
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
import * as fixtures from './support/order-fixtures.mjs';
import * as paymentFixtures from './support/payment-fixtures.mjs';
import * as projectFixtures from './support/project-fixtures.mjs';
import * as userFixtures from './support/user-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ORDER_ROW = '.n-data-table-tbody .n-data-table-tr';
const ORDER_ID = '7393120209100200009';
const PAID_ORDER_ID = '7393120209100500010';
const QUOTED_ORDER_PATH = `/aiplatform/orders/${ORDER_ID}`;
const PAID_ORDER_PATH = `/aiplatform/orders/${PAID_ORDER_ID}`;

const h = createHarness();

/** 浏览器引用提升（main 的 finally 要收口关闭；不关闭会挂住 node 事件循环）。 */
let browser = null;

/** 取 calls 里最后一条订单清单请求（筛选/分页断言用）。 */
function lastListCall(calls) {
  const listCalls = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/orders');
  return listCalls.at(-1);
}

/** 可搜索平台用户下拉：点开 → 输入关键词 → 选目标项。 */
async function pickPlatformUser(page, scope, keyword, label) {
  const select = scope.locator('.n-select').first();
  await select.click();
  await sleep(250);
  const input = scope.locator('input').first();
  await input.fill(keyword);
  await sleep(600);
  await page.locator('.n-base-select-option', { hasText: label }).first().click();
  await sleep(200);
}

/** 登录并等默认落点 /workbench。 */
async function login(page) {
  await page.goto(`${BASE}/auth/login`);
  await page.getByPlaceholder('请输入用户名').fill('admin');
  await page.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await page.getByRole('button', { name: /确\s*认/ }).click();
  await page.waitForURL(/\/workbench/, { timeout: 15000 });
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
}

async function main() {
  // ---- 前置：dev server 须在 :3001（CORS 只放行 3001，残留旧 server 会顺延 3002） ----
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-order E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, {
    order: fixtures,
    payment: paymentFixtures,
    project: projectFixtures,
    user: userFixtures
  });
  // #113 四写口回执收集（报价/范围录入/取消/重试归档——回执与详情共用同一响应记录，前端不渲染回执）
  const orderReceipt = collectReceipts(page, /^\/aiplatform\/orders\/[^/]+\/(quote|scope|cancel|retry-archive)$/);

  /* ================= 1. 登录 → 动态菜单点亮「AI 平台 / 订单管理」 ================= */
  await login(page);
  const sider = page.locator('#__GLOBAL_SIDER_MENU__');
  await sider.getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  await sider.getByText('业务运营', { exact: true }).first().click();
  await sleep(300);
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「AI 平台」目录', menuItemTexts.some(t => t.includes('AI 平台')));
  h.check('侧栏渲染「订单管理」叶子', menuItemTexts.some(t => t.includes('订单管理')));

  /* ================= 2. 列表渲染契约字段（金额 Long 分格式化 / statusName / 归属人四字段） ================= */
  await page.goto(`${BASE}/aiplatform/order`);
  await page.locator(ORDER_ROW).first().waitFor({ timeout: 15000 });
  h.check('列表首屏渲染 10 行（size=10）', (await page.locator(ORDER_ROW).count()) === 10);
  const listCall = lastListCall(calls);
  h.check('初始请求 page=1&size=10（1-based 直传）', listCall?.query.includes('page=1') && listCall?.query.includes('size=10'), listCall?.query);
  const firstRow = page.locator(ORDER_ROW).first();
  h.check('金额按分格式化（¥299.00）', await firstRow.getByText('¥299.00').isVisible());
  h.check('statusName 直读渲染（已取消）', await firstRow.getByText('已取消').isVisible());
  h.check(
    '归属人账号（四字段）：可点击链接渲染（王十二）',
    (await firstRow.locator('.order-owner-link').count()) === 1 &&
      (await firstRow.locator('.order-owner-link').innerText()).trim() === '王十二'
  );
  h.check(
    '项目名可点击链接（order-project-link）',
    (await firstRow.locator('.order-project-link').count()) === 1 &&
      (await firstRow.locator('.order-project-link').innerText()).trim() === '智能排课助手'
  );
  const guestRow = page.locator(ORDER_ROW).filter({ hasText: '幼儿绘本共读机器人' });
  h.check(
    '访客归属（ownerKind=2）：不可点且显示访客（无 owner 链接）',
    (await guestRow.getByText('访客', { exact: true }).count()) === 1 && (await guestRow.locator('.order-owner-link').count()) === 0
  );
  h.check('待报价行金额占位（-）', await page.locator(ORDER_ROW).filter({ hasText: '家校沟通助手' }).getByText('待报价').isVisible());
  h.check('筛选条无 externalId 输入（账号 External ID 不在场）', (await page.getByPlaceholder('账号 External ID').count()) === 0);

  /* ================= 2b. 交付物类型列（#113 系统单值：deliverableTypeName 直读，全表仅「系统」） ================= */
  const typeTable = page.locator('.n-data-table');
  const rowCount = await page.locator(ORDER_ROW).count();
  h.check('类型列每行恰一枚「系统」tag（系统单值）', rowCount > 0 && (await typeTable.getByText('系统', { exact: true }).count()) === rowCount);
  h.check(
    '旧「设计」「系统＋设计」两型不在场',
    (await typeTable.getByText('设计', { exact: true }).count()) === 0 && (await typeTable.getByText('系统＋设计', { exact: true }).count()) === 0
  );

  /* ================= 2c. 归属人账号可点击跳平台用户详情 ================= */
  await firstRow.locator('.order-owner-link').click();
  await page.waitForURL(/\/aiplatform\/user\/7395120209080100002$/, { timeout: 15000 });
  await page.locator('.aiplatform-user-detail-page').waitFor({ timeout: 15000 });
  h.check('列表归属人点击跳平台用户详情', new URL(page.url()).pathname === '/aiplatform/user/7395120209080100002');
  await page.goto(`${BASE}/aiplatform/order`);
  await page.locator(ORDER_ROW).first().waitFor({ timeout: 15000 });

  /* ================= 3. 五维筛选绑定查询参数（keyword / ownerAccountId / externalId 已删除） ================= */
  // 3a. keyword 按所属用户显示名（赵六）→ 命中 1 行（校园社团招新小程序）
  await page.getByPlaceholder('项目名 / 所属用户显示名').fill('赵六');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  let q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    'keyword 按所属用户显示名过滤（赵六 → 校园社团招新小程序 1 行）',
    q.get('keyword') === '赵六' && (await page.locator(ORDER_ROW).count()) === 1 &&
      (await page.locator(ORDER_ROW).first().getByText('校园社团招新小程序').count()) > 0,
    lastListCall(calls)?.query
  );
  // 3b. keyword 按项目名（教研）→ 命中 1 行
  await page.getByPlaceholder('项目名 / 所属用户显示名').fill('教研');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    'keyword 按项目名过滤（教研 → 教研备课知识库 1 行）',
    q.get('keyword') === '教研' && (await page.locator(ORDER_ROW).count()) === 1 &&
      (await page.locator(ORDER_ROW).first().getByText('教研备课知识库').count()) > 0,
    lastListCall(calls)?.query
  );
  // 重置
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  // 3c. ownerAccountId：可搜索选平台用户（王十二）→ 精确过滤命中 1 行
  const ownerItem = page.locator('.n-form-item', { hasText: '归属账号' }).first();
  await pickPlatformUser(page, ownerItem, '王十二', '王十二');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    'ownerAccountId 筛选绑所选平台用户 id 且命中 1 行（智能排课助手）',
    q.get('ownerAccountId') === '7395120209080100002' && (await page.locator(ORDER_ROW).count()) === 1 &&
      (await page.locator(ORDER_ROW).first().getByText('智能排课助手').count()) > 0,
    lastListCall(calls)?.query
  );
  // 重置
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  // 3d. 五维全组合：status 多选 + 创建区间 + keyword + ownerAccountId + orderId
  await page.locator('.n-select').first().click();
  await page.locator('.n-base-select-option', { hasText: '待报价' }).click();
  await page.locator('.n-base-select-option', { hasText: '已取消' }).click();
  await page.keyboard.press('Escape');
  const rangeInputs = page.locator('.n-date-picker input');
  await rangeInputs.nth(0).click();
  await rangeInputs.nth(0).fill('2026-09-01 00:00:00');
  await rangeInputs.nth(0).press('Tab');
  await rangeInputs.nth(1).click();
  await rangeInputs.nth(1).fill('2026-09-30 23:59:59');
  await rangeInputs.nth(1).press('Tab');
  await page.getByPlaceholder('项目名 / 所属用户显示名').fill('智能');
  await pickPlatformUser(page, ownerItem, '王十二', '王十二');
  await page.getByPlaceholder('订单号（精确）').fill('7393120209101200012');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  const filtered = lastListCall(calls);
  q = new URLSearchParams(filtered?.query ?? '');
  h.check(
    '五维筛选参数全绑定（status 多选逗号单值/createdFrom/To/keyword/ownerAccountId/orderId，无 externalId）',
    q.get('status') === '1,5' &&
      q.get('createdFrom') === '2026-09-01T00:00:00' &&
      q.get('createdTo') === '2026-09-30T23:59:59' &&
      q.get('keyword') === '智能' &&
      q.get('ownerAccountId') === '7395120209080100002' &&
      q.get('orderId') === '7393120209101200012' &&
      q.get('externalId') === null &&
      (await page.locator(ORDER_ROW).count()) === 1,
    filtered?.query
  );
  // 重置 → 参数清空
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  const reset = lastListCall(calls);
  q = new URLSearchParams(reset?.query ?? '');
  h.check(
    '重置后请求不带筛选参数（含无 externalId）',
    ['status', 'createdFrom', 'createdTo', 'keyword', 'ownerAccountId', 'orderId', 'externalId'].every(k => q.get(k) === null),
    reset?.query
  );

  /* ================= 4. 分页：翻第 2 页 → page=2（1-based） ================= */
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^2$/ }).click();
  await sleep(600);
  h.check('翻第 2 页请求 page=2（零 ±1）', lastListCall(calls)?.query.includes('page=2'), lastListCall(calls)?.query);
  h.check('第 2 页渲染 2 行（共 12 条）', (await page.locator(ORDER_ROW).count()) === 2);
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^1$/ }).click();
  await sleep(600);

  /* ================= 5. 写失败透传 toast（provider 信封 message 原样；行下拉报价路径） ================= */
  state.failNextQuote = true;
  const pendingRow = page.locator(ORDER_ROW).filter({ hasText: '家校沟通助手' });
  await pendingRow.getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option', { hasText: '报价' }).click();
  const failQuoteModal = page.locator('.n-modal');
  await failQuoteModal.getByPlaceholder('请输入报价金额').waitFor({ timeout: 5000 });
  await failQuoteModal.getByPlaceholder('请输入报价金额').fill('100');
  await failQuoteModal.getByRole('button', { name: '确认报价' }).click();
  const errorToastSeen = await waitForMessage(page, msgs => msgs.some(m => m.includes('ORD_007')));
  h.check('写失败 toast 透传 provider message（ORD_007）', Boolean(errorToastSeen), JSON.stringify(errorToastSeen));
  const failQuoteCall = calls.findLast(c => c.path.endsWith('/quote') && c.method === 'POST');
  h.check('行下拉报价 POST body amount=10000（无预填 note）', JSON.parse(failQuoteCall?.body ?? '{}').amount === 10000, failQuoteCall?.body);
  // 失败设计如此：弹窗不关（用户可修正重试）——关掉再进下一步
  await failQuoteModal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  /* ================= 6. 详情独立页（/aiplatform/order/:orderId）：入口 / 基本信息 / 面包屑 ================= */
  const quotedRow = page.locator(ORDER_ROW).filter({ hasText: '教研备课知识库' });
  await quotedRow.getByRole('button', { name: /详\s*情/ }).click();
  await page.waitForURL(new RegExp(`/aiplatform/order/${ORDER_ID}$`), { timeout: 15000 });
  const detailPage = page.locator('.aiplatform-order-detail-page');
  await detailPage.locator('.order-basic-grid').waitFor({ timeout: 15000 });
  h.check('列表「详情」跳独立详情页 /aiplatform/order/:orderId', new URL(page.url()).pathname === `/aiplatform/order/${ORDER_ID}`);
  const detailCalls = () => calls.filter(c => c.method === 'GET' && c.path === QUOTED_ORDER_PATH);
  h.check('详情独立页发 GET /orders/{id}', detailCalls().length >= 1);
  const detailBreadcrumb = ((await page.locator('.n-breadcrumb').first().innerText().catch(() => '')) ?? '').trim();
  h.check('详情页面包屑含 订单管理 与 订单详情', detailBreadcrumb.includes('订单管理') && detailBreadcrumb.includes('订单详情'), detailBreadcrumb);
  const headerText = await page.locator('.order-detail-header').innerText();
  h.check(
    '头部：订单详情标题＋订单号＋状态标签（已报价）',
    headerText.includes(ORDER_ID) &&
      headerText.includes('订单详情') &&
      (await page.locator('.order-detail-header .order-status-tag').innerText()).trim() === '已报价',
    headerText
  );
  const priceRows = detailPage.locator('.n-data-table-tbody .n-data-table-tr');
  await sleep(400);
  h.check('详情页渲染价目史两行（append-only 新→旧）', (await priceRows.count()) === 2);
  h.check('价目行带操作者（运营甲）', (await detailPage.getByText('运营甲').count()) > 0);
  h.check('存量行操作者占位（-）', (await priceRows.filter({ hasText: '初拟（存量迁移行）' }).getByText('-').count()) > 0);
  h.check('PRD 快照渲染', await detailPage.getByText('PRD 快照').isVisible());
  h.check('详情回显金额 ¥499.00', (await detailPage.getByText('¥499.00').count()) >= 2);
  h.check('详情栅格类型项 tag（系统单值）', await detailPage.getByText('系统', { exact: true }).isVisible());
  h.check(
    '详情归属人四字段：账号可点击链接（钱七）',
    (await detailPage.locator('.order-basic-grid .order-owner-link').count()) === 1 &&
      (await detailPage.locator('.order-basic-grid .order-owner-link').innerText()).trim() === '钱七'
  );
  h.check(
    '详情项目名可点击链接（教研备课知识库）',
    (await detailPage.locator('.order-basic-grid .order-project-link').count()) === 1 &&
      (await detailPage.locator('.order-basic-grid .order-project-link').innerText()).trim() === '教研备课知识库'
  );
  h.check(
    '账号档案嵌件退场负向：详情无「账号档案」区、零 /accounts/ 调用',
    (await detailPage.getByText('账号档案').count()) === 0 && calls.every(c => !c.path.startsWith('/aiplatform/accounts/'))
  );

  /* ================= 6b. #92 scope 三段读面＋未支付范围整组录入（ORD_033 透传后成功回读）；#113 版本读面 ================= */
  const newOrderVersions = await gridVersions(detailPage);
  h.check('详情版本读面（新单）：已确认版本号 4／双版本 null「—」', newOrderVersions.join('|') === '4|—|—', newOrderVersions.join('|'));
  h.check('详情 scope 三段（交付/验收/工期）',
    (await detailPage.getByText('管理后台＋小程序（含 5 个核心页面）').count()) > 0 &&
      (await detailPage.getByText('按 PRD v3 逐项验收').count()) > 0 &&
      (await detailPage.getByText('4 周（含 1 周联调）').count()) > 0);

  const scopeDetailReadsBefore = detailCalls().length;
  await detailPage.getByRole('button', { name: '范围录入' }).click();
  const scopeModal = page.locator('.n-modal').filter({ hasText: '订单范围录入' });
  await scopeModal.getByPlaceholder('交付清单（空＝清空该段）').fill('管理后台＋小程序（含 6 个核心页面）');
  await scopeModal.getByPlaceholder('验收方式（空＝清空该段）').fill('');
  await scopeModal.getByPlaceholder('工期口径（空＝清空该段）').fill('5 周（含 1 周联调）');
  state.failNextOrderScope = true;
  await scopeModal.getByRole('button', { name: '整组提交' }).click();
  const scopeError = await waitForMessage(page, msgs => msgs.some(m => m.includes('ORD_033')));
  h.check('范围录入 409 ORD_033 透传 toast', Boolean(scopeError), JSON.stringify(scopeError));
  h.check('范围录入失败保持弹窗可修正重试', await scopeModal.isVisible());
  await scopeModal.getByRole('button', { name: '整组提交' }).click();
  await detailPage.getByText('管理后台＋小程序（含 6 个核心页面）').waitFor({ timeout: 10000 });
  const scopeCall = calls.findLast(c => c.method === 'POST' && c.path === `${QUOTED_ORDER_PATH}/scope`);
  const scopeBody = JSON.parse(scopeCall?.body ?? '{}');
  h.check('scope 三段整组提交（空段=null）',
    scopeBody.scopeDeliverables === '管理后台＋小程序（含 6 个核心页面）' &&
      scopeBody.scopeAcceptance === null &&
      scopeBody.scopeTimeline === '5 周（含 1 周联调）',
    scopeCall?.body);
  h.check('scope 成功回读订单详情（新值与空段「—」）',
    detailCalls().length === scopeDetailReadsBefore + 1 &&
      (await detailPage.getByText('管理后台＋小程序（含 6 个核心页面）').count()) > 0 &&
      (await detailPage.getByText('5 周（含 1 周联调）').count()) > 0 &&
      (await detailPage.getByText('—', { exact: true }).count()) > 0);
  h.check('写成功回读后已确认版本号照读（4）', (await gridValue(detailPage, '已确认版本号')) === '4');

  /* ================= 7. 三写之一：改价（已报价=改价，amount 元→分 + note） ================= */
  const detailCallsBefore = detailCalls().length;
  await detailPage.getByRole('button', { name: /改\s*价/ }).click();
  const quoteModal = page.locator('.n-modal');
  await quoteModal.getByPlaceholder('请输入报价金额').fill('599.5');
  await quoteModal.getByPlaceholder('选填，至多 1000 字').fill('第二轮迭代加价');
  await quoteModal.getByRole('button', { name: '确认报价' }).click();
  await sleep(800);
  const quoteCall = calls.findLast(c => c.path.endsWith('/quote') && c.method === 'POST');
  const quoteBody = JSON.parse(quoteCall?.body ?? '{}');
  h.check('改价 POST body amount=59950（元→分取整）+ note', quoteBody.amount === 59950 && quoteBody.note === '第二轮迭代加价', quoteCall?.body);
  h.check('改价成功后回读详情', detailCalls().length > detailCallsBefore);
  const quoteToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('报价成功')));
  h.check('改价成功 toast', Boolean(quoteToast), JSON.stringify(quoteToast));

  /* ================= 8. 三写之二：取消（reason 必填，空禁用确认） ================= */
  await detailPage.getByRole('button', { name: '取消订单' }).click();
  const cancelModal = page.locator('.n-modal');
  await cancelModal.getByPlaceholder('取消原因（必填）').waitFor({ timeout: 5000 });
  const confirmBtn = cancelModal.getByRole('button', { name: '确认取消' });
  h.check('取消原因空时确认禁用', await confirmBtn.isDisabled());
  await cancelModal.getByPlaceholder('取消原因（必填）').fill('需求变更，客户暂缓');
  state.failNextCancelSigned = true;
  await confirmBtn.click();
  const signedCancelError = await waitForMessage(page, msgs => msgs.some(m => m.includes('ORD_047') && m.includes('需求变化请在对话区沟通')));
  h.check('ORD_047 取消关门文案原样透传（含对话区指引，不判码）', Boolean(signedCancelError), JSON.stringify(signedCancelError));
  h.check('ORD_047 失败保持取消弹窗', await cancelModal.isVisible());
  await confirmBtn.click();
  await sleep(800);
  const cancelCall = calls.findLast(c => c.path.endsWith('/cancel') && c.method === 'POST');
  h.check('取消 POST body reason', JSON.parse(cancelCall?.body ?? '{}').reason === '需求变更，客户暂缓', cancelCall?.body);
  const cancelToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('订单已取消')));
  h.check('取消成功 toast', Boolean(cancelToast), JSON.stringify(cancelToast));

  /* ================= 8b. 返回订单列表 + 详情独立页可直达 ================= */
  await page.locator('.order-back-btn').click();
  await page.locator(ORDER_ROW).first().waitFor({ timeout: 15000 });
  h.check('返回按钮回到订单列表页', new URL(page.url()).pathname === '/aiplatform/order');
  await page.goto(`${BASE}/aiplatform/order/${ORDER_ID}`);
  await page.locator('.aiplatform-order-detail-page .order-basic-grid').waitFor({ timeout: 15000 });
  h.check('详情独立页可直达（URL 保留）', new URL(page.url()).pathname === `/aiplatform/order/${ORDER_ID}`);

  /* ================= 9. 已支付单：源码包下载 / 重试归档（行下拉） / 付款核验签内嵌 ================= */
  await page.goto(`${BASE}/aiplatform/order`);
  await page.locator(ORDER_ROW).first().waitFor({ timeout: 15000 });
  const paidRow = page.locator(ORDER_ROW).filter({ hasText: '校园社团招新小程序' });
  await paidRow.getByRole('button', { name: /详\s*情/ }).click();
  await page.waitForURL(new RegExp(`/aiplatform/order/${PAID_ORDER_ID}$`), { timeout: 15000 });
  await page.locator('.aiplatform-order-detail-page .order-basic-grid').waitFor({ timeout: 15000 });
  h.check('已支付订单不出「范围录入」（status 1|2 门控）', (await detailPage.getByRole('button', { name: '范围录入' }).count()) === 0);
  h.check('已支付订单出「重试归档」（order:write）', (await detailPage.getByRole('button', { name: '重试归档' }).count()) === 1);
  h.check('已支付订单出「创建合同」（contract:write）', (await detailPage.getByRole('button', { name: '创建合同' }).count()) === 1);
  const legacyOrderVersions = await gridVersions(detailPage);
  h.check('详情版本读面（遗留单）：已确认版本号「—」／PRD 2／Demo 1 照读', legacyOrderVersions.join('|') === '—|2|1', legacyOrderVersions.join('|'));
  h.check(
    '已支付单归属人／项目链接渲染（赵六／校园社团招新小程序）',
    (await detailPage.locator('.order-basic-grid .order-owner-link').innerText()).trim() === '赵六' &&
      (await detailPage.locator('.order-basic-grid .order-project-link').innerText()).trim() === '校园社团招新小程序'
  );
  await detailPage.getByRole('button', { name: '下载源码包' }).click();
  await sleep(800);
  h.check(
    '源码包 GET source-package（二进制流端点）',
    calls.some(c => c.path === `${PAID_ORDER_PATH}/source-package` && c.method === 'GET')
  );
  const downloadToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('源码包下载成功')));
  h.check('下载成功 toast', Boolean(downloadToast), JSON.stringify(downloadToast));
  h.check('取件全程零 design-package 请求', calls.every(c => !c.path.endsWith('/design-package')));

  // 9b. 详情页「归属人」点击跳平台用户详情（赵六在用户 fixtures 内）
  await detailPage.locator('.order-basic-grid .order-owner-link').click();
  await page.waitForURL(/\/aiplatform\/user\/7395120209080100001$/, { timeout: 15000 });
  await page.locator('.aiplatform-user-detail-page').waitFor({ timeout: 15000 });
  h.check('详情归属人点击跳平台用户详情', new URL(page.url()).pathname === '/aiplatform/user/7395120209080100001');

  // 9c. 详情页「项目名」点击跳项目详情
  await page.goto(`${BASE}/aiplatform/order/${PAID_ORDER_ID}`);
  await page.locator('.aiplatform-order-detail-page .order-basic-grid').waitFor({ timeout: 15000 });
  await page.locator('.aiplatform-order-detail-page .order-basic-grid .order-project-link').click();
  await page.waitForURL(/\/aiplatform\/project\/7392120209100500010$/, { timeout: 15000 });
  await page.locator('.aiplatform-project-detail-page').waitFor({ timeout: 15000 });
  h.check('订单详情项目名点击跳项目详情', new URL(page.url()).pathname === '/aiplatform/project/7392120209100500010');

  /* ================= 9d. 付款核验签内嵌（payment:read）：切签加载＋计划顶层项目/归属人 ================= */
  await page.goto(`${BASE}/aiplatform/order/${PAID_ORDER_ID}`);
  await page.locator('.aiplatform-order-detail-page .order-basic-grid').waitFor({ timeout: 15000 });
  const detailTabs = (await page.locator('.aiplatform-order-detail-page .n-tabs-tab').allTextContents()).map(t => t.trim());
  h.check('两页签：基本信息／付款核验', detailTabs.includes('基本信息') && detailTabs.includes('付款核验'), JSON.stringify(detailTabs));
  await page.locator('.aiplatform-order-detail-page .n-tabs-tab').filter({ hasText: '付款核验' }).click();
  await page.locator('.payment-node-table').waitFor({ timeout: 10000 });
  h.check(
    '切付款核验签发 GET payment-plan 并渲染计划概览',
    calls.some(c => c.method === 'GET' && c.path === `${PAID_ORDER_PATH}/payment-plan`) &&
      (await page.getByText('计划概览').isVisible()) &&
      (await page.getByText('SG-8K2QPD', { exact: true }).first().isVisible())
  );
  h.check(
    '付款核验签计划顶层项目（可点跳项目详情）与归属人四字段（账号可点跳用户详情）',
    (await page.locator('.payment-project-link').innerText()).trim() === '校园社团招新小程序' &&
      (await page.locator('.payment-owner-link').innerText()).trim() === '赵六'
  );
  await page.locator('.payment-project-link').click();
  await page.waitForURL(/\/aiplatform\/project\/7392120209100500010$/, { timeout: 15000 });
  h.check('付款核验签项目名点击跳项目详情', new URL(page.url()).pathname === '/aiplatform/project/7392120209100500010');

  /* ================= 9e. 付款核验签深链 `?tab=payment&nodeId=` 直达并定位节点（#142 承接） ================= */
  const TARGET_NODE_ID = '7398110209101200032';
  await page.goto(`${BASE}/aiplatform/order/${PAID_ORDER_ID}?tab=payment&nodeId=${TARGET_NODE_ID}`);
  await page.locator('.payment-node-table').waitFor({ timeout: 15000 });
  const activeTabText = ((await page.locator('.aiplatform-order-detail-page .n-tabs-tab--active').innerText()) ?? '').trim();
  const targetRow = page.locator('.payment-node-row--target');
  await targetRow.waitFor({ timeout: 5000 });
  h.check(
    '?tab=payment&nodeId= 直达付款核验签并定位目标节点（高亮行＝二期进度款）',
    activeTabText === '付款核验' &&
      (await targetRow.count()) === 1 &&
      (await targetRow.innerText()).includes('二期进度款'),
    `${activeTabText}|${await targetRow.innerText().catch(() => '')}`
  );
  h.check('深链刷新后 URL query 保留 tab/nodeId', new URL(page.url()).searchParams.get('tab') === 'payment' && new URL(page.url()).searchParams.get('nodeId') === TARGET_NODE_ID);

  /* ================= 10. 重试归档（列表行下拉，已支付未归档卡单——写码 order:write） ================= */
  await page.goto(`${BASE}/aiplatform/order`);
  await page.locator(ORDER_ROW).first().waitFor({ timeout: 15000 });
  await paidRow.getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option', { hasText: '重试归档' }).click();
  await page.locator('.n-modal').getByRole('button', { name: /确\s*认/ }).click();
  await sleep(800);
  h.check('重试归档 POST retry-archive 端点', calls.some(c => c.path.endsWith('/retry-archive') && c.method === 'POST'));
  const retryToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已触发归档重试')));
  h.check('重试归档成功 toast', Boolean(retryToast), JSON.stringify(retryToast));

  /* ================= 11. 账号档案嵌件退场负向（全局） ================= */
  h.check(
    '全程零账号档案端点调用（GET /aiplatform/accounts/* 零请求）',
    calls.every(c => !c.path.startsWith('/aiplatform/accounts/')),
    JSON.stringify(calls.filter(c => c.path.includes('/accounts/')).map(c => c.path))
  );
  h.check(
    '订单清单请求全程不带 externalId 参数',
    calls
      .filter(c => c.path === '/aiplatform/orders' && c.method === 'GET')
      .every(c => !new URLSearchParams(c.query ?? '').has('externalId'))
  );

  /* ================= 12. 详情 404（ORD_001 原文页内＋toast） ================= */
  await page.goto(`${BASE}/aiplatform/order/9999999999999999999`);
  await page.locator('.order-detail-error').waitFor({ timeout: 10000 });
  const notFoundText = (await page.locator('.order-detail-error').innerText()).trim();
  h.check('不存在订单：404 ORD_001 原文页内展示', notFoundText.includes('ORD_001') && notFoundText.includes('订单不存在'), notFoundText);
  const notFoundToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('ORD_001')));
  h.check('不存在订单：onError toast 原文透传', Boolean(notFoundToast), JSON.stringify(notFoundToast));

  /* ================= 13. 四写口回执同带版本三件（#113：wire 层核） ================= */
  const NEW_ORDER_VERSIONS = { confirmedVersionNo: 4, prdVersionNo: null, demoVersionNo: null };
  for (const action of ['quote', 'scope', 'cancel']) {
    const receipt = await orderReceipt(`${QUOTED_ORDER_PATH}/${action}`);
    h.check(
      `写回执同带版本三件——${action}（新单：confirmedVersionNo=4／双版本 null）`,
      hasVersions(receipt, NEW_ORDER_VERSIONS),
      JSON.stringify(receipt)
    );
  }
  const retryReceipt = await orderReceipt(`${PAID_ORDER_PATH}/retry-archive`);
  h.check(
    '写回执同带版本三件——retry-archive（遗留单：confirmedVersionNo=null／双版本 2·1 照读）',
    hasVersions(retryReceipt, { confirmedVersionNo: null, prdVersionNo: 2, demoVersionNo: 1 }),
    JSON.stringify(retryReceipt)
  );

  /* ================= 14. 权限门控（读码 order:read／写码 order:write／payment:read） ================= */
  const permCodes = codes => ({ roleCodes: ['OPERATOR'], permissions: codes });
  async function withPermissions(codes, run) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const p = await ctx.newPage();
      p.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
      const mock = await installAiplatformMocks(p, {
        order: fixtures,
        payment: paymentFixtures,
        project: projectFixtures,
        user: userFixtures,
        authOverride: permCodes(codes)
      });
      await login(p);
      await run(p, mock);
    } finally {
      await ctx.close();
    }
  }

  // 14a. 仅 order:read：列表可读、无行操作下拉；详情可读、无任何 order 写按钮；无 payment:read 不渲染付款签且零 payment-plan 请求
  await withPermissions(['admin:aiplatform:order:read'], async (p, mock) => {
    await p.goto(`${BASE}/aiplatform/order`);
    await p.locator(ORDER_ROW).first().waitFor({ timeout: 15000 });
    h.check(
      '仅 order:read：列表照读，行操作下拉不出现（无 order:write）',
      (await p.locator(ORDER_ROW).count()) === 10 &&
        (await p.locator(ORDER_ROW).filter({ hasText: '家校沟通助手' }).getByRole('button', { name: /操\s*作/ }).count()) === 0 &&
        (await p.locator(ORDER_ROW).filter({ hasText: '校园社团招新小程序' }).getByRole('button', { name: /操\s*作/ }).count()) === 0
    );
    await p.goto(`${BASE}/aiplatform/order/${ORDER_ID}`);
    await p.locator('.aiplatform-order-detail-page .order-basic-grid').waitFor({ timeout: 15000 });
    h.check(
      '仅 order:read：详情无报价/改价、取消、范围录入写按钮；源码包下载（读）在场',
      (await p.getByRole('button', { name: /改\s*价/ }).count()) === 0 &&
        (await p.getByRole('button', { name: '取消订单' }).count()) === 0 &&
        (await p.getByRole('button', { name: '范围录入' }).count()) === 0 &&
        (await p.getByRole('button', { name: '下载源码包' }).count()) === 1
    );
    h.check('仅 order:read：创建合同钮（contract:write）不出现', (await p.getByRole('button', { name: '创建合同' }).count()) === 0);
    const tabs = (await p.locator('.aiplatform-order-detail-page .n-tabs-tab').allTextContents()).map(t => t.trim());
    h.check('无 payment:read：付款核验页签不渲染', !tabs.includes('付款核验') && tabs.includes('基本信息'), JSON.stringify(tabs));
    await p.goto(`${BASE}/aiplatform/order/${PAID_ORDER_ID}`);
    await p.locator('.aiplatform-order-detail-page .order-basic-grid').waitFor({ timeout: 15000 });
    h.check('仅 order:read：已支付单不出重试归档钮', (await p.getByRole('button', { name: '重试归档' }).count()) === 0);
    h.check(
      '仅 order:read：零写请求、零 payment-plan 请求',
      mock.calls.every(
        c =>
          !(c.method === 'POST' && c.path.startsWith('/aiplatform/')) &&
          !c.path.endsWith('/payment-plan') &&
          !c.path.startsWith('/aiplatform/accounts/')
      )
    );
  });

  // 14b. 无 order:read：列表与详情均 403 提示且零订单请求
  await withPermissions(['admin:aiplatform:user:read'], async (p, mock) => {
    await p.goto(`${BASE}/aiplatform/order`);
    await p.locator('.n-result').waitFor({ timeout: 15000 });
    const listDenied = (await p.locator('.n-result').innerText()).trim();
    h.check('无 order:read：列表呈现无权提示（含 order:read 码）', listDenied.includes('无权查看订单') && listDenied.includes('order:read'), listDenied);
    await p.goto(`${BASE}/aiplatform/order/${ORDER_ID}`);
    await p.locator('.order-detail-denied').waitFor({ timeout: 15000 });
    const detailDenied = (await p.locator('.order-detail-denied').innerText()).trim();
    h.check('无 order:read：详情呈现无权提示', detailDenied.includes('无权查看订单'), detailDenied);
    h.check(
      '无 order:read：零订单列表/详情请求、零 payment-plan 请求',
      mock.calls.every(c => !c.path.startsWith('/aiplatform/orders'))
    );
  });
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    // 浏览器不关闭会挂住 node 事件循环（异常路径也要收口）
    if (browser) await browser.close();
    h.summary('aiplatform-order E2E');
  });
