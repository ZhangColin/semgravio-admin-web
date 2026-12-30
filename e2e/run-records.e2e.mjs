/**
 * AI 平台生成过程统计域 E2E（#121 验收；#144 追平）——headless Chrome（playwright-core 系统 channel，免下载浏览器）
 * + page.route 全量 mock（fixtures 派生自 /v3/api-docs，见 support/run-records-fixtures.mjs）。
 *
 * #144 追平验收：errors 的 byProject[] 补 projectName 呈现（缺档 null 如实降级只显 projectId）；
 * 筛选条 projectId 从文本输入改可搜索项目下拉（选项源 GET /aiplatform/projects 远程搜索，
 * 提交 projectId 精确、清空不传，仅 errors 口携带）。
 *
 * 覆盖验收（#121，BFF #147 镜像 aiplatform #677/#682/#683）：
 * - 菜单叶 340（V30 种子「生成过程统计」，icon carbon:analytics）侧栏可见、路由 /aiplatform/run/records 可达
 * - 一页多视图五聚合口同发：窗口缺省（零 from/to 参数＝服务端近 7 天）、生效窗口回显（回执 from/to）
 * - 错误类别表（类别中文名＋码、总次数/涉及项目数/恢复次数/白烧时间近似）＋按项目分布 tag（点击下钻）
 *   ＋未归类排前文案
 * - 失控苗头三信号三态：有率 17.00% / 真 0.00%（runs>0） / 分母 0＝「—」不伪装 0%
 * - 耗时结构：四桶条形（值＋占比）＋命令动作分布降序＋交回次数；全 HTML 条形（canvas 外——DOM 可断言）
 * - 分位数：时长中位/p90（ms→分）＋费用按币种各算；空窗＝runs 0＋「—」＋空对象（不伪装）
 * - 按日汇总表：日期升序、结束方式分桶（含 unknown 老档桶）、无费用日如实空
 * - 逐场下钻抽屉：kind=5/8、stats 摘要 chips（runType/版本戳/时长/调用数）＋错误类别 tag＋老档行
 *   stats null「老档无统计」如实呈现＋ending null「—」
 * - 筛选：from/to（yyyy-MM-dd 闭区间）/runType/version 五口同绑；projectId＋runKind 仅 errors 口携带
 * - 错误透传 toast 无重试死循环；权限码 admin:aiplatform:run-records:read 门控（无码零请求＋403）
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/run-records.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as projectFixtures from './support/project-fixtures.mjs';
import * as runRecordsFixtures from './support/run-records-fixtures.mjs';

const BASE = 'http://localhost:3001';
const PAGE_URL = `${BASE}/aiplatform/run/records`;
const CARDS = {
  errors: '.run-errors-card',
  signals: '.run-signals-card',
  time: '.run-time-card',
  dist: '.run-dist-card',
  daily: '.run-daily-card'
};
const AGGREGATE_PATHS = [
  '/aiplatform/run-records/errors',
  '/aiplatform/run-records/signals',
  '/aiplatform/run-records/time-breakdown',
  '/aiplatform/run-records/distributions',
  '/aiplatform/run-records/daily'
];

const h = createHarness();
let browser = null;

/** Naive daterange（pair input 按内容自适应宽——空 input 宽 0 不可点）：click 聚焦后键盘输入，
 *  Tab 跳至止日再输入，Enter 落定（探测实证 input0/input1 均吃到值）。 */
async function fillDateRange(page, start, end) {
  const rangeInputs = page.locator('.n-date-picker input');
  await rangeInputs.nth(0).click();
  await page.keyboard.type(start);
  await page.keyboard.press('Tab');
  await page.keyboard.type(end);
  await page.keyboard.press('Enter');
}

/** 可搜索项目下拉：点开 → 输入关键词 → 选目标项（#144；照素材域 pickProject 先例）。 */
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

async function main() {
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-run-records E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, {
    order: orderFixtures,
    project: projectFixtures,
    runRecords: runRecordsFixtures
  });
  const queryOf = call => new URLSearchParams(call?.query ?? '');
  const aggCalls = (path, since = 0) =>
    calls.slice(since).filter(c => c.method === 'GET' && c.path === path);

  /* ================= 1. 登录 → 侧栏「生成过程统计」菜单（V30 种子 340）→ 直达页面 ================= */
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
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「生成过程统计」叶子（V30 种子 340）', menuItemTexts.some(t => t.includes('生成过程统计')));

  await page.goto(PAGE_URL);
  await page.locator(CARDS.errors).waitFor({ timeout: 10000 });
  h.check('落 /aiplatform/run/records 且五视图卡片渲染', page.url().includes('/aiplatform/run/records'));

  /* ================= 2. 首屏五聚合口同发（缺省窗口零参数）＋生效窗口回显 ================= */
  await sleep(600);
  const firstErrorsParams = queryOf(aggCalls('/aiplatform/run-records/errors')[0]);
  h.check(
    '五聚合口各发一次、缺省窗口零 from/to/runType/version 参数',
    AGGREGATE_PATHS.every(p => aggCalls(p).length === 1) &&
      ['from', 'to', 'runType', 'version', 'projectId', 'runKind'].every(k => firstErrorsParams.get(k) === null),
    `actual=${JSON.stringify(calls.filter(c => c.path.startsWith('/aiplatform/run-records')).map(c => c.path))}`
  );

  const windowText = (await page.locator('.run-effective-window').textContent()) ?? '';
  h.check(
    '生效窗口回显回执 from/to（yyyy-MM-dd 闭区间）',
    /\d{4}-\d{2}-\d{2}\s*~\s*\d{4}-\d{2}-\d{2}/.test(windowText),
    `window=${windowText}`
  );
  // #144 项目下拉（ProjectSelect）挂载即拉项目清单作选项源
  const mountProjectCall = calls.find(c => c.method === 'GET' && c.path === '/aiplatform/projects');
  h.check(
    '项目下拉选项源＝GET /aiplatform/projects（首屏 page=1&size=20）',
    Boolean(mountProjectCall) &&
      queryOf(mountProjectCall).get('page') === '1' &&
      queryOf(mountProjectCall).get('size') === '20' &&
      queryOf(mountProjectCall).get('keyword') === null,
    mountProjectCall?.query
  );

  /* ================= 3. 错误类别视图：行五件＋按项目分布＋未归类排前文案 ================= */
  const errorsCard = page.locator(CARDS.errors);
  await errorsCard.locator('tbody tr').first().waitFor({ timeout: 10000 });
  const errorRows = errorsCard.locator('tbody tr');
  const row0Text = (await errorRows.nth(0).textContent()) ?? '';
  const row0Cells = await errorRows.nth(0).locator('td').allTextContents();
  h.check(
    '错误类别首行（timeout）：中文名＋码＋总次数 40＋涉及项目 2＋恢复 29＋白烧 1.3 时',
    row0Text.includes('bash 执行超时') &&
      row0Text.includes('timeout') &&
      row0Cells[1]?.trim() === '40' &&
      row0Cells[2]?.trim() === '2' &&
      row0Cells[3]?.trim() === '29' &&
      (row0Cells[4] ?? '').includes('1.3 时'),
    `cells=${JSON.stringify(row0Cells)}`
  );
  const row0Projects = (await errorRows.nth(0).textContent()) ?? '';
  h.check(
    '首行按项目分布双 tag（教研备课知识库 ×30 / 校园社团招新小程序 ×10）且可点击下钻',
    row0Projects.includes(runRecordsFixtures.DRILL_PROJECT_NAME) &&
      row0Projects.includes(runRecordsFixtures.DRILL_PROJECT_ID) &&
      row0Projects.includes('30') &&
      row0Projects.includes(runRecordsFixtures.SECOND_PROJECT_NAME) &&
      row0Projects.includes(runRecordsFixtures.SECOND_PROJECT_ID) &&
      row0Projects.includes('10'),
    row0Projects
  );
  // #144 byProject tag 补 projectName：项目名 + 项目 ID + 次数同 tag
  const drillTag = errorsCard.locator('.run-project-tag', { hasText: runRecordsFixtures.DRILL_PROJECT_ID }).first();
  h.check(
    'byProject tag 呈现 projectName（.run-project-name＝教研备课知识库）与 projectId 成对',
    (await drillTag.locator('.run-project-name').count()) === 1 &&
      (await drillTag.locator('.run-project-name').innerText()).trim() === runRecordsFixtures.DRILL_PROJECT_NAME &&
      (await drillTag.innerText()).includes(runRecordsFixtures.DRILL_PROJECT_ID) &&
      (await drillTag.innerText()).includes('30'),
    await drillTag.innerText()
  );
  const unclassifiedText = (await errorsCard.textContent()) ?? '';
  h.check(
    '未归类排前文案两条（bash · command not found ×3 / write_file · disk quota exceeded ×2）',
    unclassifiedText.includes('bash') &&
      unclassifiedText.includes('command not found') &&
      unclassifiedText.includes('3') &&
      unclassifiedText.includes('write_file') &&
      unclassifiedText.includes('disk quota exceeded'),
    unclassifiedText.slice(0, 400)
  );

  /* ================= 4. 失控苗头三信号三态（有率 / 真 0% / 分母 0 null） ================= */
  const signalsCard = page.locator(CARDS.signals);
  await signalsCard.getByText('重复提醒').waitFor({ timeout: 10000 });
  const signalsText = (await signalsCard.textContent()) ?? '';
  h.check(
    '重复提醒 7/42 ＋ 17.00%（有率态）',
    signalsText.includes('重复提醒') && signalsText.includes('7') && signalsText.includes('42') && signalsText.includes('17.00%'),
    signalsText
  );
  h.check(
    '最长连错 0/42 ＋ 0.00%（真 0%——区别于分母 0 的「-」）',
    signalsText.includes('0.00%'),
    signalsText
  );
  const stuckTile = signalsCard.locator('.run-signal-tile').nth(2);
  const stuckText = (await stuckTile.textContent()) ?? '';
  h.check(
    '清单单项卡 0/0 ＋「-」（分母 0＝rate null 不伪装 0%）',
    stuckText.includes('0') && stuckText.includes('-') && !stuckText.includes('%'),
    stuckText
  );

  /* ================= 5. 耗时结构：四桶条形＋命令分布降序＋交回 ================= */
  const timeCard = page.locator(CARDS.time);
  await timeCard.locator('.run-bar-row').first().waitFor({ timeout: 10000 });
  const timeText = (await timeCard.textContent()) ?? '';
  h.check(
    '四桶条形（模型等待 25.0 分 63.4% / 命令执行 13.3 分 33.8% / 其余工具 50.0 秒 2.1% / 平台开销 15.0 秒 0.6%）',
    timeText.includes('模型等待') &&
      timeText.includes('25.0 分') &&
      timeText.includes('63.4%') &&
      timeText.includes('命令执行') &&
      timeText.includes('13.3 分') &&
      timeText.includes('33.8%') &&
      timeText.includes('平台开销') &&
      timeText.includes('0.6%'),
    timeText.slice(0, 500)
  );
  const actionRows = timeCard.locator('.run-action-bar-row');
  const firstActionText = (await actionRows.first().textContent()) ?? '';
  h.check(
    '命令动作分布毫秒降序（首行＝构建 8.3 分）＋九动作齐全',
    firstActionText.includes('构建') &&
      firstActionText.includes('8.3 分') &&
      (await actionRows.count()) === 9,
    `first=${firstActionText}, count=${await actionRows.count()}`
  );
  h.check(
    '进聚合场数 42＋完成检查交回 17',
    timeText.includes('42') && timeText.includes('17'),
    timeText
  );

  /* ================= 6. 分位数：时长中位/p90＋双币种费用 ================= */
  const distCard = page.locator(CARDS.dist);
  await distCard.getByText('时长中位数').waitFor({ timeout: 10000 });
  const distText = (await distCard.textContent()) ?? '';
  h.check(
    '时长中位 19.1 分＋p90 45.8 分（最近秩法不取平均）＋场数 42',
    distText.includes('19.1 分') && distText.includes('45.8 分') && distText.includes('42'),
    distText
  );
  h.check(
    '费用按币种各算（USD 12 场 0.02/0.03 ＋ CNY 5 场 1.5/2.88）',
    distText.includes('USD') && distText.includes('12') && distText.includes('0.02') && distText.includes('0.03') &&
      distText.includes('CNY') && distText.includes('1.5') && distText.includes('2.88'),
    distText
  );

  /* ================= 7. 按日汇总：升序两日＋结束方式分桶＋无费用日如实空 ================= */
  const dailyCard = page.locator(CARDS.daily);
  await dailyCard.locator('tbody tr').first().waitFor({ timeout: 10000 });
  const dailyRows = dailyCard.locator('tbody tr');
  const day0Text = (await dailyRows.nth(0).textContent()) ?? '';
  const day1Text = (await dailyRows.nth(1).textContent()) ?? '';
  h.check(
    '按日两行升序（12-07 在前、12-08 在后）＋首日 unknown 老档桶＋末日双桶',
    day0Text.includes('2026-12-07') && day1Text.includes('2026-12-08') &&
      day0Text.includes('未记录') &&
      day1Text.includes('自然完成') && day1Text.includes('2') && day1Text.includes('平台中断') && day1Text.includes('1'),
    `day0=${day0Text}, day1=${day1Text}`
  );
  h.check(
    '首日无费用如实空（不伪装 0）＋末日 USD 0.012＋总用时 1.0 时/10.0 分',
    !day0Text.includes('USD') && day0Text.includes('10.0 分') && day1Text.includes('USD') && day1Text.includes('0.012') && day1Text.includes('1.0 时'),
    `day0=${day0Text}, day1=${day1Text}`
  );

  /* ================= 8. 筛选：窗口五口同绑＋runType 变体＋errors 专属 projectId/runKind ================= */
  // 8.1 显式窗口 → 五口 from/to 同绑
  const beforeWindow = calls.length;
  await fillDateRange(page, '2026-12-07', '2026-12-08');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  const windowCalls = calls.slice(beforeWindow).filter(c => AGGREGATE_PATHS.includes(c.path) && c.method === 'GET');
  h.check(
    '显式窗口（2026-12-07~12-08 闭区间）五口 from/to 同绑',
    windowCalls.length === 5 &&
      windowCalls.every(c => {
        const q = queryOf(c);
        return q.get('from') === '2026-12-07' && q.get('to') === '2026-12-08';
      }),
    `actual=${JSON.stringify(windowCalls.map(c => c.query))}`
  );

  // 8.2 runType=generate 显式选择 → 五口同绑（显式值不同于缺省）
  const beforeRunType = calls.length;
  await page.locator('.run-run-type-select').click();
  await page.locator('.n-base-select-option', { hasText: '首建' }).click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  const runTypeCalls = calls.slice(beforeRunType).filter(c => AGGREGATE_PATHS.includes(c.path) && c.method === 'GET');
  h.check(
    'runType=generate 五口同绑',
    runTypeCalls.length === 5 && runTypeCalls.every(c => queryOf(c).get('runType') === 'generate'),
    `actual=${JSON.stringify(runTypeCalls.map(c => c.query))}`
  );

  // 8.3 runType=fix → errors 返回筛选变体（file_not_found 单行——数据随参数真变）
  await page.locator('.run-run-type-select').click();
  await page.locator('.n-base-select-option', { hasText: '迭代' }).click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await errorsCard.getByText('目标文件不存在').waitFor({ timeout: 10000 });
  const fixRowText = (await errorsCard.locator('tbody tr').nth(0).textContent()) ?? '';
  h.check(
    'runType=fix → errors 变体（file_not_found 单行、恢复 6）',
    fixRowText.includes('目标文件不存在') && fixRowText.includes('6'),
    fixRowText
  );
  // #144 项目档案缺档行 projectName=null 如实降级：只显 projectId（不渲染空名占位、×2 计数保留）
  const missingTag = errorsCard.locator('.run-project-tag', { hasText: runRecordsFixtures.MISSING_PROJECT_ID }).first();
  const missingTagText = (await missingTag.innerText()) ?? '';
  h.check(
    'byProject projectName=null 缺档如实降级（只显 projectId＋×2，不渲染 .run-project-name）',
    missingTagText.includes(runRecordsFixtures.MISSING_PROJECT_ID) &&
      missingTagText.includes('2') &&
      (await missingTag.locator('.run-project-name').count()) === 0 &&
      !missingTagText.includes('null'),
    missingTagText
  );
  h.check(
    'runType=fix 变体同名项目 projectName 照常呈现（教研备课知识库 ×4）',
    (await errorsCard.locator('.run-project-tag', { hasText: runRecordsFixtures.DRILL_PROJECT_ID }).innerText()).includes(
      runRecordsFixtures.DRILL_PROJECT_NAME
    )
  );

  // 8.4 version 查无 → 六口空形（不伪装口径）
  await page.getByPlaceholder(/版本戳/).fill(runRecordsFixtures.VERSION_NO_MATCH);
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(800);
  const emptyErrorsText = (await errorsCard.textContent()) ?? '';
  const emptySignalsText = (await signalsCard.textContent()) ?? '';
  const emptyTimeText = (await timeCard.textContent()) ?? '';
  const emptyDistText = (await distCard.textContent()) ?? '';
  const emptyDailyRows = await dailyCard.locator('tbody tr').count();
  h.check(
    'version 查无 → errors 空行＋未归类空＋signals 三「-」＋time 全 0＋dist runs 0/「-」＋daily 空表',
    (await errorsCard.locator('tbody tr').count()) === 0 &&
      !emptyErrorsText.includes('command not found') &&
      (emptySignalsText.match(/-/g) ?? []).length >= 3 &&
      emptyTimeText.includes('0') &&
      emptyDistText.includes('0') &&
      emptyDailyRows === 0,
    `errors=${emptyErrorsText.slice(0, 200)}, signals=${emptySignalsText.slice(0, 200)}, dist=${emptyDistText.slice(0, 200)}, dailyRows=${emptyDailyRows}`
  );

  // 8.5 重置 → 回缺省窗口
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await errorsCard.getByText('bash 执行超时').waitFor({ timeout: 10000 });
  const resetCall = calls.filter(c => c.path === '/aiplatform/run-records/errors').at(-1);
  h.check(
    '重置恢复缺省窗口（零筛选参数）且默认数据回归',
    ['from', 'to', 'runType', 'version', 'projectId', 'runKind'].every(k => queryOf(resetCall).get(k) === null),
    `query=${resetCall?.query}`
  );

  // 8.6 projectId（可搜索项目下拉）＋runKind → 仅 errors 携带（其余四口不带）
  const beforeProject = calls.length;
  const projectItem = page.locator('.n-form-item').filter({ hasText: '项目' }).first();
  await pickProject(page, projectItem, '社团', runRecordsFixtures.SECOND_PROJECT_NAME);
  const projectSearchCall = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/projects').at(-1);
  h.check(
    '项目下拉远程搜索走 GET /aiplatform/projects?keyword=社团',
    Boolean(projectSearchCall) && queryOf(projectSearchCall).get('keyword') === '社团',
    projectSearchCall?.query
  );
  h.check(
    '项目下拉选中后回显项目名（校园社团招新小程序）',
    ((await projectItem.locator('.n-base-selection').innerText()) ?? '').includes(runRecordsFixtures.SECOND_PROJECT_NAME),
    (await projectItem.locator('.n-base-selection').innerText()) ?? ''
  );
  await page.locator('.run-kind-select').click();
  await page.locator('.n-base-select-option', { hasText: '失败留账' }).click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  const projectCalls = calls.slice(beforeProject).filter(c => AGGREGATE_PATHS.includes(c.path) && c.method === 'GET');
  const errorsCall = projectCalls.find(c => c.path === '/aiplatform/run-records/errors');
  const others = projectCalls.filter(c => c.path !== '/aiplatform/run-records/errors');
  h.check(
    'projectId（精确）＋runKind=8 仅 errors 口携带（其余四口不带）',
    Boolean(errorsCall) &&
      queryOf(errorsCall).get('projectId') === runRecordsFixtures.SECOND_PROJECT_ID &&
      queryOf(errorsCall).get('runKind') === '8' &&
      others.every(c => queryOf(c).get('projectId') === null && queryOf(c).get('runKind') === null),
    `errors=${errorsCall?.query}, others=${JSON.stringify(others.map(c => c.query))}`
  );
  h.check(
    'projectId＋runKind 筛选后 errors 返回变体（项目名照常呈现）',
    ((await errorsCard.locator('tbody tr').first().textContent()) ?? '').includes(runRecordsFixtures.SECOND_PROJECT_NAME),
    (await errorsCard.textContent()) ?? ''
  );

  // 8.7 清空项目下拉 → 搜索不带 projectId（清空不传；runKind 保留）
  const beforeClearProject = calls.length;
  const projectSelection = projectItem.locator('.n-base-selection').first();
  await projectSelection.hover();
  await projectSelection.locator('.n-base-clear').click({ force: true });
  await sleep(300);
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  const clearedErrorsCall = calls
    .slice(beforeClearProject)
    .find(c => c.method === 'GET' && c.path === '/aiplatform/run-records/errors');
  h.check(
    '项目下拉清空后搜索不带 projectId（清空不传；runKind=8 保留）',
    Boolean(clearedErrorsCall) &&
      queryOf(clearedErrorsCall).get('projectId') === null &&
      queryOf(clearedErrorsCall).get('runKind') === '8',
    clearedErrorsCall?.query
  );

  /* ================= 9. 逐场下钻抽屉（byProject 点击 → 分页表＋stats 摘要＋老档如实） ================= */
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await errorsCard.getByText('bash 执行超时').waitFor({ timeout: 10000 });
  await errorsCard.locator('.run-project-tag', { hasText: runRecordsFixtures.DRILL_PROJECT_ID }).first().click();
  const drawer = page.locator('.run-project-drawer');
  await drawer.locator('tbody tr').first().waitFor({ timeout: 10000 });
  const drawerRun0 = (await drawer.locator('tbody tr').nth(0).textContent()) ?? '';
  h.check(
    '下钻首行（新档）：runId/kind 工作总结/自然完成/接着做/首建·版本戳·19.1 分·42 次/错误类别双 tag',
    drawerRun0.includes('6750001') &&
      drawerRun0.includes('工作总结') &&
      drawerRun0.includes('自然完成') &&
      drawerRun0.includes('接着做') &&
      drawerRun0.includes('首建') &&
      drawerRun0.includes('e14b9c02') &&
      drawerRun0.includes('19.1 分') &&
      drawerRun0.includes('42') &&
      drawerRun0.includes('timeout') &&
      drawerRun0.includes('file_not_found'),
    drawerRun0
  );
  const drawerRun1 = (await drawer.locator('tbody tr').nth(1).textContent()) ?? '';
  h.check('次行（fix 失败留账）：平台中断＋未接着做「—」', drawerRun1.includes('失败留账') && drawerRun1.includes('平台中断'), drawerRun1);
  const drawerRun2 = (await drawer.locator('tbody tr').nth(2).textContent()) ?? '';
  h.check(
    '第三行（#677 前老档）：stats null「老档无统计」＋ending「-」不伪装',
    drawerRun2.includes('老档无统计') && drawerRun2.includes('-') && !drawerRun2.includes('e14b9c02'),
    drawerRun2
  );
  const drillCalls = calls.filter(c => c.path.startsWith('/aiplatform/run-records/projects/'));
  h.check(
    '下钻 GET /projects/{DRILL_PROJECT_ID}（page=1、size 缺省）且分页 total 3',
    drillCalls.length === 1 &&
      drillCalls[0].path.endsWith(`/projects/${runRecordsFixtures.DRILL_PROJECT_ID}`) &&
      queryOf(drillCalls[0]).get('page') === '1' &&
      (await drawer.locator('tbody tr').count()) === 3,
    `calls=${JSON.stringify(drillCalls.map(c => `${c.path}${c.query}`))}`
  );
  await page.keyboard.press('Escape');
  await sleep(300);

  /* ================= 10. 错误透传（500 上游错 toast 无重试死循环） ================= */
  const errCountBefore = calls.filter(c => c.path === '/aiplatform/run-records/errors').length;
  state.failNextRunRecordsStats = true;
  await errorsCard.getByRole('button', { name: /刷\s*新/ }).click();
  const errMsgs = await waitForMessage(page, msgs => msgs.some(m => m.includes('生成过程统计上游暂不可用')));
  await sleep(400);
  const errCountAfter = calls.filter(c => c.path === '/aiplatform/run-records/errors').length;
  h.check('errors 500 透传 toast 原文「生成过程统计上游暂不可用」', Boolean(errMsgs));
  h.check('透传失败后仅发 1 次请求（无重试死循环）', errCountAfter === errCountBefore + 1, `before=${errCountBefore}, after=${errCountAfter}`);

  /* ================= 11. 权限门控（缺 run-records:read：零请求＋403 无权提示） ================= */
  const noPermContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const noPermPage = await noPermContext.newPage();
  const noPermMock = await installAiplatformMocks(noPermPage, {
    order: orderFixtures,
    runRecords: runRecordsFixtures,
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
  await noPermPage.getByText(/admin:aiplatform:run-records:read/).waitFor({ timeout: 10000 });
  await sleep(400);
  const noPermRunCalls = noPermMock.calls.filter(c => c.path.startsWith('/aiplatform/run-records'));
  h.check(
    '无 run-records:read 码：零 run-records 请求且呈现 403 无权提示',
    noPermRunCalls.length === 0 && (await noPermPage.locator(CARDS.errors).count()) === 0,
    `calls=${JSON.stringify(noPermRunCalls.map(c => c.path))}`
  );
  await noPermContext.close();

  return h.summary('aiplatform-run-records E2E');
}

main()
  .catch(err => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
  });
