/**
 * AI 平台余额与流水域 E2E（#139 验收）——headless Chrome（playwright-core 系统 channel，免下载浏览器）
 * + page.route 全量 mock（fixtures 派生自 admin :8081 `/v3/api-docs`，见 support/billing-fixtures.mjs）。
 *
 * 覆盖验收：
 * - 新叶 381 余额与流水（/aiplatform/billing，billing:read）侧栏可达＋面包屑三级；余额池清单：
 *   kind 账户池／项目池切换、keyword（显示名／登录标识／项目名，大小写不敏感）、分页 1-based 新在前、
 *   余额按元两位小数且可负（-¥12.50）。
 * - 点池看流水（整行可点／查看流水按钮）：GET /billing/entries 按 poolId／accountId／projectId／kind
 *   筛选；来源仅入账行有值（自助充值／赠送／手动充值）、扣减／调整为 —；带符号金额、变动后余额（可负）、
 *   操作者、时间、备注；类型筛选（入账／扣减／调整）随时重查。
 * - 操作记录页签：GET /billing/actions actionType 筛选（1–4）；前后余额、detail 原样 JSON、操作者、时间；
 *   账户／项目关联名可点击跳平台用户详情／项目详情。
 * - 计费参数页签：GET /billing/params 不分页全量、端侧按 paramKey 升序；参数项枚举下拉（不可手输键名）、
 *   二次确认＋原因必填、billing:param 门控、POST 体仅 {value}、成功 toast＋重读、错误原文 toast＋留窗重试。
 * - 权限门控：无 billing:read 零请求呈 403；仅读无修改入口；读＋param 可改；全程零旧混合写口调用。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/billing.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as billingFixtures from './support/billing-fixtures.mjs';
import * as userFixtures from './support/user-fixtures.mjs';
import * as projectFixtures from './support/project-fixtures.mjs';

const BASE = 'http://localhost:3001';
const PAGE_URL = `${BASE}/aiplatform/billing`;
const POOL_ROW = '.billing-pools-table tbody tr';
const ACTION_ROW = '.billing-actions-table tbody tr';
const PARAM_ROW = '.billing-params-table tbody tr';
const ENTRY_ROW = '.billing-entries-table tbody tr';

const h = createHarness();
let browser = null;

/** 当前表格行（去空白后的单元格文本数组）。 */
async function rowCells(page, selector) {
  return page.locator(selector).evaluateAll(rows =>
    rows.map(row => Array.from(row.querySelectorAll('td')).map(td => (td.textContent ?? '').trim()))
  );
}

/** 轮询等待条件成立（替代固定 sleep——防异步刷新抖动静默失败）。 */
async function waitFor(predicate, timeoutMs = 6000) {
  const start = Date.now();
  for (;;) {
    if (await predicate()) return true;
    if (Date.now() - start >= timeoutMs) return false;
    await sleep(150);
  }
}

/** 登录并等默认落点 /workbench。 */
async function login(page) {
  await page.goto(`${BASE}/auth/login`);
  await page.getByPlaceholder('请输入用户名').fill('admin');
  await page.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await page.getByRole('button', { name: /确\s*认/ }).click();
  await page.waitForURL(url => url.pathname === '/workbench', { timeout: 15000 });
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
}

/** 展开侧栏 AI 平台 → 资金与成本 目录（#135 二级目录分组）。 */
async function expandFinanceMenu(page) {
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('资金与成本', { exact: true }).first().click();
  await sleep(300);
}

function lastCall(calls, method, path) {
  return calls.filter(c => c.method === method && c.path === path).at(-1);
}

function lastQuery(calls, method, path) {
  return new URLSearchParams(lastCall(calls, method, path)?.query ?? '');
}

async function activeTabText(page) {
  return ((await page.locator('.n-tabs-tab--active').first().textContent()) ?? '').trim();
}

async function main() {
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-billing E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });

  /* ================= 1. 登录 → 侧栏新叶 381「余额与流水」可达 → 余额池列表（账户池） ================= */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
    const { calls } = await installAiplatformMocks(page, {
      billing: billingFixtures,
      user: userFixtures,
      project: projectFixtures
    });

    await login(page);
    await expandFinanceMenu(page);
    const menuTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
    h.check('侧栏「资金与成本」下渲染「余额与流水」叶子（新叶 381）', menuTexts.some(t => t.includes('余额与流水')));

    await page.locator('#__GLOBAL_SIDER_MENU__').getByText('余额与流水', { exact: true }).first().click();
    await page.waitForURL(/\/aiplatform\/billing/, { timeout: 15000 });
    await page.locator(POOL_ROW).first().waitFor({ timeout: 15000 });
    h.check('菜单点击落 /aiplatform/billing', new URL(page.url()).pathname === '/aiplatform/billing');
    h.check('默认首签激活「余额池」', (await activeTabText(page)) === '余额池', await activeTabText(page));
    const outerTabs = (await page.locator('.n-tabs-tab').allTextContents()).map(t => t.trim());
    h.check(
      '三页签：余额池／操作记录／计费参数',
      ['余额池', '操作记录', '计费参数'].every(label => outerTabs.includes(label)),
      JSON.stringify(outerTabs)
    );
    const breadcrumbText = ((await page.locator('.n-breadcrumb').first().innerText().catch(() => '')) ?? '').trim();
    h.check(
      '面包屑含 AI 平台 → 资金与成本 → 余额与流水 三级',
      breadcrumbText.includes('AI 平台') &&
        breadcrumbText.includes('资金与成本') &&
        breadcrumbText.includes('余额与流水'),
      breadcrumbText
    );

    const poolCalls = () => calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/billing/pools');
    const firstQ = lastQuery(calls, 'GET', '/aiplatform/billing/pools');
    h.check(
      '首屏只发 1 次 GET /billing/pools（kind=1 账户池&page=1&size=10，不带 keyword）',
      poolCalls().length === 1 && firstQ.get('kind') === '1' && firstQ.get('page') === '1' && firstQ.get('size') === '10' && firstQ.get('keyword') === null,
      `calls=${poolCalls().length}, query=${lastCall(calls, 'GET', '/aiplatform/billing/pools')?.query}`
    );
    h.check(
      '默认首签不预拉操作记录／计费参数（切签即加载）',
      calls.filter(c => c.method === 'GET' && (c.path === '/aiplatform/billing/actions' || c.path === '/aiplatform/billing/params')).length === 0
    );

    const headers = (await page.locator('.billing-pools-table thead th').allTextContents()).map(t => t.trim());
    const expectedHeaders = ['池 ID', '池类型', '账户', '项目', '余额（元）', '币种', '操作'];
    h.check(
      '余额池列头齐全（池 ID／池类型／账户／项目／余额／币种／操作）',
      expectedHeaders.every(title => headers.includes(title)),
      JSON.stringify(headers)
    );

    const rows = await rowCells(page, POOL_ROW);
    h.check('账户池首屏 10 行（默认页大小 10）', rows.length === 10, `实际 ${rows.length}`);
    const expectedFirstPage = billingFixtures.BILLING_POOLS.filter(p => p.kind === 1).slice(0, 10);
    h.check(
      '余额池按新在前顺序渲染（林默→蒋十六）',
      rows.every((cells, idx) => cells[0] === expectedFirstPage[idx].poolId && cells[2] === expectedFirstPage[idx].accountName),
      JSON.stringify(rows.map(r => r[2]))
    );
    const linmoRow = rows[0];
    h.check(
      '首行字段：池 ID／账户池／林默／项目 —／余额 ¥1,288.00／CNY／查看流水',
      linmoRow[0] === billingFixtures.LINMO_POOL_ID &&
        linmoRow[1] === '账户池' &&
        linmoRow[2] === '林默' &&
        linmoRow[3] === '—' &&
        linmoRow[4] === '¥1,288.00' &&
        linmoRow[5] === 'CNY' &&
        linmoRow[6] === '查看流水',
      JSON.stringify(linmoRow)
    );
    h.check(
      '账户池首行账户名为可点击链接（林默）',
      (await page.locator(POOL_ROW).first().locator('.billing-pool-account-link').count()) === 1 &&
        (await page.locator(POOL_ROW).first().locator('.billing-pool-account-link').innerText()).trim() === '林默'
    );

    /* ---- 1a. 切项目池：kind=2＋负余额按元显示 ---- */
    await page.locator('.n-radio-button').filter({ hasText: '项目池' }).click();
    await waitFor(async () => new URLSearchParams(lastCall(calls, 'GET', '/aiplatform/billing/pools')?.query ?? '').get('kind') === '2');
    await waitFor(async () => (await page.locator(POOL_ROW).count()) === 4);
    const projectQ = lastQuery(calls, 'GET', '/aiplatform/billing/pools');
    const projectRows = await rowCells(page, POOL_ROW);
    h.check(
      '切「项目池」重查：kind=2&page=1，4 个项目池',
      projectQ.get('kind') === '2' && projectQ.get('page') === '1' && projectRows.length === 4,
      `query=${lastCall(calls, 'GET', '/aiplatform/billing/pools')?.query}, rows=${projectRows.length}`
    );
    h.check(
      '项目池首行＝教研备课知识库池：类型 项目池／账户 —／项目 教研备课知识库／余额 ¥880.00',
      projectRows[0][0] === billingFixtures.JIAOYAN_POOL_ID &&
        projectRows[0][1] === '项目池' &&
        projectRows[0][2] === '—' &&
        projectRows[0][3] === '教研备课知识库' &&
        projectRows[0][4] === '¥880.00',
      JSON.stringify(projectRows[0])
    );
    const negativeRow = projectRows.find(r => r[3] === '校园社团招新小程序');
    const zeroRow = projectRows.find(r => r[3] === '幼儿绘本共读机器人');
    h.check('余额可负按元两位小数显示（校园社团招新小程序 -¥12.50）', Boolean(negativeRow) && negativeRow[4] === '-¥12.50', JSON.stringify(negativeRow));
    h.check('零余额按元显示（幼儿绘本共读机器人 ¥0.00）', Boolean(zeroRow) && zeroRow[4] === '¥0.00', JSON.stringify(zeroRow));

    /* ---- 1b. 项目池 keyword 搜索（项目名）---- */
    async function searchPools(keyword) {
      const input = page.locator('.billing-keyword-input input');
      await input.fill(keyword);
      await page.locator('.billing-search-btn').click();
      await sleep(500);
    }

    await searchPools('教研');
    const keywordProjectQ = lastQuery(calls, 'GET', '/aiplatform/billing/pools');
    const keywordProjectRows = await rowCells(page, POOL_ROW);
    h.check(
      '项目池 keyword=教研 → query 带 keyword&page=1 且 kind=2，命中 1 行教研备课知识库',
      keywordProjectQ.get('keyword') === '教研' &&
        keywordProjectQ.get('page') === '1' &&
        keywordProjectQ.get('kind') === '2' &&
        keywordProjectRows.length === 1 &&
        keywordProjectRows[0][3] === '教研备课知识库',
      `query=${lastCall(calls, 'GET', '/aiplatform/billing/pools')?.query}, rows=${JSON.stringify(keywordProjectRows.map(r => r[3]))}`
    );
    await searchPools('zzz-no-such-pool');
    h.check(
      '无命中 keyword → 0 行并呈现空态「暂无余额池」',
      (await page.locator(POOL_ROW).count()) === 0 && (await page.locator('.billing-pools-table').innerText()).includes('暂无余额池')
    );
    await page.locator('.billing-reset-btn').click();
    await sleep(500);
    h.check(
      '重置清 keyword 回第一页（4 行，query 不带 keyword）',
      (await page.locator(POOL_ROW).count()) === 4 && lastQuery(calls, 'GET', '/aiplatform/billing/pools').get('keyword') === null
    );

    /* ---- 1c. 切回账户池：keyword 按显示名／登录标识（大小写不敏感）＋分页 ---- */
    await page.locator('.n-radio-button').filter({ hasText: '账户池' }).click();
    await waitFor(async () => (await page.locator(POOL_ROW).count()) === 10);
    await searchPools('alice');
    const aliceRows = await rowCells(page, POOL_ROW);
    h.check(
      '账户池 keyword=alice（显示名大小写不敏感）→ 1 行 Alice Chen',
      aliceRows.length === 1 && aliceRows[0][2] === 'Alice Chen',
      JSON.stringify(aliceRows.map(r => r[2]))
    );
    await searchPools('linmo@example.com');
    const loginRows = await rowCells(page, POOL_ROW);
    h.check(
      '账户池 keyword=linmo@example.com（登录标识大小写不敏感）→ 1 行林默',
      loginRows.length === 1 && loginRows[0][2] === '林默',
      JSON.stringify(loginRows.map(r => r[2]))
    );
    await searchPools('13800000009');
    const phoneRows = await rowCells(page, POOL_ROW);
    h.check('账户池 keyword=13800000009（手机号登录标识）→ 1 行吴十', phoneRows.length === 1 && phoneRows[0][2] === '吴十');

    await page.locator('.billing-reset-btn').click();
    await waitFor(async () => (await page.locator(POOL_ROW).count()) === 10);
    await page.locator('.n-pagination-item').filter({ hasText: '2' }).first().click();
    await waitFor(async () => (await page.locator(POOL_ROW).count()) === 2);
    const page2Q = lastQuery(calls, 'GET', '/aiplatform/billing/pools');
    const page2Rows = await rowCells(page, POOL_ROW);
    h.check(
      '分页 1-based：翻第 2 页 query page=2，余下 2 行（王十二→赵六）',
      page2Q.get('page') === '2' && page2Rows.length === 2 && page2Rows[0][2] === '王十二' && page2Rows[1][2] === '赵六',
      `query=${lastCall(calls, 'GET', '/aiplatform/billing/pools')?.query}, rows=${JSON.stringify(page2Rows.map(r => r[2]))}`
    );
    await page.locator('.n-pagination-item').filter({ hasText: '1' }).first().click();
    await waitFor(async () => (await page.locator(POOL_ROW).count()) === 10);

    /* ---- 1d. 池名可点击跳详情（账户→用户详情、项目→项目详情；且不误开抽屉）---- */
    await page.locator(POOL_ROW).first().locator('.billing-pool-account-link').click();
    await page.waitForURL(url => url.pathname === `/aiplatform/user/${billingFixtures.LINMO_ID}`, { timeout: 10000 });
    await page.locator('.aiplatform-user-detail-page .user-overview-display-name').waitFor({ timeout: 15000 });
    h.check(
      '账户名点击跳平台用户详情 /aiplatform/user/:accountId（不误开流水抽屉）',
      new URL(page.url()).pathname === `/aiplatform/user/${billingFixtures.LINMO_ID}` &&
        (await page.locator('.aiplatform-user-detail-page .user-overview-display-name').innerText()).trim() === '林默'
    );

    await page.goto(PAGE_URL);
    await page.locator(POOL_ROW).first().waitFor({ timeout: 15000 });
    await page.locator('.n-radio-button').filter({ hasText: '项目池' }).click();
    await waitFor(async () => (await page.locator(POOL_ROW).count()) === 4);
    await page.locator(POOL_ROW).first().locator('.billing-pool-project-link').click();
    await page.waitForURL(url => url.pathname === `/aiplatform/project/${billingFixtures.JIAOYAN_PROJECT_ID}`, {
      timeout: 10000
    });
    await page.locator('.aiplatform-project-detail-page .project-detail-title').waitFor({ timeout: 15000 });
    h.check(
      '项目名点击跳项目详情 /aiplatform/project/:projectId（教研备课知识库）',
      new URL(page.url()).pathname === `/aiplatform/project/${billingFixtures.JIAOYAN_PROJECT_ID}` &&
        (await page.locator('.aiplatform-project-detail-page .project-detail-title').innerText()).includes('教研备课知识库')
    );

    /* ---- 1e. 全程只触达余额域四个读口，零旧混合写口 ---- */
    const allowedBillingPaths = new Set([
      '/aiplatform/billing/pools',
      '/aiplatform/billing/entries',
      '/aiplatform/billing/actions',
      '/aiplatform/billing/params'
    ]);
    const billingCalls = calls.filter(c => c.path.startsWith('/aiplatform/billing'));
    h.check(
      '余额域全程零调用旧混合写口（grant/manual-topups/adjustments/旧扣减源路径）与账号档案读口',
      billingCalls.every(c => allowedBillingPaths.has(c.path) || /^\/aiplatform\/billing\/params\/[^/]+$/.test(c.path)) &&
        calls.every(
          c =>
            ![
              '/aiplatform/billing/grant',
              '/aiplatform/billing/manual-topups',
              '/aiplatform/billing/adjustments'
            ].includes(c.path) &&
            !c.path.startsWith('/aiplatform/billing/projects/') &&
            !c.path.startsWith('/aiplatform/accounts/')
        ),
      JSON.stringify(billingCalls.map(c => c.path))
    );

    await ctx.close();
  }

  /* ================= 2. 点池看流水（抽屉）：字段／来源／符号／变动后余额／类型筛选／负余额 ================= */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
    const { calls } = await installAiplatformMocks(page, {
      billing: billingFixtures,
      user: userFixtures,
      project: projectFixtures
    });

    await login(page);
    await page.goto(PAGE_URL);
    await page.locator(POOL_ROW).first().waitFor({ timeout: 15000 });

    const entryCalls = () => calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/billing/entries');
    const drawer = page.locator('.n-drawer');

    /* ---- 2a. 整行点击打开账户池流水抽屉 ---- */
    await page.locator(POOL_ROW).first().locator('td').nth(4).click();
    await drawer.locator(ENTRY_ROW).first().waitFor({ timeout: 15000 });
    h.check(
      '点池（整行）打开流水抽屉并落 /aiplatform/billing/entries',
      (await drawer.count()) === 1 && entryCalls().length === 1,
      `calls=${entryCalls().length}`
    );
    const firstEntryQ = new URLSearchParams(entryCalls()[0]?.query ?? '');
    const drawerInfo = (await drawer.locator('.billing-entries-pool-info').innerText()).trim();
    h.check(
      '流水读口筛选：poolId＋accountId（账户池）＋page=1&size=10，无 kind',
      firstEntryQ.get('poolId') === billingFixtures.LINMO_POOL_ID &&
        firstEntryQ.get('accountId') === billingFixtures.LINMO_ID &&
        firstEntryQ.get('projectId') === null &&
        firstEntryQ.get('page') === '1' &&
        firstEntryQ.get('size') === '10' &&
        firstEntryQ.get('kind') === null,
      entryCalls()[0]?.query
    );
    h.check(
      '抽屉抬头：池 ID／账户池／林默／池余额 ¥1,288.00',
      drawerInfo.includes(billingFixtures.LINMO_POOL_ID) &&
        drawerInfo.includes('账户池') &&
        drawerInfo.includes('林默') &&
        drawerInfo.includes('¥1,288.00'),
      drawerInfo
    );

    const entryHeaders = (await drawer.locator('.billing-entries-table thead th').allTextContents()).map(t => t.trim());
    const expectedEntryHeaders = ['时间', '类型', '来源', '金额', '变动后余额', '账户', '项目', '备注', '操作者'];
    h.check(
      '流水列头齐全（时间／类型／来源／金额／变动后余额／账户／项目／备注／操作者）',
      expectedEntryHeaders.every(title => entryHeaders.includes(title)),
      JSON.stringify(entryHeaders)
    );

    const entries = await rowCells(page, ENTRY_ROW);
    h.check('林默池流水 5 行新在前', entries.length === 5, `实际 ${entries.length}`);
    const expectedRow0 = ['2026-12-23 15:00:00', '调整', '—', '-¥360.00', '¥1,288.00', '林默', '—', '故障退款追回', 'E2E Mock'];
    h.check(
      '流水首行＝调整 -¥360.00／变动后余额 ¥1,288.00／来源 —／操作者 E2E Mock',
      JSON.stringify(entries[0]) === JSON.stringify(expectedRow0),
      JSON.stringify(entries[0])
    );
    h.check(
      '流水第 2 行＝入账·赠送 +¥500.00／¥1,648.00／备注 新用户体验金',
      entries[1][1] === '入账' &&
        entries[1][2] === '赠送' &&
        entries[1][3] === '+¥500.00' &&
        entries[1][4] === '¥1,648.00' &&
        entries[1][7] === '新用户体验金',
      JSON.stringify(entries[1])
    );
    h.check(
      '流水第 3 行＝扣减 -¥52.00／¥1,148.00／来源 —／无操作者 —／项目 教研备课知识库',
      entries[2][1] === '扣减' &&
        entries[2][2] === '—' &&
        entries[2][3] === '-¥52.00' &&
        entries[2][4] === '¥1,148.00' &&
        entries[2][6] === '教研备课知识库' &&
        entries[2][8] === '—',
      JSON.stringify(entries[2])
    );
    h.check(
      '流水第 4 行＝入账·手动充值 +¥1,000.00／¥1,200.00；第 5 行＝入账·自助充值 +¥200.00／¥200.00',
      entries[3][1] === '入账' &&
        entries[3][2] === '手动充值' &&
        entries[3][3] === '+¥1,000.00' &&
        entries[3][4] === '¥1,200.00' &&
        entries[4][1] === '入账' &&
        entries[4][2] === '自助充值' &&
        entries[4][3] === '+¥200.00' &&
        entries[4][4] === '¥200.00',
      JSON.stringify([entries[3], entries[4]])
    );
    h.check(
      '来源仅入账行有值（三种来源齐备），扣减／调整行为 —',
      entries.every(row => (row[1] === '入账' ? row[2] !== '—' : row[2] === '—')) &&
        ['自助充值', '赠送', '手动充值'].every(name => entries.some(row => row[2] === name))
    );
    h.check(
      '流水带符号金额：入账全 +、扣减/调整全 - 且带符号与变动后余额两列并存',
      entries.filter(r => r[1] === '入账').every(r => r[3].startsWith('+')) &&
        entries.filter(r => r[1] !== '入账').every(r => r[3].startsWith('-')) &&
        entries.every(r => r[4].startsWith('¥') || r[4].startsWith('-¥'))
    );
    const entryRow3 = drawer.locator(ENTRY_ROW).nth(2);
    h.check(
      '流水行关联名可点：账户链接（林默）与项目链接（教研备课知识库）在场',
      (await drawer.locator(ENTRY_ROW).first().locator('.billing-entry-account-link').innerText()).trim() === '林默' &&
        (await entryRow3.locator('.billing-entry-project-link').count()) === 1 &&
        (await entryRow3.locator('.billing-entry-project-link').innerText()).trim() === '教研备课知识库'
    );

    /* ---- 2b. 抽屉内类型筛选：kind 1=入账 2=扣减 3=调整 ---- */
    async function pickEntryKind(label) {
      await drawer.locator('.billing-entries-kind-select').click();
      await page.locator('.n-base-select-option:visible').filter({ hasText: label }).first().click();
      await sleep(500);
    }

    await pickEntryKind('入账');
    let kindQ = new URLSearchParams(entryCalls().at(-1)?.query ?? '');
    let filteredEntries = await rowCells(page, ENTRY_ROW);
    h.check(
      '类型筛选「入账」→ query kind=1&page=1，3 行全为入账且来源非空',
      kindQ.get('kind') === '1' &&
        kindQ.get('page') === '1' &&
        kindQ.get('poolId') === billingFixtures.LINMO_POOL_ID &&
        filteredEntries.length === 3 &&
        filteredEntries.every(row => row[1] === '入账' && row[2] !== '—'),
      `query=${entryCalls().at(-1)?.query}, rows=${JSON.stringify(filteredEntries)}`
    );

    await pickEntryKind('扣减');
    kindQ = new URLSearchParams(entryCalls().at(-1)?.query ?? '');
    filteredEntries = await rowCells(page, ENTRY_ROW);
    h.check(
      '类型筛选「扣减」→ query kind=2，1 行 -¥52.00 来源 —',
      kindQ.get('kind') === '2' &&
        filteredEntries.length === 1 &&
        filteredEntries[0][1] === '扣减' &&
        filteredEntries[0][2] === '—' &&
        filteredEntries[0][3] === '-¥52.00',
      `query=${entryCalls().at(-1)?.query}, rows=${JSON.stringify(filteredEntries)}`
    );

    await pickEntryKind('调整');
    kindQ = new URLSearchParams(entryCalls().at(-1)?.query ?? '');
    filteredEntries = await rowCells(page, ENTRY_ROW);
    h.check(
      '类型筛选「调整」→ query kind=3，1 行 -¥360.00 来源 —',
      kindQ.get('kind') === '3' &&
        filteredEntries.length === 1 &&
        filteredEntries[0][1] === '调整' &&
        filteredEntries[0][2] === '—' &&
        filteredEntries[0][3] === '-¥360.00',
      `query=${entryCalls().at(-1)?.query}, rows=${JSON.stringify(filteredEntries)}`
    );

    /* ---- 2c. 流水行项目链接可点击跳项目详情（切回扣减行，该行带项目归属） ---- */
    await pickEntryKind('扣减');
    await drawer.locator('.billing-entry-project-link').first().click();
    await page.waitForURL(url => url.pathname === `/aiplatform/project/${billingFixtures.JIAOYAN_PROJECT_ID}`, {
      timeout: 10000
    });
    await page.locator('.aiplatform-project-detail-page .project-detail-title').waitFor({ timeout: 15000 });
    h.check(
      '流水行项目名点击跳项目详情 /aiplatform/project/:projectId',
      new URL(page.url()).pathname === `/aiplatform/project/${billingFixtures.JIAOYAN_PROJECT_ID}`
    );

    /* ---- 2d. 项目池流水：query 带 poolId＋projectId，变动后余额可负 ---- */
    await page.goto(PAGE_URL);
    await page.locator(POOL_ROW).first().waitFor({ timeout: 15000 });
    await page.locator('.n-radio-button').filter({ hasText: '项目池' }).click();
    await waitFor(async () => (await page.locator(POOL_ROW).count()) === 4);
    await page.locator(POOL_ROW).filter({ hasText: '校园社团招新小程序' }).locator('.billing-pool-entries-btn').click();
    await drawer.locator(ENTRY_ROW).first().waitFor({ timeout: 15000 });
    const projectEntryQ = new URLSearchParams(entryCalls().at(-1)?.query ?? '');
    const projectEntries = await rowCells(page, ENTRY_ROW);
    h.check(
      '项目池流水筛选：poolId＋projectId（无 accountId），1 行扣减 -¥12.50／变动后余额 -¥12.50（可负）',
      projectEntryQ.get('poolId') === billingFixtures.XIAOYUAN_POOL_ID &&
        projectEntryQ.get('projectId') === billingFixtures.XIAOYUAN_PROJECT_ID &&
        projectEntryQ.get('accountId') === null &&
        projectEntries.length === 1 &&
        projectEntries[0][3] === '-¥12.50' &&
        projectEntries[0][4] === '-¥12.50' &&
        projectEntries[0][5] === '—' &&
        projectEntries[0][6] === '校园社团招新小程序',
      `query=${entryCalls().at(-1)?.query}, rows=${JSON.stringify(projectEntries)}`
    );
    h.check(
      '项目池抽屉抬头余额同为 -¥12.50 且项目名可点',
      (await drawer.locator('.billing-entries-pool-balance').innerText()).trim() === '-¥12.50' &&
        (await drawer.locator('.billing-entries-pool-project').innerText()).trim() === '校园社团招新小程序'
    );
    await drawer.locator('.n-base-close').first().click();
    await sleep(400);

    await ctx.close();
  }

  /* ================= 3. 操作记录页签：筛选／detail 原样／前后余额／操作者／关联跳转 ================= */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
    const { calls } = await installAiplatformMocks(page, {
      billing: billingFixtures,
      user: userFixtures,
      project: projectFixtures
    });

    await login(page);
    await page.goto(PAGE_URL);
    await page.locator(POOL_ROW).first().waitFor({ timeout: 15000 });

    const actionCalls = () => calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/billing/actions');

    await page.locator('.n-tabs-tab').filter({ hasText: '操作记录' }).click();
    await page.locator(ACTION_ROW).first().waitFor({ timeout: 15000 });
    h.check(
      '切「操作记录」写回 query ?tab=actions 并加载操作记录',
      new URL(page.url()).searchParams.get('tab') === 'actions' && (await activeTabText(page)) === '操作记录'
    );
    const firstActionQ = new URLSearchParams(actionCalls()[0]?.query ?? '');
    h.check(
      '操作记录读口 GET /billing/actions（page=1&size=10，不带 actionType）',
      actionCalls().length === 1 && firstActionQ.get('page') === '1' && firstActionQ.get('size') === '10' && firstActionQ.get('actionType') === null,
      `calls=${actionCalls().length}, query=${actionCalls()[0]?.query}`
    );

    const actionHeaders = (await page.locator('.billing-actions-table thead th').allTextContents()).map(t => t.trim());
    const expectedActionHeaders = ['时间', '操作类型', '账户', '项目', '金额', '变动前余额', '变动后余额', '明细', '操作者'];
    h.check(
      '操作记录列头齐全（时间／操作类型／账户／项目／金额／变动前余额／变动后余额／明细／操作者）',
      expectedActionHeaders.every(title => actionHeaders.includes(title)),
      JSON.stringify(actionHeaders)
    );

    const actions = await rowCells(page, ACTION_ROW);
    h.check('操作记录 4 行新在前（覆盖 4 类 actionType）', actions.length === 4, `实际 ${actions.length}`);
    h.check(
      '首行余额调整：-¥360.00／前 ¥1,648.00 后 ¥1,288.00／detail 原样 {"reason":"故障退款追回"}／操作者 E2E Mock',
      actions[0][0] === '2026-12-23 15:00:00' &&
        actions[0][1] === '余额调整' &&
        actions[0][2] === '林默' &&
        actions[0][3] === '—' &&
        actions[0][4] === '-¥360.00' &&
        actions[0][5] === '¥1,648.00' &&
        actions[0][6] === '¥1,288.00' &&
        actions[0][7] === '{"reason":"故障退款追回"}' &&
        actions[0][8] === 'E2E Mock',
      JSON.stringify(actions[0])
    );
    h.check(
      '第 2 行赠送：+¥500.00／¥1,148.00→¥1,648.00／detail 为 —',
      actions[1][1] === '赠送' &&
        actions[1][4] === '+¥500.00' &&
        actions[1][5] === '¥1,148.00' &&
        actions[1][6] === '¥1,648.00' &&
        actions[1][7] === '—',
      JSON.stringify(actions[1])
    );
    h.check(
      '第 3 行手动充值：detail 原样含实到金额／到账时间／依据',
      actions[2][1] === '手动充值' &&
        actions[2][4] === '+¥1,000.00' &&
        actions[2][5] === '¥200.00' &&
        actions[2][6] === '¥1,200.00' &&
        actions[2][7].includes('"receivedAmount":"100000"') &&
        actions[2][7].includes('"receivedAt":"2026-12-20T01:30:00Z"') &&
        actions[2][7].includes('"evidence":"银行回单号 HD-001"'),
      JSON.stringify(actions[2])
    );
    h.check(
      '第 4 行扣减源调整：金额／前后余额 —，项目 教研备课知识库，detail 原样换源六件',
      actions[3][1] === '扣减源调整' &&
        actions[3][2] === '—' &&
        actions[3][3] === '教研备课知识库' &&
        actions[3][4] === '—' &&
        actions[3][5] === '—' &&
        actions[3][6] === '—' &&
        actions[3][7].includes('"oldSource":1') &&
        actions[3][7].includes('"oldSourceName":"账户余额"') &&
        actions[3][7].includes('"newSource":2') &&
        actions[3][7].includes('"newSourceName":"项目余额"') &&
        actions[3][8] === 'E2E Mock',
      JSON.stringify(actions[3])
    );
    h.check(
      '操作记录关联名可点：账户链接（林默）与项目链接（教研备课知识库）',
      (await page.locator(ACTION_ROW).first().locator('.billing-action-account-link').innerText()).trim() === '林默' &&
        (await page.locator(ACTION_ROW).nth(3).locator('.billing-action-project-link').innerText()).trim() === '教研备课知识库'
    );

    /* ---- 3a. actionType 筛选＋清空 ---- */
    async function pickActionType(label) {
      await page.locator('.billing-actions-type-select').click();
      await page.locator('.n-base-select-option:visible').filter({ hasText: label }).first().click();
      await sleep(500);
    }

    await pickActionType('赠送');
    let actionQ = new URLSearchParams(actionCalls().at(-1)?.query ?? '');
    let filteredActions = await rowCells(page, ACTION_ROW);
    h.check(
      'actionType 筛选「赠送」→ query actionType=1&page=1，1 行 +¥500.00',
      actionQ.get('actionType') === '1' &&
        actionQ.get('page') === '1' &&
        filteredActions.length === 1 &&
        filteredActions[0][1] === '赠送' &&
        filteredActions[0][4] === '+¥500.00',
      `query=${actionCalls().at(-1)?.query}, rows=${JSON.stringify(filteredActions)}`
    );

    await pickActionType('扣减源调整');
    actionQ = new URLSearchParams(actionCalls().at(-1)?.query ?? '');
    filteredActions = await rowCells(page, ACTION_ROW);
    h.check(
      'actionType 筛选「扣减源调整」→ query actionType=4，1 行项目 教研备课知识库',
      actionQ.get('actionType') === '4' &&
        actionQ.get('page') === '1' &&
        filteredActions.length === 1 &&
        filteredActions[0][1] === '扣减源调整' &&
        filteredActions[0][3] === '教研备课知识库',
      `query=${actionCalls().at(-1)?.query}, rows=${JSON.stringify(filteredActions)}`
    );

    await page.locator('.billing-actions-type-select .n-base-clear').click({ force: true });
    await sleep(500);
    h.check(
      '清空 actionType 筛选 → query 不带 actionType，回全量 4 行',
      new URLSearchParams(actionCalls().at(-1)?.query ?? '').get('actionType') === null &&
        (await rowCells(page, ACTION_ROW)).length === 4,
      actionCalls().at(-1)?.query
    );

    /* ---- 3b. 操作记录项目链接跳项目详情 ---- */
    await page.locator(ACTION_ROW).nth(3).locator('.billing-action-project-link').click();
    await page.waitForURL(url => url.pathname === `/aiplatform/project/${billingFixtures.JIAOYAN_PROJECT_ID}`, {
      timeout: 10000
    });
    await page.locator('.aiplatform-project-detail-page .project-detail-title').waitFor({ timeout: 15000 });
    h.check(
      '操作记录项目名点击跳项目详情',
      new URL(page.url()).pathname === `/aiplatform/project/${billingFixtures.JIAOYAN_PROJECT_ID}`
    );

    await ctx.close();
  }

  /* ================= 4. 计费参数页签：升序／枚举下拉／二次确认＋原因／写口／错误原文 ================= */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
    const { calls, state } = await installAiplatformMocks(page, {
      billing: billingFixtures,
      user: userFixtures,
      project: projectFixtures
    });

    await login(page);
    await page.goto(`${PAGE_URL}?tab=params`);
    await page.locator(PARAM_ROW).first().waitFor({ timeout: 15000 });
    h.check('?tab=params 直达激活「计费参数」', (await activeTabText(page)) === '计费参数', await activeTabText(page));

    const paramCalls = () => calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/billing/params');
    const paramPosts = () =>
      calls.filter(c => c.method === 'POST' && c.path.startsWith('/aiplatform/billing/params/'));
    h.check(
      '参数读口 GET /billing/params 不分页全量（不带 page/size）',
      paramCalls().length === 1 && (paramCalls()[0]?.query ?? '') === '',
      `calls=${paramCalls().length}, query=${paramCalls()[0]?.query}`
    );

    const paramHeaders = (await page.locator('.billing-params-table thead th').allTextContents()).map(t => t.trim());
    h.check(
      '计费参数列头齐全（参数键／参数值／最近操作者／更新时间）',
      ['参数键', '参数值', '最近操作者', '更新时间'].every(title => paramHeaders.includes(title)),
      JSON.stringify(paramHeaders)
    );

    const params = await rowCells(page, PARAM_ROW);
    h.check(
      '参数全量 2 行且按 paramKey 升序（conversion_rate → settlement_buffer_rate，服务端定序直读）',
      params.length === 2 &&
        params[0][0] === 'conversion_rate' &&
        params[1][0] === 'settlement_buffer_rate' &&
        params[0][0] < params[1][0],
      JSON.stringify(params.map(r => r[0]))
    );
    h.check(
      '参数行字段：conversion_rate 值 1／操作者 E2E Mock；settlement_buffer_rate 值 0.15／操作者 —',
      params[0][1] === '1' &&
        params[0][2] === 'E2E Mock' &&
        params[0][3] === '2026-12-27 10:00:00' &&
        params[1][1] === '0.15' &&
        params[1][2] === '—' &&
        params[1][3] === '2026-12-28 04:36:14',
      JSON.stringify(params)
    );
    h.check('全写码：显「修改参数」入口', (await page.locator('.billing-param-edit-btn').count()) === 1);

    /* ---- 4a. 修改参数：枚举下拉＋原因必填＋二次确认＋POST/W{value}＋成功重读 ---- */
    await page.locator('.billing-param-edit-btn').click();
    const dialog = page.locator('.n-dialog');
    await dialog.getByText('确认修改计费参数').first().waitFor({ timeout: 5000 });
    const confirmBtn = dialog.getByRole('button', { name: /确认修改/ });
    h.check(
      '参数修改弹窗为 warning 二次确认（含高风险提示）',
      (await dialog.innerText()).includes('高风险操作') && (await dialog.innerText()).includes('修改原因')
    );
    h.check('参数项／新值／原因均未填：确认钮禁用', await confirmBtn.isDisabled());

    await dialog.locator('.billing-param-key-select').click();
    await page.locator('.n-base-select-option:visible').first().waitFor({ timeout: 5000 });
    const selectOptions = (await page.locator('.n-base-select-option:visible').allTextContents()).map(t => t.trim());
    h.check(
      '参数项为枚举下拉（选项＝已加载参数清单，无需手输键名）',
      selectOptions.length === 2 && selectOptions.includes('conversion_rate') && selectOptions.includes('settlement_buffer_rate'),
      JSON.stringify(selectOptions)
    );
    await page.locator('.n-base-select-option:visible').filter({ hasText: 'settlement_buffer_rate' }).first().click();
    h.check(
      '选中参数项后回显当前值 0.15',
      (await dialog.locator('.billing-param-current-value').innerText()).trim() === '0.15'
    );
    await dialog.locator('.billing-param-value-input input').fill('0.2');
    h.check('仅填参数项＋新值、原因未填：确认钮仍禁用（原因必填）', await confirmBtn.isDisabled());
    await dialog.locator('.billing-param-reason-input input').fill('成本核算口径调整');
    h.check('参数项＋新值＋原因齐全：确认钮解禁', !(await confirmBtn.isDisabled()));

    const beforeParamReads = paramCalls().length;
    await confirmBtn.click();
    const successToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('计费参数修改成功')));
    h.check('参数修改成功 toast', Boolean(successToast), JSON.stringify(successToast));
    const postCall = paramPosts().at(-1);
    const postBody = JSON.parse(postCall?.body ?? '{}');
    h.check(
      'POST /billing/params/settlement_buffer_rate：body 仅 {value:0.2}（原因仅确认环节必填、不回传）',
      Boolean(postCall) &&
        postCall.path === '/aiplatform/billing/params/settlement_buffer_rate' &&
        postBody.value === 0.2 &&
        Object.keys(postBody).length === 1,
      JSON.stringify(postBody)
    );
    h.check(
      '参数写口客户端不发操作者头（X-User-Id／X-User-Name 由 BFF 透传）',
      Boolean(postCall) && !('x-user-id' in (postCall.headers ?? {})) && !('x-user-name' in (postCall.headers ?? {}))
    );
    await waitFor(async () => paramCalls().length > beforeParamReads);
    await waitFor(async () =>
      (await page.locator(PARAM_ROW).filter({ hasText: 'settlement_buffer_rate' }).innerText()).includes('0.2')
    );
    const updatedParams = await rowCells(page, PARAM_ROW);
    h.check(
      '写成功重读参数清单：settlement_buffer_rate 值 0.2／操作者 E2E Mock／2026-12-30 10:30:00',
      paramCalls().length > beforeParamReads &&
        updatedParams[1][0] === 'settlement_buffer_rate' &&
        updatedParams[1][1] === '0.2' &&
        updatedParams[1][2] === 'E2E Mock' &&
        updatedParams[1][3] === '2026-12-30 10:30:00',
      JSON.stringify(updatedParams[1])
    );
    await waitFor(async () => (await page.locator('.n-dialog').count()) === 0);

    /* ---- 4b. 写失败走全局原文 toast＋弹窗保留可修正重试 ---- */
    await page.locator('.billing-param-edit-btn').click();
    const failDialog = page.locator('.n-dialog');
    await failDialog.getByText('确认修改计费参数').first().waitFor({ timeout: 5000 });
    await failDialog.locator('.billing-param-key-select').click();
    await page.locator('.n-base-select-option:visible').filter({ hasText: 'conversion_rate' }).first().click();
    await failDialog.locator('.billing-param-value-input input').fill('0');
    await failDialog.locator('.billing-param-reason-input input').fill('非法取值靶');
    await failDialog.getByRole('button', { name: /确认修改/ }).click();
    const bill016Toast = await waitForMessage(page, msgs => msgs.some(m => m.includes('参数值须为正数（BILL_016）')));
    h.check('非法取值 0 → 平台错误原文 toast（BILL_016）', Boolean(bill016Toast), JSON.stringify(bill016Toast));
    h.check(
      '写失败保留弹窗可修正重试（弹窗仍在）',
      (await page.locator('.n-dialog').count()) > 0 && (await page.locator('.n-dialog').innerText()).includes('确认修改计费参数')
    );

    await failDialog.locator('.billing-param-value-input input').fill('1.25');
    state.failNextBillingParamError = 'BILL_028';
    await failDialog.getByRole('button', { name: /确认修改/ }).click();
    const bill028Toast = await waitForMessage(page, msgs => msgs.some(m => m.includes('操作者信息缺失（BILL_028）')));
    h.check('注入错误原文 toast（BILL_028 透传）', Boolean(bill028Toast), JSON.stringify(bill028Toast));
    h.check(
      '错误后表内值未被误改（conversion_rate 仍为 1）',
      (await page.locator(PARAM_ROW).filter({ hasText: 'conversion_rate' }).locator('.billing-param-value').innerText()).trim() === '1'
    );

    const postsBeforeRetry = paramPosts().length;
    await failDialog.getByRole('button', { name: /确认修改/ }).click();
    const retryToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('计费参数修改成功')));
    h.check('修正后重试成功 toast', Boolean(retryToast));
    const retryBody = JSON.parse(paramPosts().at(-1)?.body ?? '{}');
    h.check(
      '重试 POST /billing/params/conversion_rate：body {value:1.25}',
      paramPosts().length > postsBeforeRetry &&
        paramPosts().at(-1)?.path === '/aiplatform/billing/params/conversion_rate' &&
        retryBody.value === 1.25 &&
        Object.keys(retryBody).length === 1,
      JSON.stringify(retryBody)
    );
    await waitFor(async () =>
      (await page.locator(PARAM_ROW).filter({ hasText: 'conversion_rate' }).innerText()).includes('1.25')
    );
    h.check(
      '重试成功后表内 conversion_rate 更新为 1.25',
      (await rowCells(page, PARAM_ROW))[0][1] === '1.25'
    );

    h.check(
      '计费参数全程只触达两个合法参数写口（零旧混合写口）',
      calls
        .filter(c => c.method === 'POST' && c.path.startsWith('/aiplatform/billing'))
        .every(c => c.path === '/aiplatform/billing/params/settlement_buffer_rate' || c.path === '/aiplatform/billing/params/conversion_rate')
    );

    await ctx.close();
  }

  /* ================= 5. 权限门控（读码／billing:param 各自显隐；无读码零请求） ================= */
  {
    async function withPermissions(codes, run) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      try {
        const p = await ctx.newPage();
        p.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
        const mock = await installAiplatformMocks(p, {
          billing: billingFixtures,
          user: userFixtures,
          project: projectFixtures,
          authOverride: { roleCodes: ['OPERATOR'], permissions: codes }
        });
        await login(p);
        await run(p, mock);
      } finally {
        await ctx.close();
      }
    }
    const billingCalls = mock => mock.calls.filter(c => c.path.startsWith('/aiplatform/billing'));

    // 5a. 无 billing:read（即便带 billing:param）：403 无权提示含读码、零账单域请求、无页签
    await withPermissions(['admin:aiplatform:billing:param'], async (p, mock) => {
      await p.goto(PAGE_URL);
      await p.locator('.billing-no-permission').waitFor({ timeout: 15000 });
      const denyText = await p.locator('.billing-no-permission').innerText();
      h.check('无 billing:read：403 无权提示含权限码', denyText.includes('admin:aiplatform:billing:read'), denyText);
      h.check(
        '无 billing:read：零 /aiplatform/billing 请求、无页签与修改入口',
        billingCalls(mock).length === 0 &&
          (await p.locator('.billing-tabs').count()) === 0 &&
          (await p.locator('.billing-param-edit-btn').count()) === 0,
        JSON.stringify(billingCalls(mock).map(c => c.path))
      );
    });

    // 5b. 仅 billing:read：三页签正常读、无「修改参数」入口且零 POST
    await withPermissions(['admin:aiplatform:billing:read'], async (p, mock) => {
      await p.goto(PAGE_URL);
      await p.locator(POOL_ROW).first().waitFor({ timeout: 15000 });
      h.check('仅 billing:read：余额池页签正常加载', (await p.locator(POOL_ROW).count()) === 10);
      await p.goto(`${PAGE_URL}?tab=params`);
      await p.locator(PARAM_ROW).first().waitFor({ timeout: 15000 });
      h.check(
        '仅 billing:read：计费参数可读，但无「修改参数」入口且零写请求',
        (await p.locator(PARAM_ROW).count()) === 2 &&
          (await p.locator('.billing-param-edit-btn').count()) === 0 &&
          mock.calls.filter(c => c.method === 'POST' && c.path.startsWith('/aiplatform/billing')).length === 0
      );
    });

    // 5c. billing:read＋billing:param：修改入口在场
    await withPermissions(['admin:aiplatform:billing:read', 'admin:aiplatform:billing:param'], async p => {
      await p.goto(`${PAGE_URL}?tab=params`);
      await p.locator(PARAM_ROW).first().waitFor({ timeout: 15000 });
      h.check('billing:read＋billing:param：显「修改参数」入口', (await p.locator('.billing-param-edit-btn').count()) === 1);
    });
  }

  h.summary('aiplatform-billing E2E');
}

main()
  .catch(err => {
    console.error('[billing.e2e] 未捕获异常', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
  });
