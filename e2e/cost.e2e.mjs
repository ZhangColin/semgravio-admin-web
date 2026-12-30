/**
 * AI 平台成本中心 E2E（#61 验收；#144 追平）——headless Chrome（playwright-core 系统 channel，免下载浏览器）
 * + page.route 全量 mock（fixtures 派生自 /v3/api-docs，见 support/cost-fixtures.mjs）。
 *
 * #144 追平验收：项目成本表项目名 projectName 呈现且可点击跳项目详情（缺档 null 如实「-」不可点）；
 * keyword 项目名包含匹配（筛选生效、出站 query 正确、重置清除、随窗口变更保留、只重查清单不重查总览）。
 *
 * 覆盖验收（#61 七条 + #64 币种桶 + #109 峰谷带维度 + #130 计费项改造）：时间窗必填（缺任一不发起
 * 请求 + 变更即重查）/ token 五档 stat tile 数值 / byModel·byAgentKind 双柱状渲染（agentKindName
 * null 落「—」桶——echarts tooltip DOM 锚定）/ unpriced 警示卡（有则高亮、窄窗避开即收起）/
 * 项目成本表（成本降序行序 + 分页 1-based）/ 行点击下钻抽屉（五档 + 双柱状 + 未配价计费项复用）/
 * 按币种成本四面渲染（#64：总览 chips + 表列 + 下钻 chips + 零用量空对象空态——金额直读不折算、
 * 不伪装 0）/ #109 峰谷带维度三面：分模型成本卡（byModelCost——服务端乱序 fixtures 钉前端模型
 * 分组排序：组间首币种桶降序＋组内峰→谷→不区分；带 tag 三态；窄窗空清单→卡片恒在出空态）＋
 * unpriced 警示带列分组（峰→谷→不区分时段）＋ 下钻未配价 tag 带名（非 null 追加、null 不追加）/
 * #130 计费项改造：总览与下钻 byBillingItem 区块（billingItemName 直读＋计量单位＋数量数字＋
 * 按币种成本；空 cost 显「未配价」不显 0；无数据空态）＋ 全局/下钻 unpriced 八件口径
 * （billingItemName／meteringUnit／bandName／quantity，数量旁显示计量单位；旧 tokenKind 清场）＋
 * 项目成本清单字段与呈现不变。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/cost.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as projectFixtures from './support/project-fixtures.mjs';
import * as costFixtures from './support/cost-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ROW = '.n-data-table-tbody .n-data-table-tr';
const RICH_PROJECT = '7392120209100200009'; // 教研备课知识库（富分解下钻目标）
const ZERO_PROJECT = '7392120209100500010'; // 校园社团招新小程序（零用量空态下钻目标）

const h = createHarness();

/** 浏览器引用提升（main 的 finally 要收口关闭；不关闭会挂住 node 事件循环）。 */
let browser = null;

/** 成本域 GET 请求流水（按 path 全等匹配；停查/重查断言用）。 */
function costCalls(calls, path) {
  return calls.filter(c => c.method === 'GET' && c.path === path);
}

/** 最近一次成本请求的 query（URLSearchParams 解码后）。 */
function lastQuery(calls, path) {
  const call = costCalls(calls, path).at(-1);
  return new URLSearchParams(call?.query ?? '');
}

/** Naive datetimerange：fill 后 Tab 提交（Enter 不吃——订单域先例）。 */
async function fillRange(page, start, end) {
  const rangeInputs = page.locator('.n-date-picker input');
  await rangeInputs.nth(0).click();
  await rangeInputs.nth(0).fill(start);
  await rangeInputs.nth(0).press('Tab');
  await rangeInputs.nth(1).click();
  await rangeInputs.nth(1).fill(end);
  await rangeInputs.nth(1).press('Tab');
}

async function main() {
  // ---- 前置：dev server 须在 :3001（CORS 只放行 3001，残留旧 server 会顺延 3002） ----
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-cost E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  // #134 起登录默认落 /workbench（工作台 overview 缺省走 benign data:null，页面空态兜底）；order fixtures 照旧一并挂载
  // #144 project fixtures 挂项目详情跳转靶（项目名点击跳 /aiplatform/project/:projectId）
  const { calls } = await installAiplatformMocks(page, {
    order: orderFixtures,
    project: projectFixtures,
    cost: costFixtures
  });

  /* ================= 1. 登录 → 侧栏「成本中心」菜单点亮 → 直达成本页 ================= */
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
  h.check('侧栏渲染「成本中心」叶子', menuItemTexts.some(t => t.includes('成本中心')));
  // 菜单→路由跳转与 addRoute 时序竞态（#58 坑与定案）——直达 URL 规避
  await page.goto(`${BASE}/aiplatform/cost`);
  await sleep(800);

  /* ================= 2. 时间窗：初始默认窗（最近 30 天）四口齐查、UTC Instant 串 ================= */
  const overviewCalls = () => costCalls(calls, '/aiplatform/costs/overview');
  const unpricedCalls = () => costCalls(calls, '/aiplatform/costs/unpriced');
  const listCalls = () => costCalls(calls, '/aiplatform/costs/projects');
  const detailCalls = () => calls.filter(c => c.method === 'GET' && /^\/aiplatform\/costs\/projects\/[^/]+$/.test(c.path));
  h.check('初始总览请求 1 次（变更前不重查）', overviewCalls().length === 1, `实际 ${overviewCalls().length}`);
  h.check('初始 unpriced/项目清单各 1 次', unpricedCalls().length === 1 && listCalls().length === 1);
  let q = lastQuery(calls, '/aiplatform/costs/overview');
  const from = q.get('from');
  const to = q.get('to');
  h.check(
    'from/to 均为 UTC Instant 串（带 Z、秒精度、from<to）',
    Boolean(from && to && from.endsWith('Z') && to.endsWith('Z') && from < to),
    `${from} ~ ${to}`
  );
  h.check('默认窗约最近 30 天（29~31 天跨度）', to && from ? (new Date(to) - new Date(from)) / 86_400_000 > 28 && (new Date(to) - new Date(from)) / 86_400_000 < 32 : false);
  h.check('项目清单同窗 + page=1&size=10（1-based 直传）', (() => { const lq = lastQuery(calls, '/aiplatform/costs/projects'); return lq.get('from') === from && lq.get('page') === '1' && lq.get('size') === '10' && lq.get('keyword') === null; })(), lastQuery(calls, '/aiplatform/costs/projects').toString());

  // #130 契约钉子：unpriced 八件口径（旧 tokenKind/tokenKindName/tokens 在成本域 fixtures 零残留）；
  // byBillingItem 每项五字段（含缺价空 cost 项，数量为数字）
  const unpricedEightKeys = ['provider', 'model', 'billingItem', 'billingItemName', 'meteringUnit', 'band', 'bandName', 'quantity'];
  const unpricedWireRows = [...costFixtures.UNPRICED_ROWS, ...Object.values(costFixtures.PROJECT_COST_DETAILS).flatMap(d => d.unpriced)];
  h.check(
    '成本域 unpriced fixtures 八件口径（零旧 tokenKind/tokenKindName/tokens）',
    unpricedWireRows.length >= 6 &&
      unpricedWireRows.every(r =>
        unpricedEightKeys.every(k => k in r) &&
        Object.keys(r).length === unpricedEightKeys.length &&
        typeof r.quantity === 'number' &&
        !('tokenKind' in r) && !('tokenKindName' in r) && !('tokens' in r)
      ),
    JSON.stringify(unpricedWireRows[0])
  );
  const billingWireRows = [costFixtures.OVERVIEW, costFixtures.OVERVIEW_UNPRICED_BUCKET, ...Object.values(costFixtures.PROJECT_COST_DETAILS)].flatMap(
    o => o.byBillingItem ?? []
  );
  h.check(
    'byBillingItem fixtures 五字段口径（含缺价空 cost 项、quantity 数字）',
    billingWireRows.length >= 8 &&
      billingWireRows.every(r =>
        ['billingItem', 'billingItemName', 'meteringUnit', 'quantity', 'cost'].every(k => k in r) &&
        typeof r.quantity === 'number' &&
        typeof r.cost === 'object' && r.cost !== null
      ) &&
      billingWireRows.some(r => Object.keys(r.cost).length === 0),
    `rows=${billingWireRows.length}`
  );

  /* ================= 2b. #144 keyword 项目名包含匹配（只重查清单，不重查总览/unpriced） ================= */
  await page.locator(ROW).first().waitFor({ timeout: 10000 });
  const keywordInput = page.getByPlaceholder('项目名包含匹配');
  const overviewBeforeKeyword = overviewCalls().length;
  const unpricedBeforeKeyword = unpricedCalls().length;
  const listBeforeKeyword = listCalls().length;
  await keywordInput.fill('助手');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  let kq = lastQuery(calls, '/aiplatform/costs/projects');
  h.check(
    'keyword 出站 query（keyword=助手）且命中 3 行（智能排课助手／家校沟通助手／实验报告批改助手）',
    kq.get('keyword') === '助手' &&
      (await page.locator(ROW).count()) === 3 &&
      (await page.getByText('智能排课助手').count()) === 1 &&
      (await page.getByText('家校沟通助手').count()) === 1 &&
      (await page.getByText('实验报告批改助手').count()) === 1,
    kq.toString()
  );
  h.check(
    'keyword 搜索只重查项目清单（总览/unpriced 不重查）',
    overviewCalls().length === overviewBeforeKeyword &&
      unpricedCalls().length === unpricedBeforeKeyword &&
      listCalls().length === listBeforeKeyword + 1,
    `overview+${overviewCalls().length - overviewBeforeKeyword} unpriced+${unpricedCalls().length - unpricedBeforeKeyword} list+${listCalls().length - listBeforeKeyword}`
  );
  // 大小写不敏感 + 无命中空结果
  await keywordInput.fill('不存在的项目名');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  kq = lastQuery(calls, '/aiplatform/costs/projects');
  h.check('keyword 无命中 → 空表（0 行）且 query 带 keyword', kq.get('keyword') === '不存在的项目名' && (await page.locator(ROW).count()) === 0, kq.toString());
  // 重置清空 keyword 回全量首页
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  kq = lastQuery(calls, '/aiplatform/costs/projects');
  h.check('重置清空 keyword 且清单回 10 行', kq.get('keyword') === null && (await page.locator(ROW).count()) === 10, kq.toString());

  /* ================= 2c. #144 projectName 列呈现 + 点击跳项目详情 ================= */
  const costProjectCard = page.locator('.n-card').filter({ hasText: '项目成本（成本降序）' }).first();
  const costHeaders = await costProjectCard.locator('.n-data-table-thead th').allTextContents();
  h.check(
    '项目成本表增「项目名」列且保留「项目 ID」列',
    costHeaders.some(t => t.includes('项目名')) && costHeaders.some(t => t.includes('项目 ID')),
    costHeaders.join(' | ')
  );
  const nameRow0 = page.locator(ROW).first();
  h.check(
    '首行 projectName 呈现（教研备课知识库）为可点击链接',
    (await nameRow0.getByText('教研备课知识库').count()) > 0 &&
      (await nameRow0.locator('.cost-project-link').count()) === 1 &&
      (await nameRow0.locator('.cost-project-link').innerText()).trim() === '教研备课知识库',
    (await nameRow0.textContent()) ?? ''
  );
  await nameRow0.locator('.cost-project-link').click();
  await page.waitForURL(/\/aiplatform\/project\/7392120209100200009$/, { timeout: 15000 });
  await page.locator('.aiplatform-project-detail-page').waitFor({ timeout: 15000 });
  h.check('projectName 点击跳项目详情（/aiplatform/project/:projectId）', new URL(page.url()).pathname === '/aiplatform/project/7392120209100200009');
  await page.goto(`${BASE}/aiplatform/cost`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });

  /* ================= 3. token 五档 stat tile（primitive long 数字千分位） ================= */
  const overviewCard = page.locator('.n-card').filter({ hasText: '平台 token 用量总览' }).first();
  await overviewCard.getByText('1,234,567').first().waitFor({ timeout: 10000 });
  h.check('五档 tile 数值（输入 1,234,567 / 输出 987,654）', (await overviewCard.getByText('1,234,567').count()) > 0 && (await overviewCard.getByText('987,654').count()) > 0);
  h.check('五档 tile 数值（缓存读 456,789 / 缓存写 123,456 / 推理 234,567）', (await overviewCard.getByText('456,789').count()) > 0 && (await overviewCard.getByText('123,456').count()) > 0 && (await overviewCard.getByText('234,567').count()) > 0);
  h.check('五档档位名渲染（缓存读/缓存写/推理）', (await overviewCard.getByText('缓存读', { exact: true }).count()) > 0 && (await overviewCard.getByText('推理', { exact: true }).count()) > 0);
  // #77 分解契约钉子：五档分解不含按张（张与 token 并列不混算——tiles 无第 6 档；
  // #130 起按张只在 byBillingItem/切片桶等计费项面出现，tile 区仍五档不变）
  const tileTexts = await overviewCard.locator('.n-statistic').allTextContents();
  h.check('五档 tiles 不含按张（分解不含按张事件）', tileTexts.length === 5 && tileTexts.every(t => !t.includes('按张')), tileTexts.join(' | '));
  // #64 币种桶（总览承载面①）：双币种 chips 直读不折算（CNY 89.5 / USD 12.34——金额降序 CNY 在前）
  h.check('总览按币种成本 chips（CNY 89.5 / USD 12.34 直读不折算）', (await overviewCard.getByText('按币种成本').count()) > 0 && (await overviewCard.getByText('CNY 89.5').count()) > 0 && (await overviewCard.getByText('USD 12.34').count()) > 0);
  // #115 总览 byBucket 切片桶：乱序 [2,1] 重排为 获客成本→用户费用 + 五档/成本直加对得上 + 两桶色分化
  const overviewBucketTable = overviewCard.locator('table').filter({ hasText: '切片桶' });
  const overviewBucketRows = overviewBucketTable.locator('tbody tr');
  h.check('总览切片桶区渲染 2 行（获客成本 + 用户费用）', (await overviewCard.getByText('成本切片桶').count()) > 0 && (await overviewBucketRows.count()) === 2, `实际 ${await overviewBucketRows.count()} 行`);
  const ovBucketTexts = await overviewBucketRows.allTextContents();
  h.check(
    '总览切片桶按 bucket 1→2 排序且呈现两桶明细',
    ovBucketTexts[0]?.includes('获客成本') && ovBucketTexts[0]?.includes('434,567') && ovBucketTexts[0]?.includes('CNY 39.5') && ovBucketTexts[0]?.includes('USD 4.34') &&
      ovBucketTexts[1]?.includes('用户费用') && ovBucketTexts[1]?.includes('800,000') && ovBucketTexts[1]?.includes('CNY 50') && ovBucketTexts[1]?.includes('USD 8'),
    ovBucketTexts.join(' | ')
  );
  // 从渲染 DOM 逐列解析五档与币种直加，核对回总览 total 与 cost
  const ovCellMatrix = await overviewBucketRows.evaluateAll(trs =>
    trs.map(tr => Array.from(tr.querySelectorAll('td')).map(td => td.textContent?.trim() ?? ''))
  );
  const parseNum = text => Number(text.replace(/,/g, ''));
  const ovTierSums = [1, 2, 3, 4, 5].map(col => ovCellMatrix.reduce((acc, row) => acc + parseNum(row[col]), 0));
  const parseCurrencySums = cells => {
    const totals = {};
    for (const cell of cells) {
      for (const [, cur, amt] of cell.matchAll(/([A-Z]{3})\s+([\d,.]+)/g)) {
        totals[cur] = Number(((totals[cur] ?? 0) + parseNum(amt)).toFixed(8));
      }
    }
    return totals;
  };
  const ovCurrencySums = parseCurrencySums(ovCellMatrix.map(row => row[6] ?? ''));
  h.check(
    '总览各桶五档与币种直加严格等于 total / cost',
    ovTierSums[0] === 1234567 && ovTierSums[1] === 987654 && ovTierSums[2] === 456789 &&
      ovTierSums[3] === 123456 && ovTierSums[4] === 234567 &&
      ovCurrencySums.CNY === 89.5 && ovCurrencySums.USD === 12.34,
    `tiers=${ovTierSums.join(',')} cost=${JSON.stringify(ovCurrencySums)}`
  );
  const tagBg = loc => loc.evaluate(el => getComputedStyle(el).backgroundColor);
  const ovAcqBg = (await overviewBucketRows.count()) >= 2 ? await tagBg(overviewBucketRows.nth(0).locator('.n-tag').first()) : '';
  const ovUserBg = (await overviewBucketRows.count()) >= 2 ? await tagBg(overviewBucketRows.nth(1).locator('.n-tag').first()) : '';
  h.check('总览切片桶 tag 色分化（获客成本 ≠ 用户费用）', Boolean(ovAcqBg && ovUserBg && ovAcqBg !== ovUserBg), `${ovAcqBg} vs ${ovUserBg}`);

  /* ================= 3.5 按计费项分解（#130 总览）：billingItemName＋计量单位＋数量＋按币种成本 ================= */
  const overviewBillingTable = overviewCard.locator('table').filter({ hasText: '计费项' });
  const overviewBillingHeaders = await overviewBillingTable.locator('thead th').allTextContents();
  h.check(
    '总览按计费项区块四列列头（计费项／计量单位／数量／按币种成本）',
    (await overviewCard.getByText('按计费项', { exact: true }).count()) > 0 &&
      overviewBillingHeaders.join('|').includes('计费项') && overviewBillingHeaders.join('|').includes('计量单位') &&
      overviewBillingHeaders.join('|').includes('数量') && overviewBillingHeaders.join('|').includes('按币种成本'),
    overviewBillingHeaders.join(' | ')
  );
  const overviewBillingRows = overviewBillingTable.locator('tbody tr');
  h.check('总览按计费项 4 行（含两项缺价）', (await overviewBillingRows.count()) === 4, `实际 ${await overviewBillingRows.count()} 行`);
  const overviewBillingTexts = await overviewBillingRows.allTextContents();
  h.check(
    '按计费项行：计费项名直读＋计量单位＋数量数字＋币种成本（多币种堆叠）',
    overviewBillingTexts[0]?.includes('输入（缓存未命中）') && overviewBillingTexts[0]?.includes('token') &&
      overviewBillingTexts[0]?.includes('1,234,567') && overviewBillingTexts[0]?.includes('CNY 61.5') && overviewBillingTexts[0]?.includes('USD 8.5') &&
      overviewBillingTexts[1]?.includes('输出') && overviewBillingTexts[1]?.includes('987,654') &&
      overviewBillingTexts[1]?.includes('CNY 28') && overviewBillingTexts[1]?.includes('USD 3.84'),
    overviewBillingTexts.slice(0, 2).join(' | ')
  );
  h.check(
    '按计费项缺价项（按张／网页搜索）显「未配价」不显 0＋非 token 计量单位',
    overviewBillingTexts[2]?.includes('按张') && overviewBillingTexts[2]?.includes('张') && overviewBillingTexts[2]?.includes('2,600') &&
      (await overviewBillingRows.nth(2).getByText('未配价', { exact: true }).count()) > 0 &&
      (await overviewBillingRows.nth(2).getByText('0', { exact: true }).count()) === 0 &&
      overviewBillingTexts[3]?.includes('网页搜索') && overviewBillingTexts[3]?.includes('次') && overviewBillingTexts[3]?.includes('1,500') &&
      (await overviewBillingRows.nth(3).getByText('未配价', { exact: true }).count()) > 0 &&
      (await overviewBillingRows.nth(3).getByText('0', { exact: true }).count()) === 0,
    overviewBillingTexts.slice(2).join(' | ')
  );

  /* ================= 4. 双柱状：两卡渲染 canvas；byAgentKind null 落「—」桶（tooltip 锚定） ================= */
  const modelCard = page.locator('.n-card').filter({ hasText: '按模型分解' }).first();
  const agentCard = page.locator('.n-card').filter({ hasText: '按智能体分解' }).first();
  h.check('byModel 卡渲染 canvas', (await modelCard.locator('canvas').count()) > 0);
  h.check('byAgentKind 卡渲染 canvas', (await agentCard.locator('canvas').count()) > 0);
  // echarts tooltip 默认 html 渲染：hover 第三柱区（internal-review，agentKindName=null 落「—」桶）
  const agentCanvas = agentCard.locator('canvas');
  await agentCanvas.scrollIntoViewIfNeeded();
  const canvasBox = await agentCanvas.boundingBox();
  await page.mouse.move(canvasBox.x + canvasBox.width * 0.78, canvasBox.y + canvasBox.height * 0.5);
  await sleep(800);
  const agentTooltipText = (await agentCard.locator('div', { hasText: '—' }).allTextContents()).join(' ');
  h.check('byAgentKind null 辅助标记落「—」桶（tooltip 文本）', agentTooltipText.includes('—') && agentTooltipText.length > 0, agentTooltipText.slice(0, 80));
  await page.mouse.move(10, 10);
  await sleep(300);

  /* ================= 5. unpriced 警示卡：宽窗（显式覆盖 2026-09-10）高亮 ================= */
  // 默认窗＝最近 30 自然日（相对「现在」）——事件日期钉死 2026-09-10，落地 5 天后默认窗滑出事件、
  // 警示卡不渲染（时间漂移炸点）。此处显式填宽窗，断言不再依赖「现在」。
  await fillRange(page, '2026-09-01 00:00:00', '2026-09-16 00:00:00');
  await sleep(1000);
  const alertBox = page.locator('.n-alert');
  await alertBox.getByText('未配价用量警示').waitFor({ timeout: 10000 });
  h.check('unpriced 卡高亮渲染（warning）', (await alertBox.count()) > 0);
  // #130 八件口径：表头计费项／无价数量（旧「档位」「无价 tokens」清场）
  h.check(
    'unpriced 表头新口径（计费项／无价数量，旧档位词清场）',
    (await alertBox.locator('thead').getByText('计费项', { exact: true }).count()) > 0 &&
      (await alertBox.locator('thead').getByText('无价数量', { exact: true }).count()) > 0 &&
      (await alertBox.locator('thead').getByText('档位', { exact: true }).count()) === 0
  );
  h.check(
    'unpriced 行（provider/model/计费项名/无价数量＋计量单位）',
    (await alertBox.getByText('claude-opus-5').count()) > 0 &&
      (await alertBox.getByText('输出', { exact: true }).count()) > 0 &&
      (await alertBox.getByText('88,000').count()) > 0 &&
      (await alertBox.getByText('输入（缓存未命中）', { exact: true }).count()) > 0 &&
      (await alertBox.getByText('推理', { exact: true }).count()) === 0
  );
  // #130 按张行（billingItem=6）：计费项名直读 + 数量佐计量单位「张」+ 千分位
  const gptImageQtyCell = await alertBox.locator('tbody tr').filter({ hasText: 'gpt-image-1' }).locator('td').last().innerText();
  h.check(
    'unpriced 按张行（gpt-image-1 + 按张直读 + 2,600 张）',
    (await alertBox.getByText('gpt-image-1').count()) > 0 &&
      (await alertBox.getByText('按张', { exact: true }).count()) > 0 &&
      /2,600\s*张/.test(gptImageQtyCell),
    gptImageQtyCell
  );
  // #109 带列＋分组：fixtures 服务端序打乱（null/谷/峰）——呈现须峰→谷→不区分时段（组内稳定序）
  const alertRowTexts = await alertBox.locator('tbody tr').allTextContents();
  h.check(
    'unpriced 带列分组（峰→谷→不区分时段，服务端乱序重排）',
    alertRowTexts[0]?.includes('deepseek-v4') && alertRowTexts[0]?.includes('峰') &&
      alertRowTexts[1]?.includes('claude-opus-5') && alertRowTexts[1]?.includes('谷') &&
      alertRowTexts[2]?.includes('gpt-image-1') && alertRowTexts[2]?.includes('不区分时段'),
    alertRowTexts.join(' | ')
  );
  h.check(
    'unpriced 各行数量旁显示计量单位（token／token／张）',
    /12,000\s*token/.test(alertRowTexts[0] ?? '') &&
      /88,000\s*token/.test(alertRowTexts[1] ?? '') &&
      /2,600\s*张/.test(alertRowTexts[2] ?? ''),
    alertRowTexts.join(' | ')
  );

  /* ================= 5.5 分模型成本卡（#109 byModelCost：模型分组排序 + 带 tag 三态 + 币种堆叠） ================= */
  const bandCard = page.locator('.n-card').filter({ hasText: '分模型成本' }).first();
  const bandRows = bandCard.locator('tbody tr');
  await bandRows.first().waitFor({ timeout: 10000 });
  h.check('分模型成本卡 4 行（三模型按带拆）', (await bandRows.count()) === 4, `实际 ${await bandRows.count()} 行`);
  const bandRowTexts = await bandRows.allTextContents();
  // fixtures 服务端序故意打乱——通过即证明前端排序：组间首币种桶金额降序（anthropic 50.25 > openai 12.34 > deepseek 9.15）、组内峰→谷
  h.check(
    '模型分组排序（组间首币种桶降序 + 组内峰→谷→不区分）',
    bandRowTexts[0]?.includes('claude-sonnet-5') && bandRowTexts[0]?.includes('峰') &&
      bandRowTexts[1]?.includes('claude-sonnet-5') && bandRowTexts[1]?.includes('谷') &&
      bandRowTexts[2]?.includes('gpt-5-mini') && bandRowTexts[3]?.includes('deepseek-v4'),
    bandRowTexts.join(' | ')
  );
  h.check('带 tag 三态直读（峰/谷 tag + null 落「不区分时段」）', bandRowTexts[0]?.includes('峰') && bandRowTexts[3]?.includes('谷') && bandRowTexts[2]?.includes('不区分时段'));
  // 四列列头呈现（Provider/模型/时段带/按币种成本）
  const bandHeaders = await bandCard.locator('thead th').allTextContents();
  h.check('分模型成本卡四列列头', bandHeaders.join('|').includes('Provider') && bandHeaders.join('|').includes('模型') && bandHeaders.join('|').includes('时段带') && bandHeaders.join('|').includes('按币种成本'), bandHeaders.join(' | '));
  // 带 tag 色分化（峰 warning / 谷 success——Naive type 不落 DOM class，以 computed 背景色断档，#72/#107 先例）
  const bandPeakBg = await tagBg(bandCard.locator('.n-tag', { hasText: '峰' }).first());
  const bandValleyBg = await tagBg(bandCard.locator('.n-tag', { hasText: '谷' }).first());
  h.check('带 tag 色分化（峰 ≠ 谷，同 #106 映射）', bandPeakBg !== bandValleyBg, `${bandPeakBg} vs ${bandValleyBg}`);
  h.check('金额直读不折算（CNY 50.25 / USD 12.34）', bandRowTexts[0]?.includes('CNY 50.25') && bandRowTexts[2]?.includes('USD 12.34'));
  h.check('多币种行堆叠（deepseek 谷 CNY 9.15 + USD 0.8）', bandRowTexts[3]?.includes('CNY 9.15') && bandRowTexts[3]?.includes('USD 0.8'));

  /* ================= 6. 项目成本表：行序（成本降序 fixtures 序）+ 五档列 + 全未配价标注 ================= */
  await page.locator(ROW).first().waitFor({ timeout: 10000 });
  h.check('清单首屏 10 行（size=10，共 12 条）', (await page.locator(ROW).count()) === 10, `实际 ${await page.locator(ROW).count()} 行`);
  const firstRow = page.locator(ROW).first();
  h.check('首行=成本最高项目（教研备课知识库 TSID）', (await firstRow.getByText(RICH_PROJECT).count()) > 0);
  h.check('行五档数值（600,000 / 500,000）', (await firstRow.getByText('600,000').count()) > 0 && (await firstRow.getByText('500,000').count()) > 0);
  h.check('已配价行标注', (await firstRow.getByText('已配价').count()) > 0);
  // #64 币种桶（表列承载面②）：单桶直读 + 多桶行纵向堆叠（智能排课 CNY 208.5 / USD 1.05）
  h.check('成本列：首行单桶（USD 12.34）', (await firstRow.getByText('USD 12.34').count()) > 0);
  const multiBucketRow = page.locator(ROW).filter({ hasText: '7392120209101200012' });
  h.check('成本列：多桶行双币种（CNY 208.5 / USD 1.05）', (await multiBucketRow.getByText('CNY 208.5').count()) > 0 && (await multiBucketRow.getByText('USD 1.05').count()) > 0);
  // #115 项目成本行内 byBucket（不做展开子表；行内两桶、缺桶不出现、未配价显「未配价」、bucketName 直读）
  const projectTableCard = page.locator('.n-card').filter({ hasText: '项目成本（成本降序）' }).first();
  const projectHeaders = await projectTableCard.locator('.n-data-table-thead th').allTextContents();
  const bucketColIdx = projectHeaders.findIndex(t => t.includes('成本切片桶'));
  h.check(
    '项目成本清单行补 projectName（无按计费项列；既有行字段保留）',
    !projectHeaders.join('|').includes('按计费项') &&
      costFixtures.PROJECT_COST_ROWS.every(r =>
        ['projectId', 'projectName', 'total', 'cost', 'allUnpriced', 'byBucket'].every(k => k in r) &&
        !('byBillingItem' in r) &&
        !('tokenKind' in r) && !('tokenKindName' in r)
      ),
    projectHeaders.join(' | ')
  );
  h.check(
    '项目成本表增「成本切片桶」列且无展开子表',
    bucketColIdx >= 0 && (await projectTableCard.locator('.n-data-table-expand-trigger').count()) === 0,
    projectHeaders.join(' | ')
  );
  const firstRowText = (await firstRow.textContent()) ?? '';
  h.check(
    '项目行双桶按 1→2 呈现（获客成本 USD 4.34·550,000 在前，用户费用 USD 8·1,020,000 在后）',
    firstRowText.includes('获客成本') && firstRowText.includes('用户费用') &&
      firstRowText.indexOf('获客成本') < firstRowText.indexOf('用户费用') &&
      firstRowText.includes('USD 4.34') && firstRowText.includes('550,000') &&
      firstRowText.includes('USD 8') && firstRowText.includes('1,020,000'),
    firstRowText
  );
  const firstRowBucketCell = await firstRow.locator('td').nth(bucketColIdx).innerText();
  const firstRowBucketTokenSum = [...firstRowBucketCell.matchAll(/([\d,]+)\s+tokens/g)].reduce((acc, m) => acc + parseNum(m[1]), 0);
  const firstRowBucketCostSum = parseCurrencySums([firstRowBucketCell]);
  h.check(
    '项目首行各桶 tokens 与 cost 直加回行 total / cost（1,570,000 / USD 12.34）',
    firstRowBucketTokenSum === 1570000 && firstRowBucketCostSum.USD === 12.34,
    `tokens=${firstRowBucketTokenSum} cost=${JSON.stringify(firstRowBucketCostSum)}`
  );
  const multiRowText = (await multiBucketRow.textContent()) ?? '';
  h.check(
    '项目行双桶多币种直加一致（CNY 80.5+128=208.5 / USD 0.45+0.6=1.05）',
    multiRowText.includes('CNY 80.5') && multiRowText.includes('USD 0.45') &&
      multiRowText.includes('CNY 128') && multiRowText.includes('USD 0.6'),
    multiRowText
  );
  const acqOnlyRow = page.locator(ROW).filter({ hasText: '7392120209100800011' });
  h.check(
    '缺桶样本 A（仅获客成本）：用户费用桶不出现',
    (await acqOnlyRow.getByText('获客成本', { exact: true }).count()) === 1 &&
      (await acqOnlyRow.getByText('用户费用').count()) === 0
  );
  const userOnlyRow = page.locator(ROW).filter({ hasText: '7392120209092800008' });
  h.check(
    '缺桶样本 B（仅用户费用）：获客成本桶不出现',
    (await userOnlyRow.getByText('用户费用', { exact: true }).count()) === 1 &&
      (await userOnlyRow.getByText('获客成本').count()) === 0
  );
  const mixedUnpricedRow = page.locator(ROW).filter({ hasText: '7392120209092500007' });
  const mixedBucketCell = mixedUnpricedRow.locator('td').nth(bucketColIdx);
  const mixedBucketItems = await mixedBucketCell.locator('> div > div').allInnerTexts();
  h.check(
    '混合未配价行：获客成本桶显「未配价」不显 0，用户费用桶显 CNY 18.9',
    mixedBucketItems.length === 2 &&
      mixedBucketItems[0].includes('获客成本') && mixedBucketItems[0].includes('未配价') &&
      mixedBucketItems[1].includes('用户费用') && mixedBucketItems[1].includes('CNY 18.9') &&
      (await mixedUnpricedRow.getByText('0', { exact: true }).count()) === 0,
    mixedBucketItems.join(' | ')
  );
  const directReadRow = page.locator(ROW).filter({ hasText: '7392120209092000006' });
  h.check(
    'bucketName 直读服务端原文且 string 五档数值求和（获客成本（直读）· 25,900）',
    (await directReadRow.getByText('获客成本（直读）', { exact: true }).count()) === 1 &&
      ((await directReadRow.textContent()) ?? '').includes('25,900')
  );

  /* ================= 7. 分页：翻第 2 页 → page=2（1-based）；全未配价行排后 ================= */
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^2$/ }).click();
  await sleep(600);
  h.check('翻第 2 页请求 page=2（零 ±1）', lastQuery(calls, '/aiplatform/costs/projects').get('page') === '2', lastQuery(calls, '/aiplatform/costs/projects').toString());
  const page2Rows = page.locator(ROW);
  h.check('第 2 页 2 行（共 12 条）', (await page2Rows.count()) === 2);
  h.check('全未配价行排后 + allUnpriced 标注（末行）', (await page2Rows.last().getByText('全未配价').count()) > 0 && (await page2Rows.last().getByText('7392120209089500001').count()) > 0);
  // #144：项目档案缺档行 projectName=null → 项目名如实显「-」且不渲染跳转链接（两缺档行：0002／0001）
  const missingRowA = page2Rows.filter({ hasText: '7392120209090000002' });
  const missingRowB = page2Rows.filter({ hasText: '7392120209089500001' });
  h.check(
    '缺档行 projectName 如实「-」不可点击（projectName=null 降级）',
    (await missingRowA.getByText('-', { exact: true }).count()) >= 1 &&
      (await missingRowB.getByText('-', { exact: true }).count()) >= 1 &&
      (await missingRowA.locator('.cost-project-link').count()) === 0 &&
      (await missingRowB.locator('.cost-project-link').count()) === 0,
    `${(await missingRowA.textContent()) ?? ''} | ${(await missingRowB.textContent()) ?? ''}`
  );
  // #64 币种桶：全未配价行 cost={} 空对象——表列「—」空态，不伪装 0
  h.check('成本列：空对象行「—」（不伪装 0）', (await page2Rows.last().getByText('—', { exact: true }).count()) > 0 && (await page2Rows.last().getByText('0', { exact: true }).count()) === 0);
  // #115：全未配价行 byBucket 仅获客成本桶且 cost 空对象 → 显「未配价」不显 0，无用户费用桶
  h.check(
    '全未配价行切片桶：显「获客成本」＋「未配价」（不显 0）且无「用户费用」',
    (await page2Rows.last().getByText('获客成本', { exact: true }).count()) === 1 &&
      (await page2Rows.last().getByText('未配价', { exact: true }).count()) === 1 &&
      (await page2Rows.last().getByText('用户费用').count()) === 0 &&
      ((await page2Rows.last().textContent()) ?? '').includes('2,330')
  );
  await page.locator('.n-pagination .n-pagination-item', { hasText: /^1$/ }).click();
  await sleep(600);

  /* ================= 8. 行点击下钻：五档 + 双柱状 + 未配价档位（复用组件） ================= */
  const callsBeforeDetail = detailCalls().length;
  await firstRow.click();
  const drawer = page.locator('.n-drawer');
  await drawer.getByText('项目成本下钻').waitFor({ timeout: 10000 });
  // 抽屉数据异步到达——先锚定数据驱动元素再断言（title/props 即渲染、五档 tile 等响应）
  await drawer.getByText('500,000').first().waitFor({ timeout: 10000 });
  h.check('下钻 GET /costs/projects/{id}（同窗直查）', detailCalls().length === callsBeforeDetail + 1 && detailCalls().at(-1)?.query.includes('from='));
  h.check('抽屉项目 ID + 窗口回显', (await drawer.getByText(RICH_PROJECT).count()) > 0 && (await drawer.getByText('~').count()) > 0);
  h.check('抽屉五档 tile（500,000 / 420,000）', (await drawer.getByText('500,000').count()) > 0 && (await drawer.getByText('420,000').count()) > 0);
  // canvas 初始化在数据后一拍（ResizeObserver→echarts init）——锚定第二张 canvas 再计数
  await drawer.locator('canvas').nth(1).waitFor({ timeout: 10000 });
  h.check('抽屉双柱状渲染（两 canvas）', (await drawer.locator('canvas').count()) === 2);
  // #130 下钻未配价计费项（八件口径）：计费项名＋数量旁计量单位；旧「档位」词清场
  const opusTag = drawer.locator('.n-tag', { hasText: 'anthropic/claude-opus-5' });
  const searchTag = drawer.locator('.n-tag', { hasText: '网页搜索' });
  const imageTag = drawer.locator('.n-tag', { hasText: 'openai/gpt-image-1' });
  const opusTagText = (await opusTag.first().textContent()) ?? '';
  const searchTagText = (await searchTag.first().textContent()) ?? '';
  const imageTagText = (await imageTag.first().textContent()) ?? '';
  h.check(
    '抽屉未配价计费项标题＋八件 tag（anthropic/claude-opus-5 + 输出 + 42,000 token）',
    (await drawer.getByText('未配价计费项', { exact: true }).count()) > 0 &&
      opusTagText.includes('输出') && /42,000\s*token/.test(opusTagText),
    opusTagText
  );
  h.check(
    '抽屉未配价按次／按张 tag（网页搜索 9 次；openai/gpt-image-1 按张 137 张）',
    searchTagText.includes('网页搜索') && /9\s*次/.test(searchTagText) &&
      imageTagText.includes('按张') && /137\s*张/.test(imageTagText),
    `${searchTagText} | ${imageTagText}`
  );
  // #109 抽屉 tag 带名：非 null 追加「· 谷」；null（常态）不追加——不被「不区分时段」尾巴刷屏
  h.check('抽屉未配价 tag 带名追加（claude-opus-5 · 谷）', opusTagText.includes('谷'));
  h.check(
    '抽屉未配价 tag null 带不追加（网页搜索/按张 tag 无「不区分时段」）',
    !searchTagText.includes('不区分时段') && !imageTagText.includes('不区分时段')
  );
  // #130 下钻按计费项分解区块（与总览共用单点组件）
  const drawerBillingTable = drawer.locator('table').filter({ hasText: '计量单位' });
  const drawerBillingRows = drawerBillingTable.locator('tbody tr');
  await drawerBillingRows.first().waitFor({ timeout: 10000 });
  const drawerBillingTexts = await drawerBillingRows.allTextContents();
  h.check(
    '下钻按计费项区块渲染 3 行（计费项名＋计量单位＋数量＋币种成本）',
    (await drawer.getByText('按计费项', { exact: true }).count()) > 0 && (await drawerBillingRows.count()) === 3 &&
      drawerBillingTexts[0]?.includes('输入（缓存未命中）') && drawerBillingTexts[0]?.includes('token') &&
      drawerBillingTexts[0]?.includes('500,000') && drawerBillingTexts[0]?.includes('USD 9.5') &&
      drawerBillingTexts[1]?.includes('输出') && drawerBillingTexts[1]?.includes('420,000') && drawerBillingTexts[1]?.includes('USD 2.84'),
    drawerBillingTexts.join(' | ')
  );
  h.check(
    '下钻按计费项缺价项（按张 137 张）显「未配价」不显 0',
    drawerBillingTexts[2]?.includes('按张') && drawerBillingTexts[2]?.includes('张') && drawerBillingTexts[2]?.includes('137') &&
      (await drawerBillingRows.nth(2).getByText('未配价', { exact: true }).count()) > 0 &&
      (await drawerBillingRows.nth(2).getByText('0', { exact: true }).count()) === 0,
    drawerBillingTexts[2] ?? ''
  );
  // #64 币种桶（下钻承载面③）：与总览同款 chips（教研 USD 12.34——与清单行同值锚定）
  h.check('抽屉按币种成本 chips（USD 12.34）', (await drawer.getByText('按币种成本').count()) > 0 && (await drawer.getByText('USD 12.34').count()) > 0);

  /* ================= 9. 零用量项目下钻：全零 total + 空结构（明确空态非 404） ================= */
  await page.keyboard.press('Escape');
  await sleep(600);
  await page.locator(ROW).filter({ hasText: ZERO_PROJECT }).click();
  const zeroDrawer = page.locator('.n-drawer');
  await zeroDrawer.getByText('项目成本下钻').waitFor({ timeout: 10000 });
  await zeroDrawer.getByText('成本构成完整（无未配价计费项）').waitFor({ timeout: 10000 });
  h.check('零用量下钻：五档 0 tile', (await zeroDrawer.getByText('0', { exact: true }).count()) > 0);
  h.check('零用量下钻：未配价空态文案 + 双柱状空态', (await zeroDrawer.getByText('成本构成完整（无未配价计费项）').count()) > 0 && (await zeroDrawer.getByText('暂无数据').count()) > 0);
  // #64 币种桶：零用量 cost={} 空对象——空态文案（不伪装 0）
  h.check('零用量下钻：币种桶空态文案（不伪装 0）', (await zeroDrawer.getByText('暂无已计价成本（无用量或全部未配价）').count()) > 0);
  // #130 按计费项：无数据出空态（不渲染空表、不伪装 0）
  h.check(
    '零用量下钻：按计费项空态文案（无数据出空态）',
    (await zeroDrawer.getByText('按计费项', { exact: true }).count()) > 0 &&
      (await zeroDrawer.getByText('暂无计费项用量').count()) > 0 &&
      (await zeroDrawer.locator('table').filter({ hasText: '计量单位' }).count()) === 0
  );
  await page.keyboard.press('Escape');
  await sleep(600);

  /* ================= 10. 变更即重查：窄窗避开未配价事件 → 四口重查 + unpriced 收起 ================= */
  // #144：先应用 keyword=教研，验证窗口变更时清单请求保留已应用关键字
  await page.getByPlaceholder('项目名包含匹配').fill('教研');
  await page.getByRole('button', { name: /搜\s*索/ }).click();
  await sleep(600);
  const overviewBefore = overviewCalls().length;
  const unpricedBefore = unpricedCalls().length;
  const listBefore = listCalls().length;
  await fillRange(page, '2026-09-14 00:00:00', '2026-09-15 00:00:00');
  await sleep(1000);
  // Naive datetimerange fill+Tab 两次提交：首 Tab 即变更（新起+旧讫）→ 可能 +2 次——断言 ≥+1（每次变更必重查）
  h.check(
    '变更即重查：总览/unpriced/清单均重查（≥+1）',
    overviewCalls().length >= overviewBefore + 1 && unpricedCalls().length >= unpricedBefore + 1 && listCalls().length >= listBefore + 1,
    `${overviewCalls().length - overviewBefore}/${unpricedCalls().length - unpricedBefore}/${listCalls().length - listBefore}`
  );
  q = lastQuery(calls, '/aiplatform/costs/overview');
  // 本地 2026-09-14 00:00 → UTC 前移时区偏移（CI 机 Asia/Shanghai = -8h：2026-09-13T16:00:00Z）
  const expectedFrom = new Date('2026-09-14T00:00:00').toISOString().slice(0, 19) + 'Z';
  h.check('窄窗 from 按本地→UTC 折算提交', q.get('from') === expectedFrom, `${q.get('from')} ≠ ${expectedFrom}`);
  const narrowListQuery = lastQuery(calls, '/aiplatform/costs/projects');
  h.check(
    '窗口变更后应用中的 keyword 保留（清单请求带新窗 + keyword=教研，命中 1 行）',
    narrowListQuery.get('keyword') === '教研' &&
      narrowListQuery.get('from') === expectedFrom &&
      (await page.locator(ROW).count()) === 1,
    narrowListQuery.toString()
  );
  await page.getByRole('button', { name: /重\s*置/ }).click();
  await sleep(600);
  h.check('窄窗避开未配价事件 → unpriced 卡收起', (await page.locator('.n-alert').count()) === 0, `alert 数 ${await page.locator('.n-alert').count()}`);
  // #109：窄窗无用量 → byModelCost 空清单——卡片恒在出空态文案（不收起，「全未配价/无用量」信号不隐形）
  h.check('窄窗分模型成本卡空态（卡片恒在 + 空态文案）', (await bandCard.getByText('暂无已计价成本（无用量或全部未配价）').count()) > 0);
  // #115：窄窗无用量 → 总览 byBucket 空数组，不出现无用量桶、不伪装 0
  h.check(
    '窄窗总览切片桶空态（无用量桶不出现、不伪装 0）',
    (await overviewCard.locator('tbody tr').count()) === 0 &&
      (await overviewCard.getByText('获客成本').count()) === 0 &&
      (await overviewCard.getByText('用户费用').count()) === 0 &&
      (await overviewCard.getByText('暂无切片桶用量').count()) > 0
  );
  // #130：窄窗无用量 → 总览 byBillingItem 空数组出空态（不渲染空表）
  h.check(
    '窄窗总览按计费项空态（无数据出空态文案、不伪装 0）',
    (await overviewCard.getByText('暂无计费项用量').count()) > 0 &&
      (await overviewCard.locator('table').filter({ hasText: '计量单位' }).count()) === 0
  );

  /* ================= 11. 清空时间窗：缺任一不发起请求 + 整页提示态 ================= */
  const allCostBefore = calls.filter(c => c.path.startsWith('/aiplatform/costs')).length;
  await page.locator('.n-date-picker').hover();
  await page.locator('.n-date-picker .n-base-clear').click();
  await sleep(800);
  h.check('清空后不再发起成本请求（缺任一不发起）', calls.filter(c => c.path.startsWith('/aiplatform/costs')).length === allCostBefore, `${allCostBefore} → ${calls.filter(c => c.path.startsWith('/aiplatform/costs')).length}`);
  h.check('清空后整页提示态（请选择时间窗）', (await page.getByText('请选择时间窗后查询').count()) > 0);
  h.check('清空后四段不渲染（无表格/图表卡）', (await page.locator(ROW).count()) === 0 && (await page.locator('canvas').count()) === 0);

  /* ================= 12. 重选窗口恢复查询（宽窗覆盖事件 → unpriced 卡回归） ================= */
  await fillRange(page, '2026-09-01 00:00:00', '2026-09-16 00:00:00');
  await sleep(1000);
  h.check('重选窗口恢复查询（总览再查）', overviewCalls().length > overviewBefore + 1);
  await page.locator('.n-alert').getByText('未配价用量警示').waitFor({ timeout: 10000 });
  h.check('宽窗覆盖未配价事件 → 警示卡回归', (await page.locator('.n-alert').getByText('claude-opus-5').count()) > 0);

  /* ================= 13. 总览单桶未配价窗（#115：缺桶不出现 + 未配价桶显「未配价」不显 0 + string token） ================= */
  await fillRange(page, '2026-08-01 00:00:00', '2026-08-05 00:00:00');
  await sleep(1000);
  const singleBucketRows = overviewBucketTable.locator('tbody tr');
  h.check('单桶总览仅渲染 1 行（无用量「用户费用」桶不出现）', (await singleBucketRows.count()) === 1 && (await overviewCard.getByText('用户费用').count()) === 0, `行数 ${await singleBucketRows.count()}`);
  const singleBucketText = (await singleBucketRows.count()) === 1 ? ((await singleBucketRows.first().textContent()) ?? '') : '';
  h.check(
    '单桶总览未配价显「未配价」不显 0 + string 五档千分位（10,000）',
    singleBucketText.includes('获客成本') && singleBucketText.includes('10,000') &&
      (await singleBucketRows.first().getByText('未配价', { exact: true }).count()) > 0 &&
      (await singleBucketRows.first().getByText('0', { exact: true }).count()) === 0,
    singleBucketText
  );
  // #130 单桶未配价窗：按计费项单行 cost 空对象 → 显「未配价」不显 0
  const singleBillingRows = overviewCard.locator('table').filter({ hasText: '计量单位' }).locator('tbody tr');
  const singleBillingText = (await singleBillingRows.count()) === 1 ? ((await singleBillingRows.first().textContent()) ?? '') : '';
  h.check(
    '单桶总览按计费项未配价显「未配价」不显 0（10,000 token）',
    singleBillingText.includes('输入（缓存未命中）') && singleBillingText.includes('token') && singleBillingText.includes('10,000') &&
      (await singleBillingRows.first().getByText('未配价', { exact: true }).count()) > 0 &&
      (await singleBillingRows.first().getByText('0', { exact: true }).count()) === 0,
    singleBillingText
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
    h.summary('aiplatform-cost E2E');
  });
