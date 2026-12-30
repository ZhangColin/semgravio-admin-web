/**
 * AI 平台项目域 E2E（#58/#59 验收；#138 七维筛选＋详情独立页七签＋资金签＋保持运行动作记录）
 * ——headless Chrome（playwright-core 系统 channel，免下载浏览器）+ page.route 全量 mock
 * （fixtures 派生自 /v3/api-docs，见 support/project-fixtures.mjs）。
 *
 * 覆盖验收（#138）：
 * - 项目清单七维筛选（status/createdFrom·To/projectId/keepRunning/keyword/ownerAccountId/
 *   containerStatus）绑定查询参数；externalId 不再出站；归属人四字段区分访客与账号且账号可跳用户详情；
 *   容器状态/预览链接列。
 * - 项目详情独立页 `/aiplatform/project/:projectId` 可直达／返回／面包屑；头部预览链接规则
 *   （未生成隐藏、休眠提示、可复制／新窗口打开、不调唤醒接口）与容器状态。
 * - 七页签（概览／对话／PRD／版本／文件／生产承接／资金）可由 query 直达；概览含保持运行与动作记录
 *   （新读口分页新在前）；资金签只读＋扣减源修改二次确认／用户下拉／错误原文；项目详情不再出现
 *   「计费运营」写操作、旧服务函数零调用、账号档案嵌件退场。
 * - 权限门控：project:read/project:write/project:reclaim/billing:read/billing:deduction-source。
 *
 * 保留历史回归：#64 对话史四载荷／#59 交付文件／#105 一键回收／#132 保持运行开关与错误透传。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/project.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as projectFixtures from './support/project-fixtures.mjs';
import * as userFixtures from './support/user-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ROW = '.n-data-table-tbody .n-data-table-tr';
const PROJECT_0009 = '7392120209100200009';
const PROJECT_0010 = '7392120209100500010';
const PROJECT_0011 = '7392120209100800011';
const PROJECT_0007 = '7392120209092500007';

const h = createHarness();
let browser = null;

function lastListCall(calls) {
  return calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/projects').at(-1);
}

async function waitFor(predicate, timeoutMs = 5000) {
  const start = Date.now();
  for (;;) {
    if (await predicate()) return true;
    if (Date.now() - start >= timeoutMs) return false;
    await sleep(150);
  }
}

async function activeTabText(page) {
  return ((await page.locator('.n-tabs-tab--active').first().textContent()) ?? '').trim();
}

/** 在给定容器内打开可搜索平台用户下拉并选指定用户（远程搜索 keyword）。 */
async function pickPlatformUser(page, scope, keyword, label) {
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
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-project E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    permissions: ['clipboard-read', 'clipboard-write']
  });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, {
    order: orderFixtures,
    project: projectFixtures,
    user: userFixtures
  });

  /* ================= 1. 登录 → 侧栏「项目管理」菜单点亮 → 直达项目页 ================= */
  await login(page);
  const sider = page.locator('#__GLOBAL_SIDER_MENU__');
  await sider.getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  await sider.getByText('业务运营', { exact: true }).first().click();
  await sleep(300);
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「项目管理」叶子', menuItemTexts.some(t => t.includes('项目管理')));
  await sider.getByText('项目管理', { exact: true }).first().click();
  await page.waitForURL(/\/aiplatform\/project$/, { timeout: 15000 });
  await page.locator(`${ROW} .project-detail-btn`).first().waitFor({ timeout: 15000 });
  const breadcrumb = page.locator('.n-breadcrumb');
  await breadcrumb.waitFor({ timeout: 10000 });
  const breadcrumbText = await breadcrumb.innerText();
  h.check(
    '列表面包屑含 AI 平台 → 业务运营 → 项目管理 三级',
    breadcrumbText.includes('AI 平台') && breadcrumbText.includes('业务运营') && breadcrumbText.includes('项目管理') &&
      (await breadcrumb.locator('.n-breadcrumb-item').count()) >= 3,
    JSON.stringify(breadcrumbText)
  );

  /* ================= 2. 列表渲染契约字段（新列：容器状态／预览／归属四字段） ================= */
  h.check('列表首屏渲染 10 行（size=10）', (await page.locator(ROW).count()) === 10);
  const listCall = lastListCall(calls);
  h.check('初始请求 page=1&size=10（1-based 直传）', listCall?.query.includes('page=1') && listCall?.query.includes('size=10'), listCall?.query);
  const headers = (await page.locator('.project-table thead th').allTextContents()).map(t => t.trim());
  h.check(
    '列表列头含 容器状态／预览链接 新列',
    headers.includes('容器状态') && headers.includes('预览链接') && headers.includes('归属账号'),
    JSON.stringify(headers)
  );
  const firstRow = page.locator(ROW).first();
  h.check('首行渲染项目名称（智能排课助手）', await firstRow.getByText('智能排课助手').isVisible());
  h.check('typeName 直读渲染（电商）', await firstRow.getByText('电商', { exact: true }).isVisible());
  h.check('statusName 直读渲染（进行中）', await firstRow.getByText('进行中').isVisible());
  h.check('归档布尔列渲染（否）', await firstRow.getByText('否', { exact: true }).isVisible());
  h.check('容器状态列直读（运行中）', (await firstRow.locator('.n-tag', { hasText: '运行中' }).count()) === 1);
  const firstPreview = firstRow.locator('a.project-preview-link');
  h.check(
    '预览链接列：新窗口打开（href + target=_blank）',
    (await firstPreview.count()) === 1 &&
      (await firstPreview.getAttribute('href')) === 'https://preview.semgravio.test/p/7392120209101200012' &&
      (await firstPreview.getAttribute('target')) === '_blank'
  );
  h.check(
    '归属人四字段：账号归属可点击跳用户详情（王十二）',
    (await firstRow.locator('.project-owner-link').count()) === 1 &&
      (await firstRow.locator('.project-owner-link').innerText()).trim() === '王十二'
  );
  // 保持运行列：首行显示保持运行标签，其余行占位
  h.check('保持运行列：首行（智能排课助手）显示保持运行标签', await firstRow.getByText('保持运行', { exact: true }).isVisible());
  h.check(
    '保持运行列：首屏仅 1 枚保持运行 tag',
    (await page.locator(ROW).locator('.n-tag', { hasText: '保持运行' }).count()) === 1
  );
  // 访客行（0011）：访客不可点 + 未生成隐藏预览 + 未生成容器状态
  const guestRow = page.locator(ROW).filter({ hasText: '幼儿绘本共读机器人' });
  h.check('访客项目：归属人显示「访客」且不可点', (await guestRow.locator('.project-owner-link').count()) === 0 && (await guestRow.getByText('访客', { exact: true }).count()) > 0);
  h.check(
    '访客项目：容器状态「未生成」+ 预览列占位「—」',
    (await guestRow.locator('.n-tag', { hasText: '未生成' }).count()) === 1 &&
      (await guestRow.locator('a.project-preview-link').count()) === 0 &&
      (await guestRow.getByText('—', { exact: true }).count()) > 0
  );
  h.check('归档行照读（已归档 + 是）', (await guestRow.getByText('已归档').count()) > 0 && (await guestRow.getByText('是', { exact: true }).count()) > 0);

  /* ================= 3. 七维筛选：status / 时间区间 / projectId / keepRunning / keyword / ownerAccountId / containerStatus ================= */
  h.check(
    'externalId 筛选已删除（不在表单/列头/查询中）',
    (await page.getByPlaceholder('账号 External ID').count()) === 0 &&
      (await page.getByText('账号 External ID').count()) === 0 &&
      calls.filter(c => c.path === '/aiplatform/projects').every(c => !c.query.includes('externalId'))
  );

  // 3a. 状态单选：已归档 → status=3；切进行中 → status=1
  await page.locator('.n-radio-button', { hasText: '已归档' }).click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  let q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('状态单选绑 status=3（单值非逗号串）', q.get('status') === '3', lastListCall(calls)?.query);
  h.check('status=3 全行已归档', (await page.locator(ROW).filter({ hasText: '已归档' }).count()) === (await page.locator(ROW).count()));
  await page.locator('.n-radio-button', { hasText: /^进行中$/ }).click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('状态单选切档绑 status=1', q.get('status') === '1');

  // 3b. keyword：项目名包含匹配
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(500);
  const keywordInput = page.getByPlaceholder('项目名 / 所属用户显示名');
  await keywordInput.fill('排课');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('keyword=排课 绑 keyword 且命中 1 行（智能排课助手）', q.get('keyword') === '排课' && (await page.locator(ROW).count()) === 1 && (await page.locator(ROW).first().getByText('智能排课助手').count()) > 0, lastListCall(calls)?.query);

  // 3c. keyword：所属用户显示名包含匹配
  await keywordInput.fill('钱七');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  h.check('keyword=钱七 命中 1 行（教研备课知识库——按所属用户显示名）', (await page.locator(ROW).count()) === 1 && (await page.locator(ROW).first().getByText('教研备课知识库').count()) > 0);

  // 3d. containerStatus 六档（选项齐全 + 过滤）
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(500);
  const containerItem = page.locator('.n-form-item', { hasText: '容器状态' }).first();
  await containerItem.locator('.n-select').click();
  await sleep(300);
  const containerOptionTexts = await page.locator('.n-base-select-option').allTextContents();
  h.check(
    '容器状态筛选提供六档选项（未生成／启动中／已封存／休眠／运行中／异常）',
    ['未生成', '启动中', '已封存', '休眠', '运行中', '异常'].every(t => containerOptionTexts.some(o => o.trim() === t)),
    JSON.stringify(containerOptionTexts)
  );
  await page.locator('.n-base-select-option', { hasText: '异常' }).first().click();
  await sleep(200);
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('containerStatus=6 过滤命中 1 行（班会课素材生成器）', q.get('containerStatus') === '6' && (await page.locator(ROW).count()) === 1 && (await page.locator(ROW).first().getByText('班会课素材生成器').count()) > 0, lastListCall(calls)?.query);

  // 3e. ownerAccountId：可搜索选平台用户（远程搜索）→ 精确过滤
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(500);
  const ownerItem = page.locator('.n-form-item', { hasText: '归属账号' }).first();
  await pickPlatformUser(page, ownerItem, '王十二', '王十二');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    'ownerAccountId 筛选绑所选平台用户 id 且命中 1 行（智能排课助手）',
    q.get('ownerAccountId') === '7395120209080100002' && (await page.locator(ROW).count()) === 1 && (await page.locator(ROW).first().getByText('智能排课助手').count()) > 0,
    lastListCall(calls)?.query
  );

  // 3f. 七维全组合：status + keepRunning + 时间区间 + keyword + ownerAccountId + containerStatus + projectId
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(500);
  await page.locator('.n-radio-button', { hasText: /^进行中$/ }).click();
  const keepRunningForm = page.locator('.n-form-item', { hasText: '保持运行' }).first();
  await keepRunningForm.locator('.n-radio-button', { hasText: '关闭' }).click();
  const rangeInputs = page.locator('.n-date-picker input');
  await rangeInputs.nth(0).click();
  await rangeInputs.nth(0).fill('2026-09-01 00:00:00');
  await rangeInputs.nth(0).press('Tab');
  await rangeInputs.nth(1).click();
  await rangeInputs.nth(1).fill('2026-12-31 23:59:59');
  await rangeInputs.nth(1).press('Tab');
  await keywordInput.fill('赵六');
  await pickPlatformUser(page, ownerItem, '赵六', '赵六');
  await containerItem.locator('.n-select').click();
  await sleep(250);
  await page.locator('.n-base-select-option', { hasText: '运行中' }).first().click();
  await sleep(150);
  await page.getByPlaceholder('项目 ID（精确）').fill(PROJECT_0010);
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    '七维组合筛选查询参数全绑定（含 keyword/ownerAccountId/containerStatus，无 externalId）',
    q.get('status') === '1' &&
      q.get('keepRunning') === 'false' &&
      q.get('createdFrom') === '2026-09-01T00:00:00' &&
      q.get('createdTo') === '2026-12-31T23:59:59' &&
      q.get('keyword') === '赵六' &&
      q.get('ownerAccountId') === '7395120209080100001' &&
      q.get('containerStatus') === '5' &&
      q.get('projectId') === PROJECT_0010 &&
      q.get('externalId') === null,
    lastListCall(calls)?.query
  );
  h.check(
    '七维组合筛选命中 1 行（校园社团招新小程序）',
    (await page.locator(ROW).count()) === 1 && (await page.locator(ROW).first().getByText('校园社团招新小程序').count()) > 0
  );

  // 3g. 重置 → 筛选清空回全量
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    '重置后请求不带筛选参数（保留分页）',
    ['status', 'keepRunning', 'createdFrom', 'createdTo', 'keyword', 'ownerAccountId', 'containerStatus', 'projectId', 'externalId'].every(k => q.get(k) === null),
    lastListCall(calls)?.query
  );
  h.check('重置后回 10 行首屏', (await page.locator(ROW).count()) === 10);

  // 3h. 保持运行三态（#132 回归）
  await keepRunningForm.locator('.n-radio-button', { hasText: '开着' }).click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('保持运行筛选「开着」绑 keepRunning=true 且命中 1 行', q.get('keepRunning') === 'true' && (await page.locator(ROW).count()) === 1);
  await keepRunningForm.locator('.n-radio-button', { hasText: '关闭' }).click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('保持运行筛选「关闭」绑 keepRunning=false', q.get('keepRunning') === 'false');
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);

  /* ================= 4. 归属人账号可点击跳平台用户详情 ================= */
  await page.locator(ROW).first().locator('.project-owner-link').click();
  await page.waitForURL(/\/aiplatform\/user\/7395120209080100002/, { timeout: 15000 });
  await page.locator('.user-overview').waitFor({ timeout: 15000 });
  h.check('项目列表归属人点击 → 平台用户详情页', new URL(page.url()).pathname === '/aiplatform/user/7395120209080100002');
  await page.goto(`${BASE}/aiplatform/project`);
  await page.locator(`${ROW} .project-detail-btn`).first().waitFor({ timeout: 15000 });

  /* ================= 5. 分页 1-based ================= */
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^2$/ }).click();
  await sleep(600);
  h.check('翻第 2 页请求 page=2（零 ±1）', lastListCall(calls)?.query.includes('page=2'));
  h.check('第 2 页渲染 2 行（共 12 条）', (await page.locator(ROW).count()) === 2);
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^1$/ }).click();
  await sleep(600);

  /* ================= 6. 详情独立页：入口 / 直达 / 返回 / 面包屑 / 头部预览与容器状态 ================= */
  await page.locator(ROW).filter({ hasText: '教研备课知识库' }).locator('.project-detail-btn').click();
  await page.waitForURL(new RegExp(`/aiplatform/project/${PROJECT_0009}$`), { timeout: 15000 });
  await page.locator('.aiplatform-project-detail-page .project-overview').waitFor({ timeout: 15000 });
  h.check('列表「详情」跳独立详情页 /aiplatform/project/:projectId', new URL(page.url()).pathname === `/aiplatform/project/${PROJECT_0009}`);
  const detailCalls = () => calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/projects/${PROJECT_0009}`);
  h.check('详情独立页发 GET /projects/{id}', detailCalls().length >= 1);
  const detailBreadcrumb = ((await page.locator('.n-breadcrumb').first().innerText().catch(() => '')) ?? '').trim();
  h.check('详情页面包屑含 项目管理 与 项目详情', detailBreadcrumb.includes('项目管理') && detailBreadcrumb.includes('项目详情'), detailBreadcrumb);
  const headerText = await page.locator('.project-detail-header').innerText();
  h.check(
    '头部：项目名／ID／容器状态标注（休眠）',
    headerText.includes('教研备课知识库') &&
      headerText.includes(PROJECT_0009) &&
      (await page.locator('.project-detail-header .project-container-status').innerText()).trim() === '休眠',
    headerText
  );
  const headerPreview = page.locator('.project-detail-header .project-preview-open');
  h.check(
    '头部预览链接：绝对地址 + target=_blank（新窗口打开）',
    (await headerPreview.count()) === 1 &&
      (await headerPreview.getAttribute('href')) === 'https://preview.semgravio.test/p/7392120209100200009' &&
      (await headerPreview.getAttribute('target')) === '_blank'
  );
  h.check(
    '头部休眠提示：首次打开可能等待启动',
    (await page.locator('.project-detail-header .project-preview-hint').innerText()).includes('首次打开预览可能需要等待容器启动')
  );
  await page.locator('.project-detail-header .project-preview-copy').click();
  const copyToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('预览链接已复制')));
  h.check('预览链接复制成功 toast', Boolean(copyToast), JSON.stringify(copyToast));
  h.check(
    '预览链接仅展示/复制不调用唤醒接口（零 /wake 请求）',
    calls.every(c => !c.path.endsWith('/wake'))
  );

  // 返回列表 + 直达恢复
  await page.locator('.project-back-btn').click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('返回按钮回到项目列表页', new URL(page.url()).pathname === '/aiplatform/project');
  await page.goto(`${BASE}/aiplatform/project/${PROJECT_0009}`);
  await page.locator('.aiplatform-project-detail-page .project-overview').waitFor({ timeout: 15000 });
  h.check('详情独立页可直达（URL 保留）', new URL(page.url()).pathname === `/aiplatform/project/${PROJECT_0009}`);

  // 七页签齐全
  const tabTexts = (await page.locator('.n-tabs-tab').allTextContents()).map(t => t.trim());
  h.check(
    '七页签齐全（概览／对话／PRD／版本／文件／生产承接／资金）',
    ['概览', '对话', 'PRD', '版本', '文件', '生产承接', '资金'].every(t => tabTexts.includes(t)),
    JSON.stringify(tabTexts)
  );
  h.check('缺省页签为「概览」', (await activeTabText(page)) === '概览', await activeTabText(page));

  /* ================= 7. 概览：基础字段 + 归属用户 + 保持运行与动作记录 ================= */
  const overviewText = await page.locator('.project-overview').innerText();
  h.check('概览：工作区引用 workspaceId', overviewText.includes('7394120209100200099'));
  h.check('概览：activeOrder 未终结订单引用（已报价）', overviewText.includes('7393120209100200009') && overviewText.includes('已报价'));
  h.check('概览：成本指针 unpriced=false 完整态', overviewText.includes('成本完整'));
  h.check('概览：成本指针币种桶（USD 12.34 直读不折算）', overviewText.includes('USD 12.34'));
  h.check('概览：PRD 产出/生成时点', overviewText.includes('2026-09-10 15:20:00') && overviewText.includes('2026-09-10 18:46:00'));
  h.check('概览：归属用户可点击（钱七）', (await page.locator('.project-overview .project-owner-link').innerText()).trim() === '钱七');
  h.check('项目详情不呈现账号档案嵌件、零 /accounts/ 调用', !overviewText.includes('账号档案') && calls.every(c => !c.path.startsWith('/aiplatform/accounts/')));

  // 7a. 保持运行动作记录（新读口 GET /projects/{id}/keep-running-actions，分页新在前）
  const actionsRows = page.locator('.keep-running-actions-table tbody tr');
  await actionsRows.first().waitFor({ timeout: 10000 });
  const actionCall1 = calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/projects/${PROJECT_0009}/keep-running-actions`).at(-1);
  h.check('保持运行动作记录读口 GET /projects/{id}/keep-running-actions（page=1&size=5）', Boolean(actionCall1) && actionCall1.query.includes('page=1') && actionCall1.query.includes('size=5'), actionCall1?.query);
  let actCells = await actionsRows.evaluateAll(rows => rows.map(r => Array.from(r.querySelectorAll('td')).map(td => (td.textContent ?? '').trim())));
  h.check('动作记录首页 5 行（分页）', actCells.length === 5, `实际 ${actCells.length}`);
  h.check(
    '动作记录新在前：首行 2026-12-28 16:00:00／关闭／备注／运营甲',
    actCells[0][0] === '2026-12-28 16:00:00' && actCells[0][1] === '关闭' && actCells[0][2] === '演示结束，恢复自动回收' && actCells[0][3] === '运营甲',
    JSON.stringify(actCells[0])
  );
  h.check(
    '动作记录次行 打开／长期演示环境，请勿自动回收；含 actionName 直读',
    actCells[1][1] === '打开' && actCells[1][2] === '长期演示环境，请勿自动回收' && actCells[2][2] === '—',
    JSON.stringify(actCells.slice(0, 3))
  );
  await page.locator('.keep-running-actions-table .n-pagination-item', { hasText: /^2$/ }).click();
  await sleep(600);
  const actionCall2 = calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/projects/${PROJECT_0009}/keep-running-actions`).at(-1);
  actCells = await actionsRows.evaluateAll(rows => rows.map(r => Array.from(r.querySelectorAll('td')).map(td => (td.textContent ?? '').trim())));
  h.check(
    '动作记录翻第 2 页：page=2 且余 1 行（2026-12-01 10:00:00 打开）',
    actionCall2?.query.includes('page=2') && actCells.length === 1 && actCells[0][0] === '2026-12-01 10:00:00' && actCells[0][1] === '打开',
    JSON.stringify(actCells)
  );
  await page.locator('.keep-running-actions-table .n-pagination-item', { hasText: /^1$/ }).click();
  await sleep(600);

  // 7b. 保持运行开关（#132 回归；写码 project:write）
  h.check(
    '保持运行：初始未开启 + 打开钮可见',
    (await page.locator('.project-overview').getByText('未开启', { exact: true }).count()) > 0 &&
      (await page.getByRole('button', { name: /打开保持运行/ }).count()) === 1
  );
  await page.getByRole('button', { name: /打开保持运行/ }).click();
  const krModal = page.locator('.n-modal');
  await krModal.getByText('打开保持运行').first().waitFor({ timeout: 5000 });
  const krNoteInput = krModal.locator('textarea');
  h.check('保持运行弹层：备注 textarea maxlength=200', (await krNoteInput.getAttribute('maxlength')) === '200');
  await krNoteInput.fill('长期演示环境，请勿自动回收');
  state.failNextKeepRunning = 'PRJ_111';
  await krModal.getByRole('button', { name: /确认打开/ }).click();
  const krFail1 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_111')));
  h.check('保持运行打开失败：409 PRJ_111 后端文案 toast 透传', Boolean(krFail1), JSON.stringify(krFail1));
  h.check(
    '保持运行打开失败：弹层保留可重试 + 详情仍为未开启',
    (await page.locator('.n-modal').count()) === 1 && (await page.locator('.project-overview').getByText('未开启', { exact: true }).count()) > 0
  );
  state.failNextKeepRunning = 'PRJ_110';
  await krModal.getByRole('button', { name: /确认打开/ }).click();
  const krFail2 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_110')));
  state.failNextKeepRunning = 'PRJ_109';
  await krModal.getByRole('button', { name: /确认打开/ }).click();
  const krFail3 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_109')));
  h.check('保持运行打开失败：400 PRJ_110 与 400 PRJ_109 后端文案 toast 透传', Boolean(krFail2) && Boolean(krFail3), JSON.stringify({ krFail2, krFail3 }));

  const krGetBefore = detailCalls().length;
  const actionCallsBefore = calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/projects/${PROJECT_0009}/keep-running-actions`).length;
  await krModal.getByRole('button', { name: /确认打开/ }).click();
  const krOpenToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已打开保持运行')));
  h.check('保持运行打开成功 toast', Boolean(krOpenToast), JSON.stringify(krOpenToast));
  await sleep(500);
  const krOpenCall = calls.filter(c => c.method === 'PUT' && c.path === `/aiplatform/projects/${PROJECT_0009}/keep-running`).at(-1);
  const krOpenBody = krOpenCall?.body ? JSON.parse(krOpenCall.body) : null;
  h.check(
    '保持运行打开：PUT keep-running body {enabled:true, note}',
    Boolean(krOpenCall) && krOpenBody?.enabled === true && krOpenBody?.note === '长期演示环境，请勿自动回收',
    krOpenCall?.body
  );
  h.check(
    '保持运行打开：弹层关闭 + 响应直填详情（GET 详情计数不增）+ 动作记录刷新',
    (await page.locator('.n-modal').count()) === 0 &&
      detailCalls().length === krGetBefore &&
      calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/projects/${PROJECT_0009}/keep-running-actions`).length > actionCallsBefore
  );
  h.check(
    '保持运行打开后：展示保持运行 + 备注 + 打开时间 + 正在启动 tag + 后台唤醒提示',
    (await page.locator('.project-overview').innerText()).includes('长期演示环境，请勿自动回收') &&
      (await page.locator('.project-overview').innerText()).includes('2026-12-29 10:00:00') &&
      (await page.locator('.project-overview').getByText('正在启动', { exact: true }).count()) > 0 &&
      (await page.locator('.project-overview').getByText('进展或失败原因可到对应沙箱详情查看').count()) > 0
  );
  await waitFor(async () => (await actionsRows.evaluateAll(rows => rows.map(r => (r.textContent ?? '')))).join('').includes('E2E Mock'));
  actCells = await actionsRows.evaluateAll(rows => rows.map(r => Array.from(r.querySelectorAll('td')).map(td => (td.textContent ?? '').trim())));
  h.check('保持运行打开后动作记录落新行（打开／备注／E2E Mock）', actCells[0][1] === '打开' && actCells[0][2] === '长期演示环境，请勿自动回收' && actCells[0][3] === 'E2E Mock', JSON.stringify(actCells[0]));

  // 关闭：$dialog 二次确认
  await page.getByRole('button', { name: /关闭保持运行/ }).click();
  const krDialog = page.locator('.n-dialog');
  await krDialog.getByText('关闭保持运行').first().waitFor({ timeout: 5000 });
  h.check('保持运行关闭确认：说明关掉后下一次扫描照常休眠/封存', (await krDialog.getByText('关闭后下一次定时扫描会按原闲置时间照常休眠或封存').count()) > 0);
  await krDialog.getByRole('button', { name: /确认关闭/ }).click();
  await krDialog.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  const krOffToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已关闭保持运行')));
  const krOffCall = calls.filter(c => c.method === 'PUT' && c.path === `/aiplatform/projects/${PROJECT_0009}/keep-running`).at(-1);
  const krOffBody = krOffCall?.body ? JSON.parse(krOffCall.body) : null;
  h.check('保持运行关闭成功 toast + PUT enabled=false', Boolean(krOffToast) && krOffBody?.enabled === false, krOffCall?.body);
  await sleep(500);
  h.check(
    '保持运行关闭后：回到未开启 + 正在启动标记消失',
    (await page.locator('.project-overview').getByText('未开启', { exact: true }).count()) > 0 &&
      (await page.locator('.project-overview').getByText('正在启动', { exact: true }).count()) === 0
  );

  // 备注可留空
  await page.getByRole('button', { name: /打开保持运行/ }).click();
  await page.locator('.n-modal').getByText('打开保持运行').first().waitFor({ timeout: 5000 });
  await page.locator('.n-modal').getByRole('button', { name: /确认打开/ }).click();
  await page.getByRole('button', { name: /关闭保持运行/ }).waitFor({ timeout: 5000 });
  const krBlankCall = calls.filter(c => c.method === 'PUT' && c.path === `/aiplatform/projects/${PROJECT_0009}/keep-running`).at(-1);
  const krBlankBody = krBlankCall?.body ? JSON.parse(krBlankCall.body) : null;
  h.check('保持运行备注可留空：PUT body 仅 enabled=true（不带 note）', krBlankBody?.enabled === true && krBlankBody?.note === undefined, krBlankCall?.body);
  h.check(
    '保持运行备注留空：详情备注渲染占位 —',
    (await page.locator('.project-overview').getByText('保持运行备注').locator('xpath=following-sibling::*[1]').innerText()).trim() === '—'
  );

  /* ================= 8. 对话页签（?tab=conversation 直达；#64 四载荷回归） ================= */
  await page.goto(`${BASE}/aiplatform/project/${PROJECT_0009}?tab=conversation`);
  await page.getByText('我们想做一个教研备课知识库').waitFor({ timeout: 15000 });
  h.check('?tab=conversation 直达激活「对话」', (await activeTabText(page)) === '对话', await activeTabText(page));
  h.check('对话：用户发言渲染', (await page.getByText('我们想做一个教研备课知识库').count()) > 0);
  h.check('对话：智能体回复渲染', (await page.getByText('收到。我先梳理需求').count()) > 0);
  h.check('对话：作答条目渲染', (await page.getByText('检索优先，批注可以放到下一轮。').count()) > 0);
  for (const k of ['用户', '智能体', '问答', '作答', '收尾卡', '平台引导', '报价卡']) {
    const n = await page.locator('.n-tag', { hasText: k }).count();
    if (n === 0) h.check(`对话 kind 标签「${k}」存在`, false, '未渲染');
  }
  h.check('对话：已答/待答双态', (await page.getByText('已答', { exact: true }).count()) > 0 && (await page.getByText('待答', { exact: true }).count()) > 0);
  h.check('问答卡：summary 渲染', (await page.getByText('需要确认首版迭代优先级').count()) > 0);
  h.check('问答卡：问题 header + question 渲染', (await page.getByText('迭代优先级', { exact: true }).count()) > 0 && (await page.getByText('优先级最高的是哪个方向？').count()) > 0);
  h.check('问答卡：选项 chip（检索优化/协同批注）', (await page.locator('.n-tag', { hasText: '检索优化' }).count()) > 0 && (await page.locator('.n-tag', { hasText: '协同批注' }).count()) > 0);
  h.check('问答卡：multiple=true 可多选标记', (await page.getByText('可多选', { exact: true }).count()) > 0);
  h.check('收尾卡：summary 渲染', (await page.getByText('首版知识库骨架落地：教案入库 + 学科年级检索').count()) > 0);
  h.check('收尾卡：prdChanged 是 + prdNote', (await page.getByText('补充第二轮批注范围').count()) > 0);
  h.check('收尾卡：systemChanged 是 + systemNote', (await page.getByText('起服了检索服务').count()) > 0);
  h.check('收尾卡：文件变更行（path + +40/-0）', (await page.getByText('src/search/Index.ts').count()) > 0 && (await page.getByText('+40').count()) > 0);
  h.check('收尾卡：耗时人性化（17 分 23 秒）', (await page.getByText('17 分 23 秒').count()) > 0);
  h.check('收尾卡：自测项数（3 项）', (await page.getByText('3 项', { exact: true }).count()) > 0);
  h.check('报价卡：quoted=首次报价事件', (await page.getByText('首次报价', { exact: true }).count()) > 0);
  h.check('报价卡：repriced=改价事件 + 运营提示', (await page.getByText('改价', { exact: true }).count()) > 0 && (await page.getByText('改价即刻对用户可见').count()) > 0);
  h.check('报价卡：orderId 渲染（两卡同单）', (await page.getByText('3897654321098765432').count()) >= 2);
  await page.getByRole('button', { name: '复制订单号' }).first().click();
  const orderCopyToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('订单号已复制')));
  h.check('报价卡：orderId 复制成功 toast', Boolean(orderCopyToast), JSON.stringify(orderCopyToast));
  h.check('报价卡：不含金额（无 ¥ 前缀字样）', (await page.locator('.conversation-entry').getByText('¥').count()) === 0);
  h.check('圈注附件：select/circle kind 标签', (await page.getByText('点选', { exact: true }).count()) > 0 && (await page.getByText('圈选', { exact: true }).count()) > 0);
  h.check('圈注附件：锚定文本 + 拖框备注', (await page.getByText('教案结构化沉淀').count()) > 0 && (await page.getByText('这一段要保留').count()) > 0);
  h.check('对话：text=null 载荷条目无「-」占位', (await page.locator('.conversation-entry pre', { hasText: /^-$/ }).count()) === 0);
  h.check('对话：全量 11 条同序', (await page.locator('.conversation-entry').count()) === 11);
  h.check('对话：无设计会话标注', (await page.locator('.conversation-entry .n-tag', { hasText: '设计会话' }).count()) === 0);
  h.check(
    '对话：kind=3 问答卡渲染「第 1 问」「第 2 问」',
    (await page.locator('.conversation-entry .n-tag', { hasText: '第 1 问' }).count()) === 1 &&
      (await page.locator('.conversation-entry .n-tag', { hasText: '第 2 问' }).count()) === 1
  );
  h.check('对话：kind=8 failure 载荷不渲染', (await page.getByText('模型响应超时-绝不渲染到前端').count()) === 0);

  /* ================= 9. PRD 页签（?tab=prd；切签写回 query） ================= */
  await page.locator('.n-tabs-tab', { hasText: 'PRD' }).click();
  await page.getByText('组内教案分散在个人网盘，检索困难。').waitFor({ timeout: 10000 });
  h.check('切到 PRD 写回 query ?tab=prd', new URL(page.url()).searchParams.get('tab') === 'prd');
  h.check('PRD 全文渲染（markdown 正文）', (await page.getByText('组内教案分散在个人网盘，检索困难。').count()) > 0);
  h.check('PRD updatedAt 渲染', (await page.getByText('2026-09-10 15:20:00').count()) > 0);

  /* ================= 10. 版本页签（?tab=versions 直达；三件套 + 详情 closing 恒 null） ================= */
  await page.goto(`${BASE}/aiplatform/project/${PROJECT_0009}?tab=versions`);
  await page.locator('.n-data-table-tbody .n-data-table-tr').first().waitFor({ timeout: 15000 });
  await page.getByText('9f31c02a7d4e8b6a0c1f23456789abcdef01234').waitFor({ timeout: 10000 });
  const versionRows = page.locator('.n-data-table-tbody .n-data-table-tr');
  h.check('版本列表渲染 3 行', (await versionRows.count()) === 3);
  const subjects = await versionRows.allTextContents();
  h.check('版本列表新→旧排序', subjects[0].includes('协同批注') && subjects[1].includes('首版知识库骨架') && subjects[2].includes('回滚'), JSON.stringify(subjects));
  h.check('版本列表三列：首行 v2 + 当前版', subjects[0].includes('v2') && subjects[0].includes('当前版'), subjects[0]);
  h.check('版本列表三列：次行 v1 + 已确认', subjects[1].includes('v1') && subjects[1].includes('已确认'), subjects[1]);
  h.check('版本列表三列：回滚行 versionNo null（无 vN）', !/v\d+/.test(subjects[2]), subjects[2]);
  const firstVersionRow = versionRows.nth(0);
  const rowHeight = await firstVersionRow.evaluate(el => Math.round(el.getBoundingClientRect().height));
  h.check('版本列表：长提交主题不撑高行', rowHeight < 80, `rowHeight=${rowHeight}`);
  h.check('版本详情：长主题完整显示（不省略）', (await page.locator('.desc-value').getByText(/范围四：合并导出/).count()) > 0);
  h.check('版本详情：commitHash 渲染（全 hash，详情独有）', (await page.getByText('9f31c02a7d4e8b6a0c1f23456789abcdef01234').count()) > 0);
  h.check('版本详情：runId 渲染', (await page.getByText('run-20260912-b2').count()) > 0);
  h.check('版本详情：closing 恒 null（收尾卡缺位兜底）', (await page.getByText('收尾卡缺位').count()) > 0);
  await versionRows.nth(2).click();
  await page.getByText('8e21b0196c3d7a590b0e123456789abcdef0123').waitFor({ timeout: 10000 });
  h.check('版本详情请求 versions/{ref} 端点', calls.some(c => c.path.endsWith('/versions/7d10a0185b2c6948a0d0123456789abcdef012')));
  h.check('版本详情回滚行：rollbackFrom 渲染', (await page.getByText('回滚源版本').count()) > 0 && (await page.getByText('8e21b0196c3d7a590b0e123456789abcdef0123').count()) > 0);

  /* ================= 11. 已支付项目 0010：概览空态 + PRD 未产出 toast + 交付文件（?tab=files） ================= */
  await page.goto(`${BASE}/aiplatform/project/${PROJECT_0010}`);
  await page.locator('.project-overview').waitFor({ timeout: 15000 });
  h.check('0010 头部预览链接存在（运行中，无休眠提示）', (await page.locator('.project-detail-header .project-preview-open').count()) === 1 && (await page.locator('.project-detail-header .project-preview-hint').count()) === 0);
  h.check('0010 头部容器状态「运行中」', (await page.locator('.project-detail-header .project-container-status').innerText()).trim() === '运行中');
  const paidText = await page.locator('.project-overview').innerText();
  h.check('已支付项目：activeOrder 转空占位', paidText.includes('无未终结订单'));
  h.check('已支付项目：成本指针 unpriced=true 警示', paidText.includes('存在未计价用量'));
  h.check('已支付项目：成本指针空桶空态文案', paidText.includes('暂无已计价成本（无用量或全部未配价）'));

  await page.goto(`${BASE}/aiplatform/project/${PROJECT_0010}?tab=prd`);
  const prdToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_015')));
  h.check('PRD 未产出 toast 透传 provider message（PRJ_015）', Boolean(prdToast), JSON.stringify(prdToast));

  await page.goto(`${BASE}/aiplatform/project/${PROJECT_0010}?tab=files`);
  const treeNode = page.locator('.files-tree .n-tree-node');
  await treeNode.first().waitFor({ timeout: 15000 });
  h.check(
    '文件树：根级目录合成（assets/docs/src）+ 根级文件 package.json',
    (await treeNode.filter({ hasText: 'assets' }).count()) > 0 &&
      (await treeNode.filter({ hasText: 'docs' }).count()) > 0 &&
      (await treeNode.filter({ hasText: 'src' }).count()) > 0 &&
      (await treeNode.filter({ hasText: 'package.json' }).count()) > 0
  );
  h.check(
    '文件树：行内显 size（512 B / 12 MB）',
    (await page.getByText('512 B', { exact: true }).isVisible()) && (await page.getByText('12 MB', { exact: true }).isVisible())
  );
  h.check('文件树：根级目录默认展开（hero.png 5 MB 可见）', await page.getByText('5 MB', { exact: true }).isVisible());
  h.check('文件树：深层子目录折叠（page.tsx 初始不可见）', !(await page.locator('.n-tree-node', { hasText: 'page.tsx' }).first().isVisible()));
  await treeNode.filter({ hasText: 'package.json' }).click();
  await page.getByText('club-recruit-miniapp').waitFor({ timeout: 10000 });
  h.check('查看器：根级文件内容内嵌只读（package.json）', (await page.getByText('club-recruit-miniapp').count()) > 0);
  await treeNode.filter({ hasText: 'PRD.md' }).click();
  await page.getByText('线上报名、社团审核、名单一键导出。').waitFor({ timeout: 10000 });
  h.check('查看器：目录内文件切换（docs/PRD.md）', (await page.getByText('线上报名、社团审核、名单一键导出。').count()) > 0);
  await treeNode.filter({ hasText: /^app$/ }).click();
  await page.locator('.n-tree-node', { hasText: 'page.tsx' }).first().waitFor({ timeout: 10000 });
  await page.locator('.n-tree-node', { hasText: 'page.tsx' }).first().click();
  await page.getByText('社团招新报名入口').waitFor({ timeout: 10000 });
  h.check('查看器：深层文件内容（src/app/page.tsx）', (await page.getByText('社团招新报名入口').count()) > 0);
  h.check('content 请求 path 参数原样回传（src/app/page.tsx）', calls.some(c => c.path.endsWith('/files/content') && c.query.includes('path=src%2Fapp%2Fpage.tsx')));
  await treeNode.filter({ hasText: 'hero.png' }).click();
  await page.locator('.file-unavailable').waitFor({ timeout: 10000 });
  h.check('拒读一态兜底（非文本 4023）：无法预览 + 透传 message', (await page.locator('.file-unavailable').getByText('无法预览').count()) > 0 && (await page.locator('.file-unavailable').getByText('非文本文件，无法在线查看（PRJ_023）').count()) > 0);
  await treeNode.filter({ hasText: 'sitemap.raw.map' }).click();
  await page.locator('.file-unavailable').getByText('文件超过在线查看上限（1 MiB）（PRJ_022）').waitFor({ timeout: 10000 });
  h.check('拒读一态兜底（超限 4022）：同态切换 + 透传 message', (await page.locator('.file-unavailable').count()) > 0 && (await page.locator('.file-unavailable').getByText('文件超过在线查看上限（1 MiB）（PRJ_022）').count()) > 0);
  await page.getByRole('button', { name: '下载文件包' }).click();
  h.check('文件包 GET files/package（二进制流端点）', calls.some(c => c.path.endsWith('/files/package') && c.method === 'GET'));
  const pkgToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('文件包下载成功')));
  h.check('文件包下载成功 toast', Boolean(pkgToast), JSON.stringify(pkgToast));

  /* ================= 12. 归档项目 0007：概览字段照读 ================= */
  await page.goto(`${BASE}/aiplatform/project/${PROJECT_0007}`);
  await page.locator('.project-overview').waitFor({ timeout: 15000 });
  const archivedText = await page.locator('.project-overview').innerText();
  h.check('归档项目：概览照读（已归档 + 是 + 保持运行）', archivedText.includes('已归档') && archivedText.includes('归档演示项目，保留可读'));
  h.check('归档项目：latestOrder 承接（已归档订单）', archivedText.includes('7393120209092500007'));
  await page.locator('.n-tabs-tab', { hasText: '对话' }).click();
  await page.getByText('口算练习要能按年级出题').waitFor({ timeout: 10000 });
  h.check('归档项目：对话照读', (await page.getByText('口算练习要能按年级出题').count()) > 0);
  await page.locator('.n-tabs-tab', { hasText: 'PRD' }).click();
  await page.getByText('按年级出题、自动判分、错题回顾。').waitFor({ timeout: 10000 });
  h.check('归档项目：PRD 照读', (await page.getByText('按年级出题、自动判分、错题回顾。').count()) > 0);
  await page.locator('.n-tabs-tab', { hasText: '版本' }).click();
  await page.getByText('6c009f074a1b583790c0abcdef0123456789').waitFor({ timeout: 10000 });
  h.check('归档项目：版本照读', (await page.getByText('6c009f074a1b583790c0abcdef0123456789').count()) > 0);

  /* ================= 13. 访客未生成项目 0011：头部隐藏预览 + 归属人访客不可点 + 资金空态 ================= */
  await page.goto(`${BASE}/aiplatform/project/${PROJECT_0011}`);
  await page.locator('.project-overview').waitFor({ timeout: 15000 });
  h.check('0011 头部不显示预览链接（未生成隐藏）', (await page.locator('.project-detail-header .project-preview').count()) === 0);
  h.check('0011 头部容器状态「未生成」', (await page.locator('.project-detail-header .project-container-status').innerText()).trim() === '未生成');
  h.check(
    '0011 概览归属人显示「访客」且不可点',
    (await page.locator('.project-overview').getByText('访客', { exact: true }).count()) > 0 &&
      (await page.locator('.project-overview .project-owner-link').count()) === 0
  );
  await page.goto(`${BASE}/aiplatform/project/${PROJECT_0011}?tab=billing`);
  await page.locator('.project-billing-pane').waitFor({ timeout: 15000 });
  const emptyBillingText = await page.locator('.project-billing-pane').innerText();
  h.check(
    '0011 资金签空态：尚未入池／未选择／来源账户 —／试用',
    emptyBillingText.includes('尚未入池') && emptyBillingText.includes('未选择') && emptyBillingText.includes('试用') &&
      (await page.locator('.project-billing-account').innerText()).trim() === '—',
    emptyBillingText
  );

  /* ================= 14. 资金签（0009）：只读展示 + 扣减源修改二次确认／用户下拉／错误原文 ================= */
  await page.goto(`${BASE}/aiplatform/project/${PROJECT_0009}?tab=billing`);
  await page.locator('.project-billing-pane .project-billing-pool').waitFor({ timeout: 15000 });
  h.check('?tab=billing 直达激活「资金」', (await activeTabText(page)) === '资金', await activeTabText(page));
  const billingReadCalls = () => calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/projects/${PROJECT_0009}/billing`);
  h.check('资金签读口 GET /projects/{id}/billing 发起', billingReadCalls().length >= 1);
  const billingText = await page.locator('.project-billing-pane').innerText();
  h.check(
    '资金签只读展示：项目余额池（池 ID／¥1,288.00／CNY）＋扣减源（账户余额）',
    billingText.includes('7396120209102000001') && billingText.includes('¥1,288.00') && billingText.includes('CNY') && billingText.includes('账户余额'),
    billingText
  );
  h.check(
    '资金签来源账户：林默可点击跳用户详情',
    (await page.locator('.project-billing-source-account').innerText()).trim() === '林默' &&
      (await page.locator('.project-billing-pane').innerText()).includes('已付费')
  );
  h.check('项目详情不再出现「计费运营」写操作', (await page.getByText('计费运营').count()) === 0 && (await page.getByText('赠送', { exact: true }).count()) === 0);

  // 14a. 改选「项目余额」：二次确认 + 新路径 POST（不动账）
  const sourceForm = page.locator('.deduction-source-form');
  await sourceForm.locator('.n-radio', { hasText: '项目余额' }).click();
  await sleep(200);
  const submitBtn = sourceForm.locator('.deduction-source-submit');
  h.check('改选项目余额：提交钮可用', !(await submitBtn.isDisabled()));
  await submitBtn.click();
  const srcDialog = page.locator('.n-dialog');
  await srcDialog.getByText('确认修改扣减源').first().waitFor({ timeout: 5000 });
  const srcDialogText = await srcDialog.innerText();
  h.check('扣减源修改二次确认弹窗展示项目 ID 与新扣减源', srcDialogText.includes(PROJECT_0009) && srcDialogText.includes('项目余额') && srcDialogText.includes('留痕'), srcDialogText);
  const readCountBefore = billingReadCalls().length;
  await srcDialog.getByRole('button', { name: /确认修改/ }).click();
  const srcToast1 = await waitForMessage(page, msgs => msgs.some(m => m.includes('扣减源已更新')));
  h.check('扣减源修改成功 toast', Boolean(srcToast1), JSON.stringify(srcToast1));
  await waitFor(async () => billingReadCalls().length > readCountBefore);
  const srcCall1 = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/projects/${PROJECT_0009}/billing/deduction-source`).at(-1);
  const srcBody1 = srcCall1?.body ? JSON.parse(srcCall1.body) : null;
  h.check(
    '扣减源修改走新路径 POST /projects/{id}/billing/deduction-source（source=2, accountId=null）',
    Boolean(srcCall1) && srcBody1?.source === 2 && srcBody1?.accountId === null,
    srcCall1?.body
  );
  await waitFor(async () => (await page.locator('.project-billing-source').innerText()).includes('项目余额'));
  h.check(
    '扣减源修改后读面刷新：扣减源＝项目余额、来源账户 —',
    (await page.locator('.project-billing-source').innerText()).trim() === '项目余额' &&
      (await page.locator('.project-billing-account').innerText()).trim() === '—'
  );

  // 14b. 改选「账户余额」：提交钮在选账户前禁用；可搜索用户下拉选账户后提交
  await sourceForm.locator('.n-radio', { hasText: '账户余额' }).click();
  await sleep(300);
  h.check('选账户余额未选账户：提交钮禁用', await submitBtn.isDisabled());
  await pickPlatformUser(page, sourceForm.locator('.deduction-source-user-select'), '王十二', '王十二');
  h.check('可搜索用户下拉选定账户后：提交钮解禁', !(await submitBtn.isDisabled()));
  await submitBtn.click();
  const srcDialog2 = page.locator('.n-dialog');
  await srcDialog2.getByText('确认修改扣减源').first().waitFor({ timeout: 5000 });
  h.check('确认弹窗展示选定来源账户', (await srcDialog2.innerText()).includes('7395120209080100002'));
  const readCountBefore2 = billingReadCalls().length;
  await srcDialog2.getByRole('button', { name: /确认修改/ }).click();
  const srcToast2 = await waitForMessage(page, msgs => msgs.some(m => m.includes('扣减源已更新')));
  h.check('扣减源改选账户余额成功 toast', Boolean(srcToast2), JSON.stringify(srcToast2));
  await waitFor(async () => billingReadCalls().length > readCountBefore2);
  const srcCall2 = calls.filter(c => c.method === 'POST' && c.path === `/aiplatform/projects/${PROJECT_0009}/billing/deduction-source`).at(-1);
  const srcBody2 = srcCall2?.body ? JSON.parse(srcCall2.body) : null;
  h.check(
    '扣减源修改 POST body：source=1 + accountId=所选用户 id',
    Boolean(srcCall2) && srcBody2?.source === 1 && srcBody2?.accountId === '7395120209080100002',
    srcCall2?.body
  );
  await waitFor(async () => (await page.locator('.project-billing-source').innerText()).includes('账户余额'));
  h.check(
    '改选账户余额后读面刷新：来源账户＝王十二',
    (await page.locator('.project-billing-source-account').innerText()).trim() === '王十二'
  );

  // 14c. 扣减源写失败走全局原文 toast（BILL_028），确认窗保留可重试
  state.failNextDeductionSource = 'BILL_028';
  await sourceForm.locator('.deduction-source-submit').click();
  const srcFailDialog = page.locator('.n-dialog');
  await srcFailDialog.getByText('确认修改扣减源').first().waitFor({ timeout: 5000 });
  await srcFailDialog.getByRole('button', { name: /确认修改/ }).click();
  const srcFailToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('BILL_028')), 6000);
  h.check('扣减源写失败 toast 原文透传（BILL_028）', Boolean(srcFailToast), JSON.stringify(srcFailToast));
  h.check('扣减源写失败保留确认窗可重试', (await page.locator('.n-dialog').count()) > 0 && (await page.locator('.n-dialog').innerText()).includes('确认修改扣减源'));
  await page.locator('.n-dialog').getByRole('button', { name: /取\s*消/ }).click();
  await sleep(300);

  // 14d. 资金读口 404 PRJ_001 原文（页内错误态 + 全局 toast）
  state.failNextProjectBilling = 'PRJ_001';
  await page.goto(`${BASE}/aiplatform/project/${PROJECT_0009}?tab=billing`);
  await page.locator('.project-billing-error').waitFor({ timeout: 15000 });
  const billingErrorTxt = await page.locator('.project-billing-error').innerText();
  h.check('资金读口 404 PRJ_001 原文页内展示', billingErrorTxt.includes('项目不存在（PRJ_001）'), billingErrorTxt);
  const billingErrorToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_001')));
  h.check('资金读口 404 PRJ_001 原文 toast 透传', Boolean(billingErrorToast), JSON.stringify(billingErrorToast));

  /* ================= 15. 一键回收（#105 回归，独立详情页）：确认 → 回执 → 返回列表已删 ================= */
  await page.goto(`${BASE}/aiplatform/project/${PROJECT_0010}`);
  await page.locator('.project-overview').waitFor({ timeout: 15000 });
  await page.locator('.project-reclaim-btn').waitFor({ timeout: 5000 });
  h.check('详情页头部渲染「回收项目」钮（project:reclaim）', (await page.locator('.project-reclaim-btn').count()) === 1);
  await page.locator('.project-reclaim-btn').click();
  const reclaimDialog = page.locator('.n-dialog');
  await reclaimDialog.getByText('回收项目').first().waitFor({ timeout: 5000 });
  h.check('回收确认弹窗展示范围（项目连同工作区全删）', (await reclaimDialog.getByText('项目连同工作区全删').count()) > 0);
  h.check('回收确认弹窗项目名/ID 对账锚点', (await reclaimDialog.getByText('校园社团招新小程序').count()) > 0 && (await reclaimDialog.getByText(PROJECT_0010).count()) > 0);
  await reclaimDialog.getByRole('button', { name: /确\s*认/ }).click();
  await reclaimDialog.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  const receipt = page.locator('.n-modal, .n-dialog');
  await receipt.getByText('回收回执').waitFor({ timeout: 5000 });
  h.check('回执 POST /projects/{id}/reclaim', calls.some(c => c.method === 'POST' && c.path === `/aiplatform/projects/${PROJECT_0010}/reclaim`));
  h.check('回执展示回收范围＝项目级', (await receipt.getByText('项目级（项目连同工作区全删）').count()) > 0);
  h.check('回执项目 ID + 工作区 ID mono 呈现', (await receipt.getByText(PROJECT_0010).count()) > 0 && (await receipt.getByText('7394120209100500098').count()) > 0);
  h.check('级联停止在飞 run＝是 + 零残留判据＝是', (await receipt.getByText('是', { exact: true }).count()) === 2);
  h.check('逐面结果四面全清', (await receipt.locator('.n-tag', { hasText: '已清' }).count()) === 4);
  h.check('回执仅「知道了」单动作钮、无「重试」钮', (await receipt.getByRole('button', { name: /知\s*道\s*了/ }).count()) === 1 && (await receipt.getByRole('button', { name: /重\s*试/ }).count()) === 0);
  await receipt.getByRole('button', { name: /知\s*道\s*了/ }).click();
  await page.waitForURL(url => url.pathname === '/aiplatform/project', { timeout: 10000 });
  await page.locator(`${ROW} .project-detail-btn`).first().waitFor({ timeout: 15000 });
  await sleep(500);
  h.check('回收回执收口后返回列表，已删项目行消失（受理即删）', (await page.locator(ROW).filter({ hasText: '校园社团招新小程序' }).count()) === 0);

  /* ================= 16. 全程旧写口/旧路径/旧档案读口零调用 ================= */
  h.check(
    '项目域全程零调用旧混合写口、旧扣减源路径、旧账号档案读口',
    calls.every(
      c =>
        ![
          '/aiplatform/billing/grant',
          '/aiplatform/billing/manual-topups',
          '/aiplatform/billing/adjustments',
          '/aiplatform/billing/params/conversion_rate'
        ].includes(c.path) &&
        !c.path.startsWith('/aiplatform/billing/projects/') &&
        !(c.path === '/aiplatform/billing/params') &&
        !c.path.startsWith('/aiplatform/accounts/')
    ),
    JSON.stringify(calls.filter(c => c.path.includes('/billing/') || c.path.includes('/accounts/')).map(c => c.path))
  );

  /* ================= 17. 权限门控（读码／写码各自显隐；无读码零请求） ================= */
  const permCodes = (codes) => ({ roleCodes: ['OPERATOR'], permissions: codes });
  async function withPermissions(codes, run) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const p = await ctx.newPage();
      p.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
      const mock = await installAiplatformMocks(p, {
        order: orderFixtures,
        project: projectFixtures,
        user: userFixtures,
        authOverride: permCodes(codes)
      });
      await login(p);
      await run(p, mock);
    } finally {
      await ctx.close();
    }
  }

  // 17a. 仅 project:read：保持运行状态照读但无动作钮；无回收钮；production/billing 签隐藏；零写请求；用户下拉不退化为请求
  await withPermissions(['admin:aiplatform:project:read'], async (p, mock) => {
    await p.goto(`${BASE}/aiplatform/project`);
    await p.locator(ROW).first().waitFor({ timeout: 15000 });
    h.check(
      '无 user:read：归属账号下拉降级手输且零 /aiplatform/users 请求',
      mock.calls.every(c => c.path !== '/aiplatform/users') &&
        (await p.locator('.n-form-item', { hasText: '归属账号' }).locator('input').count()) >= 1
    );
    await p.goto(`${BASE}/aiplatform/project/${PROJECT_0009}`);
    await p.locator('.project-overview').waitFor({ timeout: 15000 });
    const tabs = (await p.locator('.n-tabs-tab').allTextContents()).map(t => t.trim());
    h.check(
      '无 production:read／billing:read：生产承接与资金页签不渲染',
      !tabs.includes('生产承接') && !tabs.includes('资金') && tabs.includes('概览'),
      JSON.stringify(tabs)
    );
    h.check(
      '无 project:write：保持运行状态照读但开关钮不渲染',
      (await p.locator('.project-overview').innerText()).includes('保持运行') &&
        (await p.getByRole('button', { name: /打开保持运行|关闭保持运行/ }).count()) === 0
    );
    h.check('无 project:reclaim：回收钮不渲染', (await p.locator('.project-reclaim-btn').count()) === 0);
    h.check(
      '仅 project:read：零 keep-running 写／reclaim 写／billing 读请求',
      mock.calls.every(c =>
        !c.path.endsWith('/keep-running') &&
        !c.path.endsWith('/reclaim') &&
        !c.path.endsWith('/billing') &&
        !c.path.endsWith('/billing/deduction-source')
      )
    );
  });

  // 17b. project:read + billing:read：资金签只读可读，无扣减源修改表单
  await withPermissions(
    ['admin:aiplatform:project:read', 'admin:aiplatform:billing:read'],
    async (p, mock) => {
      await p.goto(`${BASE}/aiplatform/project/${PROJECT_0009}?tab=billing`);
      await p.locator('.project-billing-pane .project-billing-pool').waitFor({ timeout: 15000 });
      h.check(
        '有 billing:read 无 billing:deduction-source：资金签可读、修改扣减源表单不渲染',
        (await p.locator('.deduction-source-form').count()) === 0 &&
          mock.calls.some(c => c.method === 'GET' && c.path === `/aiplatform/projects/${PROJECT_0009}/billing`)
      );
      h.check('无 billing:deduction-source：零扣减源写请求', mock.calls.every(c => !c.path.endsWith('/billing/deduction-source')));
    }
  );

  // 17c. project:read + billing:deduction-source：无 billing:read 时资金签仍隐藏（读码门控优先）
  await withPermissions(
    ['admin:aiplatform:project:read', 'admin:aiplatform:billing:deduction-source'],
    async (p, mock) => {
      await p.goto(`${BASE}/aiplatform/project/${PROJECT_0009}?tab=billing`);
      await p.locator('.project-overview').waitFor({ timeout: 15000 });
      const tabs = (await p.locator('.n-tabs-tab').allTextContents()).map(t => t.trim());
      h.check(
        '仅 billing:deduction-source 无 billing:read：资金签不渲染且回落概览、零 billing 读请求',
        !tabs.includes('资金') &&
          (await p.locator('.project-overview').count()) === 1 &&
          mock.calls.every(c => !c.path.endsWith('/billing'))
      );
    }
  );

  // 17d. project:read + project:write + project:reclaim：对应动作钮出现
  await withPermissions(
    ['admin:aiplatform:project:read', 'admin:aiplatform:project:write', 'admin:aiplatform:project:reclaim'],
    async (p, mock) => {
      await p.goto(`${BASE}/aiplatform/project/${PROJECT_0009}`);
      await p.locator('.project-overview').waitFor({ timeout: 15000 });
      h.check(
        'project:write／project:reclaim 码在手：保持运行开关与回收项目钮均渲染',
        (await p.getByRole('button', { name: /打开保持运行|关闭保持运行/ }).count()) === 1 &&
          (await p.locator('.project-reclaim-btn').count()) === 1
      );
      h.check('仅渲染不触发写：零写请求', mock.calls.every(c => !c.path.endsWith('/keep-running') && !c.path.endsWith('/reclaim')));
    }
  );

  // 17e. 无 project:read：列表与详情 403、零项目读请求
  await withPermissions(['admin:aiplatform:order:read'], async (p, mock) => {
    await p.goto(`${BASE}/aiplatform/project`);
    await sleep(600);
    const listDeny = await p.locator('.n-result').innerText().catch(() => '');
    h.check('无 project:read：列表页 403 无权提示含权限码', listDeny.includes('admin:aiplatform:project:read'), listDeny);
    await p.goto(`${BASE}/aiplatform/project/${PROJECT_0009}`);
    await sleep(600);
    const detailDeny = await p.locator('.n-result').innerText().catch(() => '');
    h.check('无 project:read：详情页 403 无权提示含权限码', detailDeny.includes('admin:aiplatform:project:read'), detailDeny);
    h.check(
      '无 project:read：零项目清单/详情/资金/动作记录请求',
      mock.calls.every(c => !c.path.startsWith('/aiplatform/projects') && !c.path.startsWith('/aiplatform/workspaces')),
      JSON.stringify(mock.calls.map(c => c.path))
    );
  });
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
    h.summary('aiplatform-project E2E');
  });
