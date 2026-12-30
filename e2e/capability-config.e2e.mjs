/**
 * AI 平台能力配置域 E2E（#125 验收，BFF #149 镜像 aiplatform #708）——headless Chrome
 * + page.route 全量 mock（fixtures 派生自 admin :8081 `/v3/api-docs`，见
 * support/capability-config-fixtures.mjs）。
 *
 * 覆盖验收：
 * - 菜单叶 350「能力配置」可达（路由键 aiplatform_capability_config、路径
 *   /aiplatform/capability/config）；无 capability-config:read 时 403 无权回退且零请求
 * - 进入页面读能力清单渲染两能力卡片（标题直读 displayName）；候选表 priority 升序、首位
 *   「首选」tag、停用行如实、掩码 key 与空写者占位、无 apiKey 明文；per-card 刷新队列读 GET candidates
 * - 新增候选（缺省追加队尾且启用；显式 priority 插位＋enabled off）
 * - 编辑候选（换账号键／启停／优先级移动；留空保持现值）；删除确认后整队列替换（可删空＋空态）
 * - 编排留痕抽屉：时间倒序、按变化项过滤（优先级／账号键／启停各自独立）、新增/删除标签；
 *   留痕已载则写后自动回读，未载则写不触碰 traces 读口
 * - 错误透传 PRJ_034/071/095/096/097/098/099 原文 toast、表单失败留窗可重试
 * - 三写钮按 create／update／delete 分别门控；读面与留痕无 apiKey 明文
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/capability-config.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as providerAccountFixtures from './support/provider-account-fixtures.mjs';
import * as capabilityConfigFixtures from './support/capability-config-fixtures.mjs';

const BASE = 'http://localhost:3001';
const PAGE_URL = `${BASE}/aiplatform/capability/config`;
const ROW = '.n-data-table-tbody .n-data-table-tr';
const CREATE_PROVIDER_PLACEHOLDER = '必填，供应商账号键，如 deepseek（先建供应商账号行）';
const CREATE_PRIORITY_PLACEHOLDER = '留空＝追加队尾';

const h = createHarness();
let browser = null;

function card(page, key) {
  return page.locator(`.capability-card[data-capability-key="${key}"]`);
}
function cardRows(page, key) {
  return page.locator(`.capability-card[data-capability-key="${key}"] ${ROW}`);
}
function rowByPriority(page, key, priority) {
  return cardRows(page, key).filter({
    has: page.locator('.capability-priority-value', { hasText: new RegExp(`^${priority}$`) })
  });
}
async function priorityValues(page, key) {
  const texts = await card(page, key).locator('.capability-priority-value').allTextContents();
  return texts.map(t => t.trim());
}
async function providerKeys(page, key) {
  const rows = cardRows(page, key);
  const count = await rows.count();
  const keys = [];
  for (let i = 0; i < count; i += 1) {
    keys.push(((await rows.nth(i).locator('td').nth(1).textContent()) ?? '').trim());
  }
  return keys;
}
function capabilityCalls(calls, suffix = '') {
  return calls.filter(c => String(c.path ?? '').startsWith('/aiplatform/capability-configs') && c.path.endsWith(suffix));
}
function writeCalls(calls, method, suffix = '') {
  return calls.filter(c => c.method === method && String(c.path ?? '').startsWith('/aiplatform/capability-configs') && c.path.endsWith(suffix));
}

async function main() {
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-capability-config E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, {
    order: orderFixtures,
    providerAccount: providerAccountFixtures,
    capabilityConfig: capabilityConfigFixtures
  });

  /* ================= 1. 登录 → 侧栏「能力配置」菜单（叶 350）→ 直达页面读能力清单 ================= */
  await page.goto(`${BASE}/auth/login`);
  await page.getByPlaceholder('请输入用户名').fill('admin');
  await page.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await page.getByRole('button', { name: /确\s*认/ }).click();
  await page.waitForURL(/\/workbench/, { timeout: 15000 });
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
  // #134 登录默认落 /workbench（AI 平台目录非当前路径默认折叠）——展开后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  const menuTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「能力配置」叶子（叶 350）', menuTexts.some(t => t.includes('能力配置')));

  await page.goto(PAGE_URL);
  await page.locator('.capability-card').first().waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/capability/config 且页面可达', page.url().includes('/aiplatform/capability/config'));

  const listCall = calls.find(c => c.method === 'GET' && c.path === '/aiplatform/capability-configs');
  h.check('进入页面读能力清单 GET /capability-configs（无分页参数）', Boolean(listCall) && (listCall?.query === '' || listCall?.query === null), listCall?.query);
  h.check('渲染两能力卡片', (await page.locator('.capability-card').count()) === 2, `实际 ${await page.locator('.capability-card').count()}`);
  h.check('web_search 卡片标题直读 displayName（联网搜索）＋能力键', (await card(page, 'web_search').locator('.n-card-header__main').innerText()).includes('联网搜索') && (await card(page, 'web_search').locator('.capability-key').innerText()).trim() === 'web_search');
  h.check('web_fetch 卡片标题直读 displayName（网页抓取）＋能力键', (await card(page, 'web_fetch').locator('.n-card-header__main').innerText()).includes('网页抓取') && (await card(page, 'web_fetch').locator('.capability-key').innerText()).trim() === 'web_fetch');
  h.check('无分页器渲染', (await page.locator('.n-pagination').count()) === 0);

  // web_search 3 候选：priority 升序、首位首选、停用行如实、掩码 key / 空写者占位
  h.check('web_search 3 候选直灌（priority 升序）', (await cardRows(page, 'web_search').count()) === 3 && JSON.stringify(await priorityValues(page, 'web_search')) === JSON.stringify(['1', '2', '3']), JSON.stringify(await priorityValues(page, 'web_search')));
  h.check('priority=1 标「首选」且仅一处', (await rowByPriority(page, 'web_search', 1).locator('.n-tag', { hasText: '首选' }).count()) === 1 && (await card(page, 'web_search').locator('.n-tag', { hasText: '首选' }).count()) === 1);
  const wsP1 = rowByPriority(page, 'web_search', 1);
  const wsP1Text = (await wsP1.innerText()) ?? '';
  h.check('首位 deepseek：账号键／归一供应商／接入地址／掩码 key 渲染', wsP1Text.includes('deepseek') && wsP1Text.includes('https://api.deepseek.com/v1') && wsP1Text.includes('****cd34'), wsP1Text);
  h.check('首位种子行写者占位（-）', (await wsP1.locator('td').nth(6).innerText()).trim() === '-');
  h.check('首位更新时间格式化', wsP1Text.includes('2026-09-01 09:00:00'));
  h.check('providerKey / vendor / apiKeyMasked 走 mono', String(await wsP1.locator('td').nth(1).locator('span').first().getAttribute('class')).includes('font-mono') && String(await wsP1.locator('td').nth(2).locator('span').first().getAttribute('class')).includes('font-mono') && String(await wsP1.locator('td').nth(4).locator('span').first().getAttribute('class')).includes('font-mono'));
  const wsP2Text = (await rowByPriority(page, 'web_search', 2).innerText()) ?? '';
  h.check('次位 volcengine：启用＋陈运营写者＋掩码 ****ab12', wsP2Text.includes('volcengine') && wsP2Text.includes('陈运营') && wsP2Text.includes('****ab12') && (await rowByPriority(page, 'web_search', 2).locator('.n-tag', { hasText: '启用' }).count()) === 1, wsP2Text);
  const wsP3 = rowByPriority(page, 'web_search', 3);
  const wsP3Text = (await wsP3.innerText()) ?? '';
  h.check('moonshot 停用行如实显示＋掩码 null 占位「—」', (await wsP3.locator('.n-tag', { hasText: '停用' }).count()) === 1 && wsP3Text.includes('—') && wsP3Text.includes('林运维'), wsP3Text);
  h.check('web_search 无「首选」误标第二行', (await rowByPriority(page, 'web_search', 2).locator('.n-tag', { hasText: '首选' }).count()) === 0);

  // web_fetch 1 候选：vendor=deepseek ≠ providerKey=deepseek-2 归一供应商靶
  const wfP1Text = (await rowByPriority(page, 'web_fetch', 1).innerText()) ?? '';
  h.check('web_fetch 1 候选（deepseek-2）；vendor 列显 deepseek（≠providerKey）', (await cardRows(page, 'web_fetch').count()) === 1 && wfP1Text.includes('deepseek-2') && ((await rowByPriority(page, 'web_fetch', 1).locator('td').nth(2).innerText()) ?? '').trim() === 'deepseek', wfP1Text);
  h.check('web_fetch 掩码 key ****7788', wfP1Text.includes('****7788'));

  // 明文铁律：fixtures 候选无 apiKey 字段、页面文本无明文样值
  const allCandidates = capabilityConfigFixtures.CAPABILITY_CONFIGS.flatMap(c => c.candidates);
  h.check('铁律：候选读面形状只有 apiKeyMasked，无 apiKey 字段', allCandidates.every(c => 'apiKeyMasked' in c && !('apiKey' in c)));
  const bodyText = await page.locator('body').innerText();
  h.check('铁律：清单读面无 apiKey 明文样值', !/sk-[A-Za-z0-9]/.test(bodyText));
  h.check('页面加载未提前拉取留痕（三读共用 read，按需）', capabilityCalls(calls, '/traces').length === 0);

  /* ================= 2. 编排留痕抽屉（初始种子）：时间倒序＋按变化项过滤 ================= */
  await card(page, 'web_search').locator('.capability-traces').click();
  const drawer = page.locator('.n-drawer');
  await drawer.locator('.n-timeline-item').first().waitFor({ timeout: 10000 });
  h.check('留痕走 GET /capability-configs/web_search/traces', capabilityCalls(calls, '/capability-configs/web_search/traces').length === 1);
  h.check('抽屉标题「编排留痕」＋能力抬头', (await drawer.innerText()).includes('编排留痕') && (await drawer.locator('.capability-traces-capability').innerText()).includes('联网搜索'));
  let timeline = drawer.locator('.n-timeline-item');
  h.check('web_search 初始 4 痕（时间倒序）', (await timeline.count()) === 4, `实际 ${await timeline.count()} 痕`);
  const trace0 = (await timeline.nth(0).innerText()) ?? '';
  h.check('最近痕＝启用翻（只显启停 启用→停用；不显优先级/账号键）', trace0.includes('启停') && trace0.includes('启用') && trace0.includes('停用') && !trace0.includes('优先级') && !trace0.includes('账号键') && trace0.includes('林运维') && trace0.includes('2026-10-25 16:30:00'), trace0);
  const trace1 = (await timeline.nth(1).innerText()) ?? '';
  h.check('次痕＝移动（只显优先级 3→2；不显账号键/启停）', trace1.includes('优先级') && trace1.includes('3') && trace1.includes('2') && !trace1.includes('账号键') && !trace1.includes('启停') && trace1.includes('陈运营') && trace1.includes('2026-10-20 10:00:00'), trace1);
  const trace2 = (await timeline.nth(2).innerText()) ?? '';
  h.check('第三痕＝换账号键（只显账号键 moonshot→deepseek；不显优先级/启停）', trace2.includes('账号键') && trace2.includes('moonshot') && trace2.includes('deepseek') && !trace2.includes('优先级') && !trace2.includes('启停'), trace2);
  const trace3 = (await timeline.nth(3).innerText()) ?? '';
  h.check('最旧痕＝新增痕（old 三件全 null「—」＋新值）', trace3.includes('新增') && trace3.includes('—') && trace3.includes('deepseek') && trace3.includes('启用') && trace3.includes('种子脚本') && trace3.includes('2026-09-01 09:00:00'), trace3);
  h.check('铁律：留痕读面无 apiKey 明文样值', !/sk-[A-Za-z0-9]/.test((await drawer.innerText()) ?? ''));
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 3. 新增候选：错误透传＋失败留窗重试＋缺省追加队尾＋回执整队列 ================= */
  await card(page, 'web_search').locator('.capability-create').click();
  const modal = page.locator('.n-modal');
  await modal.getByText('新增候选').first().waitFor({ timeout: 5000 });
  h.check('增表单空确认禁用', await modal.getByRole('button', { name: /确认新增/ }).isDisabled());
  h.check('增表单缺省＝追加队尾随注＋启停缺省开', (await modal.getByText('留空＝追加队尾').count()) > 0 && String(await modal.locator('.n-switch').getAttribute('class')).includes('n-switch--active'));
  await modal.getByPlaceholder(CREATE_PROVIDER_PLACEHOLDER).fill('deepseek-2');

  // 3a. 注入缺操作者头 400 PRJ_034 → 透传 toast＋留窗可重试
  state.failNextCapabilityError = 'PRJ_034';
  await modal.getByRole('button', { name: /确认新增/ }).click();
  const err034 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_034')));
  h.check('创建 400 PRJ_034 透传 toast＋留窗', Boolean(err034) && (await modal.isVisible()), JSON.stringify(err034));
  h.check('失败后表单值保留可重试（deepseek-2）', (await modal.getByPlaceholder(CREATE_PROVIDER_PLACEHOLDER).inputValue()) === 'deepseek-2');

  // 3b. 注入缺 providerKey 400 PRJ_096 → 透传 toast＋留窗
  state.failNextCapabilityError = 'PRJ_096';
  await modal.getByRole('button', { name: /确认新增/ }).click();
  const err096 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_096')));
  h.check('创建 400 PRJ_096 透传 toast＋留窗', Boolean(err096) && (await modal.isVisible()), JSON.stringify(err096));

  // 3c. 自然守卫 PRJ_071（供应商账号不存在）→ 透传 toast＋留窗
  await modal.getByPlaceholder(CREATE_PROVIDER_PLACEHOLDER).fill('no-such-account');
  await modal.getByRole('button', { name: /确认新增/ }).click();
  const err071 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_071')));
  h.check('创建 400 PRJ_071 存在性拒透传 toast＋留窗', Boolean(err071) && (await modal.isVisible()), JSON.stringify(err071));

  // 3d. 自然守卫 PRJ_099（同账号重复）→ 透传 toast＋留窗
  await modal.getByPlaceholder(CREATE_PROVIDER_PLACEHOLDER).fill('deepseek');
  await modal.getByRole('button', { name: /确认新增/ }).click();
  const err099 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_099')));
  h.check('创建 409 PRJ_099 重复拒透传 toast＋留窗', Boolean(err099) && (await modal.isVisible()), JSON.stringify(err099));

  // 3e. 正常创建：priority 留空＝追加队尾、enabled 缺省 true → 回执整队列直接替换
  await modal.getByPlaceholder(CREATE_PROVIDER_PLACEHOLDER).fill('deepseek-2');
  const tracesBeforeCreate = capabilityCalls(calls, '/traces').length;
  await modal.getByRole('button', { name: /确认新增/ }).click();
  const createdToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('候选已新增')));
  h.check('创建成功 toast', Boolean(createdToast));
  const createCall = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/capability-configs/web_search/candidates').at(-1);
  const createBody = createCall?.body ? JSON.parse(createCall.body) : null;
  h.check(
    '创建 POST body：providerKey＋priority null（追加队尾）＋enabled true，不含 apiKey',
    createBody?.providerKey === 'deepseek-2' &&
      createBody?.priority === null &&
      createBody?.enabled === true &&
      JSON.stringify(Object.keys(createBody).sort()) === JSON.stringify(['enabled', 'priority', 'providerKey']),
    createCall?.body
  );
  await sleep(600);
  h.check('回执整队列替换：web_search 4 行、priority 升序', (await cardRows(page, 'web_search').count()) === 4 && JSON.stringify(await priorityValues(page, 'web_search')) === JSON.stringify(['1', '2', '3', '4']), JSON.stringify(await priorityValues(page, 'web_search')));
  h.check('回执后队列顺序与页面一致（deepseek→volcengine→moonshot→deepseek-2）', JSON.stringify(await providerKeys(page, 'web_search')) === JSON.stringify(['deepseek', 'volcengine', 'moonshot', 'deepseek-2']), JSON.stringify(await providerKeys(page, 'web_search')));
  const wsP4 = rowByPriority(page, 'web_search', 4);
  const wsP4Text = (await wsP4.innerText()) ?? '';
  h.check('新候选落队尾：vendor=deepseek（归一）＋写者 E2E Mock＋启用', wsP4Text.includes('deepseek-2') && ((await wsP4.locator('td').nth(2).innerText()) ?? '').trim() === 'deepseek' && wsP4Text.includes('E2E Mock') && (await wsP4.locator('.n-tag', { hasText: '启用' }).count()) === 1, wsP4Text);
  h.check('回执后首选仍仅首位', (await rowByPriority(page, 'web_search', 1).locator('.n-tag', { hasText: '首选' }).count()) === 1 && (await rowByPriority(page, 'web_search', 4).locator('.n-tag', { hasText: '首选' }).count()) === 0);
  await sleep(600);
  h.check('留痕已载则写后自动回读（web_search traces 请求 +1）', capabilityCalls(calls, '/capability-configs/web_search/traces').length > tracesBeforeCreate, `before=${tracesBeforeCreate} after=${capabilityCalls(calls, '/capability-configs/web_search/traces').length}`);
  h.check('web_fetch 留痕未载：写 web_search 不触碰其 traces 读口', capabilityCalls(calls, '/capability-configs/web_fetch/traces').length === 0);

  // 3f. 创建-显式插位＋enabled off（web_fetch）：priority 1 插队首、enabled false
  await card(page, 'web_fetch').locator('.capability-create').click();
  await modal.getByText('新增候选').first().waitFor({ timeout: 5000 });
  await modal.getByPlaceholder(CREATE_PROVIDER_PLACEHOLDER).fill('volcengine');
  await modal.getByPlaceholder(CREATE_PRIORITY_PLACEHOLDER).fill('1');
  await modal.locator('.n-switch').click();
  await modal.getByRole('button', { name: /确认新增/ }).click();
  const createdToast2 = await waitForMessage(page, msgs => msgs.some(m => m.includes('候选已新增')));
  h.check('web_fetch 创建成功 toast', Boolean(createdToast2));
  const createCall2 = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/capability-configs/web_fetch/candidates').at(-1);
  const createBody2 = createCall2?.body ? JSON.parse(createCall2.body) : null;
  h.check('显式插位 POST body：priority 1＋enabled false', createBody2?.providerKey === 'volcengine' && createBody2?.priority === 1 && createBody2?.enabled === false, createCall2?.body);
  await sleep(600);
  h.check('插位回执顺序：volcengine p1 首选/停用 → deepseek-2 p2', JSON.stringify(await providerKeys(page, 'web_fetch')) === JSON.stringify(['volcengine', 'deepseek-2']) && JSON.stringify(await priorityValues(page, 'web_fetch')) === JSON.stringify(['1', '2']));
  const wfP1 = rowByPriority(page, 'web_fetch', 1);
  h.check('插位首位标首选＋停用行如实', (await wfP1.locator('.n-tag', { hasText: '首选' }).count()) === 1 && (await wfP1.locator('.n-tag', { hasText: '停用' }).count()) === 1);
  h.check('web_fetch 写成功后仍未拉取留痕（未载不读）', capabilityCalls(calls, '/capability-configs/web_fetch/traces').length === 0);

  /* ================= 4. 编辑候选：启停／移动优先级／换账号键（留空保持现值）＋错误透传 ================= */
  // 4a. 启停翻转：providerKey/priority 留空保持，enabled 显式 false
  await rowByPriority(page, 'web_search', 2).locator('.capability-edit').click();
  await modal.getByText('编辑候选').first().waitFor({ timeout: 5000 });
  h.check('编辑表单 providerKey 留空保持（placeholder 显现值 volcengine）', (await modal.getByPlaceholder(/留空＝保持当前账号键（volcengine）/).inputValue()) === '');
  h.check('编辑表单 priority 留空保持（placeholder 显当前队列序 2）', (await modal.getByPlaceholder(/留空＝保持当前队列序（2）/).inputValue()) === '');
  h.check('编辑表单启停预填现值（启用）', String(await modal.locator('.n-switch').getAttribute('class')).includes('n-switch--active'));
  await modal.locator('.n-switch').click();
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const updatedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('候选已保存')));
  h.check('编辑启停成功 toast', Boolean(updatedToast));
  const updateCall1 = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/capability-configs/web_search/candidates/2').at(-1);
  const updateBody1 = updateCall1?.body ? JSON.parse(updateCall1.body) : null;
  h.check('启停 PUT body：providerKey null（保持）＋enabled false＋priority null（保持）', updateBody1?.providerKey === null && updateBody1?.enabled === false && updateBody1?.priority === null, updateCall1?.body);
  await sleep(600);
  h.check('启停回执整队列替换：p2 行显停用，队列序不变', (await rowByPriority(page, 'web_search', 2).locator('.n-tag', { hasText: '停用' }).count()) === 1 && JSON.stringify(await providerKeys(page, 'web_search')) === JSON.stringify(['deepseek', 'volcengine', 'moonshot', 'deepseek-2']));

  // 4b. 优先级移动：p3 moonshot → 显式 1（区间顺移）
  await rowByPriority(page, 'web_search', 3).locator('.capability-edit').click();
  await modal.getByText('编辑候选').first().waitFor({ timeout: 5000 });
  await modal.getByPlaceholder(/留空＝保持当前队列序（3）/).fill('1');
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const movedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('候选已保存')));
  h.check('移动优先级成功 toast', Boolean(movedToast));
  const updateCall2 = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/capability-configs/web_search/candidates/3').at(-1);
  const updateBody2 = updateCall2?.body ? JSON.parse(updateCall2.body) : null;
  h.check('移动 PUT body：providerKey null＋enabled false（现值保持）＋priority 1', updateBody2?.providerKey === null && updateBody2?.enabled === false && updateBody2?.priority === 1, updateCall2?.body);
  await sleep(600);
  h.check('移动回执顺序（moonshot p1 首选 → deepseek p2 → volcengine p3 → deepseek-2 p4）', JSON.stringify(await providerKeys(page, 'web_search')) === JSON.stringify(['moonshot', 'deepseek', 'volcengine', 'deepseek-2']), JSON.stringify(await providerKeys(page, 'web_search')));
  h.check('移动后新首位标首选', (await rowByPriority(page, 'web_search', 1).locator('.n-tag', { hasText: '首选' }).count()) === 1 && ((await rowByPriority(page, 'web_search', 1).locator('td').nth(1).innerText()) ?? '').trim() === 'moonshot');

  // 4c. 自然守卫 PRJ_098（移动越界）→ 透传 toast＋留窗可重试
  await rowByPriority(page, 'web_search', 2).locator('.capability-edit').click();
  await modal.getByText('编辑候选').first().waitFor({ timeout: 5000 });
  await modal.getByPlaceholder(/留空＝保持当前队列序（2）/).fill('99');
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const err098 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_098')));
  h.check('编辑移动越界 400 PRJ_098 透传 toast＋留窗', Boolean(err098) && (await modal.isVisible()), JSON.stringify(err098));
  await modal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  // 4d. 换账号键：自然 PRJ_071（不存在）→ 留窗重试 → moonshot 成功（vendor/baseUrl/掩码随账号快照）
  await rowByPriority(page, 'web_fetch', 2).locator('.capability-edit').click();
  await modal.getByText('编辑候选').first().waitFor({ timeout: 5000 });
  await modal.getByPlaceholder(/留空＝保持当前账号键（deepseek-2）/).fill('no-such-account');
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const editErr071 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_071')));
  h.check('编辑换账号不存在 400 PRJ_071 透传 toast＋留窗', Boolean(editErr071) && (await modal.isVisible()), JSON.stringify(editErr071));
  await modal.getByPlaceholder(/留空＝保持当前账号键（deepseek-2）/).fill('moonshot');
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const changedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('候选已保存')));
  h.check('换账号键成功 toast', Boolean(changedToast));
  const updateCall3 = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/capability-configs/web_fetch/candidates/2').at(-1);
  const updateBody3 = updateCall3?.body ? JSON.parse(updateCall3.body) : null;
  h.check('换账号 PUT body：providerKey moonshot＋enabled true＋priority null', updateBody3?.providerKey === 'moonshot' && updateBody3?.enabled === true && updateBody3?.priority === null, updateCall3?.body);
  await sleep(600);
  const wfP2Text = (await rowByPriority(page, 'web_fetch', 2).innerText()) ?? '';
  h.check('换账号回执刷新行：moonshot 的 vendor/baseUrl/掩码（— 未配置）', wfP2Text.includes('moonshot') && wfP2Text.includes('https://api.moonshot.cn/v1') && ((await rowByPriority(page, 'web_fetch', 2).locator('td').nth(4).innerText()) ?? '').trim() === '—', wfP2Text);

  // 4e. 自然守卫 PRJ_099（改账号撞同队列已有账号）→ 透传 toast＋留窗
  await rowByPriority(page, 'web_search', 2).locator('.capability-edit').click();
  await modal.getByText('编辑候选').first().waitFor({ timeout: 5000 });
  await modal.getByPlaceholder(/留空＝保持当前账号键（deepseek）/).fill('volcengine');
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const editErr099 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_099')));
  h.check('编辑撞同队列账号 409 PRJ_099 透传 toast＋留窗', Boolean(editErr099) && (await modal.isVisible()), JSON.stringify(editErr099));
  await modal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  // 4f. 注入 404 PRJ_095 → 透传 toast＋留窗；重试（同值幂等）成功
  await rowByPriority(page, 'web_search', 4).locator('.capability-edit').click();
  await modal.getByText('编辑候选').first().waitFor({ timeout: 5000 });
  state.failNextCapabilityError = 'PRJ_095';
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const err095 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_095')));
  h.check('编辑 404 PRJ_095 透传 toast＋留窗', Boolean(err095) && (await modal.isVisible()), JSON.stringify(err095));
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const retryToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('候选已保存')));
  h.check('失败后重试成功（同值幂等）', Boolean(retryToast));
  await sleep(600);

  /* ================= 5. 留痕追加＋时间倒序＋写后回读内容 ================= */
  await card(page, 'web_search').locator('.capability-traces').click();
  await drawer.locator('.n-timeline-item').first().waitFor({ timeout: 10000 });
  await sleep(500);
  timeline = drawer.locator('.n-timeline-item');
  h.check('web_search 留痕追加至 7 痕（4 种子＋增＋启停＋移动）', (await timeline.count()) === 7, `实际 ${await timeline.count()} 痕`);
  const newTrace0 = (await timeline.nth(0).innerText()) ?? '';
  h.check('最新痕＝移动 moonshot 3→1（E2E Mock；仅优先级变化）', newTrace0.includes('优先级') && newTrace0.includes('3') && newTrace0.includes('1') && newTrace0.includes('E2E Mock') && newTrace0.includes('2026-11-03 13:00:00') && !newTrace0.includes('账号键') && !newTrace0.includes('启停'), newTrace0);
  const addTrace = timeline.filter({ hasText: '新增' }).first();
  const addTraceText = (await addTrace.innerText()) ?? '';
  h.check('新增痕（deepseek-2 p4）标签＋旧值「—」＋新值', addTraceText.includes('deepseek-2') && addTraceText.includes('优先级') && addTraceText.includes('账号键') && addTraceText.includes('启停') && addTraceText.includes('—') && addTraceText.includes('启用') && addTraceText.includes('E2E Mock'), addTraceText);
  // 次新痕＝停用翻（仅启停变化——按变化项过滤不渲染账号键文本）
  const disableTraceText = (await timeline.nth(1).innerText()) ?? '';
  h.check('启停翻痕（volcengine 启用→停用；仅启停变化）', disableTraceText.includes('启停') && disableTraceText.includes('启用') && disableTraceText.includes('停用') && disableTraceText.includes('E2E Mock') && !disableTraceText.includes('优先级') && !disableTraceText.includes('账号键'), disableTraceText);
  h.check('铁律：追加留痕无 apiKey 明文样值', !/sk-[A-Za-z0-9]/.test((await drawer.innerText()) ?? ''));
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 6. 删除候选：确认后整队列替换、允许删空＋空态、PRJ_097 透传 ================= */
  // 6a. 注入 404 PRJ_097（队列序无候选）→ 透传 toast＋行留列
  await rowByPriority(page, 'web_fetch', 1).locator('.capability-delete').click();
  const dialog = page.locator('.n-dialog');
  await dialog.getByText('删除候选').waitFor({ timeout: 5000 });
  h.check('删除确认框：能力名＋账号键＋优先级', (await dialog.innerText()).includes('网页抓取') && (await dialog.innerText()).includes('volcengine') && (await dialog.innerText()).includes('优先级 1'));
  state.failNextCapabilityError = 'PRJ_097';
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const err097 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_097')));
  h.check('删除 404 PRJ_097 透传 toast', Boolean(err097), JSON.stringify(err097));
  await sleep(500);
  h.check('被拒后候选留列（web_fetch 仍 2 行）', (await cardRows(page, 'web_fetch').count()) === 2);

  // 6b. 删除首位 volcengine → 回执整队列（moonshot 顺移 p1）
  const deleteCallsBefore = writeCalls(calls, 'DELETE', '/capability-configs/web_fetch/candidates/1').length;
  await rowByPriority(page, 'web_fetch', 1).locator('.capability-delete').click();
  await dialog.getByText('删除候选').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const deletedToast1 = await waitForMessage(page, msgs => msgs.some(m => m.includes('候选已删除')));
  h.check('删除成功 toast＋DELETE 挂 priority 路径段', Boolean(deletedToast1) && writeCalls(calls, 'DELETE', '/capability-configs/web_fetch/candidates/1').length > deleteCallsBefore);
  await sleep(600);
  h.check('删后回执整队列：moonshot 顺移 p1 且标首选', (await cardRows(page, 'web_fetch').count()) === 1 && JSON.stringify(await providerKeys(page, 'web_fetch')) === JSON.stringify(['moonshot']) && (await rowByPriority(page, 'web_fetch', 1).locator('.n-tag', { hasText: '首选' }).count()) === 1);

  // 6c. 删除最后一个候选（允许删空）→ 空态
  await rowByPriority(page, 'web_fetch', 1).locator('.capability-delete').click();
  await dialog.getByText('删除候选').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const deletedToast2 = await waitForMessage(page, msgs => msgs.some(m => m.includes('候选已删除')));
  h.check('删除最后一个候选成功 toast', Boolean(deletedToast2));
  await sleep(600);
  h.check('允许删空：web_fetch 0 行＋空态文案', (await cardRows(page, 'web_fetch').count()) === 0 && (await card(page, 'web_fetch').locator('.capability-empty').count()) === 1 && (await card(page, 'web_fetch').locator('.capability-empty').innerText()).includes('暂无候选'));
  h.check('空队列仍保留新增/留痕/刷新入口', (await card(page, 'web_fetch').locator('.capability-create').count()) === 1 && (await card(page, 'web_fetch').locator('.capability-traces').count()) === 1 && (await card(page, 'web_fetch').locator('.capability-refresh').count()) === 1);

  // 6d. web_fetch 留痕在首次打开前未被写口触碰；打开后见新增/换账号/删除痕（时间倒序）
  h.check('web_fetch 写后未载留痕：全程零 traces 请求', capabilityCalls(calls, '/capability-configs/web_fetch/traces').length === 0);
  await card(page, 'web_fetch').locator('.capability-traces').click();
  await drawer.locator('.n-timeline-item').first().waitFor({ timeout: 10000 });
  await sleep(400);
  h.check('web_fetch 首次打开留痕走 GET traces', capabilityCalls(calls, '/capability-configs/web_fetch/traces').length === 1);
  timeline = drawer.locator('.n-timeline-item');
  h.check('web_fetch 留痕 5 痕（种子 1＋增＋换账号＋删×2）', (await timeline.count()) === 5, `实际 ${await timeline.count()} 痕`);
  const wfNewest = (await timeline.first().innerText()) ?? '';
  h.check('最新痕＝删除 moonshot（删除标签＋旧值）', wfNewest.includes('删除') && wfNewest.includes('moonshot') && wfNewest.includes('账号键') && wfNewest.includes('E2E Mock') && wfNewest.includes('2026-11-03 13:00:00'), wfNewest);
  const wfDeleteVolc = timeline.filter({ hasText: 'volcengine' }).first();
  h.check('删除痕（volcengine）标注删除标签', (await wfDeleteVolc.getByText('删除', { exact: true }).count()) > 0);
  const wfSwitch = timeline.filter({ hasText: 'deepseek-2' }).filter({ hasText: 'moonshot' }).first();
  h.check('换账号痕（deepseek-2→moonshot）', (await wfSwitch.innerText()).includes('账号键') && ((await wfSwitch.innerText()) ?? '').includes('deepseek-2') && ((await wfSwitch.innerText()) ?? '').includes('moonshot'));
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 7. 队列刷新读（GET /{capabilityKey}/candidates）＋注入错误保留旧队列 ================= */
  await card(page, 'web_search').locator('.capability-refresh').click();
  const refreshToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('队列已刷新')));
  h.check(
    '刷新队列成功 toast＋走 GET /web_search/candidates',
    Boolean(refreshToast) &&
      calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/capability-configs/web_search/candidates').length === 1
  );
  await sleep(500);
  h.check('刷新回执整队列替换（4 行顺序不变）', JSON.stringify(await providerKeys(page, 'web_search')) === JSON.stringify(['moonshot', 'deepseek', 'volcengine', 'deepseek-2']));

  state.failNextCapabilityError = 'PRJ_095';
  await card(page, 'web_search').locator('.capability-refresh').click();
  const refreshErr = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_095')));
  h.check('刷新读面 404 PRJ_095 透传 toast＋旧队列保留', Boolean(refreshErr) && (await cardRows(page, 'web_search').count()) === 4, JSON.stringify(refreshErr));

  /* ================= 8. 权限码门控：无 read 回退零请求；三写码各自门控 ================= */
  const BASE_READ_PERMISSIONS = ['admin:aiplatform:order:read', 'admin:aiplatform:capability-config:read'];
  const withPermissions = async (permissions, checkFn) => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    const mock = await installAiplatformMocks(p, {
      order: orderFixtures,
      providerAccount: providerAccountFixtures,
      capabilityConfig: capabilityConfigFixtures,
      authOverride: { roleCodes: ['OPERATOR'], permissions }
    });
    await p.goto(`${BASE}/auth/login`);
    await p.getByPlaceholder('请输入用户名').fill('operator');
    await p.getByPlaceholder('请输入密码').fill('Hcy@2026');
    await p.getByRole('button', { name: /确\s*认/ }).click();
    await p.waitForURL(/\/workbench/, { timeout: 15000 });
    await p.goto(PAGE_URL);
    await sleep(800);
    try {
      await checkFn(p, mock);
    } finally {
      await ctx.close();
    }
  };

  // 8a. 无 read（即使带三写码）：403 回退且零 capability-configs 请求
  await withPermissions(
    ['admin:aiplatform:order:read', 'admin:aiplatform:capability-config:create', 'admin:aiplatform:capability-config:update', 'admin:aiplatform:capability-config:delete'],
    async (p, mock) => {
      await p.getByText(/admin:aiplatform:capability-config:read/).waitFor({ timeout: 10000 });
      h.check('无 capability-config:read 码：呈现 403 无权限回退', (await p.locator('.capability-card').count()) === 0 && (await p.locator('.n-result').count()) > 0);
      h.check('无 read 码：零 capability-configs 请求', mock.calls.filter(c => c.path.startsWith('/aiplatform/capability-configs')).length === 0, JSON.stringify(mock.calls.filter(c => c.path.startsWith('/aiplatform/capability-configs')).map(c => c.path)));
    }
  );

  // 8b. 仅 read：无三写钮；读入口（留痕/刷新）在场
  await withPermissions(BASE_READ_PERMISSIONS, async (p, mock) => {
    await p.locator('.capability-card').first().waitFor({ timeout: 15000 });
    h.check('仅 read 码：三写钮全隐藏', (await p.locator('.capability-create').count()) === 0 && (await p.locator('.capability-edit').count()) === 0 && (await p.locator('.capability-delete').count()) === 0);
    h.check('仅 read 码：读入口（留痕/刷新）在场', (await p.locator('.capability-traces').count()) === 2 && (await p.locator('.capability-refresh').count()) === 2);
    await p.locator('.capability-card[data-capability-key="web_search"] .capability-traces').click();
    await p.locator('.n-drawer .n-timeline-item').first().waitFor({ timeout: 10000 });
    h.check('仅 read 码：留痕读口可读（三读共用 read）', mock.calls.some(c => c.path === '/aiplatform/capability-configs/web_search/traces'));
    h.check('仅 read 码：仍零写请求', mock.calls.filter(c => ['POST', 'PUT', 'DELETE'].includes(c.method) && c.path.startsWith('/aiplatform/capability-configs')).length === 0);
  });

  // 8c. read + create：仅新增钮在场
  await withPermissions([...BASE_READ_PERMISSIONS, 'admin:aiplatform:capability-config:create'], async p => {
    await p.locator('.capability-card').first().waitFor({ timeout: 15000 });
    h.check('仅 create 写码：新增钮在场（2 卡片）、编辑/删除隐藏', (await p.locator('.capability-create').count()) === 2 && (await p.locator('.capability-edit').count()) === 0 && (await p.locator('.capability-delete').count()) === 0);
  });

  // 8d. read + update：仅编辑钮在场
  await withPermissions([...BASE_READ_PERMISSIONS, 'admin:aiplatform:capability-config:update'], async p => {
    await p.locator('.capability-card').first().waitFor({ timeout: 15000 });
    h.check('仅 update 写码：编辑钮在场、新增/删除隐藏', (await p.locator('.capability-edit').count()) === 4 && (await p.locator('.capability-create').count()) === 0 && (await p.locator('.capability-delete').count()) === 0, `edit=${await p.locator('.capability-edit').count()}`);
  });

  // 8e. read + delete：仅删除钮在场
  await withPermissions([...BASE_READ_PERMISSIONS, 'admin:aiplatform:capability-config:delete'], async p => {
    await p.locator('.capability-card').first().waitFor({ timeout: 15000 });
    h.check('仅 delete 写码：删除钮在场、新增/编辑隐藏', (await p.locator('.capability-delete').count()) === 4 && (await p.locator('.capability-create').count()) === 0 && (await p.locator('.capability-edit').count()) === 0, `delete=${await p.locator('.capability-delete').count()}`);
  });
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
    h.summary('aiplatform-capability-config E2E');
  });
