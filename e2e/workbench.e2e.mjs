/**
 * 工作台页 E2E（#134 验收）——headless Chrome（playwright-core 系统 channel，免下载浏览器）
 * + page.route 全量 mock（fixtures 派生自 /v3/api-docs，见 support/workbench-fixtures.mjs）。
 *
 * 覆盖验收（#134）：
 * - 登录默认落 `/workbench`（`/menus/my` home=null → 首可见叶兜底工作台）；侧栏工作台叶在场、无「首页」；
 *   根路径 `/` 重定向 /workbench；旧 `/home` 不重定向且落 404 页；工作台只调一次 overview 读口。
 * - 六块按响应中存在与否渲染、固定声明序（付款凭证 → 数据标注 → 余额告警 → 资源异常 → 启动中项目 →
 *   处理中合同/订单）；计数 Long-string 转数展示（'1234' → '1,234'）；≤5 条明细行形状与各域清单行同形。
 * - 降级块只显错误信封原文（httpStatus/code/message）、不显计数与明细，其余块照常、整页不失败；
 *   处理中块拆 contracts/orders 两子块，任一子块降级 → 整体 degraded 且 count 省略、另一子块照常。
 * - 资源块 count=null（从未采样）显示「未采样／—」、不显 0，三类计数与 sampledAt 正确、明细 kind 三类；
 *   已采样真零（count='0'）与从未采样呈现不同。
 * - 每块入口按 entry.routePath＋query 跳转（含 /aiplatform/payment/pending、
 *   /aiplatform/sediment/draft?status=1、/aiplatform/project?keepRunning=true&containerStatus=2 等）；
 *   条目点击直达对应详情页／清单（项目/订单/合同/供应商账号详情、待核验清单、数据标注、资源面）。
 * - 按读码过滤：无读码块字段省略不占位（仅余项目块＋订单子块）；快捷入口按对应读码显隐且可达。
 * - 不做装饰图表（工作台容器内零 canvas）。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/workbench.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as projectFixtures from './support/project-fixtures.mjs';
import * as contractFixtures from './support/contract-fixtures.mjs';
import * as sedimentFixtures from './support/sediment-draft-fixtures.mjs';
import * as providerAccountFixtures from './support/provider-account-fixtures.mjs';
import * as resourceFixtures from './support/resource-fixtures.mjs';
import * as workbenchFixtures from './support/workbench-fixtures.mjs';

const BASE = 'http://localhost:3001';
const BLOCK_ORDER = [
  'pendingPaymentVouchers',
  'pendingSedimentDrafts',
  'providerBalanceAlerts',
  'resourceAnomalies',
  'keepRunningStartingProjects',
  'inProgressContractsOrders'
];

const h = createHarness();

/** 浏览器引用提升（main 的 finally 要收口关闭；不关闭会挂住 node 事件循环）。 */
let browser = null;

/** 登录并等待默认落点 `/workbench`（动态菜单 home=null → 兜底首可见叶工作台）。 */
async function loginToWorkbench(page) {
  await page.goto(`${BASE}/auth/login`);
  await page.getByPlaceholder('请输入用户名').fill('admin');
  await page.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await page.getByRole('button', { name: /确\s*认/ }).click();
  await page.waitForURL(url => url.pathname === '/workbench', { timeout: 15000 });
  await page.locator('.workbench-page').waitFor({ timeout: 15000 });
  await page.locator('.workbench-block').first().waitFor({ timeout: 15000 });
}

/** 打开独立上下文跑一份 overview 变体（权限过滤/降级/未采样档），以工作台页面断言为主。 */
async function withWorkbenchContext(overview, run) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const page = await ctx.newPage();
    page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
    await installAiplatformMocks(page, { workbench: { OVERVIEW: overview } });
    await loginToWorkbench(page);
    await run(page);
  } finally {
    await ctx.close();
  }
}

/** 返回工作台页并等待概览重新渲染（断言间导航复位）。 */
async function backToWorkbench(page) {
  await page.goto(`${BASE}/workbench`);
  await page.locator('.workbench-page').waitFor({ timeout: 15000 });
  await page.locator('.workbench-block').first().waitFor({ timeout: 15000 });
}

/** 校验 URL query 键值全等（空对象＝无 query）。 */
function sameQuery(actual, expected) {
  const actualKeys = Object.keys(actual).sort();
  const expectedKeys = Object.keys(expected).sort();
  return (
    actualKeys.length === expectedKeys.length &&
    expectedKeys.every(key => actual[key] === expected[key])
  );
}

async function main() {
  // ---- 前置：dev server 须在 :3001（CORS 只放行 3001，残留旧 server 会顺延 3002） ----
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-workbench E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls } = await installAiplatformMocks(page, {
    order: orderFixtures,
    project: projectFixtures,
    contract: contractFixtures,
    sedimentDraft: sedimentFixtures,
    providerAccount: providerAccountFixtures,
    resource: resourceFixtures,
    workbench: workbenchFixtures
  });

  /* ================= 1. 登录默认落 /workbench；侧栏工作台叶；旧 /home 退役 404 ================= */
  await loginToWorkbench(page);
  h.check('登录默认落 /workbench（menus home=null 兜底首可见叶工作台）', page.url().includes('/workbench'));
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「工作台」叶', menuItemTexts.some(t => t.includes('工作台')));
  h.check('侧栏无退役「首页」菜单', menuItemTexts.every(t => !t.includes('首页')));
  h.check(
    '工作台概览读口发起 1 次 GET /aiplatform/workbench/overview',
    calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/workbench/overview').length === 1
  );
  h.check('无装饰图表（工作台容器内零 canvas）', (await page.locator('.workbench-page canvas').count()) === 0);

  const generatedAt = (await page.locator('.workbench-generated-at').textContent()) ?? '';
  h.check('展示聚合时刻 generatedAt（2026-12-30 10:00:00）', generatedAt.includes('2026-12-30 10:00:00'), generatedAt);

  /* ================= 2. 六块固定声明序 + 计数/明细/入口 ================= */
  const blocks = page.locator('.workbench-block');
  const blockOrder = await blocks.evaluateAll(els => els.map(el => el.getAttribute('data-block')));
  h.check('六块按固定声明序渲染', JSON.stringify(blockOrder) === JSON.stringify(BLOCK_ORDER), JSON.stringify(blockOrder));
  h.check(
    '六块均非降级（data-degraded=false）',
    (await page.locator('.workbench-block[data-degraded="true"]').count()) === 0 &&
      (await page.locator('.workbench-block[data-degraded="false"]').count()) === 6
  );

  const block = name => page.locator(`.workbench-block[data-block="${name}"]`);

  // 2a. 待核验付款凭证块
  const paymentBlock = block('pendingPaymentVouchers');
  h.check('待核验付款凭证：标题渲染', (await paymentBlock.getByText('待核验付款凭证').count()) > 0);
  h.check('待核验付款凭证：count=3', (await paymentBlock.locator('.block-count').textContent()) === '3');
  h.check('待核验付款凭证：3 条明细', (await paymentBlock.locator('.block-item').count()) === 3);
  const paymentText = (await paymentBlock.textContent()) ?? '';
  h.check(
    '待核验付款凭证明细：项目名／合同号／节点名／待付金额（¥19,200.00）／归属人',
    paymentText.includes('教研备课知识库') &&
      paymentText.includes('SG-8K2QPD') &&
      paymentText.includes('首期开工款') &&
      paymentText.includes('¥19,200.00') &&
      paymentText.includes('王十二')
  );

  // 2b. 待审核数据标注块（count Long-string '1234' → 千分位 '1,234'）
  const sedimentBlock = block('pendingSedimentDrafts');
  h.check('待审核数据标注：count Long 字符串转数展示（1,234）', (await sedimentBlock.locator('.block-count').textContent()) === '1,234');
  h.check('待审核数据标注：2 条明细', (await sedimentBlock.locator('.block-item').count()) === 2);
  const sedimentText = (await sedimentBlock.textContent()) ?? '';
  h.check(
    '待审核数据标注明细：标题／类别中文名／项目名',
    sedimentText.includes('官网改版需求案例') &&
      sedimentText.includes('需求案例') &&
      sedimentText.includes('宠物店官网') &&
      sedimentText.includes('排课冲突先提示后合并')
  );

  // 2c. 供应商余额告警块
  const balanceBlock = block('providerBalanceAlerts');
  h.check('供应商余额告警：count=2', (await balanceBlock.locator('.block-count').textContent()) === '2');
  h.check('供应商余额告警：2 条明细', (await balanceBlock.locator('.block-item').count()) === 2);
  const balanceText = (await balanceBlock.textContent()) ?? '';
  h.check(
    '余额告警明细：账号／余额／阈值／低余额与标红标记',
    balanceText.includes('deepseek') &&
      balanceText.includes('42.5') &&
      balanceText.includes('100') &&
      balanceText.includes('volcengine') &&
      balanceText.includes('低余额') &&
      balanceText.includes('标红')
  );

  // 2d. 资源异常块
  const resourceBlock = block('resourceAnomalies');
  h.check('资源异常：count=6（1+2+3）', (await resourceBlock.locator('.block-count').textContent()) === '6');
  h.check(
    '资源异常：三类计数 1/2/3',
    (await resourceBlock.locator('[data-resource-count="orphanContainer"]').textContent()) === '1' &&
      (await resourceBlock.locator('[data-resource-count="orphanVolume"]').textContent()) === '2' &&
      (await resourceBlock.locator('[data-resource-count="lostWorkspace"]').textContent()) === '3'
  );
  const resourceSampledAt = (await resourceBlock.locator('.resource-sampled-at').textContent()) ?? '';
  h.check('资源异常：sampledAt 渲染', resourceSampledAt.includes('2026-12-30 09:55:00'), resourceSampledAt);
  h.check('资源异常：3 条明细（kind 1/2/3 三类）', (await resourceBlock.locator('.block-item').count()) === 3);
  const resourceText = (await resourceBlock.textContent()) ?? '';
  h.check(
    '资源异常明细：无主容器／无主卷／在册失联 与各自数量',
    resourceText.includes('无主容器') && resourceText.includes('无主卷') && resourceText.includes('在册失联')
  );

  // 2e. 保持运行启动中项目块
  const keepRunningBlock = block('keepRunningStartingProjects');
  h.check('保持运行启动中项目：count=1', (await keepRunningBlock.locator('.block-count').textContent()) === '1');
  const keepRunningText = (await keepRunningBlock.textContent()) ?? '';
  h.check(
    '保持运行启动中项目明细：项目名／归属人／容器状态',
    keepRunningText.includes('智能排课助手') && keepRunningText.includes('王十二') && keepRunningText.includes('启动中')
  );

  // 2f. 处理中合同/订单块（两子块各自计数/入口/预览）
  const inProgressBlock = block('inProgressContractsOrders');
  h.check('处理中合同/订单：整体 count=13（6+7）', (await inProgressBlock.locator('.block-count').textContent()) === '13');
  const contractsPart = inProgressBlock.locator('[data-part="contracts"]');
  const ordersPart = inProgressBlock.locator('[data-part="orders"]');
  h.check(
    '处理中块拆合同／订单两子块',
    (await contractsPart.count()) === 1 && (await ordersPart.count()) === 1
  );
  h.check('处理中合同子块：count=6', (await contractsPart.locator('.part-count').textContent()) === '6');
  h.check('处理中订单子块：count=7', (await ordersPart.locator('.part-count').textContent()) === '7');
  const contractsText = (await contractsPart.textContent()) ?? '';
  const ordersText = (await ordersPart.textContent()) ?? '';
  h.check(
    '合同子块明细：合同号／项目名',
    contractsText.includes('SG-WB001') && contractsText.includes('教研备课知识库') && contractsText.includes('签署进行中')
  );
  h.check(
    '订单子块明细：项目名／归属人／金额（¥299.00）',
    ordersText.includes('宠物店官网') && ordersText.includes('赵六') && ordersText.includes('¥299.00')
  );

  /* ================= 3. 入口按钮：entry.routePath + query 跳转 ================= */
  const clickAndCheck = async (trigger, expectedPath, expectedQuery = {}) => {
    await trigger.click();
    await page.waitForURL(url => url.pathname === expectedPath, { timeout: 10000 });
    const url = new URL(page.url());
    return sameQuery(Object.fromEntries(url.searchParams.entries()), expectedQuery);
  };

  h.check(
    '待核验付款入口 → /aiplatform/payment/pending',
    await clickAndCheck(block('pendingPaymentVouchers').locator('.block-entry'), '/aiplatform/payment/pending')
  );
  await backToWorkbench(page);
  h.check(
    '待审核标注入口 → /aiplatform/sediment/draft?status=1',
    await clickAndCheck(block('pendingSedimentDrafts').locator('.block-entry'), '/aiplatform/sediment/draft', { status: '1' })
  );
  await backToWorkbench(page);
  h.check(
    '余额告警入口 → /aiplatform/provider/account',
    await clickAndCheck(block('providerBalanceAlerts').locator('.block-entry'), '/aiplatform/provider/account')
  );
  await backToWorkbench(page);
  h.check(
    '资源异常入口 → /aiplatform/resource',
    await clickAndCheck(block('resourceAnomalies').locator('.block-entry'), '/aiplatform/resource')
  );
  await backToWorkbench(page);
  h.check(
    '启动中项目入口 → /aiplatform/project?keepRunning=true&containerStatus=2',
    await clickAndCheck(block('keepRunningStartingProjects').locator('.block-entry'), '/aiplatform/project', {
      keepRunning: 'true',
      containerStatus: '2'
    })
  );
  await backToWorkbench(page);
  h.check(
    '合同子块入口 → /aiplatform/contract?status=1,2,3',
    await clickAndCheck(
      block('inProgressContractsOrders').locator('[data-part="contracts"] .part-entry'),
      '/aiplatform/contract',
      { status: '1,2,3' }
    )
  );
  await backToWorkbench(page);
  h.check(
    '订单子块入口 → /aiplatform/order?status=1,2,3',
    await clickAndCheck(
      block('inProgressContractsOrders').locator('[data-part="orders"] .part-entry'),
      '/aiplatform/order',
      { status: '1,2,3' }
    )
  );
  await backToWorkbench(page);

  /* ================= 4. 条目点击直达对应目标页 ================= */
  const clickItemAndCheck = async (scope, itemIndex, expectedPath, expectedQuery = {}) => {
    await scope.locator('.block-item').nth(itemIndex).click();
    await page.waitForURL(url => url.pathname === expectedPath, { timeout: 10000 });
    const url = new URL(page.url());
    return sameQuery(Object.fromEntries(url.searchParams.entries()), expectedQuery);
  };

  h.check(
    '付款凭证条目 → 待核验清单并带 orderId/nodeId',
    await clickItemAndCheck(block('pendingPaymentVouchers'), 0, '/aiplatform/payment/pending', {
      orderId: '7393120209100200009',
      nodeId: '911'
    })
  );
  await backToWorkbench(page);
  h.check(
    '标注草稿条目 → 数据标注页带定位',
    await clickItemAndCheck(block('pendingSedimentDrafts'), 0, '/aiplatform/sediment/draft', {
      status: '1',
      draftId: '385300000000000201'
    })
  );
  await backToWorkbench(page);
  h.check(
    '余额告警条目 → 供应商账号详情',
    await clickItemAndCheck(block('providerBalanceAlerts'), 0, '/aiplatform/provider/account/deepseek')
  );
  await backToWorkbench(page);
  h.check(
    '资源异常条目 → 资源面',
    await clickItemAndCheck(block('resourceAnomalies'), 0, '/aiplatform/resource')
  );
  await backToWorkbench(page);
  h.check(
    '启动中项目条目 → 项目详情',
    await clickItemAndCheck(block('keepRunningStartingProjects'), 0, '/aiplatform/project/7393120209100100002')
  );
  await backToWorkbench(page);
  h.check(
    '合同条目 → 合同详情',
    await clickItemAndCheck(block('inProgressContractsOrders').locator('[data-part="contracts"]'), 0, '/aiplatform/contract/contract-1')
  );
  await backToWorkbench(page);
  h.check(
    '订单条目 → 订单详情',
    await clickItemAndCheck(block('inProgressContractsOrders').locator('[data-part="orders"]'), 0, '/aiplatform/order/order-1')
  );

  /* ================= 5. 根路径重定向与旧 /home 退役（不重定向、404） ================= */
  await page.goto(`${BASE}/`);
  await page.waitForURL(url => url.pathname === '/workbench', { timeout: 15000 });
  h.check('根路径 / 重定向到 /workbench', new URL(page.url()).pathname === '/workbench');
  await page.goto(`${BASE}/home`);
  await sleep(900);
  h.check('旧 /home 不重定向（URL 仍停 /home）', new URL(page.url()).pathname === '/home');
  h.check(
    '旧 /home 渲染 404 页（返回首页按钮在场、无工作台概览）',
    (await page.getByText('返回首页').count()) > 0 && (await page.locator('.workbench-page').count()) === 0
  );

  /* ================= 6. 快捷入口（超管全显）与可达 ================= */
  await backToWorkbench(page);
  const allQuick = await page.locator('.quick-entry').evaluateAll(els => els.map(el => el.getAttribute('data-quick')));
  h.check(
    '快捷入口超管全显：平台用户/项目/余额与流水/订单/合同/供应商账号/资源面',
    JSON.stringify(allQuick) === JSON.stringify(['user', 'project', 'billing', 'order', 'contract', 'providerAccount', 'resource']),
    JSON.stringify(allQuick)
  );
  await page.locator('.quick-entry[data-quick="project"]').click();
  await page.waitForURL(url => url.pathname === '/aiplatform/project', { timeout: 10000 });
  h.check('快捷入口「项目」跳 /aiplatform/project', new URL(page.url()).pathname === '/aiplatform/project');
  await backToWorkbench(page);
  await page.locator('.quick-entry[data-quick="order"]').click();
  await page.waitForURL(url => url.pathname === '/aiplatform/order', { timeout: 10000 });
  h.check('快捷入口「订单」跳 /aiplatform/order', new URL(page.url()).pathname === '/aiplatform/order');
  await backToWorkbench(page);
  await page.locator('.quick-entry[data-quick="billing"]').click();
  await page.waitForURL(url => url.pathname === '/aiplatform/billing', { timeout: 10000 });
  h.check('快捷入口「余额与流水」跳 /aiplatform/billing', new URL(page.url()).pathname === '/aiplatform/billing');
  await backToWorkbench(page);
  await page.locator('.quick-entry[data-quick="user"]').click();
  await page.waitForURL(url => url.pathname === '/aiplatform/user', { timeout: 10000 });
  h.check('快捷入口「平台用户」跳 /aiplatform/user', new URL(page.url()).pathname === '/aiplatform/user');

  /* ================= 7. 按读码过滤：块省略不占位＋子块按码拆分＋快捷入口显隐 ================= */
  const subCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const subPage = await subCtx.newPage();
    subPage.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
    await installAiplatformMocks(subPage, {
      order: orderFixtures,
      project: projectFixtures,
      contract: contractFixtures,
      workbench: workbenchFixtures,
      authOverride: {
        roleCodes: ['OPERATOR'],
        permissions: [
          'admin:aiplatform:project:read',
          'admin:aiplatform:order:read',
          'admin:aiplatform:user:read'
        ]
      }
    });
    await loginToWorkbench(subPage);
    const presentBlocks = await subPage.locator('.workbench-block').evaluateAll(els => els.map(el => el.getAttribute('data-block')));
    h.check(
      '按读码过滤：仅项目块＋处理中块出现（其余四块字段省略不占位）',
      JSON.stringify(presentBlocks) === JSON.stringify(['keepRunningStartingProjects', 'inProgressContractsOrders']),
      JSON.stringify(presentBlocks)
    );
    h.check(
      '无读码块不渲染空壳（待核验付款/标注/余额/资源 DOM 均不在场）',
      (await subPage.locator('[data-block="pendingPaymentVouchers"]').count()) === 0 &&
        (await subPage.locator('[data-block="pendingSedimentDrafts"]').count()) === 0 &&
        (await subPage.locator('[data-block="providerBalanceAlerts"]').count()) === 0 &&
        (await subPage.locator('[data-block="resourceAnomalies"]').count()) === 0
    );
    const subInProgress = subPage.locator('.workbench-block[data-block="inProgressContractsOrders"]');
    h.check(
      '处理中块只含有读码子块：无合同子块、有订单子块',
      (await subInProgress.locator('[data-part="contracts"]').count()) === 0 &&
        (await subInProgress.locator('[data-part="orders"]').count()) === 1
    );
    h.check(
      '子块过滤后整体 count 按已含子块重新合计（7）',
      (await subInProgress.locator('.block-count').textContent()) === '7' &&
        (await subInProgress.locator('[data-part="orders"] .part-count').textContent()) === '7'
    );
    const subQuick = await subPage.locator('.quick-entry').evaluateAll(els => els.map(el => el.getAttribute('data-quick')));
    h.check(
      '快捷入口按读码显隐：仅平台用户/项目/订单',
      JSON.stringify(subQuick) === JSON.stringify(['user', 'project', 'order']),
      JSON.stringify(subQuick)
    );
    await subPage.locator('.quick-entry[data-quick="project"]').click();
    await subPage.waitForURL(url => url.pathname === '/aiplatform/project', { timeout: 10000 });
    h.check('快捷入口「项目」可达 /aiplatform/project', new URL(subPage.url()).pathname === '/aiplatform/project');
  } finally {
    await subCtx.close();
  }

  /* ================= 8. 降级块：只显错误信封原文、其余块照常 ================= */
  await withWorkbenchContext(workbenchFixtures.DEGRADED_OVERVIEW, async degradedPage => {
    const degradedBlock = degradedPage.locator('.workbench-block[data-block="providerBalanceAlerts"]');
    h.check('降级块 data-degraded=true', (await degradedBlock.getAttribute('data-degraded')) === 'true');
    const degradedText = (await degradedBlock.locator('.block-degraded').textContent()) ?? '';
    h.check(
      '降级块展示错误信封原文（httpStatus 502／code 5002／message 原文）',
      degradedText.includes('502') &&
        degradedText.includes('5002') &&
        degradedText.includes('供应商余额告警查询失败（PRV_012）'),
      degradedText
    );
    h.check(
      '降级块不显计数与明细（无 block-count、无 block-item、明细账号不在场）',
      (await degradedBlock.locator('.block-count').count()) === 0 &&
        (await degradedBlock.locator('.block-item').count()) === 0 &&
        !((await degradedBlock.textContent()) ?? '').includes('deepseek')
    );
    const healthyBlock = degradedPage.locator('.workbench-block[data-block="pendingPaymentVouchers"]');
    h.check(
      '其余块照常（待核验付款 count=3＋明细在、整页不失败）',
      (await degradedBlock.count()) === 1 &&
        (await healthyBlock.locator('.block-count').textContent()) === '3' &&
        (await healthyBlock.locator('.block-item').count()) === 3 &&
        (await degradedPage.locator('.workbench-page .n-result').count()) === 0
    );
  });

  /* ================= 9. 处理中块子块降级：整体 degraded 且 count 省略、另一子块照常 ================= */
  await withWorkbenchContext(workbenchFixtures.SUB_DEGRADED_OVERVIEW, async subDegradedPage => {
    const blockEl = subDegradedPage.locator('.workbench-block[data-block="inProgressContractsOrders"]');
    h.check('子块降级：整体 data-degraded=true', (await blockEl.getAttribute('data-degraded')) === 'true');
    h.check('子块降级：整体不显 count', (await blockEl.locator('.block-count').count()) === 0);
    const overallError = (await blockEl.locator('.block-degraded').first().textContent()) ?? '';
    h.check(
      '子块降级：整体展示首个降级子块错误信封原文',
      overallError.includes('500') && overallError.includes('5001') && overallError.includes('订单清单查询失败（ORD_001）'),
      overallError
    );
    const subContractsPart = blockEl.locator('[data-part="contracts"]');
    const subOrdersPart = blockEl.locator('[data-part="orders"]');
    h.check(
      '合同子块照常（count=6＋明细 SG-WB001＋无降级提示）',
      (await subContractsPart.locator('.part-count').textContent()) === '6' &&
        ((await subContractsPart.textContent()) ?? '').includes('SG-WB001') &&
        (await subContractsPart.locator('.part-degraded').count()) === 0
    );
    const ordersDegraded = (await subOrdersPart.locator('.part-degraded').textContent()) ?? '';
    h.check(
      '订单子块降级（错误原文在、无 count 无明细）',
      ordersDegraded.includes('订单清单查询失败（ORD_001）') &&
        (await subOrdersPart.locator('.part-count').count()) === 0 &&
        (await subOrdersPart.locator('.part-item').count()) === 0
    );
  });

  /* ================= 10. 资源块：从未采样（count=null）与真零（count='0'）呈现不同 ================= */
  await withWorkbenchContext(workbenchFixtures.NEVER_SAMPLED_OVERVIEW, async neverPage => {
    const resourceEl = neverPage.locator('.workbench-block[data-block="resourceAnomalies"]');
    h.check('从未采样：资源块非降级（data-degraded=false）', (await resourceEl.getAttribute('data-degraded')) === 'false');
    h.check('从未采样：count 显「未采样」而非 0', (await resourceEl.locator('.block-count').textContent()) === '未采样');
    const sampledAtText = (await resourceEl.locator('.resource-sampled-at').textContent()) ?? '';
    h.check('从未采样：sampledAt 显占位「—」', sampledAtText.includes('—'), sampledAtText);
    h.check(
      '从未采样：无主容器/无主卷计数显「—」、在册失联显真零 0',
      (await resourceEl.locator('[data-resource-count="orphanContainer"]').textContent()) === '—' &&
        (await resourceEl.locator('[data-resource-count="orphanVolume"]').textContent()) === '—' &&
        (await resourceEl.locator('[data-resource-count="lostWorkspace"]').textContent()) === '0'
    );
    h.check(
      '从未采样：无异常明细（空态在场、零条目）',
      (await resourceEl.locator('.block-empty').count()) === 1 && (await resourceEl.locator('.block-item').count()) === 0
    );
    const otherCount = await neverPage
      .locator('.workbench-block[data-block="pendingPaymentVouchers"] .block-count')
      .textContent();
    h.check('从未采样：其余块照常（待核验付款 count=3）', otherCount === '3');
  });

  await withWorkbenchContext(workbenchFixtures.RESOURCE_ZERO_OVERVIEW, async zeroPage => {
    const resourceEl = zeroPage.locator('.workbench-block[data-block="resourceAnomalies"]');
    h.check('已采样真零：count 显 0（非「未采样」）', (await resourceEl.locator('.block-count').textContent()) === '0');
    h.check(
      '已采样真零：三类计数均显 0',
      (await resourceEl.locator('[data-resource-count="orphanContainer"]').textContent()) === '0' &&
        (await resourceEl.locator('[data-resource-count="orphanVolume"]').textContent()) === '0' &&
        (await resourceEl.locator('[data-resource-count="lostWorkspace"]').textContent()) === '0'
    );
    const sampledAtText = (await resourceEl.locator('.resource-sampled-at').textContent()) ?? '';
    h.check('已采样真零：sampledAt 渲染真实时刻', sampledAtText.includes('2026-12-30 09:55:00'), sampledAtText);
    h.check('已采样真零：无异常空态在场、不显「未采样」', (await resourceEl.locator('.block-empty').count()) === 1 && !((await resourceEl.textContent()) ?? '').includes('未采样'));
  });

  await browser.close();
  browser = null;
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    // 浏览器不关闭会挂住 node 事件循环（异常路径也要收口）
    if (browser) await browser.close();
    h.summary('aiplatform-workbench E2E');
  });
