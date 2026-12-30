/**
 * AI 平台知识观测页 E2E（#117 验收；#116 飞轮并入；#136 三签合并；#143 追平）——headless Chrome
 * （playwright-core 系统 channel，免下载浏览器）+ page.route 全量 mock（fixtures 派生自
 * /v3/api-docs，见 support/knowledge-fixtures.mjs、support/flywheel-fixtures.mjs）。
 *
 * #143 追平验收：命中留痕行补 projectName（可点击跳项目详情，缺档 null 显「-」）；飞轮 keyword
 * 项目名包含匹配（total／summary 随筛选后口径）；知识观测项目筛选改可搜索项目下拉（选项源
 * GET /aiplatform/projects，提交 projectId 精确、清空不传）。
 *
 * #136 页签合并验收：知识观测页三签（命中留痕／向量健康／飞轮三个数）、默认首签命中留痕；
 * `?tab=retrievals|health|flywheel` query 直达＋刷新保留＋切签写回 query＋切签加载对应数据；
 * 旧深链 `/aiplatform/flywheel` 不重定向落 404；侧栏菜单树移除“飞轮三个数”退役叶；三读域
 * 共用 `knowledge:read`（无码：403 提示、三读口零请求）。
 *
 * 知识观测（#117，BFF #145 镜像 aiplatform #639；命中留痕页签＋向量健康页签）：
 * - 向量健康卡三件（available / checkedAt / elapsedMs〔JSON string〕），探活失败 200 呈现「不可用」
 *   而非报错页；HTTP 502 透传 toast 且健康卡切错误态
 * - 命中留痕表行内 tag 区分三态（已命中 / 无命中「真没有」/ 已降级「服务挂了」），命中条目四件全呈
 * - 过滤：projectId 可搜索项目下拉精确（查无返空 200、清空不传）＋from/to 检索时间闭区间含两端
 *   （ISO-8601 Instant UTC 带 Z）＋组合与重置
 * - 分页 1-based（total JSON string）、表格不开排序（零 sorter、全程零 sort 查询参数）
 * - 错误透传 toast 无重试死循环；权限码 `admin:aiplatform:knowledge:read` 门控（无码零请求＋403 无权提示）
 *
 * 飞轮三个数（#116，BFF #145 镜像 aiplatform #643／ADR-0058，作为飞轮页签验收）：
 * - 上方 summary 有命中／无命中两组对比卡（项目数＋平均修改轮数＋平均没做对轮数），筛选后口径
 *   不随分页/改页大小变化
 * - 下方分页表行七件（projectId / projectName / modificationRounds / missedRounds / hitCount / latestHitAt / hasHit）
 * - keyword 项目名包含匹配（标题/空态/重置）；total／summary 随筛选后口径；projectName 可点击跳项目详情
 * - 自定义分页对象（items/total/page/size＋summary），total 按 JSON string 处理，1-based 翻页与改页大小
 * - 行序服务端定死（项目 id 倒序），表格不开排序（零 sorter、全程零 sort 查询参数）
 * - 空数据返回零值（0 / 0.00）不报错；请求失败 400 原文透传 toast 且无重试死循环
 * - 权限码 `admin:aiplatform:knowledge:read` 门控（#135 飞轮统计并入知识观测读码）：无码不发请求且呈现无权提示
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/knowledge.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as projectFixtures from './support/project-fixtures.mjs';
import * as knowledgeFixtures from './support/knowledge-fixtures.mjs';
import * as flywheelFixtures from './support/flywheel-fixtures.mjs';

const BASE = 'http://localhost:3001';
const HEALTH_CARD = '.knowledge-health-card';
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

/** Naive datetimerange：fill 后 Tab 提交（Enter 不吃——material/cost 域先例）。 */
async function fillRange(page, start, end) {
  const rangeInputs = page.locator('.n-date-picker input');
  await rangeInputs.nth(0).click();
  await rangeInputs.nth(0).fill(start);
  await rangeInputs.nth(0).press('Tab');
  await rangeInputs.nth(1).click();
  await rangeInputs.nth(1).fill(end);
  await rangeInputs.nth(1).press('Tab');
}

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
      (await page.locator('tbody tr').count()) === 0
  );
}

/** 可搜索项目下拉：点开 → 输入关键词 → 选目标项。 */
async function pickProject(page, scope, keyword, label) {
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
    return h.summary('aiplatform-knowledge E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, {
    order: orderFixtures,
    project: projectFixtures,
    knowledge: knowledgeFixtures,
    flywheel: flywheelFixtures
  });
  const healthCalls = () => calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/knowledge-health');
  const retrievalCalls = () => calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/knowledge-retrievals');
  const statsCalls = () => calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/flywheel-stats');
  const projectCalls = () => calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/projects');
  const queryOf = call => new URLSearchParams(call?.query ?? '');

  /* ================= 1. 登录 → 侧栏「知识观测」菜单点亮（飞轮三个数退役叶不在树） ================= */
  await login(page);
  // #134 登录默认落 /workbench（AI 平台目录非当前路径默认折叠）——展开后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  // #135 二级目录分组：展开「内容与知识」目录后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('内容与知识', { exact: true }).first().click();
  await sleep(300);
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「知识观测」叶子（V29 种子 330）', menuItemTexts.some(t => t.includes('知识观测')));
  h.check('侧栏不再有「飞轮三个数」退役叶', menuItemTexts.every(t => !t.includes('飞轮三个数')));

  /* ================= 2. #136 三签：默认首签命中留痕／query 直达／刷新保留／切签加载／旧深链 404 ================= */
  await page.goto(`${BASE}/aiplatform/knowledge`);
  await page.locator('tbody tr').first().waitFor({ timeout: 10000 });
  h.check('落 /aiplatform/knowledge 且默认首签命中留痕', new URL(page.url()).pathname === '/aiplatform/knowledge' && new URL(page.url()).searchParams.get('tab') === null);
  h.check('默认首签激活「命中留痕」页签', (await activeTabText(page)) === '命中留痕', await activeTabText(page));
  const outerTabs = (await page.locator('.n-tabs-tab').allTextContents()).map(t => t.trim());
  h.check(
    '知识观测页三签：命中留痕／向量健康／飞轮三个数',
    ['命中留痕', '向量健康', '飞轮三个数'].every(label => outerTabs.includes(label)),
    JSON.stringify(outerTabs)
  );
  await sleep(300);
  h.check(
    '默认首签仅加载命中留痕（健康探活/飞轮均零请求）',
    retrievalCalls().length === 1 && healthCalls().length === 0 && statsCalls().length === 0,
    `retrieval=${retrievalCalls().length} health=${healthCalls().length} stats=${statsCalls().length}`
  );

  // 旧独立路由键退役：深链不重定向、原地 404
  await checkRetired404(page, '/aiplatform/flywheel');

  await page.goto(`${BASE}/aiplatform/knowledge`);
  await page.locator('tbody tr').first().waitFor({ timeout: 10000 });

  /* ================= 3. 命中留痕页签：三态 tag 区分（已命中 / 无命中 / 已降级）＋命中条目四件＋分页 1-based＋不开排序 ================= */
  // 回到默认页签刷新后重新取数；以下断言的初始请求以当前页最新一次会话为准
  await sleep(300);
  const firstRetParams = queryOf(retrievalCalls()[0]);
  h.check(
    '初始一次 knowledge-retrievals GET（page=1, size=10, 无 filter/sort）',
    retrievalCalls().length === 2 &&
      firstRetParams.get('page') === '1' &&
      firstRetParams.get('size') === '10' &&
      firstRetParams.get('projectId') === null &&
      firstRetParams.get('from') === null &&
      firstRetParams.get('to') === null &&
      firstRetParams.get('sort') === null,
    `actual=${JSON.stringify(retrievalCalls().map(c => c.query))}`
  );
  h.check(
    '项目下拉选项源＝GET /aiplatform/projects（首屏 page=1&size=20）',
    projectCalls().length >= 1 && queryOf(projectCalls()[0]).get('page') === '1' && queryOf(projectCalls()[0]).get('size') === '20',
    projectCalls()[0]?.query
  );

  // 不开排序：表头零 sorter 控件
  h.check('表格不开排序（表头零 .n-data-table-sorter）', (await page.locator('.n-data-table-sorter').count()) === 0);

  // total JSON string "12" 正确喂入分页器，首屏 10 行
  const paginationText = (await page.locator('.n-pagination').textContent()) ?? '';
  h.check('total JSON string "12" 正确喂入分页器且首屏 10 行',
    paginationText.includes('12') && (await page.locator('tbody tr').count()) === 10,
    `pagination=${paginationText}, rows=${await page.locator('tbody tr').count()}`);

  // Row 0（正常命中，2 条命中条目：CASE + RULE 四件全呈）
  const row0 = page.locator('tbody tr').nth(0);
  const row0Text = (await row0.textContent()) ?? '';
  h.check(
    '首行（已命中）：时间 / projectId / projectName 链接 / id /「已命中」tag / 双命中条目四件（kind·sourceProjectName·title·chunk）',
    row0Text.includes(localFmt('2026-11-20T10:00:00Z')) &&
      row0Text.includes(knowledgeFixtures.FILTER_PROJECT_ID) &&
      row0Text.includes('教研备课知识库') &&
      (await row0.locator('.knowledge-project-link').count()) === 1 &&
      (await row0.locator('.knowledge-project-link').innerText()).trim() === '教研备课知识库' &&
      row0Text.includes('7410010000000000012') &&
      (await row0.locator('.n-tag', { hasText: /^已命中$/ }).count()) === 1 &&
      (await row0.locator('.n-tag', { hasText: /^已降级$/ }).count()) === 0 &&
      row0Text.includes('CASE') &&
      row0Text.includes('智慧园区一期') &&
      row0Text.includes('多租户权限隔离方案') &&
      row0Text.includes('租户 ID 与角色权限码双闸校验') &&
      row0Text.includes('RULE') &&
      row0Text.includes('财务报销审批流') &&
      row0Text.includes('金额字段长整型规范') &&
      row0Text.includes('ToStringSerializer'),
    row0Text
  );

  // Row 1（真没有：degraded=false 且 hits 空 → 「无命中」tag，区别于「已降级」；projectName 缺档 null → 「-」且不可点）
  const row1 = page.locator('tbody tr').nth(1);
  h.check(
    '次行（真没有：degraded=false＋hits 空）：行内「无命中」tag（非已降级）',
    (await row1.locator('.n-tag', { hasText: /^无命中$/ }).count()) === 1 &&
      (await row1.locator('.n-tag', { hasText: /^已降级$/ }).count()) === 0 &&
      (await row1.getByText('检索正常，无匹配条目').count()) > 0
  );
  h.check(
    '次行 projectName 缺档 null 如实呈「-」且不可点',
    (await row1.locator('td').nth(2).innerText()).trim() === '-' && (await row1.locator('.knowledge-project-link').count()) === 0,
    await row1.locator('td').nth(2).innerText()
  );

  // Row 2（服务挂了：degraded=true → 「已降级」tag，区别于「无命中」）
  const row2 = page.locator('tbody tr').nth(2);
  h.check(
    '第三行（服务挂了：degraded=true）：行内「已降级」tag（非无命中）',
    (await row2.locator('.n-tag', { hasText: /^已降级$/ }).count()) === 1 &&
      (await row2.locator('.n-tag', { hasText: /^无命中$/ }).count()) === 0 &&
      (await row2.getByText('向量服务不可用或检索异常').count()) > 0
  );

  // 翻至第 2 页（page=2, size=10 → 2 行）
  await page.locator('.n-pagination-item', { hasText: /^2$/ }).click();
  await page.locator('tbody').getByText('积分兑换幂等扣减案例').waitFor({ timeout: 10000 });
  const p2Params = queryOf(retrievalCalls().at(-1));
  h.check(
    '翻第 2 页发送 page=2&size=10（1-based，无 sort）且呈现 2 行',
    p2Params.get('page') === '2' &&
      p2Params.get('size') === '10' &&
      p2Params.get('sort') === null &&
      (await page.locator('tbody tr').count()) === 2
  );

  // 改页大小为 20 条/页 → 归第 1 页发送 page=1&size=20，呈现全部 12 行
  await page.locator('.n-pagination .n-base-selection').click();
  await page.locator('.n-base-select-option', { hasText: '20' }).first().click();
  await page.locator('tbody').getByText('多租户权限隔离方案').waitFor({ timeout: 10000 });
  const size20Params = queryOf(retrievalCalls().at(-1));
  h.check(
    '改页大小 20 发送 page=1&size=20 且呈现全部 12 行',
    size20Params.get('page') === '1' &&
      size20Params.get('size') === '20' &&
      (await page.locator('tbody tr').count()) === 12
  );

  /* ================= 4. 命中留痕筛选：项目可搜索下拉精确（含查无空 200、清空不传）＋from/to 闭区间含两端＋组合＋重置 ================= */
  const projectItem = page.locator('.n-form-item', { hasText: '项目 ID' }).first();
  // 4.1 项目下拉选教研备课知识库 → 精确过滤命中 3 行；下拉选项远程搜索走项目清单
  await pickProject(page, projectItem, '教研', '教研备课知识库');
  const projectSearchCall = projectCalls().at(-1);
  h.check(
    '项目下拉远程搜索走 GET /aiplatform/projects?keyword=教研',
    Boolean(projectSearchCall) && queryOf(projectSearchCall).get('keyword') === '教研',
    projectSearchCall?.query
  );
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(500);
  let q = queryOf(retrievalCalls().at(-1));
  h.check(
    'projectId 精确筛选绑定所选项目 id 且归第 1 页，命中 3 行',
    q.get('projectId') === knowledgeFixtures.FILTER_PROJECT_ID &&
      q.get('page') === '1' &&
      q.get('from') === null &&
      q.get('to') === null &&
      (await page.locator('tbody tr').count()) === 3,
    `query=${retrievalCalls().at(-1)?.query}, rows=${await page.locator('tbody tr').count()}`
  );

  // 4.2 选无留痕项目（错题本同步工具）→ 空清单 200 不报错
  await pickProject(page, projectItem, '错题本', '错题本同步工具');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await page.locator('.n-data-table-empty').waitFor({ timeout: 10000 });
  q = queryOf(retrievalCalls().at(-1));
  h.check(
    'projectId 查无留痕返回空清单 200 不报错',
    q.get('projectId') === knowledgeFixtures.EMPTY_PROJECT_ID &&
      (await page.locator('.n-data-table-empty').count()) === 1,
    retrievalCalls().at(-1)?.query
  );

  // 4.3 重置后清参数恢复全量
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await page.locator('tbody').getByText('多租户权限隔离方案').waitFor({ timeout: 10000 });
  q = queryOf(retrievalCalls().at(-1));
  h.check(
    '重置后不带 projectId/from/to 且恢复全量',
    q.get('projectId') === null &&
      q.get('from') === null &&
      q.get('to') === null &&
      (await page.locator('tbody tr').count()) === 12
  );

  // 4.4 from/to 闭区间过滤：精确落在 BOUNDARY_FROM 与 BOUNDARY_TO 两端，命中 4 行（含两端）
  await fillRange(
    page,
    localFmt(knowledgeFixtures.BOUNDARY_FROM),
    localFmt(knowledgeFixtures.BOUNDARY_TO)
  );
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(500);
  q = queryOf(retrievalCalls().at(-1));
  const rangeBodyText = (await page.locator('tbody').textContent()) ?? '';
  h.check(
    'from/to 闭区间发 ISO-8601 Instant UTC 带 Z 且精确包含上下界（共 4 行：含 007 上界与 004 下界）',
    q.get('from') === knowledgeFixtures.BOUNDARY_FROM &&
      q.get('to') === knowledgeFixtures.BOUNDARY_TO &&
      (await page.locator('tbody tr').count()) === 4 &&
      rangeBodyText.includes('7410010000000000007') &&
      rangeBodyText.includes('7410010000000000004'),
    `query=${retrievalCalls().at(-1)?.query}, rows=${await page.locator('tbody tr').count()}`
  );

  // 4.5 项目下拉 + from/to 组合过滤 → 命中 1 行（007）
  await pickProject(page, projectItem, '教研', '教研备课知识库');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(500);
  q = queryOf(retrievalCalls().at(-1));
  h.check(
    '项目下拉选择 ＋ from/to 组合筛选命中 1 行（7410010000000000007）',
    q.get('projectId') === knowledgeFixtures.FILTER_PROJECT_ID &&
      q.get('from') === knowledgeFixtures.BOUNDARY_FROM &&
      q.get('to') === knowledgeFixtures.BOUNDARY_TO &&
      (await page.locator('tbody tr').count()) === 1 &&
      ((await page.locator('tbody tr').first().textContent()) ?? '').includes('7410010000000000007'),
    `query=${retrievalCalls().at(-1)?.query}, rows=${await page.locator('tbody tr').count()}`
  );

  // 4.6 清空项目下拉 → 搜索不带 projectId（清空即不传；from/to 保留，命中 4 行）
  const projectSelection = projectItem.locator('.n-base-selection').first();
  await projectSelection.hover();
  await projectSelection.locator('.n-base-clear').click({ force: true });
  await sleep(300);
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(500);
  q = queryOf(retrievalCalls().at(-1));
  h.check(
    '项目下拉清空后搜索不带 projectId（from/to 保留，命中 4 行）',
    q.get('projectId') === null &&
      q.get('from') === knowledgeFixtures.BOUNDARY_FROM &&
      q.get('to') === knowledgeFixtures.BOUNDARY_TO &&
      (await page.locator('tbody tr').count()) === 4,
    retrievalCalls().at(-1)?.query
  );

  // 重置恢复
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await page.locator('tbody').getByText('多租户权限隔离方案').waitFor({ timeout: 10000 });

  // 全程零 sort 参数
  h.check('全程零 sort 查询参数', retrievalCalls().every(c => queryOf(c).get('sort') === null));

  /* ================= 4b. 命中留痕行 projectName 点击跳项目详情 ================= */
  await page.locator('tbody tr').first().locator('.knowledge-project-link').click();
  await page.waitForURL(/\/aiplatform\/project\/7392120209100200009$/, { timeout: 15000 });
  await page.locator('.aiplatform-project-detail-page').waitFor({ timeout: 15000 });
  h.check('命中留痕行 projectName 点击跳项目详情（/aiplatform/project/:projectId）', new URL(page.url()).pathname === '/aiplatform/project/7392120209100200009');
  await page.goto(`${BASE}/aiplatform/knowledge`);
  await page.locator('tbody tr').first().waitFor({ timeout: 10000 });
  await sleep(300);

  /* ================= 5. 命中留痕错误透传（400 无重试死循环） ================= */
  const retCountBeforeErr = retrievalCalls().length;
  state.failNextKnowledgeRetrievals = true;
  await page.getByRole('button', { name: /刷\s*新/ }).click();
  const retErrMsgs = await waitForMessage(page, msgs => msgs.some(m => m.includes('Parameter validation failed')));
  await sleep(400);
  h.check('留痕 400 错误透传 toast 原文「Parameter validation failed」', Boolean(retErrMsgs));
  h.check(
    '留痕失败后仅发 1 次请求（无重试死循环）',
    retrievalCalls().length === retCountBeforeErr + 1,
    `before=${retCountBeforeErr}, after=${retrievalCalls().length}`
  );

  /* ================= 6. 切到「向量健康」页签：query 直达＋进入即探活＋刷新保留 ================= */
  await page.locator('.n-tabs-tab').filter({ hasText: '向量健康' }).first().click();
  const healthCard = page.locator(HEALTH_CARD);
  await healthCard.waitFor({ timeout: 10000 });
  await sleep(400);
  h.check('切签后 URL query 写回 tab=health', new URL(page.url()).searchParams.get('tab') === 'health', page.url());
  h.check('切签后激活「向量健康」页签', (await activeTabText(page)) === '向量健康', await activeTabText(page));
  h.check('切签加载健康探活读口（GET /knowledge-health）', healthCalls().length >= 1);

  await healthCard.getByText('可用', { exact: true }).waitFor({ timeout: 10000 });
  h.check(
    '向量健康卡首屏三件：可用 tag / checkedAt / elapsedMs("18"→18 ms)',
    (await healthCard.locator('.n-tag', { hasText: /^可用$/ }).count()) === 1 &&
      (await healthCard.getByText(localFmt(knowledgeFixtures.HEALTH_AVAILABLE.checkedAt)).count()) > 0 &&
      (await healthCard.getByText('18 ms').count()) > 0
  );

  // 探活失败（HTTP 200, available=false, elapsedMs="1503"）→ 呈现「不可用」而非报错页（无 NResult error）
  state.vectorHealthUnavailable = true;
  await healthCard.getByRole('button', { name: /重新探活/ }).click();
  await healthCard.locator('.n-tag', { hasText: /^不可用$/ }).waitFor({ timeout: 10000 });
  h.check(
    '探活失败 200 呈现「不可用」＋ checkedAt ＋ elapsedMs("1503"→1,503 ms) 且非报错页',
    (await healthCard.locator('.n-result').count()) === 0 &&
      (await healthCard.locator('.n-tag', { hasText: /^不可用$/ }).count()) === 1 &&
      (await healthCard.getByText(localFmt(knowledgeFixtures.HEALTH_UNAVAILABLE.checkedAt)).count()) > 0 &&
      (await healthCard.getByText('1,503 ms').count()) > 0
  );
  state.vectorHealthUnavailable = false;

  // 探活 HTTP 502 透传 toast 且健康卡切错误态（与 200 available=false 不可用态区分）
  state.failNextKnowledgeHealth = true;
  await healthCard.getByRole('button', { name: /重新探活/ }).click();
  const healthErrMsgs = await waitForMessage(page, msgs => msgs.some(m => m.includes('上游向量探活网关超时')));
  h.check(
    '探活 HTTP 502 透传 toast 且健康卡切错误态（与 200 available=false 不可用态区分）',
    Boolean(healthErrMsgs) && (await healthCard.locator('.n-result').count()) === 1
  );

  // 刷新保留：?tab=health 直达，刷新后仍在向量健康页签并重新探活
  const healthGetsBeforeReload = healthCalls().length;
  await page.reload();
  await healthCard.waitFor({ timeout: 10000 });
  await healthCard.getByText('可用', { exact: true }).waitFor({ timeout: 10000 });
  h.check(
    '刷新保留页签（URL tab=health 且激活「向量健康」）并重新探活',
    new URL(page.url()).searchParams.get('tab') === 'health' &&
      (await activeTabText(page)) === '向量健康' &&
      healthCalls().length > healthGetsBeforeReload
  );

  /* ================= 7. 切到「飞轮三个数」页签：query 直达＋summary 全量两组对比卡＋表格七件＋不开排序 ================= */
  await page.locator('.n-tabs-tab').filter({ hasText: '飞轮三个数' }).first().click();
  await page.locator(WITH_HIT_CARD).waitFor({ timeout: 10000 });
  await page.locator('tbody tr').first().waitFor({ timeout: 10000 });
  await sleep(400);
  h.check('切签后 URL query 写回 tab=flywheel', new URL(page.url()).searchParams.get('tab') === 'flywheel', page.url());
  h.check('切签后激活「飞轮三个数」页签', (await activeTabText(page)) === '飞轮三个数', await activeTabText(page));

  const firstParams = queryOf(statsCalls()[0]);
  h.check('初始一次 flywheel-stats GET（page=1, size=10, 无 keyword/sort）',
    statsCalls().length === 1 &&
      firstParams.get('page') === '1' &&
      firstParams.get('size') === '10' &&
      firstParams.get('keyword') === null &&
      firstParams.get('sort') === null,
    `actual=${JSON.stringify(statsCalls().map(c => c.query))}`);

  h.check('summary 首屏两组全量口径（有命中 10/2.50/0.80；无命中 15/4.20/1.60）',
    await checkSummaryValues(page, FULL_SUMMARY_EXPECTED));

  // 不开排序：表头零 sorter 控件
  h.check('表格不开排序（表头零 .n-data-table-sorter）', (await page.locator('.n-data-table-sorter').count()) === 0);

  // 总条数来自 JSON string total="25"
  const flywheelPaginationText = (await page.locator('.n-pagination').textContent()) ?? '';
  h.check('total JSON string "25" 正确喂入分页器（共 25 条）', flywheelPaginationText.includes('25'), flywheelPaginationText);

  // 首屏 10 行且按 projectId 倒序原样呈现
  h.check('首屏 10 行（size=10）', (await page.locator('tbody tr').count()) === 10);

  // 行七件逐格校验：首行（有命中）、次行（无命中全零）、第三行（无命中非零修改轮）
  const row0Cells = await page.locator('tbody tr').nth(0).locator('td').allTextContents();
  h.check('首行七件逐格：projectId / 教研备课知识库 / 3 / 1 / 4 / latestHitAt / 有命中',
    row0Cells.length === 7 &&
      row0Cells[0].trim() === '7392120209100200009' &&
      row0Cells[1].trim() === '教研备课知识库' &&
      row0Cells[2].trim() === '3' &&
      row0Cells[3].trim() === '1' &&
      row0Cells[4].trim() === '4' &&
      row0Cells[5].trim() === localFmt('2026-11-20T08:30:00Z') &&
      row0Cells[6].trim() === '有命中',
    JSON.stringify(row0Cells));
  h.check(
    '首行 projectName 可点击链接（flywheel-project-link）',
    (await page.locator('tbody tr').nth(0).locator('.flywheel-project-link').count()) === 1 &&
      (await page.locator('tbody tr').nth(0).locator('.flywheel-project-link').innerText()).trim() === '教研备课知识库'
  );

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

  /* ================= 7b. 飞轮 keyword 项目名包含匹配：total／summary 随筛选后口径＋重置＋projectName 跳详情 ================= */
  await page.getByPlaceholder('项目名包含匹配').fill('知识库');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await page.locator('tbody tr').first().waitFor({ timeout: 10000 });
  await sleep(300);
  const kwFlyParams = queryOf(statsCalls().at(-1));
  h.check(
    '飞轮 keyword 筛选绑定 keyword=知识库&page=1&size=10 且仅 1 行（教研备课知识库）',
    kwFlyParams.get('keyword') === '知识库' &&
      kwFlyParams.get('page') === '1' &&
      kwFlyParams.get('size') === '10' &&
      (await page.locator('tbody tr').count()) === 1 &&
      ((await page.locator('tbody tr').first().textContent()) ?? '').includes('教研备课知识库'),
    `query=${statsCalls().at(-1)?.query}, rows=${await page.locator('tbody tr').count()}`
  );
  h.check(
    '飞轮 keyword 筛选后 total 随筛选口径（total="1"）',
    ((await page.locator('.n-pagination').textContent()) ?? '').includes('1')
  );
  h.check(
    '飞轮 keyword 筛选后 summary 随筛选口径（有命中 1/3.00/1.00；无命中 0/0.00/0.00）',
    await checkSummaryValues(page, {
      withCount: '1',
      withMod: '3.00',
      withMissed: '1.00',
      withoutCount: '0',
      withoutMod: '0.00',
      withoutMissed: '0.00'
    })
  );
  // 重置 → 清 keyword 回全量口径第一页
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await page.locator('tbody').getByText('会员积分商城').waitFor({ timeout: 10000 });
  await sleep(300);
  const resetFlyParams = queryOf(statsCalls().at(-1));
  h.check(
    '飞轮重置后不带 keyword、恢复全量 25 行与全量 summary',
    resetFlyParams.get('keyword') === null &&
      resetFlyParams.get('page') === '1' &&
      (await page.locator('tbody tr').count()) === 10 &&
      ((await page.locator('.n-pagination').textContent()) ?? '').includes('25') &&
      (await checkSummaryValues(page, FULL_SUMMARY_EXPECTED)),
    statsCalls().at(-1)?.query
  );
  // projectName 点击跳项目详情
  await page.locator('tbody tr').first().locator('.flywheel-project-link').click();
  await page.waitForURL(/\/aiplatform\/project\/7392120209100200009$/, { timeout: 15000 });
  await page.locator('.aiplatform-project-detail-page').waitFor({ timeout: 15000 });
  h.check('飞轮 projectName 点击跳项目详情（/aiplatform/project/:projectId）', new URL(page.url()).pathname === '/aiplatform/project/7392120209100200009');
  await page.goto(`${BASE}/aiplatform/knowledge?tab=flywheel`);
  await page.locator(WITH_HIT_CARD).waitFor({ timeout: 10000 });
  await page.locator('tbody tr').first().waitFor({ timeout: 10000 });
  await sleep(400);
  h.check('返回飞轮页签恢复全量口径（10 行首屏＋全量 summary）',
    (await page.locator('tbody tr').count()) === 10 && (await checkSummaryValues(page, FULL_SUMMARY_EXPECTED)));

  /* ================= 8. 飞轮翻页与改页大小：1-based 分页 ＋ summary 全量口径不变 ================= */
  // 翻至第 2 页（size=10 → items[10..19]）
  await page.locator('.n-pagination-item', { hasText: /^2$/ }).click();
  await page.locator('tbody').getByText('人事考勤核对表').waitFor({ timeout: 10000 });
  const p2FlyParams = queryOf(statsCalls().at(-1));
  h.check('翻第 2 页发送 page=2&size=10（1-based，无 sort）',
    p2FlyParams.get('page') === '2' && p2FlyParams.get('size') === '10' && p2FlyParams.get('sort') === null,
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
  await page.locator('tbody').getByText('教研备课知识库').waitFor({ timeout: 10000 });
  const size20FlyParams = queryOf(statsCalls().at(-1));
  h.check('改页大小 20 发送 page=1&size=20 且呈现 20 行',
    size20FlyParams.get('page') === '1' &&
      size20FlyParams.get('size') === '20' &&
      (await page.locator('tbody tr').count()) === 20,
    `query=${statsCalls().at(-1)?.query}, rows=${await page.locator('tbody tr').count()}`);
  h.check('改页大小后 summary 全量口径不变', await checkSummaryValues(page, FULL_SUMMARY_EXPECTED));

  // 全程所有请求均不带 sort 参数
  h.check('全程零 sort 查询参数', statsCalls().every(c => queryOf(c).get('sort') === null));

  /* ================= 9. 飞轮空数据返回零值（不报错） ================= */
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

  /* ================= 10. 飞轮错误透传（400 框架信封 → toast 原文，无重试死循环） ================= */
  const countBeforeErr = statsCalls().length;
  state.failNextFlywheelStats = true;
  await page.getByRole('button', { name: /刷\s*新/ }).click();
  const errMsgs = await waitForMessage(page, msgs => msgs.some(m => m.includes('Parameter validation failed')));
  await sleep(400);
  h.check('400 错误透传 toast 原文「Parameter validation failed」', Boolean(errMsgs));
  h.check('失败后仅发 1 次请求（无重试死循环）', statsCalls().length === countBeforeErr + 1,
    `before=${countBeforeErr}, after=${statsCalls().length}`);

  // 刷新保留：?tab=flywheel 直达，刷新后仍在飞轮三个数页签并重新加载统计
  const statsBeforeReload = statsCalls().length;
  await page.reload();
  await page.locator(WITH_HIT_CARD).waitFor({ timeout: 10000 });
  await sleep(400);
  h.check(
    '刷新保留页签（URL tab=flywheel 且激活「飞轮三个数」）并重新加载统计',
    new URL(page.url()).searchParams.get('tab') === 'flywheel' &&
      (await activeTabText(page)) === '飞轮三个数' &&
      statsCalls().length > statsBeforeReload
  );

  /* ================= 11. 权限门控（缺 admin:aiplatform:knowledge:read：三读口零请求＋403 无权提示） ================= */
  const noPermContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const noPermPage = await noPermContext.newPage();
  const noPermMock = await installAiplatformMocks(noPermPage, {
    order: orderFixtures,
    project: projectFixtures,
    knowledge: knowledgeFixtures,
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
  // 切到飞轮页签深链（同理）：无读码时整页 403、不挂载任何页签
  await noPermPage.goto(`${BASE}/aiplatform/knowledge?tab=flywheel`);
  await noPermPage.getByText(/admin:aiplatform:knowledge:read/).waitFor({ timeout: 10000 });
  await sleep(400);
  const noPermKnowledgeCalls = noPermMock.calls.filter(
    c =>
      c.path === '/aiplatform/knowledge-health' ||
      c.path === '/aiplatform/knowledge-retrievals' ||
      c.path === '/aiplatform/flywheel-stats' ||
      c.path === '/aiplatform/projects'
  );
  h.check(
    '无 knowledge:read 码：三读口与项目清单零请求且呈现 403 无权提示（无健康卡／无飞轮统计）',
    noPermKnowledgeCalls.length === 0 &&
      (await noPermPage.locator(HEALTH_CARD).count()) === 0 &&
      (await noPermPage.locator(WITH_HIT_CARD).count()) === 0,
    `calls=${JSON.stringify(noPermKnowledgeCalls.map(c => c.path))}`
  );
  // 默认首签同样 403（无码不挂载任一页签）
  await noPermPage.goto(`${BASE}/aiplatform/knowledge`);
  await noPermPage.getByText(/admin:aiplatform:knowledge:read/).waitFor({ timeout: 10000 });
  await sleep(400);
  const noPermDefaultCalls = noPermMock.calls.filter(
    c =>
      c.path === '/aiplatform/knowledge-health' ||
      c.path === '/aiplatform/knowledge-retrievals' ||
      c.path === '/aiplatform/flywheel-stats' ||
      c.path === '/aiplatform/projects'
  );
  h.check(
    '无 knowledge:read 码：默认首签页同样零请求＋403（不渲染命中留痕表、不发项目清单）',
    noPermDefaultCalls.length === 0 && (await noPermPage.locator('tbody tr').count()) === 0,
    `calls=${JSON.stringify(noPermDefaultCalls.map(c => c.path))}`
  );
  await noPermContext.close();

  return h.summary('aiplatform-knowledge E2E');
}

main()
  .catch(err => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
  });
