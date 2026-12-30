/**
 * AI 平台技能管理页 E2E（#67 验收；#68 指派并入；#136 两签合并）——headless Chrome
 * （playwright-core 系统 channel，免下载浏览器）+ page.route 全量 mock（fixtures 见
 * support/skill-fixtures.mjs）。
 *
 * #136 页签合并验收：技能管理页两签（技能列表／指派配置）、默认首签技能列表；`?tab=` query
 * 直达＋刷新保留＋切签写回 query＋切签加载对应数据（指派配置外挂卸载后重新挂载）；旧深链
 * `/aiplatform/skill/assignment` 不重定向落 404；侧栏菜单树移除“指派配置”退役叶；写码
 * 门控 `skill:write`（无写码：安装钮／行操作下拉／指派保存钮不出现，读面照常）。
 *
 * 技能列表（#67 十条）：清单渲染契约字段（无分页控件、内置在前、内置行 `-` 占位、可更新标记
 * true/false/null 三态）/ #145 详情独立页 `/aiplatform/skill/:id`（入口／直达／返回／面包屑／刷新保留定位＋
 * 基本信息全字段 + frontmatter 泛型键值四型值 + 正文全文 + 资源折叠＋builtin: 路径段编码回显／详情动作矩阵与门控）/
 * 安装单步表单（repoUrl + 排除目录段 tag 手输 → POST body 断言；成功不关窗切回执态「本次装入
 * N 项」+ 完成即关 + 父页刷新；失败 502 SKL_004 留窗透传）/ 动作矩阵门控（停用⇄启用互斥 +
 * 更新/卸载/留痕仅安装行——内置行仅停用）/ 停用⇄启用 / 卸载（确认 + toast + 行消失；409 SKL_008
 * 透传）/ 显式更新（$dialog 来源包对账 → 回执态 modal from→to + 移除名单 + 终态行集 + from==to
 * 幂等呈现；409 SKL_013 透传）/ 更新留痕（行级动作 → NDrawer 时间线倒序、按来源包 query）。
 *
 * 指派配置（#68 七条＋#112 两条，作为指派配置页签验收）：两签 label 端侧映射（main=主智能体/
 * executor=run 执行体——响应无 slotName；subagent 槽已拆、签不再出现）＋切签/进入加载对应 GET
 * 预填 / 选项表不列 builtin＋行上下文列取自技能清单＋停用行可勾与状态 warning tag（终态语义：
 * 停用不解除指派）/ 保存＝直接 PUT {skillIds[]}＋toast 无确认弹窗、空勾选＝清空、成功后回读刷新 /
 * 写码门控保存钮 / 失败透传 message toast（400 SKL_011 注入代表样）/ 空选项集引导（零安装行 →
 * NEmpty＋跳技能管理，无裸空表无保存钮）。#112：预检端点平台已拆（404 PRJ_064）——面板无「预检」
 * 按钮、全程零 precheck 请求。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/skill.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as skillFixtures from './support/skill-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ROW = '.n-data-table-tbody .n-data-table-tr';
/** 各靶（fixtures 单一事实源）：a1 停用 / a2 启用 / b1 卸载 / a3 更新移除。 */
const DISABLE_ID = skillFixtures.DISABLE_ID;
const ENABLE_ID = skillFixtures.ENABLE_ID;
const UNINSTALL_ID = skillFixtures.UNINSTALL_ID;
const REMOVED_ID = skillFixtures.REMOVED_ID;
const EMPTY_SLOT_ROW_ID = skillFixtures.EMPTY_SLOT_ROW_ID;

const h = createHarness();

/** 浏览器引用提升（main 的 finally 要收口关闭；不关闭会挂住 node 事件循环）。 */
let browser = null;

/** 取 calls 里最后一条技能清单请求。 */
function lastListCall(calls) {
  return calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/skills').at(-1);
}

const DETAIL_ROOT = '.aiplatform-skill-detail-page';

/** 直达技能详情独立页（#145：路由段 encodeURIComponent；`builtin:` 前缀编码为 builtin%3A…）。 */
async function gotoSkillDetail(page, skillId, query = '') {
  await page.goto(`${BASE}/aiplatform/skill/${encodeURIComponent(skillId)}${query}`);
  await page
    .locator(`${DETAIL_ROOT} .skill-detail-body, ${DETAIL_ROOT} .skill-detail-error`)
    .first()
    .waitFor({ timeout: 15000 });
  await sleep(300);
}

/** 取元素文本（trim；不存在空串）。 */
async function detailText(page, selector) {
  return ((await page.locator(selector).first().innerText().catch(() => '')) ?? '').trim();
}

/** 取 calls 里指定槽位指派读面（GET）请求数。 */
function assignmentGetCount(calls, slot) {
  return calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/skills/assignments/${slot}`).length;
}

/** 取 calls 里指定槽位指派写（PUT）最后一条 body 解析。 */
function lastAssignPut(calls, slot) {
  const call = calls.filter(c => c.method === 'PUT' && c.path === `/aiplatform/skills/assignments/${slot}`).at(-1);
  return call ? JSON.parse(call.body ?? '{}') : null;
}

/** ISO Instant（UTC 带 Z）→ 本地时区 'YYYY-MM-DD HH:mm:ss'（镜像页侧 formatDateTime 折算）。 */
const pad = n => String(n).padStart(2, '0');
function localFmt(instant) {
  const d = new Date(instant);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** 行勾选态（selection 列 checkbox 的 checked 类）。 */
async function rowChecked(row) {
  return (await row.locator('.n-checkbox--checked').count()) > 0;
}

/** 勾/取消勾一行（点击行内 checkbox toggle）。 */
async function toggleRow(row) {
  await row.locator('.n-checkbox').first().click();
  await sleep(300);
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
      (await page.locator(ROW).count()) === 0
  );
}

/** 开行「操作」下拉 → 返回选项文本数组（收窄到最后一个 menu 实例——前序菜单 leave 过渡会短暂并存）。 */
async function openRowMenu(page, rowLocator) {
  await rowLocator.getByRole('button', { name: /^操\s*作$/ }).click();
  await sleep(300);
  const menu = page.locator('.n-dropdown-menu').last();
  await menu.waitFor({ timeout: 5000 });
  const texts = (await menu.locator('.n-dropdown-option').allTextContents()).map(t => t.trim());
  await page.keyboard.press('Escape');
  await sleep(400);
  return texts;
}

/** 开行「操作」下拉并选中指定动作（同一收窄口径；确认流随后接管）。 */
async function pickRowAction(page, rowLocator, label) {
  await rowLocator.getByRole('button', { name: /^操\s*作$/ }).click();
  await sleep(300);
  await page.locator('.n-dropdown-menu').last().locator('.n-dropdown-option', { hasText: label }).first().click();
}

async function main() {
  // ---- 前置：dev server 须在 :3001（CORS 只放行 3001，残留旧 server 会顺延 3002） ----
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-skill E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  // order fixtures 一并挂载（域间关联先例）；#134 起登录默认落 /workbench
  const { calls, state } = await installAiplatformMocks(page, { order: orderFixtures, skill: skillFixtures });
  const dialog = page.locator('.n-dialog');

  /* ================= 1. 登录 → 侧栏「技能管理」菜单点亮（指派配置退役叶不在树） ================= */
  await page.goto(`${BASE}/auth/login`);
  await page.getByPlaceholder('请输入用户名').fill('admin');
  await page.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await page.getByRole('button', { name: /确\s*认/ }).click();
  await page.waitForURL(/\/workbench/, { timeout: 15000 });
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
  // #134 登录默认落 /workbench（AI 平台目录非当前路径默认折叠）——展开后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  // #135 二级目录分组：展开「平台配置」目录后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('平台配置', { exact: true }).first().click();
  await sleep(300);
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「技能管理」叶子', menuItemTexts.some(t => t.includes('技能管理')));
  h.check('侧栏不再有「指派配置」退役叶', menuItemTexts.every(t => !t.includes('指派配置')));

  /* ================= 2. #136 两签：默认首签／query 直达／刷新保留／切签加载／旧深链 404 ================= */
  // 菜单→路由跳转与 addRoute 时序竞态（#58 坑与定案）——直达 URL 规避
  await page.goto(`${BASE}/aiplatform/skill`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/skill 且默认首签技能列表', page.url().includes('/aiplatform/skill') && new URL(page.url()).searchParams.get('tab') === null);
  h.check('默认首签激活「技能列表」页签', (await activeTabText(page)) === '技能列表', await activeTabText(page));
  const outerTabs = (await page.locator('.n-tabs-tab').allTextContents()).map(t => t.trim());
  h.check(
    '技能管理页两签：技能列表／指派配置',
    ['技能列表', '指派配置'].every(label => outerTabs.includes(label)),
    JSON.stringify(outerTabs)
  );
  await sleep(400);
  h.check('默认首签加载技能清单（GET /skills），不触发指派读口', calls.some(c => c.method === 'GET' && c.path === '/aiplatform/skills') && assignmentGetCount(calls, 'main') === 0 && assignmentGetCount(calls, 'executor') === 0);

  // 旧独立路由键退役：深链不重定向、原地 404
  await checkRetired404(page, '/aiplatform/skill/assignment');

  // 切签「指派配置」：URL 写回 ?tab=assignment ＋ 进入即加载指派预填
  await page.goto(`${BASE}/aiplatform/skill`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await page.locator('.n-tabs-tab').filter({ hasText: '指派配置' }).first().click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(600);
  h.check('切签后 URL query 写回 tab=assignment', new URL(page.url()).searchParams.get('tab') === 'assignment', page.url());
  h.check('切签后激活「指派配置」页签', (await activeTabText(page)) === '指派配置', await activeTabText(page));
  h.check('切签加载指派读口 GET /skills/assignments/main', assignmentGetCount(calls, 'main') >= 1);

  // 刷新保留：?tab=assignment 直达，刷新后仍在指派配置页签并重新加载预填
  const mainGetsBeforeReload = assignmentGetCount(calls, 'main');
  await page.reload();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(600);
  h.check('刷新保留页签（URL tab=assignment 且激活「指派配置」）', new URL(page.url()).searchParams.get('tab') === 'assignment' && (await activeTabText(page)) === '指派配置');
  h.check('刷新后重新加载指派预填读口', assignmentGetCount(calls, 'main') > mainGetsBeforeReload);

  /* ================= 3. 指派配置页签：两槽 label 端侧映射（响应无 slotName）；subagent 签不再出现（#112） ================= */
  const tabTexts = await page.locator('.n-tabs-tab').allTextContents();
  h.check(
    '两签 label 端侧映射：主智能体 / run 执行体',
    ['主智能体', 'run 执行体'].every(label => tabTexts.some(t => t.includes(label))),
    JSON.stringify(tabTexts)
  );
  h.check('subagent 槽已拆：无「子智能体」签', tabTexts.every(t => !t.includes('子智能体')), JSON.stringify(tabTexts));

  /* ================= 4. 选项表不列 builtin（门控可达即排除）＋行上下文列 ================= */
  const rowCount = await page.locator(ROW).count();
  h.check('选项表 5 行＝安装行全量（builtin 不列）', rowCount === 5, `实际 ${rowCount} 行`);
  const rowTexts = await page.locator(ROW).allTextContents();
  h.check('无内置来源行（builtin: 三行不入选项集）', rowTexts.every(t => !t.includes('内置')), JSON.stringify(rowTexts));
  const contextRow = page.locator(ROW).filter({ hasText: 'pdf-export' });
  h.check(
    '行上下文列取自技能清单（名称/描述/来源/状态）',
    (await contextRow.getByText('将项目交付文档导出为 PDF').count()) > 0 &&
      (await contextRow.getByText('安装').count()) > 0 &&
      (await contextRow.locator('.n-tag', { hasText: '启用' }).count()) > 0
  );

  /* ================= 5. main 签进入即加载 GET 预填；停用行照常预勾＋warning tag ================= */
  await sleep(600);
  h.check('进入即加载 GET /skills/assignments/main（预填源）', assignmentGetCount(calls, 'main') >= 1);
  const pdfRow = page.locator(ROW).filter({ hasText: 'pdf-export' });
  const csvRow = page.locator(ROW).filter({ hasText: 'csv-analyzer' });
  const sqlRow = page.locator(ROW).filter({ hasText: 'sql-helper' });
  h.check('main 预填：pdf-export + csv-analyzer 预勾（GET skills[].id）', (await rowChecked(pdfRow)) && (await rowChecked(csvRow)));
  h.check('main 预填：未指派行不勾（sql-helper）', !(await rowChecked(sqlRow)));
  // 停用行＝指派了但已停用（装配退化警示）：状态 tag 以警示色呈现（Naive tag type 不落 DOM class，
  // 走 cssVars 着色——以 computed 背景色差异化断言，不锚定主题具体色值）
  const statusTagColor = async row => row.locator('.n-tag').first().evaluate(el => getComputedStyle(el).backgroundColor);
  const csvTagColor = await statusTagColor(csvRow);
  const pdfTagColor = await statusTagColor(pdfRow);
  h.check(
    '停用指派行：状态 tag 警示色呈现「指派了但已停用」实态（区别于启用行）',
    (await csvRow.locator('.n-tag', { hasText: '停用' }).count()) > 0 && csvTagColor !== pdfTagColor,
    `csv=${csvTagColor} pdf=${pdfTagColor}`
  );

  /* ================= 6. 动作行只余保存钮（#112：预检端点已拆，预检钮不再出现） ================= */
  h.check('保存钮在（skill:write 权限码门控下渲染）', (await page.getByRole('button', { name: /保\s*存/ }).count()) === 1);
  h.check('无「预检」按钮（预检端点已拆 404 PRJ_064）', (await page.getByRole('button', { name: /预\s*检/ }).count()) === 0);

  /* ================= 7. 增减保存：直接 PUT 整包（无确认弹窗）＋toast＋回读刷新 ================= */
  const mainGetsBefore = assignmentGetCount(calls, 'main');
  await toggleRow(pdfRow); // 取消 pdf-export
  await toggleRow(sqlRow); // 新勾 sql-helper
  await page.getByRole('button', { name: /保\s*存/ }).click();
  const savedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已保存')));
  h.check('保存成功 toast（槽位名插值）', Boolean(savedToast) && savedToast.some(m => m.includes('主智能体')), JSON.stringify(savedToast));
  h.check('保存无确认弹窗（直接 PUT）', (await page.locator('.n-dialog').count()) === 0);
  const putBody = lastAssignPut(calls, 'main');
  h.check(
    'PUT body：整包替换 {skillIds[]}（取消 pdf-export + 新勾 sql-helper，csv-analyzer 保留）',
    Boolean(putBody) && JSON.stringify([...(putBody.skillIds ?? [])].sort()) === JSON.stringify([ENABLE_ID, REMOVED_ID].sort()),
    putBody ? JSON.stringify(putBody) : 'no PUT call'
  );
  await sleep(600);
  h.check('成功后回读刷新（GET assignments/main 再入）', assignmentGetCount(calls, 'main') === mainGetsBefore + 1);
  h.check('回读后勾选态＝新终态（csv-analyzer+sql-helper 勾、pdf-export 不勾）', (await rowChecked(csvRow)) && (await rowChecked(sqlRow)) && !(await rowChecked(pdfRow)));

  /* ================= 8. 切签 executor：加载对应 GET 预填 → 清空保存（空勾选＝清空指派） ================= */
  await page.locator('.n-tabs-tab').filter({ hasText: 'run 执行体' }).click();
  await page.locator(ROW).filter({ hasText: 'seo-audit' }).waitFor({ timeout: 10000 });
  await sleep(600);
  h.check('切签加载 GET /skills/assignments/executor', assignmentGetCount(calls, 'executor') >= 1);
  const seoRow = page.locator(ROW).filter({ hasText: 'seo-audit' });
  h.check('executor 预填：seo-audit 预勾', await rowChecked(seoRow));
  const execGetsBefore = assignmentGetCount(calls, 'executor');
  await toggleRow(seoRow); // 取消唯一预勾 → 空勾选
  await page.getByRole('button', { name: /保\s*存/ }).click();
  const clearedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已保存')));
  h.check('清空保存成功 toast', Boolean(clearedToast));
  const clearBody = lastAssignPut(calls, 'executor');
  h.check('空勾选保存＝PUT skillIds:[]（清空指派）', Boolean(clearBody) && JSON.stringify(clearBody.skillIds) === '[]', JSON.stringify(clearBody));
  await sleep(600);
  h.check('清空后回读刷新且勾选归零', assignmentGetCount(calls, 'executor') === execGetsBefore + 1 && !(await rowChecked(seoRow)));

  /* ================= 9. executor 空→非空：勾一项保存 ================= */
  const docRow = page.locator(ROW).filter({ hasText: 'doc-writer' });
  h.check('executor 空预填（上节已清空，全不勾）', !(await rowChecked(docRow)));
  await toggleRow(docRow);
  await page.getByRole('button', { name: /保\s*存/ }).click();
  await waitForMessage(page, msgs => msgs.some(m => m.includes('已保存')));
  const execBody = lastAssignPut(calls, 'executor');
  h.check('空→非空保存：PUT skillIds=[doc-writer id]', Boolean(execBody) && JSON.stringify(execBody.skillIds) === JSON.stringify([EMPTY_SLOT_ROW_ID]), JSON.stringify(execBody));
  await sleep(600);
  h.check('回读后 doc-writer 保持勾选（终态确认）', await rowChecked(docRow));

  /* ================= 10. 失败注入：400 SKL_011 透传 toast（无确认、勾选态保留） ================= */
  state.failNextSkillAssign = true;
  await toggleRow(docRow); // executor 取消 doc-writer 勾触发下一次 PUT
  await page.getByRole('button', { name: /保\s*存/ }).click();
  const failToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('SKL_011')));
  h.check('失败 toast 透传 provider message（SKL_011）', Boolean(failToast), JSON.stringify(failToast));
  await sleep(600);
  h.check('失败后勾选态保留（未回读、可修正重试）', (await rowChecked(docRow)) === false);

  /* ================= 11. 全程零 precheck 请求（#112：前端已无调用） ================= */
  h.check(
    '全程零 precheck 请求（端点已拆，前端无调用）',
    calls.every(c => !c.path.includes('/precheck')),
    JSON.stringify(calls.filter(c => c.path.includes('/precheck')).map(c => `${c.method} ${c.path}`))
  );

  /* ================= 12. 切回「技能列表」页签：URL 写回 tab=list ＋ 列表重新加载 ================= */
  await page.locator('.n-tabs-tab').filter({ hasText: '技能列表' }).first().click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(600);
  h.check('切回技能列表：URL query tab=list', new URL(page.url()).searchParams.get('tab') === 'list', page.url());
  h.check('切回技能列表：激活「技能列表」页签且清单渲染 9 行', (await activeTabText(page)) === '技能列表' && (await page.locator(ROW).count()) === 9, `rows=${await page.locator(ROW).count()}`);

  /* ================= 13. 技能列表：清单渲染契约字段（无分页 + 内置在前 + 内置行占位 + 可更新三态 + 自产行） ================= */
  h.check('清单全量 9 行（内置 3 + 安装 5 + 自产 1，无分页切片）', (await page.locator(ROW).count()) === 9, `实际 ${await page.locator(ROW).count()} 行`);
  h.check('无分页控件（有界目录契约）', (await page.locator('.n-pagination').count()) === 0);
  h.check('初始请求无查询参数', (lastListCall(calls)?.query ?? '') === '', lastListCall(calls)?.query);
  // 服务端排序内置在前：前 3 行「内置」、第 4-8 行「安装」、第 9 行「自产」
  const sourceTexts = await page.locator(ROW).allTextContents();
  h.check(
    '内置在前（前 3 行内置、第 4-8 行安装、第 9 行自产）',
    sourceTexts.slice(0, 3).every(t => t.includes('内置')) && sourceTexts.slice(3, 8).every(t => t.includes('安装')) && sourceTexts.slice(8).every(t => t.includes('自产'))
  );
  // 自产行（#71 观测扩展）：sourcePackage/version＝虚拟值 self——清单扫视面 `-` 占位（详情如实直读分治）
  const selfRow = page.locator(ROW).filter({ hasText: 'api-doc-gen' });
  h.check('自产行：package/version 列 `-` 占位（self 零信息量）', (await selfRow.getByText('self').count()) === 0 && (await selfRow.getByText('-', { exact: true }).count()) >= 2, await selfRow.textContent());
  // 首行（builtin:web-search）：名称 + 四列 null 占位 '-'
  const firstRow = page.locator(ROW).first();
  h.check('内置行：名称直显 + 描述', (await firstRow.getByText('web-search').count()) > 0 && (await firstRow.getByText('联网搜索增强工具技能').count()) > 0);
  h.check('内置行：来源包/版本/操作者/可更新均 "-" 占位（null 四列）', (await firstRow.getByText('-', { exact: true }).count()) >= 4);
  h.check('内置行：statusName 直读（启用 tag）', (await firstRow.locator('.n-tag', { hasText: '启用' }).count()) > 0);
  // 安装行 a1：来源包/版本 mono、装者留痕、可更新 true tag
  const installedRow = page.locator(ROW).filter({ hasText: 'pdf-export' });
  h.check('安装行：来源包 + 版本（装时 commit）mono 直读', (await installedRow.getByText(skillFixtures.PACK_A).count()) > 0 && (await installedRow.getByText(skillFixtures.PACK_A_FROM).count()) > 0);
  h.check('安装行：最近操作者（装者留痕）', (await installedRow.getByText('王建设').count()) > 0);
  h.check('安装行：可更新 true →「可更新」tag', (await installedRow.locator('.n-tag', { hasText: '可更新' }).count()) > 0);
  // PACK_B 可更新 false / PACK_C null → 无 tag 有 '-'
  const upToDateRow = page.locator(ROW).filter({ hasText: 'seo-audit' });
  h.check('安装行：可更新 false → "-" 占位', (await upToDateRow.locator('.n-tag', { hasText: '可更新' }).count()) === 0 && (await upToDateRow.getByText('-', { exact: true }).count()) > 0);
  const uncheckedRow = page.locator(ROW).filter({ hasText: 'doc-writer' });
  h.check('安装行：可更新 null（未检查过）→ "-" 占位', (await uncheckedRow.locator('.n-tag', { hasText: '可更新' }).count()) === 0);
  // 停用行 a2：statusName 直读 + 陈运营最近操作
  const disabledRow = page.locator(ROW).filter({ hasText: 'csv-analyzer' });
  h.check('停用行：statusName 直读（停用 tag）+ 操作者', (await disabledRow.locator('.n-tag', { hasText: '停用' }).count()) > 0 && (await disabledRow.getByText('陈运营').count()) > 0);

  /* ================= 14. 详情独立页（#145）：入口/直达/返回/面包屑/刷新定位/全字段/frontmatter/正文/资源/builtin 编码/404 ================= */
  const detailRoot = page.locator(DETAIL_ROOT);
  await installedRow.getByRole('button', { name: /详\s*情/ }).click();
  await page.waitForURL(new RegExp(`/aiplatform/skill/${DISABLE_ID}$`), { timeout: 15000 });
  await page.locator(`${DETAIL_ROOT} .skill-detail-body`).waitFor({ timeout: 15000 });
  h.check('列表「详情」跳独立详情页 /aiplatform/skill/:id', new URL(page.url()).pathname === `/aiplatform/skill/${DISABLE_ID}`);
  const skillBreadcrumb = ((await page.locator('.n-breadcrumb').first().innerText().catch(() => '')) ?? '').trim();
  h.check('技能详情页面包屑含 技能管理 与 技能详情', skillBreadcrumb.includes('技能管理') && skillBreadcrumb.includes('技能详情'), skillBreadcrumb);
  await detailRoot.getByText(skillFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
  h.check('详情页走 GET /skills/{id}', calls.some(c => c.method === 'GET' && c.path === `/aiplatform/skills/${DISABLE_ID}`));
  h.check(
    '详情头部：标题＋技能名＋opaque 柄直显＋状态 tag',
    (await detailText(page, '.skill-detail-header')).includes('技能详情') &&
      (await detailText(page, '.skill-detail-name')) === 'pdf-export' &&
      (await detailText(page, '.skill-detail-id')) === DISABLE_ID &&
      (await detailText(page, '.skill-detail-status')) === '启用'
  );
  h.check('详情一：基本信息全字段（id mono＝TSID 十进制串 opaque 直显 + 名称 + 状态 tag）', (await detailRoot.getByText(DISABLE_ID).count()) > 0 && (await detailRoot.getByText('pdf-export').count()) > 0 && (await detailRoot.locator('.n-tag', { hasText: '启用' }).count()) > 0);
  h.check('详情一：来源/来源包/版本/操作者/可更新', (await detailRoot.getByText('安装').count()) > 0 && (await detailRoot.getByText(skillFixtures.PACK_A).count()) > 0 && (await detailRoot.getByText(skillFixtures.PACK_A_FROM).count()) > 0 && (await detailRoot.getByText('可更新').count()) > 0);
  h.check('详情二：frontmatter 原始键直出 + string/number 值', (await detailRoot.getByText('license', { exact: true }).count()) > 0 && (await detailRoot.getByText('MIT').count()) > 0 && (await detailRoot.getByText('version', { exact: true }).count()) > 0);
  h.check('详情二：数组值逗号并 + 布尔直读 + 对象 JSON 串', (await detailRoot.getByText('Read, Write, Bash').count()) > 0 && (await detailRoot.getByText('{"owner":"acme","tier":"gold"}').count()) > 0);
  h.check('详情三：正文全文锚点 + 多段呈现', (await detailRoot.getByText('## 使用约束').count()) > 0);
  // 使用计数观测面（#71）：loadCount "12345" → 千分位；lastLoadedAt 同步直显（LocalDateTime 不折算）
  h.check('详情一：使用次数千分位（12345 → 12,345）', (await detailRoot.getByText('12,345').count()) > 0);
  h.check('详情一：最近使用时刻直显', (await detailRoot.getByText('2026-09-21 06:40:00').count()) > 0);
  // 详情四：resources NCollapse（默认全收起——头在、内容不见；点开见全文）
  h.check('详情四：scripts/ 资源节渲染（默认收起）', (await detailRoot.getByText('scripts/ 资源').count()) > 0 && (await detailRoot.getByText('E2E-RESOURCE-ANCHOR').count()) === 0);
  await detailRoot.getByText('scripts/export.sh').click();
  await sleep(400);
  h.check('详情四：展开面板见资源全文（pre 代码块）', (await detailRoot.getByText('E2E-RESOURCE-ANCHOR').count()) > 0);
  // 返回技能管理列表
  await page.locator('.skill-back-btn').click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('详情返回按钮回到技能管理列表', new URL(page.url()).pathname === '/aiplatform/skill');
  // 刷新保留定位（直达＋刷新仍在本技能详情，重新加载详情读口）
  const detailGetsBeforeReload = calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/skills/${DISABLE_ID}`).length;
  await gotoSkillDetail(page, DISABLE_ID);
  h.check('技能详情独立页可直达（URL 保留）', new URL(page.url()).pathname === `/aiplatform/skill/${DISABLE_ID}`);
  await page.reload();
  await page.locator(`${DETAIL_ROOT} .skill-detail-body`).waitFor({ timeout: 15000 });
  await detailRoot.getByText(skillFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
  h.check('刷新保留详情定位（id 不变＋重新加载详情读口）', new URL(page.url()).pathname === `/aiplatform/skill/${DISABLE_ID}` && calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/skills/${DISABLE_ID}`).length > detailGetsBeforeReload);
  await page.locator('.skill-back-btn').click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });

  // 列表行点击进入详情（非按钮单元格）
  await page.locator(ROW).filter({ hasText: 'doc-writer' }).locator('td').first().click();
  await page.waitForURL(new RegExp(`/aiplatform/skill/${EMPTY_SLOT_ROW_ID}$`), { timeout: 15000 });
  await page.locator(`${DETAIL_ROOT} .skill-detail-body`).waitFor({ timeout: 15000 });
  h.check('列表行点击进入技能详情页', new URL(page.url()).pathname === `/aiplatform/skill/${EMPTY_SLOT_ROW_ID}`);
  // 新装行详情：loadCount "0" →「从未加载」两行（#71 三态之二；lastLoadedAt null 同步）
  await detailRoot.getByText(skillFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
  h.check('新装行详情：使用次数/最近使用＝「从未加载」（"0" 三态）', (await detailRoot.getByText('从未加载').count()) === 2);
  await page.locator('.skill-back-btn').click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });

  // 自产行详情：sourcePackage/version 如实直读 self（核对面如实——与清单扫视面分治）＋ 无 scripts
  await gotoSkillDetail(page, skillFixtures.SELF_SKILL_ID);
  await detailRoot.getByText(skillFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
  h.check('自产行详情：来源包/版本如实直读 self', (await detailRoot.getByText('self', { exact: true }).count()) === 2);
  h.check('自产行详情：使用次数 5（loadCount 实值）', (await detailRoot.getByText('2026-09-22 02:15:00').count()) > 0 && (await detailRoot.getByText('内置不适用').count()) === 0);
  h.check('自产行详情：无 scripts/ 资源节（a-only 无 scripts）', (await detailRoot.getByText('scripts/ 资源').count()) === 0);
  // 内置行详情：builtin: 柄两形制直显（opaque 串不数值化）＋路由段 URL 编码（builtin%3A…）＋无 resources 节
  await page.goto(`${BASE}/aiplatform/skill`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await page.locator(ROW).filter({ hasText: 'web-search' }).getByRole('button', { name: /详\s*情/ }).click();
  await page.waitForURL(/\/aiplatform\/skill\/builtin%3Aweb-search$/, { timeout: 15000 });
  await page.locator(`${DETAIL_ROOT} .skill-detail-body`).waitFor({ timeout: 15000 });
  h.check('技能 id 含 builtin: 前缀：路由段 URL 编码（/aiplatform/skill/builtin%3Aweb-search）', new URL(page.url()).pathname === '/aiplatform/skill/builtin%3Aweb-search');
  h.check('技能详情 API 路径段同步编码（GET /skills/builtin%3Aweb-search）', calls.some(c => c.method === 'GET' && c.path === '/aiplatform/skills/builtin%3Aweb-search'));
  await detailRoot.getByText(skillFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
  h.check('内置行详情：builtin: 柄回显还原 opaque 原值（builtin:web-search）', (await detailRoot.getByText('builtin:web-search', { exact: true }).count()) > 0 && (await detailText(page, '.skill-detail-id')) === 'builtin:web-search');
  h.check('内置行详情：使用次数/最近使用＝「内置不适用」（null 三态）', (await detailRoot.getByText('内置不适用').count()) === 2);
  h.check('内置行详情：无 scripts/ 资源节（空对象不渲染）', (await detailRoot.getByText('scripts/ 资源').count()) === 0);
  // 编码详情页刷新保留定位（重新回显同一 opaque 柄）
  await page.reload();
  await page.locator(`${DETAIL_ROOT} .skill-detail-body`).waitFor({ timeout: 15000 });
  h.check('builtin: 详情刷新保留编码路由与回显', new URL(page.url()).pathname === '/aiplatform/skill/builtin%3Aweb-search' && (await detailRoot.getByText('builtin:web-search', { exact: true }).count()) > 0);
  // 未知技能：404 SKL_001 原文页内展示＋返回按钮在场
  await page.goto(`${BASE}/aiplatform/skill/999999999999`);
  await page.locator(`${DETAIL_ROOT} .skill-detail-error`).waitFor({ timeout: 15000 });
  const skillErrText = await page.locator(`${DETAIL_ROOT} .skill-detail-error`).innerText();
  h.check('查无技能详情 404 SKL_001 原文页内展示', skillErrText.includes('SKL_001'), skillErrText);
  h.check('技能详情错误态仍带返回按钮', (await page.locator('.skill-back-btn').count()) === 1);

  /* ================= 14b. 详情页动作矩阵与服务：停用⇄启用／留痕／更新（no-op）／卸载失败门控 ================= */
  await gotoSkillDetail(page, DISABLE_ID);
  await detailRoot.getByText(skillFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
  h.check(
    '安装行详情：安装／停用／更新／卸载／留痕按钮全在场',
    (await page.locator('.skill-action-install').count()) === 1 &&
      (await page.locator('.skill-action-toggle').count()) === 1 &&
      (await detailText(page, '.skill-action-toggle')) === '停用' &&
      (await page.locator('.skill-action-update').count()) === 1 &&
      (await page.locator('.skill-action-uninstall').count()) === 1 &&
      (await page.locator('.skill-action-traces').count()) === 1
  );
  // 详情页安装入口（复用安装单步表单 modal；取消即收口）
  await page.locator('.skill-action-install').click();
  await page.locator('.n-modal').getByText('安装技能').first().waitFor({ timeout: 5000 });
  await page.locator('.n-modal').getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);
  h.check('详情安装入口打开安装表单 modal 且可取消关闭', (await page.locator('.n-modal').isVisible()) === false);
  // 详情页停用→启用（二次确认＋回读刷新）
  const detailGetsBeforeToggle = calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/skills/${DISABLE_ID}`).length;
  await page.locator('.skill-action-toggle').click();
  await dialog.getByText('停用技能').waitFor({ timeout: 5000 });
  h.check('详情停用确认框：目标对账（技能名）+ 可逆提示', (await dialog.getByText('目标：pdf-export').count()) > 0 && (await dialog.getByText('可逆').count()) > 0);
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const detailDisabledToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('技能已停用')));
  h.check('详情停用成功 toast + POST disable 端点', Boolean(detailDisabledToast) && calls.some(c => c.method === 'POST' && c.path === `/aiplatform/skills/${DISABLE_ID}/disable`));
  await sleep(600);
  h.check(
    '详情停用后回读：状态翻停用＋按钮切启用',
    (await detailText(page, '.skill-detail-status')) === '停用' &&
      (await detailText(page, '.skill-action-toggle')) === '启用' &&
      calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/skills/${DISABLE_ID}`).length === detailGetsBeforeToggle + 1
  );
  await page.locator('.skill-action-toggle').click();
  await dialog.getByText('启用技能').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const detailEnabledToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('技能已启用')));
  h.check('详情启用成功 toast + POST enable 端点', Boolean(detailEnabledToast) && calls.some(c => c.method === 'POST' && c.path === `/aiplatform/skills/${DISABLE_ID}/enable`));
  await sleep(600);
  h.check('详情启用后回读：状态恢复启用＋按钮切停用', (await detailText(page, '.skill-detail-status')) === '启用' && (await detailText(page, '.skill-action-toggle')) === '停用');
  // 详情页留痕抽屉（按来源包 query、倒序；更新前预排 2 条）
  await page.locator('.skill-action-traces').click();
  const pageDrawer = page.locator('.n-drawer');
  await pageDrawer.getByText('更新留痕').first().waitFor({ timeout: 5000 });
  await sleep(600);
  const detailTracesCall = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/skills/update-traces').at(-1);
  h.check('详情留痕按来源包 query（sourcePackage 必传）', new URLSearchParams(detailTracesCall?.query ?? '').get('sourcePackage') === skillFixtures.PACK_A, detailTracesCall?.query);
  const detailTimelineItems = pageDrawer.locator('.n-timeline .n-timeline-item');
  await detailTimelineItems.first().waitFor({ timeout: 5000 });
  h.check('详情留痕时间线 2 条（更新前预排）', (await detailTimelineItems.count()) === 2, `实际 ${await detailTimelineItems.count()} 条`);
  await pageDrawer.locator('.n-base-close').first().click();
  await sleep(400);
  await page.goto(`${BASE}/aiplatform/skill`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });

  // 详情页显式更新（no-op from==to）：doc-writer 详情 → 确认 → 回执态 modal → 完成 → 详情回读
  await gotoSkillDetail(page, EMPTY_SLOT_ROW_ID);
  await detailRoot.getByText(skillFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
  await page.locator('.skill-action-update').click();
  await dialog.getByText('更新技能包').waitFor({ timeout: 5000 });
  h.check('详情更新确认框：来源包对账（PACK_C）', (await dialog.getByText(`来源包：${skillFixtures.PACK_C}`).count()) > 0);
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  await page.locator('.n-modal').getByText('更新完成').first().waitFor({ timeout: 5000 });
  h.check('详情更新回执态：no-op 显式「远端未前进，未落痕」', (await page.locator('.n-modal').getByText('远端未前进，未落痕').count()) > 0);
  await page.locator('.n-modal').getByRole('button', { name: /完\s*成/ }).click();
  await sleep(600);
  h.check('详情更新完成后仍停留在本技能详情并回读', new URL(page.url()).pathname === `/aiplatform/skill/${EMPTY_SLOT_ROW_ID}` && (await detailRoot.getByText(skillFixtures.CONTENT_MARK).count()) > 0);
  // 详情页卸载失败：409 SKL_008 透传、留详情
  state.failNextSkillUninstall = true;
  await page.locator('.skill-action-uninstall').click();
  await dialog.getByText('卸载技能').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const detailUninstallFailToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('SKL_008')));
  h.check('详情卸载失败 toast 透传 provider message（SKL_008）', Boolean(detailUninstallFailToast), JSON.stringify(detailUninstallFailToast));
  await sleep(600);
  h.check('详情卸载失败后仍在详情页且内容保留', new URL(page.url()).pathname === `/aiplatform/skill/${EMPTY_SLOT_ROW_ID}` && (await detailRoot.getByText(skillFixtures.CONTENT_MARK).count()) > 0);
  // 内置行详情：仅停用（无更新/卸载/留痕）
  await gotoSkillDetail(page, 'builtin:web-search');
  h.check(
    '内置行详情：仅停用按钮（更新／卸载／留痕不可达不出现）',
    (await page.locator('.skill-action-toggle').count()) === 1 &&
      (await page.locator('.skill-action-update').count()) === 0 &&
      (await page.locator('.skill-action-uninstall').count()) === 0 &&
      (await page.locator('.skill-action-traces').count()) === 0
  );
  // 自产行详情：仅停用
  await gotoSkillDetail(page, skillFixtures.SELF_SKILL_ID);
  h.check(
    '自产行详情：仅停用按钮（更新／卸载／留痕不可达不出现）',
    (await page.locator('.skill-action-toggle').count()) === 1 &&
      (await page.locator('.skill-action-update').count()) === 0 &&
      (await page.locator('.skill-action-uninstall').count()) === 0 &&
      (await page.locator('.skill-action-traces').count()) === 0
  );
  await page.goto(`${BASE}/aiplatform/skill`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });

  /* ================= 15. 动作矩阵门控：互斥 + 安装行专属（不可达不出现） ================= */
  const builtinRow = page.locator(ROW).filter({ hasText: 'web-search' });
  let opts = await openRowMenu(page, builtinRow);
  h.check('内置行下拉：仅停用（更新/卸载/留痕不可达不出现）', opts.length === 1 && opts[0] === '停用', JSON.stringify(opts));
  opts = await openRowMenu(page, disabledRow);
  h.check('停用行下拉：启用（互斥侧）+ 更新/卸载/留痕（安装行）', opts.includes('启用') && !opts.includes('停用') && opts.includes('更新') && opts.includes('卸载') && opts.includes('留痕'), JSON.stringify(opts));
  opts = await openRowMenu(page, page.locator(ROW).filter({ hasText: 'sql-helper' }));
  h.check('启用行下拉：停用 + 更新/卸载/留痕', opts.includes('停用') && !opts.includes('启用') && opts.includes('更新') && opts.includes('卸载') && opts.includes('留痕'), JSON.stringify(opts));
  // 自产行（source=3）：更新/卸载/留痕仅安装行——自产同样不可达（无安装来源包）
  opts = await openRowMenu(page, selfRow);
  h.check('自产行下拉：仅停用（更新/卸载/留痕不可达不出现）', opts.length === 1 && opts[0] === '停用', JSON.stringify(opts));

  /* ================= 16. 停用链：确认（目标对账）→ POST disable → toast + 行态翻转 ================= */
  await pickRowAction(page, installedRow, '停用');
  await dialog.getByText('停用技能').waitFor({ timeout: 5000 });
  h.check('停用确认框：目标对账（技能名）+ 可逆提示', (await dialog.getByText('目标：pdf-export').count()) > 0 && (await dialog.getByText('可逆').count()) > 0);
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const disabledToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('技能已停用')));
  h.check('停用成功 toast + POST disable 端点', Boolean(disabledToast) && calls.some(c => c.method === 'POST' && c.path === `/aiplatform/skills/${DISABLE_ID}/disable`));
  await sleep(600);
  h.check('停用后行态翻转（停用 tag + 操作者落痕）', (await installedRow.locator('.n-tag', { hasText: '停用' }).count()) > 0 && (await installedRow.getByText('E2E Mock').count()) > 0);

  /* ================= 17. 启用链：POST enable → 行恢复启用态 ================= */
  await pickRowAction(page, disabledRow, '启用');
  await dialog.getByText('启用技能').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const enabledToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('技能已启用')));
  h.check('启用成功 toast + POST enable 端点', Boolean(enabledToast) && calls.some(c => c.method === 'POST' && c.path === `/aiplatform/skills/${ENABLE_ID}/enable`));
  await sleep(600);
  h.check('启用后行恢复启用态（tag）', (await disabledRow.locator('.n-tag', { hasText: '启用' }).count()) > 0);

  /* ================= 18. 卸载链（详情页）：不可逆确认 → DELETE → toast + 回列表行消失（回执不消费） ================= */
  await gotoSkillDetail(page, UNINSTALL_ID);
  await detailRoot.getByText('seo-audit').first().waitFor({ timeout: 5000 });
  await page.locator('.skill-action-uninstall').click();
  await dialog.getByText('卸载技能').waitFor({ timeout: 5000 });
  h.check('卸载确认框：目标对账 + 指派守卫提示（先解绑）', (await dialog.getByText('目标：seo-audit').count()) > 0 && (await dialog.getByText('先解绑').count()) > 0);
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const uninstalledToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('技能已卸载')));
  h.check('卸载成功 toast（回执不消费）+ DELETE 端点', Boolean(uninstalledToast) && calls.some(c => c.method === 'DELETE' && c.path === `/aiplatform/skills/${UNINSTALL_ID}`));
  await page.waitForURL(url => url.pathname === '/aiplatform/skill', { timeout: 15000 });
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(600);
  h.check('卸载后自动回列表且行消失（清单 8 行）', (await page.locator(ROW).filter({ hasText: 'seo-audit' }).count()) === 0 && (await page.locator(ROW).count()) === 8, `实际 ${await page.locator(ROW).count()} 行`);

  /* ================= 19. 卸载失败链：409 SKL_008 透传 toast、行保留 ================= */
  state.failNextSkillUninstall = true;
  await pickRowAction(page, page.locator(ROW).filter({ hasText: 'doc-writer' }), '卸载');
  await dialog.getByText('卸载技能').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const uninstallFailToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('SKL_008')));
  h.check('卸载失败 toast 透传 provider message（SKL_008）', Boolean(uninstallFailToast), JSON.stringify(uninstallFailToast));
  await sleep(600);
  h.check('失败后行保留', (await page.locator(ROW).filter({ hasText: 'doc-writer' }).count()) > 0);

  /* ================= 20. 安装链：单步表单（repoUrl + 排除段 tag 手输）→ 成功不关窗切回执态 ================= */
  await page.getByRole('button', { name: /安装技能/ }).click();
  const modal = page.locator('.n-modal, .n-dialog');
  await modal.getByText('安装技能').first().waitFor({ timeout: 5000 });
  await modal.getByPlaceholder('git 仓库地址（https/ssh）').fill(skillFixtures.INSTALL_REPO_URL);
  // 排除目录段：tag 模式手输两段
  await modal.locator('.n-select').click();
  await modal.locator('.n-select input').fill('deprecated');
  await page.keyboard.press('Enter');
  await modal.locator('.n-select input').fill('archive');
  await page.keyboard.press('Enter');
  h.check('排除段 tag 成段（两 chip）', (await modal.locator('.n-tag', { hasText: 'deprecated' }).count()) > 0 && (await modal.locator('.n-tag', { hasText: 'archive' }).count()) > 0);
  // tag 输入后 select 建议菜单仍开着会挡住正按钮——点 repoUrl 输入框转移焦点收起
  await modal.getByPlaceholder('git 仓库地址（https/ssh）').click();
  await sleep(300);
  await modal.getByRole('button', { name: /^安\s*装$/ }).click();
  await modal.getByText('安装完成').first().waitFor({ timeout: 5000 });
  const installCall = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/skills/install').at(-1);
  const installBody = JSON.parse(installCall?.body ?? '{}');
  h.check(
    '安装 POST body：repoUrl + excludeDirs 两段（tag 手输落参）',
    installBody.repoUrl === skillFixtures.INSTALL_REPO_URL && JSON.stringify(installBody.excludeDirs) === JSON.stringify(['deprecated', 'archive']),
    installCall?.body
  );
  h.check('回执态：本次装入 2 项 + 条目（name/version/sourcePackage）', (await modal.getByText('本次装入 2 项').count()) > 0 && (await modal.getByText('chart-render').count()) > 0 && (await modal.getByText('slide-builder').count()) > 0);
  await modal.getByRole('button', { name: /完\s*成/ }).click();
  await sleep(600);
  h.check('完成即关 + 父页刷新（新装入行入列，10 行）', !(await modal.isVisible()) && (await page.locator(ROW).filter({ hasText: 'chart-render' }).count()) > 0 && (await page.locator(ROW).count()) === 10, `实际 ${await page.locator(ROW).count()} 行`);

  /* ================= 21. 安装失败链：502 SKL_004 透传 toast、表单留窗可修正 ================= */
  state.failNextSkillInstall = true;
  await page.getByRole('button', { name: /安装技能/ }).click();
  await modal.getByText('安装技能').first().waitFor({ timeout: 5000 });
  await modal.getByPlaceholder('git 仓库地址（https/ssh）').fill('https://github.com/acme/broken-pack');
  await modal.getByRole('button', { name: /^安\s*装$/ }).click();
  const installFailToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('SKL_004')));
  h.check('安装失败 toast 透传 provider message（SKL_004）', Boolean(installFailToast), JSON.stringify(installFailToast));
  await sleep(600);
  h.check('失败留窗：表单仍可见（可修正重试）', (await modal.getByPlaceholder('git 仓库地址（https/ssh）').isVisible()) === true);
  await modal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(600);

  /* ================= 22. 显式更新链（真更新）：来源包对账确认 → 回执态 modal → 终态入列 ================= */
  await pickRowAction(page, page.locator(ROW).filter({ hasText: 'sql-helper' }), '更新');
  await dialog.getByText('更新技能包').waitFor({ timeout: 5000 });
  h.check('更新确认框：来源包对账 + 整体拒绝提示', (await dialog.getByText(`来源包：${skillFixtures.PACK_A}`).count()) > 0 && (await dialog.getByText('整体拒绝').count()) > 0);
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  await modal.getByText('更新完成').first().waitFor({ timeout: 5000 });
  const updateCall = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/skills/update').at(-1);
  h.check('更新 POST body：sourcePackage 回传', JSON.parse(updateCall?.body ?? '{}').sourcePackage === skillFixtures.PACK_A, updateCall?.body);
  h.check('回执态：from→to（快照翻新）', (await modal.getByText(`${skillFixtures.PACK_A_FROM} → ${skillFixtures.PACK_A_TO}`).count()) > 0);
  h.check('回执态：移除名单（sql-helper）', (await modal.locator('.n-tag', { hasText: 'sql-helper' }).count()) > 0);
  h.check('回执态：终态行集（翻新 + 新增 diagram-draw）', (await modal.getByText('csv-analyzer').count()) > 0 && (await modal.getByText('diagram-draw').count()) > 0);
  await modal.getByRole('button', { name: /完\s*成/ }).click();
  await sleep(800);
  h.check('更新后清单如实：移除行消失 + 新增行入列 + 版本翻新', (await page.locator(ROW).filter({ hasText: 'sql-helper' }).count()) === 0 && (await page.locator(ROW).filter({ hasText: 'diagram-draw' }).count()) > 0 && (await page.locator(ROW).filter({ hasText: skillFixtures.PACK_A_TO }).count()) > 0);

  /* ================= 23. 显式更新链（no-op）：from==to 幂等呈现 + 无移除 ================= */
  await pickRowAction(page, page.locator(ROW).filter({ hasText: 'doc-writer' }), '更新');
  await dialog.getByText('更新技能包').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  await modal.getByText('更新完成').first().waitFor({ timeout: 5000 });
  h.check('no-op 回执：显式「远端未前进，未落痕」', (await modal.getByText('远端未前进，未落痕').count()) > 0);
  h.check('no-op 回执：移除名单空显「无移除」', (await modal.getByText('无移除').count()) > 0);
  await modal.getByRole('button', { name: /完\s*成/ }).click();
  await sleep(600);

  /* ================= 24. 更新失败链：409 SKL_013 透传 toast ================= */
  state.failNextSkillUpdate = true;
  await pickRowAction(page, page.locator(ROW).filter({ hasText: 'pdf-export' }), '更新');
  await dialog.getByText('更新技能包').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const updateFailToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('SKL_013')));
  h.check('更新失败 toast 透传 provider message（SKL_013）', Boolean(updateFailToast), JSON.stringify(updateFailToast));

  /* ================= 25. 更新留痕：行级动作 → NDrawer 时间线（按来源包 query、倒序） ================= */
  await pickRowAction(page, page.locator(ROW).filter({ hasText: 'pdf-export' }), '留痕');
  await page.locator('.n-drawer').getByText('更新留痕').first().waitFor({ timeout: 5000 });
  await sleep(600);
  const tracesCall = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/skills/update-traces').at(-1);
  h.check('留痕按来源包 query（sourcePackage 必传）', new URLSearchParams(tracesCall?.query ?? '').get('sourcePackage') === skillFixtures.PACK_A, tracesCall?.query);
  const timelineItems = page.locator('.n-timeline .n-timeline-item');
  await timelineItems.first().waitFor({ timeout: 5000 });
  h.check('留痕时间线 3 条（预排 2 + 本次更新落痕 1）', (await timelineItems.count()) === 3, `实际 ${await timelineItems.count()} 条`);
  h.check('倒序（最近先）：首条 to＝本次更新版本', (await timelineItems.first().getByText(skillFixtures.PACK_A_TO).count()) > 0);
  h.check('留痕条目：from→to + 操作者 + 本地折算时间', (await timelineItems.first().getByText(skillFixtures.PACK_A_FROM).count()) > 0 && (await timelineItems.first().getByText('E2E Mock').count()) > 0 && (await timelineItems.nth(2).getByText(localFmt('2026-09-03T06:30:00Z')).count()) > 0);
  await page.keyboard.press('Escape');
  await sleep(600);
  // PACK_C 从未更新：留痕空态
  await pickRowAction(page, page.locator(ROW).filter({ hasText: 'doc-writer' }), '留痕');
  await page.locator('.n-drawer').getByText('暂无更新留痕').waitFor({ timeout: 5000 });
  h.check('未更新过来源包：留痕空态', true);

  /* ================= 26. 代码门控 skill:read／skill:write：无写码时写入口不出现、读面照常；无读码 403 零请求 ================= */
  const noWriteContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const noWritePage = await noWriteContext.newPage();
  const noWriteMock = await installAiplatformMocks(noWritePage, {
    order: orderFixtures,
    skill: skillFixtures,
    authOverride: {
      roleCodes: ['OPERATOR'],
      permissions: ['admin:aiplatform:skill:read']
    }
  });
  await noWritePage.goto(`${BASE}/auth/login`);
  await noWritePage.getByPlaceholder('请输入用户名').fill('operator');
  await noWritePage.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await noWritePage.getByRole('button', { name: /确\s*认/ }).click();
  await noWritePage.waitForURL(/\/workbench/, { timeout: 15000 });
  // 指派配置页签：读面加载、保存钮缺席
  await noWritePage.goto(`${BASE}/aiplatform/skill?tab=assignment`);
  await noWritePage.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(600);
  h.check(
    '缺 skill:write：指派配置页签读面照常加载（GET assignments/main）但保存钮不出现',
    assignmentGetCount(noWriteMock.calls, 'main') >= 1 && (await noWritePage.getByRole('button', { name: /保\s*存/ }).count()) === 0
  );
  // 技能列表页签：安装钮与写操作下拉不出现（详情读按钮照常）
  await noWritePage.goto(`${BASE}/aiplatform/skill`);
  await noWritePage.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(400);
  h.check('缺 skill:write：安装技能按钮不出现', (await noWritePage.getByRole('button', { name: /安装技能/ }).count()) === 0);
  const noWriteBuiltinRow = noWritePage.locator(ROW).filter({ hasText: 'web-search' });
  h.check(
    '缺 skill:write：内置行无写操作下拉（仅详情钮）',
    (await noWriteBuiltinRow.getByRole('button', { name: /^操\s*作$/ }).count()) === 0 &&
      (await noWriteBuiltinRow.getByRole('button', { name: /详\s*情/ }).count()) === 1
  );
  // 技能详情页：读面照常、写动作按钮不出现、留痕读动作照常
  await noWritePage.goto(`${BASE}/aiplatform/skill/${DISABLE_ID}`);
  await noWritePage.locator(`${DETAIL_ROOT} .skill-detail-body`).waitFor({ timeout: 15000 });
  await noWritePage.locator(DETAIL_ROOT).getByText(skillFixtures.CONTENT_MARK).waitFor({ timeout: 5000 });
  h.check(
    '缺 skill:write：详情页读面照常（内容在场）但安装／停用／更新／卸载写按钮不出现、留痕按钮照常',
    (await noWritePage.locator('.skill-action-install').count()) === 0 &&
      (await noWritePage.locator('.skill-action-toggle').count()) === 0 &&
      (await noWritePage.locator('.skill-action-update').count()) === 0 &&
      (await noWritePage.locator('.skill-action-uninstall').count()) === 0 &&
      (await noWritePage.locator('.skill-action-traces').count()) === 1
  );
  h.check('缺 skill:write：写动作零写请求（全程无 POST/PUT/DELETE /skills）', noWriteMock.calls.every(c => c.method === 'GET' || !c.path.startsWith('/aiplatform/skills')));
  await noWriteContext.close();

  // 无 skill:read 码（即使带 write 码）：列表与详情均 403 无权提示、零读口请求
  const noReadContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const noReadPage = await noReadContext.newPage();
  const noReadMock = await installAiplatformMocks(noReadPage, {
    order: orderFixtures,
    skill: skillFixtures,
    authOverride: {
      roleCodes: ['OPERATOR'],
      permissions: ['admin:aiplatform:order:read', 'admin:aiplatform:skill:write']
    }
  });
  await noReadPage.goto(`${BASE}/auth/login`);
  await noReadPage.getByPlaceholder('请输入用户名').fill('operator');
  await noReadPage.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await noReadPage.getByRole('button', { name: /确\s*认/ }).click();
  await noReadPage.waitForURL(/\/workbench/, { timeout: 15000 });
  await noReadPage.goto(`${BASE}/aiplatform/skill`);
  await noReadPage.locator('.skill-list-denied').waitFor({ timeout: 15000 });
  await sleep(500);
  h.check(
    '缺 skill:read：列表 403 无权提示（含缺码说明）且零技能请求',
    ((await noReadPage.locator('.skill-list-denied').innerText()) ?? '').includes('admin:aiplatform:skill:read') &&
      noReadMock.calls.every(c => !c.path.startsWith('/aiplatform/skills'))
  );
  const noReadCallsBefore = noReadMock.calls.length;
  await noReadPage.goto(`${BASE}/aiplatform/skill/${DISABLE_ID}`);
  await noReadPage.locator(`${DETAIL_ROOT} .skill-detail-denied`).waitFor({ timeout: 15000 });
  await sleep(500);
  h.check(
    '缺 skill:read：详情 403 无权提示且零详情读口请求',
    ((await noReadPage.locator(`${DETAIL_ROOT} .skill-detail-denied`).innerText()) ?? '').includes('admin:aiplatform:skill:read') &&
      noReadMock.calls
        .slice(noReadCallsBefore)
        .every(c => !c.path.startsWith('/aiplatform/skills'))
  );
  await noReadContext.close();

  /* ================= 27. 空选项集引导：零安装行 → NEmpty＋跳技能管理（无裸空表、无保存钮） ================= */
  // 构造「从未安装过技能」实态：清单只余内置/自产行（builtin 不列选项集，source 过滤后为空——真链
  // #68 空态实录）。破坏性变异放最后（后续节不再依赖安装行）。先切到指派配置页签再验证跳转。
  for (let i = skillFixtures.SKILL_ROWS.length - 1; i >= 0; i -= 1) {
    if (skillFixtures.SKILL_ROWS[i].source === 2) skillFixtures.SKILL_ROWS.splice(i, 1);
  }
  await page.goto(`${BASE}/aiplatform/skill?tab=assignment`);
  await sleep(800);
  h.check(
    '空选项集：NEmpty 引导呈现（说明文案）',
    (await page.locator('.n-empty').count()) === 1 && (await page.locator('.n-empty').innerText()).includes('暂无可指派技能')
  );
  h.check('空选项集：跳转入口「去技能管理安装」在', (await page.getByRole('button', { name: /去技能管理安装/ }).count()) === 1);
  h.check(
    '空选项集：无裸空表、无保存钮（无可指派＝保存无意义）',
    (await page.locator('.n-data-table').count()) === 0 && (await page.getByRole('button', { name: /保\s*存/ }).count()) === 0
  );
  await page.getByRole('button', { name: /去技能管理安装/ }).click();
  await page.waitForURL(/\/aiplatform\/skill$/, { timeout: 10000 });
  h.check('引导入口跳达技能管理页（默认技能列表首签）', new URL(page.url()).pathname === '/aiplatform/skill');
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    // 浏览器不关闭会挂住 node 事件循环（异常路径也要收口）
    if (browser) await browser.close();
    h.summary('aiplatform-skill E2E');
  });
