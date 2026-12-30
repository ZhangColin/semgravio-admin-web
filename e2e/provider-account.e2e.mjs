/**
 * AI 平台供应商账号域 E2E（#88 初建；#119 增量；#123 全链改名供应商账号域——叶 270 新路由键／路径／权限码／API 前缀；
 * #145 详情独立页）——headless Chrome + page.route 全量 mock（fixtures 派生自 admin :8081 `/v3/api-docs`，
 * 见 support/provider-account-fixtures.mjs）。
 *
 * 覆盖验收（#88/#119/#124/#145）：
 * - 清单无分页全量直灌（含 vendor 归一供应商列＋同供应商多账号 vendor≠providerKey＋掩码/未配置两态列渲染
 *   ＋余额六列）；行点击／「详情」钮进入独立详情页 `/aiplatform/provider/account/:providerKey`（非菜单本地路由，
 *   直达／返回／面包屑；`?tab=overview|alerts` 直达／刷新保留）。
 * - 详情页承载全部原功能：概览（账号资料全字段＋余额字段八件）／余额提醒签（余额告警条＋收件邮箱设置＋设置留痕）；
 *   头部行动作编辑（轻量弹窗）／删除（二次确认）／拉取清单（远端模型清单抽屉）／变更留痕（变更留痕抽屉＋回滚预填）；
 *   概览行动作立即查询余额／设阈值（轻量弹窗）。写口统一挂 provider-account:write；读码 provider-account:read 门控
 *   （无码零请求 403）；对照清单入库沿用 model-config:write。
 * - 创建 modal（列表页保留创建入口，5 件命令：vendor 缺省＝providerKey 同值、显式填 vendor、非法 vendor 400 PRJ_087 透传；
 *   apiKey 明文＝写面唯一明文口；回执不消费 toast＋刷新）；更新 modal（4 件命令）；删除 409 PRJ_072 自然＋竞态双路透传；
 *   远端清单拉取（#128 输入模态列＋入库表单预填与携带数组；POST 真拉、502 PRJ_077 透传、400 PRJ_076）；入库
 *   （勾选＋行内语义键→POST /model-configs、409 PRJ_068 留建议态）；留痕 drawer（时间倒序 12 件、掩码恒显、回滚预填）；
 *   余额提醒（告警条、8 字段两态、设阈值、收件邮箱保存/清空、设置留痕）；apiKey 明文不出现在任何读面/留痕（铁律钉子）。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/provider-account.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as providerAccountFixtures from './support/provider-account-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ROW = '.n-data-table-tbody .n-data-table-tr';
const DETAIL_ROOT = '.aiplatform-provider-account-detail-page';

/** 锚行（fixtures 单一事实源——断言用具体样本值）。 */
const VOLC = providerAccountFixtures.PROVIDER_ACCOUNT_ROWS[3]; // volcengine 主用（vendor=volcengine、掩码 ab12、启用、陈运营）

/** 创建/换 key 表单输入用的合成明文 key（测试输入侧专用——任何断言不锚其原文，铁律钉子）。 */
const TYPED_KEY = 'sk-e2e-plain-9f2k';

const h = createHarness();
let browser = null;

/** 取 calls 里最后一条供应商账号清单请求。 */
function lastListCall(calls) {
  return calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts').at(-1);
}

/** 行定位器（按首列 providerKey 精确锚定——防 deepseek 与 deepseek-2 子串撞行）。 */
function rowByKey(page, providerKey) {
  return page.locator(ROW).filter({ has: page.locator('td').first().getByText(providerKey, { exact: true }) });
}

/** 铁律钉子：页面可见文本（读面/留痕）不得含 apiKey 明文样值（负向检查——断言只引用输入变量，不锚原文）。 */
async function assertNoPlaintextKeyAnywhere(page, where) {
  const body = await page.locator('body').innerText();
  h.check(`铁律：${where} 无 apiKey 明文`, !body.includes(TYPED_KEY), `页面文本意外含明文（${where}）`);
}

/** 直达详情页（#145：非菜单本地路由 `/aiplatform/provider/account/:providerKey`）并等详情网格／错误态。 */
async function gotoDetail(page, providerKey, query = '') {
  await page.goto(`${BASE}/aiplatform/provider/account/${encodeURIComponent(providerKey)}${query}`);
  await page
    .locator(`${DETAIL_ROOT} .provider-detail-tabs-card, ${DETAIL_ROOT} .provider-detail-error`)
    .first()
    .waitFor({ timeout: 15000 });
  await sleep(300);
}

/** 概览签字段读数（账号资料＋余额字段）。 */
async function detailFields(page) {
  const text = async selector => ((await page.locator(selector).first().innerText()) ?? '').trim();
  return {
    providerKey: await text('.provider-basic-providerKey'),
    vendor: await text('.provider-basic-vendor'),
    baseUrl: await text('.provider-basic-baseUrl'),
    apiKeyMasked: await text('.provider-basic-apiKeyMasked'),
    enabled: await text('.provider-basic-enabled'),
    operator: await text('.provider-basic-operator'),
    updatedAt: await text('.provider-basic-updatedAt'),
    queryable: await text('.provider-balance-queryable'),
    amount: await text('.provider-balance-amount'),
    available: await text('.provider-balance-available'),
    threshold: await text('.provider-balance-threshold'),
    status: await text('.provider-balance-status'),
    checkedAt: await text('.provider-balance-checkedAt')
  };
}

/** 切签（详情页 `?tab=`）。 */
async function openTab(page, label) {
  await page.locator('.n-tabs-tab').filter({ hasText: label }).first().click();
  await sleep(400);
}

/** 当前激活页签文本。 */
async function activeTabText(page) {
  return ((await page.locator('.n-tabs-tab--active').first().textContent()) ?? '').trim();
}

async function main() {
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-provider-account E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, { order: orderFixtures, providerAccount: providerAccountFixtures });
  const modal = page.locator('.n-modal');
  const drawer = page.locator('.n-drawer');

  /* ================= 1. 登录 → 动态菜单「供应商账号」（V31 改名叶 270）→ 直达供应商账号页 ================= */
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
  const menuTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「供应商账号」叶子（V31 改名叶 270）', menuTexts.some(t => t.includes('供应商账号')));
  h.check('旧「模型供应商」菜单名不在场', menuTexts.every(t => !t.includes('模型供应商')));

  // 菜单→路由跳转与 addRoute 时序竞态（#58 坑与定案）——直达 URL 规避
  await page.goto(`${BASE}/aiplatform/provider/account`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/provider/account 且列表渲染', page.url().includes('/aiplatform/provider/account'));

  /* ================= 2. 清单契约字段渲染（无分页全量直灌，16 件含 vendor 列＋余额六列） ================= */
  h.check('全量 4 行直灌（无分页）', (await page.locator(ROW).count()) === 4, `实际 ${await page.locator(ROW).count()} 行`);
  const listCall = lastListCall(calls);
  h.check('清单请求无分页参数（全量直灌）', listCall?.query === '' || listCall?.query === null, listCall?.query);
  h.check('无分页器渲染', (await page.locator('.n-pagination').count()) === 0);
  const theadText = (await page.locator('.n-data-table-thead').textContent()) ?? '';
  h.check('清单表头含「归一供应商」列', theadText.includes('归一供应商'), theadText);
  h.check(
    '列表页不再渲染余额告警条／收件邮箱设置卡／立即查询余额（均移入详情页）',
    (await page.locator('.balance-alert-bar').count()) === 0 &&
      (await page.locator('.balance-settings-card').count()) === 0 &&
      (await page.getByRole('button', { name: /立即查询余额/ }).count()) === 0
  );

  // 按键序首行 deepseek：vendor=deepseek、掩码 cd34 mono、种子行操作者 '-'、启用 tag
  const deepRow = rowByKey(page, 'deepseek');
  h.check(
    '首行键序 deepseek：vendor=deepseek＋baseUrl 渲染',
    (await deepRow.locator('td').nth(1).textContent())?.trim() === 'deepseek' &&
      (await deepRow.getByText('https://api.deepseek.com/v1').count()) > 0
  );
  h.check('掩码 key mono 渲染（****cd34）', (await deepRow.getByText('****cd34').count()) > 0);
  h.check('种子行操作者占位（-）', (await deepRow.getByText('-', { exact: true }).count()) > 0);
  h.check('启用 tag（启用）', (await deepRow.locator('.n-tag', { hasText: '启用' }).count()) > 0);
  // 同供应商多账号行 deepseek-2：vendor=deepseek ≠ providerKey=deepseek-2
  const deep2Row = rowByKey(page, 'deepseek-2');
  h.check('多账号行 deepseek-2：vendor 列显 deepseek（≠providerKey）', (await deep2Row.locator('td').nth(1).textContent())?.trim() === 'deepseek');
  // volcengine 行：陈运营最近写者
  const volcRow = rowByKey(page, 'volcengine');
  h.check('volcengine 最近写者（陈运营）', (await volcRow.getByText('陈运营').count()) > 0);
  const volcKeyClass = await volcRow.locator('td').first().getByText('volcengine', { exact: true }).getAttribute('class');
  h.check('providerKey mono 列（volcengine）', String(volcKeyClass).includes('font-mono'), String(volcKeyClass));
  // moonshot 行：未配置 key「—」+ 停用 tag
  const moonRow = rowByKey(page, 'moonshot');
  h.check('未配置 key 占位（—）', (await moonRow.getByText('—', { exact: true }).count()) > 0);
  h.check('停用 tag（停用）', (await moonRow.locator('.n-tag', { hasText: '停用' }).count()) > 0);
  await assertNoPlaintextKeyAnywhere(page, '清单读面');

  /* ================= 2b. #145 详情独立页入口：列表行点击／详情钮 → 直达／面包屑／返回／页签刷新保留 ================= */
  // 列表行点击（非按钮单元格）进入详情
  await rowByKey(page, 'volcengine').locator('td').nth(2).click();
  await page.waitForURL(/\/aiplatform\/provider\/account\/volcengine$/, { timeout: 15000 });
  await page.locator(`${DETAIL_ROOT} .provider-basic-grid`).waitFor({ timeout: 15000 });
  h.check('列表行点击进入详情独立页 /aiplatform/provider/account/:providerKey', new URL(page.url()).pathname === '/aiplatform/provider/account/volcengine');
  const detailBreadcrumb = ((await page.locator('.n-breadcrumb').first().innerText().catch(() => '')) ?? '').trim();
  h.check(
    '详情页面包屑含 供应商账号 与 供应商账号详情',
    detailBreadcrumb.includes('供应商账号') && detailBreadcrumb.includes('供应商账号详情'),
    detailBreadcrumb
  );
  const detailHeader = await page.locator('.provider-detail-header').innerText();
  h.check('头部：供应商账号详情标题＋账号键＋启用 tag＋行动作', detailHeader.includes('供应商账号详情') && detailHeader.includes('volcengine') && detailHeader.includes('启用'));
  h.check('详情页走单行读口 GET /provider-accounts/volcengine', calls.some(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/volcengine'));
  const volcDetail = await detailFields(page);
  h.check(
    '详情概览：账号资料全字段（providerKey/vendor/baseUrl/掩码/启用/最近写者/更新时间）',
    volcDetail.providerKey === 'volcengine' &&
      volcDetail.vendor === 'volcengine' &&
      volcDetail.baseUrl === VOLC.baseUrl &&
      volcDetail.apiKeyMasked === '****ab12' &&
      volcDetail.enabled === '启用' &&
      volcDetail.operator === '陈运营' &&
      volcDetail.updatedAt === '2026-10-20 10:00:00',
    JSON.stringify(volcDetail)
  );
  h.check(
    '详情概览：余额字段八件（可查／5.80 CNY／不可用／200.00 元／低余额＋标红／查询时间）',
    volcDetail.queryable === '可查' &&
      volcDetail.amount === '5.80 CNY' &&
      volcDetail.available === '不可用' &&
      volcDetail.threshold === '200.00 元' &&
      volcDetail.status.includes('低余额') &&
      volcDetail.status.includes('标红') &&
      volcDetail.checkedAt === '2026-11-03 09:30:00',
    JSON.stringify(volcDetail)
  );
  await assertNoPlaintextKeyAnywhere(page, '详情读面');
  // 返回按钮回列表
  await page.locator('.provider-back-btn').click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('详情返回按钮回到供应商账号列表', new URL(page.url()).pathname === '/aiplatform/provider/account');
  // 详情「详情」钮入口（deepseek）
  await rowByKey(page, 'deepseek').locator('.provider-detail-btn').click();
  await page.waitForURL(/\/aiplatform\/provider\/account\/deepseek$/, { timeout: 15000 });
  await page.locator(`${DETAIL_ROOT} .provider-basic-grid`).waitFor({ timeout: 15000 });
  h.check('列表「详情」钮进入详情独立页', new URL(page.url()).pathname === '/aiplatform/provider/account/deepseek');
  // 页签直达＋刷新保留（?tab=alerts）；未收录 tab 回落首签
  await gotoDetail(page, 'volcengine', '?tab=alerts');
  h.check('详情页签 ?tab=alerts 直达（激活「余额提醒」）', (await activeTabText(page)) === '余额提醒', await activeTabText(page));
  await page.locator('.balance-alert-bar').waitFor({ timeout: 5000 });
  await page.reload();
  await page.locator(`${DETAIL_ROOT} .provider-detail-tabs-card`).waitFor({ timeout: 15000 });
  await sleep(500);
  h.check('刷新保留页签（?tab=alerts 仍激活余额提醒）', new URL(page.url()).searchParams.get('tab') === 'alerts' && (await activeTabText(page)) === '余额提醒');
  await openTab(page, '概览');
  h.check('切签写回 query（tab=overview）', new URL(page.url()).searchParams.get('tab') === 'overview', page.url());
  await gotoDetail(page, 'volcengine', '?tab=bogus');
  h.check('未收录 tab 回落首签概览', (await activeTabText(page)) === '概览', await activeTabText(page));
  // 不存在账号：404 PRJ_065 原文页内展示
  await page.goto(`${BASE}/aiplatform/provider/account/unknown-provider`);
  await page.locator(`${DETAIL_ROOT} .provider-detail-error`).waitFor({ timeout: 15000 });
  const unknownText = await page.locator(`${DETAIL_ROOT} .provider-detail-error`).innerText();
  h.check('不存在账号详情 404 PRJ_065 原文页内展示', unknownText.includes('PRJ_065'), unknownText);
  h.check('错误态仍带返回按钮', (await page.locator('.provider-back-btn').count()) === 1);
  await page.goto(`${BASE}/aiplatform/provider/account`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });

  /* ================= 3. 创建供应商账号（列表页，5 件）：vendor 缺省＝providerKey 同值＋显式填 vendor＋非法 400 PRJ_087 ================= */
  await page.getByRole('button', { name: /创建供应商账号/ }).click();
  await modal.getByText('创建供应商账号').first().waitFor({ timeout: 5000 });
  // 空表单确认禁用（providerKey/baseUrl 必填先行拦截——PRJ_067/069 服务端兜底）
  h.check('空表单确认禁用', await modal.getByRole('button', { name: /确认创建/ }).isDisabled());
  await modal.getByPlaceholder('协议路由前缀，如 volcengine').fill('zhipu');
  await modal.getByPlaceholder('必填，如 https://ark.cn-beijing.volces.com/api/v3').fill('https://open.bigmodel.cn/api/paas/v4');
  await modal.getByPlaceholder('选填全量值；留空＝暂不配置').fill(TYPED_KEY);
  // 3a. 先测非法 vendor → 400 PRJ_087 透传、留窗可修正
  await modal.getByPlaceholder(/留空＝同供应商账号键/).fill('BAD_VENDOR');
  await modal.getByRole('button', { name: /确认创建/ }).click();
  const badVendorToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_087')));
  h.check('非法 vendor 400 PRJ_087 透传 toast＋留窗', Boolean(badVendorToast) && (await modal.isVisible()), JSON.stringify(badVendorToast));
  // 3b. 清空 vendor（缺省）→ POST vendor: null → 后端缺省＝providerKey 同值（zhipu）
  await modal.getByPlaceholder(/留空＝同供应商账号键/).fill('');
  await modal.getByRole('button', { name: /确认创建/ }).click();
  const createCall = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/provider-accounts').at(-1);
  const createBody = createCall?.body ? JSON.parse(createCall.body) : null;
  h.check(
    'POST 5 件命令体（vendor 缺省 null）',
    createBody?.providerKey === 'zhipu' &&
      createBody?.vendor === null &&
      createBody?.baseUrl === 'https://open.bigmodel.cn/api/paas/v4' &&
      createBody?.enabled === true,
    createCall?.body
  );
  // 铁律：写命令体收全量明文（非空、非掩码形）——断言只验形状，不锚原文
  h.check('写面 apiKey 收全量明文（非掩码形）', typeof createBody?.apiKey === 'string' && createBody.apiKey.length > 0 && !createBody.apiKey.includes('****'));
  const createdToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已创建')));
  h.check('创建成功 toast（回执不消费）', Boolean(createdToast));
  await sleep(600);
  // 刷新后新行：vendor 缺省落同 providerKey（zhipu）＋掩码形回读
  const zhipuRow = rowByKey(page, 'zhipu');
  h.check('创建缺省 vendor 回读同 providerKey（zhipu）', (await zhipuRow.locator('td').nth(1).textContent())?.trim() === 'zhipu');
  h.check('新行入清单（zhipu）＋掩码回读（**** 形）', (await zhipuRow.getByText(/\*{4}\S{4}/).count()) > 0);
  h.check('新行操作者落痕（E2E Mock）', (await zhipuRow.getByText('E2E Mock').count()) > 0);
  await assertNoPlaintextKeyAnywhere(page, '创建后读面');

  // 3c. 创建显式填 vendor（同供应商多账号 volcengine-backup → vendor=volcengine）
  await page.getByRole('button', { name: /创建供应商账号/ }).click();
  await modal.getByText('创建供应商账号').first().waitFor({ timeout: 5000 });
  await modal.getByPlaceholder('协议路由前缀，如 volcengine').fill('volcengine-backup');
  await modal.getByPlaceholder(/留空＝同供应商账号键/).fill('volcengine');
  await modal.getByPlaceholder('必填，如 https://ark.cn-beijing.volces.com/api/v3').fill('https://ark-backup.cn-beijing.volces.com/api/v3');
  await modal.getByRole('button', { name: /确认创建/ }).click();
  const createCall2 = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/provider-accounts').at(-1);
  const createBody2 = createCall2?.body ? JSON.parse(createCall2.body) : null;
  h.check('POST 显式填 vendor（volcengine-backup → volcengine）', createBody2?.providerKey === 'volcengine-backup' && createBody2?.vendor === 'volcengine', createCall2?.body);
  await waitForMessage(page, msgs => msgs.some(m => m.includes('已创建')));
  await sleep(600);
  const volcBackupRow = rowByKey(page, 'volcengine-backup');
  h.check('显式 vendor 入列（volcengine-backup 行 vendor 列＝volcengine）', (await volcBackupRow.locator('td').nth(1).textContent())?.trim() === 'volcengine');

  /* ================= 4. 更新供应商账号（详情页编辑弹窗，4 件）：vendor 缺省＝保持现值＋baseUrl 终态替换预填＋apiKey 留空＝保持＋enabled 显式传 ================= */
  await gotoDetail(page, 'volcengine');
  await page.locator('.provider-action-edit').click();
  await modal.getByText('编辑供应商账号').first().waitFor({ timeout: 5000 });
  // 寻址键不可改：固定显 mono 直读、无输入框
  h.check('更新 modal providerKey 固定显（无输入框）', (await modal.getByText('volcengine').count()) > 0 && (await modal.getByPlaceholder('协议路由前缀，如 volcengine').count()) === 0);
  h.check('更新 modal vendor 留空＝保持现值（placeholder 明示现值）', (await modal.getByPlaceholder(/留空＝保持现值.*volcengine/).count()) > 0);
  const prefillUrl = await modal.getByPlaceholder('必填，如 https://ark.cn-beijing.volces.com/api/v3').inputValue();
  h.check('baseUrl 预填现值（终态替换）', prefillUrl === VOLC.baseUrl, prefillUrl);
  h.check('apiKey 恒空预填＋placeholder 明示保持', (await modal.getByPlaceholder('留空＝保持现值；填全量新值＝换 key').count()) > 0);
  h.check('enabled 开关预填（开）显式传', (await modal.locator('.n-switch.n-switch--active').count()) > 0);
  await modal.getByPlaceholder('必填，如 https://ark.cn-beijing.volces.com/api/v3').fill('https://ark.cn-beijing.volces.com/api/v3-next');
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const putCall = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/provider-accounts/volcengine').at(-1);
  const putBody = putCall?.body ? JSON.parse(putCall.body) : null;
  h.check(
    'PUT 4 件命令体：vendor null＝保持＋baseUrl 终态替换＋apiKey null＝保持＋enabled 显式 true',
    putBody?.vendor === null && putBody?.baseUrl === 'https://ark.cn-beijing.volces.com/api/v3-next' && putBody?.apiKey === null && putBody?.enabled === true,
    putCall?.body
  );
  const savedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已保存')));
  h.check('更新成功 toast（回执不消费）', Boolean(savedToast));
  await sleep(600);
  const volcAfterEdit = await detailFields(page);
  h.check(
    '详情回读 baseUrl 新值且 vendor 保持 volcengine＋apiKey 掩码不变 ****ab12',
    volcAfterEdit.baseUrl === 'https://ark.cn-beijing.volces.com/api/v3-next' &&
      volcAfterEdit.vendor === 'volcengine' &&
      volcAfterEdit.apiKeyMasked === '****ab12',
    JSON.stringify(volcAfterEdit)
  );
  await page.locator('.provider-back-btn').click();
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('返回列表后行 baseUrl 新值入列且 vendor 保持 volcengine', (await rowByKey(page, 'volcengine').getByText('api/v3-next').count()) > 0 && (await rowByKey(page, 'volcengine').locator('td').nth(1).textContent())?.trim() === 'volcengine');

  /* ================= 5. 换 key＋显式改 vendor（详情页）：apiKey 全量新值＋vendor 变更留痕靶 ================= */
  await gotoDetail(page, 'volcengine');
  await page.locator('.provider-action-edit').click();
  await modal.getByText('编辑供应商账号').first().waitFor({ timeout: 5000 });
  await modal.getByPlaceholder(/留空＝保持现值.*volcengine/).fill('volc-cn');
  await modal.getByPlaceholder('留空＝保持现值；填全量新值＝换 key').fill(TYPED_KEY);
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const rotateCall = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/provider-accounts/volcengine').at(-1);
  const rotateBody = rotateCall?.body ? JSON.parse(rotateCall.body) : null;
  h.check('换 key＋改 vendor 命令体：vendor=volc-cn＋apiKey 全量明文（非掩码形）', rotateBody?.vendor === 'volc-cn' && typeof rotateBody?.apiKey === 'string' && rotateBody.apiKey.length > 0 && !rotateBody.apiKey.includes('****'));
  await waitForMessage(page, msgs => msgs.some(m => m.includes('已保存')));
  await sleep(600);
  const volcRotated = await detailFields(page);
  h.check(
    '详情回读 vendor 翻新（volc-cn）＋掩码变更（****ab12 → ****9f2k）',
    volcRotated.vendor === 'volc-cn' && volcRotated.apiKeyMasked === '****9f2k',
    JSON.stringify(volcRotated)
  );
  await assertNoPlaintextKeyAnywhere(page, '换 key 后读面');

  /* ================= 6. 删除（详情页 $dialog 确认）：被引用 409 PRJ_072 透传留页＋竞态＋删成回列表 ================= */
  // 6a. 被引用供应商账号（volcengine 挂 volc-main-pro/volc-embed 两配置）→ 409 4072 新文案透传、留页
  await page.locator('.provider-action-delete').click();
  const dialog = page.locator('.n-dialog');
  await dialog.getByText('删除供应商账号').waitFor({ timeout: 5000 });
  h.check('删除确认框：键名对账（volcengine）', (await dialog.getByText('volcengine').count()) > 0);
  h.check('删除确认框：引用拦截指路提示', (await dialog.getByText('先删除或改挂其下配置').count()) > 0);
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const refToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('该供应商账号仍被模型配置或候选行引用') && m.includes('PRJ_072')));
  h.check('被引用 409 4072 新文案透传 toast（含「该供应商账号仍被模型配置或候选行引用」）', Boolean(refToast), JSON.stringify(refToast));
  await sleep(500);
  h.check('被拒后留在详情页（URL 仍 volcengine）', new URL(page.url()).pathname === '/aiplatform/provider/account/volcengine');
  h.check('被拒后详情仍渲染（volcengine）', (await detailFields(page)).providerKey === 'volcengine');
  // 引用关系不在读面（前端无从前置观测）——DELETE 照发、provider 409 裁决透传
  h.check('DELETE 已发出（守卫全在 provider）', calls.some(c => c.method === 'DELETE' && c.path === '/aiplatform/provider-accounts/volcengine'));

  // 6b. 无引用供应商账号（zhipu）＋竞态注入 409 4072 → 新文案透传、留页
  state.failNextProviderDelete = true;
  await gotoDetail(page, 'zhipu');
  await page.locator('.provider-action-delete').click();
  await dialog.getByText('删除供应商账号').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const raceToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('该供应商账号仍被模型配置或候选行引用') && m.includes('PRJ_072')));
  h.check('竞态注入 409 4072 新文案透传 toast', Boolean(raceToast), JSON.stringify(raceToast));
  await sleep(500);
  h.check('竞态被拒后留在 zhipu 详情页', new URL(page.url()).pathname === '/aiplatform/provider/account/zhipu' && (await detailFields(page)).providerKey === 'zhipu');

  // 6c. 删成：toast＋回列表＋行消失（DELETE 回 data=null 信封即回执）
  await page.locator('.provider-action-delete').click();
  await dialog.getByText('删除供应商账号').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const deletedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已删除')));
  h.check('删成 toast＋DELETE 端点命中', Boolean(deletedToast) && calls.some(c => c.method === 'DELETE' && c.path === '/aiplatform/provider-accounts/zhipu'));
  await page.waitForURL(url => url.pathname === '/aiplatform/provider/account', { timeout: 15000 });
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(600);
  h.check('删成自动回列表＋行消失、清单回 5 行（含 volcengine-backup）', (await rowByKey(page, 'zhipu').count()) === 0 && (await page.locator(ROW).count()) === 5);

  /* ================= 7. 远端清单拉取（详情页行动作）：POST 真拉 → 对照 drawer（trackedConfigKeys/staleConfigs/configKey 新命名） ================= */
  let lastCatalogWire = null;
  page.on('response', async resp => {
    if (resp.request().method() === 'POST' && resp.url().includes('/aiplatform/provider-accounts/volcengine/remote-models') && resp.ok()) {
      lastCatalogWire = (await resp.json().catch(() => null))?.data ?? null;
    }
  });
  await gotoDetail(page, 'volcengine');
  await page.locator('.provider-action-pull').click();
  await drawer.getByText('远端模型清单对照').first().waitFor({ timeout: 10000 });
  await sleep(600);
  h.check('拉取走 POST remote-models（真拉）', calls.some(c => c.method === 'POST' && c.path === '/aiplatform/provider-accounts/volcengine/remote-models'));
  h.check(
    '远端清单 wire 新命名在场且旧命名不在场（trackedConfigKeys/staleConfigs/configKey＋inputModalities）',
    Boolean(lastCatalogWire) &&
      Array.isArray(lastCatalogWire.staleConfigs) &&
      !('staleTiers' in lastCatalogWire) &&
      lastCatalogWire.remoteModels.every(
        m => Array.isArray(m.trackedConfigKeys) && Array.isArray(m.inputModalities) && !('trackedTierKeys' in m)
      ) &&
      lastCatalogWire.staleConfigs.every(s => typeof s.configKey === 'string' && !('tierKey' in s))
  );
  h.check('对照 drawer 打开（volcengine 寻址）', (await drawer.getByText('volcengine').count()) > 0);
  // 条目表：4 条样本（建议入库两态＋已入库两配置）；modelId 序
  const entryRows = drawer.locator('.n-data-table-tbody .n-data-table-tr');
  h.check('条目表全量 4 行', (await entryRows.count()) === 4, `实际 ${await entryRows.count()} 行`);
  h.check('拉取时刻呈现', (await drawer.getByText('拉取时刻').count()) > 0);
  // 建议入库（trackedConfigKeys 空）＝tag＋可勾选＋行内语义键输入；Shutdown 状态如实转述
  const flashRow = entryRows.filter({ hasText: 'doubao-seed-2-1-flash-250615' });
  h.check('建议入库 tag（tracked 空）', (await flashRow.locator('.n-tag', { hasText: '建议入库' }).count()) > 0);
  h.check('建议行行内语义键输入', (await flashRow.getByPlaceholder('语义键，如 doubao-flagship').count()) > 0);
  const shutdownRow = entryRows.filter({ hasText: 'doubao-pro-32k-241215' });
  h.check('status 如实转述（Shutdown 原文）', (await shutdownRow.getByText('Shutdown').count()) > 0);
  const activeRow = entryRows.filter({ hasText: 'doubao-seed-2-1-flash-250615' });
  h.check('无 status＝活跃呈现', (await activeRow.locator('.n-tag', { hasText: '活跃' }).count()) > 0);
  // 已入库配置键直读（非 tag、不可勾选）
  const trackedRow = entryRows.filter({ hasText: 'doubao-seed-1-6-250615' });
  h.check('已入库配置键直读（volc-main-pro）', (await trackedRow.getByText('volc-main-pro').count()) > 0);
  h.check('已入库行无建议 tag', (await trackedRow.locator('.n-tag', { hasText: '建议入库' }).count()) === 0);
  // #128 输入模态列（第 5 列，index 4）＋入库轻量表单预填（最后一列 n-select 标签）
  const flashModalityCell = flashRow.locator('.n-data-table-td').nth(4);
  h.check(
    '远端条目输入模态列展示标签（flash text/image）',
    (await flashModalityCell.locator('.n-tag', { hasText: 'text' }).count()) > 0 &&
      (await flashModalityCell.locator('.n-tag', { hasText: 'image' }).count()) > 0
  );
  const proModalityCell = shutdownRow.locator('.n-data-table-td').nth(4);
  h.check('远端条目输入模态列单值（pro text）', (await proModalityCell.locator('.n-tag__content').allTextContents()).join(',') === 'text');
  const flashIngestCell = flashRow.locator('.n-data-table-td').nth(6);
  h.check(
    '勾选入库内嵌表单预填条目模态（flash text/image）',
    (await flashIngestCell.locator('.n-tag__content').allTextContents()).join(',') === 'text,image'
  );
  const proIngestCell = shutdownRow.locator('.n-data-table-td').nth(6);
  h.check(
    '勾选入库内嵌表单预填条目模态（pro text）',
    (await proIngestCell.locator('.n-tag__content').allTextContents()).join(',') === 'text'
  );
  // staleConfigs「已过时」区块
  h.check('过时区块标题', (await drawer.getByText('已过时配置').count()) > 0);
  h.check('过时配置呈现（volc-old-lite＋过时判据模型名）', (await drawer.getByText('volc-old-lite').count()) > 0 && (await drawer.getByText('doubao-lite-4-16k-240315').count()) > 0);
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  // 重开＝再拉一次（每次全量真拉无缓存——pull 计数递增）
  const pullsBefore = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/provider-accounts/volcengine/remote-models').length;
  await page.locator('.provider-action-pull').click();
  await drawer.getByText('远端模型清单对照').first().waitFor({ timeout: 10000 });
  await sleep(600);
  h.check('重开再拉无缓存（POST 递增）', calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/provider-accounts/volcengine/remote-models').length === pullsBefore + 1);
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 8. 拉取失败路径：502 PRJ_077 透传不静默＋key 空 400 PRJ_076 ================= */
  await gotoDetail(page, 'deepseek');
  state.failNextRemotePull = true;
  await page.locator('.provider-action-pull').click();
  const pullFailToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_077')));
  h.check('上游不可用 502 PRJ_077 透传 toast', Boolean(pullFailToast));
  await sleep(400);
  h.check('失败不静默兜底（drawer 呈错误态非空条目表）', (await drawer.getByText('拉取失败').count()) > 0 && (await drawer.locator('.n-data-table-tbody .n-data-table-tr').count()) === 0);
  h.check('错误态给重试入口', (await drawer.getByRole('button', { name: /重新拉取/ }).count()) > 0);
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  // 供应商账号 key 空（moonshot 未配置）→ 400 PRJ_076 不打上游
  await gotoDetail(page, 'moonshot');
  await page.locator('.provider-action-pull').click();
  const keylessToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_076')));
  h.check('key 空 400 PRJ_076 透传 toast', Boolean(keylessToast));
  await sleep(400);
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 9. 入库＝drawer 内嵌轻量表单：勾选＋行内语义键 → 直接建配置 ================= */
  await gotoDetail(page, 'volcengine');
  await page.locator('.provider-action-pull').click();
  await drawer.getByText('远端模型清单对照').first().waitFor({ timeout: 10000 });
  await sleep(600);
  const catalogRows = drawer.locator('.n-data-table-tbody .n-data-table-tr');
  const flashEntry = catalogRows.filter({ hasText: 'doubao-seed-2-1-flash-250615' });
  const proEntry = catalogRows.filter({ hasText: 'doubao-pro-32k-241215' });
  h.check('未勾选时入库钮禁用', await drawer.getByRole('button', { name: /入库所选/ }).isDisabled());
  await flashEntry.locator('.n-checkbox').click();
  await flashEntry.getByPlaceholder('语义键，如 doubao-flagship').fill('volc-flash-new');
  await proEntry.locator('.n-checkbox').click();
  await proEntry.getByPlaceholder('语义键，如 doubao-flagship').fill('volc-pro-32k');
  await drawer.getByRole('button', { name: /入库所选/ }).click();
  const ingestToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已入库 2 个配置')));
  h.check('入库成功 toast（计数）', Boolean(ingestToast));
  // 命令体：providerKey＝本供应商账号、modelName 预填所选 modelId、displayName/enabled 留空走缺省
  const configCalls = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/model-configs');
  const flashCall = configCalls.find(c => c.body && c.body.includes('volc-flash-new'));
  const flashBody = flashCall?.body ? JSON.parse(flashCall.body) : null;
  h.check(
    'POST /model-configs 命令体（勾选入库复用配置创建写口＋携带预填 inputModalities 数组）',
    flashBody?.configKey === 'volc-flash-new' &&
      flashBody?.providerKey === 'volcengine' &&
      flashBody?.modelName === 'doubao-seed-2-1-flash-250615' &&
      flashBody?.displayName === null &&
      flashBody?.enabled === null &&
      flashBody?.thinkingEnabled === null &&
      Array.isArray(flashBody?.inputModalities) &&
      flashBody.inputModalities.join(',') === 'text,image',
    flashCall?.body
  );
  const proCall = configCalls.find(c => c.body?.includes('volc-pro-32k'));
  const proBody = proCall?.body ? JSON.parse(proCall.body) : null;
  h.check(
    '单模态条目入库命令体携带预填数组（text）',
    Array.isArray(proBody?.inputModalities) && proBody.inputModalities.join(',') === 'text',
    proCall?.body
  );
  h.check('两条入库请求顺序发出', configCalls.length >= 2 && Boolean(proCall));
  await sleep(400);
  // 成功条目本地转「已入库」态：键直读、建议 tag 消失、无勾选无跨页跳转
  h.check('入库后条目转已入库态（volc-flash-new 键直读）', (await drawer.getByText('volc-flash-new').count()) > 0 && (await drawer.getByText('volc-pro-32k', { exact: true }).count()) > 0);
  h.check('入库后建议 tag 清空（全 tracked）', (await drawer.locator('.n-tag', { hasText: '建议入库' }).count()) === 0);
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 10. 入库失败：409 PRJ_068 透传、条目留建议态可修正重试 ================= */
  await gotoDetail(page, 'deepseek');
  state.failNextConfigCreate = true;
  await page.locator('.provider-action-pull').click();
  await drawer.getByText('远端模型清单对照').first().waitFor({ timeout: 10000 });
  await sleep(600);
  const dsRows = drawer.locator('.n-data-table-tbody .n-data-table-tr');
  const chatEntry = dsRows.filter({ hasText: 'deepseek-chat' });
  const reasonerEntry = dsRows.filter({ hasText: 'deepseek-reasoner' });
  const reasonerModalityCell = reasonerEntry.locator('.n-data-table-td').nth(4);
  h.check('供应商未给模态（空数组）条目列显「—」', (await reasonerModalityCell.innerText()).trim() === '—');
  const reasonerIngestCell = reasonerEntry.locator('.n-data-table-td').nth(6);
  h.check('空模态条目入库表单预填空标签', (await reasonerIngestCell.locator('.n-tag__content').count()) === 0);
  const chatIngestCell = chatEntry.locator('.n-data-table-td').nth(6);
  h.check(
    'deepseek-chat 入库表单预填单模态 text',
    (await chatIngestCell.locator('.n-tag__content').allTextContents()).join(',') === 'text'
  );
  await chatEntry.locator('.n-checkbox').click();
  await chatEntry.getByPlaceholder('语义键，如 doubao-flagship').fill('ds-chat');
  await drawer.getByRole('button', { name: /入库所选/ }).click();
  const dupToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_068')));
  h.check('撞名 409 PRJ_068 透传 toast', Boolean(dupToast));
  const failedIngestCall = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/model-configs').at(-1);
  const failedIngestBody = failedIngestCall?.body ? JSON.parse(failedIngestCall.body) : null;
  h.check(
    '失败入库命令体仍显式携带预填 inputModalities 数组（text）',
    Array.isArray(failedIngestBody?.inputModalities) && failedIngestBody.inputModalities.join(',') === 'text',
    failedIngestCall?.body
  );
  await sleep(400);
  h.check('失败条目留建议态（可修正重试）', (await drawer.locator('.n-tag', { hasText: '建议入库' }).count()) > 0);
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 11. 变更留痕 drawer（详情页行动作；12 件含 old/newVendor）：时间倒序＋apiKey 快照恒掩码＋创建痕标注 ================= */
  await gotoDetail(page, 'volcengine');
  await page.locator('.provider-action-traces').click();
  await drawer.getByText('供应商账号变更留痕').first().waitFor({ timeout: 10000 });
  await sleep(600);
  h.check('留痕走 GET traces', calls.some(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/volcengine/traces'));
  const timelineItems = drawer.locator('.n-timeline-item');
  // 本轮两写（换 key＋改 vendor → 换地址）＋fixture 两痕（换 key＋地址 → 创建）＝4 痕倒序
  h.check('留痕 4 痕全量（时间倒序）', (await timelineItems.count()) === 4, `实际 ${await timelineItems.count()} 痕`);
  const firstTrace = timelineItems.first();
  h.check(
    '最近痕＝本轮换 key＋改 vendor（E2E Mock＋归一供应商 volcengine→volc-cn＋掩码对 ****ab12→****9f2k）',
    (await firstTrace.getByText('E2E Mock').count()) > 0 &&
      (await firstTrace.getByText('归一供应商').count()) > 0 &&
      (await firstTrace.getByText('volcengine').count()) > 0 &&
      (await firstTrace.getByText('volc-cn').count()) > 0 &&
      (await firstTrace.getByText('****ab12').count()) > 0 &&
      (await firstTrace.getByText('****9f2k').count()) > 0
  );
  const legacyTrace = timelineItems.filter({ hasText: '陈运营' }).first();
  h.check('历史痕（陈运营·掩码 ****ef56）', (await legacyTrace.getByText('****ef56').count()) > 0);
  const createTrace = timelineItems.filter({ hasText: '创建' }).first();
  h.check('创建痕标注（old 四件全 null）＋含 newVendor', (await createTrace.getByText('创建', { exact: true }).count()) > 0 && (await createTrace.getByText('归一供应商').count()) > 0);
  h.check('变更项渲染（换地址痕 v3→v3-next）', (await timelineItems.getByText('api/v3-next').count()) > 0);
  await assertNoPlaintextKeyAnywhere(page, '留痕读面');

  /* ================= 12. 留痕回滚＝打开预填表单（含 oldVendor 预填；apiKey 须重输全量） ================= */
  await firstTrace.getByRole('button', { name: /回\s*滚/ }).click();
  await modal.getByText('编辑供应商账号').first().waitFor({ timeout: 5000 });
  const rollbackVendor = await modal.getByPlaceholder(/留空＝保持现值.*切换归一/).inputValue();
  h.check('回滚预填旧值 vendor（volcengine）', rollbackVendor === 'volcengine', rollbackVendor);
  const rollbackKey = await modal.getByPlaceholder('留空＝保持现值；填全量新值＝换 key').inputValue();
  h.check('回滚 apiKey 恒空预填（掩码不作找回面，须重输全量）', rollbackKey === '');
  await modal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);
  await legacyTrace.getByRole('button', { name: /回\s*滚/ }).click();
  await modal.getByText('编辑供应商账号').first().waitFor({ timeout: 5000 });
  const rollbackUrl = await modal.getByPlaceholder('必填，如 https://ark.cn-beijing.volces.com/api/v3').inputValue();
  h.check('历史痕回滚预填旧值 baseUrl（v3-beta）', rollbackUrl === 'https://ark.cn-beijing.volces.com/api/v3-beta', rollbackUrl);
  await modal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  // V80 前历史痕（moonshot oldVendor/newVendor 双 null）：不渲染「归一供应商」脏变化行
  await gotoDetail(page, 'moonshot');
  await page.locator('.provider-action-traces').click();
  await drawer.getByText('供应商账号变更留痕').first().waitFor({ timeout: 10000 });
  await sleep(500);
  h.check('V80 前历史痕（vendor 双 null）不渲染归一供应商变化行', (await drawer.getByText('归一供应商').count()) === 0);
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 14. 余额提醒读面（#124／#145 移入详情页）：列表余额列＋详情告警条＋收件邮箱设置回显＋设置留痕 ================= */
  await page.goto(`${BASE}/aiplatform/provider/account`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(400);
  // 账号行 8 余额字段列（列序：providerKey,vendor,baseUrl,apiKeyMasked,enabled,operator, 6 queryable,7 balance,8 available,9 threshold,10 status,11 checkedAt, 12 operate）
  const tableHead = (await page.locator('.n-data-table-thead').textContent()) ?? '';
  h.check(
    '表头含余额六列（余额查询/余额/可用性/余额阈值/余额状态/查询时间）',
    ['余额查询', '余额', '可用性', '余额阈值', '余额状态', '查询时间'].every(t => tableHead.includes(t)),
    tableHead
  );
  const cellTexts = async key => {
    const cells = rowByKey(page, key).locator('td');
    return {
      queryable: ((await cells.nth(6).textContent()) ?? '').trim(),
      balance: ((await cells.nth(7).textContent()) ?? '').trim(),
      available: ((await cells.nth(8).textContent()) ?? '').trim(),
      threshold: ((await cells.nth(9).textContent()) ?? '').trim(),
      status: ((await cells.nth(10).textContent()) ?? '').trim(),
      checkedAt: ((await cells.nth(11).textContent()) ?? '').trim()
    };
  };
  const deepCells = await cellTexts('deepseek');
  h.check(
    'deepseek 行：可查＋余额 null 显示「未查询」＋可用性 null 显示「—」＋状态「—」＋查询时间「—」',
    deepCells.queryable === '可查' &&
      deepCells.balance === '未查询' &&
      deepCells.available === '—' &&
      deepCells.threshold === '100.00 元' &&
      deepCells.status === '—' &&
      deepCells.checkedAt === '—',
    JSON.stringify(deepCells)
  );
  const moonCells = await cellTexts('moonshot');
  h.check('moonshot 行：balanceQueryable=false 显示「不可查」', moonCells.queryable === '不可查' && moonCells.balance === '不可查', JSON.stringify(moonCells));
  const deep2Cells = await cellTexts('deepseek-2');
  h.check(
    'deepseek-2 行：余额＋币种 35.00 CNY、可用、仅低余额 tag、查询时间格式化',
    deep2Cells.queryable === '可查' &&
      deep2Cells.balance === '35.00 CNY' &&
      deep2Cells.available === '可用' &&
      deep2Cells.threshold === '100.00 元' &&
      deep2Cells.status.includes('低余额') &&
      !deep2Cells.status.includes('标红') &&
      deep2Cells.checkedAt === '2026-11-03 09:15:00',
    JSON.stringify(deep2Cells)
  );
  const volcCells = await cellTexts('volcengine');
  h.check(
    'volcengine 行：余额 5.80 CNY、不可用、低余额＋标红双 tag（以后端布尔为准）',
    volcCells.balance === '5.80 CNY' &&
      volcCells.available === '不可用' &&
      volcCells.threshold === '200.00 元' &&
      volcCells.status.includes('低余额') &&
      volcCells.status.includes('标红') &&
      volcCells.checkedAt === '2026-11-03 09:30:00',
    JSON.stringify(volcCells)
  );

  // 详情页余额提醒签：余额告警条＋收件邮箱设置区回显
  await gotoDetail(page, 'volcengine', '?tab=alerts');
  const alertBar = page.locator('.balance-alert-bar');
  await alertBar.waitFor({ timeout: 5000 });
  const alertRows = alertBar.locator('.balance-alert-row');
  h.check('顶部告警条呈现（存在告警项）', (await alertRows.count()) === 2, `实际 ${await alertRows.count()} 条`);
  const volcAlert = alertRows.filter({ hasText: 'volcengine' });
  const volcAlertText = (await volcAlert.innerText()) ?? '';
  h.check(
    '告警条 volcengine 行：账号键＋余额及币种＋阈值＋低余额/标红标签＋查询时间',
    volcAlertText.includes('5.80 CNY') &&
      volcAlertText.includes('200.00 元') &&
      volcAlertText.includes('低余额') &&
      volcAlertText.includes('标红') &&
      volcAlertText.includes('2026-11-03 09:30:00'),
    volcAlertText
  );
  const ds2Alert = alertRows.filter({ hasText: 'deepseek-2' });
  const ds2AlertText = (await ds2Alert.innerText()) ?? '';
  h.check(
    '告警条 deepseek-2 行：仅低余额（不误标红）＋余额/阈值/查询时间',
    ds2AlertText.includes('35.00 CNY') &&
      ds2AlertText.includes('100.00 元') &&
      ds2AlertText.includes('低余额') &&
      !ds2AlertText.includes('标红') &&
      ds2AlertText.includes('2026-11-03 09:15:00'),
    ds2AlertText
  );
  const alertTexts = await alertRows.allInnerTexts();
  h.check(
    '告警条只列后端返回的告警账号（deepseek/moonshot 不出现）',
    alertTexts.length === 2 && alertTexts.some(t => t.includes('volcengine')) && alertTexts.some(t => t.includes('deepseek-2')) && !alertTexts.some(t => t.startsWith('deepseek ')),
    JSON.stringify(alertTexts)
  );

  const settingsCard = page.locator('.balance-settings-card');
  await settingsCard.waitFor({ timeout: 5000 });
  const settingsEmail = ((await settingsCard.locator('.balance-settings-email').textContent()) ?? '').trim();
  const settingsOperator = ((await settingsCard.locator('.balance-settings-operator').textContent()) ?? '').trim();
  const settingsUpdated = ((await settingsCard.locator('.balance-settings-updated').textContent()) ?? '').trim();
  h.check(
    '收件邮箱设置区回显：当前邮箱＋操作者＋更新时间',
    settingsEmail === 'ops@semgravio.com' && settingsOperator === '陈运营' && settingsUpdated === '2026-10-18 09:00:00',
    `${settingsEmail} / ${settingsOperator} / ${settingsUpdated}`
  );
  const emailInput = settingsCard.getByPlaceholder(/告警收件邮箱/);
  h.check('收件邮箱输入预填当前邮箱', (await emailInput.inputValue()) === 'ops@semgravio.com');
  h.check(
    '收件邮箱保存钮与清空钮在场',
    (await settingsCard.getByRole('button', { name: /保\s*存/ }).count()) === 1 &&
      (await settingsCard.getByRole('button', { name: /清\s*空/ }).count()) === 1
  );

  // 设置留痕抽屉：时间倒序、kindName 直读、id 数字、providerKey null 显「—」、旧值→新值、操作者与时间
  await settingsCard.getByRole('button', { name: /设置留痕/ }).click();
  await drawer.getByText('余额告警设置留痕').first().waitFor({ timeout: 10000 });
  await sleep(600);
  h.check('设置留痕走 GET balance-alert-traces', calls.some(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/balance-alert-traces'));
  const settingTraces = drawer.locator('.n-timeline-item');
  h.check('设置留痕 3 条全量（时间倒序）', (await settingTraces.count()) === 3, `实际 ${await settingTraces.count()} 条`);
  const traceFirst = (await settingTraces.nth(0).innerText()) ?? '';
  h.check(
    '留痕首条（最新）：kindName 直读「阈值」＋id 数字 #103＋providerKey volcengine＋旧值→新值＋操作者与时间',
    traceFirst.includes('阈值') &&
      traceFirst.includes('#103') &&
      traceFirst.includes('volcengine') &&
      traceFirst.includes('150.00') &&
      traceFirst.includes('200.00') &&
      traceFirst.includes('陈运营') &&
      traceFirst.includes('2026-10-20 10:05:00'),
    traceFirst
  );
  const traceSecond = settingTraces.nth(1);
  const traceSecondProvider = ((await traceSecond.locator('.balance-trace-provider').textContent()) ?? '').trim();
  const traceSecondText = (await traceSecond.innerText()) ?? '';
  h.check(
    '留痕次条（收件邮箱 kind=1）：kindName 直读＋providerKey null 显「—」＋旧值→新值',
    traceSecondText.includes('收件邮箱') &&
      traceSecondText.includes('#102') &&
      traceSecondProvider === '—' &&
      traceSecondText.includes('old-ops@semgravio.com') &&
      traceSecondText.includes('ops@semgravio.com') &&
      traceSecondText.includes('陈运营'),
    `${traceSecondProvider} / ${traceSecondText}`
  );
  const traceThirdText = (await settingTraces.nth(2).innerText()) ?? '';
  h.check(
    '留痕末条（最早）：oldValue null 显「—」→ old-ops@semgravio.com＋操作者文野',
    traceThirdText.includes('#101') &&
      ((await settingTraces.nth(2).locator('.balance-trace-old').textContent()) ?? '').trim() === '—' &&
      traceThirdText.includes('old-ops@semgravio.com') &&
      traceThirdText.includes('文野') &&
      traceThirdText.includes('2026-10-01 08:00:00'),
    traceThirdText
  );
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 15. 设阈值（#124）：详情页弹窗预填＋{threshold}＋回执刷新本账号＋重读告警＋错误原文透传 ================= */
  await gotoDetail(page, 'deepseek');
  const thresholdInput = modal.getByPlaceholder('大于 0 的金额，最多两位小数');
  const singleGetsBeforeThreshold = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/deepseek').length;
  const listGetsBeforeThreshold = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts').length;
  const alertsGetsBeforeThreshold = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/balance-alerts').length;
  await page.locator('.provider-action-threshold').click();
  await modal.getByText('设置余额阈值').first().waitFor({ timeout: 5000 });
  h.check('阈值弹窗预填当前阈值（100）', (await thresholdInput.inputValue()) === '100', await thresholdInput.inputValue());
  h.check('阈值弹窗展示供应商账号键（deepseek）', (await modal.getByText('deepseek').count()) > 0);
  await thresholdInput.fill('');
  h.check('阈值留空确认禁用', await modal.getByRole('button', { name: /保存阈值/ }).isDisabled());
  await thresholdInput.fill('0');
  h.check('阈值 0 确认禁用（前端基础正数拦截）', await modal.getByRole('button', { name: /保存阈值/ }).isDisabled());
  await thresholdInput.fill('250');
  await modal.getByRole('button', { name: /保存阈值/ }).click();
  const thresholdToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('余额阈值已保存')));
  h.check('阈值保存成功 toast', Boolean(thresholdToast));
  await sleep(600);
  const thresholdCall = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/provider-accounts/deepseek/balance-threshold').at(-1);
  const thresholdBody = thresholdCall?.body ? JSON.parse(thresholdCall.body) : null;
  h.check(
    'PUT balance-threshold 请求体仅 {threshold: 250}',
    thresholdBody !== null && Object.keys(thresholdBody).length === 1 && thresholdBody.threshold === 250,
    thresholdCall?.body
  );
  h.check('阈值弹窗提交后关闭', (await modal.count()) === 0 || !(await modal.isVisible()));
  const deepThresholdAfter = await detailFields(page);
  h.check('deepseek 详情阈值经回执刷新为 250.00 元', deepThresholdAfter.threshold === '250.00 元', JSON.stringify(deepThresholdAfter));
  h.check(
    '阈值成功不另发单行读／清单 GET（用回执刷新）',
    calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/deepseek').length === singleGetsBeforeThreshold &&
      calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts').length === listGetsBeforeThreshold
  );
  h.check(
    '阈值成功后重读告警（GET balance-alerts 递增）',
    calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/balance-alerts').length === alertsGetsBeforeThreshold + 1
  );

  // 失败透传：400 PRJ_107 / 404 PRJ_065 / 400 PRJ_034 均 toast 后端原文、弹窗留态可修正
  await page.locator('.provider-action-threshold').click();
  await modal.getByText('设置余额阈值').first().waitFor({ timeout: 5000 });
  h.check('重开阈值弹窗预填回执新值（250）', (await thresholdInput.inputValue()) === '250', await thresholdInput.inputValue());
  await thresholdInput.fill('300');
  state.failNextBalanceThresholdError = 'PRJ_107';
  await modal.getByRole('button', { name: /保存阈值/ }).click();
  const t107Toast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_107')));
  h.check('阈值失败 400 PRJ_107 toast 显示后端原文＋弹窗保留', Boolean(t107Toast) && (await modal.isVisible()), JSON.stringify(t107Toast));
  state.failNextBalanceThresholdError = 'PRJ_065';
  await modal.getByRole('button', { name: /保存阈值/ }).click();
  const t065Toast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_065')));
  h.check('阈值失败 404 PRJ_065 toast 显示后端原文＋弹窗保留', Boolean(t065Toast) && (await modal.isVisible()), JSON.stringify(t065Toast));
  state.failNextBalanceThresholdError = 'PRJ_034';
  await modal.getByRole('button', { name: /保存阈值/ }).click();
  const t034Toast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_034')));
  h.check('阈值失败 400 PRJ_034 toast 显示后端原文＋弹窗保留', Boolean(t034Toast) && (await modal.isVisible()), JSON.stringify(t034Toast));
  await sleep(500);
  h.check('阈值失败后详情仍为 250.00 元（不乐观改行）', (await detailFields(page)).threshold === '250.00 元');
  await modal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  /* ================= 16. 收件邮箱设置（#124）：保存/清空 {recipientEmail}＋回执刷新＋重读告警＋错误透传 ================= */
  await openTab(page, '余额提醒');
  await settingsCard.waitFor({ timeout: 5000 });
  const settingsGetsBefore = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/balance-alert-settings').length;
  const alertsGetsBeforeEmail = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/balance-alerts').length;
  await emailInput.fill('alerts@semgravio.com');
  await settingsCard.getByRole('button', { name: /保\s*存/ }).click();
  const emailSavedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('收件邮箱已保存')));
  h.check('收件邮箱保存成功 toast', Boolean(emailSavedToast));
  await sleep(500);
  const settingsPut = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/provider-accounts/balance-alert-settings').at(-1);
  const settingsPutBody = settingsPut?.body ? JSON.parse(settingsPut.body) : null;
  h.check(
    'PUT balance-alert-settings 请求体仅 {recipientEmail: alerts@semgravio.com}',
    settingsPutBody !== null &&
      Object.keys(settingsPutBody).length === 1 &&
      settingsPutBody.recipientEmail === 'alerts@semgravio.com',
    settingsPut?.body
  );
  h.check(
    '保存后用回执刷新设置区（邮箱/操作者/更新时间）',
    ((await settingsCard.locator('.balance-settings-email').textContent()) ?? '').trim() === 'alerts@semgravio.com' &&
      ((await settingsCard.locator('.balance-settings-operator').textContent()) ?? '').trim() === 'E2E Mock' &&
      ((await settingsCard.locator('.balance-settings-updated').textContent()) ?? '').trim() === '2026-11-03 12:00:00',
    `${await settingsCard.locator('.balance-settings-email').textContent()} / ${await settingsCard.locator('.balance-settings-operator').textContent()} / ${await settingsCard.locator('.balance-settings-updated').textContent()}`
  );
  h.check(
    '保存成功不另发设置 GET 且重读告警（GET balance-alerts 递增）',
    calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/balance-alert-settings').length === settingsGetsBefore &&
      calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/balance-alerts').length === alertsGetsBeforeEmail + 1
  );
  h.check('邮箱已配置时告警条不显示未配置提示', (await alertBar.locator('.balance-alert-unconfigured').count()) === 0);

  // 错误透传：400 PRJ_108 邮箱格式非法 / 400 PRJ_034 缺操作者头——toast 后端原文、回显不变
  state.failNextBalanceAlertSettingsError = 'PRJ_108';
  await emailInput.fill('bad-email');
  await settingsCard.getByRole('button', { name: /保\s*存/ }).click();
  const s108Toast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_108')));
  h.check('邮箱非法 400 PRJ_108 toast 显示后端原文', Boolean(s108Toast) && s108Toast.some(m => m.includes('收件邮箱格式不正确')), JSON.stringify(s108Toast));
  await sleep(400);
  h.check(
    '邮箱保存失败不改回显（仍为 alerts@semgravio.com）且保留输入态',
    ((await settingsCard.locator('.balance-settings-email').textContent()) ?? '').trim() === 'alerts@semgravio.com' &&
      (await emailInput.inputValue()) === 'bad-email'
  );
  state.failNextBalanceAlertSettingsError = 'PRJ_034';
  await emailInput.fill('alerts2@semgravio.com');
  await settingsCard.getByRole('button', { name: /保\s*存/ }).click();
  const s034Toast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_034')));
  h.check('邮箱保存缺头 400 PRJ_034 toast 显示后端原文', Boolean(s034Toast) && s034Toast.some(m => m.includes('缺少操作者请求头')), JSON.stringify(s034Toast));
  await sleep(400);
  h.check(
    '缺头失败不改回显（仍为 alerts@semgravio.com）',
    ((await settingsCard.locator('.balance-settings-email').textContent()) ?? '').trim() === 'alerts@semgravio.com'
  );

  // 清空：提交 {recipientEmail: null}，如实回显「未配置」＋操作者/时间；成功重读告警→告警条提示未配置收件邮箱
  const alertsGetsBeforeClear = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/balance-alerts').length;
  await settingsCard.getByRole('button', { name: /清\s*空/ }).click();
  const emailClearedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('收件邮箱已清空')));
  h.check('收件邮箱清空成功 toast', Boolean(emailClearedToast));
  await sleep(500);
  const clearPut = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/provider-accounts/balance-alert-settings').at(-1);
  const clearPutBody = clearPut?.body ? JSON.parse(clearPut.body) : null;
  h.check(
    '清空 PUT 请求体仅 {recipientEmail: null}',
    clearPutBody !== null && Object.keys(clearPutBody).length === 1 && clearPutBody.recipientEmail === null,
    clearPut?.body
  );
  h.check(
    '清空后如实回显「未配置」＋操作者/时间＋输入清空',
    ((await settingsCard.locator('.balance-settings-email').textContent()) ?? '').trim() === '未配置' &&
      ((await settingsCard.locator('.balance-settings-updated').textContent()) ?? '').trim() === '2026-11-03 12:00:00' &&
      (await emailInput.inputValue()) === ''
  );
  h.check(
    '清空成功重读告警（GET balance-alerts 递增）',
    calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/balance-alerts').length === alertsGetsBeforeClear + 1
  );
  const unconfiguredHint = alertBar.locator('.balance-alert-unconfigured');
  h.check(
    '收件邮箱为 null 时告警条提示未配置收件邮箱',
    (await unconfiguredHint.count()) === 1 && ((await unconfiguredHint.textContent()) ?? '').includes('未配置收件邮箱'),
    await alertBar.innerText()
  );
  h.check('清空邮箱后告警项仍逐条展示（不因未配邮箱隐藏）', (await alertRows.count()) === 2);

  // 留痕抽屉反映本轮新痕（append-only 最近先；id 自增数字）
  await settingsCard.getByRole('button', { name: /设置留痕/ }).click();
  await drawer.getByText('余额告警设置留痕').first().waitFor({ timeout: 10000 });
  await sleep(600);
  const tracesAfterWrites = drawer.locator('.n-timeline-item');
  h.check('设置留痕追加至 6 条（阈值 1＋邮箱 2 新痕）', (await tracesAfterWrites.count()) === 6, `实际 ${await tracesAfterWrites.count()} 条`);
  const newestTrace = (await tracesAfterWrites.nth(0).innerText()) ?? '';
  h.check(
    '最新痕＝清空收件邮箱（kindName 收件邮箱＋id 数字 #106＋providerKey —＋alerts→—＋E2E Mock）',
    newestTrace.includes('收件邮箱') &&
      newestTrace.includes('#106') &&
      ((await tracesAfterWrites.nth(0).locator('.balance-trace-provider').textContent()) ?? '').trim() === '—' &&
      newestTrace.includes('alerts@semgravio.com') &&
      ((await tracesAfterWrites.nth(0).locator('.balance-trace-new').textContent()) ?? '').trim() === '—' &&
      newestTrace.includes('E2E Mock') &&
      newestTrace.includes('2026-11-03 12:00:00'),
    newestTrace
  );
  const thresholdTraceNew = (await tracesAfterWrites.nth(2).innerText()) ?? '';
  h.check(
    '本轮阈值新痕（kind=2 阈值＋providerKey deepseek＋100.00→250.00）',
    thresholdTraceNew.includes('阈值') && thresholdTraceNew.includes('deepseek') && thresholdTraceNew.includes('100.00') && thresholdTraceNew.includes('250.00'),
    thresholdTraceNew
  );
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 17. 立即查询余额（#124）：回执刷新本账号详情＋重读告警；告警读面失败/空告警不伪造 ================= */
  await openTab(page, '概览');
  const singleGetsBeforeRefresh = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/deepseek').length;
  const listGetsBeforeRefresh = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts').length;
  const alertsGetsBeforeRefresh = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/balance-alerts').length;
  await page.locator('.provider-action-refresh').click();
  const refreshToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('余额已刷新')));
  h.check('立即查询余额成功 toast', Boolean(refreshToast));
  await sleep(600);
  h.check('立即查询走 POST balances/refresh', calls.some(c => c.method === 'POST' && c.path === '/aiplatform/provider-accounts/balances/refresh'));
  h.check(
    '查询成功用回执刷新本账号详情（不另发单行读／清单 GET）',
    calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/deepseek').length === singleGetsBeforeRefresh &&
      calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts').length === listGetsBeforeRefresh
  );
  h.check(
    '查询成功重读告警（GET balance-alerts 递增）',
    calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/provider-accounts/balance-alerts').length === alertsGetsBeforeRefresh + 1
  );
  const deepAfterRefresh = await detailFields(page);
  h.check(
    '回执刷新 deepseek 详情：未查询 → 88.50 CNY 可用＋低余额（阈值 250.00 元保留）＋查询时间',
    deepAfterRefresh.amount === '88.50 CNY' &&
      deepAfterRefresh.available === '可用' &&
      deepAfterRefresh.threshold === '250.00 元' &&
      deepAfterRefresh.status.includes('低余额') &&
      !deepAfterRefresh.status.includes('标红') &&
      deepAfterRefresh.checkedAt === '2026-11-03 12:30:00',
    JSON.stringify(deepAfterRefresh)
  );
  // 清单读面同步新事实（返回列表重读：deepseek/deepseek-2/volcengine 行）
  await page.goto(`${BASE}/aiplatform/provider/account`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(400);
  const deep2AfterRefresh = await cellTexts('deepseek-2');
  h.check(
    '回执刷新行：deepseek-2 转 150.00 CNY 健康（状态「—」）',
    deep2AfterRefresh.balance === '150.00 CNY' &&
      deep2AfterRefresh.available === '可用' &&
      deep2AfterRefresh.status === '—' &&
      deep2AfterRefresh.checkedAt === '2026-11-03 12:30:00',
    JSON.stringify(deep2AfterRefresh)
  );
  const volcAfterRefresh = await cellTexts('volcengine');
  h.check(
    '回执刷新行：volcengine 3.20 CNY 不可用＋低余额/标红双 tag',
    volcAfterRefresh.balance === '3.20 CNY' &&
      volcAfterRefresh.available === '不可用' &&
      volcAfterRefresh.status.includes('低余额') &&
      volcAfterRefresh.status.includes('标红') &&
      volcAfterRefresh.checkedAt === '2026-11-03 12:30:00',
    JSON.stringify(volcAfterRefresh)
  );
  const moonAfterRefresh = await cellTexts('moonshot');
  h.check('不可查账号刷新后保持不可查/空值占位（不伪装）', moonAfterRefresh.queryable === '不可查' && moonAfterRefresh.balance === '不可查' && moonAfterRefresh.checkedAt === '—', JSON.stringify(moonAfterRefresh));
  // 告警条随重读更新：deepseek 新增为告警、deepseek-2 转健康退出告警，volcengine 仍在
  await gotoDetail(page, 'deepseek', '?tab=alerts');
  const alertRowsAfterRefresh = alertBar.locator('.balance-alert-row');
  h.check('重读后告警条仍 2 条且收件邮箱未配置提示在场', (await alertRowsAfterRefresh.count()) === 2 && (await alertBar.locator('.balance-alert-unconfigured').count()) === 1);
  const deepAlertAfterRefresh = alertBar.locator('.balance-alert-row[data-key="deepseek"]');
  const deepAlertText = (await deepAlertAfterRefresh.innerText()) ?? '';
  h.check(
    '重读后告警条含 deepseek（88.50 CNY / 250.00 元 / 低余额 / 12:30 查询）且不含 deepseek-2',
    deepAlertText.includes('88.50 CNY') &&
      deepAlertText.includes('250.00 元') &&
      deepAlertText.includes('低余额') &&
      !deepAlertText.includes('标红') &&
      deepAlertText.includes('2026-11-03 12:30:00') &&
      (await alertRowsAfterRefresh.filter({ hasText: '150.00 CNY' }).count()) === 0,
    `${deepAlertText} / ${JSON.stringify(await alertRowsAfterRefresh.allInnerTexts())}`
  );

  // 告警读面失败：toast 透传后端原文，告警条隐藏不沿用旧帧/不伪造数据，详情仍正常
  await openTab(page, '概览');
  state.failNextBalanceAlerts = true;
  await page.locator('.provider-action-refresh').click();
  const alertFailToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('余额告警查询失败')));
  await sleep(600);
  h.check('告警读面失败 toast 显示后端原文', Boolean(alertFailToast), JSON.stringify(alertFailToast));
  await openTab(page, '余额提醒');
  h.check('告警读面失败告警条隐藏（不伪造数据）', (await page.locator('.balance-alert-bar').count()) === 0);
  await openTab(page, '概览');
  h.check('告警读面失败详情仍正常渲染（deepseek 余额字段在场）', (await detailFields(page)).providerKey === 'deepseek');
  await page.goto(`${BASE}/aiplatform/provider/account`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('告警读面失败清单仍正常渲染（5 行）', (await page.locator(ROW).count()) === 5);

  // 无告警：告警条不显示（即使详情/行内仍有低余额/标红标签）
  await gotoDetail(page, 'deepseek');
  state.emptyBalanceAlerts = true;
  await page.locator('.provider-action-refresh').click();
  await waitForMessage(page, msgs => msgs.some(m => m.includes('余额已刷新')));
  await sleep(600);
  await openTab(page, '余额提醒');
  h.check('无告警项时不显示告警条', (await page.locator('.balance-alert-bar').count()) === 0);
  await page.goto(`${BASE}/aiplatform/provider/account`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  await sleep(400);
  h.check('无告警时行内余额状态仍如实呈现（volcengine 低余额/标红）', (await cellTexts('volcengine')).status.includes('标红'));
  state.emptyBalanceAlerts = false;

  /* ================= 13. 改名清场负向：旧路径零请求＋旧路由不可达 ================= */
  h.check(
    '全程零请求旧 /aiplatform/model-providers/** 路径',
    calls.every(c => !String(c.path ?? '').startsWith('/aiplatform/model-providers')),
    JSON.stringify(calls.filter(c => String(c.path ?? '').startsWith('/aiplatform/model-providers')).map(c => c.path))
  );
  await page.goto(`${BASE}/aiplatform/model/provider`);
  await sleep(800);
  h.check('旧 /aiplatform/model/provider 不可达（无供应商账号清单渲染）', (await page.locator(ROW).count()) === 0);

  /* ================= 18. 权限码门控（#124／#145）：provider-account:write 单写码门控＋provider-account:read 读码门控 ================= */
  const BASE_READ_PERMISSIONS = ['admin:aiplatform:order:read', 'admin:aiplatform:provider-account:read'];
  const withPermissions = async (permissions, checkFn, { waitRows = true } = {}) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    const mock = await installAiplatformMocks(p, {
      order: orderFixtures,
      providerAccount: providerAccountFixtures,
      authOverride: { roleCodes: ['OPERATOR'], permissions }
    });
    await p.goto(`${BASE}/auth/login`);
    await p.getByPlaceholder('请输入用户名').fill('operator');
    await p.getByPlaceholder('请输入密码').fill('Hcy@2026');
    await p.getByRole('button', { name: /确\s*认/ }).click();
    await p.waitForURL(/\/workbench/, { timeout: 15000 });
    await p.goto(`${BASE}/aiplatform/provider/account`);
    if (waitRows) {
      await p.locator(ROW).first().waitFor({ timeout: 15000 });
      await sleep(600);
    } else {
      await sleep(800);
    }
    try {
      await checkFn(p, mock);
    } finally {
      await ctx.close();
    }
  };

  // 18a. 仅 read（无 write）：列表创建钮隐藏；详情写入口全隐藏（编辑／删除／设阈值／立即查询余额／收件邮箱输入保存清空），读动作留痕/拉取清单可见
  await withPermissions(BASE_READ_PERMISSIONS, async rPage => {
    h.check('仅 read 码：列表创建钮隐藏、详情钮可见', (await rPage.getByRole('button', { name: /创建供应商账号/ }).count()) === 0 && (await rPage.locator(`${ROW} .provider-detail-btn`).count()) === 5);
    await rPage.locator(ROW).first().locator('.provider-detail-btn').click();
    await rPage.locator(`${DETAIL_ROOT} .provider-basic-grid`).waitFor({ timeout: 15000 });
    h.check(
      '仅 read 码：详情写入口全隐藏（编辑／删除／设阈值／立即查询余额），读动作拉取清单／变更留痕可见',
      (await rPage.locator('.provider-action-edit').count()) === 0 &&
        (await rPage.locator('.provider-action-delete').count()) === 0 &&
        (await rPage.locator('.provider-action-threshold').count()) === 0 &&
        (await rPage.locator('.provider-action-refresh').count()) === 0 &&
        (await rPage.locator('.provider-action-pull').count()) === 1 &&
        (await rPage.locator('.provider-action-traces').count()) === 1
    );
    await openTab(rPage, '余额提醒');
    h.check(
      '仅 read 码：收件邮箱设置区输入与保存/清空隐藏（回显照常）',
      (await rPage.locator('.balance-settings-card').count()) === 1 &&
        (await rPage.getByPlaceholder('告警收件邮箱').count()) === 0 &&
        (await rPage.locator('.balance-settings-card').getByRole('button', { name: /保\s*存/ }).count()) === 0 &&
        (await rPage.locator('.balance-settings-card').getByRole('button', { name: /清\s*空/ }).count()) === 0 &&
        (await rPage.locator('.balance-settings-card').getByRole('button', { name: /设置留痕/ }).count()) === 1
    );
  });

  // 18b. read + provider-account:write：列表创建钮＋详情写入口／收件邮箱写口全在场
  await withPermissions([...BASE_READ_PERMISSIONS, 'admin:aiplatform:provider-account:write'], async wPage => {
    h.check('read + provider-account:write：列表创建钮在场', (await wPage.getByRole('button', { name: /创建供应商账号/ }).count()) === 1);
    await wPage.locator(ROW).first().locator('.provider-detail-btn').click();
    await wPage.locator(`${DETAIL_ROOT} .provider-basic-grid`).waitFor({ timeout: 15000 });
    h.check(
      'read + provider-account:write：详情编辑／删除／设阈值／立即查询余额／拉取清单／变更留痕全在场',
      (await wPage.locator('.provider-action-edit').count()) === 1 &&
        (await wPage.locator('.provider-action-delete').count()) === 1 &&
        (await wPage.locator('.provider-action-threshold').count()) === 1 &&
        (await wPage.locator('.provider-action-refresh').count()) === 1 &&
        (await wPage.locator('.provider-action-pull').count()) === 1 &&
        (await wPage.locator('.provider-action-traces').count()) === 1
    );
    await openTab(wPage, '余额提醒');
    h.check(
      'read + provider-account:write：收件邮箱输入/保存/清空在场',
      (await wPage.getByPlaceholder('告警收件邮箱').count()) === 1 &&
        (await wPage.locator('.balance-settings-card').getByRole('button', { name: /保\s*存/ }).count()) === 1 &&
        (await wPage.locator('.balance-settings-card').getByRole('button', { name: /清\s*空/ }).count()) === 1
    );
  });

  // 18c. 无 read 码（即使带 write 码）：列表与详情均 403 无权提示、零读口请求
  await withPermissions(
    ['admin:aiplatform:order:read', 'admin:aiplatform:provider-account:write'],
    async (nrPage, nrMock) => {
      h.check(
        '缺 read 码：列表 403 无权提示（含缺码说明）且零列表请求',
        (await nrPage.locator('.provider-list-denied').count()) === 1 &&
          ((await nrPage.locator('.provider-list-denied').innerText()) ?? '').includes('admin:aiplatform:provider-account:read') &&
          nrMock.calls.every(c => c.path !== '/aiplatform/provider-accounts')
      );
      const readPathsBefore = nrMock.calls.length;
      await nrPage.goto(`${BASE}/aiplatform/provider/account/deepseek`);
      await nrPage.locator(`${DETAIL_ROOT} .provider-detail-denied`).waitFor({ timeout: 15000 });
      await sleep(500);
      const afterCalls = nrMock.calls.slice(readPathsBefore);
      h.check(
        '缺 read 码：详情 403 无权提示且零单行读／告警请求',
        ((await nrPage.locator(`${DETAIL_ROOT} .provider-detail-denied`).innerText()) ?? '').includes('admin:aiplatform:provider-account:read') &&
          afterCalls.every(c => !c.path.startsWith('/aiplatform/provider-accounts'))
      );
    },
    { waitRows: false }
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
    h.summary('aiplatform-provider-account E2E');
  });
