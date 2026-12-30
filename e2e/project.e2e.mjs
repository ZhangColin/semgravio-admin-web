/**
 * AI 平台项目域 E2E（#58/#59 验收）——headless Chrome（playwright-core 系统 channel，免下载浏览器）
 * + page.route 全量 mock（fixtures 派生自 /v3/api-docs，见 support/project-fixtures.mjs）。
 *
 * 覆盖验收（#58 五条 + #64 载荷点亮）：列表渲染契约字段（含归档照读）/ 四维筛选绑定查询参数
 * （status 三档单选——与订单多选逗号串有意不同 / 1-based 分页）/ 详情抽屉基本信息含订单引用+
 * 成本指针（币种桶 chips）+工作区引用 / 对话史四载荷渲染（question 投影 / closing 结构化卡 /
 * 圈注附件 chip / kind=7 报价卡——不含金额 + orderId 可复制）/ PRD 全文 /
 * 版本列表新→旧 + 版本详情锚定收尾卡（ClosingCard 结构化）含 closing 缺位兜底。
 *
 * 覆盖验收（#59 交付文件）：文件树按 path 折叠（目录合成 + 行内 size）/ 点文本文件内嵌只读
 * （files/content）/ 拒读一态兜底（4022 超限与 4023 非文本两码同 UI 态——钉死「不按业务码分三态」）/
 * 下载文件包（files/package tar.gz 二进制流无信封）。
 *
 * 覆盖验收（#105 一键回收，BFF #129＝aiplatform #490/ADR-0045）：项目详情抽屉回收钮
 * （按 project:reclaim 码显隐）/ 确认弹窗展示回收范围（项目连同工作区全删、不可恢复）/
 * 同形回执 modal（项目级四面全清＋零残留成功条＋级联停止在飞 run＝是）/ 受理即删
 * （抽屉关闭＋列表行消失）。
 *
 * 覆盖验收（#132 保持运行，BFF admin #159＝aiplatform #739–#743）：清单保持运行列＋三态筛选
 * （开着/关闭/重置回全部传参）/ 详情基本信息状态·备注·打开时间·正在启动标记＋唤醒提示 /
 * 打开备注弹层（≤200 字、可留空、PUT body 与响应直填免回读、正在启动 tag）/ 关闭二次确认
 * （说明下一次扫描照常休眠/封存）/ 错误信封 409 PRJ_111·400 PRJ_110 原文透传不吞错 /
 * 写码 project:write 门控（#135 保持运行并入项目写码；无码动作不渲染、零写请求）。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/project.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as projectFixtures from './support/project-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ROW = '.n-data-table-tbody .n-data-table-tr';

const h = createHarness();

/** 浏览器引用提升（main 的 finally 要收口关闭；不关闭会挂住 node 事件循环）。 */
let browser = null;

/** 取 calls 里最后一条项目清单请求（筛选/分页断言用）。 */
function lastListCall(calls) {
  return calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/projects').at(-1);
}

async function main() {
  // ---- 前置：dev server 须在 :3001（CORS 只放行 3001，残留旧 server 会顺延 3002） ----
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-project E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  // clipboard 权限：对话史报价卡 orderId 复制按钮走 navigator.clipboard（localhost 属安全上下文）
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, { order: orderFixtures, project: projectFixtures });

  /* ================= 1. 登录 → 侧栏「项目管理」菜单点亮 → 直达项目页 ================= */
  await page.goto(`${BASE}/auth/login`);
  await page.getByPlaceholder('请输入用户名').fill('admin');
  await page.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await page.getByRole('button', { name: /确\s*认/ }).click();
  await page.waitForURL(/\/workbench/, { timeout: 15000 });
  // Soybean 侧栏菜单渲染为 treeitem 角色（非 .n-menu 类）；等待其渲染（动态菜单经 /menus/my 异步下发）
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
  // #134 登录默认落 /workbench（AI 平台目录非当前路径默认折叠）——展开后再断言叶子菜单在场
  const sider = page.locator('#__GLOBAL_SIDER_MENU__');
  await sider.getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  const groupTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「AI 平台」目录', groupTexts.some(t => t.includes('AI 平台')));
  // #135 二级目录分组：展开后五个目录（业务运营／资金与成本／内容与知识／平台配置／观测与治理）齐在场
  const FIVE_GROUPS = ['业务运营', '资金与成本', '内容与知识', '平台配置', '观测与治理'];
  h.check('侧栏按 5 个二级目录分组渲染', FIVE_GROUPS.every(name => groupTexts.some(t => t.includes(name))), JSON.stringify(groupTexts));
  await sider.getByText('业务运营', { exact: true }).first().click();
  await sleep(300);
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「项目管理」叶子', menuItemTexts.some(t => t.includes('项目管理')));
  // 展开/折叠：再次点「业务运营」收起目录 → 叶子不可见；再点展开 → 叶子恢复可见
  await sider.getByText('业务运营', { exact: true }).first().click();
  await sleep(300);
  const collapsedHidden = (await sider.getByText('项目管理', { exact: true }).count()) === 0 ||
    !(await sider.getByText('项目管理', { exact: true }).first().isVisible());
  h.check('二级目录可折叠（收起后叶子不可见）', collapsedHidden);
  await sider.getByText('业务运营', { exact: true }).first().click();
  await sleep(300);
  h.check('二级目录再展开（叶子恢复可见）', await sider.getByText('项目管理', { exact: true }).first().isVisible());
  // 叶子点击可导航：点「项目管理」叶子 → 落 /aiplatform/project
  await sider.getByText('项目管理', { exact: true }).first().click();
  await page.waitForURL(/\/aiplatform\/project/, { timeout: 15000 });
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('叶子点击可导航：落 /aiplatform/project 且列表渲染', page.url().includes('/aiplatform/project'));
  // 面包屑三级：AI 平台 → 业务运营 → 项目管理
  const breadcrumb = page.locator('.n-breadcrumb');
  await breadcrumb.waitFor({ timeout: 10000 });
  const breadcrumbText = await breadcrumb.innerText();
  h.check(
    '面包屑含 AI 平台 → 业务运营 → 项目管理 三级',
    breadcrumbText.includes('AI 平台') && breadcrumbText.includes('业务运营') && breadcrumbText.includes('项目管理') &&
      (await breadcrumb.locator('.n-breadcrumb-item').count()) >= 3,
    JSON.stringify(breadcrumbText)
  );
  // #135/#137 目录路径适配：/aiplatform 重定向到首个可落地叶子（mock 树首叶＝叶 380 用户 sort 1），不指向目录壳
  await page.goto(`${BASE}/aiplatform`);
  await page.waitForURL(/\/aiplatform\/user/, { timeout: 15000 });
  await page.locator('.aiplatform-user-page').waitFor({ timeout: 15000 });
  h.check('/aiplatform 重定向到首个可落地叶子 /aiplatform/user（不指向目录壳）', page.url().includes('/aiplatform/user'));
  // #135 目录路径直访不渲染空壳／双布局：/aiplatform/operation 未注册路由 → 404（无侧栏空壳、单布局）
  await page.goto(`${BASE}/aiplatform/operation`);
  await sleep(800);
  h.check(
    '目录路径 /aiplatform/operation 不渲染空壳／双布局（404 兜底、无侧栏）',
    page.url().includes('/aiplatform/operation') &&
      (await page.getByRole('button', { name: /返回首页/ }).count()) > 0 &&
      (await page.locator('#__GLOBAL_SIDER_MENU__').count()) === 0 &&
      (await page.locator(ROW).count()) === 0
  );
  await page.goto(`${BASE}/aiplatform/project`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/project 且列表渲染', page.url().includes('/aiplatform/project'));

  /* ================= 2. 列表渲染契约字段（statusName 直读 / 归档布尔列照读） ================= */
  h.check('列表首屏渲染 10 行（size=10）', (await page.locator(ROW).count()) === 10);
  const listCall = lastListCall(calls);
  h.check('初始请求 page=1&size=10（1-based 直传）', listCall?.query.includes('page=1') && listCall?.query.includes('size=10'), listCall?.query);
  const firstRow = page.locator(ROW).first();
  h.check('首行渲染项目名称（智能排课助手）', await firstRow.getByText('智能排课助手').isVisible());
  h.check('typeName 直读渲染（电商）', await firstRow.getByText('电商', { exact: true }).isVisible());
  h.check('statusName 直读渲染（进行中）', await firstRow.getByText('进行中').isVisible());
  h.check('归档布尔列渲染（否）', await firstRow.getByText('否', { exact: true }).isVisible());
  h.check('ownerDisplayName 渲染（王十二）', await firstRow.getByText('王十二').isVisible());
  // #132 保持运行列：keepRunning=true 显示「保持运行」标签，其余显示「—」
  h.check('保持运行列：首行（智能排课助手）显示保持运行标签', await firstRow.getByText('保持运行', { exact: true }).isVisible());
  h.check(
    '保持运行列：其余行显示占位「—」（首屏仅 1 枚保持运行 tag）',
    (await page.locator(ROW).locator('.n-tag', { hasText: '保持运行' }).count()) === 1 &&
      (await page.locator(ROW).filter({ hasText: '幼儿绘本共读机器人' }).getByText('—', { exact: true }).count()) > 0
  );
  const archivedRow = page.locator(ROW).filter({ hasText: '幼儿绘本共读机器人' });
  h.check('归档行照读（已归档 + 是）', (await archivedRow.getByText('已归档').count()) > 0 && (await archivedRow.getByText('是', { exact: true }).count()) > 0);
  h.check('缺档 owner 占位（-）', (await page.locator(ROW).filter({ hasText: '幼儿绘本共读机器人' }).getByText('-', { exact: true }).count()) > 0);

  /* ================= 3. 五维筛选：status 三档单选 + 保持运行三态 + 时间区间 + externalId + projectId ================= */
  // 3a. 状态单选：已归档（单值 status=3，非逗号串）
  await page.locator('.n-radio-button', { hasText: '已归档' }).click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  let q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('状态单选绑 status=3（单值非逗号串）', q.get('status') === '3', lastListCall(calls)?.query);
  h.check('status=3 全行已归档', (await page.locator(ROW).filter({ hasText: '已归档' }).count()) === (await page.locator(ROW).count()));

  // 3b. 切档：进行中 → status=1
  await page.locator('.n-radio-button', { hasText: /^进行中$/ }).click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('状态单选切档绑 status=1', q.get('status') === '1', lastListCall(calls)?.query);

  // 3c. 全组合：进行中 + 时间区间 + externalId + projectId 精确
  const rangeInputs = page.locator('.n-date-picker input');
  await rangeInputs.nth(0).click();
  await rangeInputs.nth(0).fill('2026-09-01 00:00:00');
  await rangeInputs.nth(0).press('Tab');
  await rangeInputs.nth(1).click();
  await rangeInputs.nth(1).fill('2026-09-30 23:59:59');
  await rangeInputs.nth(1).press('Tab');
  await page.getByPlaceholder('账号 External ID').fill('ext-zhaoliu');
  await page.getByPlaceholder('项目 ID（精确）').fill('7392120209100500010');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    '筛选参数全绑定（status=1/createdFrom/To/externalId/projectId）',
    q.get('status') === '1' &&
      q.get('createdFrom') === '2026-09-01T00:00:00' &&
      q.get('createdTo') === '2026-09-30T23:59:59' &&
      q.get('externalId') === 'ext-zhaoliu' &&
      q.get('projectId') === '7392120209100500010',
    lastListCall(calls)?.query
  );
  h.check('全组合筛选命中 1 行（校园社团招新小程序）', (await page.locator(ROW).count()) === 1);

  // 3d. 重置 → 回全部档、参数清空
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('重置后请求不带筛选参数', q.get('status') === null && q.get('externalId') === null && q.get('projectId') === null, lastListCall(calls)?.query);

  // 3e. 保持运行三态（#132）：开着=true / 关闭=false / 重置回全部不传参
  const keepRunningForm = page.locator('.n-form-item', { hasText: '保持运行' });
  await keepRunningForm.locator('.n-radio-button', { hasText: '开着' }).click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('保持运行筛选「开着」绑 keepRunning=true', q.get('keepRunning') === 'true', lastListCall(calls)?.query);
  h.check('开着筛选命中 1 行（智能排课助手）', (await page.locator(ROW).count()) === 1 && (await page.locator(ROW).first().getByText('智能排课助手').count()) > 0);
  await keepRunningForm.locator('.n-radio-button', { hasText: '关闭' }).click();
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('保持运行筛选「关闭」绑 keepRunning=false', q.get('keepRunning') === 'false', lastListCall(calls)?.query);
  h.check(
    '关闭筛选不含智能排课助手且列表无保持运行标签',
    (await page.locator(ROW).filter({ hasText: '智能排课助手' }).count()) === 0 &&
      (await page.locator(ROW).locator('.n-tag', { hasText: '保持运行' }).count()) === 0
  );
  // 重置 → 保持运行筛选项回「全部」、请求不带 keepRunning
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check(
    '重置后保持运行筛选回全部且不传参',
    q.get('keepRunning') === null &&
      (await keepRunningForm.locator('.n-radio-button--checked', { hasText: '全部' }).count()) === 1,
    lastListCall(calls)?.query
  );

  /* ================= 4. 分页：翻第 2 页 → page=2（1-based） ================= */
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^2$/ }).click();
  await sleep(600);
  h.check('翻第 2 页请求 page=2（零 ±1）', lastListCall(calls)?.query.includes('page=2'), lastListCall(calls)?.query);
  h.check('第 2 页渲染 2 行（共 12 条）', (await page.locator(ROW).count()) === 2);
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^1$/ }).click();
  await sleep(600);

  /* ================= 5. 详情抽屉·基本信息 tab：清单字段 + 订单引用 + 成本指针 + 工作区引用 ================= */
  await page.locator(ROW).filter({ hasText: '教研备课知识库' }).getByRole('button', { name: /详\s*情/ }).click();
  const drawer = page.locator('.n-drawer');
  await drawer.getByText('工作区 ID').waitFor({ timeout: 10000 });
  h.check('基本信息：工作区引用 workspaceId', (await drawer.getByText('7394120209100200099').count()) > 0);
  h.check('基本信息：activeOrder 未终结订单引用（已报价）', (await drawer.getByText('7393120209100200009').count()) > 0 && (await drawer.getByText('已报价').count()) > 0);
  h.check('基本信息：成本指针 unpriced=false 完整态', (await drawer.getByText('成本完整', { exact: false }).count()) > 0);
  h.check('基本信息：成本指针币种桶（USD 12.34 直读不折算）', (await drawer.getByText('USD 12.34').count()) > 0);
  h.check('基本信息：归档标记（否）', (await drawer.getByText('否', { exact: true }).count()) > 0);
  h.check('基本信息：PRD 产出/生成时点', (await drawer.getByText('2026-09-10 15:20:00').count()) > 0 && (await drawer.getByText('2026-09-10 18:46:00').count()) > 0);
  h.check('无 externalId 筛选：抽屉不出账号档案区', (await drawer.getByText('账号档案').count()) === 0);

  /* ================= 5a. 保持运行开关（#132，admin #159＝aiplatform #739–#743） ================= */
  // 初始未开启态 + 打开钮可见（project:write 码门控）
  h.check(
    '保持运行：初始未开启（状态 + 备注/打开时间占位）+ 打开钮可见',
    (await drawer.getByText('未开启', { exact: true }).count()) > 0 &&
      (await drawer.getByRole('button', { name: /打开保持运行/ }).count()) === 1
  );
  await drawer.getByRole('button', { name: /打开保持运行/ }).click();
  const krModal = page.locator('.n-modal');
  await krModal.getByText('打开保持运行').first().waitFor({ timeout: 5000 });
  const krNoteInput = krModal.locator('textarea');
  h.check('保持运行弹层：备注 textarea maxlength=200（show-count 至多 200 字）', (await krNoteInput.getAttribute('maxlength')) === '200');
  await krNoteInput.fill('长期演示环境，请勿自动回收');

  // 错误透传不吞错：409 PRJ_111（未生成过系统）——弹层保留、详情不变
  state.failNextKeepRunning = 'PRJ_111';
  await krModal.getByRole('button', { name: /确认打开/ }).click();
  const krFail1 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_111')));
  h.check('保持运行打开失败：409 PRJ_111 后端文案 toast 透传', Boolean(krFail1), JSON.stringify(krFail1));
  h.check(
    '保持运行打开失败：弹层保留可重试 + 详情仍为未开启（不吞错不乐观改）',
    (await page.locator('.n-modal').count()) === 1 && (await drawer.getByText('未开启', { exact: true }).count()) > 0
  );

  // 错误透传不吞错：400 PRJ_110（备注超长，后端裁决）＋400 PRJ_109（操作者缺失）
  state.failNextKeepRunning = 'PRJ_110';
  await krModal.getByRole('button', { name: /确认打开/ }).click();
  const krFail2 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_110')));
  state.failNextKeepRunning = 'PRJ_109';
  await krModal.getByRole('button', { name: /确认打开/ }).click();
  const krFail3 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_109')));
  h.check(
    '保持运行打开失败：400 PRJ_110 与 400 PRJ_109 后端文案 toast 透传',
    Boolean(krFail2) && Boolean(krFail3),
    JSON.stringify({ krFail2, krFail3 })
  );

  // 成功：PUT body {enabled:true, note} → 响应直填详情（含正在启动标记、不二次回读）
  const krGetBefore = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/projects/7392120209100200009').length;
  await krModal.getByRole('button', { name: /确认打开/ }).click();
  const krOpenToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已打开保持运行')));
  h.check('保持运行打开成功 toast', Boolean(krOpenToast), JSON.stringify(krOpenToast));
  await sleep(400);
  const krOpenCall = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/projects/7392120209100200009/keep-running').at(-1);
  const krOpenBody = krOpenCall?.body ? JSON.parse(krOpenCall.body) : null;
  h.check(
    '保持运行打开：PUT keep-running body {enabled:true, note}',
    Boolean(krOpenCall) && krOpenBody?.enabled === true && krOpenBody?.note === '长期演示环境，请勿自动回收',
    krOpenCall?.body
  );
  h.check(
    '保持运行打开：弹层关闭 + 响应直填详情（GET 详情计数不增）',
    (await page.locator('.n-modal').count()) === 0 &&
      calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/projects/7392120209100200009').length === krGetBefore
  );
  h.check(
    '保持运行打开后：展示保持运行 + 备注 + 打开时间',
    (await drawer.getByText('保持运行', { exact: true }).count()) > 0 &&
      (await drawer.getByText('长期演示环境，请勿自动回收').count()) > 0 &&
      (await drawer.getByText('2026-12-29 10:00:00').count()) > 0
  );
  h.check(
    '保持运行打开后：正在启动 tag + 后台唤醒提示（进展/失败原因到沙箱详情查看）',
    (await drawer.getByText('正在启动', { exact: true }).count()) > 0 &&
      (await drawer.getByText('进展或失败原因可到对应沙箱详情查看').count()) > 0
  );

  // 关闭：$dialog 二次确认（说明关掉后下一次扫描照常休眠/封存）
  await drawer.getByRole('button', { name: /关闭保持运行/ }).click();
  const krDialog = page.locator('.n-dialog');
  await krDialog.getByText('关闭保持运行').first().waitFor({ timeout: 5000 });
  h.check(
    '保持运行关闭确认：说明关掉后下一次扫描照常休眠/封存',
    (await krDialog.getByText('关闭后下一次定时扫描会按原闲置时间照常休眠或封存').count()) > 0
  );
  await krDialog.getByRole('button', { name: /确认关闭/ }).click();
  await krDialog.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});
  const krOffToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已关闭保持运行')));
  const krOffCall = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/projects/7392120209100200009/keep-running').at(-1);
  const krOffBody = krOffCall?.body ? JSON.parse(krOffCall.body) : null;
  h.check('保持运行关闭成功 toast + PUT enabled=false', Boolean(krOffToast) && krOffBody?.enabled === false, krOffCall?.body);
  await sleep(400);
  h.check(
    '保持运行关闭后：回到未开启 + 正在启动标记消失',
    (await drawer.getByText('未开启', { exact: true }).count()) > 0 && (await drawer.getByText('正在启动', { exact: true }).count()) === 0
  );

  // 备注可留空：重开不填备注 → body 不带 note；详情备注占位「—」
  await drawer.getByRole('button', { name: /打开保持运行/ }).click();
  await page.locator('.n-modal').getByText('打开保持运行').first().waitFor({ timeout: 5000 });
  await page.locator('.n-modal').getByRole('button', { name: /确认打开/ }).click();
  await drawer.getByRole('button', { name: /关闭保持运行/ }).waitFor({ timeout: 5000 });
  const krBlankCall = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/projects/7392120209100200009/keep-running').at(-1);
  const krBlankBody = krBlankCall?.body ? JSON.parse(krBlankCall.body) : null;
  h.check(
    '保持运行备注可留空：PUT body 仅 enabled=true（不带 note）',
    krBlankBody?.enabled === true && krBlankBody?.note === undefined,
    krBlankCall?.body
  );
  h.check(
    '保持运行备注留空：详情备注渲染占位 —',
    (await drawer.getByText('保持运行备注').locator('xpath=following-sibling::*[1]').innerText()).trim() === '—'
  );

  /* ================= 6. 对话史 tab：四载荷按 admin#75 文档化结构渲染（#64） ================= */
  await drawer.locator('.n-tabs-tab', { hasText: '对话史' }).click();
  await drawer.getByText('我们想做一个教研备课知识库').waitFor({ timeout: 10000 });
  h.check('对话史：用户发言渲染', (await drawer.getByText('我们想做一个教研备课知识库').count()) > 0);
  h.check('对话史：智能体回复渲染', (await drawer.getByText('收到。我先梳理需求').count()) > 0);
  h.check('对话史：作答条目渲染', (await drawer.getByText('检索优先，批注可以放到下一轮。').count()) > 0);
  for (const k of ['用户', '智能体', '问答', '作答', '收尾卡', '平台引导', '报价卡']) {
    const n = await drawer.locator('.n-tag', { hasText: k }).count();
    if (n === 0) h.check(`对话史 kind 标签「${k}」存在`, false, '未渲染');
  }
  h.check('对话史：已答/待答双态', (await drawer.getByText('已答', { exact: true }).count()) > 0 && (await drawer.getByText('待答', { exact: true }).count()) > 0);

  // 6a. question 载荷（kind=3 呈现投影 data.questions）：summary + header/question + options chip
  h.check('问答卡：summary 渲染', (await drawer.getByText('需要确认首版迭代优先级').count()) > 0);
  h.check('问答卡：问题 header + question 渲染', (await drawer.getByText('迭代优先级', { exact: true }).count()) > 0 && (await drawer.getByText('优先级最高的是哪个方向？').count()) > 0);
  h.check('问答卡：选项 chip（检索优化/协同批注）', (await drawer.locator('.n-tag', { hasText: '检索优化' }).count()) > 0 && (await drawer.locator('.n-tag', { hasText: '协同批注' }).count()) > 0);
  h.check('问答卡：multiple=true 可多选标记（挂起卡）', (await drawer.getByText('可多选', { exact: true }).count()) > 0);

  // 6b. closing 载荷（kind=5 结构化卡）：摘要/双变更/文件行/耗时/自测
  h.check('收尾卡：summary 渲染', (await drawer.getByText('首版知识库骨架落地：教案入库 + 学科年级检索').count()) > 0);
  h.check('收尾卡：prdChanged 是 + prdNote', (await drawer.getByText('补充第二轮批注范围').count()) > 0);
  h.check('收尾卡：systemChanged 是 + systemNote', (await drawer.getByText('起服了检索服务').count()) > 0);
  h.check('收尾卡：文件变更行（path + +40/-0）', (await drawer.getByText('src/search/Index.ts').count()) > 0 && (await drawer.getByText('+40').count()) > 0);
  h.check('收尾卡：耗时人性化（1043000ms → 17 分 23 秒）', (await drawer.getByText('17 分 23 秒').count()) > 0);
  h.check('收尾卡：自测项数（3 项）', (await drawer.getByText('3 项', { exact: true }).count()) > 0);

  // 6c. quote 载荷（kind=7 报价卡）：事件双态 + orderId 可复制——不含金额（无 ¥/元 字样）
  h.check('报价卡：quoted=首次报价事件', (await drawer.getByText('首次报价', { exact: true }).count()) > 0);
  h.check('报价卡：repriced=改价事件 + 运营提示（改价即刻对用户可见）', (await drawer.getByText('改价', { exact: true }).count()) > 0 && (await drawer.getByText('改价即刻对用户可见').count()) > 0);
  h.check('报价卡：orderId 渲染（两卡同单）', (await drawer.getByText('3897654321098765432').count()) >= 2);
  await drawer.getByRole('button', { name: '复制订单号' }).first().click();
  const copyToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('订单号已复制')));
  h.check('报价卡：orderId 复制成功 toast', Boolean(copyToast), JSON.stringify(copyToast));
  h.check('报价卡：不含金额（无 ¥ 前缀字样）', (await drawer.locator('.conversation-entry').getByText('¥').count()) === 0);

  // 6d. attachments 载荷（kind=1 圈注 chip）：select/circle 双 kind + 锚定/备注
  h.check('圈注附件：select/circle kind 标签', (await drawer.getByText('点选', { exact: true }).count()) > 0 && (await drawer.getByText('圈选', { exact: true }).count()) > 0);
  h.check('圈注附件：锚定文本 + 拖框备注', (await drawer.getByText('教案结构化沉淀').count()) > 0 && (await drawer.getByText('这一段要保留').count()) > 0);

  // 6e. 载荷条目 text=null 不再 '-' 占位（全量 10 条 = 六 kind + 报价卡×2）
  h.check('对话史：text=null 载荷条目无「-」占位', (await drawer.locator('.conversation-entry pre', { hasText: /^-$/ }).count()) === 0);
  h.check('对话史：全量 11 条同序', (await drawer.locator('.conversation-entry').count()) === 11);

  // 6f. #114 对话史改版：无 sessionSource 标注；kind=3 显示「第 N 问」；kind=8 failure 不渲染
  h.check('对话史：无设计会话标注（sessionSource 已删）', (await drawer.locator('.conversation-entry .n-tag', { hasText: '设计会话' }).count()) === 0);
  h.check(
    '对话史：kind=3 问答卡渲染「第 1 问」「第 2 问」',
    (await drawer.locator('.conversation-entry .n-tag', { hasText: '第 1 问' }).count()) === 1 &&
      (await drawer.locator('.conversation-entry .n-tag', { hasText: '第 2 问' }).count()) === 1
  );
  h.check('对话史：kind=8 failure 载荷不渲染', (await drawer.getByText('模型响应超时-绝不渲染到前端').count()) === 0);

  /* ================= 7. PRD tab：全文 + updatedAt ================= */
  await drawer.locator('.n-tabs-tab', { hasText: 'PRD' }).click();
  await drawer.getByText('组内教案分散在个人网盘，检索困难。').waitFor({ timeout: 10000 });
  h.check('PRD 全文渲染（markdown 正文）', (await drawer.getByText('组内教案分散在个人网盘，检索困难。').count()) > 0);
  h.check('PRD updatedAt 渲染', (await drawer.getByText('2026-09-10 15:20:00').count()) > 0);

  /* ================= 8. 版本 tab：三件套（versionNo/current/confirmed）+ 详情 closing 恒 null ================= */
  await drawer.locator('.n-tabs-tab', { hasText: '版本' }).click();
  const versionRows = drawer.locator('.n-data-table-tbody .n-data-table-tr');
  await versionRows.first().waitFor({ timeout: 10000 });
  await drawer.getByText('9f31c02a7d4e8b6a0c1f23456789abcdef01234').waitFor({ timeout: 10000 });
  h.check('版本列表渲染 3 行', (await versionRows.count()) === 3);
  const subjects = await versionRows.allTextContents();
  h.check('版本列表新→旧排序', subjects[0].includes('协同批注') && subjects[1].includes('首版知识库骨架') && subjects[2].includes('回滚'), JSON.stringify(subjects));
  h.check('版本列表三列：首行 v2 + 当前版', subjects[0].includes('v2') && subjects[0].includes('当前版'), subjects[0]);
  h.check('版本列表三列：次行 v1 + 已确认', subjects[1].includes('v1') && subjects[1].includes('已确认'), subjects[1]);
  h.check('版本列表三列：回滚行 versionNo null（无 vN）', !/v\d+/.test(subjects[2]), subjects[2]);
  // #120：长提交主题单行省略——行高不撑、单元格截断、悬浮全文、详情区完整
  const firstVersionRow = versionRows.nth(0);
  const rowHeight = await firstVersionRow.evaluate(el => Math.round(el.getBoundingClientRect().height));
  h.check('版本列表：长提交主题不撑高行', rowHeight < 80, `rowHeight=${rowHeight}`);
  const subjectCell = firstVersionRow.locator('td').nth(2);
  const clipped = await subjectCell.evaluate(el => {
    const inner = el.querySelector('.n-ellipsis');
    return Boolean(inner) && inner.scrollWidth > inner.clientWidth;
  });
  h.check('版本列表：主题单元格单行截断', clipped);
  // 进签后头几百毫秒布局还在变，过早悬浮会丢触发——照真实用户的微动：先挪开再悬浮，未出现就再试
  const tip = page
    .locator('.n-popover')
    .filter({ hasText: '范围四：合并导出' })
    .first();
  let tipShown = false;
  for (let attempt = 0; attempt < 3 && !tipShown; attempt++) {
    await page.mouse.move(0, 0);
    await sleep(200);
    await subjectCell.hover();
    tipShown = await tip
      .waitFor({ state: 'visible', timeout: 2000 })
      .then(
        () => true,
        () => false
      );
  }
  h.check('版本列表：悬浮主题单元格显示全文', tipShown, `popovers=${await page.locator('.n-popover').count()}`);
  h.check('版本详情：长主题完整显示（不省略）', (await drawer.locator('.desc-value').getByText(/范围四：合并导出/).count()) > 0);
  h.check('版本详情：commitHash 渲染（全 hash，详情独有）', (await drawer.getByText('9f31c02a7d4e8b6a0c1f23456789abcdef01234').count()) > 0);
  h.check('版本详情：runId 渲染', (await drawer.getByText('run-20260912-b2').count()) > 0);
  h.check('版本详情：closing 恒 null（收尾卡缺位兜底）', (await drawer.getByText('收尾卡缺位').count()) > 0);
  // 点回滚行 → runId 空 + rollbackFrom
  await versionRows.nth(2).click();
  await drawer.getByText('8e21b0196c3d7a590b0e123456789abcdef0123').waitFor({ timeout: 10000 });
  const rollbackDetailCalls = calls.filter(c => c.path.endsWith('/versions/7d10a0185b2c6948a0d0123456789abcdef012')).length;
  h.check('版本详情请求 versions/{ref} 端点', rollbackDetailCalls > 0);
  h.check('版本详情回滚行：rollbackFrom 渲染', (await drawer.getByText('回滚源版本').count()) > 0 && (await drawer.getByText('8e21b0196c3d7a590b0e123456789abcdef0123').count()) > 0);

  /* ================= 9. 归档项目照读：详情四 tab 全可读 ================= */
  await page.keyboard.press('Escape');
  await sleep(600);
  await page.locator(ROW).filter({ hasText: '口算天天练' }).getByRole('button', { name: /详\s*情/ }).click();
  const archivedDrawer = page.locator('.n-drawer');
  await archivedDrawer.getByText('工作区 ID').waitFor({ timeout: 10000 });
  h.check('归档项目：基本信息照读（已归档 + 是）', (await archivedDrawer.getByText('已归档').count()) > 0 && (await archivedDrawer.getByText('是', { exact: true }).count()) > 0);
  h.check('归档项目：latestOrder 承接（已归档订单）', (await archivedDrawer.getByText('7393120209092500007').count()) > 0);
  await archivedDrawer.locator('.n-tabs-tab', { hasText: '对话史' }).click();
  await archivedDrawer.getByText('口算练习要能按年级出题').waitFor({ timeout: 10000 });
  h.check('归档项目：对话史照读', (await archivedDrawer.getByText('口算练习要能按年级出题').count()) > 0);
  await archivedDrawer.locator('.n-tabs-tab', { hasText: 'PRD' }).click();
  await archivedDrawer.getByText('按年级出题、自动判分、错题回顾。').waitFor({ timeout: 10000 });
  h.check('归档项目：PRD 照读', (await archivedDrawer.getByText('按年级出题、自动判分、错题回顾。').count()) > 0);
  await archivedDrawer.locator('.n-tabs-tab', { hasText: '版本' }).click();
  await archivedDrawer.getByText('6c009f074a1b583790c0abcdef0123456789').waitFor({ timeout: 10000 });
  h.check('归档项目：版本照读', (await archivedDrawer.getByText('6c009f074a1b583790c0abcdef0123456789').count()) > 0);

  /* ================= 10. activeOrder 转空 + unpriced + PRD 未产出 toast ================= */
  await page.keyboard.press('Escape');
  await sleep(600);
  await page.locator(ROW).filter({ hasText: '校园社团招新小程序' }).getByRole('button', { name: /详\s*情/ }).click();
  const paidDrawer = page.locator('.n-drawer');
  await paidDrawer.getByText('工作区 ID').waitFor({ timeout: 10000 });
  h.check('已支付项目：activeOrder 转空占位', (await paidDrawer.getByText('无未终结订单', { exact: false }).count()) > 0);
  h.check('已支付项目：成本指针 unpriced=true 警示', (await paidDrawer.getByText('存在未计价用量').count()) > 0);
  // #64 币种桶（第四承载面）：空对象 cost={}——空态文案不伪装 0
  h.check('已支付项目：成本指针空桶空态文案', (await paidDrawer.getByText('暂无已计价成本（无用量或全部未配价）').count()) > 0);
  await paidDrawer.locator('.n-tabs-tab', { hasText: 'PRD' }).click();
  const prdToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_015')));
  h.check('PRD 未产出 toast 透传 provider message（PRJ_015）', Boolean(prdToast), JSON.stringify(prdToast));

  /* ================= 11. 交付文件 tab（#59）：文件树 + 查看器 + 拒读兜底 + 下载包 ================= */
  await paidDrawer.locator('.n-tabs-tab', { hasText: '交付文件' }).click();
  const treeNode = paidDrawer.locator('.files-tree .n-tree-node');
  await treeNode.first().waitFor({ timeout: 10000 });

  // 11a. 文件树按 path 折叠：只列文件契约（[{path,size}]）→ 前端合成目录（assets/docs/src）+ 根级文件
  h.check(
    '文件树：根级目录合成（assets/docs/src）+ 根级文件 package.json',
    (await treeNode.filter({ hasText: 'assets' }).count()) > 0 &&
      (await treeNode.filter({ hasText: 'docs' }).count()) > 0 &&
      (await treeNode.filter({ hasText: 'src' }).count()) > 0 &&
      (await treeNode.filter({ hasText: 'package.json' }).count()) > 0
  );
  // 行内显 size（B/KB/MB 折算；根级目录默认展开 → 一层子项可见）
  h.check(
    '文件树：行内显 size（512 B / 12 MB）',
    (await paidDrawer.getByText('512 B', { exact: true }).isVisible()) &&
      (await paidDrawer.getByText('12 MB', { exact: true }).isVisible())
  );
  h.check('文件树：根级目录默认展开（hero.png 5 MB 可见）', await paidDrawer.getByText('5 MB', { exact: true }).isVisible());
  h.check('文件树：深层子目录折叠（page.tsx 初始不可见）', !(await paidDrawer.locator('.n-tree-node', { hasText: 'page.tsx' }).first().isVisible()));

  // 11b. 点文本文件内嵌只读
  await treeNode.filter({ hasText: 'package.json' }).click();
  await paidDrawer.getByText('club-recruit-miniapp').waitFor({ timeout: 10000 });
  h.check('查看器：根级文件内容内嵌只读（package.json）', (await paidDrawer.getByText('club-recruit-miniapp').count()) > 0);
  await treeNode.filter({ hasText: 'PRD.md' }).click();
  await paidDrawer.getByText('线上报名、社团审核、名单一键导出。').waitFor({ timeout: 10000 });
  h.check('查看器：目录内文件切换（docs/PRD.md）', (await paidDrawer.getByText('线上报名、社团审核、名单一键导出。').count()) > 0);
  // 展开深层子目录（expand-on-click）后点叶子
  await treeNode.filter({ hasText: /^app$/ }).click();
  await paidDrawer.locator('.n-tree-node', { hasText: 'page.tsx' }).first().waitFor({ timeout: 10000 });
  await paidDrawer.locator('.n-tree-node', { hasText: 'page.tsx' }).first().click();
  await paidDrawer.getByText('社团招新报名入口').waitFor({ timeout: 10000 });
  h.check('查看器：深层文件内容（src/app/page.tsx）', (await paidDrawer.getByText('社团招新报名入口').count()) > 0);
  h.check(
    'content 请求 path 参数原样回传（src/app/page.tsx）',
    calls.some(c => c.path.endsWith('/files/content') && c.query.includes('path=src%2Fapp%2Fpage.tsx')),
    JSON.stringify(calls.filter(c => c.path.endsWith('/files/content')).map(c => c.query))
  );

  // 11c. 拒读一态兜底：4023 非文本 / 4022 超 1MiB——两码同「无法预览」态 + 各自透传 message
  await treeNode.filter({ hasText: 'hero.png' }).click();
  await paidDrawer.locator('.file-unavailable').waitFor({ timeout: 10000 });
  h.check(
    '拒读一态兜底（非文本 4023）：无法预览 + 透传 message',
    (await paidDrawer.getByText('无法预览').count()) > 0 && (await paidDrawer.getByText('非文本文件，无法在线查看（PRJ_023）').count()) > 0
  );
  await treeNode.filter({ hasText: 'sitemap.raw.map' }).click();
  await paidDrawer.getByText('文件超过在线查看上限（1 MiB）（PRJ_022）').waitFor({ timeout: 10000 });
  h.check(
    '拒读一态兜底（超限 4022）：同态切换 + 透传 message（不按业务码分三态）',
    (await paidDrawer.locator('.file-unavailable').count()) > 0 &&
      (await paidDrawer.getByText('文件超过在线查看上限（1 MiB）（PRJ_022）').count()) > 0
  );

  // 11d. 下载文件包：tar.gz 二进制流（无信封）
  await paidDrawer.getByRole('button', { name: '下载文件包' }).click();
  h.check(
    '文件包 GET files/package（二进制流端点）',
    calls.some(c => c.path.endsWith('/files/package') && c.method === 'GET')
  );
  const pkgToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('文件包下载成功')));
  h.check('文件包下载成功 toast', Boolean(pkgToast), JSON.stringify(pkgToast));

  /* ================= 12. 账号档案嵌件（#56；#135 account:read 退役后不再单独门控；externalId 筛选驱动） ================= */
  await page.keyboard.press('Escape');
  await sleep(600);
  // 按 externalId 检索（赵六）→ 开项目抽屉基本信息 tab → 嵌件点亮（详情响应不带 externalId，锚=筛选值）
  await page.getByPlaceholder('账号 External ID').fill('ext-zhaoliu');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  h.check('externalId 筛选剩 1 行（校园社团招新小程序）', (await page.locator(ROW).count()) === 1);
  await page.locator(ROW).first().getByRole('button', { name: /详\s*情/ }).click();
  const zhaoDrawer = page.locator('.n-drawer');
  await zhaoDrawer.getByText('账号档案').waitFor({ timeout: 10000 });
  h.check(
    '账号档案 GET /aiplatform/accounts/ext-zhaoliu',
    calls.some(c => c.method === 'GET' && c.path === '/aiplatform/accounts/ext-zhaoliu')
  );
  h.check(
    '档案渲染（aiplatform 账号 ID + 建档时间 + 昵称双处）',
    (await zhaoDrawer.getByText('7395120209080100001').count()) > 0 &&
      (await zhaoDrawer.getByText('2026-08-02 11:00:00').count()) > 0 &&
      (await zhaoDrawer.getByText('赵六').count()) >= 2
  );

  /* ================= 13. 一键回收（#105，BFF #129＝aiplatform #490/ADR-0045）：项目级回收钮 + 同形回执 ================= */
  // 13a. 抽屉回收钮按 project:reclaim 码显隐（详情加载成功后渲染——项目域唯一页内动作）
  await zhaoDrawer.getByRole('button', { name: /回\s*收\s*项\s*目/ }).waitFor({ timeout: 5000 });
  h.check('项目抽屉渲染「回收项目」钮', (await zhaoDrawer.getByRole('button', { name: /回\s*收\s*项\s*目/ }).count()) === 1);

  // 13b. 确认弹窗展示回收范围（项目连同工作区全删、不可恢复）+ 项目名/ID 对账锚点
  await zhaoDrawer.getByRole('button', { name: /回\s*收\s*项\s*目/ }).click();
  const reclaimDialog = page.locator('.n-dialog');
  await reclaimDialog.getByText('回收项目').first().waitFor({ timeout: 5000 });
  h.check('回收确认弹窗展示范围（项目连同工作区全删）', (await reclaimDialog.getByText('项目连同工作区全删').count()) > 0);
  h.check('回收确认弹窗项目名/ID 对账锚点', (await reclaimDialog.getByText('校园社团招新小程序').count()) > 0 && (await reclaimDialog.getByText('7392120209100500010').count()) > 0);
  await reclaimDialog.getByRole('button', { name: /确\s*认/ }).click();
  await reclaimDialog.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});

  // 13c. 同形回执：项目级 + 四面全清（含项目行——项目级如实三态）+ 零残留成功条
  const receipt = page.locator('.n-modal, .n-dialog');
  await receipt.getByText('回收回执').waitFor({ timeout: 5000 });
  h.check('回执 POST /projects/{id}/reclaim', calls.some(c => c.method === 'POST' && c.path === '/aiplatform/projects/7392120209100500010/reclaim'));
  h.check('回执展示回收范围＝项目级（项目连同工作区全删）', (await receipt.getByText('项目级（项目连同工作区全删）').count()) > 0);
  h.check('回执项目 ID + 工作区 ID mono 呈现', (await receipt.getByText('7392120209100500010').count()) > 0 && (await receipt.getByText('7394120209100500098').count()) > 0);
  h.check('级联停止在飞 run＝是 + 零残留判据＝是（双「是」如实分示）', (await receipt.getByText('是', { exact: true }).count()) === 2);
  h.check('逐面结果四面全清（含项目行 CLEAN——项目级 projectRow 如实三态）', (await receipt.locator('.n-tag', { hasText: '已清' }).count()) === 4);
  h.check('零残留成功条（回收完成，零残留）', (await receipt.getByText('回收完成，零残留').count()) > 0);
  h.check('回执仅「知道了」单动作钮、无「重试」钮', (await receipt.getByRole('button', { name: /知\s*道\s*了/ }).count()) === 1 && (await receipt.getByRole('button', { name: /重\s*试/ }).count()) === 0);
  await receipt.getByRole('button', { name: /知\s*道\s*了/ }).click();
  await sleep(600);

  // 13d. 受理即删：抽屉关闭 + 列表刷新后行消失（externalId 筛选清单归零）
  h.check('回收后抽屉关闭（项目已删）', (await page.locator('.n-drawer').count()) === 0);
  h.check('回收后列表刷新、项目行消失（受理即删）', (await page.locator(ROW).count()) === 0);

  /* ================= 14. 账户运营五写口（#114：挂项目详情抽屉「计费运营」tab） ================= */
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  await page.locator(ROW).filter({ hasText: '教研备课知识库' }).getByRole('button', { name: /详\s*情/ }).click();
  const billingDrawer = page.locator('.n-drawer');
  await billingDrawer.getByText('工作区 ID').waitFor({ timeout: 10000 });
  await billingDrawer.locator('.n-tabs-tab', { hasText: '计费运营' }).click();
  await billingDrawer.locator('[data-testid="billing-grant-card"]').waitFor({ timeout: 5000 });

  // 14a. 赠送（选项目池：动作即选择）
  const grantCard = billingDrawer.locator('[data-testid="billing-grant-card"]');
  await grantCard.locator('.n-radio', { hasText: '项目池' }).click();
  await grantCard.locator('.n-input-number input').fill('10000');
  await grantCard.getByRole('button', { name: /确认赠送/ }).click();
  await billingDrawer.locator('[data-testid="billing-receipt"]').waitFor({ timeout: 5000 });
  const grantCall = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/billing/grant').at(-1);
  h.check('计费·赠送：POST /billing/grant 传 projectId+amountFen', Boolean(grantCall));
  h.check('计费·赠送：回执六件渲染', (await billingDrawer.locator('[data-testid="billing-receipt"]').getByText('3869300001111001').count()) > 0);

  // 14b. 手动充值录入（账户池 + 三必填）
  const topupCard = billingDrawer.locator('[data-testid="billing-topup-card"]');
  await topupCard.getByPlaceholder('请输入账户 ID').fill('3869300001000101');
  await topupCard.locator('.n-input-number input').fill('500000');
  await topupCard.locator('.n-date-picker input').fill('2026-11-15 09:30:00');
  await topupCard.locator('.n-date-picker input').press('Enter');
  await topupCard.getByPlaceholder('如银行回单号、转账备注等').fill('银行回单 HX20261115001');
  await topupCard.getByRole('button', { name: /提交录入/ }).click();
  await sleep(400);
  h.check('计费·手动充值：POST /billing/manual-topups 触达', calls.some(c => c.method === 'POST' && c.path === '/aiplatform/billing/manual-topups'));
  h.check('计费·手动充值：回执更新', (await billingDrawer.locator('[data-testid="billing-receipt"]').getByText('3869300001111002').count()) > 0);

  // 14c. 余额调整（非零带符号负值 + 原因必填）
  const adjustCard = billingDrawer.locator('[data-testid="billing-adjust-card"]');
  await adjustCard.getByPlaceholder('请输入账户 ID').fill('3869300001000101');
  await adjustCard.locator('.n-input-number input').fill('-3000');
  await adjustCard.getByPlaceholder('必填，随流水与动作留痕落档').fill('平台故障退款返还');
  await adjustCard.getByRole('button', { name: /确认调整/ }).click();
  await sleep(400);
  h.check('计费·余额调整：POST /billing/adjustments 触达', calls.some(c => c.method === 'POST' && c.path === '/aiplatform/billing/adjustments'));
  h.check('计费·余额调整：回执更新', (await billingDrawer.locator('[data-testid="billing-receipt"]').getByText('3869300001111003').count()) > 0);

  // 14d. 扣减源调整（不动账：回执流水/池/余额三件 null → '-'）
  const sourceCard = billingDrawer.locator('[data-testid="billing-source-card"]');
  await sourceCard.getByRole('button', { name: /确认改选/ }).click();
  await sleep(400);
  h.check(
    '计费·扣减源调整：POST /billing/projects/{id}/deduction-source 触达',
    calls.some(c => c.method === 'POST' && c.path === '/aiplatform/billing/projects/7392120209100200009/deduction-source')
  );
  const receiptText = await billingDrawer.locator('[data-testid="billing-receipt"]').innerText();
  h.check(
    '计费·扣减源调整：回执动作 ID 且不动账三件为 -',
    receiptText.includes('3869300001111004') &&
      receiptText.includes('扣减源调整') &&
      receiptText.includes('流水 ID：-') &&
      receiptText.includes('池 ID：-') &&
      receiptText.includes('动作后余额（分）：-'),
    receiptText
  );

  // 14e. 计费运营参数调整（回执 data null，toast 成功）
  const paramCard = billingDrawer.locator('[data-testid="billing-param-card"]');
  await paramCard.locator('.n-input-number input').fill('1.25');
  await paramCard.getByRole('button', { name: /确认调参/ }).click();
  await sleep(400);
  h.check(
    '计费·参数调整：POST /billing/params/conversion_rate 触达',
    calls.some(c => c.method === 'POST' && c.path === '/aiplatform/billing/params/conversion_rate')
  );

  /* ================= 15. 权限码门控（#132；#135 并入 project:write）：缺 project:write 码不显示保持运行动作 ================= */
  const permCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const permPage = await permCtx.newPage();
    const permMock = await installAiplatformMocks(permPage, {
      order: orderFixtures,
      project: projectFixtures,
      authOverride: {
        roleCodes: ['OPERATOR'],
        permissions: [
          { code: 'admin:aiplatform:order:read', name: 'AI 平台 / 订单查看' },
          { code: 'admin:aiplatform:project:read', name: 'AI 平台 / 项目查看' }
        ]
      }
    });
    await permPage.goto(`${BASE}/auth/login`);
    await permPage.getByPlaceholder('请输入用户名').fill('operator');
    await permPage.getByPlaceholder('请输入密码').fill('Hcy@2026');
    await permPage.getByRole('button', { name: /确\s*认/ }).click();
    await permPage.waitForURL(/\/workbench/, { timeout: 15000 });
    await permPage.goto(`${BASE}/aiplatform/project`);
    await permPage.locator(ROW).first().waitFor({ timeout: 15000 });
    await permPage.locator(ROW).filter({ hasText: '教研备课知识库' }).getByRole('button', { name: /详\s*情/ }).click();
    const permDrawer = permPage.locator('.n-drawer');
    await permDrawer.getByText('工作区 ID').waitFor({ timeout: 10000 });
    h.check(
      '无 project:write 码：保持运行状态照读但开关动作不渲染',
      (await permDrawer.getByText('保持运行', { exact: true }).count()) > 0 &&
        (await permDrawer.getByRole('button', { name: /打开保持运行|关闭保持运行/ }).count()) === 0
    );
    h.check(
      '无 project:write 码：零 keep-running 写请求',
      permMock.calls.every(c => !c.path.endsWith('/keep-running'))
    );
  } finally {
    await permCtx.close();
  }
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    // 浏览器不关闭会挂住 node 事件循环（异常路径也要收口）
    if (browser) await browser.close();
    h.summary('aiplatform-project E2E');
  });
