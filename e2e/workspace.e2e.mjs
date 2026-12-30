/**
 * AI 平台沙箱域 E2E（#60 验收，#103 扩采样快照口径）——headless Chrome（playwright-core 系统 channel，免下载浏览器）
 * + page.route 全量 mock（fixtures 派生自 /v3/api-docs，见 support/workspace-fixtures.mjs）。
 *
 * 覆盖验收（#60 五条）：清单渲染契约字段（期望态/实态两列分示）/ 期望态·实态过滤
 * （desired=1&actual=3 组合即捞漂移清单）/ 详情抽屉全字段 + resources + project 引用 /
 * 四写按状态门控（非 DEV 行零操作、封存/置备中仅唤醒——不可达操作不出现）+ 触发正确端点 +
 * 成功后抽屉直填（响应＝动作后观测详情，**不二次回读**——GET 计数钉死）+ 列表刷新 /
 * 写失败透传 provider message 统一 toast（409 WSP_015）。
 *
 * 覆盖验收（#103 采样快照口径，BFF #126）：实态列新鲜度标注「采样于 N 分钟/小时前」/
 * 未采样占位 ≠ 未知（置备中行全 null 档 vs 探查失败行 sampledAt 非 null + 未知 tag）/
 * 四写回执＝动作前采样帧（重建后新实态与旧采样时刻同框——不乐观刷新）。
 * fixtures sampledAt 相对 now 动态生成：首屏断言取精确分钟数（加载后秒级），写流程后取正则
 * （分钟标签随用例时长自然漂移）。
 *
 * 覆盖验收（#104 在册失联标记，BFF #127＝aiplatform #488）：失联行呈现失联标记＋「失联于 N 分钟前」
 * （lostAt 为锚，首标即定复扫不覆盖）/ 失联行 project 恒 null（项目行已删）而实态/卷如实保留
 * （物理资源仍在）/ 未失联行与抽屉不渲染失联行（lostAt null——照封存字段口径条件渲染）/
 * 前端无「自动清理」类动作（处置出口＝后续 BFF 一键回收票）。
 *
 * 覆盖验收（#132 保持运行）：所属项目 project.keepRunning=true 时清单项目列与抽屉项目名旁
 * 显示「保持运行」标记（未开启项目不显示）。
 *
 * 覆盖验收（#105 一键回收，BFF #129＝aiplatform #490/ADR-0045）：失联行「确认回收」显隐
 * （lostAt 非 null＋workspace:reclaim 码）/ 确认弹窗展示回收范围（工作区级＝只删单台沙箱、
 * 项目仍在）/ 同形回执 modal（逐面 CLEAN/UNTOUCHED 分示＋零残留成功条＋操作者落痕）/
 * 受理即删（列表刷新行消失）/ 残留回执如实红（RESIDUE＋UNKNOWN → residueFree=false 警示条、
 * 无重试按钮、注册行保留归收编通道）/ 抽屉回收钮（另立 reclaim-row 危险区，不进按态四写行）。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/workspace.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as workspaceFixtures from './support/workspace-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ROW = '.n-data-table-tbody .n-data-table-tr';
const DRIFT_ID = '7394120209100200099';

const h = createHarness();

/** 浏览器引用提升（main 的 finally 要收口关闭；不关闭会挂住 node 事件循环）。 */
let browser = null;

/** 取 calls 里最后一条沙箱清单请求（筛选/分页断言用）。 */
function lastListCall(calls) {
  return calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/workspaces').at(-1);
}

/** 沙箱详情 GET 计数（写成功直填断言用——直填则计数不增）。 */
function detailGetCount(calls) {
  return calls.filter(c => c.method === 'GET' && new RegExp(`/aiplatform/workspaces/${DRIFT_ID}$`).test(c.path)).length;
}

/** NSelect 单选交互：点开筛选表单内第 idx 个下拉、按文案选项（.n-select 限定表单，防与分页器选择器撞）。 */
async function selectOption(page, nth, label) {
  await page.locator('.n-form .n-select').nth(nth).click();
  await page.locator('.n-base-select-option', { hasText: label }).first().click();
  await sleep(200);
}

/** 四写确认弹窗：断言标题/容器名对账锚点后确认（containerPattern 供不同目标行复用）。 */
async function confirmDialog(page, title, containerPattern) {
  const dialog = page.locator('.n-dialog');
  await dialog.getByText(title).first().waitFor({ timeout: 5000 });
  await dialog.getByText(containerPattern).waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
}

/** 漂移主档容器名（确认框对账锚点）。 */
const DRIFT_CONTAINER = /ws-7394120209100200099-app/;

async function main() {
  // ---- 前置：dev server 须在 :3001（CORS 只放行 3001，残留旧 server 会顺延 3002） ----
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-workspace E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  // #134 起登录默认落 /workbench（工作台 overview 缺省走 benign data:null，页面空态兜底）；order fixtures 照旧一并挂载
  const { calls, state } = await installAiplatformMocks(page, { order: orderFixtures, workspace: workspaceFixtures });
  // 权限门控用例用未变异的夹具副本（主流程前面已回收失联行改写了 WORKSPACE_ROWS）
  const pristineWorkspace = {
    WORKSPACE_ROWS: structuredClone(workspaceFixtures.WORKSPACE_ROWS),
    WORKSPACE_DETAILS: structuredClone(workspaceFixtures.WORKSPACE_DETAILS)
  };

  /* ================= 1. 登录 → 侧栏「沙箱管理」菜单点亮 → 直达沙箱页 ================= */
  await page.goto(`${BASE}/auth/login`);
  await page.getByPlaceholder('请输入用户名').fill('admin');
  await page.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await page.getByRole('button', { name: /确\s*认/ }).click();
  await page.waitForURL(/\/workbench/, { timeout: 15000 });
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
  // #134 登录默认落 /workbench（AI 平台目录非当前路径默认折叠）——展开后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  // #135 二级目录分组：展开「业务运营」目录后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('业务运营', { exact: true }).first().click();
  await sleep(300);
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「沙箱管理」叶子', menuItemTexts.some(t => t.includes('沙箱管理')));
  // 菜单→路由跳转与 addRoute 时序竞态（#58 坑与定案）——直达 URL 规避
  await page.goto(`${BASE}/aiplatform/workspace`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/workspace 且列表渲染', page.url().includes('/aiplatform/workspace'));

  /* ================= 2. 列表渲染契约字段（期望态/实态两列分示 + 卷/封存字节串折算 + 项目引用） ================= */
  const headerTexts = await page.locator('.n-data-table-th').allTextContents();
  h.check('所属项目列前置（紧随容器名，首屏可见）', headerTexts.indexOf('所属项目') === headerTexts.indexOf('容器名') + 1, JSON.stringify(headerTexts));
  h.check('列表首屏渲染 10 行（size=10）', (await page.locator(ROW).count()) === 10);
  const listCall = lastListCall(calls);
  h.check('初始请求 page=1&size=10（1-based 直传）', listCall?.query.includes('page=1') && listCall?.query.includes('size=10'), listCall?.query);
  const firstRow = page.locator(ROW).first();
  h.check('首行 containerName 渲染', await firstRow.getByText('ws-7394120209100500098-app').isVisible());
  h.check('kindName 直读渲染（开发）', await firstRow.getByText('开发', { exact: true }).isVisible());
  h.check('statusName 直读渲染（就绪）', await firstRow.getByText('就绪', { exact: true }).isVisible());
  h.check('期望态/实态两列分示（运行 + 运行中）', (await firstRow.getByText('运行', { exact: true }).count()) > 0 && (await firstRow.getByText('运行中', { exact: true }).count()) > 0);
  h.check('卷大小字节串折算（5 GB）', await firstRow.getByText('5 GB', { exact: true }).isVisible());
  h.check('项目引用列渲染（校园社团招新小程序）', await firstRow.getByText('校园社团招新小程序').isVisible());
  // #132 所属项目保持运行标记：project.keepRunning=true 时在项目名旁显示
  const keepRunningRow = page.locator(ROW).filter({ hasText: '智能排课助手' });
  h.check('项目引用列：保持运行项目显示「保持运行」标记', (await keepRunningRow.locator('.n-tag', { hasText: '保持运行' }).count()) === 1);
  h.check('项目引用列：未开启项目无保持运行标记（首行）', (await firstRow.locator('.n-tag', { hasText: '保持运行' }).count()) === 0);
  const sealedListRow = page.locator(ROW).filter({ hasText: '口算天天练' });
  h.check('封存行：项目归档后缀 + 封存包大小（100 MB）', (await sealedListRow.getByText('已归档').count()) > 0 && (await sealedListRow.getByText('100 MB', { exact: true }).count()) > 0);
  const provisioningRow = page.locator(ROW).filter({ hasText: 'ws-7394120209100300102-app' });
  h.check('置备中行状态直读（置备中）', (await provisioningRow.getByText('置备中', { exact: true }).count()) > 0);

  /* ---------- 2b. 采样快照口径（#103）：新鲜度标注 / 未采样占位 ≠ 未知 ---------- */
  h.check('实态列新鲜度标注（首行 采样于 3 分钟前）', await firstRow.getByText('采样于 3 分钟前').isVisible());
  h.check('置备中行未采样占位（实态三字段全 null——非「未知」）', (await provisioningRow.getByText('未采样').count()) > 0 && (await provisioningRow.getByText('未知').count()) === 0);
  const unknownRow = page.locator(ROW).filter({ hasText: '班会课素材生成器' });
  h.check('探查失败行＝未知 tag + 采样时刻（2 小时前——≠ 未采样的对照靶）', (await unknownRow.getByText('未知', { exact: true }).count()) > 0 && (await unknownRow.getByText('采样于 2 小时前').count()) > 0);

  /* ---------- 2c. 在册失联标记（#104，BFF #127）：lostAt 锚「失联多久」 ---------- */
  const lostRow = page.locator(ROW).filter({ hasText: 'ws-7394120209092000096-app' });
  h.check('失联行呈现「在册失联」标记', (await lostRow.getByText('在册失联').count()) > 0);
  h.check('失联行「失联于 45 分钟前」（lostAt 相对 now 动态锚，首标即定）', (await lostRow.getByText('失联于 45 分钟前').count()) > 0);
  h.check('失联行项目列空档（项目行已删）而实态/卷如实保留（物理资源仍在）', (await lostRow.getByText('2.5 GB', { exact: true }).count()) > 0 && (await lostRow.getByText('运行中', { exact: true }).count()) > 0);
  h.check('健康行无失联标记（首行）', (await firstRow.getByText('在册失联').count()) === 0);

  /* ================= 3. 期望态/实态过滤：漂移组合 desired=运行 + actual=无容器 ================= */
  await selectOption(page, 0, '运行');
  await selectOption(page, 1, '无容器');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  let q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('漂移过滤绑定 desired=1&actual=3', q.get('desired') === '1' && q.get('actual') === '3', lastListCall(calls)?.query);
  h.check('漂移清单命中 2 行（漂移/失败——置备中行为未采样档，实态过滤自然排除）', (await page.locator(ROW).count()) === 2, `实际 ${await page.locator(ROW).count()} 行`);
  h.check('漂移行全为期望运行+实态无容器', (await page.locator(ROW).getByText('运行', { exact: true }).count()) === 2 && (await page.locator(ROW).getByText('无容器', { exact: true }).count()) === 2);

  // 3b. 单维切换：仅期望态=封存（先重置清实态）
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(400);
  await selectOption(page, 0, '封存');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('单维过滤 desired=3（封存）', q.get('desired') === '3' && q.get('actual') === null, lastListCall(calls)?.query);
  h.check('封存清单唯一行（口算天天练）', (await page.locator(ROW).count()) === 1);

  // 3c. 重置 → 参数清空
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('重置后请求不带过滤参数', q.get('desired') === null && q.get('actual') === null, lastListCall(calls)?.query);

  // 3d. #138 新增 projectId 精确筛选
  await page.getByPlaceholder('项目 ID（精确）').fill('7392120209100200009');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('projectId 精确筛选绑 projectId 且命中 1 行（教研备课知识库）', q.get('projectId') === '7392120209100200009' && (await page.locator(ROW).count()) === 1 && (await page.locator(ROW).first().getByText('教研备课知识库').count()) > 0, lastListCall(calls)?.query);
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  q = new URLSearchParams(lastListCall(calls)?.query ?? '');
  h.check('重置后 projectId 筛选取清且不带参', q.get('projectId') === null && q.get('desired') === null && q.get('actual') === null, lastListCall(calls)?.query);

  /* ================= 4. 分页：翻第 2 页 → page=2（1-based） ================= */
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^2$/ }).click();
  await sleep(600);
  h.check('翻第 2 页请求 page=2（零 ±1）', lastListCall(calls)?.query.includes('page=2'), lastListCall(calls)?.query);
  h.check('第 2 页渲染 2 行（共 12 条）', (await page.locator(ROW).count()) === 2);
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^1$/ }).click();
  await sleep(600);

  /* ================= 5. 详情抽屉：全字段 + resources + project 引用 ================= */
  await page.locator(ROW).filter({ hasText: '教研备课知识库' }).getByRole('button', { name: /详\s*情/ }).click();
  const drawer = page.locator('.n-drawer');
  await drawer.getByText('预览网络名').waitFor({ timeout: 10000 });
  h.check('抽屉全字段：workspaceId/containerName/networkName', (await drawer.getByText(DRIFT_ID).count()) > 0 && (await drawer.getByText('ws-7394120209100200099-app').count()) > 0 && (await drawer.getByText('ws-7394120209100200099-preview').count()) > 0);
  h.check('抽屉：期望运行/实态无容器分示', (await drawer.locator('.n-tag', { hasText: '运行' }).count()) > 0 && (await drawer.locator('.n-tag', { hasText: '无容器' }).count()) > 0);
  h.check('抽屉实态新鲜度标注（采样于 N 分钟前——sampledAt 动态相对 now）', (await drawer.getByText(/采样于 \d+ 分钟前/).count()) > 0);
  h.check('抽屉：卷大小（2 GB）+ 最近触碰/审计时间列', (await drawer.getByText('2 GB', { exact: true }).count()) > 0 && (await drawer.getByText('2026-09-12 08:15:00').count()) > 0 && (await drawer.getByText('2026-09-10 14:05:00').count()) > 0);
  h.check('抽屉：封存字段不渲染（未封存）', (await drawer.getByText('封存时刻').count()) === 0);
  h.check('抽屉：resources 双资源（PostgreSQL + Redis + 连接串原文）', (await drawer.getByText('PostgreSQL').count()) > 0 && (await drawer.getByText('Redis').count()) > 0 && (await drawer.getByText('postgresql://dev:***@postgres:5432/app').count()) > 0 && (await drawer.getByText('redis://redis:6379/0').count()) > 0);
  h.check('抽屉：project 引用（教研备课知识库 + projectId）', (await drawer.getByText('7392120209100200009').count()) > 0);
  h.check('抽屉：所属项目预览链接（previewUrl 可点 + 复制链接）', (await drawer.locator('a.project-preview-open').getAttribute('href')) === 'http://7394120209100200099.localhost/' && (await drawer.locator('.project-preview-copy').count()) === 1);
  h.check('抽屉：所属项目保持运行标记', (await drawer.locator('.n-tag', { hasText: '保持运行' }).count()) === 1);
  h.check('抽屉：未失联不渲染在册失联行（lostAt null——照封存字段条件渲染口径，#104）', (await drawer.getByText('在册失联').count()) === 0);

  /* ---------- 5b. 在册失联抽屉（#104，BFF #127）：失联标记 + 失联时长 + 项目行已删空态 ---------- */
  await page.keyboard.press('Escape');
  await sleep(600);
  await page.locator(ROW).filter({ hasText: 'ws-7394120209092000096-app' }).getByRole('button', { name: /详\s*情/ }).click();
  const lostDrawer = page.locator('.n-drawer');
  await lostDrawer.getByText('预览网络名').waitFor({ timeout: 10000 });
  h.check('失联抽屉：在册失联标记 + 失联时长标注（失联于 N 分钟前）', (await lostDrawer.getByText('在册失联').count()) > 0 && (await lostDrawer.getByText(/失联于 \d+ 分钟前/).count()) > 0);
  h.check('失联抽屉：实态/卷如实保留（物理资源仍在——运行中 + 2.5 GB）', (await lostDrawer.locator('.n-tag', { hasText: '运行中' }).count()) > 0 && (await lostDrawer.getByText('2.5 GB', { exact: true }).count()) > 0);
  h.check('失联抽屉：项目行已删 → 无所属项目空态', (await lostDrawer.getByText('无所属项目', { exact: false }).count()) > 0);
  await page.keyboard.press('Escape');
  await sleep(600);

  /* ================= 6. 四写门控：按状态显隐（不可达不出现） ================= */
  // 6a. 漂移行（DEV·就绪·期望运行）：四写全开
  await page.keyboard.press('Escape');
  await sleep(600);
  await page.locator(ROW).filter({ hasText: '教研备课知识库' }).getByRole('button', { name: /操\s*作/ }).click();
  await sleep(400);
  let dropdownTexts = await page.locator('.n-dropdown-option').allTextContents();
  h.check('漂移行四写全开（唤醒/休眠/重建/封存）', ['唤醒', '休眠', '重建', '封存'].every(k => dropdownTexts.some(t => t.includes(k))), JSON.stringify(dropdownTexts));
  await page.keyboard.press('Escape');
  await sleep(400);

  // 6b. 非 DEV 行（TEST，第 2 页）：零写操作——不渲染「操作」下拉触发器
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^2$/ }).click();
  await sleep(600);
  const testRow = page.locator(ROW).filter({ hasText: '听力训练助手' });
  h.check('非 DEV 行（测试）不出「操作」下拉（WSP_007 不可达不出现）', (await testRow.getByRole('button', { name: /操\s*作/ }).count()) === 0);
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^1$/ }).click();
  await sleep(600);

  // 6c. 封存行抽屉：仅唤醒（重活三写拒——封存态卷已删先唤醒）
  await page.locator(ROW).filter({ hasText: '口算天天练' }).getByRole('button', { name: /详\s*情/ }).click();
  const sealedDrawer = page.locator('.n-drawer');
  await sealedDrawer.getByText('封存包寻址键').waitFor({ timeout: 10000 });
  const sealedActions = await sealedDrawer.locator('.action-row button').allTextContents();
  h.check('封存抽屉仅唤醒', sealedActions.length === 1 && sealedActions[0].includes('唤醒'), JSON.stringify(sealedActions));
  h.check('封存抽屉：包寻址键 + 卷容缺占位（-）', (await sealedDrawer.getByText('workspace-sealed/7394120209092500097.tar.gz').count()) > 0 && (await sealedDrawer.getByText('-', { exact: true }).count()) > 0);
  await page.keyboard.press('Escape');
  await sleep(600);

  // 6c-2. 未生成项目抽屉：预览链接行仍在，显「尚未生成（无预览链接）」占位（同项目详情口径）
  await page.locator(ROW).filter({ hasText: '错题本同步工具' }).getByRole('button', { name: /详\s*情/ }).click();
  const ungeneratedDrawer = page.locator('.n-drawer');
  await ungeneratedDrawer.getByText('预览网络名').waitFor({ timeout: 10000 });
  h.check('未生成项目抽屉：预览链接行显占位（尚未生成）', (await ungeneratedDrawer.getByText('尚未生成（无预览链接）').count()) > 0);
  await page.keyboard.press('Escape');
  await sleep(600);

  // 6d. 置备中行抽屉：仅唤醒（重活三写拒——置备在途）+ 无所属项目空态
  await page.locator(ROW).filter({ hasText: 'ws-7394120209100300102-app' }).getByRole('button', { name: /详\s*情/ }).click();
  const provisioningDrawer = page.locator('.n-drawer');
  await provisioningDrawer.getByText('预览网络名').waitFor({ timeout: 10000 });
  const provisioningActions = await provisioningDrawer.locator('.action-row button').allTextContents();
  h.check('置备中抽屉仅唤醒', provisioningActions.length === 1 && provisioningActions[0].includes('唤醒'), JSON.stringify(provisioningActions));
  h.check('置备中抽屉：无所属项目空态（工作区先于项目）', (await provisioningDrawer.getByText('无所属项目', { exact: false }).count()) > 0);
  h.check('置备中抽屉实态未采样占位（#103 全 null 档）', (await provisioningDrawer.getByText('未采样').count()) > 0);
  await page.keyboard.press('Escape');
  await sleep(600);

  /* ================= 7. 写失败透传 toast（409 WSP_015；行下拉重建路径） ================= */
  state.failNextWorkspaceWrite = true;
  await page.locator(ROW).filter({ hasText: '教研备课知识库' }).getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option', { hasText: '重建' }).click();
  await page.locator('.n-dialog').getByText('ws-7394120209100200099-app').waitFor({ timeout: 5000 });
  await page.locator('.n-dialog').getByRole('button', { name: /确\s*认/ }).click();
  const failToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('WSP_015')));
  h.check('写失败 toast 透传 provider message（WSP_015）', Boolean(failToast), JSON.stringify(failToast));
  h.check('写失败 POST rebuild 端点', calls.some(c => c.method === 'POST' && c.path === `/aiplatform/workspaces/${DRIFT_ID}/rebuild`));
  await sleep(400);

  /* ================= 8. 四写成功链：重建 → 休眠 → 封存（漂移抽屉内，直填断言） ================= */
  await page.locator(ROW).filter({ hasText: '教研备课知识库' }).getByRole('button', { name: /详\s*情/ }).click();
  const writeDrawer = page.locator('.n-drawer');
  await writeDrawer.locator('.action-row').waitFor({ timeout: 10000 });

  // 8a. 重建：漂移收敛回运行中；**无二次回读**（详情 GET 计数不增）+ 列表刷新
  const getsBefore = detailGetCount(calls);
  const listCallsBefore = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/workspaces').length;
  await writeDrawer.locator('.action-row button', { hasText: '重建' }).click();
  await confirmDialog(page, '强制重建', DRIFT_CONTAINER);
  const rebuildToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('沙箱已重建')));
  h.check('重建成功 toast', Boolean(rebuildToast));
  h.check('重建 POST /workspaces/{id}/rebuild', calls.some(c => c.method === 'POST' && c.path === `/aiplatform/workspaces/${DRIFT_ID}/rebuild`));
  await sleep(600);
  h.check('重建后抽屉直填实态运行中（响应即新事实）', (await writeDrawer.locator('.n-tag', { hasText: '运行中' }).count()) > 0);
  h.check('重建回执＝动作前采样帧（新实态 + 旧采样时刻同框——不乐观刷新，#103 同口径）', (await writeDrawer.getByText(/采样于 \d+ 分钟前/).count()) > 0);
  h.check('重建后无二次回读（GET 详情计数不增）', detailGetCount(calls) === getsBefore, `${getsBefore} → ${detailGetCount(calls)}`);
  h.check('重建后列表刷新', calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/workspaces').length > listCallsBefore);

  // 8b. 休眠：期望态转休眠
  await writeDrawer.locator('.action-row button', { hasText: '休眠' }).click();
  await confirmDialog(page, '强制休眠', DRIFT_CONTAINER);
  const hibernateToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('沙箱已休眠')));
  h.check('休眠成功 toast + POST 端点', Boolean(hibernateToast) && calls.some(c => c.method === 'POST' && c.path === `/aiplatform/workspaces/${DRIFT_ID}/hibernate`));
  await sleep(400);
  h.check('休眠后抽屉期望态=休眠（直填）', (await writeDrawer.locator('.n-tag', { hasText: '休眠' }).count()) > 0);

  // 8c. 封存：期望态转封存 + 包元数据出现 + 卷容缺
  await writeDrawer.locator('.action-row button', { hasText: '封存' }).click();
  await confirmDialog(page, '封存沙箱', DRIFT_CONTAINER);
  const sealToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('沙箱已封存')));
  h.check('封存成功 toast + POST 端点', Boolean(sealToast) && calls.some(c => c.method === 'POST' && c.path === `/aiplatform/workspaces/${DRIFT_ID}/seal`));
  await sleep(400);
  h.check('封存后抽屉：期望态=封存 + 包寻址键 + 卷容缺（-）', (await writeDrawer.locator('.n-tag', { hasText: '封存' }).count()) > 0 && (await writeDrawer.getByText(`workspace-sealed/${DRIFT_ID}.tar.gz`).count()) > 0 && (await writeDrawer.getByText('-', { exact: true }).count()) > 0);
  // 封存后重活三写消失（仅剩唤醒）
  const afterSealActions = await writeDrawer.locator('.action-row button').allTextContents();
  h.check('封存后抽屉仅剩唤醒（按态重算）', afterSealActions.length === 1 && afterSealActions[0].includes('唤醒'), JSON.stringify(afterSealActions));
  await page.keyboard.press('Escape');
  await sleep(600);

  /* ================= 9. 唤醒（封存态深度唤醒）：封存字段清空 + 卷探查恢复 ================= */
  await page.locator(ROW).filter({ hasText: '口算天天练' }).getByRole('button', { name: /详\s*情/ }).click();
  const wakeDrawer = page.locator('.n-drawer');
  await wakeDrawer.getByText('封存包寻址键').waitFor({ timeout: 10000 });
  await wakeDrawer.locator('.action-row button', { hasText: '唤醒' }).click();
  await confirmDialog(page, '唤醒沙箱', /ws-7394120209092500097-app/);
  const wakeToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('沙箱已唤醒')));
  h.check('唤醒成功 toast + POST wake 端点', Boolean(wakeToast) && calls.some(c => c.method === 'POST' && c.path === '/aiplatform/workspaces/7394120209092500097/wake'));
  await sleep(600);
  h.check('深度唤醒后：封存字段清空（封存时刻不渲染）', (await wakeDrawer.getByText('封存时刻').count()) === 0);
  h.check('深度唤醒后：期望运行 + 实态运行中 + 卷探查恢复（2 GB）', (await wakeDrawer.locator('.n-tag', { hasText: '运行中' }).count()) > 0 && (await wakeDrawer.getByText('2 GB', { exact: true }).count()) > 0);

  /* ================= 10. 一键回收·失联行「确认回收」（#105，BFF #129）：工作区级全清回执 ================= */
  // 10a. 按钮显隐：失联行有「确认回收」，健康行无（lostAt 非 null＋workspace:reclaim 码双门）
  await page.keyboard.press('Escape');
  await sleep(600);
  h.check('失联行渲染「确认回收」钮', (await lostRow.getByRole('button', { name: /确\s*认\s*回\s*收/ }).count()) > 0);
  h.check('健康行无「确认回收」钮（首行）', (await firstRow.getByRole('button', { name: /确\s*认\s*回\s*收/ }).count()) === 0);

  // 10b. 确认弹窗展示回收范围（工作区级＝只删单台沙箱、项目仍在）+ 容器名对账锚点
  await lostRow.getByRole('button', { name: /确\s*认\s*回\s*收/ }).click();
  const reclaimDialog = page.locator('.n-dialog');
  await reclaimDialog.getByText('回收沙箱').first().waitFor({ timeout: 5000 });
  h.check('回收确认弹窗展示范围（只删单台沙箱、项目仍在）', (await reclaimDialog.getByText('只删单台沙箱').count()) > 0);
  h.check('回收确认弹窗容器名对账锚点', (await reclaimDialog.getByText('ws-7394120209092000096-app').count()) > 0);
  await reclaimDialog.getByRole('button', { name: /确\s*认/ }).click();
  // 等确认弹窗退场再断言回执单钮（onPositiveClick  Promise 收口后关窗——退场动画期双窗并存会污染按钮计数）
  await reclaimDialog.waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});

  // 10c. 同形回执 modal：工作区级 + 逐面全清/项目面未触碰 + 零残留成功条 + 无重试钮
  const receipt = page.locator('.n-modal, .n-dialog');
  await receipt.getByText('回收回执').waitFor({ timeout: 5000 });
  h.check('回执 POST /workspaces/{id}/reclaim', calls.some(c => c.method === 'POST' && c.path === '/aiplatform/workspaces/7394120209092000096/reclaim'));
  h.check('回执展示回收范围＝工作区级（只删单台沙箱，项目仍在）', (await receipt.getByText('工作区级（只删单台沙箱，项目仍在）').count()) > 0);
  h.check('回执工作区 ID mono 呈现', (await receipt.getByText('7394120209092000096').count()) > 0);
  h.check('回执级联停止在飞 run＝否（无在飞）', (await receipt.getByText('级联停止在飞 run').count()) > 0);
  h.check('逐面结果：容器/卷/注册表行＝已清（×3），项目行＝未触碰（工作区级恒 UNTOUCHED）', (await receipt.locator('.n-tag', { hasText: '已清' }).count()) === 3 && (await receipt.locator('.n-tag', { hasText: '未触碰' }).count()) === 1);
  h.check('零残留成功条（回收完成，零残留）', (await receipt.getByText('回收完成，零残留').count()) > 0);
  h.check('回执仅「知道了」单动作钮、无「重试」钮（RESIDUE/UNKNOWN 不报错重试红线）', (await receipt.getByRole('button', { name: /知\s*道\s*了/ }).count()) === 1 && (await receipt.getByRole('button', { name: /重\s*试/ }).count()) === 0);
  h.check('操作者落痕 + 回收时刻呈现', (await receipt.getByText('E2E Mock').count()) > 0 && (await receipt.getByText('2026-11-13 10:00:00').count()) > 0);
  await receipt.getByRole('button', { name: /知\s*道\s*了/ }).click();
  await sleep(600);

  // 10d. 受理即删：列表刷新后失联行消失
  h.check('回收后列表刷新、失联行消失（受理即删）', (await page.locator(ROW).filter({ hasText: 'ws-7394120209092000096-app' }).count()) === 0);

  /* ================= 11. 一键回收·抽屉回收钮（#105）：残留回执如实红（RESIDUE/UNKNOWN 不静默成功） ================= */
  await page.locator(ROW).filter({ hasText: '班会课素材生成器' }).getByRole('button', { name: /详\s*情/ }).click();
  const residueDrawer = page.locator('.n-drawer');
  await residueDrawer.getByText('预览网络名').waitFor({ timeout: 10000 });
  h.check('抽屉回收钮另立 reclaim-row 危险区（不进按态四写 action-row）', (await residueDrawer.locator('.reclaim-row button', { hasText: '回收沙箱' }).count()) === 1);
  await residueDrawer.locator('.reclaim-row button', { hasText: '回收沙箱' }).click();
  await confirmDialog(page, '回收沙箱', /ws-7394120209092800001-app/);
  await page.locator('.n-dialog').waitFor({ state: 'detached', timeout: 5000 }).catch(() => {});

  // 11b. 残留回执：residueFree=false 警示条 + 卷 RESIDUE 红 + 注册表行 UNKNOWN + 无重试钮
  const residueReceipt = page.locator('.n-modal, .n-dialog');
  await residueReceipt.getByText('回收回执').waitFor({ timeout: 5000 });
  h.check('残留回执 POST /workspaces/{id}/reclaim', calls.some(c => c.method === 'POST' && c.path === '/aiplatform/workspaces/7394120209092800001/reclaim'));
  h.check('UNKNOWN 不算清：residueFree=false →「回收未全成、残留归收编通道」警示条（不当成功静默）', (await residueReceipt.getByText('回收未全成').count()) > 0);
  h.check('逐面如实红：卷＝残留（error tag）+ 注册表行＝未知（warning tag）', (await residueReceipt.locator('.n-tag', { hasText: '残留' }).count()) === 1 && (await residueReceipt.locator('.n-tag', { hasText: '未知' }).count()) === 1);
  h.check('零残留判据＝否（residueFree 如实分示）', (await residueReceipt.getByText('零残留判据').count()) > 0);
  h.check('残留回执无「重试」钮（仅「知道了」——残留归扫描轮/手动清扫收编）', (await residueReceipt.getByRole('button', { name: /知\s*道\s*了/ }).count()) === 1 && (await residueReceipt.getByRole('button', { name: /重\s*试/ }).count()) === 0);
  await residueReceipt.getByRole('button', { name: /知\s*道\s*了/ }).click();
  await sleep(600);
  h.check('回收后抽屉关闭（回执收口——残留归收编通道，不再是管理对话对象）', (await page.locator('.n-drawer').count()) === 0);
  h.check('残留行保留在清单（注册表行 UNKNOWN 归收编通道，扫描轮复扫——不静默消失）', (await page.locator(ROW).filter({ hasText: 'ws-7394120209092800001-app' }).count()) === 1);

  /* ================= 12. 写码门控（#138）：workspace:write／workspace:reclaim 各自显隐 ================= */
  async function withWsPermissions(codes, run) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const p = await ctx.newPage();
      p.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
      const mock = await installAiplatformMocks(p, {
        workspace: structuredClone(pristineWorkspace),
        authOverride: { roleCodes: ['OPERATOR'], permissions: codes }
      });
      await p.goto(`${BASE}/auth/login`);
      await p.getByPlaceholder('请输入用户名').fill('operator');
      await p.getByPlaceholder('请输入密码').fill('Hcy@2026');
      await p.getByRole('button', { name: /确\s*认/ }).click();
      await p.waitForURL(/\/workbench/, { timeout: 15000 });
      await p.goto(`${BASE}/aiplatform/workspace`);
      await p.locator(ROW).first().waitFor({ timeout: 15000 });
      await run(p, mock);
    } finally {
      await ctx.close();
    }
  }

  // 12a. 仅 workspace:read：无「操作」下拉、无「确认回收」，零写请求
  await withWsPermissions(['admin:aiplatform:workspace:read'], async (p, mock) => {
    const firstDevRow = p.locator(ROW).filter({ hasText: 'ws-7394120209100500098-app' });
    const lost = p.locator(ROW).filter({ hasText: 'ws-7394120209092000096-app' });
    h.check(
      '仅 workspace:read：DEV 行无「操作」下拉、失联行无「确认回收」',
      (await firstDevRow.getByRole('button', { name: /操\s*作/ }).count()) === 0 &&
        (await lost.getByRole('button', { name: /确\s*认\s*回\s*收/ }).count()) === 0
    );
    h.check('仅 workspace:read：零写/回收请求', mock.calls.every(c => !/\/workspaces\/[^/]+\/(wake|hibernate|rebuild|seal|reclaim)$/.test(c.path)));
  });

  // 12b. workspace:read + workspace:write：DEV 行有「操作」下拉，失联行无「确认回收」
  await withWsPermissions(
    ['admin:aiplatform:workspace:read', 'admin:aiplatform:workspace:write'],
    async (p, mock) => {
      const firstDevRow = p.locator(ROW).filter({ hasText: 'ws-7394120209100500098-app' });
      const lost = p.locator(ROW).filter({ hasText: 'ws-7394120209092000096-app' });
      h.check(
        '有 workspace:write：DEV 行渲染「操作」下拉、失联行无「确认回收」',
        (await firstDevRow.getByRole('button', { name: /操\s*作/ }).count()) === 1 &&
          (await lost.getByRole('button', { name: /确\s*认\s*回\s*收/ }).count()) === 0
      );
      h.check('有 workspace:write 无 workspace:reclaim：零 reclaim 请求', mock.calls.every(c => !c.path.endsWith('/reclaim')));
    }
  );

  // 12c. workspace:read + workspace:reclaim：失联行有「确认回收」，DEV 行无「操作」下拉
  await withWsPermissions(
    ['admin:aiplatform:workspace:read', 'admin:aiplatform:workspace:reclaim'],
    async (p, mock) => {
      const firstDevRow = p.locator(ROW).filter({ hasText: 'ws-7394120209100500098-app' });
      const lost = p.locator(ROW).filter({ hasText: 'ws-7394120209092000096-app' });
      h.check(
        '有 workspace:reclaim：失联行渲染「确认回收」、DEV 行无「操作」下拉',
        (await lost.getByRole('button', { name: /确\s*认\s*回\s*收/ }).count()) === 1 &&
          (await firstDevRow.getByRole('button', { name: /操\s*作/ }).count()) === 0
      );
      h.check('有 workspace:reclaim 无 workspace:write：零写请求', mock.calls.every(c => !/\/(wake|hibernate|rebuild|seal)$/.test(c.path)));
    }
  );
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    // 浏览器不关闭会挂住 node 事件循环（异常路径也要收口）
    if (browser) await browser.close();
    h.summary('aiplatform-workspace E2E');
  });
