/**
 * AI 平台审核计数域 E2E（#126 验收，BFF #157 镜像 aiplatform #715）——headless Chrome
 * + page.route 全量 mock（fixtures 派生自 admin :8081 `/v3/api-docs`，见
 * support/safety-record-fixtures.mjs）。
 *
 * 覆盖验收：
 * - 菜单叶 360「审核计数」可达（路由键 aiplatform_safety_record、路径 /aiplatform/safety/record）；
 *   无 safety-record:read 时 403 无权回退且零请求
 * - 初始进入 GET /aiplatform/safety-records/weekly-counts 不带 type/from/to query
 * - 审核类型下拉四项与中文标签按契约映射、可清空；未选时不带 type，已选时带 type
 * - 时间窗可留空；未选时不带 from/to；已选时以 UTC Z ISO Instant 出站（半开 [from,to)）
 * - 表格按回执顺序渲染周起始日（YYYY-MM-DD mono）、类型标签、次数（数字直读：1234 不千分位、0 不空）
 * - 无数据 [] 显示空态；筛选变化重新查询
 * - 类型非法 400、404 等错误 toast 显示后端原文；错误后无重试死循环
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/safety-record.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as safetyRecordFixtures from './support/safety-record-fixtures.mjs';

const BASE = 'http://localhost:3001';
const PAGE_URL = `${BASE}/aiplatform/safety/record`;
const CARD = '.safety-count-card';
const ROW = `${CARD} tbody tr`;

/** 审核记录类型中文标签（契约含义映射）。 */
const TYPE_LABELS = {
  1: '用户的话被挡下',
  2: '回答或图片被拦',
  3: '超限后不带审核重发',
  4: '供应商不支持所以没审核'
};

const h = createHarness();
let browser = null;

const pad = n => String(n).padStart(2, '0');

/** UTC Instant → 本地 picker 输入串 'YYYY-MM-DD HH:mm:ss'（按运行机时区折算，回出站应还原同一 UTC）。 */
function localInputForUtc(iso) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Naive datetimerange：fill 后 Tab 提交（knowledge/material 域先例）。 */
async function fillRange(page, start, end) {
  const rangeInputs = page.locator('.safety-range input');
  await rangeInputs.nth(0).click();
  await rangeInputs.nth(0).fill(start);
  await rangeInputs.nth(0).press('Tab');
  await rangeInputs.nth(1).click();
  await rangeInputs.nth(1).fill(end);
  await rangeInputs.nth(1).press('Tab');
}

async function main() {
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-safety-record E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, {
    order: orderFixtures,
    safetyRecord: safetyRecordFixtures
  });
  const safetyCalls = () => calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/safety-records/weekly-counts');
  const queryOf = call => new URLSearchParams(call?.query ?? '');

  async function waitForLastCall(predicate, timeoutMs = 8000) {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) {
      const last = safetyCalls().at(-1);
      if (last && predicate(last)) return last;
      await sleep(120);
    }
    return safetyCalls().at(-1);
  }

  async function selectType(label) {
    await page.locator('.safety-type-select').click();
    const menu = page.locator('.n-select-menu:visible').last();
    await menu.locator('.n-base-select-option').first().waitFor({ timeout: 5000 });
    await menu.locator('.n-base-select-option').filter({ hasText: label }).click();
  }

  /* ================= 1. 登录 → 侧栏「审核计数」菜单（V33 种子 360）→ 直达页面 ================= */
  await page.goto(`${BASE}/auth/login`);
  await page.getByPlaceholder('请输入用户名').fill('admin');
  await page.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await page.getByRole('button', { name: /确\s*认/ }).click();
  await page.waitForURL(/\/workbench/, { timeout: 15000 });
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
  // #134 登录默认落 /workbench（AI 平台目录非当前路径默认折叠）——展开后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  // #135 二级目录分组：展开「观测与治理」目录后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('观测与治理', { exact: true }).first().click();
  await sleep(300);
  const menuTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「审核计数」叶子（V33 种子 360）', menuTexts.some(t => t.includes('审核计数')));

  await page.goto(PAGE_URL);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/safety/record 且审核计数表渲染', page.url().includes('/aiplatform/safety/record'));

  /* ================= 2. 初始进入：未选参数不出站 query ================= */
  const firstCall = safetyCalls()[0];
  const firstQ = queryOf(firstCall);
  h.check(
    '初始进入 GET /weekly-counts 一次，未选 type/from/to 时 query 不带任何参数',
    safetyCalls().length === 1 &&
      firstQ.get('type') === null &&
      firstQ.get('from') === null &&
      firstQ.get('to') === null &&
      (firstCall?.query === '' || firstCall?.query === null),
    `calls=${safetyCalls().length}, query=${JSON.stringify(firstCall?.query)}`
  );

  /* ================= 3. 表格按回执顺序渲染三列＋count 数字直读 ================= */
  const rowsLocator = page.locator(ROW);
  const rowCount = await rowsLocator.count();
  h.check('回执 9 行全量直灌', rowCount === 9, `实际 ${rowCount}`);

  const fixtureRows = safetyRecordFixtures.SAFETY_RECORD_WEEKLY_COUNT_ROWS;
  let cellsMatch = true;
  let mismatch = '';
  for (let i = 0; i < Math.min(rowCount, fixtureRows.length); i += 1) {
    const tds = await rowsLocator.nth(i).locator('td').allTextContents();
    const expected = fixtureRows[i];
    const actual = { weekStart: (tds[0] ?? '').trim(), type: (tds[1] ?? '').trim(), count: (tds[2] ?? '').trim() };
    const target = { weekStart: expected.weekStart, type: TYPE_LABELS[expected.type], count: String(expected.count) };
    if (actual.weekStart !== target.weekStart || actual.type !== target.type || actual.count !== target.count) {
      cellsMatch = false;
      mismatch = `row ${i}: actual=${JSON.stringify(actual)} expected=${JSON.stringify(target)}`;
      break;
    }
  }
  h.check(
    '逐行三格按回执顺序：周起始日 / 审核类型标签 / 次数（周倒序、同周类型升序）',
    cellsMatch && rowCount === fixtureRows.length,
    mismatch
  );
  const firstTds = rowsLocator.nth(0).locator('td');
  h.check(
    '首行 weekStart=2026-12-07〔mono〕／类型=用户的话被挡下／count=128',
    ((await firstTds.nth(0).innerText()) ?? '').trim() === '2026-12-07' &&
      ((await firstTds.nth(1).innerText()) ?? '').trim() === TYPE_LABELS[1] &&
      ((await firstTds.nth(2).innerText()) ?? '').trim() === '128' &&
      String(await firstTds.nth(0).locator('span').first().getAttribute('class')).includes('font-mono')
  );
  h.check(
    'count 数字直读：1234 不千分位字符串化（第 2 行＝1234）＋真 0 显示 0（第 3 行＝0）',
    ((await rowsLocator.nth(1).locator('td').nth(2).innerText()) ?? '').trim() === '1234' &&
      ((await rowsLocator.nth(2).locator('td').nth(2).innerText()) ?? '').trim() === '0'
  );
  const allLabels = new Set();
  for (let i = 0; i < rowCount; i += 1) {
    allLabels.add(((await rowsLocator.nth(i).locator('td').nth(1).innerText()) ?? '').trim());
  }
  h.check(
    '四类审核类型中文标签均按契约含义渲染',
    [1, 2, 3, 4].every(t => allLabels.has(TYPE_LABELS[t])),
    JSON.stringify([...allLabels])
  );

  /* ================= 4. 审核类型下拉：四项标签映射＋可清空＝不带 type ================= */
  await page.locator('.safety-type-select').click();
  const typeMenu = page.locator('.n-select-menu:visible').last();
  await typeMenu.locator('.n-base-select-option').first().waitFor({ timeout: 5000 });
  const optionTexts = (await typeMenu.locator('.n-base-select-option').allTextContents()).map(t => t.trim());
  h.check(
    '审核类型下拉四项按契约顺序与中文标签映射',
    optionTexts.length === 4 && [1, 2, 3, 4].every((t, idx) => optionTexts[idx] === TYPE_LABELS[t]),
    JSON.stringify(optionTexts)
  );
  await typeMenu.locator('.n-base-select-option').filter({ hasText: TYPE_LABELS[1] }).click();
  const type1Call = await waitForLastCall(c => queryOf(c).get('type') === '1');
  const type1Q = queryOf(type1Call);
  await sleep(300);
  const type1Rows = await page.locator(ROW).count();
  h.check(
    '选类型 1 重新查询：query type=1 且不带 from/to；命中 2 行（2026-12-07／2026-11-30）',
    type1Q.get('type') === '1' &&
      type1Q.get('from') === null &&
      type1Q.get('to') === null &&
      type1Rows === 2 &&
      ((await page.locator(ROW).nth(0).innerText()) ?? '').includes(TYPE_LABELS[1]) &&
      ((await page.locator(ROW).nth(0).locator('td').nth(0).innerText()) ?? '').trim() === '2026-12-07' &&
      ((await page.locator(ROW).nth(1).locator('td').nth(0).innerText()) ?? '').trim() === '2026-11-30',
    `query=${type1Call?.query}, rows=${type1Rows}`
  );

  // 清空类型：可清空＝不带 type
  await page.locator('.safety-type-select').hover();
  await page.locator('.safety-type-select .n-base-clear').click({ force: true });
  const clearedTypeCall = await waitForLastCall(c => queryOf(c).get('type') === null && queryOf(c).get('from') === null && queryOf(c).get('to') === null);
  await page.locator(ROW).first().waitFor({ timeout: 5000 });
  await sleep(300);
  h.check(
    '清空类型后重新查询：query 不带 type/from/to 且恢复 9 行',
    queryOf(clearedTypeCall).get('type') === null &&
      (await page.locator(ROW).count()) === 9,
    `query=${clearedTypeCall?.query}, rows=${await page.locator(ROW).count()}`
  );

  /* ================= 5. 时间窗：UTC Z ISO Instant 出站／半开区间过滤／空态／清空 ================= */
  const fromLocal = localInputForUtc(safetyRecordFixtures.WINDOW_FROM_UTC);
  const toLocal = localInputForUtc(safetyRecordFixtures.WINDOW_TO_UTC);
  await fillRange(page, fromLocal, toLocal);
  const windowCall = await waitForLastCall(
    c =>
      queryOf(c).get('from') === safetyRecordFixtures.WINDOW_FROM_UTC &&
      queryOf(c).get('to') === safetyRecordFixtures.WINDOW_TO_UTC
  );
  const windowQ = queryOf(windowCall);
  await sleep(300);
  const windowRows = await page.locator(ROW).count();
  h.check(
    '选时间窗重新查询：from/to 以 UTC Z ISO Instant 出站（type 不带，半开 [from,to) 命中 2026-12-07 一周 3 行）',
    windowQ.get('from') === safetyRecordFixtures.WINDOW_FROM_UTC &&
      windowQ.get('to') === safetyRecordFixtures.WINDOW_TO_UTC &&
      windowQ.get('type') === null &&
      (windowQ.get('from') ?? '').endsWith('Z') &&
      (windowQ.get('to') ?? '').endsWith('Z') &&
      windowRows === 3 &&
      ((await page.locator(ROW).nth(0).locator('td').nth(0).innerText()) ?? '').trim() === '2026-12-07' &&
      ((await page.locator(ROW).nth(2).locator('td').nth(0).innerText()) ?? '').trim() === '2026-12-07',
    `query=${windowCall?.query}, rows=${windowRows}`
  );

  // 2030 年窗口无数据 → 200 [] 空态
  await fillRange(page, localInputForUtc(safetyRecordFixtures.EMPTY_FROM_UTC), localInputForUtc(safetyRecordFixtures.EMPTY_TO_UTC));
  const emptyCall = await waitForLastCall(
    c =>
      queryOf(c).get('from') === safetyRecordFixtures.EMPTY_FROM_UTC &&
      queryOf(c).get('to') === safetyRecordFixtures.EMPTY_TO_UTC
  );
  await page.locator(`${CARD} .n-data-table-empty`).waitFor({ timeout: 8000 });
  const emptyText = (await page.locator(`${CARD} .n-data-table-empty`).innerText()) ?? '';
  h.check(
    '无数据 [] 显示空态（表格空态槽文案）',
    queryOf(emptyCall).get('from') === safetyRecordFixtures.EMPTY_FROM_UTC &&
      (await page.locator(ROW).count()) === 0 &&
      emptyText.trim().length > 0 &&
      emptyText.includes('暂无'),
    `empty=${emptyText}`
  );

  // 清空时间窗：不带 from/to 恢复全量
  await page.locator('.safety-range').hover();
  await page.locator('.safety-range .n-base-clear').click({ force: true });
  const clearedRangeCall = await waitForLastCall(c => queryOf(c).get('from') === null && queryOf(c).get('to') === null);
  await page.locator(ROW).first().waitFor({ timeout: 5000 });
  await sleep(300);
  h.check(
    '清空时间窗后重新查询：query 不带 from/to 且恢复 9 行',
    queryOf(clearedRangeCall).get('from') === null &&
      queryOf(clearedRangeCall).get('to') === null &&
      (await page.locator(ROW).count()) === 9,
    `query=${clearedRangeCall?.query}, rows=${await page.locator(ROW).count()}`
  );

  /* ================= 6. 错误透传：400 类型非法／404 绑定失败 toast 原文、单次请求无死循环 ================= */
  const before400 = safetyCalls().length;
  state.failNextSafetyRecordError = '400';
  await selectType(TYPE_LABELS[2]);
  const msg400 = await waitForMessage(page, msgs => msgs.some(m => m.includes(safetyRecordFixtures.SAFETY_RECORD_BAD_REQUEST_ERROR.message)));
  await sleep(500);
  h.check(
    '400 类型非法错误 toast 显示后端原文',
    Boolean(msg400) && safetyCalls().length === before400 + 1,
    `msg=${JSON.stringify(msg400)}, calls=${safetyCalls().length - before400}`
  );

  const before404 = safetyCalls().length;
  state.failNextSafetyRecordError = '404';
  await selectType(TYPE_LABELS[4]);
  const msg404 = await waitForMessage(page, msgs => msgs.some(m => m.includes(safetyRecordFixtures.SAFETY_RECORD_NOT_FOUND_ERROR.message)));
  await sleep(500);
  h.check(
    '404 参数绑定失败错误 toast 显示后端原文（无重试死循环）',
    Boolean(msg404) && safetyCalls().length === before404 + 1,
    `msg=${JSON.stringify(msg404)}, calls=${safetyCalls().length - before404}`
  );

  // 错误后再次正常筛选可恢复（选类型 3 → 2 行）
  await selectType(TYPE_LABELS[3]);
  const type3Call = await waitForLastCall(c => queryOf(c).get('type') === '3');
  await sleep(300);
  h.check(
    '错误后再次筛选正常恢复（type=3 → 2 行）',
    queryOf(type3Call).get('type') === '3' &&
      (await page.locator(ROW).count()) === 2 &&
      ((await page.locator(ROW).nth(0).innerText()) ?? '').includes(TYPE_LABELS[3]),
    `query=${type3Call?.query}, rows=${await page.locator(ROW).count()}`
  );

  /* ================= 7. 权限门控（缺 admin:aiplatform:safety-record:read：零请求＋403 无权提示） ================= */
  const noPermContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const noPermPage = await noPermContext.newPage();
  const noPermMock = await installAiplatformMocks(noPermPage, {
    order: orderFixtures,
    safetyRecord: safetyRecordFixtures,
    authOverride: {
      roleCodes: ['OPERATOR'],
      permissions: [{ code: 'admin:aiplatform:order:read', name: 'AI 平台 / 订单查看' }]
    }
  });
  await noPermPage.goto(`${BASE}/auth/login`);
  await noPermPage.getByPlaceholder('请输入用户名').fill('operator');
  await noPermPage.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await noPermPage.getByRole('button', { name: /确\s*认/ }).click();
  await noPermPage.waitForURL(/\/workbench/, { timeout: 15000 });
  await noPermPage.goto(PAGE_URL);
  await noPermPage.getByText(/admin:aiplatform:safety-record:read/).waitFor({ timeout: 10000 });
  await sleep(400);
  const noPermCalls = noPermMock.calls.filter(c => c.path === '/aiplatform/safety-records/weekly-counts');
  h.check(
    '无 safety-record:read 码：403 无权限回退且零 weekly-counts 请求',
    noPermCalls.length === 0 && (await noPermPage.locator('.n-result').count()) > 0,
    `calls=${JSON.stringify(noPermCalls.map(c => c.path))}`
  );
  await noPermContext.close();

  await browser.close();
  return h.summary('aiplatform-safety-record E2E');
}

main().catch(async err => {
  console.error(err);
  if (browser) await browser.close();
  process.exitCode = 1;
});
