/**
 * AI 平台平台用户域 E2E（#137 验收）——headless Chrome（playwright-core 系统 channel，免下载浏览器）
 * + page.route 全量 mock（fixtures 派生自 admin :8081 `/v3/api-docs`，见 support/user-fixtures.mjs）。
 *
 * 覆盖验收：
 * - 新叶 380 用户（/aiplatform/user，user:read）侧栏可达；列表字段（显示名／登录标识／账户 ID／
 *   注册时间／余额（元）／名下项目数）、keyword 大小写不敏感搜索（显示名或任一登录标识）、
 *   分页 1-based 新在前、空态；不提供封禁／改密等平台没有的入口。
 * - 详情独立页 /aiplatform/user/:accountId 直达＋刷新／分享保留页签（?tab=overview|billing|actions|projects）、
 *   返回／面包屑、四页签内容、登录方式标签（OIDC／邮箱／手机号）、计数、404 IDN_004 原文。
 * - 三动账写口（billing:grant／billing:manual-topup／billing:adjust）按码显隐；元输入转分
 *   （调整带符号非零）；二次确认（warning modal）；必填原因／备注／依据缺失拦截；回执为操作记录
 *   视图＋成功后刷新余额／流水／操作记录；失败走全局原文 toast；客户端不发送操作者头（BFF 透传）。
 * - 无读码不发请求显无权提示；无写码不显对应操作；旧混合写口 /billing/* 与旧账号档案读口零调用。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/user.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as userFixtures from './support/user-fixtures.mjs';

const BASE = 'http://localhost:3001';
const PAGE_URL = `${BASE}/aiplatform/user`;
const LIST_ROW = '.user-table tbody tr';

const h = createHarness();
let browser = null;

/** 当前表格行（去空白后的单元格文本数组）。 */
async function rowCells(page, selector = LIST_ROW) {
  return page.locator(selector).evaluateAll(rows =>
    rows.map(row => Array.from(row.querySelectorAll('td')).map(td => (td.textContent ?? '').trim()))
  );
}

/** 轮询等待条件成立（替代固定 sleep——防异步刷新抖动静默失败）。 */
async function waitFor(predicate, timeoutMs = 5000) {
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

/** 展开侧栏 AI 平台 → 业务运营 目录（#135 二级目录分组）。 */
async function expandAiOperationMenu(page) {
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
    return h.summary('aiplatform-user E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });

  /* ================= 1. 登录 → 侧栏新叶 380「用户」可达 → 用户列表页 ================= */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
    const { calls } = await installAiplatformMocks(page, { user: userFixtures });

    await login(page);
    await expandAiOperationMenu(page);
    const menuTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
    h.check('侧栏渲染「用户」叶子（新叶 380）', menuTexts.some(t => t.trim() === '用户' || t.includes('用户')));

    await page.goto(PAGE_URL);
    await page.locator(LIST_ROW).first().waitFor({ timeout: 15000 });
    h.check('落 /aiplatform/user 且用户列表渲染', new URL(page.url()).pathname === '/aiplatform/user');

    const listCalls = () => calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/users');
    const firstQ = new URLSearchParams(listCalls()[0]?.query ?? '');
    h.check(
      '首屏只发 1 次 GET /aiplatform/users，page=1&size=10 且不带 keyword',
      listCalls().length === 1 && firstQ.get('page') === '1' && firstQ.get('size') === '10' && firstQ.get('keyword') === null,
      `calls=${listCalls().length}, query=${listCalls()[0]?.query}`
    );

    const headers = await page.locator('.user-table thead th').allTextContents();
    const headerText = headers.map(t => t.trim());
    const expectedHeaders = ['显示名', '登录标识', '账户 ID', '注册时间', '余额（元）', '名下项目数', '操作'];
    h.check(
      '列表列头齐全（显示名／登录标识／账户 ID／注册时间／余额／项目数／操作）',
      expectedHeaders.every(title => headerText.includes(title)),
      JSON.stringify(headerText)
    );

    const page1Cells = await rowCells(page);
    h.check('列表首屏 10 行（默认页大小 10）', page1Cells.length === 10, `实际 ${page1Cells.length}`);
    const expectedFirstPage = userFixtures.USERS.slice(0, 10);
    const orderOk = page1Cells.every((cells, idx) => cells[0] === expectedFirstPage[idx].displayName);
    h.check('列表按新在前顺序渲染（TSID 倒序）', orderOk, JSON.stringify(page1Cells.map(c => c[0])));

    const linmoCells = page1Cells[0];
    h.check(
      '首行字段：显示名 林默／三种登录标识／账户 ID／注册时间／余额 ¥1,288.00／项目数 3',
      linmoCells[0] === '林默' &&
        linmoCells[1].includes('oidc-sub-linmo-001') &&
        linmoCells[1].includes('LinMo@Example.com') &&
        linmoCells[1].includes('13800000012') &&
        linmoCells[2] === userFixtures.LINMO_ID &&
        linmoCells[3] === '2026-12-20 09:30:00' &&
        linmoCells[4] === '¥1,288.00' &&
        linmoCells[5] === '3',
      JSON.stringify(linmoCells)
    );
    h.check(
      '列表行登录标识带方式名（OIDC／邮箱／手机号）',
      linmoCells[1].includes('OIDC') && linmoCells[1].includes('邮箱') && linmoCells[1].includes('手机号')
    );
    h.check(
      '不提供平台没有的能力（无封禁／改密入口）',
      (await page.getByText('封禁').count()) === 0 && (await page.getByText('改密').count()) === 0
    );

    /* ---- keyword 搜索（显示名或任一登录标识，大小写不敏感） ---- */
    async function search(keyword) {
      const input = page.locator('.user-keyword-input input');
      await input.fill(keyword);
      await page.locator('.user-search-btn').click();
      await sleep(500);
    }

    await search('LINMO');
    const linmoCall = listCalls().at(-1);
    const linmoQ = new URLSearchParams(linmoCall?.query ?? '');
    const linmoSearchRows = await rowCells(page);
    h.check(
      'keyword=LINMO（邮箱标识大小写不敏感）→ query 带 keyword&page=1，命中林默 1 行',
      linmoQ.get('keyword') === 'LINMO' && linmoQ.get('page') === '1' && linmoSearchRows.length === 1 && linmoSearchRows[0][0] === '林默',
      `query=${linmoCall?.query}, rows=${JSON.stringify(linmoSearchRows.map(r => r[0]))}`
    );

    await search('ALICE');
    const aliceSearchRows = await rowCells(page);
    h.check('keyword=ALICE（显示名大小写不敏感）→ 命中 Alice Chen 1 行', aliceSearchRows.length === 1 && aliceSearchRows[0][0] === 'Alice Chen');

    await search('13800000009');
    const phoneSearchRows = await rowCells(page);
    h.check('keyword=13800000009（手机标识）→ 命中吴十 1 行', phoneSearchRows.length === 1 && phoneSearchRows[0][0] === '吴十');

    await search('zzz-no-such-user');
    const emptyRows = await rowCells(page);
    const emptyText = await page.locator('.user-table').innerText();
    h.check('无命中 keyword → 0 行并呈现空态', emptyRows.length === 0 && emptyText.includes('暂无平台用户'), emptyText);

    await page.locator('.user-reset-btn').click();
    await sleep(500);
    const resetCall = listCalls().at(-1);
    const resetRows = await rowCells(page);
    h.check(
      '重置清筛选（不带 keyword）回第一页 10 行',
      new URLSearchParams(resetCall?.query ?? '').get('keyword') === null && resetRows.length === 10,
      `query=${resetCall?.query}, rows=${resetRows.length}`
    );

    /* ---- 分页 1-based 新在前 ---- */
    await page.locator('.n-pagination-item').filter({ hasText: '2' }).first().click();
    await sleep(600);
    const page2Call = listCalls().at(-1);
    const page2Cells = await rowCells(page);
    h.check(
      '翻到第 2 页：query page=2，余下 2 行（王十二→赵六）',
      new URLSearchParams(page2Call?.query ?? '').get('page') === '2' &&
        page2Cells.length === 2 &&
        page2Cells[0][0] === '王十二' &&
        page2Cells[1][0] === '赵六',
      `query=${page2Call?.query}, rows=${JSON.stringify(page2Cells.map(r => r[0]))}`
    );

    /* ---- 行「详情」入口跳独立详情页 ---- */
    await page.locator('.n-pagination-item').filter({ hasText: '1' }).first().click();
    await sleep(500);
    await page.locator('.user-detail-btn').first().click();
    await page.locator('.user-overview').waitFor({ timeout: 15000 });
    h.check(
      '列表行「详情」跳独立详情页 /aiplatform/user/:accountId',
      new URL(page.url()).pathname === `/aiplatform/user/${userFixtures.LINMO_ID}`,
      page.url()
    );

    await ctx.close();
  }

  /* ================= 2. 详情独立页：直达／返回／面包屑／四页签／登录方式标签／名下项目 ================= */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
    const { calls } = await installAiplatformMocks(page, { user: userFixtures });
    const detailUrl = `${BASE}/aiplatform/user/${userFixtures.LINMO_ID}`;

    async function activeTabText() {
      return ((await page.locator('.n-tabs-tab--active').first().textContent()) ?? '').trim();
    }

    await login(page);

    /* ---- 2.1 直达 + 默认首签概览 + 字段/计数/登录方式 ---- */
    await page.goto(detailUrl);
    await page.locator('.user-overview').waitFor({ timeout: 15000 });
    h.check('详情独立页可直达（URL 保留 /aiplatform/user/:accountId）', new URL(page.url()).pathname === `/aiplatform/user/${userFixtures.LINMO_ID}`);
    h.check('缺省页签为「概览」', (await activeTabText()) === '概览', await activeTabText());

    const detailCalls = () => calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/users/${userFixtures.LINMO_ID}`);
    h.check('直达详情发 1 次 GET /aiplatform/users/{accountId}', detailCalls().length === 1, `calls=${detailCalls().length}`);

    const overviewText = await page.locator('.user-overview').innerText();
    const overviewValues = {
      accountId: (await page.locator('.user-overview-account-id').innerText()).trim(),
      displayName: (await page.locator('.user-overview-display-name').innerText()).trim(),
      balance: (await page.locator('.user-overview-balance').innerText()).trim(),
      active: (await page.locator('.user-overview-active-projects').innerText()).trim(),
      archived: (await page.locator('.user-overview-archived-projects').innerText()).trim(),
      identifiers: (await page.locator('.user-overview-identifiers').innerText()).trim()
    };
    h.check(
      '概览字段齐全：账户 ID／显示名／语言／注册时间／余额／项目数＋活跃/归档计数',
      overviewValues.accountId === userFixtures.LINMO_ID &&
        overviewValues.displayName === '林默' &&
        overviewText.includes('zh') &&
        overviewText.includes('2026-12-20 09:30:00') &&
        overviewValues.balance === '¥1,288.00' &&
        overviewText.includes('名下项目数') &&
        overviewValues.active === '2' &&
        overviewValues.archived === '1',
      JSON.stringify(overviewValues)
    );
    h.check(
      '登录标识带方式标签：OIDC／邮箱／手机号 三方式与标识原文',
      overviewValues.identifiers.includes('OIDC') &&
        overviewValues.identifiers.includes('oidc-sub-linmo-001') &&
        overviewValues.identifiers.includes('邮箱') &&
        overviewValues.identifiers.includes('LinMo@Example.com') &&
        overviewValues.identifiers.includes('手机号') &&
        overviewValues.identifiers.includes('13800000012'),
      overviewValues.identifiers
    );

    /* ---- 2.2 面包屑（目录 → 列表 → 详情）与返回按钮 ---- */
    const breadcrumbText = ((await page.locator('.n-breadcrumb').first().innerText().catch(() => '')) ?? '').trim();
    h.check(
      '面包屑含 用户（列表）与 用户详情',
      breadcrumbText.includes('用户') && breadcrumbText.includes('用户详情'),
      breadcrumbText
    );
    await page.locator('.user-back-btn').click();
    await page.locator(LIST_ROW).first().waitFor({ timeout: 15000 });
    h.check('返回按钮回到用户列表页', new URL(page.url()).pathname === '/aiplatform/user');

    /* ---- 2.3 余额与流水页签（?tab=billing 直达；正负号与变动后余额） ---- */
    await page.goto(`${detailUrl}?tab=billing`);
    await page.locator('.user-entries-table tbody tr').first().waitFor({ timeout: 15000 });
    h.check('?tab=billing 直达激活「余额与流水」', (await activeTabText()) === '余额与流水', await activeTabText());
    const entriesCall = calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/users/${userFixtures.LINMO_ID}/billing/entries`);
    const entriesQ = new URLSearchParams(entriesCall.at(-1)?.query ?? '');
    h.check(
      '流水读口 GET /users/{id}/billing/entries（page=1&size=10）发起',
      entriesCall.length >= 1 && entriesQ.get('page') === '1' && entriesQ.get('size') === '10',
      `calls=${entriesCall.length}, query=${entriesCall.at(-1)?.query}`
    );
    const entryCells = await rowCells(page, '.user-entries-table tbody tr');
    h.check('流水 4 行新在前', entryCells.length === 4, `实际 ${entryCells.length}`);
    h.check(
      '流水首行＝调整 -¥360.00／变动后余额 ¥1,288.00／来源 —',
      entryCells[0][0] === '2026-12-23 15:00:00' &&
        entryCells[0][1] === '调整' &&
        entryCells[0][2] === '—' &&
        entryCells[0][3] === '-¥360.00' &&
        entryCells[0][4] === '¥1,288.00' &&
        entryCells[0][6] === '故障退款追回',
      JSON.stringify(entryCells[0])
    );
    h.check(
      '流水第 2 行＝入账·赠送 +¥500.00／¥1,648.00',
      entryCells[1][1] === '入账' &&
        entryCells[1][2] === '赠送' &&
        entryCells[1][3] === '+¥500.00' &&
        entryCells[1][4] === '¥1,648.00',
      JSON.stringify(entryCells[1])
    );
    h.check(
      '流水第 3 行＝扣减 -¥52.00／来源 —／项目名 教研备课知识库',
      entryCells[2][1] === '扣减' &&
        entryCells[2][2] === '—' &&
        entryCells[2][3] === '-¥52.00' &&
        entryCells[2][4] === '¥1,148.00' &&
        entryCells[2][5] === '教研备课知识库',
      JSON.stringify(entryCells[2])
    );
    h.check(
      '流水第 4 行＝入账·手动充值 +¥1,200.00／¥1,200.00',
      entryCells[3][1] === '入账' &&
        entryCells[3][2] === '手动充值' &&
        entryCells[3][3] === '+¥1,200.00' &&
        entryCells[3][4] === '¥1,200.00',
      JSON.stringify(entryCells[3])
    );

    /* ---- 2.4 切签写回 query → 操作记录页签（谁／何时／做了什么／前后余额／detail） ---- */
    await page.locator('.n-tabs-tab').filter({ hasText: '操作记录' }).click();
    await page.locator('.user-actions-table tbody tr').first().waitFor({ timeout: 15000 });
    // 切签先置 activeTab 挂载签面、router.replace 写 query 异步落定（data 秒回时行先于 URL 就绪）——轮询等写回
    h.check(
      '切到操作记录写回 query ?tab=actions',
      await waitFor(() => new URL(page.url()).searchParams.get('tab') === 'actions')
    );
    const actionCells = await rowCells(page, '.user-actions-table tbody tr');
    h.check('操作记录 3 行新在前', actionCells.length === 3, `实际 ${actionCells.length}`);
    h.check(
      '操作记录首行＝余额调整 -¥360.00／前 ¥1,648.00 后 ¥1,288.00／原因 故障退款追回／操作者 E2E Mock',
      actionCells[0][0] === '2026-12-23 15:00:00' &&
        actionCells[0][1] === '余额调整' &&
        actionCells[0][2] === '-¥360.00' &&
        actionCells[0][3] === '¥1,648.00' &&
        actionCells[0][4] === '¥1,288.00' &&
        actionCells[0][5].includes('原因：故障退款追回') &&
        actionCells[0][6] === 'E2E Mock',
      JSON.stringify(actionCells[0])
    );
    h.check(
      '操作记录第 2 行＝赠送 +¥500.00／detail 为 —',
      actionCells[1][1] === '赠送' && actionCells[1][2] === '+¥500.00' && actionCells[1][5] === '—',
      JSON.stringify(actionCells[1])
    );
    h.check(
      '操作记录第 3 行＝手动充值 +¥1,200.00／detail 含实到金额·到账时间·依据',
      actionCells[2][1] === '手动充值' &&
        actionCells[2][2] === '+¥1,200.00' &&
        actionCells[2][5].includes('实到金额：¥1,200.00') &&
        actionCells[2][5].includes('到账时间') &&
        actionCells[2][5].includes('依据：银行回单号 HD-001'),
      JSON.stringify(actionCells[2])
    );

    /* ---- 2.5 刷新保留页签＋名下项目页签 ---- */
    await page.goto(`${detailUrl}?tab=projects`);
    await page.locator('.user-projects-table tbody tr').first().waitFor({ timeout: 15000 });
    h.check('?tab=projects 直达激活「名下项目」', (await activeTabText()) === '名下项目', await activeTabText());
    const projectCells = await rowCells(page, '.user-projects-table tbody tr');
    h.check('名下项目 3 行（与项目清单新行形状同形）', projectCells.length === 3, `实际 ${projectCells.length}`);
    h.check(
      '名下项目首行＝教研备课知识库／林默／官网／进行中／未归档／保持运行',
      projectCells[0][0] === '7393120209100100011' &&
        projectCells[0][1] === '教研备课知识库' &&
        projectCells[0][2] === '林默' &&
        projectCells[0][3] === '官网' &&
        projectCells[0][4] === '进行中' &&
        projectCells[0][5] === '否' &&
        projectCells[0][6] === '保持运行',
      JSON.stringify(projectCells[0])
    );
    h.check(
      '名下项目第 3 行＝智能排课助手／已归档／归档 是',
      projectCells[2][1] === '智能排课助手' && projectCells[2][4] === '已归档' && projectCells[2][5] === '是',
      JSON.stringify(projectCells[2])
    );

    await page.reload();
    await page.locator('.user-projects-table tbody tr').first().waitFor({ timeout: 15000 });
    h.check(
      '刷新保留 ?tab=projects（仍激活名下项目并重查数据）',
      (await activeTabText()) === '名下项目' &&
        new URL(page.url()).searchParams.get('tab') === 'projects' &&
        (await rowCells(page, '.user-projects-table tbody tr')).length === 3
    );

    /* ---- 2.6 未收录 tab 值回落首签；分享链接（深链）可直达 ---- */
    await page.goto(`${detailUrl}?tab=bogus`);
    await page.locator('.user-overview').waitFor({ timeout: 15000 });
    h.check('未收录 tab 值回落首签「概览」', (await activeTabText()) === '概览', await activeTabText());

    /* ---- 2.7 空态（Alice：无流水／无操作记录） ---- */
    await page.goto(`${BASE}/aiplatform/user/${userFixtures.ALICE_ID}?tab=billing`);
    await page.locator('.user-entries-table').waitFor({ timeout: 15000 });
    await sleep(500);
    h.check(
      '无流水用户呈现空态「暂无流水」',
      (await page.locator('.user-entries-table').innerText()).includes('暂无流水')
    );
    await page.goto(`${BASE}/aiplatform/user/${userFixtures.ALICE_ID}?tab=actions`);
    await page.locator('.user-actions-table').waitFor({ timeout: 15000 });
    await sleep(500);
    h.check(
      '无操作记录用户呈现空态「暂无操作记录」',
      (await page.locator('.user-actions-table').innerText()).includes('暂无操作记录')
    );

    /* ---- 2.8 详情 404 IDN_004 原文展示 ---- */
    await page.goto(`${BASE}/aiplatform/user/${userFixtures.UNKNOWN_ID}`);
    await page.locator('.user-detail-error').waitFor({ timeout: 15000 });
    const errorText = (await page.locator('.user-detail-error').innerText()).trim();
    h.check('详情 404 页内展示 IDN_004 原文', errorText.includes('账号不存在（IDN_004）'), errorText);
    const toast = await waitForMessage(page, msgs => msgs.some(m => m.includes('账号不存在（IDN_004）')), 6000);
    h.check('详情 404 全局错误 toast 原文透传（IDN_004）', Boolean(toast));

    await ctx.close();
  }

  /* ================= 3. 三账户动账写口（元转分／二次确认／必填拦截／回执刷新／失败原文） ================= */
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
    const { calls, state } = await installAiplatformMocks(page, { user: userFixtures });
    const detailUrl = `${BASE}/aiplatform/user/${userFixtures.LINMO_ID}`;
    const postCalls = suffix =>
      calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/users/${userFixtures.LINMO_ID}/billing/${suffix}`);
    const getCalls = suffix =>
      calls.filter(
        c =>
          c.method === 'GET' &&
          c.path === `/aiplatform/users/${userFixtures.LINMO_ID}${suffix ? `/${suffix}` : ''}`
      );

    await login(page);
    await page.goto(`${detailUrl}?tab=actions`);
    await page.locator('.user-actions-table tbody tr').first().waitFor({ timeout: 15000 });
    h.check(
      '全写码：三动账写口按钮全部在场（赠送／手动充值／余额调整）',
      (await page.locator('.user-action-grant').count()) === 1 &&
        (await page.locator('.user-action-manual-topup').count()) === 1 &&
        (await page.locator('.user-action-adjust').count()) === 1
    );
    h.check('写前操作记录 3 行', (await rowCells(page, '.user-actions-table tbody tr')).length === 3);

    /* ---- 3.1 赠送：元转分＋备注必填＋warning 二次确认＋回执＋刷新 ---- */
    await page.locator('.user-action-grant').click();
    const grantDialog = page.locator('.n-dialog');
    await grantDialog.getByText('确认赠送').first().waitFor({ timeout: 5000 });
    const grantBtn = grantDialog.getByRole('button', { name: /确认赠送/ });
    h.check('赠送弹窗为 warning 二次确认（含高风险提示）', (await grantDialog.innerText()).includes('高风险操作'));
    h.check('赠送金额／备注未填：确认钮禁用（必填拦截）', await grantBtn.isDisabled());
    await grantDialog.locator('.user-grant-amount input').fill('100.50');
    h.check('赠送备注未填：确认钮仍禁用', await grantBtn.isDisabled());
    await grantDialog.locator('.user-grant-note input').fill('新用户体验金');
    h.check('赠送金额＋备注齐全：确认钮解禁', !(await grantBtn.isDisabled()));

    const beforeDetailReads = getCalls('').length;
    const beforeActionReads = getCalls('billing/actions').length;
    await grantBtn.click();
    const grantToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('赠送成功')));
    h.check('赠送成功 toast', Boolean(grantToast));
    const grantCall = postCalls('grant').at(-1);
    const grantBody = JSON.parse(grantCall?.body ?? '{}');
    h.check(
      '赠送 POST /users/{id}/billing/grant：100.50 元→10050 分、note 透传',
      Boolean(grantCall) && grantBody.amountFen === 10050 && grantBody.note === '新用户体验金',
      JSON.stringify(grantBody)
    );
    h.check(
      '客户端不发操作者头（X-User-Id／X-User-Name 由 BFF 透传）',
      Boolean(grantCall) && !('x-user-id' in (grantCall.headers ?? {})) && !('x-user-name' in (grantCall.headers ?? {})),
      JSON.stringify(grantCall?.headers)
    );
    await page.locator('.user-billing-receipt').waitFor({ timeout: 8000 });
    const receiptText = await page.locator('.user-billing-receipt').innerText();
    h.check(
      '赠送回执（操作记录视图六件）：动作 ID／类型／流水 ID／池 ID／动作后余额 ¥1,388.50',
      receiptText.includes('7397120209220100005') &&
        receiptText.includes('赠送') &&
        receiptText.includes('7394120209200100005') &&
        receiptText.includes(userFixtures.LINMO_POOL_ID) &&
        (await page.locator('.user-receipt-balance-after').innerText()).trim() === '¥1,388.50',
      receiptText
    );
    await waitFor(() => getCalls('').length > beforeDetailReads && getCalls('billing/actions').length > beforeActionReads);
    await waitFor(async () => (await rowCells(page, '.user-actions-table tbody tr')).length === 4);
    h.check(
      '赠送成功后刷新余额（GET /users/{id} 回读）与操作记录（actions 重查）',
      getCalls('').length > beforeDetailReads && getCalls('billing/actions').length > beforeActionReads,
      `detail ${beforeDetailReads}->${getCalls('').length}, actions ${beforeActionReads}->${getCalls('billing/actions').length}`
    );
    const afterGrantRows = await rowCells(page, '.user-actions-table tbody tr');
    h.check(
      '操作记录刷新后 4 行、新赠送行落顶（+¥100.50／¥1,288.00→¥1,388.50／2026-12-30 10:30:00）',
      afterGrantRows.length === 4 &&
        afterGrantRows[0][0] === '2026-12-30 10:30:00' &&
        afterGrantRows[0][1] === '赠送' &&
        afterGrantRows[0][2] === '+¥100.50' &&
        afterGrantRows[0][3] === '¥1,288.00' &&
        afterGrantRows[0][4] === '¥1,388.50' &&
        afterGrantRows[0][6] === 'E2E Mock',
      JSON.stringify(afterGrantRows[0])
    );

    await page.locator('.n-tabs-tab').filter({ hasText: '余额与流水' }).click();
    await page.locator('.user-entries-table tbody tr').first().waitFor({ timeout: 15000 });
    await waitFor(async () => (await rowCells(page, '.user-entries-table tbody tr')).length === 5);
    const entriesAfterGrant = await rowCells(page, '.user-entries-table tbody tr');
    h.check(
      '切流水页签：新赠送入账行落顶（+¥100.50／¥1,388.50／来源 赠送／备注 新用户体验金）',
      entriesAfterGrant.length === 5 &&
        entriesAfterGrant[0][1] === '入账' &&
        entriesAfterGrant[0][2] === '赠送' &&
        entriesAfterGrant[0][3] === '+¥100.50' &&
        entriesAfterGrant[0][4] === '¥1,388.50' &&
        entriesAfterGrant[0][6] === '新用户体验金',
      JSON.stringify(entriesAfterGrant[0])
    );

    /* ---- 3.2 手动充值：元转分＋到账时间 ISO UTC＋依据/备注必填＋警告确认＋回执刷新 ---- */
    await page.locator('.n-tabs-tab').filter({ hasText: '操作记录' }).click();
    await page.locator('.user-actions-table tbody tr').first().waitFor({ timeout: 15000 });
    await page.locator('.user-action-manual-topup').click();
    const topupDialog = page.locator('.n-dialog');
    await topupDialog.getByText('确认手动充值录入').first().waitFor({ timeout: 5000 });
    const topupBtn = topupDialog.getByRole('button', { name: /确认录入/ });
    h.check('手动充值弹窗为 warning 二次确认（含高风险提示）', (await topupDialog.innerText()).includes('高风险操作'));
    await topupDialog.locator('.user-topup-amount input').fill('200.25');
    const dateInput = topupDialog.locator('.user-topup-received-at input');
    await dateInput.click();
    await dateInput.fill('2026-12-30 09:15:00');
    await dateInput.press('Tab');
    await sleep(200);
    await topupDialog.locator('.user-topup-evidence input').click();
    await topupDialog.locator('.user-topup-evidence input').fill('银行回单 HX20261230001');
    h.check('手动充值依据已填但备注/原因未填：确认钮禁用', await topupBtn.isDisabled());
    await topupDialog.locator('.user-topup-note input').fill('对公转账入账');
    await waitFor(async () => !(await topupBtn.isDisabled()), 3000);
    h.check('手动充值金额/到账时间/依据/备注齐全：确认钮解禁', !(await topupBtn.isDisabled()));
    await topupBtn.click();
    const topupToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('手动充值录入成功')));
    h.check('手动充值成功 toast', Boolean(topupToast));
    const topupCall = postCalls('manual-topups').at(-1);
    const topupBody = JSON.parse(topupCall?.body ?? '{}');
    const expectedReceivedAt = `${new Date('2026-12-30T09:15:00').toISOString().slice(0, 19)}Z`;
    h.check(
      '手动充值 POST /users/{id}/billing/manual-topups：200.25 元→20025 分／收到时间 ISO UTC Z／依据／备注',
      Boolean(topupCall) &&
        topupBody.receivedAmountFen === 20025 &&
        topupBody.receivedAt === expectedReceivedAt &&
        topupBody.evidence === '银行回单 HX20261230001' &&
        topupBody.note === '对公转账入账',
      JSON.stringify(topupBody)
    );
    await page.locator('.user-billing-receipt').waitFor({ timeout: 8000 });
    const topupReceipt = await page.locator('.user-billing-receipt').innerText();
    h.check(
      '手动充值回执六件更新（动作 ID 7397120209220100006／流水 ID 7394120209200100006／余额 ¥1,588.75）',
      topupReceipt.includes('7397120209220100006') &&
        topupReceipt.includes('手动充值') &&
        topupReceipt.includes('7394120209200100006') &&
        (await page.locator('.user-receipt-balance-after').innerText()).trim() === '¥1,588.75',
      topupReceipt
    );
    await waitFor(async () => (await rowCells(page, '.user-actions-table tbody tr')).length === 5);
    const afterTopupRows = await rowCells(page, '.user-actions-table tbody tr');
    h.check(
      '操作记录刷新为 5 行、新手动充值行落顶（+¥200.25／¥1,388.50→¥1,588.75／明细含实到金额·到账时间·依据）',
      afterTopupRows.length === 5 &&
        afterTopupRows[0][1] === '手动充值' &&
        afterTopupRows[0][2] === '+¥200.25' &&
        afterTopupRows[0][3] === '¥1,388.50' &&
        afterTopupRows[0][4] === '¥1,588.75' &&
        afterTopupRows[0][5].includes('实到金额：¥200.25') &&
        afterTopupRows[0][5].includes('依据：银行回单 HX20261230001'),
      JSON.stringify(afterTopupRows[0])
    );

    /* ---- 3.3 余额调整：带符号非零元→分＋原因必填＋警告确认＋回执刷新 ---- */
    await page.locator('.user-action-adjust').click();
    const adjustDialog = page.locator('.n-dialog');
    await adjustDialog.getByText('确认余额调整').first().waitFor({ timeout: 5000 });
    const adjustBtn = adjustDialog.getByRole('button', { name: /确认调整/ });
    h.check('余额调整弹窗为 warning 二次确认（含高风险提示）', (await adjustDialog.innerText()).includes('高风险操作'));
    await adjustDialog.locator('.user-adjust-delta input').fill('0');
    await adjustDialog.locator('.user-adjust-reason input').fill('平台故障退款追回');
    h.check('余额调整额为 0 拦截（确认钮禁用）', await adjustBtn.isDisabled());
    await adjustDialog.locator('.user-adjust-delta input').fill('-88.75');
    h.check('余额调整额带符号非零＋原因齐全：确认钮解禁', !(await adjustBtn.isDisabled()));
    await adjustDialog.locator('.user-adjust-reason input').fill('');
    h.check('余额调整原因为空拦截（确认钮禁用）', await adjustBtn.isDisabled());
    await adjustDialog.locator('.user-adjust-reason input').fill('平台故障退款追回');
    await adjustBtn.click();
    const adjustToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('余额调整成功')));
    h.check('余额调整成功 toast', Boolean(adjustToast));
    const adjustCall = postCalls('adjustments').at(-1);
    const adjustBody = JSON.parse(adjustCall?.body ?? '{}');
    h.check(
      '余额调整 POST /users/{id}/billing/adjustments：-88.75 元→-8875 分、reason 透传',
      Boolean(adjustCall) && adjustBody.delta === -8875 && adjustBody.reason === '平台故障退款追回',
      JSON.stringify(adjustBody)
    );
    await page.locator('.user-billing-receipt').waitFor({ timeout: 8000 });
    const adjustReceipt = await page.locator('.user-billing-receipt').innerText();
    h.check(
      '余额调整回执六件更新（动作 ID 7397120209220100007／流水 ID 7394120209200100007／余额 ¥1,500.00）',
      adjustReceipt.includes('7397120209220100007') &&
        adjustReceipt.includes('余额调整') &&
        adjustReceipt.includes('7394120209200100007') &&
        (await page.locator('.user-receipt-balance-after').innerText()).trim() === '¥1,500.00',
      adjustReceipt
    );
    await waitFor(async () => (await rowCells(page, '.user-actions-table tbody tr')).length === 6);
    const afterAdjustRows = await rowCells(page, '.user-actions-table tbody tr');
    h.check(
      '操作记录刷新为 6 行、新余额调整行落顶（-¥88.75／¥1,588.75→¥1,500.00／原因 平台故障退款追回）',
      afterAdjustRows.length === 6 &&
        afterAdjustRows[0][1] === '余额调整' &&
        afterAdjustRows[0][2] === '-¥88.75' &&
        afterAdjustRows[0][3] === '¥1,588.75' &&
        afterAdjustRows[0][4] === '¥1,500.00' &&
        afterAdjustRows[0][5].includes('原因：平台故障退款追回'),
      JSON.stringify(afterAdjustRows[0])
    );

    await page.locator('.n-tabs-tab').filter({ hasText: '概览' }).click();
    await page.locator('.user-overview').waitFor({ timeout: 10000 });
    h.check(
      '三写成功后余额刷新（概览余额 ¥1,500.00）',
      (await page.locator('.user-overview-balance').innerText()).trim() === '¥1,500.00'
    );

    /* ---- 3.4 写失败走全局原文 toast＋保留弹窗可重试（不刷新不落痕） ---- */
    await page.locator('.n-tabs-tab').filter({ hasText: '操作记录' }).click();
    await page.locator('.user-actions-table tbody tr').first().waitFor({ timeout: 15000 });
    state.failNextUserBillingError = 'BILL_022';
    await page.locator('.user-action-adjust').click();
    const failDialog = page.locator('.n-dialog');
    await failDialog.getByText('确认余额调整').first().waitFor({ timeout: 5000 });
    await failDialog.locator('.user-adjust-delta input').fill('-1.00');
    await failDialog.locator('.user-adjust-reason input').fill('失败注入靶');
    await failDialog.getByRole('button', { name: /确认调整/ }).click();
    const failToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('账户余额池不存在，请先入账（BILL_022）')), 6000);
    h.check('写失败走全局原文 toast（BILL_022 原文透传）', Boolean(failToast), JSON.stringify(failToast));
    h.check(
      '写失败保留弹窗可修正重试（弹窗仍在）',
      (await page.locator('.n-dialog').count()) > 0 && (await page.locator('.n-dialog').innerText()).includes('确认余额调整')
    );
    await page.locator('.n-dialog').getByRole('button', { name: /取\s*消/ }).click();
    await sleep(400);
    h.check('写失败不刷新不落痕（操作记录仍 6 行）', (await rowCells(page, '.user-actions-table tbody tr')).length === 6);

    h.check(
      '用户域全程零调用旧混合写口与旧账号档案读口',
      calls.every(
        c =>
          ![
            '/aiplatform/billing/grant',
            '/aiplatform/billing/manual-topups',
            '/aiplatform/billing/adjustments'
          ].includes(c.path) && !c.path.startsWith('/aiplatform/accounts/')
      ),
      JSON.stringify(
        calls
          .filter(c => c.path.includes('/billing/') || c.path.includes('/accounts/'))
          .map(c => c.path)
      )
    );

    await ctx.close();
  }

  /* ================= 4. 权限门控（读码／写码各自显隐；无读码零请求） ================= */
  {
    const permList = codes => codes;
    async function withPermissions(codes, run) {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      try {
        const p = await ctx.newPage();
        p.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
        const mock = await installAiplatformMocks(p, {
          user: userFixtures,
          authOverride: { roleCodes: ['OPERATOR'], permissions: permList(codes) }
        });
        await login(p);
        await run(p, mock);
      } finally {
        await ctx.close();
      }
    }
    const detailUrl = `${BASE}/aiplatform/user/${userFixtures.LINMO_ID}`;
    const userCalls = mock => mock.calls.filter(c => c.path.startsWith('/aiplatform/users'));

    // 4a. 无 user:read（即便带写码）：列表／详情均 403、零 /aiplatform/users 请求、无写入口
    await withPermissions(['admin:aiplatform:billing:grant'], async (p, mock) => {
      await p.goto(PAGE_URL);
      await sleep(600);
      const listDenyText = await p.locator('.n-result').innerText().catch(() => '');
      h.check('无 user:read：列表页 403 无权提示含权限码', listDenyText.includes('admin:aiplatform:user:read'), listDenyText);
      await p.goto(detailUrl);
      await sleep(600);
      const detailDenyText = await p.locator('.n-result').innerText().catch(() => '');
      h.check('无 user:read：详情页 403 无权提示含权限码', detailDenyText.includes('admin:aiplatform:user:read'), detailDenyText);
      h.check(
        '无 user:read：列表与详情零 /aiplatform/users 请求、无三写按钮',
        userCalls(mock).length === 0 &&
          (await p.locator('.user-action-grant').count()) === 0 &&
          (await p.locator('.user-action-manual-topup').count()) === 0 &&
          (await p.locator('.user-action-adjust').count()) === 0,
        JSON.stringify(userCalls(mock).map(c => c.path))
      );
    });

    // 4b. 仅 user:read：读面照常、三写按钮全隐藏
    await withPermissions(['admin:aiplatform:user:read'], async p => {
      await p.goto(detailUrl);
      await p.locator('.user-overview').waitFor({ timeout: 15000 });
      h.check(
        '仅 user:read：读面照常、三动账写口全隐藏',
        (await p.locator('.user-action-grant').count()) === 0 &&
          (await p.locator('.user-action-manual-topup').count()) === 0 &&
          (await p.locator('.user-action-adjust').count()) === 0
      );
    });

    // 4c. 三写码各自独立门控：read＋其一 → 只显对应按钮
    const writeCases = [
      {
        code: 'admin:aiplatform:billing:grant',
        shown: '.user-action-grant',
        hidden: ['.user-action-manual-topup', '.user-action-adjust'],
        label: 'billing:grant'
      },
      {
        code: 'admin:aiplatform:billing:manual-topup',
        shown: '.user-action-manual-topup',
        hidden: ['.user-action-grant', '.user-action-adjust'],
        label: 'billing:manual-topup'
      },
      {
        code: 'admin:aiplatform:billing:adjust',
        shown: '.user-action-adjust',
        hidden: ['.user-action-grant', '.user-action-manual-topup'],
        label: 'billing:adjust'
      }
    ];
    for (const c of writeCases) {
      await withPermissions(['admin:aiplatform:user:read', c.code], async p => {
        await p.goto(detailUrl);
        await p.locator('.user-overview').waitFor({ timeout: 15000 });
        const hiddenOk = (await Promise.all(c.hidden.map(sel => p.locator(sel).count()))).every(n => n === 0);
        h.check(`仅 ${c.label} 写码：只显对应操作按钮`, (await p.locator(c.shown).count()) === 1 && hiddenOk);
      });
    }
  }

  h.summary('aiplatform-user E2E');
}

main()
  .catch(err => {
    console.error('[user.e2e] 未捕获异常', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
  });
