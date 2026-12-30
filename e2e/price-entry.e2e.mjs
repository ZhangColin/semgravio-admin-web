/**
 * AI 平台单价表页 E2E（#62 验收；#107 时段带；#129 计费项改造；#136 两签合并：单价表／时段规则）
 * ——headless Chrome（playwright-core 系统 channel，免下载浏览器）+ page.route 全量 mock
 * （fixtures 派生自 /v3/api-docs，见 support/price-entry-fixtures.mjs、support/time-band-rule-fixtures.mjs）。
 *
 * #136 页签合并验收：单价表页两签（单价表／时段规则）、默认首签单价表；`?tab=list|time-band`
 * query 直达＋刷新保留＋切签写回 query＋切签加载对应数据；旧深链 `/aiplatform/time/band/rule`
 * 不重定向落 404；侧栏菜单树移除“时段规则”退役叶；写码门控 `price-entry:write`（无写码：改价／
 * 停用／开行／改窗钮不出现，读面照常）。
 *
 * 单价表域（#129 计费项改造＋既有覆盖）：清单计费项标签（billingItemName 直读，颜色按 billingItem
 * 1–7 映射、未知码默认色）＋计量单位＋单位数（mono）＋单价原串及「每 unitSize 计量单位」口径＋币种；
 * 旧 tokenKind/tokenKindName 在 fixtures／请求／UI 零残留；改价弹窗单位数可空输入（预填当前
 * unitSize，留空提交 null／整数提交数字，非正整数输入层拦截）＋回执两行呈现新计费项字段＋
 * 400 METER_019／020／022（业务码 3019／3020／3022）原文透传且弹窗保留可重试；provider·model 精确
 * 过滤、分页 1-based；原子改价（预填原串 + unitPrice string→number + effectiveFrom ISO Instant UTC
 * 带 Z + 回执 closed/opened 两行 + 成功后刷新入首行）；停用即时关行；失败透传 toast（409 METER_008）；
 * 时段带峰/谷 tag 直读＋null＝不区分时段＋峰/谷同键同起点共存＋新开行沿用被关行 band。
 *
 * 时段规则（#106 验收，作为时段规则页签验收）：清单渲染契约字段（现行+历史版本全量＝规则史全貌／
 * bandName·dayMaskName 随行直读／UTC 分钟窗口墙上形（1440＝24:00）／effectiveTo null＝当前行／
 * operator 两列）/ provider 精确过滤、分页 1-based / 开行（表单校验拦截跨午夜（v1 不支持，零请求）＋
 * 区间重叠 409 METER_008 自然裁决透传＋成功 POST body（band Integer/dayMask bitmask/UTC 分钟/
 * Instant UTC 带 Z）＋新版本全部行回执＋刷新入列）/ 原子改窗（预填＝被关版本全部窗口（provider
 * 回读 derive）＋整版本替换语义＋回执 closed/opened 双段（被关行保留原操作者）＋刷新后旧行关死
 * 操作者不被改写）/ 改窗关行时点 400 METER_014 自然裁决＋竞态 409 METER_016 透传 / 停用（无 body、
 * 关版本不接新行、行关死落痕）＋竞态 409 METER_016 透传。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/price-entry.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as priceEntryFixtures from './support/price-entry-fixtures.mjs';
import * as timeBandRuleFixtures from './support/time-band-rule-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ROW = '.n-data-table-tbody .n-data-table-tr';
/** 改价主目标：deepseek-v4-flash 输出（当前行，谷，billingItem 2，unitSize 1）。 */
const REPRICE_ID = '357701022659621666';
/** 网页搜索当前行（billingItem 7，unitSize 1000 每千次价——留空沿用靶）。 */
const WEB_SEARCH_ID = '357701020888000007';
/** 未知计费项码行（billingItem 9——颜色回退默认靶）。 */
const UNKNOWN_ITEM_ID = '357701020777000009';
/** 停用目标：qwen4-max 输出（当前行，CNY）。 */
const DEACTIVATE_ID = '357701019688000015';
/** 改价回执新开行 id（harness 固定产出：第 1 次 = OPENED_ID，第 2 次 = openedRowId(1)）。 */
const OPENED_ID = priceEntryFixtures.openedRowId(0);
const SECOND_OPENED_ID = priceEntryFixtures.openedRowId(1);
/** 改窗主目标：deepseek 现行版首行（峰 01:00–04:00，陈运营改窗痕＝被关行保留原操作者断言锚）。 */
const REWINDOW_ID = '357701040000000002';
/** 时段规则停用目标：qwen 现行版（谷 12:00–14:00 每天）。 */
const DEACTIVATE_RULE_ID = '357701040000000003';
/** anthropic 现行版首行（METER_014 自然裁决靶＋停用竞态靶）。 */
const ANTHROPIC_ID = '357701040000000005';

const h = createHarness();

/** 浏览器引用提升（main 的 finally 要收口关闭；不关闭会挂住 node 事件循环）。 */
let browser = null;

/** 取 calls 里最后一条单价清单请求（筛选/分页断言用）。 */
function lastListCall(calls) {
  return calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/price-entries').at(-1);
}

/** 取 calls 里最后一条时段规则清单请求（筛选/分页/改窗回读断言用）。 */
function lastTimeBandListCall(calls) {
  return calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/time-band-rules').at(-1);
}

/** ISO Instant（UTC 带 Z）→ 本地时区 'YYYY-MM-DD HH:mm:ss'（镜像页侧 formatDateTime 折算）。 */
const pad = n => String(n).padStart(2, '0');
function localFmt(instant) {
  const d = new Date(instant);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** NDatePicker datetime 键盘输入：fill 后 Tab 提交（Enter 不吃——成本域先例）。 */
async function fillDateTime(page, text) {
  const input = page.locator('.n-modal .n-date-picker input');
  await input.fill(text);
  await input.press('Tab');
  await sleep(200);
}

const UNIT_SIZE_PLACEHOLDER = '留空沿用被关行，正整数';

/** 当前激活页签文本（NTabs 激活态 class）。 */
async function activeTabText(page) {
  return ((await page.locator('.n-tabs-tab--active').first().textContent()) ?? '').trim();
}

/** 旧深链退役断言：不重定向、原地渲染 404（返回首页按钮在场、无侧栏／无列表）。 */
async function checkRetired404(page, path) {
  await page.goto(`${BASE}${path}`);
  await sleep(800);
  h.check(`旧深链 ${path} 不重定向（URL 仍停 ${path}）`, new URL(page.url()).pathname === path);
  h.check(
    `旧深链 ${path} 渲染 404 页（返回首页按钮在场、无侧栏／无列表）`,
    (await page.getByRole('button', { name: /返回首页/ }).count()) > 0 &&
      (await page.locator('#__GLOBAL_SIDER_MENU__').count()) === 0 &&
      (await page.locator(ROW).count()) === 0
  );
}

/** 窗口行内选时段带：点行内 NSelect → 点下拉项（值文本精确匹配；:visible 规避已关下拉残留 DOM）。 */
async function pickBand(page, row, bandText) {
  await row.locator('.n-select').click();
  await page.locator('.n-base-select-option:visible').filter({ hasText: new RegExp(`^${bandText}$`) }).click();
  await sleep(150);
}

/** 勾选星期（点 n-checkbox 根——label 随行切换）。 */
async function pickDays(row, dayTexts) {
  for (const day of dayTexts) {
    await row.locator('.n-checkbox', { hasText: day }).click();
  }
  await sleep(150);
}

async function main() {
  // ---- 前置：dev server 须在 :3001（CORS 只放行 3001，残留旧 server 会顺延 3002） ----
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-price-entry E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  // order fixtures 一并挂载（域间关联先例）；#134 起登录默认落 /workbench
  const { calls, state } = await installAiplatformMocks(page, {
    order: orderFixtures,
    priceEntry: priceEntryFixtures,
    timeBandRule: timeBandRuleFixtures
  });

  /* ================= 1. 登录 → 侧栏「单价表」菜单点亮（时段规则退役叶不在树） ================= */
  await page.goto(`${BASE}/auth/login`);
  await page.getByPlaceholder('请输入用户名').fill('admin');
  await page.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await page.getByRole('button', { name: /确\s*认/ }).click();
  await page.waitForURL(/\/workbench/, { timeout: 15000 });
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
  // #134 登录默认落 /workbench（AI 平台目录非当前路径默认折叠）——展开后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  // #135 二级目录分组：展开「资金与成本」目录后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('资金与成本', { exact: true }).first().click();
  await sleep(300);
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「单价表」叶子', menuItemTexts.some(t => t.includes('单价表')));
  h.check('侧栏不再有「时段规则」退役叶', menuItemTexts.every(t => !t.includes('时段规则')));

  /* ================= 2. #136 两签：默认首签／query 直达／刷新保留／切签加载／旧深链 404 ================= */
  // 菜单→路由跳转与 addRoute 时序竞态（#58 坑与定案）——直达 URL 规避
  await page.goto(`${BASE}/aiplatform/price/entry`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/price/entry 且默认首签单价表', new URL(page.url()).pathname === '/aiplatform/price/entry' && new URL(page.url()).searchParams.get('tab') === null);
  h.check('默认首签激活「单价表」页签', (await activeTabText(page)) === '单价表', await activeTabText(page));
  const outerTabs = (await page.locator('.n-tabs-tab').allTextContents()).map(t => t.trim());
  h.check('单价表页两签：单价表／时段规则', ['单价表', '时段规则'].every(label => outerTabs.includes(label)), JSON.stringify(outerTabs));
  await sleep(300);
  h.check(
    '默认首签加载单价清单（GET /price-entries），不触发时段规则读口',
    lastListCall(calls) !== undefined && calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/time-band-rules').length === 0
  );

  // 旧独立路由键退役：深链不重定向、原地 404
  await checkRetired404(page, '/aiplatform/time/band/rule');

  // 切签「时段规则」：URL 写回 ?tab=time-band ＋ 进入即加载时段规则清单
  await page.goto(`${BASE}/aiplatform/price/entry`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  const priceGetsBeforeSwitch = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/price-entries').length;
  await page.locator('.n-tabs-tab').filter({ hasText: '时段规则' }).first().click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(600);
  h.check('切签后 URL query 写回 tab=time-band', new URL(page.url()).searchParams.get('tab') === 'time-band', page.url());
  h.check('切签后激活「时段规则」页签', (await activeTabText(page)) === '时段规则', await activeTabText(page));
  const firstRuleCall = lastTimeBandListCall(calls);
  h.check(
    '切签加载时段规则清单（page=1&size=10）且不再拉单价清单',
    firstRuleCall?.query.includes('page=1') &&
      firstRuleCall?.query.includes('size=10') &&
      calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/price-entries').length === priceGetsBeforeSwitch,
    firstRuleCall?.query
  );

  // 刷新保留：?tab=time-band 直达，刷新后仍在时段规则页签并重新加载规则清单
  const ruleGetsBeforeReload = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/time-band-rules').length;
  await page.reload();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(600);
  h.check('刷新保留页签（URL tab=time-band 且激活「时段规则」）', new URL(page.url()).searchParams.get('tab') === 'time-band' && (await activeTabText(page)) === '时段规则');
  h.check('刷新后重新加载时段规则清单', calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/time-band-rules').length > ruleGetsBeforeReload);

  /* ================= 3. 时段规则页签：清单渲染契约字段（现行+历史全量＝规则史全貌） ================= */
  h.check('列表首屏渲染 10 行（size=10）', (await page.locator(ROW).count()) === 10);
  const listCall = lastTimeBandListCall(calls);
  h.check(
    '初始请求 page=1&size=10、无过滤参数（1-based 直传）',
    listCall?.query.includes('page=1') && listCall?.query.includes('size=10') && !listCall?.query.includes('provider'),
    listCall?.query
  );
  // 首行 = moonshot 预发布现行版（生效起点倒序）：全契约字段 + 种子操作者占位 + 两写操作
  const preleaseRow = page.locator(ROW).first();
  h.check('预发布首行：id/provider 渲染', (await preleaseRow.getByText('357701040000000006').count()) > 0 && (await preleaseRow.getByText('moonshot', { exact: true }).count()) > 0);
  h.check('预发布首行：bandName 直读（峰 tag）+ dayMaskName 压缩名（周六至周日）', (await preleaseRow.locator('.n-tag', { hasText: '峰' }).count()) > 0 && (await preleaseRow.getByText('周六至周日', { exact: true }).count()) > 0);
  h.check('预发布首行：UTC 分钟窗口墙上形（20:00–23:00）', (await preleaseRow.getByText('20:00–23:00', { exact: true }).count()) > 0);
  h.check('预发布首行：生效起点（本地折算）+「当前」tag（effectiveTo null 即当前行）', (await preleaseRow.getByText(localFmt('2027-01-01T00:00:00Z')).count()) > 0 && (await preleaseRow.locator('.n-tag', { hasText: '当前' }).count()) > 0);
  h.check('预发布首行：种子行操作者占位（-）', (await preleaseRow.getByText('-', { exact: true }).count()) > 0);
  h.check('预发布首行：改窗 + 停用两按钮', (await preleaseRow.getByRole('button', { name: /改\s*窗/ }).count()) > 0 && (await preleaseRow.getByRole('button', { name: /停\s*用/ }).count()) > 0);
  // 历史行（已关）：无写操作（METER_016 不可达不出现）+ 生效止点 + 种子操作者占位
  const historyRow = page.locator(ROW).filter({ hasText: '357701030000000003' });
  h.check('历史行：生效区间两列（本地折算）', (await historyRow.getByText(localFmt('2025-09-01T00:00:00Z')).count()) > 0 && (await historyRow.getByText(localFmt('2026-01-01T00:00:00Z')).count()) > 0);
  h.check('历史行：无改窗/停用按钮', (await historyRow.getByRole('button').count()) === 0);
  // qwen 历史行：endMinute 1440＝「24:00」终点形 + 陈运营操作者两列
  const qwenHistoryRow = page.locator(ROW).filter({ hasText: '357701030000000002' });
  h.check('历史行：24:00 终点形渲染（22:00–24:00）', (await qwenHistoryRow.getByText('22:00–24:00', { exact: true }).count()) > 0);
  h.check('历史行：operator 两列（陈运营 + id）', (await qwenHistoryRow.getByText('陈运营').count()) > 0 && (await qwenHistoryRow.getByText('3', { exact: true }).count()) > 0);
  // deepseek 现行版：陈运营改窗痕（原子改窗「被关行保留原操作者」断言锚）
  const deepseekCurrentRow = page.locator(ROW).filter({ hasText: REWINDOW_ID });
  h.check('现行版行：操作者两列（陈运营 + id）', (await deepseekCurrentRow.getByText('陈运营').count()) > 0 && (await deepseekCurrentRow.getByText('3', { exact: true }).count()) > 0);
  // qwen 现行版：每天压缩名（127→「每天」）
  h.check('现行版行：dayMaskName 压缩名（每天＝127）', (await page.locator(ROW).filter({ hasText: DEACTIVATE_RULE_ID }).getByText('每天', { exact: true }).count()) > 0);

  /* ================= 4. provider 过滤（精确等值）+ 重置 ================= */
  await page.getByPlaceholder('通道匹配键，如 deepseek').fill('deepseek');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  let q = new URLSearchParams(lastTimeBandListCall(calls)?.query ?? '');
  h.check('provider 过滤绑定 provider=deepseek', q.get('provider') === 'deepseek', lastTimeBandListCall(calls)?.query);
  h.check('provider 过滤命中 4 行（现行两窗口 + 历史两版）', (await page.locator(ROW).count()) === 4, `实际 ${await page.locator(ROW).count()} 行`);

  await page.getByPlaceholder('通道匹配键，如 deepseek').fill('glm');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastTimeBandListCall(calls)?.query ?? '');
  h.check('provider 过滤命中 2 行（glm 仅历史——开行成功靶：无现行版本）', q.get('provider') === 'glm' && (await page.locator(ROW).count()) === 2, `实际 ${await page.locator(ROW).count()} 行`);

  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastTimeBandListCall(calls)?.query ?? '');
  h.check('重置后请求不带过滤参数', q.get('provider') === null, lastTimeBandListCall(calls)?.query);

  /* ================= 5. 分页：翻第 2 页 → page=2（1-based） ================= */
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^2$/ }).click();
  await sleep(600);
  h.check('翻第 2 页请求 page=2（零 ±1）', lastTimeBandListCall(calls)?.query.includes('page=2'), lastTimeBandListCall(calls)?.query);
  h.check('第 2 页渲染 10 行（共 112 条——含 huge 通道 100 行靶）', (await page.locator(ROW).count()) === 10, `实际 ${await page.locator(ROW).count()} 行`);
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^1$/ }).click();
  await sleep(600);

  /* ================= 6. 开行表单校验：必填/跨午夜前端拦截（零请求） ================= */
  await page.getByRole('button', { name: /开\s*行/ }).click();
  const modal = page.locator('.n-modal');
  await modal.getByText('开行时段规则').first().waitFor({ timeout: 5000 });
  await modal.getByRole('button', { name: /确认开行/ }).click();
  await sleep(300);
  h.check('空表单拦截：provider 必填 + 窗口未齐内联提示', (await modal.getByText('请输入通道匹配键').count()) > 0 && (await modal.getByText('每个窗口须填齐').count()) > 0);
  h.check('空表单零 POST（前端拦截）', calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/time-band-rules').length === 0);
  // 跨午夜拦截（v1 不支持）：22:00–02:00 拆两行提示
  await modal.getByPlaceholder('通道匹配键，如 deepseek').fill('glm');
  let windowRow = modal.locator('.time-band-window-row').first();
  await pickBand(page, windowRow, '峰');
  await pickDays(windowRow, ['周一']);
  await windowRow.getByPlaceholder('起（UTC，含）').fill('22:00');
  await windowRow.getByPlaceholder('止（UTC，不含）').fill('02:00');
  await modal.getByRole('button', { name: /确认开行/ }).click();
  await sleep(300);
  h.check('跨午夜拦截：拆两行提示（22:00–24:00 ＋ 00:00–02:00）', (await modal.getByText('窗不跨午夜').count()) > 0);
  h.check('跨午夜零 POST（前端拦截）', calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/time-band-rules').length === 0);

  /* ================= 7. 开行自然 409：deepseek 已有现行版 → 区间重叠 METER_008 透传 ================= */
  await modal.getByPlaceholder('通道匹配键，如 deepseek').fill('deepseek');
  await windowRow.getByPlaceholder('起（UTC，含）').fill('01:00');
  await windowRow.getByPlaceholder('止（UTC，不含）').fill('02:00');
  await modal.getByRole('button', { name: /确认开行/ }).click();
  const overlapToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('METER_008')));
  h.check('开行区间重叠 toast 透传 provider message（METER_008）', Boolean(overlapToast), JSON.stringify(overlapToast));
  h.check('失败后弹窗保持表单态（可修正重试）', (await modal.getByText('开行时段规则').count()) > 0 && (await modal.getByText('开行回执').count()) === 0);

  /* ================= 8. 开行成功链：glm 首开（一单两窗口）＋ POST body + 回执 + 刷新 ================= */
  await modal.getByPlaceholder('通道匹配键，如 deepseek').fill('glm');
  // 窗口一：谷 周一至周五 09:00–11:00
  await pickBand(page, windowRow, '谷');
  await pickDays(windowRow, ['周二', '周三', '周四', '周五']);
  await windowRow.getByPlaceholder('起（UTC，含）').fill('09:00');
  await windowRow.getByPlaceholder('止（UTC，不含）').fill('11:00');
  // 窗口二：峰 周六至周日 19:00–21:00（添加窗口——一单 N 窗口＝一个版本）
  await modal.getByRole('button', { name: /添加窗口/ }).click();
  await sleep(200);
  const windowRow2 = modal.locator('.time-band-window-row').nth(1);
  await pickBand(page, windowRow2, '峰');
  await pickDays(windowRow2, ['周六', '周日']);
  await windowRow2.getByPlaceholder('起（UTC，含）').fill('19:00');
  await windowRow2.getByPlaceholder('止（UTC，不含）').fill('21:00');
  await fillDateTime(page, '2026-12-01 00:00:00');
  const openPostsBefore = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/time-band-rules').length;
  const listGetsBeforeOpen = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/time-band-rules').length;
  await modal.getByRole('button', { name: /确认开行/ }).click();

  // 请求侧断言：band Integer code / dayMask bitmask（勾选按位或）/ UTC 分钟 / effectiveFrom Instant UTC 带 Z
  const openCall = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/time-band-rules').at(-1);
  const body = openCall?.body ? JSON.parse(openCall.body) : null;
  const expectedFrom = `${new Date('2026-12-01T00:00:00').toISOString().slice(0, 19)}Z`;
  h.check('POST open 端点命中（一次成功请求）', calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/time-band-rules').length === openPostsBefore + 1);
  h.check('命令体 provider=glm', body?.provider === 'glm', openCall?.body);
  h.check(
    '一单 N 窗口＝一个版本（两窗口随行；band Integer/dayMask bitmask/UTC 分钟）',
    body?.windows?.length === 2 &&
      body.windows[0].band === 2 && body.windows[0].dayMask === 31 && body.windows[0].startMinute === 540 && body.windows[0].endMinute === 660 &&
      body.windows[1].band === 1 && body.windows[1].dayMask === 96 && body.windows[1].startMinute === 1140 && body.windows[1].endMinute === 1260,
    openCall?.body
  );
  h.check('effectiveFrom ISO-8601 Instant UTC 带 Z（本地折算）', body?.effectiveFrom === expectedFrom, `${body?.effectiveFrom} ≠ ${expectedFrom}`);

  // 回执视图：新版本全部行（库内事实——操作者落痕、敞口生效中）
  await modal.getByText('开行回执').first().waitFor({ timeout: 5000 });
  const receiptRows = modal.locator('.time-band-receipt-row');
  h.check('回执＝新版本全部行（两窗口行）', (await receiptRows.count()) === 2);
  h.check('回执行：谷 09:00–11:00 周一至周五 + 峰 19:00–21:00 周六至周日', (await modal.locator('.time-band-receipt-row', { hasText: '09:00–11:00' }).getByText('周一至周五', { exact: true }).count()) > 0 && (await modal.locator('.time-band-receipt-row', { hasText: '19:00–21:00' }).getByText('周六至周日', { exact: true }).count()) > 0);
  h.check('回执行：敞口生效中 tag + 操作者落痕（E2E Mock）', (await modal.locator('.n-tag', { hasText: '敞口生效中' }).count()) === 2 && (await modal.getByText('E2E Mock').count()) >= 2);
  const openedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('开行成功')));
  h.check('开行成功 toast', Boolean(openedToast));
  await sleep(600);
  h.check('开行后列表刷新', calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/time-band-rules').length > listGetsBeforeOpen);
  await modal.getByRole('button', { name: /完\s*成/ }).click();
  await sleep(600);

  // 刷新后清单：glm 过滤 → 4 行（历史两版 + 新开现行两窗口行入列）
  await page.getByPlaceholder('通道匹配键，如 deepseek').fill('glm');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  h.check('刷新后新开版本入列（glm 4 行＝历史 2 + 新开 2）', (await page.locator(ROW).count()) === 4, `实际 ${await page.locator(ROW).count()} 行`);
  const glmNewRow = page.locator(ROW).first();
  h.check('新开版本行：「当前」tag + 操作者落痕（E2E Mock）', (await glmNewRow.locator('.n-tag', { hasText: '当前' }).count()) > 0 && (await glmNewRow.getByText('E2E Mock').count()) > 0);
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);

  /* ================= 9. 原子改窗成功链：预填＝被关版本全部窗口 + 双段回执 + 刷新 ================= */
  const rewindowListGets = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/time-band-rules').length;
  await page.locator(ROW).filter({ hasText: REWINDOW_ID }).getByRole('button', { name: /改\s*窗/ }).click();
  const rewindowModal = page.locator('.n-modal');
  await rewindowModal.getByText('原子改窗').first().waitFor({ timeout: 5000 });
  await sleep(600);
  // 版本行集回读（provider 过滤重拉 derive——不依赖父页分页切片）
  const versionFetch = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/time-band-rules').at(-1);
  const vq = new URLSearchParams(versionFetch?.query ?? '');
  h.check('改窗打开即回读被关版本（provider=deepseek&size=100 derive）', vq.get('provider') === 'deepseek' && vq.get('size') === '100', versionFetch?.query);
  h.check('改窗回读增加清单 GET', calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/time-band-rules').length > rewindowListGets);
  h.check('目标对账（deepseek · 版本起点 2026-01-01 本地折算）', (await rewindowModal.getByText(`目标：deepseek · 版本起点 ${localFmt('2026-01-01T00:00:00Z')}`).count()) > 0);
  // 预填＝被关版本全部窗口（整版本替换底稿）：两窗口行（峰 01:00–04:00 / 峰 06:00–10:00，均周一至周五）
  const prefillRows = rewindowModal.locator('.time-band-window-row');
  h.check('预填＝被关版本全部窗口（两行）', (await prefillRows.count()) === 2);
  h.check('预填窗口一：峰 + 周一至周五勾五 + 01:00–04:00', (await prefillRows.first().getByText('峰', { exact: true }).count()) > 0 && (await prefillRows.first().locator('.n-checkbox--checked').count()) === 5 && (await prefillRows.first().getByPlaceholder('起（UTC，含）').inputValue()) === '01:00' && (await prefillRows.first().getByPlaceholder('止（UTC，不含）').inputValue()) === '04:00');
  h.check('预填窗口二：06:00–10:00', (await prefillRows.nth(1).getByPlaceholder('起（UTC，含）').inputValue()) === '06:00' && (await prefillRows.nth(1).getByPlaceholder('止（UTC，不含）').inputValue()) === '10:00');
  await fillDateTime(page, '2026-12-01 00:00:00');
  await rewindowModal.getByRole('button', { name: /确认改窗/ }).click();

  // 请求侧断言：整版本替换语义（预填全量随行）＋ Instant UTC 带 Z
  const rewindowCall = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/time-band-rules/${REWINDOW_ID}/rewindow`).at(-1);
  const rewindowBody = rewindowCall?.body ? JSON.parse(rewindowCall.body) : null;
  h.check('POST rewindow 端点命中', rewindowCall !== undefined);
  h.check(
    '新版本窗口清单＝预填整版本替换（两窗口原样随行）',
    rewindowBody?.windows?.length === 2 &&
      rewindowBody.windows[0].band === 1 && rewindowBody.windows[0].dayMask === 31 && rewindowBody.windows[0].startMinute === 60 && rewindowBody.windows[0].endMinute === 240 &&
      rewindowBody.windows[1].band === 1 && rewindowBody.windows[1].dayMask === 31 && rewindowBody.windows[1].startMinute === 360 && rewindowBody.windows[1].endMinute === 600,
    rewindowCall?.body
  );
  h.check('effectiveFrom ISO-8601 Instant UTC 带 Z', rewindowBody?.effectiveFrom === expectedFrom, `${rewindowBody?.effectiveFrom} ≠ ${expectedFrom}`);

  // 回执视图：closed/opened 双段（被关行保留原操作者＝陈运营；新开行落 E2E Mock 痕）
  await rewindowModal.getByText('改窗回执').first().waitFor({ timeout: 5000 });
  const closedBlock = rewindowModal.locator('.time-band-receipt-row').filter({ hasText: '已关行' });
  const openedBlock = rewindowModal.locator('.time-band-receipt-row').filter({ hasText: '新开行' });
  h.check('回执 closed/opened 双段呈现（各两窗口行）', (await closedBlock.count()) === 2 && (await openedBlock.count()) === 2);
  h.check('已关行：保留原操作者（陈运营）＋ 止点=新起点（本地折算）', (await closedBlock.getByText('陈运营').count()) === 2 && (await closedBlock.getByText(localFmt(expectedFrom)).count()) === 2);
  h.check('新开行：操作者落痕（E2E Mock ×2）+ 敞口生效中', (await openedBlock.getByText('E2E Mock').count()) === 2 && (await openedBlock.locator('.n-tag', { hasText: '敞口生效中' }).count()) === 2);
  const rewindowedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('改窗成功')));
  h.check('改窗成功 toast', Boolean(rewindowedToast));
  await rewindowModal.getByRole('button', { name: /完\s*成/ }).click();
  await sleep(600);

  // 刷新后清单：旧版本两行关死（止点=新起点、**操作者不被改写**＝仍陈运营、无写操作）；新版本两行入列
  await page.getByPlaceholder('通道匹配键，如 deepseek').fill('deepseek');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  h.check('改窗后 deepseek 6 行（旧版 4 + 新开 2）', (await page.locator(ROW).count()) === 6, `实际 ${await page.locator(ROW).count()} 行`);
  const closedRow = page.locator(ROW).filter({ hasText: REWINDOW_ID });
  h.check('被关行：effectiveTo=新起点（本地折算）', (await closedRow.getByText(localFmt(expectedFrom)).count()) > 0);
  h.check('被关行：操作者不被改写（仍陈运营）+ 无写操作', (await closedRow.getByText('陈运营').count()) > 0 && (await closedRow.getByRole('button').count()) === 0);
  const newVersionRow = page.locator(ROW).first();
  h.check('新开版本行入列首行：「当前」tag + 操作者落痕（E2E Mock）', (await newVersionRow.locator('.n-tag', { hasText: '当前' }).count()) > 0 && (await newVersionRow.getByText('E2E Mock').count()) > 0);
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);

  /* ================= 10. 改窗自然 400：新起点早于被关版本起点 → METER_014 透传 ================= */
  await page.locator(ROW).filter({ hasText: ANTHROPIC_ID }).getByRole('button', { name: /改\s*窗/ }).click();
  await rewindowModal.getByText('原子改窗').first().waitFor({ timeout: 5000 });
  await sleep(600);
  await fillDateTime(page, '2025-01-01 00:00:00');
  await rewindowModal.getByRole('button', { name: /确认改窗/ }).click();
  const meter014Toast = await waitForMessage(page, msgs => msgs.some(m => m.includes('METER_014')));
  h.check('改窗关行时点 toast 透传 provider message（METER_014）', Boolean(meter014Toast), JSON.stringify(meter014Toast));
  h.check('失败后弹窗保持表单态（可修正重试）', (await rewindowModal.getByText('原子改窗').count()) > 0 && (await rewindowModal.getByText('改窗回执').count()) === 0);
  await rewindowModal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  /* ================= 11. 改窗竞态 409：他端已改窗 → METER_016 透传 ================= */
  state.failNextTimeBandRewindow = true;
  await page.locator(ROW).filter({ hasText: DEACTIVATE_RULE_ID }).getByRole('button', { name: /改\s*窗/ }).click();
  await rewindowModal.getByText('原子改窗').first().waitFor({ timeout: 5000 });
  await sleep(600);
  await rewindowModal.getByRole('button', { name: /确认改窗/ }).click();
  const meter016Toast = await waitForMessage(page, msgs => msgs.some(m => m.includes('METER_016')));
  h.check('改窗竞态 toast 透传 provider message（METER_016）', Boolean(meter016Toast), JSON.stringify(meter016Toast));
  await rewindowModal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  /* ================= 12. 停用（即时生效）：无 body + 目标对账 + 行关死落痕 ================= */
  await page.locator(ROW).filter({ hasText: DEACTIVATE_RULE_ID }).getByRole('button', { name: /停\s*用/ }).click();
  const dialog = page.locator('.n-dialog');
  await dialog.getByText('停用时段规则').waitFor({ timeout: 5000 });
  h.check('停用确认框：目标对账（qwen · 版本起点 2026-02-01 本地折算）', (await dialog.getByText(`目标：qwen · 版本起点 ${localFmt('2026-02-01T00:00:00Z')}`).count()) > 0);
  h.check('停用确认框：关版本不接新行提示', (await dialog.getByText('无窗口命中').count()) > 0);
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const deactivatedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('时段规则已停用')));
  const deactivateCall = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/time-band-rules/${DEACTIVATE_RULE_ID}/deactivate`).at(-1);
  h.check('停用成功 toast + POST deactivate 端点（无 body）', Boolean(deactivatedToast) && deactivateCall !== undefined && !deactivateCall.body);
  await sleep(600);
  // 刷新后行关死：effectiveTo=停用时刻（本地折算）+ 操作者落痕 + 无写操作
  const deadRow = page.locator(ROW).filter({ hasText: DEACTIVATE_RULE_ID });
  h.check('停用后行关死：effectiveTo=即时时刻', (await deadRow.getByText(localFmt(timeBandRuleFixtures.DEACTIVATED_AT)).count()) > 0);
  h.check('停用后行关死：操作者落痕（E2E Mock）+ 无写操作', (await deadRow.getByText('E2E Mock').count()) > 0 && (await deadRow.getByRole('button').count()) === 0);

  /* ================= 13. 停用竞态 409：他端已停用 → METER_016 透传、行不变 ================= */
  state.failNextTimeBandDeactivate = true;
  await page.locator(ROW).filter({ hasText: ANTHROPIC_ID }).getByRole('button', { name: /停\s*用/ }).click();
  await dialog.getByText('停用时段规则').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const meter016Toast2 = await waitForMessage(page, msgs => msgs.some(m => m.includes('METER_016')));
  h.check('停用竞态 toast 透传 provider message（METER_016）', Boolean(meter016Toast2), JSON.stringify(meter016Toast2));
  await sleep(400);
  const anthropicRow = page.locator(ROW).filter({ hasText: ANTHROPIC_ID });
  h.check('竞态失败行不变（仍当前行：「当前」tag + 写操作仍在）', (await anthropicRow.locator('.n-tag', { hasText: '当前' }).count()) > 0 && (await anthropicRow.getByRole('button', { name: /改\s*窗/ }).count()) > 0);

  /* ================= 14. 改窗预填截断守卫：通道行数触 size=100 上界 → 阻断提交（缺窗即丢窗红线） ================= */
  await page.getByPlaceholder('通道匹配键，如 deepseek').fill('huge');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  h.check('huge 过滤命中（第 1 页 10 行）', (await page.locator(ROW).count()) === 10, `实际 ${await page.locator(ROW).count()} 行`);
  const hugeCurrentRow = page.locator(ROW).first();
  h.check('huge 现行版行在首行（最新起点，id …099）', (await hugeCurrentRow.getByText('3577010500000099').count()) > 0);
  const rewindowPostsBefore = calls.filter(c => c.method === 'POST' && c.path.includes('/rewindow')).length;
  await hugeCurrentRow.getByRole('button', { name: /改\s*窗/ }).click();
  await rewindowModal.getByText('原子改窗').first().waitFor({ timeout: 5000 });
  await sleep(600);
  h.check('截断守卫：缺窗即丢窗阻断提示（版本可能未取全）', (await rewindowModal.getByText('缺窗即丢窗').count()) > 0);
  h.check('截断守卫：零 rewindow POST（阻断提交）', calls.filter(c => c.method === 'POST' && c.path.includes('/rewindow')).length === rewindowPostsBefore);
  await rewindowModal.getByRole('button', { name: /完\s*成/ }).click();
  await sleep(400);
  h.check('守卫面关闭后回清单', (await rewindowModal.getByText('原子改窗').count()) === 0);

  /* ================= 15. 切回「单价表」页签：URL 写回 tab=list ＋ 单价表清单重新加载 ================= */
  await page.locator('.n-tabs-tab').filter({ hasText: '单价表' }).first().click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(600);
  h.check('切回单价表：URL query tab=list 且激活「单价表」页签', new URL(page.url()).searchParams.get('tab') === 'list' && (await activeTabText(page)) === '单价表');

  /* ================= 16. 单价表：清单渲染契约字段（#129 计费项四件 + 颜色映射 + 零旧字段） ================= */
  h.check('列表首屏渲染 10 行（size=10）', (await page.locator(ROW).count()) === 10);
  const priceListCall = lastListCall(calls);
  h.check(
    '初始请求 page=1&size=10、无过滤参数（1-based 直传）',
    priceListCall?.query.includes('page=1') && priceListCall?.query.includes('size=10') && !priceListCall?.query.includes('provider') && !priceListCall?.query.includes('model'),
    priceListCall?.query
  );
  const headerTexts = await page.locator('.n-data-table-th').allTextContents();
  h.check(
    '列头：计费项／计量单位／单位数在场，旧「档位」列离场',
    headerTexts.some(t => t.includes('计费项')) &&
      headerTexts.some(t => t.includes('计量单位')) &&
      headerTexts.some(t => t.includes('单位数')) &&
      !headerTexts.some(t => t.includes('档位')),
    headerTexts.join(' | ')
  );

  // 首行 = 已关历史行（生效起点倒序）：全契约字段 + 陈运营操作者两列 + 无写操作
  const priceHistoryRow = page.locator(ROW).first();
  h.check('历史行：id/provider/model 渲染', (await priceHistoryRow.getByText('357701031200000101').count()) > 0 && (await priceHistoryRow.getByText('deepseek', { exact: true }).count()) > 0 && (await priceHistoryRow.getByText('deepseek-v4-flash').count()) > 0);
  h.check(
    '历史行：billingItemName 直读（输入（缓存未命中））+ 计量单位 + 单位数（mono）+ 单价原串 + 币种 + 每 N 单位口径',
    (await priceHistoryRow.getByText('输入（缓存未命中）', { exact: true }).count()) > 0 &&
      (await priceHistoryRow.getByText('token', { exact: true }).count()) > 0 &&
      (await priceHistoryRow.getByText('1', { exact: true }).evaluate(el => el.classList.contains('font-mono')).catch(() => false)) &&
      (await priceHistoryRow.getByText('0.00000050', { exact: true }).count()) > 0 &&
      (await priceHistoryRow.getByText('USD', { exact: true }).count()) > 0 &&
      (await priceHistoryRow.getByText('每 1 token', { exact: true }).count()) > 0,
    await priceHistoryRow.innerText()
  );
  h.check(
    '历史行：生效区间两列（本地折算）',
    (await priceHistoryRow.getByText(localFmt('2026-06-01T16:00:00Z')).count()) > 0 && (await priceHistoryRow.getByText(localFmt('2026-09-01T16:00:00Z')).count()) > 0
  );
  h.check('历史行：operator 两列（陈运营 + id）', (await priceHistoryRow.getByText('陈运营').count()) > 0 && (await priceHistoryRow.getByText('3', { exact: true }).count()) > 0);
  h.check('历史行：无改价/停用（METER_007 不可达不出现）', (await priceHistoryRow.getByRole('button').count()) === 0);
  // 当前行：「当前」tag + 种子行操作者 '-' + 两写按钮
  const currentRow = page.locator(ROW).filter({ hasText: REPRICE_ID });
  h.check('当前行：effectiveTo 列「当前」tag', (await currentRow.locator('.n-tag', { hasText: '当前' }).count()) > 0);
  h.check('当前行：种子行操作者占位（-）', (await currentRow.getByText('-', { exact: true }).count()) > 0);
  h.check('当前行：改价 + 停用两按钮', (await currentRow.getByRole('button', { name: /改\s*价/ }).count()) > 0 && (await currentRow.getByRole('button', { name: /停\s*用/ }).count()) > 0);
  // 微小价位原串渲染（勿经 Number() 往返落科学计数法形）
  const tinyRow = page.locator(ROW).filter({ hasText: '357701022362578014' });
  h.check('微小价位原串渲染（0.000000014）', (await tinyRow.getByText('0.000000014', { exact: true }).count()) > 0);
  h.check('计费项名直读（输入（缓存命中））', (await page.locator(ROW).getByText('输入（缓存命中）', { exact: true }).count()) > 0);
  // 旧 tokenKind 词表零残留（旧名「缓存读」「推理」不再出现）
  const tbodyText = await page.locator('.n-data-table-tbody').innerText();
  h.check('清单 UI 零旧 tokenKind 档位名（缓存读／推理）', !tbodyText.includes('缓存读') && !tbodyText.includes('推理'));

  // 16b. #129 按张行（billingItem 6）：billingItemName 直读 + meteringUnit 张 + unitSize 1 mono +
  // 单价原串 + 每 N 单位口径 + 灰阶 default/未知码回退 + 既有两操作复用
  const perImageRow = page.locator(ROW).filter({ hasText: '357701020922000218' });
  h.check(
    '按张行：billingItemName 直读（按张）+ 计量单位（张）+ 单位数（mono）+ 单价原串（0.0400）+ 每 1 张 + 币种',
    (await perImageRow.getByText('按张', { exact: true }).count()) > 0 &&
      (await perImageRow.getByText('张', { exact: true }).count()) > 0 &&
      (await perImageRow.getByText('1', { exact: true }).evaluate(el => el.classList.contains('font-mono')).catch(() => false)) &&
      (await perImageRow.getByText('0.0400', { exact: true }).count()) > 0 &&
      (await perImageRow.getByText('每 1 张', { exact: true }).count()) > 0 &&
      (await perImageRow.getByText('USD', { exact: true }).count()) > 0,
    await perImageRow.innerText()
  );
  const tagBg = loc => loc.evaluate(el => getComputedStyle(el).backgroundColor);
  const rowBy = id => page.locator(ROW).filter({ hasText: id });
  const perImageBg = await tagBg(perImageRow.locator('.n-tag', { hasText: '按张' }).first());
  const inputBg = await tagBg(rowBy('357701022055576431').locator('.n-tag', { hasText: '输入（缓存未命中）' }).first());
  const outputBg = await tagBg(rowBy(REPRICE_ID).locator('.n-tag', { hasText: '输出' }).first());
  const cacheReadBg = await tagBg(rowBy('357701022362578014').locator('.n-tag', { hasText: '输入（缓存命中）' }).first());
  h.check(
    '按张行（billingItem 6）：灰阶自成一档（bg ≠ 输入（缓存未命中）/输入（缓存命中））',
    perImageBg !== inputBg && perImageBg !== cacheReadBg,
    `${perImageBg} vs ${inputBg} / ${cacheReadBg}`
  );
  h.check(
    '计费项 1–3 档色不回归（输入=输出（info 跟主色）≠ 缓存命中）',
    inputBg === outputBg && inputBg !== cacheReadBg,
    `${inputBg} / ${outputBg} / ${cacheReadBg}`
  );
  h.check(
    '按张行：改价/停用两操作复用（当前行，端点形状零改）',
    (await perImageRow.getByRole('button', { name: /改\s*价/ }).count()) > 0 && (await perImageRow.getByRole('button', { name: /停\s*用/ }).count()) > 0
  );

  // #129 网页搜索行（billingItem 7）：按千次录价——meteringUnit 次 + unitSize 1000 mono + 每 1000 次口径
  const webSearchRow = rowBy(WEB_SEARCH_ID);
  h.check(
    '网页搜索行（billingItem 7）：计费项名 + 计量单位（次）+ 单位数（1000 mono）+ 单价 5 + 每 1000 次 + CNY',
    (await webSearchRow.getByText('网页搜索', { exact: true }).count()) > 0 &&
      (await webSearchRow.getByText('次', { exact: true }).count()) > 0 &&
      (await webSearchRow.getByText('1000', { exact: true }).evaluate(el => el.classList.contains('font-mono')).catch(() => false)) &&
      (await webSearchRow.getByText('5', { exact: true }).count()) > 0 &&
      (await webSearchRow.getByText('每 1000 次', { exact: true }).count()) > 0 &&
      (await webSearchRow.getByText('CNY', { exact: true }).count()) > 0,
    await webSearchRow.innerText()
  );
  const webSearchBg = await tagBg(webSearchRow.locator('.n-tag', { hasText: '网页搜索' }).first());
  h.check(
    '计费项 7 映射生效（网页搜索 tag 走 info 色＝输入同色，非灰阶 default）',
    webSearchBg === inputBg && webSearchBg !== perImageBg,
    `${webSearchBg} vs ${inputBg} / ${perImageBg}`
  );

  // #129 未知计费项码（9）：billingItemName 照直读，颜色回退默认色（＝按张 default 同色）
  const unknownRow = rowBy(UNKNOWN_ITEM_ID);
  const unknownBg = await tagBg(unknownRow.locator('.n-tag', { hasText: '安全审核' }).first());
  h.check(
    '未知计费项码（9）：billingItemName 直读 + 标签色回退默认色（≡ default 灰）',
    (await unknownRow.getByText('安全审核', { exact: true }).count()) > 0 && unknownBg === perImageBg && unknownBg !== inputBg,
    `${unknownBg} vs ${perImageBg} / ${inputBg}`
  );

  // 16c. #107 时段带维度：峰/谷 tag 直读（bandName 随行）＋ null＝不区分时段（存量行/按张/按次行常态）
  const peakRow = rowBy('357701022055576431');
  const valleyRow = rowBy(REPRICE_ID);
  h.check('带列：峰 tag 直读（flash 输入）', (await peakRow.locator('.n-tag', { hasText: '峰' }).count()) > 0);
  h.check('带列：谷 tag 直读（flash 输出）', (await valleyRow.locator('.n-tag', { hasText: '谷' }).count()) > 0);
  h.check(
    '带列：存量行呈现「不区分时段」文本（非「未配置」）',
    (await rowBy('357701021408671199').getByText('不区分时段', { exact: true }).count()) > 0 &&
      (await perImageRow.getByText('不区分时段', { exact: true }).count()) > 0 &&
      (await webSearchRow.getByText('不区分时段', { exact: true }).count()) > 0
  );
  h.check('带列：历史行随行呈现（陈运营改价痕＝峰）', (await priceHistoryRow.locator('.n-tag', { hasText: '峰' }).count()) > 0);
  // 峰/谷同键同起点共存：pro 输入两行同起点、分带峰/谷（METER_008 只拒同键同带同起点——不同带不误拒）
  const proPeak = rowBy('357701021099000321');
  const proValley = rowBy('357701021726783651');
  h.check(
    '峰/谷同键同起点共存：pro 输入两行同起点（本地折算）＋分带峰/谷',
    (await proPeak.getByText(localFmt('2026-01-01T16:00:00Z')).count()) > 0 &&
      (await proValley.getByText(localFmt('2026-01-01T16:00:00Z')).count()) > 0 &&
      (await proPeak.locator('.n-tag', { hasText: '峰' }).count()) > 0 &&
      (await proValley.locator('.n-tag', { hasText: '谷' }).count()) > 0
  );
  // 带 tag 色分化（峰 warning 警示 / 谷 success 低价——#106 时段规则同映射）
  const peakBg = await tagBg(peakRow.locator('.n-tag', { hasText: '峰' }).first());
  const valleyBg = await tagBg(valleyRow.locator('.n-tag', { hasText: '谷' }).first());
  h.check('带 tag 色分化（峰 ≠ 谷，同 #106 映射）', peakBg !== valleyBg, `${peakBg} vs ${valleyBg}`);

  // #129 fixtures 零旧字段
  h.check(
    'fixtures 全行带计费项四件、零旧 tokenKind/tokenKindName',
    priceEntryFixtures.PRICE_ENTRY_ROWS.every(
      r =>
        'billingItem' in r &&
        'billingItemName' in r &&
        'meteringUnit' in r &&
        'unitSize' in r &&
        !('tokenKind' in r) &&
        !('tokenKindName' in r)
    )
  );

  /* ================= 17. provider/model 过滤（精确等值）+ 重置 ================= */
  await page.getByPlaceholder('精确匹配，如 deepseek', { exact: true }).fill('anthropic');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  let pq = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('provider 过滤绑定 provider=anthropic', pq.get('provider') === 'anthropic' && pq.get('model') === null, lastListCall(calls)?.query);
  h.check('provider 过滤命中 3 行（claude-sonnet-5 三档）', (await page.locator(ROW).count()) === 3, `实际 ${await page.locator(ROW).count()} 行`);

  await page.getByPlaceholder('精确匹配，如 deepseek', { exact: true }).fill('deepseek');
  await page.getByPlaceholder('精确匹配，如 deepseek-v4-flash').fill('deepseek-v4-flash');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  pq = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('组合过滤绑定 provider=deepseek&model=deepseek-v4-flash', pq.get('provider') === 'deepseek' && pq.get('model') === 'deepseek-v4-flash', lastListCall(calls)?.query);
  h.check('组合过滤命中 4 行（三档现行 + 输入历史行）', (await page.locator(ROW).count()) === 4, `实际 ${await page.locator(ROW).count()} 行`);

  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  pq = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('重置后请求不带过滤参数', pq.get('provider') === null && pq.get('model') === null, lastListCall(calls)?.query);

  /* ================= 18. 分页：翻第 2 页 → page=2（1-based）+ CNY 行 ================= */
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^2$/ }).click();
  await sleep(600);
  h.check('翻第 2 页请求 page=2（零 ±1）', lastListCall(calls)?.query.includes('page=2'), lastListCall(calls)?.query);
  h.check('第 2 页渲染 5 行（共 15 条）', (await page.locator(ROW).count()) === 5, `实际 ${await page.locator(ROW).count()}`);
  const qwenRow = page.locator(ROW).filter({ hasText: DEACTIVATE_ID });
  h.check(
    'CNY 行渲染（0.000012 + CNY + 计费项四件，第 2 页）',
    (await qwenRow.getByText('0.000012', { exact: true }).count()) > 0 &&
      (await qwenRow.getByText('CNY', { exact: true }).count()) > 0 &&
      (await qwenRow.getByText('输出', { exact: true }).count()) > 0 &&
      (await qwenRow.getByText('token', { exact: true }).count()) > 0
  );
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^1$/ }).click();
  await sleep(600);

  /* ================= 19. 改价失败链：输入层拦截 + 409 METER_008 + 400 METER_019/020/022 透传 ================= */
  await page.locator(ROW).filter({ hasText: REPRICE_ID }).getByRole('button', { name: /改\s*价/ }).click();
  const priceModal = page.locator('.n-modal');
  await priceModal.getByText('原子改价').first().waitFor({ timeout: 5000 });
  // 预填：unitPrice 响应原串直灌（REQ-20——string 原样，勿转 number 落形变）+ currency + unitSize 当前值
  const prefillPrice = await priceModal.getByPlaceholder('明文小数，如 0.00000132').inputValue();
  const prefillCurrency = await priceModal.getByPlaceholder('币种（ISO 4217）').inputValue();
  const prefillUnitSize = await priceModal.getByPlaceholder(UNIT_SIZE_PLACEHOLDER).inputValue();
  h.check('预填 unitPrice 响应原串（0.00000132）', prefillPrice === '0.00000132', prefillPrice);
  h.check('预填 currency（USD）', prefillCurrency === 'USD', prefillCurrency);
  h.check('预填 unitSize 当前值（1）', prefillUnitSize === '1', prefillUnitSize);
  // #107：目标对账行含时段带（谷）；表单不露出带编辑（命令体不含 band——带由 provider 沿用被关行）
  h.check('改价目标对账行含计费项名＋时段带（…· 输出 · 谷）', (await priceModal.getByText('deepseek / deepseek-v4-flash · 输出 · 谷').count()) > 0);
  h.check('改价表单不露出带编辑（时段带无表单项）', (await priceModal.locator('.n-form-item', { hasText: '时段带' }).count()) === 0);
  h.check('改价单价标签明确「每单位数个计量单位」口径', (await priceModal.locator('.n-form-item-label', { hasText: '单价（每单位数个计量单位）' }).count()) > 0);

  // 非正整数在输入层拦截（确认钮禁用、零请求）
  const confirmBtn = () => priceModal.getByRole('button', { name: /确认改价/ });
  const isConfirmDisabled = async () => (await confirmBtn().isDisabled()) || (await confirmBtn().evaluate(el => el.classList.contains('n-button--disabled')));
  const repriceAttemptsBefore = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/price-entries/${REPRICE_ID}/reprice`).length;
  for (const bad of ['0', '-5', '1.5', 'abc']) {
    await priceModal.getByPlaceholder(UNIT_SIZE_PLACEHOLDER).fill(bad);
    await sleep(120);
    h.check(`单位数非正整数输入层拦截（"${bad}" → 确认钮禁用）`, await isConfirmDisabled());
  }
  const attemptsAfterInvalid = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/price-entries/${REPRICE_ID}/reprice`).length;
  h.check('单位数非法输入零请求', attemptsAfterInvalid === repriceAttemptsBefore, `${repriceAttemptsBefore} → ${attemptsAfterInvalid}`);
  await priceModal.getByPlaceholder(UNIT_SIZE_PLACEHOLDER).fill('1000');
  await sleep(120);
  h.check('单位数改回正整数（1000）确认钮恢复可用', !(await isConfirmDisabled()));
  await priceModal.getByPlaceholder('明文小数，如 0.00000132').fill('0.0000025');
  await fillDateTime(page, '2026-10-01 00:00:00');

  // 409 METER_008 透传
  state.failNextReprice = true;
  await confirmBtn().click();
  const failToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('METER_008')));
  h.check('改价失败 toast 透传 provider message（METER_008）', Boolean(failToast), JSON.stringify(failToast));
  h.check('失败后弹窗保持表单态（可修正重试）', (await priceModal.getByText('原子改价').count()) > 0 && (await priceModal.getByText('改价回执').count()) === 0);

  // 400 METER_019 / 020 / 022（业务码 3019 / 3020 / 3022）逐码透传原文 + 弹窗保留可重试
  const meterErrors = [
    ['METER_019', 3019, '单价计量单位数（每 N 个单位）必须为正整数'],
    ['METER_020', 3020, '思考与安全审核 token 只记参考数，不单独定价'],
    ['METER_022', 3022, '按次/按张计费项不分时段，单价行时段带须为空']
  ];
  for (const [code, bizCode, message] of meterErrors) {
    state.failNextRepriceError = code;
    await confirmBtn().click();
    const toast = await waitForMessage(page, msgs => msgs.some(m => m.includes(message)));
    h.check(`400 ${code}（业务码 ${bizCode}）toast 原文透传`, Boolean(toast), JSON.stringify(toast));
    h.check(`${code} 失败后弹窗保留表单态（可重试）`, (await priceModal.getByText('原子改价').count()) > 0 && (await priceModal.getByText('改价回执').count()) === 0);
    await sleep(300);
  }
  const failedRepriceCalls = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/price-entries/${REPRICE_ID}/reprice`);
  h.check(
    '失败链 4 次改价请求体均携带 unitSize 正整数（number 1000）',
    failedRepriceCalls.length === repriceAttemptsBefore + 4 && failedRepriceCalls.every(c => JSON.parse(c.body ?? '{}').unitSize === 1000),
    JSON.stringify(failedRepriceCalls.map(c => c.body))
  );
  await priceModal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  /* ================= 20. 原子改价成功链（显式单位数）：回执新形状两行 + 刷新 ================= */
  const repriceCallsBefore = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/price-entries/${REPRICE_ID}/reprice`).length;
  const listGetsBefore = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/price-entries').length;
  await page.locator(ROW).filter({ hasText: REPRICE_ID }).getByRole('button', { name: /改\s*价/ }).click();
  await priceModal.getByText('原子改价').first().waitFor({ timeout: 5000 });
  await priceModal.getByPlaceholder('明文小数，如 0.00000132').fill('0.0000025');
  await priceModal.getByPlaceholder(UNIT_SIZE_PLACEHOLDER).fill('1000');
  await fillDateTime(page, '2026-10-01 00:00:00');
  await confirmBtn().click();

  // 请求侧断言：unitPrice JSON number、unitSize JSON number 1000、effectiveFrom 本地→UTC Instant 带 Z
  const repriceCall = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/price-entries/${REPRICE_ID}/reprice`).at(-1);
  const priceBody = repriceCall?.body ? JSON.parse(repriceCall.body) : null;
  const expectedFromPrice = `${new Date('2026-10-01T00:00:00').toISOString().slice(0, 19)}Z`;
  h.check('POST reprice 端点命中（一次成功请求）', repriceCall !== undefined && calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/price-entries/${REPRICE_ID}/reprice`).length === repriceCallsBefore + 1);
  h.check('unitPrice 提交为 JSON number（string→number 预填转类型）', typeof priceBody?.unitPrice === 'number' && priceBody?.unitPrice === 0.0000025, repriceCall?.body);
  h.check('unitSize 提交为显式正整数 JSON number（1000）', typeof priceBody?.unitSize === 'number' && priceBody?.unitSize === 1000, repriceCall?.body);
  h.check('effectiveFrom ISO-8601 Instant UTC 带 Z（本地折算）', priceBody?.effectiveFrom === expectedFromPrice, `${priceBody?.effectiveFrom} ≠ ${expectedFromPrice}`);
  h.check('currency 随命令体透传', priceBody?.currency === 'USD');
  h.check(
    '改价命令体零旧字段（tokenKind/band/billingItem 不随改价漂移）',
    !('tokenKind' in (priceBody ?? {})) && !('tokenKindName' in (priceBody ?? {})) && !('band' in (priceBody ?? {})) && !('billingItem' in (priceBody ?? {})),
    repriceCall?.body
  );

  // 回执视图：closed/opened 两行呈现（同事务库内事实）——#129 含新计费项字段
  await priceModal.getByText('改价回执').first().waitFor({ timeout: 5000 });
  const closedPriceBlock = priceModal.locator('.mb-8px').filter({ hasText: '已关行' });
  const openedPriceBlock = priceModal.locator('.mb-8px').filter({ hasText: '新开行' });
  h.check('回执 closed/opened 两行呈现', (await closedPriceBlock.count()) === 1 && (await openedPriceBlock.count()) === 1);
  h.check(
    '已关行：新计费项字段（输出/token/每 1 token）+ 原价 + 止点=新起点（本地折算）',
    (await closedPriceBlock.getByText('deepseek / deepseek-v4-flash · 输出 · 谷').count()) > 0 &&
      (await closedPriceBlock.getByText('0.00000132 USD').count()) > 0 &&
      (await closedPriceBlock.getByText('每 1 token').count()) > 0 &&
      (await closedPriceBlock.getByText(localFmt(expectedFromPrice)).count()) > 0,
    await closedPriceBlock.innerText()
  );
  // #107：回执两行带随行呈现（目标行＝谷；命令体不含 band——provider 沿用被关行，harness 照抄）
  h.check('回执 closed/opened 两行带随行（…· 谷）', (await closedPriceBlock.getByText('输出 · 谷').count()) > 0 && (await openedPriceBlock.getByText('输出 · 谷').count()) > 0);
  h.check(
    '新开行：新计费项字段（输出/token/每 1000 token）+ 新价 + 敞口生效中 + 操作者落痕',
    (await openedPriceBlock.getByText('deepseek / deepseek-v4-flash · 输出 · 谷').count()) > 0 &&
      (await openedPriceBlock.getByText('0.0000025 USD').count()) > 0 &&
      (await openedPriceBlock.getByText('每 1000 token').count()) > 0 &&
      (await openedPriceBlock.getByText('敞口生效中').count()) > 0 &&
      (await openedPriceBlock.getByText('E2E Mock').count()) > 0,
    await openedPriceBlock.innerText()
  );
  const repricedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('改价成功')));
  h.check('改价成功 toast', Boolean(repricedToast));
  await sleep(600);
  h.check('改价后列表刷新', calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/price-entries').length > listGetsBefore);
  await priceModal.getByRole('button', { name: /完\s*成/ }).click();
  await sleep(600);

  // 刷新后清单：新行入首行（当前行 + 操作者 + unitSize 1000）+ 原行关死（止点=新起点、无写操作）
  const newRow = page.locator(ROW).first();
  h.check(
    '刷新后新开行入清单首行（id + 当前 tag + 输出 + token + 1000 mono + 0.0000025 + 每 1000 token + 操作者）',
    (await newRow.getByText(OPENED_ID).count()) > 0 &&
      (await newRow.locator('.n-tag', { hasText: '当前' }).count()) > 0 &&
      (await newRow.getByText('输出', { exact: true }).count()) > 0 &&
      (await newRow.getByText('token', { exact: true }).count()) > 0 &&
      (await newRow.getByText('1000', { exact: true }).evaluate(el => el.classList.contains('font-mono')).catch(() => false)) &&
      (await newRow.getByText('0.0000025', { exact: true }).count()) > 0 &&
      (await newRow.getByText('每 1000 token', { exact: true }).count()) > 0 &&
      (await newRow.getByText('E2E Mock').count()) > 0,
    await newRow.innerText()
  );
  h.check('新开行沿用被关行 band（谷 tag 呈现——带不可漂移）', (await newRow.locator('.n-tag', { hasText: '谷' }).count()) > 0);
  const closedListRow = page.locator(ROW).filter({ hasText: REPRICE_ID });
  h.check('原行关死：effectiveTo=新起点（本地折算）', (await closedListRow.getByText(localFmt(expectedFromPrice)).count()) > 0);
  h.check('原行关死：无改价/停用按钮', (await closedListRow.getByRole('button').count()) === 0);

  /* ================= 21. 原子改价单位数留空：提交 unitSize:null，新行沿用被关行单位数（1000） ================= */
  const webRepriceBefore = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/price-entries/${WEB_SEARCH_ID}/reprice`).length;
  const webSearchCurrent = page.locator(ROW).filter({ hasText: WEB_SEARCH_ID });
  await webSearchCurrent.getByRole('button', { name: /改\s*价/ }).click();
  await priceModal.getByText('原子改价').first().waitFor({ timeout: 5000 });
  h.check('网页搜索改价预填 unitSize 当前值（1000）', (await priceModal.getByPlaceholder(UNIT_SIZE_PLACEHOLDER).inputValue()) === '1000');
  h.check('网页搜索改价目标对账行（…· 网页搜索 · 不区分时段）', (await priceModal.getByText('searchprov / web-search · 网页搜索 · 不区分时段').count()) > 0);
  await priceModal.getByPlaceholder('明文小数，如 0.00000132').fill('6');
  await priceModal.getByPlaceholder(UNIT_SIZE_PLACEHOLDER).fill('');
  await sleep(120);
  h.check('单位数留空时确认钮可用（可空输入）', !(await isConfirmDisabled()));
  await fillDateTime(page, '2026-10-02 00:00:00');
  await confirmBtn().click();

  const webRepriceCall = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/price-entries/${WEB_SEARCH_ID}/reprice`).at(-1);
  const webBody = webRepriceCall?.body ? JSON.parse(webRepriceCall.body) : null;
  const expectedFrom2 = `${new Date('2026-10-02T00:00:00').toISOString().slice(0, 19)}Z`;
  h.check('网页搜索改价端点命中（一次请求）', webRepriceCall !== undefined && calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/price-entries/${WEB_SEARCH_ID}/reprice`).length === webRepriceBefore + 1);
  h.check('单位数留空提交 unitSize:null（字段在场）', webBody !== null && Object.prototype.hasOwnProperty.call(webBody, 'unitSize') && webBody.unitSize === null, webRepriceCall?.body);
  h.check(
    '网页搜索改价命令体恰为 unitPrice/unitSize/currency/effectiveFrom 四键',
    webBody !== null && Object.keys(webBody).sort().join(',') === 'currency,effectiveFrom,unitPrice,unitSize',
    webRepriceCall?.body
  );
  h.check('网页搜索改价 unitPrice=6 number + currency=CNY + effectiveFrom', typeof webBody?.unitPrice === 'number' && webBody?.unitPrice === 6 && webBody?.currency === 'CNY' && webBody?.effectiveFrom === expectedFrom2, webRepriceCall?.body);

  // 回执两行：closed 原单位数 1000；opened 沿用 1000（留空＝沿用被关行）
  await priceModal.getByText('改价回执').first().waitFor({ timeout: 5000 });
  const closedBlock2 = priceModal.locator('.mb-8px').filter({ hasText: '已关行' });
  const openedBlock2 = priceModal.locator('.mb-8px').filter({ hasText: '新开行' });
  h.check(
    '网页搜索回执已关行：网页搜索/次/每 1000 次 + 5 CNY + 不区分时段',
    (await closedBlock2.getByText('searchprov / web-search · 网页搜索 · 不区分时段').count()) > 0 &&
      (await closedBlock2.getByText('5 CNY').count()) > 0 &&
      (await closedBlock2.getByText('每 1000 次').count()) > 0,
    await closedBlock2.innerText()
  );
  h.check(
    '网页搜索回执新开行：6 CNY + 每 1000 次（沿用被关行单位数）+ 敞口生效中 + 操作者',
    (await openedBlock2.getByText('6 CNY').count()) > 0 &&
      (await openedBlock2.getByText('每 1000 次').count()) > 0 &&
      (await openedBlock2.getByText('敞口生效中').count()) > 0 &&
      (await openedBlock2.getByText('E2E Mock').count()) > 0,
    await openedBlock2.innerText()
  );
  await sleep(600);
  await priceModal.getByRole('button', { name: /完\s*成/ }).click();
  await sleep(600);

  const secondRow = page.locator(ROW).first();
  h.check(
    '刷新后网页搜索新开行入首行（id + 网页搜索 + 次 + 1000 mono + 6 + 每 1000 次 + CNY + 不区分时段）',
    (await secondRow.getByText(SECOND_OPENED_ID).count()) > 0 &&
      (await secondRow.getByText('网页搜索', { exact: true }).count()) > 0 &&
      (await secondRow.getByText('次', { exact: true }).count()) > 0 &&
      (await secondRow.getByText('1000', { exact: true }).evaluate(el => el.classList.contains('font-mono')).catch(() => false)) &&
      (await secondRow.getByText('6', { exact: true }).count()) > 0 &&
      (await secondRow.getByText('每 1000 次', { exact: true }).count()) > 0 &&
      (await secondRow.getByText('CNY', { exact: true }).count()) > 0 &&
      (await secondRow.getByText('不区分时段', { exact: true }).count()) > 0,
    await secondRow.innerText()
  );
  /* ================= 22. 停用（即时生效）：正确端点 + 行关死 + 刷新（新形状字段照常呈现） ================= */
  // qwen 行与已关网页搜索原行都在第 2 页（17 条 @size10）
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^2$/ }).click();
  await sleep(600);
  const closedWebRow = page.locator(ROW).filter({ hasText: WEB_SEARCH_ID });
  h.check('网页搜索原行关死：effectiveTo=新起点（本地折算）+ 无写操作', (await closedWebRow.getByText(localFmt(expectedFrom2)).count()) > 0 && (await closedWebRow.getByRole('button').count()) === 0);
  const deactivatRow = page.locator(ROW).filter({ hasText: DEACTIVATE_ID });
  await deactivatRow.getByRole('button', { name: /停\s*用/ }).click();
  const priceDialog = page.locator('.n-dialog');
  await priceDialog.getByText('停用单价行').waitFor({ timeout: 5000 });
  h.check('停用确认框：目标对账（qwen / qwen4-max · 输出）', (await priceDialog.getByText('qwen / qwen4-max · 输出').count()) > 0);
  h.check('停用确认框：存量行带呈现「不区分时段」', (await priceDialog.getByText('输出 · 不区分时段').count()) > 0);
  h.check('停用确认框：即时关行提示', (await priceDialog.getByText('未配价警示').count()) > 0);
  await priceDialog.getByRole('button', { name: /确\s*认/ }).click();
  const deactivatedPriceToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已停用')));
  h.check('停用成功 toast + POST deactivate 端点', Boolean(deactivatedPriceToast) && calls.some(c => c.method === 'POST' && c.path === `/aiplatform/price-entries/${DEACTIVATE_ID}/deactivate`));
  await sleep(600);
  // 刷新后行关死：effectiveTo=停用时刻（本地折算）+ 操作者落痕 + 无写操作 + 新形状字段仍呈现
  const deadPriceRow = page.locator(ROW).filter({ hasText: DEACTIVATE_ID });
  h.check('停用后行关死：effectiveTo=即时时刻', (await deadPriceRow.getByText(localFmt(priceEntryFixtures.DEACTIVATED_AT)).count()) > 0);
  h.check(
    '停用后行关死：操作者落痕 + 无写操作 + 新形状字段照常呈现（输出/token/0.000012/CNY）',
    (await deadPriceRow.getByText('E2E Mock').count()) > 0 &&
      (await deadPriceRow.getByRole('button').count()) === 0 &&
      (await deadPriceRow.getByText('输出', { exact: true }).count()) > 0 &&
      (await deadPriceRow.getByText('token', { exact: true }).count()) > 0 &&
      (await deadPriceRow.getByText('0.000012', { exact: true }).count()) > 0 &&
      (await deadPriceRow.getByText('CNY', { exact: true }).count()) > 0,
    await deadPriceRow.innerText()
  );

  /* ================= 23. 全流程零旧字段残留（请求流水） ================= */
  h.check(
    '全程请求流水零 tokenKind/tokenKindName（query + body）',
    calls.every(c => !(c.query ?? '').includes('tokenKind') && !(c.body ?? '').includes('tokenKind'))
  );

  /* ================= 24. 写码门控 price-entry:write：无写码时改价／停用／开行／改窗钮不出现，读面照常 ================= */
  const noWriteContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const noWritePage = await noWriteContext.newPage();
  const noWriteMock = await installAiplatformMocks(noWritePage, {
    order: orderFixtures,
    priceEntry: priceEntryFixtures,
    timeBandRule: timeBandRuleFixtures,
    authOverride: {
      roleCodes: ['OPERATOR'],
      permissions: [{ code: 'admin:aiplatform:price-entry:read', name: 'AI 平台 / 单价表查看' }]
    }
  });
  await noWritePage.goto(`${BASE}/auth/login`);
  await noWritePage.getByPlaceholder('请输入用户名').fill('operator');
  await noWritePage.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await noWritePage.getByRole('button', { name: /确\s*认/ }).click();
  await noWritePage.waitForURL(/\/workbench/, { timeout: 15000 });
  // 单价表页签：当前行无改价/停用按钮（读面照常加载）
  await noWritePage.goto(`${BASE}/aiplatform/price/entry`);
  await noWritePage.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(400);
  const noWritePriceRow = noWritePage.locator(ROW).filter({ hasText: '357701022055576431' });
  h.check(
    '缺 price-entry:write：单价表当前行无改价/停用按钮（读面照常加载）',
    lastListCall(noWriteMock.calls) !== undefined &&
      (await noWritePriceRow.getByRole('button', { name: /改\s*价/ }).count()) === 0 &&
      (await noWritePriceRow.getByRole('button', { name: /停\s*用/ }).count()) === 0
  );
  // 时段规则页签：开行钮缺席、当前行无改窗/停用按钮（读面照常加载）
  await noWritePage.locator('.n-tabs-tab').filter({ hasText: '时段规则' }).first().click();
  await noWritePage.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(600);
  const noWriteRuleRow = noWritePage.locator(ROW).filter({ hasText: ANTHROPIC_ID });
  h.check(
    '缺 price-entry:write：时段规则页签无开行钮、当前行无改窗/停用按钮（读面照常加载）',
    lastTimeBandListCall(noWriteMock.calls) !== undefined &&
      (await noWritePage.getByRole('button', { name: /开\s*行/ }).count()) === 0 &&
      (await noWriteRuleRow.getByRole('button', { name: /改\s*窗/ }).count()) === 0 &&
      (await noWriteRuleRow.getByRole('button', { name: /停\s*用/ }).count()) === 0
  );
  h.check(
    '缺 price-entry:write：写动作零 aiplatform 写请求（全程无 /aiplatform 非 GET）',
    noWriteMock.calls.every(c => c.method === 'GET' || !c.path.startsWith('/aiplatform'))
  );
  await noWriteContext.close();
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    // 浏览器不关闭会挂住 node 事件循环（异常路径也要收口）
    if (browser) await browser.close();
    h.summary('aiplatform-price-entry E2E');
  });
