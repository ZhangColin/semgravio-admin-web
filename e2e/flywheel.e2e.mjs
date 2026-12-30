/**
 * AI 平台飞轮三个数域 E2E（#116 验收）——headless Chrome（playwright-core 系统 channel，免下载浏览器）
 * + page.route 全量 mock（fixtures 派生自 /v3/api-docs，见 support/flywheel-fixtures.mjs）。
 *
 * 覆盖验收（#116，BFF #145 镜像 aiplatform #643／ADR-0058）：
 * - 菜单叶 320（V29 种子「飞轮三个数」）侧栏可见、路由 `/aiplatform/flywheel` 可达
 * - 上方 summary 有命中／无命中两组对比卡（项目数＋平均修改轮数＋平均没做对轮数），全量口径不随分页/改页大小变化
 * - 下方分页表行七件（projectId / projectName / modificationRounds / missedRounds / hitCount / latestHitAt / hasHit）
 * - 自定义分页对象（items/total/page/size＋summary），total 按 JSON string 处理，1-based 翻页与改页大小
 * - 行序服务端定死（项目 id 倒序），表格不开排序（零 sorter、全程零 sort 查询参数）
 * - 空数据返回零值（0 / 0.00）不报错；请求失败 400 原文透传 toast 且无重试死循环
 * - 权限码 `admin:aiplatform:knowledge:read` 门控（#135 飞轮统计并入知识观测读码）：无码不发请求且呈现无权提示
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/flywheel.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as flywheelFixtures from './support/flywheel-fixtures.mjs';

const BASE = 'http://localhost:3001';
const WITH_HIT_CARD = '.flywheel-summary-with-hit';
const WITHOUT_HIT_CARD = '.flywheel-summary-without-hit';

const h = createHarness();
let browser = null;

/** ISO UTC Instant → 本地时区 'YYYY-MM-DD HH:mm:ss'（镜像页侧 formatDateTime）。 */
const pad = n => String(n).padStart(2, '0');
function localFmt(text) {
  const d = new Date(text);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 校验两组 summary 对比卡呈现目标值（用于翻页/改页大小后确认全量口径不变）。 */
async function checkSummaryValues(page, expected) {
  const withHitCard = page.locator(WITH_HIT_CARD);
  const withoutHitCard = page.locator(WITHOUT_HIT_CARD);
  const withOk =
    (await withHitCard.getByText(expected.withCount, { exact: true }).count()) > 0 &&
    (await withHitCard.getByText(expected.withMod, { exact: true }).count()) > 0 &&
    (await withHitCard.getByText(expected.withMissed, { exact: true }).count()) > 0;
  const withoutOk =
    (await withoutHitCard.getByText(expected.withoutCount, { exact: true }).count()) > 0 &&
    (await withoutHitCard.getByText(expected.withoutMod, { exact: true }).count()) > 0 &&
    (await withoutHitCard.getByText(expected.withoutMissed, { exact: true }).count()) > 0;
  return withOk && withoutOk;
}

const FULL_SUMMARY_EXPECTED = {
  withCount: '10',
  withMod: '2.50',
  withMissed: '0.80',
  withoutCount: '15',
  withoutMod: '4.20',
  withoutMissed: '1.60'
};

async function main() {
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-flywheel E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, { order: orderFixtures, flywheel: flywheelFixtures });
  const statsCalls = () => calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/flywheel-stats');
  const queryOf = call => new URLSearchParams(call?.query ?? '');

  /* ================= 1. 登录 → 侧栏「飞轮三个数」菜单（V29 种子 320）→ 直达飞轮页 ================= */
  await page.goto(`${BASE}/auth/login`);
  await page.getByPlaceholder('请输入用户名').fill('admin');
  await page.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await page.getByRole('button', { name: /确\s*认/ }).click();
  await page.waitForURL(/\/workbench/, { timeout: 15000 });
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
  // #134 登录默认落 /workbench（AI 平台目录非当前路径默认折叠）——展开后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  // #135 二级目录分组：展开「内容与知识」目录后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('内容与知识', { exact: true }).first().click();
  await sleep(300);
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「飞轮三个数」叶子（V29 种子 320）', menuItemTexts.some(t => t.includes('飞轮三个数')));

  await page.goto(`${BASE}/aiplatform/flywheel`);
  await page.locator(WITH_HIT_CARD).waitFor({ timeout: 10000 });
  await page.locator('tbody tr').first().waitFor({ timeout: 10000 });
  h.check('落 /aiplatform/flywheel 且 summary 卡与表格渲染', page.url().includes('/aiplatform/flywheel'));

  const firstParams = queryOf(statsCalls()[0]);
  h.check('初始一次 flywheel-stats GET（page=1, size=10, 无 sort）',
    statsCalls().length === 1 &&
      firstParams.get('page') === '1' &&
      firstParams.get('size') === '10' &&
      firstParams.get('sort') === null,
    `actual=${JSON.stringify(statsCalls().map(c => c.query))}`);

  /* ================= 2. summary 全量两组对比卡 ＋ 表格七件 ＋ 不开排序 ================= */
  h.check('summary 首屏两组全量口径（有命中 10/2.50/0.80；无命中 15/4.20/1.60）',
    await checkSummaryValues(page, FULL_SUMMARY_EXPECTED));

  // 不开排序：表头零 sorter 控件
  h.check('表格不开排序（表头零 .n-data-table-sorter）', (await page.locator('.n-data-table-sorter').count()) === 0);

  // 总条数来自 JSON string total="25"
  const paginationText = (await page.locator('.n-pagination').textContent()) ?? '';
  h.check('total JSON string "25" 正确喂入分页器（共 25 条）', paginationText.includes('25'), paginationText);

  // 首屏 10 行且按 projectId 倒序原样呈现
  h.check('首屏 10 行（size=10）', (await page.locator('tbody tr').count()) === 10);

  // 行七件逐格校验：首行（有命中）、次行（无命中全零）、第三行（无命中非零修改轮）
  const row0Cells = await page.locator('tbody tr').nth(0).locator('td').allTextContents();
  h.check('首行七件逐格：projectId / 智慧园区一期 / 3 / 1 / 4 / latestHitAt / 有命中',
    row0Cells.length === 7 &&
      row0Cells[0].trim() === '7395120209080200025' &&
      row0Cells[1].trim() === '智慧园区一期' &&
      row0Cells[2].trim() === '3' &&
      row0Cells[3].trim() === '1' &&
      row0Cells[4].trim() === '4' &&
      row0Cells[5].trim() === localFmt('2026-11-20T08:30:00Z') &&
      row0Cells[6].trim() === '有命中',
    JSON.stringify(row0Cells));

  const row1Cells = await page.locator('tbody tr').nth(1).locator('td').allTextContents();
  h.check('次行七件逐格（无命中全零行）：projectId / 旧商城重构 / 0 / 0 / 0 / - / 无命中',
    row1Cells.length === 7 &&
      row1Cells[0].trim() === '7395120209080200024' &&
      row1Cells[1].trim() === '旧商城重构' &&
      row1Cells[2].trim() === '0' &&
      row1Cells[3].trim() === '0' &&
      row1Cells[4].trim() === '0' &&
      row1Cells[5].trim() === '-' &&
      row1Cells[6].trim() === '无命中',
    JSON.stringify(row1Cells));

  const row2Cells = await page.locator('tbody tr').nth(2).locator('td').allTextContents();
  h.check('第三行七件逐格（无命中但有修改轮）：projectId / 供应链排产助手 / 5 / 2 / 0 / - / 无命中',
    row2Cells.length === 7 &&
      row2Cells[0].trim() === '7395120209080200023' &&
      row2Cells[1].trim() === '供应链排产助手' &&
      row2Cells[2].trim() === '5' &&
      row2Cells[3].trim() === '2' &&
      row2Cells[4].trim() === '0' &&
      row2Cells[5].trim() === '-' &&
      row2Cells[6].trim() === '无命中',
    JSON.stringify(row2Cells));

  /* ================= 3. 翻页与改页大小：1-based 分页 ＋ summary 全量口径不变 ================= */
  // 翻至第 2 页（size=10 → items[10..19]）
  await page.locator('.n-pagination-item', { hasText: /^2$/ }).click();
  await page.locator('tbody').getByText('人事考勤核对表').waitFor({ timeout: 10000 });
  const p2Params = queryOf(statsCalls().at(-1));
  h.check('翻第 2 页发送 page=2&size=10（1-based，无 sort）',
    p2Params.get('page') === '2' && p2Params.get('size') === '10' && p2Params.get('sort') === null,
    statsCalls().at(-1)?.query);
  h.check('第 2 页呈现 10 行（首行 7395120209080200015 / 人事考勤核对表）',
    (await page.locator('tbody tr').count()) === 10 &&
      ((await page.locator('tbody tr').first().textContent()) ?? '').includes('7395120209080200015'));
  h.check('翻至第 2 页后 summary 全量口径不变', await checkSummaryValues(page, FULL_SUMMARY_EXPECTED));

  // 翻至第 3 页（size=10 → items[20..24]，仅 5 行）
  await page.locator('.n-pagination-item', { hasText: /^3$/ }).click();
  await page.locator('tbody').getByText('二页样本项目甲').waitFor({ timeout: 10000 });
  const p3Params = queryOf(statsCalls().at(-1));
  h.check('翻第 3 页发送 page=3&size=10 且呈现 5 行',
    p3Params.get('page') === '3' &&
      p3Params.get('size') === '10' &&
      (await page.locator('tbody tr').count()) === 5);
  h.check('翻至第 3 页后 summary 全量口径不变', await checkSummaryValues(page, FULL_SUMMARY_EXPECTED));

  // 改页大小为 20 条/页 → 自动归第 1 页并发送 page=1&size=20
  await page.locator('.n-pagination .n-base-selection').click();
  await page.locator('.n-base-select-option', { hasText: '20' }).first().click();
  await page.locator('tbody').getByText('智慧园区一期').waitFor({ timeout: 10000 });
  const size20Params = queryOf(statsCalls().at(-1));
  h.check('改页大小 20 发送 page=1&size=20 且呈现 20 行',
    size20Params.get('page') === '1' &&
      size20Params.get('size') === '20' &&
      (await page.locator('tbody tr').count()) === 20,
    `query=${statsCalls().at(-1)?.query}, rows=${await page.locator('tbody tr').count()}`);
  h.check('改页大小后 summary 全量口径不变', await checkSummaryValues(page, FULL_SUMMARY_EXPECTED));

  // 全程所有请求均不带 sort 参数
  h.check('全程零 sort 查询参数', statsCalls().every(c => queryOf(c).get('sort') === null));

  /* ================= 4. 空数据返回零值（不报错） ================= */
  state.emptyFlywheelStats = true;
  await page.getByRole('button', { name: /刷\s*新/ }).click();
  await page.locator('.n-data-table-empty').waitFor({ timeout: 10000 });
  const emptySummaryOk = await checkSummaryValues(page, {
    withCount: '0',
    withMod: '0.00',
    withMissed: '0.00',
    withoutCount: '0',
    withoutMod: '0.00',
    withoutMissed: '0.00'
  });
  h.check('空数据：summary 六件全零（0 / 0.00）且表呈空态不报错', emptySummaryOk);
  state.emptyFlywheelStats = false;

  /* ================= 5. 错误透传（400 框架信封 → toast 原文，无重试死循环） ================= */
  const countBeforeErr = statsCalls().length;
  state.failNextFlywheelStats = true;
  await page.getByRole('button', { name: /刷\s*新/ }).click();
  const errMsgs = await waitForMessage(page, msgs => msgs.some(m => m.includes('Parameter validation failed')));
  await sleep(400);
  h.check('400 错误透传 toast 原文「Parameter validation failed」', Boolean(errMsgs));
  h.check('失败后仅发 1 次请求（无重试死循环）', statsCalls().length === countBeforeErr + 1,
    `before=${countBeforeErr}, after=${statsCalls().length}`);

  /* ================= 6. 权限门控（缺 admin:aiplatform:knowledge:read：零请求＋无权提示；#135 并入） ================= */
  const noPermContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const noPermPage = await noPermContext.newPage();
  const noPermMock = await installAiplatformMocks(noPermPage, {
    order: orderFixtures,
    flywheel: flywheelFixtures,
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
  await noPermPage.goto(`${BASE}/aiplatform/flywheel`);
  await noPermPage.getByText(/admin:aiplatform:knowledge:read/).waitFor({ timeout: 10000 });
  await sleep(400);
  const noPermStatsCalls = noPermMock.calls.filter(c => c.path === '/aiplatform/flywheel-stats');
  h.check('无 knowledge:read 码（飞轮统计并入）：零 flywheel-stats 请求且呈现 403 无权提示',
    noPermStatsCalls.length === 0 && (await noPermPage.locator(WITH_HIT_CARD).count()) === 0,
    `calls=${noPermStatsCalls.length}`);
  await noPermContext.close();

  return h.summary('aiplatform-flywheel E2E');
}

main()
  .catch(err => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
  });
