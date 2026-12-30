/**
 * AI 平台沉淀草稿域 E2E（#102 初建；#119 增量验收；#143 追平）——headless Chrome（playwright-core
 * 系统 channel）+ page.route 全量 mock（fixtures 派生自 admin :8081 `/v3/api-docs`，见
 * support/sediment-draft-fixtures.mjs）。
 *
 * #143 追平验收：行与详情补 projectName（保留 sourceProjectName）；keyword 标题包含匹配（购物车 → s2）；
 * 项目筛选改可搜索项目下拉（选项源 GET /aiplatform/projects，提交 projectId 精确、清空不传）；
 * projectName／来源项目名可点击跳项目详情（非空时）；读码 sediment-draft:read 门控（无码零请求＋403）；
 * 写码 sediment-draft:write 门控（仅读无三键、零写请求）。
 *
 * 覆盖验收（#102/#119）：标注队列四过滤＋分页（缺省待办优先 status=1、可切全部看终态留档；行含
 * 血统三件/slot 三把 main·executor·refinement 含「事后提炼」/项目名 projectName/来源回溯四件
 * sourceProjectName·sourceVersionNo·sourceCommitHash·sourceSentence 含存量 null 如实/scanVerdict
 * tag/status/创建时刻；inflightSlot 不在场）/ 详情抽屉（基本信息含项目名＋来源回溯四件＋存量 null
 * 如实＋无 inflightSlot＋正文全文 markdown 照 PRD 面 pre 直读＋payload 恒空占位＋scanFindings 七键
 * 投影＋终态留痕四件——在途「待审」/终态回填）/ 激活（$dialog 升格说明、文案红线不含「可检索」
 * 暗示；无请求体；成功 toast 同红线口径）/ 拒绝（modal reason 必填前端拦截、服务端空白 400 KNW_010
 * 兜底）/ 改标签（下拉三类＋同类别幂等 no-op；无在途名额上限与 KNW_012；失败透传 toast＋无条件刷新）/
 * 三键按钮态随行 status 驱动（终态置灰）＋失败链透传 toast＋无条件刷新。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/sediment-draft.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, gridValue, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as projectFixtures from './support/project-fixtures.mjs';
import * as sedimentFixtures from './support/sediment-draft-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ROW = '.n-data-table-tbody .n-data-table-tr';
/** 草稿靶（fixtures 单一事实源）：s1 激活+改标签成功靶（refinement＋四件全值）/ s2 拒绝靶（main＋存量全 null＋findings 两条）/
 *  s6 只读详情靶（refinement＋四件全值＋findings 一条）/ s5 已拒绝终态靶。 */
const ACTIVATE_ID = sedimentFixtures.ACTIVATE_ID;
const REJECT_ID = sedimentFixtures.REJECT_ID;
const DRAWER_ID = sedimentFixtures.DRAWER_ID;
const REJECTED_ID = sedimentFixtures.REJECTED_ID;
const PROJECT_A = sedimentFixtures.PROJECT_A;
const PROJECT_B = sedimentFixtures.PROJECT_B;

const h = createHarness();

/** 浏览器引用提升（main 的 finally 要收口关闭；不关闭会挂住 node 事件循环）。 */
let browser = null;

/** 取 calls 里最后一条标注队列 GET（筛选/分页断言用）。 */
function lastListCall(calls) {
  return calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/sediment-drafts').at(-1);
}

/** 取 calls 里最后一条项目清单 GET（项目下拉选项源断言用）。 */
function lastProjectCall(calls) {
  return calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/projects').at(-1);
}

/** 队列 GET 计数（无条件刷新断言锚）。 */
function listCount(calls) {
  return calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/sediment-drafts').length;
}

/** LocalDateTime（无 Z 墙上时钟北京时间）→ 显示形 'YYYY-MM-DD HH:mm:ss'（formatDateTime 原样直显不折算）。 */
function localFmt(localDateTime) {
  return localDateTime.replace('T', ' ');
}

/** 在行/抽屉内点指定动作小钮（本页三键为行内直钮，非下拉）。 */
async function clickRowButton(scoped, label) {
  await scoped.getByRole('button', { name: new RegExp(`^${label.replace(/[()]/g, '\\$&')}\\s*$`) }).click();
}

/** 等表格刷新稳定（写后 600ms 内列表 GET 已回、行数可断言）。 */
async function settle() {
  await sleep(700);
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

async function main() {
  // ---- 前置：dev server 须在 :3001（CORS 只放行 3001，残留旧 server 会顺延 3002） ----
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-sediment-draft E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  // order fixtures 一并挂载（域间关联先例）；#143 project fixtures 挂项目下拉选项源与项目详情跳转靶
  const { calls, state } = await installAiplatformMocks(page, {
    order: orderFixtures,
    project: projectFixtures,
    sedimentDraft: sedimentFixtures
  });

  /* ================= 1. 登录 → 侧栏「数据标注」叶点亮 → 直达标注页 ================= */
  await login(page);
  // #134 登录默认落 /workbench（AI 平台目录非当前路径默认折叠）——展开后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  // #135 二级目录分组：展开「内容与知识」目录后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('内容与知识', { exact: true }).first().click();
  await sleep(300);
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「数据标注」叶子', menuItemTexts.some(t => t.includes('数据标注')));
  // 菜单→路由跳转与 addRoute 时序竞态（#58 坑与定案）——直达 URL 规避
  await page.goto(`${BASE}/aiplatform/sediment/draft`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/sediment/draft 且队列渲染', page.url().includes('/aiplatform/sediment/draft'));

  /* ================= 2. 缺省待办优先：初始请求 status=1＋分页 1-based；行契约字段（含 projectName） ================= */
  const initialCall = lastListCall(calls);
  h.check(
    '初始请求缺省待办视角（status=1&page=1&size=10，1-based 直传）',
    initialCall?.query.includes('status=1') && initialCall?.query.includes('page=1') && initialCall?.query.includes('size=10'),
    initialCall?.query
  );
  const mountProjectCall = lastProjectCall(calls);
  h.check(
    '项目下拉选项源＝GET /aiplatform/projects（首屏 page=1&size=20）',
    Boolean(mountProjectCall) && mountProjectCall.query.includes('page=1') && mountProjectCall.query.includes('size=20'),
    mountProjectCall?.query
  );
  h.check('待办视角 11 行＝首页 10 行', (await page.locator(ROW).count()) === 10, `实际 ${await page.locator(ROW).count()} 行`);
  h.check('分页总数呈现（共 11 条）', (await page.locator('.n-pagination').textContent()).includes('11'));
  const firstRow = page.locator(ROW).first();
  // 类别端侧映射（CASE＝需求案例）＋标题＋摘要
  h.check('类别映射：CASE →「需求案例」', (await firstRow.getByText('需求案例').count()) > 0);
  h.check('标题/摘要列直读', (await firstRow.getByText('官网改版需求案例').count()) > 0 && (await firstRow.getByText('客户官网改版的需求背景与验收要点沉淀').count()) > 0);
  // 血统三件：projectId/runId mono 直读＋槽位三把端侧映射（main/executor/refinement）
  h.check(
    '血统三件：projectId/runId mono 直读',
    (await firstRow.getByText(PROJECT_A).count()) > 0 && (await firstRow.getByText('run-20261110-0342').count()) > 0
  );
  h.check(
    'projectName 列（项目档案现名）可点击链接：教研备课知识库',
    (await firstRow.locator('.sediment-project-link').count()) === 1 &&
      (await firstRow.locator('.sediment-project-link').innerText()).trim() === '教研备课知识库'
  );
  h.check('槽位端侧映射（refinement＝事后提炼）', (await firstRow.getByText('事后提炼').count()) > 0);
  const rejectRow = page.locator(ROW).filter({ hasText: '电商购物车功能模块' });
  h.check('槽位端侧映射（main＝主智能体）', (await rejectRow.getByText('主智能体').count()) > 0);
  const memberRow = page.locator(ROW).filter({ hasText: '会员体系需求案例' });
  h.check('槽位端侧映射（executor＝run 执行体）', (await memberRow.getByText('run 执行体').count()) > 0);
  // 来源回溯四件：s1 全有值（项目名/vN/提交哈希/原句）；s2 存量行全 null 如实占位「—」（不臆造 v0）
  h.check(
    '来源回溯四件清单行（s1 全值：宠物店官网 / v2 / commit / 原句）',
    (await firstRow.getByText('宠物店官网').count()) > 0 &&
      (await firstRow.getByText('v2', { exact: true }).count()) > 0 &&
      (await firstRow.getByText('a1b2c3d4e5f67890').count()) > 0 &&
      (await firstRow.getByText('把顶部导航栏改成深绿色，加上预约入口按钮').count()) > 0
  );
  h.check(
    '来源项目名列为可点击链接（s1 来源快照「宠物店官网」；与项目名并存）',
    (await firstRow.locator('.sediment-source-project-link').count()) === 1 &&
      (await firstRow.locator('.sediment-source-project-link').innerText()).trim() === '宠物店官网'
  );
  h.check(
    '来源回溯四件存量 null 如实占位（s2 四格「—」、零 v0）＋projectName 缺档 null 如实「—」且不可点',
    (await rejectRow.getByText('—', { exact: true }).count()) >= 5 &&
      (await rejectRow.getByText('v0').count()) === 0 &&
      (await rejectRow.locator('.sediment-project-link').count()) === 0 &&
      (await rejectRow.locator('.sediment-source-project-link').count()) === 0
  );
  // inflightSlot 已拆：全表无「在途名额」列头、零 n/3 tag；「自荐时刻」改「创建时刻」
  const headerText = (await page.locator('.n-data-table-thead').textContent()) ?? '';
  h.check('inflightSlot 不在场（零「在途名额」列头、零 n/3 tag）', !headerText.includes('在途名额') && (await page.locator('.n-data-table-tbody .n-tag', { hasText: /\/3$/ }).count()) === 0, headerText);
  h.check('「采集层自荐」旧称退役：列头「创建时刻」且零「自荐」', headerText.includes('创建时刻') && !headerText.includes('自荐'), headerText);
  // 扫描判定 NTag：SAFE 安全 / CAUTION 注意
  h.check('扫描判定：SAFE →「安全」tag', (await firstRow.locator('.n-tag', { hasText: '安全' }).count()) > 0);
  h.check('扫描判定：CAUTION →「注意」tag', (await rejectRow.locator('.n-tag', { hasText: '注意' }).count()) > 0);
  // 状态列：待办视角恒「在途」tag
  h.check('状态列：在途 tag', (await firstRow.locator('.n-tag', { hasText: '在途' }).count()) > 0);
  // 创建时刻直显（墙上时钟不折算）
  h.check('创建时刻直显', (await firstRow.getByText(localFmt('2026-11-10T15:42:10')).count()) > 0);

  /* ================= 2b. projectName／来源项目名点击跳项目详情 ================= */
  await firstRow.locator('.sediment-project-link').click();
  await page.waitForURL(/\/aiplatform\/project\/7392120209100200009$/, { timeout: 15000 });
  await page.locator('.aiplatform-project-detail-page').waitFor({ timeout: 15000 });
  h.check('列表 projectName 点击跳项目详情（/aiplatform/project/:projectId）', new URL(page.url()).pathname === '/aiplatform/project/7392120209100200009');
  await page.goto(`${BASE}/aiplatform/sediment/draft`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await page.locator(ROW).first().locator('.sediment-source-project-link').click();
  await page.waitForURL(/\/aiplatform\/project\/7392120209100200009$/, { timeout: 15000 });
  await page.locator('.aiplatform-project-detail-page').waitFor({ timeout: 15000 });
  h.check('列表来源项目名点击跳项目详情（同一来源项目 id）', new URL(page.url()).pathname === '/aiplatform/project/7392120209100200009');
  await page.goto(`${BASE}/aiplatform/sediment/draft`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });

  /* ================= 3. 四过滤：切全部 → kind → keyword → 项目下拉（可搜索/精确/清空不传）→ 重置回待办 ================= */
  // 检索卡内控件（按表单项定位：来源项目＝ProjectSelect、类别、状态、关键字）
  const searchCard = page.locator('.n-card').first();
  const projectItem = searchCard.locator('.n-form-item', { hasText: '来源项目' }).first();
  const kindSelect = searchCard.locator('.n-form-item', { hasText: '类别' }).first().locator('.n-base-selection').first();
  const statusSelect = searchCard.locator('.n-form-item', { hasText: '状态' }).first().locator('.n-base-selection').first();
  // 3.1 清除 status（可清空＝全部）——终态行进队、按钮置灰靶
  await statusSelect.hover();
  await statusSelect.locator('.n-base-clear').click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await page.locator(ROW).first().waitFor({ timeout: 5000 });
  await settle();
  h.check('切「全部」：status 参数消失（缺省＝全量含终态）', !(lastListCall(calls)?.query ?? '').includes('status'), lastListCall(calls)?.query);
  h.check('全部视角 15 行（首页 10）', (await page.locator(ROW).count()) === 10 && (await page.locator('.n-pagination').textContent()).includes('15'), `实际 ${await page.locator(ROW).count()} 行`);
  const activatedRow = page.locator(ROW).filter({ hasText: '预约到店需求案例' });
  const rejectedRow = page.locator(ROW).filter({ hasText: '退款审批业务规则' });
  h.check('终态留档行在场：已激活/已拒绝 tag', (await activatedRow.locator('.n-tag', { hasText: '已激活' }).count()) > 0 && (await rejectedRow.locator('.n-tag', { hasText: '已拒绝' }).count()) > 0);
  h.check(
    '终态行三键置灰（重按必 409 KNW_009）',
    (await activatedRow.getByRole('button', { name: /^激\s*活$/ }).isDisabled()) &&
      (await activatedRow.getByRole('button', { name: /^拒\s*绝$/ }).isDisabled()) &&
      (await activatedRow.getByRole('button', { name: /^改\s*标\s*签$/ }).isDisabled())
  );
  // 3.2 kind=CASE（下拉原始值 CASE/MODULE/RULE）
  await kindSelect.click();
  await page.locator('.n-base-select-option', { hasText: 'CASE' }).first().click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await settle();
  h.check('kind=CASE 过滤：query 带.kind=CASE', (lastListCall(calls)?.query ?? '').includes('kind=CASE'), lastListCall(calls)?.query);
  h.check('kind=CASE 命中 6 行（全部视角——含已激活终态 CASE 行）', (await page.locator(ROW).count()) === 6, `实际 ${await page.locator(ROW).count()} 行`);

  // 3.2b keyword 标题包含匹配（购物车 → s2 1 行）
  await kindSelect.hover();
  await kindSelect.locator('.n-base-clear').click();
  await page.getByPlaceholder('标题包含匹配').fill(sedimentFixtures.KEYWORD_MARK);
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await settle();
  let q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    'keyword 标题包含过滤绑定 keyword=购物车 且命中 1 行（电商购物车功能模块）',
    q.get('keyword') === sedimentFixtures.KEYWORD_MARK &&
      (await page.locator(ROW).count()) === 1 &&
      (await page.locator(ROW).first().getByText('电商购物车功能模块').count()) > 0,
    lastListCall(calls)?.query
  );

  // 3.3 项目可搜索下拉：远程搜索「校园社团」→ 选项目 B → 精确过滤
  await page.getByPlaceholder('标题包含匹配').fill('');
  await pickProject(page, projectItem, '校园社团', '校园社团招新小程序');
  const projectSearchCall = lastProjectCall(calls);
  h.check(
    '项目下拉远程搜索走 GET /aiplatform/projects?keyword=校园社团',
    Boolean(projectSearchCall) && projectSearchCall.query.includes('keyword=' + encodeURIComponent('校园社团')),
    projectSearchCall?.query
  );
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await settle();
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('projectId 过滤：query 带 projectId（所选项目 id 精确）', q.get('projectId') === PROJECT_B, lastListCall(calls)?.query);
  h.check('项目 B 全部 7 行（含终态留档）', (await page.locator(ROW).count()) === 7, `实际 ${await page.locator(ROW).count()} 行`);

  // 3.3b 清空项目下拉 → 搜索不带 projectId（清空即不传；验证前先去掉 keyword/kind/status）
  const projectSelection = projectItem.locator('.n-base-selection').first();
  await projectSelection.hover();
  await projectSelection.locator('.n-base-clear').click({ force: true });
  await sleep(300);
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await settle();
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    '项目下拉清空后搜索不带 projectId（其余无过滤，恢复全量 15 行）',
    q.get('projectId') === null && q.get('keyword') === null && q.get('kind') === null && q.get('status') === null &&
      (await page.locator(ROW).count()) === 10 && (await page.locator('.n-pagination').textContent()).includes('15'),
    lastListCall(calls)?.query
  );

  // 3.4 重置：回缺省待办视角
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await settle();
  h.check(
    '重置回缺省待办视角（status=1，无 projectId/keyword）',
    (lastListCall(calls)?.query ?? '').includes('status=1') &&
      !(lastListCall(calls)?.query ?? '').includes('projectId') &&
      !(lastListCall(calls)?.query ?? '').includes('keyword'),
    lastListCall(calls)?.query
  );

  /* ================= 4. 分页：待办 11 行翻第 2 页 → page=2（零 ±1） ================= */
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^2$/ }).click();
  await settle();
  h.check('翻第 2 页请求 page=2（1-based 直传）', (lastListCall(calls)?.query ?? '').includes('page=2'), lastListCall(calls)?.query);
  h.check('第 2 页 1 行（待办共 11）', (await page.locator(ROW).count()) === 1, `实际 ${await page.locator(ROW).count()} 行`);
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^1$/ }).click();
  await settle();

  /* ================= 5. 详情抽屉（s6 在途）：项目名＋来源项目名链接＋四节＋payload 恒空占位＋终态留痕「待审」＋动作条 ================= */
  await page.locator(ROW).filter({ hasText: '订单状态流转业务规则' }).getByRole('button', { name: /详\s*情/ }).click();
  const drawer = page.locator('.n-drawer');
  await drawer.getByText('草稿详情').first().waitFor({ timeout: 5000 });
  await drawer.getByText(sedimentFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
  // 一、基本信息（id mono＝TSID 串＋类别映射＋血统三件含 refinement＝事后提炼＋projectName＋来源回溯四件＋无 inflightSlot）
  h.check('抽屉一节：基本信息（id mono＋类别「业务规则」）', (await drawer.getByText(DRAWER_ID).count()) > 0 && (await drawer.getByText('业务规则').count()) > 0);
  h.check('抽屉一节：血统三件（项目/run mono＋槽位「事后提炼」）', (await drawer.getByText(PROJECT_A).count()) > 0 && (await drawer.getByText('run-20261103-0119').count()) > 0 && (await drawer.getByText('事后提炼').count()) > 0);
  h.check(
    '抽屉一节：项目名可点击链接（教研备课知识库）＋来源项目名可点击链接（餐饮预约小程序）',
    (await gridValue(drawer, '项目名')) === '教研备课知识库' &&
      (await drawer.locator('.sediment-project-link').innerText()).trim() === '教研备课知识库' &&
      (await gridValue(drawer, '来源项目名')) === '餐饮预约小程序' &&
      (await drawer.locator('.sediment-source-project-link').innerText()).trim() === '餐饮预约小程序'
  );
  h.check(
    '抽屉一节：来源回溯四件全值（餐饮预约小程序 / v5 / 9f8e7d6c5b4a3210 / 原句）',
    (await gridValue(drawer, '来源项目名')) === '餐饮预约小程序' &&
      (await gridValue(drawer, '来源版本')) === 'v5' &&
      (await gridValue(drawer, '来源提交')) === '9f8e7d6c5b4a3210' &&
      (await gridValue(drawer, '来源原句')) === '下单超过 15 分钟未支付自动取消并释放库存'
  );
  h.check('抽屉一节：inflightSlot 不在场（零「在途名额」）', (await drawer.getByText('在途名额').count()) === 0);
  // 二、findings 投影（一条七键全：patternId/severity/category/file:line/matchText/description）
  h.check('抽屉二节：findings 一条七键全', (await drawer.getByText('pii-mention').count()) > 0 && (await drawer.getByText('LOW').count()) > 0 && (await drawer.getByText('sediment.md:7').count()) > 0 && (await drawer.getByText('记录参会人手机号').count()) > 0);
  // 三、payload 恒空占位
  h.check('抽屉三节：payload 恒空面占位', (await drawer.getByText('一期恒空面').count()) > 0);
  // 四、正文全文（markdown 照 PRD 面 pre 直读）
  h.check('抽屉四节：正文全文锚点（markdown pre 直读）', (await drawer.getByText('## 使用约束').count()) > 0);
  // 五、终态留痕四件：在途「待审」态
  h.check('终态留痕：在途「待审」态（操作者/时刻/理由三行占位）', (await drawer.getByText('待审', { exact: true }).count()) >= 3);
  // 动作条：三键全在场且可按（在途行）
  h.check(
    '抽屉动作条：激活/拒绝/改标签三钮在场可按',
    !(await drawer.getByRole('button', { name: /^激\s*活$/ }).isDisabled()) &&
      !(await drawer.getByRole('button', { name: /^拒\s*绝$/ }).isDisabled()) &&
      !(await drawer.getByRole('button', { name: /^改\s*标\s*签$/ }).isDisabled())
  );
  // 抽屉内 projectName 链接点击跳项目详情
  await drawer.locator('.sediment-project-link').click();
  await page.waitForURL(/\/aiplatform\/project\/7392120209100200009$/, { timeout: 15000 });
  await page.locator('.aiplatform-project-detail-page').waitFor({ timeout: 15000 });
  h.check('抽屉 projectName 点击跳项目详情', new URL(page.url()).pathname === '/aiplatform/project/7392120209100200009');
  await page.goto(`${BASE}/aiplatform/sediment/draft`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await settle();

  /* ================= 6. 详情抽屉（s5 已拒绝终态）：留痕四件回填＋三键置灰 ================= */
  // 切「全部」看终态留档行
  await statusSelect.hover();
  await statusSelect.locator('.n-base-clear').click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await settle();
  await page.locator(ROW).filter({ hasText: '退款审批业务规则' }).getByRole('button', { name: /详\s*情/ }).click();
  await drawer.getByText('草稿详情').first().waitFor({ timeout: 5000 });
  await drawer.getByText(sedimentFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
  h.check('终态留痕回填：操作者（E2E Mock＋id mono）', (await drawer.getByText('E2E Mock').count()) > 0 && (await drawer.getByText(REJECTED_ID).count()) > 0);
  h.check('终态留痕回填：落定时刻直显', (await drawer.getByText(localFmt('2026-11-05T10:00:00')).count()) > 0);
  h.check('终态留痕回填：拒绝理由原文', (await drawer.getByText('与既有沉淀重叠，证据不足').count()) > 0);
  h.check(
    '终态行抽屉动作条三键置灰',
    (await drawer.getByRole('button', { name: /^激\s*活$/ }).isDisabled()) &&
      (await drawer.getByRole('button', { name: /^拒\s*绝$/ }).isDisabled()) &&
      (await drawer.getByRole('button', { name: /^改\s*标\s*签$/ }).isDisabled())
  );
  await page.keyboard.press('Escape');
  await sleep(600);
  // 回缺省待办视角
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await settle();

  /* ================= 7. 改标签链（s1 CASE→RULE，行内发起）：同类别 no-op → 提交 body → 行类别翻新 ================= */
  const s1Row = page.locator(ROW).filter({ hasText: '官网改版需求案例' });
  await clickRowButton(s1Row, '改标签');
  const modal = page.locator('.n-modal, .n-dialog');
  await modal.getByText('改标签').first().waitFor({ timeout: 5000 });
  // 同类别幂等 no-op：当前类别即 CASE——提交钮禁用（不发请求）
  h.check('同类别幂等 no-op：当前类别提交钮禁用', await modal.getByRole('button', { name: /^改\s*标\s*签$/ }).isDisabled());
  // 选目标类别 RULE（业务规则）
  await modal.locator('.n-base-selection').click();
  await page.locator('.n-base-select-option', { hasText: '业务规则' }).first().click();
  await sleep(300);
  h.check('选异类别后提交钮可点', !(await modal.getByRole('button', { name: /^改\s*标\s*签$/ }).isDisabled()));
  await modal.getByRole('button', { name: /^改\s*标\s*签$/ }).click();
  await sleep(600);
  const relabelCall = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/sediment-drafts/${ACTIVATE_ID}/relabel`).at(-1);
  h.check('改标签 POST body：kind 单字段（RULE）', JSON.parse(relabelCall?.body ?? '{}').kind === 'RULE', relabelCall?.body);
  h.check('改标签成功关窗', !(await modal.isVisible()));
  await settle();
  // 行类别翻新：官网改版行现为「业务规则」（在途名额已拆，无 n/3）
  const s1AfterRelabel = page.locator(ROW).filter({ hasText: '官网改版需求案例' });
  h.check('改标签后行类别翻「业务规则」', (await s1AfterRelabel.getByText('业务规则').count()) > 0);

  /* ================= 8. 激活链（s1 抽屉动作条发起）：$dialog 升格说明（文案红线）→ 无请求体 → 抽屉回读终态 ================= */
  await s1AfterRelabel.getByRole('button', { name: /详\s*情/ }).click();
  await drawer.getByText('草稿详情').first().waitFor({ timeout: 5000 });
  await drawer.getByText(sedimentFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
  await drawer.getByRole('button', { name: /^激\s*活$/ }).click();
  const dialog = page.locator('.n-dialog');
  await dialog.getByText('激活草稿').waitFor({ timeout: 5000 });
  const activateDialogContent = (await dialog.textContent()) ?? '';
  h.check('激活确认框：目标对账＋原样升格说明', activateDialogContent.includes('官网改版需求案例') && activateDialogContent.includes('原样升格'), activateDialogContent.slice(0, 120));
  h.check('文案红线：确认框不暗示「可检索/已入库」', !/可检索|已入库|即可被检索/.test(activateDialogContent), activateDialogContent.slice(0, 120));
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const activateToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已激活')));
  const activateCall = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/sediment-drafts/${ACTIVATE_ID}/activate`).at(-1);
  h.check('激活 POST 无请求体', !activateCall?.body || activateCall.body === '' || activateCall.body === '{}', activateCall?.body);
  h.check('激活成功 toast（升格口径、红线内）', Boolean(activateToast) && !/可检索|已入库/.test(activateToast ?? ''), JSON.stringify(activateToast));
  // 抽屉回读终态：已激活 tag＋操作者留痕（终态行详情仍可查）
  await sleep(800);
  h.check('激活后抽屉回读终态（已激活 tag＋操作者留痕）', (await drawer.locator('.n-tag', { hasText: '已激活' }).count()) > 0 && (await drawer.getByText('E2E Mock').count()) > 0);
  h.check('激活后抽屉三键置灰', await drawer.getByRole('button', { name: /^激\s*活$/ }).isDisabled());
  await page.keyboard.press('Escape');
  await sleep(600);
  await settle();
  // 待办视角刷新：s1 移出（11→10 行，单页）
  h.check('激活后待办清单刷新（10 行单页）', (await page.locator(ROW).count()) === 10, `实际 ${await page.locator(ROW).count()} 行`);

  /* ================= 9. 拒绝链（s2 抽屉动作条发起）：存量来源四件 null＋projectName null 如实 → 必填拦截 → body reason → 抽屉回读终态留痕 ================= */
  await page.locator(ROW).filter({ hasText: '电商购物车功能模块' }).getByRole('button', { name: /详\s*情/ }).click();
  await drawer.getByText('草稿详情').first().waitFor({ timeout: 5000 });
  await drawer.getByText(sedimentFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
  h.check(
    '存量行抽屉项目名与来源回溯四件全 null 如实呈「—」',
    (await gridValue(drawer, '项目名')) === '—' &&
      (await gridValue(drawer, '来源项目名')) === '—' &&
      (await gridValue(drawer, '来源版本')) === '—' &&
      (await gridValue(drawer, '来源提交')) === '—' &&
      (await gridValue(drawer, '来源原句')) === '—'
  );
  // findings 两条：七键全＋缺键跳过（缺键断言收窄到第二张卡片——「类别」与基本信息列名同文）
  const findingCards = drawer.locator('.rounded-8px.border');
  h.check('findings 卡片数＝2', (await findingCards.count()) === 2, `实际 ${await findingCards.count()} 张`);
  h.check('findings 第一条七键全', (await drawer.getByText('external-fetch').count()) > 0 && (await drawer.getByText('sediment.md:12').count()) > 0);
  h.check('findings 缺键跳过：第二条无「类别」行', (await findingCards.nth(1).getByText('类别', { exact: true }).count()) === 0);
  await drawer.getByRole('button', { name: /^拒\s*绝$/ }).click();
  await modal.getByText('拒绝草稿').first().waitFor({ timeout: 5000 });
  const rejectConfirmBtn = modal.getByRole('button', { name: /^拒\s*绝$/ });
  h.check('拒绝理由必填：空白时确认钮禁用（前端拦截）', await rejectConfirmBtn.isDisabled());
  await modal.getByPlaceholder(/拒绝须有据/).fill(sedimentFixtures.REJECT_REASON);
  await sleep(300);
  h.check('填入理由后确认钮可点', !(await rejectConfirmBtn.isDisabled()));
  await rejectConfirmBtn.click();
  await sleep(600);
  const rejectCall = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/sediment-drafts/${REJECT_ID}/reject`).at(-1);
  h.check('拒绝 POST body：reason 终态留档原文', JSON.parse(rejectCall?.body ?? '{}').reason === sedimentFixtures.REJECT_REASON, rejectCall?.body);
  h.check('拒绝成功关窗', !(await modal.isVisible()));
  await sleep(800);
  // 抽屉回读终态留痕：已拒绝 tag＋理由原文
  h.check('拒绝后抽屉回读终态（已拒绝 tag＋理由原文）', (await drawer.locator('.n-tag', { hasText: '已拒绝' }).count()) > 0 && (await drawer.getByText(sedimentFixtures.REJECT_REASON).count()) > 0);
  await page.keyboard.press('Escape');
  await sleep(600);
  await settle();
  h.check('拒绝后待办清单刷新（9 行）', (await page.locator(ROW).count()) === 9, `实际 ${await page.locator(ROW).count()} 行`);

  /* ================= 10. 改标签跨类别无名额上限（b4 MODULE→CASE 直接成功——KNW_012 已拆） ================= */
  await page.locator(ROW).filter({ hasText: '积分商城功能模块' }).getByRole('button', { name: /^改\s*标\s*签$/ }).click();
  await modal.getByText('改标签').first().waitFor({ timeout: 5000 });
  await modal.locator('.n-base-selection').click();
  await page.locator('.n-base-select-option', { hasText: '需求案例' }).first().click();
  await sleep(300);
  await modal.getByRole('button', { name: /^改\s*标\s*签$/ }).click();
  const b4RelabelToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已改标签为')));
  h.check('无在途名额上限：b4 MODULE→CASE 直接成功（零 KNW_012）', Boolean(b4RelabelToast), JSON.stringify(b4RelabelToast));
  await settle();
  h.check('b4 行类别翻「需求案例」', (await page.locator(ROW).filter({ hasText: '积分商城功能模块' }).getByText('需求案例').count()) > 0);

  /* ================= 10b. 改标签失败链（failNext 注入 409 KNW_009）：透传 toast＋留窗＋无条件刷新 ================= */
  const listGetsBeforeRelabel = listCount(calls);
  state.failNextSedimentRelabel = true;
  await clickRowButton(page.locator(ROW).filter({ hasText: '消息中心功能模块' }), '改标签');
  await modal.getByText('改标签').first().waitFor({ timeout: 5000 });
  await modal.locator('.n-base-selection').click();
  await page.locator('.n-base-select-option', { hasText: '业务规则' }).first().click();
  await sleep(300);
  await modal.getByRole('button', { name: /^改\s*标\s*签$/ }).click();
  const injectedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('KNW_009')));
  h.check('改标签失败透传 provider message（KNW_009）且无 KNW_012 满额提示', Boolean(injectedToast) && (await modal.getByText('目标类别在途已满').count()) === 0, JSON.stringify(injectedToast));
  h.check('失败留窗可修正（不关不吞）', await modal.isVisible());
  await settle();
  h.check('改标签失败后无条件刷新队列（GET +1）', listCount(calls) === listGetsBeforeRelabel + 1, `before ${listGetsBeforeRelabel} after ${listCount(calls)}`);
  await modal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  /* ================= 11. 激活失败链（failNext 注入 409 KNW_009）：透传 toast＋无条件刷新 ================= */
  await page.locator(ROW).first().waitFor({ timeout: 5000 });
  const listGetsBefore = listCount(calls);
  state.failNextSedimentActivate = true;
  await clickRowButton(page.locator(ROW).filter({ hasText: '会员体系需求案例' }), '激活');
  await dialog.getByText('激活草稿').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const activateFailToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('KNW_009')));
  h.check('激活失败 toast 透传 provider message（KNW_009 已审结）', Boolean(activateFailToast), JSON.stringify(activateFailToast));
  await settle();
  h.check('失败后无条件刷新队列（GET +1——不判码也解他端审结 stale）', listCount(calls) === listGetsBefore + 1, `before ${listGetsBefore} after ${listCount(calls)}`);

  /* ================= 12. 拒绝失败链（failNext 注入 400 KNW_010 兜底）：透传 toast＋留表单态 ================= */
  const listGetsBefore2 = listCount(calls);
  state.failNextSedimentReject = true;
  await clickRowButton(page.locator(ROW).filter({ hasText: '库存预警需求案例' }), '拒绝');
  await modal.getByText('拒绝草稿').first().waitFor({ timeout: 5000 });
  await modal.getByPlaceholder(/拒绝须有据/).fill('与服务端兜底注入无关的合法理由');
  await modal.getByRole('button', { name: /^拒\s*绝$/ }).click();
  const rejectFailToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('KNW_010')));
  h.check('拒绝失败 toast 透传 provider message（KNW_010 兜底）', Boolean(rejectFailToast), JSON.stringify(rejectFailToast));
  h.check('失败留表单态（可修正重试）', (await modal.getByPlaceholder(/拒绝须有据/).isVisible()) === true);
  await settle();
  h.check('失败后无条件刷新队列（GET +1）', listCount(calls) === listGetsBefore2 + 1, `before ${listGetsBefore2} after ${listCount(calls)}`);
  await modal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  /* ================= 13. 读/写权限门控 ================= */
  const permCodes = codes => ({ roleCodes: ['OPERATOR'], permissions: codes });
  async function withPermissions(codes, run) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const p = await ctx.newPage();
      p.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
      const mock = await installAiplatformMocks(p, {
        order: orderFixtures,
        project: projectFixtures,
        sedimentDraft: sedimentFixtures,
        authOverride: permCodes(codes)
      });
      await login(p);
      await run(p, mock);
    } finally {
      await ctx.close();
    }
  }

  // 13a. 无 sediment-draft:read：403 无权提示＋队列与项目清单零请求
  await withPermissions(['admin:aiplatform:order:read'], async (p, mock) => {
    await p.goto(`${BASE}/aiplatform/sediment/draft`);
    await p.getByText(/admin:aiplatform:sediment-draft:read/).waitFor({ timeout: 10000 });
    await sleep(400);
    const draftCalls = mock.calls.filter(c => c.path.startsWith('/aiplatform/sediment-drafts'));
    const projectCalls = mock.calls.filter(c => c.path === '/aiplatform/projects');
    h.check(
      '无 sediment-draft:read：403 无权提示＋队列与项目清单零请求',
      draftCalls.length === 0 && projectCalls.length === 0 && (await p.locator(ROW).count()) === 0,
      `draft=${draftCalls.length} project=${projectCalls.length}`
    );
  });

  // 13b. 仅 sediment-draft:read：队列可读、三键全部不出现、零写请求；无 project:read 时项目下拉降级手输
  await withPermissions(['admin:aiplatform:sediment-draft:read'], async (p, mock) => {
    await p.goto(`${BASE}/aiplatform/sediment/draft`);
    await p.locator(ROW).first().waitFor({ timeout: 15000 });
    await sleep(400);
    const actionBtns = await p.locator(ROW).getByRole('button', { name: /^激\s*活$|^拒\s*绝$|^改\s*标\s*签$/ }).count();
    const writes = mock.calls.filter(c => c.method !== 'GET' && c.path.startsWith('/aiplatform/sediment-drafts'));
    const projectCalls = mock.calls.filter(c => c.path === '/aiplatform/projects');
    const fallbackInput = p.getByPlaceholder('项目 ID（无项目查看权限，手输）');
    h.check(
      '仅 sediment-draft:read：队列可读、三键全部不出现、零写请求',
      actionBtns === 0 && writes.length === 0 && (await p.locator(ROW).count()) > 0,
      `actionBtns=${actionBtns} writes=${writes.length} rows=${await p.locator(ROW).count()}`
    );
    h.check(
      '仅 sediment-draft:read（无 project:read）：项目下拉不发项目清单请求，降级手输项目 ID',
      projectCalls.length === 0 && (await fallbackInput.count()) === 1,
      `projectCalls=${projectCalls.length}`
    );
    // 详情抽屉无动作条/三键
    await p.locator(ROW).first().getByRole('button', { name: /详\s*情/ }).click();
    const deniedDrawer = p.locator('.n-drawer');
    await deniedDrawer.getByText('草稿详情').first().waitFor({ timeout: 5000 });
    await deniedDrawer.getByText(sedimentFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
    h.check(
      '仅 sediment-draft:read：详情抽屉无写动作按钮',
      (await deniedDrawer.getByRole('button', { name: /^激\s*活$|^拒\s*绝$|^改\s*标\s*签$/ }).count()) === 0
    );
  });
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await sleep(300);
    if (browser) await browser.close();
    h.summary('aiplatform-sediment-draft E2E');
  });
