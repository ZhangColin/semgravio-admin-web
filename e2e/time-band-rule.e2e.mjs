/**
 * AI 平台时段规则域 E2E（#106 验收）——headless Chrome（playwright-core 系统 channel，免下载浏览器）
 * + page.route 全量 mock（fixtures 派生自 /v3/api-docs，见 support/time-band-rule-fixtures.mjs）。
 *
 * 覆盖验收（#106）：清单渲染契约字段（现行+历史版本全量＝规则史全貌／bandName·dayMaskName 随行
 * 直读／UTC 分钟窗口墙上形（1440＝24:00）／effectiveTo null＝当前行／operator 两列）/ provider 精确
 * 过滤、分页 1-based / 开行（表单校验拦截跨午夜（v1 不支持，零请求）＋区间重叠 409 METER_008
 * 自然裁决透传＋成功 POST body（band Integer/dayMask bitmask/UTC 分钟/Instant UTC 带 Z）＋新版本
 * 全部行回执＋刷新入列）/ 原子改窗（预填＝被关版本全部窗口（provider 回读 derive）＋整版本替换
 * 语义＋回执 closed/opened 双段（被关行保留原操作者）＋刷新后旧行关死操作者不被改写）/ 改窗
 * 关行时点 400 METER_014 自然裁决＋竞态 409 METER_016 透传 / 停用（无 body、关版本不接新行、
 * 行关死落痕）＋竞态 409 METER_016 透传。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/time-band-rule.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as timeBandRuleFixtures from './support/time-band-rule-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ROW = '.n-data-table-tbody .n-data-table-tr';
/** 改窗主目标：deepseek 现行版首行（峰 01:00–04:00，陈运营改窗痕＝被关行保留原操作者断言锚）。 */
const REWINDOW_ID = '357701040000000002';
/** 停用目标：qwen 现行版（谷 12:00–14:00 每天）。 */
const DEACTIVATE_ID = '357701040000000003';
/** anthropic 现行版首行（METER_014 自然裁决靶＋停用竞态靶）。 */
const ANTHROPIC_ID = '357701040000000005';

const h = createHarness();

/** 浏览器引用提升（main 的 finally 要收口关闭；不关闭会挂住 node 事件循环）。 */
let browser = null;

/** 取 calls 里最后一条时段规则清单请求（筛选/分页/改窗回读断言用）。 */
function lastListCall(calls) {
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
    return h.summary('aiplatform-time-band-rule E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  // order fixtures 一并挂载（域间关联先例）；#134 起登录默认落 /workbench
  const { calls, state } = await installAiplatformMocks(page, { order: orderFixtures, timeBandRule: timeBandRuleFixtures });

  /* ================= 1. 登录 → 侧栏「时段规则」菜单点亮 → 直达时段规则页 ================= */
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
  h.check('侧栏渲染「时段规则」叶子', menuItemTexts.some(t => t.includes('时段规则')));
  // 菜单→路由跳转与 addRoute 时序竞态（#58 坑与定案）——直达 URL 规避
  await page.goto(`${BASE}/aiplatform/time/band/rule`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/time/band/rule 且列表渲染', page.url().includes('/aiplatform/time/band/rule'));

  /* ================= 2. 清单渲染契约字段（现行+历史全量＝规则史全貌） ================= */
  h.check('列表首屏渲染 10 行（size=10）', (await page.locator(ROW).count()) === 10);
  const listCall = lastListCall(calls);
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
  h.check('现行版行：dayMaskName 压缩名（每天＝127）', (await page.locator(ROW).filter({ hasText: DEACTIVATE_ID }).getByText('每天', { exact: true }).count()) > 0);

  /* ================= 3. provider 过滤（精确等值）+ 重置 ================= */
  await page.getByPlaceholder('通道匹配键，如 deepseek').fill('deepseek');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  let q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('provider 过滤绑定 provider=deepseek', q.get('provider') === 'deepseek', lastListCall(calls)?.query);
  h.check('provider 过滤命中 4 行（现行两窗口 + 历史两版）', (await page.locator(ROW).count()) === 4, `实际 ${await page.locator(ROW).count()} 行`);

  await page.getByPlaceholder('通道匹配键，如 deepseek').fill('glm');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('provider 过滤命中 2 行（glm 仅历史——开行成功靶：无现行版本）', q.get('provider') === 'glm' && (await page.locator(ROW).count()) === 2, `实际 ${await page.locator(ROW).count()} 行`);

  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('重置后请求不带过滤参数', q.get('provider') === null, lastListCall(calls)?.query);

  /* ================= 4. 分页：翻第 2 页 → page=2（1-based） ================= */
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^2$/ }).click();
  await sleep(600);
  h.check('翻第 2 页请求 page=2（零 ±1）', lastListCall(calls)?.query.includes('page=2'), lastListCall(calls)?.query);
  h.check('第 2 页渲染 10 行（共 112 条——含 huge 通道 100 行靶）', (await page.locator(ROW).count()) === 10, `实际 ${await page.locator(ROW).count()} 行`);
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^1$/ }).click();
  await sleep(600);

  /* ================= 5. 开行表单校验：必填/跨午夜前端拦截（零请求） ================= */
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

  /* ================= 6. 开行自然 409：deepseek 已有现行版 → 区间重叠 METER_008 透传 ================= */
  await modal.getByPlaceholder('通道匹配键，如 deepseek').fill('deepseek');
  await windowRow.getByPlaceholder('起（UTC，含）').fill('01:00');
  await windowRow.getByPlaceholder('止（UTC，不含）').fill('02:00');
  await modal.getByRole('button', { name: /确认开行/ }).click();
  const overlapToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('METER_008')));
  h.check('开行区间重叠 toast 透传 provider message（METER_008）', Boolean(overlapToast), JSON.stringify(overlapToast));
  h.check('失败后弹窗保持表单态（可修正重试）', (await modal.getByText('开行时段规则').count()) > 0 && (await modal.getByText('开行回执').count()) === 0);

  /* ================= 7. 开行成功链：glm 首开（一单两窗口）＋ POST body + 回执 + 刷新 ================= */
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

  /* ================= 8. 原子改窗成功链：预填＝被关版本全部窗口 + 双段回执 + 刷新 ================= */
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

  /* ================= 9. 改窗自然 400：新起点早于被关版本起点 → METER_014 透传 ================= */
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

  /* ================= 10. 改窗竞态 409：他端已改窗 → METER_016 透传 ================= */
  state.failNextTimeBandRewindow = true;
  await page.locator(ROW).filter({ hasText: DEACTIVATE_ID }).getByRole('button', { name: /改\s*窗/ }).click();
  await rewindowModal.getByText('原子改窗').first().waitFor({ timeout: 5000 });
  await sleep(600);
  await rewindowModal.getByRole('button', { name: /确认改窗/ }).click();
  const meter016Toast = await waitForMessage(page, msgs => msgs.some(m => m.includes('METER_016')));
  h.check('改窗竞态 toast 透传 provider message（METER_016）', Boolean(meter016Toast), JSON.stringify(meter016Toast));
  await rewindowModal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  /* ================= 11. 停用（即时生效）：无 body + 目标对账 + 行关死落痕 ================= */
  await page.locator(ROW).filter({ hasText: DEACTIVATE_ID }).getByRole('button', { name: /停\s*用/ }).click();
  const dialog = page.locator('.n-dialog');
  await dialog.getByText('停用时段规则').waitFor({ timeout: 5000 });
  h.check('停用确认框：目标对账（qwen · 版本起点 2026-02-01 本地折算）', (await dialog.getByText(`目标：qwen · 版本起点 ${localFmt('2026-02-01T00:00:00Z')}`).count()) > 0);
  h.check('停用确认框：关版本不接新行提示', (await dialog.getByText('无窗口命中').count()) > 0);
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const deactivatedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('时段规则已停用')));
  const deactivateCall = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/time-band-rules/${DEACTIVATE_ID}/deactivate`).at(-1);
  h.check('停用成功 toast + POST deactivate 端点（无 body）', Boolean(deactivatedToast) && deactivateCall !== undefined && !deactivateCall.body);
  await sleep(600);
  // 刷新后行关死：effectiveTo=停用时刻（本地折算）+ 操作者落痕 + 无写操作
  const deadRow = page.locator(ROW).filter({ hasText: DEACTIVATE_ID });
  h.check('停用后行关死：effectiveTo=即时时刻', (await deadRow.getByText(localFmt(timeBandRuleFixtures.DEACTIVATED_AT)).count()) > 0);
  h.check('停用后行关死：操作者落痕（E2E Mock）+ 无写操作', (await deadRow.getByText('E2E Mock').count()) > 0 && (await deadRow.getByRole('button').count()) === 0);

  /* ================= 12. 停用竞态 409：他端已停用 → METER_016 透传、行不变 ================= */
  state.failNextTimeBandDeactivate = true;
  await page.locator(ROW).filter({ hasText: ANTHROPIC_ID }).getByRole('button', { name: /停\s*用/ }).click();
  await dialog.getByText('停用时段规则').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const meter016Toast2 = await waitForMessage(page, msgs => msgs.some(m => m.includes('METER_016')));
  h.check('停用竞态 toast 透传 provider message（METER_016）', Boolean(meter016Toast2), JSON.stringify(meter016Toast2));
  await sleep(400);
  const anthropicRow = page.locator(ROW).filter({ hasText: ANTHROPIC_ID });
  h.check('竞态失败行不变（仍当前行：「当前」tag + 写操作仍在）', (await anthropicRow.locator('.n-tag', { hasText: '当前' }).count()) > 0 && (await anthropicRow.getByRole('button', { name: /改\s*窗/ }).count()) > 0);

  /* ================= 13. 改窗预填截断守卫：通道行数触 size=100 上界 → 阻断提交（缺窗即丢窗红线） ================= */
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
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    // 浏览器不关闭会挂住 node 事件循环（异常路径也要收口）
    if (browser) await browser.close();
    h.summary('aiplatform-time-band-rule E2E');
  });
