/**
 * AI 平台付款核验域 E2E（#89 验收；#140 订单详情独立页改造；#142 待核验付款清单页）——headless Chrome
 * + page.route 全量 mock（fixtures 派生自 admin :8081 `/v3/api-docs`，见 support/payment-fixtures.mjs）。
 *
 * #140 变更：订单详情抽屉改独立页 `/aiplatform/order/:orderId`——付款核验签内嵌为该页第二签
 * （`?tab=payment` 直达）；计划详情顶层新增 projectId/projectName 与归属人四字段（项目名可点跳
 * 项目详情、账号可点跳用户详情）；到账核验（payment:verify）加 warning 二次确认；`nodeId`
 * query 定位目标节点高亮；写码门控 `payment:write`（录入／打回）、`payment:verify`（核验）。
 *
 * #142 变更：新增非菜单本地路由 `/aiplatform/payment/pending`（待核验付款清单，`payment:read`
 * 门控）：读 `GET /payment-nodes/pending` 分页 1-based、服务端 submittedAt 升序原样呈现不重排；
 * 行字段齐全（金额元、时间格式化、节点表无写按钮）；行点击直达订单详情付款核验签（
 * `?tab=payment&nodeId=` 定位）；项目名／账户名可点击跳详情（访客不可点）；空页 200 空态；
 * 无读码零请求 403；`?orderId=&nodeId=`（工作台条目口径）高亮目标行；返回工作台＋面包屑三级。
 *
 * 覆盖：切签挂载即加载/无计划 404 ORD_036 面板缺席＋toast 透传/计划详情三段全量（概览 contractNo
 * mono·总额·累计＋顶层项目/归属人/节点表五态 statusName 直读＋附言码 mono＋开工门 tag＋部分核到账·
 * 还需支付＋到账时点·流水号随行/凭证清单四张平面/留痕时间线新→旧跨节点/历史计划行收起态）／核验
 * modal（元转分＋arrivedAt ISO＋凭证清单选＋channelRefNo＋basis——二次确认后提交；足额自动转已到账＝
 * harness 累计核到账模拟）/打回 basis-only/凭证下载（无信封二进制＋Content-Disposition）/节点录入
 * 整组替换（空计划首录·重录按钮切换·附言码自合同号定格）/失败注入 400 ORD_041＋409 ORD_044 透传／
 * 三写权限码门控（缺码零按钮零写请求）／待核验清单（字段／分页／定序／空态／行跳转与 nodeId 定位／
 * 关联跳转／读码门控／查询定位高亮）。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/payment.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as paymentFixtures from './support/payment-fixtures.mjs';
import * as projectFixtures from './support/project-fixtures.mjs';
import * as userFixtures from './support/user-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ORDER_ROW = '.n-data-table-tbody .n-data-table-tr';

/** 锚（fixtures 单一事实源——断言用具体样本值）。 */
const RICH_ORDER_ID = '7393120209100500010'; // 校园社团招新小程序（PLAN_RICH：六节点五态＋部分核到账）
const EMPTY_ORDER_ID = '7393120209091500005'; // 实验报告批改助手（PLAN_EMPTY：节点录入流靶）
const NO_PLAN_ORDER_ID = '7393120209092800008'; // 家校沟通助手（无合同 → 404 ORD_036 面板缺席靶）
const PLAN_RICH = paymentFixtures.PAYMENT_PLANS[RICH_ORDER_ID];
const NODE_PARTIAL = PLAN_RICH.plan.nodes[1]; // 待核验·部分核到账 8000/20000（verify 靶——补足转已到账）
const NODE_REJECT = PLAN_RICH.plan.nodes[2]; // 待核验（打回靶）
const VOUCHER_PARTIAL_LATE = NODE_PARTIAL.vouchers[1]; // 二期补差说明.pdf（核验关联凭证选）
/** 主流程会就地变异计划 fixtures（核验／打回／录入）——权限门控上下文用导入时快照克隆，避免串味。 */
const PAYMENT_PLANS_SNAPSHOT = structuredClone(paymentFixtures.PAYMENT_PLANS);
const freshPaymentFixtures = () => ({
  ...paymentFixtures,
  PAYMENT_PLANS: structuredClone(PAYMENT_PLANS_SNAPSHOT)
});

const h = createHarness();
let browser = null;

/** 计划详情读次数（回读断言用——路径钉 orderId 防串单）。 */
function planReads(calls, orderId) {
  return calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/orders/${orderId}/payment-plan`).length;
}

/** 行定位器（按文本锚定——节点名/文件名/合同号均行内唯一；订单详情独立页内表格）。 */
function rowBy(page, text) {
  return page.locator('.aiplatform-order-detail-page .n-data-table-tbody .n-data-table-tr').filter({ hasText: text });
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
    return h.summary('aiplatform-payment E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, {
    order: orderFixtures,
    payment: paymentFixtures,
    project: projectFixtures,
    user: userFixtures
  });

  /* ================= 1. 登录 → 订单页 ================= */
  await login(page);
  await page.goto(`${BASE}/aiplatform/order`);
  await page.locator(ORDER_ROW).first().waitFor({ timeout: 15000 });

  /** 开单（列表详情跳独立页）→ 切「付款核验」签（payment:read 门控在场）。 */
  async function openPaymentTab(orderId) {
    await page.locator(ORDER_ROW).filter({ hasText: orderId }).getByRole('button', { name: /详\s*情/ }).click();
    await page.waitForURL(new RegExp(`/aiplatform/order/${orderId}(\\?|$)`), { timeout: 15000 });
    const root = page.locator('.aiplatform-order-detail-page');
    await root.locator('.n-tabs-tab').filter({ hasText: '付款核验' }).waitFor({ timeout: 10000 });
    await root.locator('.n-tabs-tab').filter({ hasText: '付款核验' }).click();
    await sleep(400);
    return root;
  }

  /** 回订单列表（独立页无抽屉关闭语义——goto 列表重置视图）。 */
  async function backToList() {
    await page.goto(`${BASE}/aiplatform/order`);
    await page.locator(ORDER_ROW).first().waitFor({ timeout: 15000 });
  }

  /* ================= 2. 无付款计划（尚无合同）＝面板缺席（404 ORD_036 → NEmpty） ================= */
  let root = await openPaymentTab(NO_PLAN_ORDER_ID);
  await root.getByText('暂无付款计划').waitFor({ timeout: 10000 });
  h.check('无计划：面板缺席 NEmpty（暂无付款计划）', await root.getByText('暂无付款计划').isVisible());
  h.check('无计划：GET payment-plan 已发（404 ORD_036 走 onError 透传）', planReads(calls, NO_PLAN_ORDER_ID) >= 1);
  const noPlanToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('ORD_036')));
  h.check('无计划：404 ORD_036 toast 透传（不判码）', Boolean(noPlanToast), JSON.stringify(noPlanToast));
  await backToList();

  /* ================= 3. 计划详情三段全量渲染（六节点五态＋部分核到账＋凭证＋留痕＋历史） ================= */
  root = await openPaymentTab(RICH_ORDER_ID);
  await root.getByText('计划概览').waitFor({ timeout: 10000 });
  // 3a. 概览：顶层项目＋归属人四字段＋合同号 mono（附言码正身源）＋总额/累计已核到账
  h.check(
    '概览顶层项目名（可点链接）与归属人四字段（账号可点链接）',
    (await root.locator('.payment-project-link').count()) === 1 &&
      (await root.locator('.payment-project-link').innerText()).trim() === '校园社团招新小程序' &&
      (await root.locator('.payment-owner-link').count()) === 1 &&
      (await root.locator('.payment-owner-link').innerText()).trim() === '赵六'
  );
  h.check('概览：合同号渲染（SG-8K2QPD）', await root.getByText('SG-8K2QPD', { exact: true }).isVisible());
  const contractNoCell = root.getByText('SG-8K2QPD', { exact: true }).first();
  h.check(
    '概览：合同号 mono',
    await contractNoCell.getAttribute('class').then(c => String(c).includes('font-mono'))
  );
  h.check('概览：计划总额 ¥860.00', await root.getByText('¥860.00', { exact: true }).first().isVisible());
  h.check('概览：累计已核到账 ¥380.00', await root.getByText('¥380.00', { exact: true }).first().isVisible());
  // 3b. 节点表：六节点五态全覆盖
  const nodeRows = root.locator('.n-data-table-tbody .n-data-table-tr').filter({ hasText: 'SG-8K2QPD-K' });
  await sleep(400);
  h.check('节点表：六节点渲染（录入序）', (await nodeRows.count()) === 6);
  const statusNames = ['已到账', '线下转账待核验', '待支付', '支付处理中', '支付失败或关闭'];
  const statusCounts = [];
  for (const name of statusNames) {
    statusCounts.push(`${name}:${await root.getByText(name, { exact: true }).count()}`);
  }
  h.check(
    '节点表：五态 statusName 直读全覆盖（5/4·4/1/2/3）',
    statusCounts.every(entry => Number(entry.split(':')[1]) >= 1),
    statusCounts.join('/')
  );
  h.check(
    '节点表：附言码 mono（SG-8K2QPD-K1）',
    await nodeRows
      .first()
      .getByText('SG-8K2QPD-K1')
      .getAttribute('class')
      .then(c => String(c).includes('font-mono'))
  );
  h.check('节点表：开工门标志（首期开工款·开工门 tag）', (await rowBy(page, '首期开工款').getByText('开工门').count()) === 1);
  h.check('节点表：开工门标志（二期进度款·开工门 tag）', (await rowBy(page, '二期进度款').getByText('开工门').count()) === 1);
  h.check('节点表：非开工门行无 tag（尾款行 "-"）', (await rowBy(page, '尾款').getByText('开工门').count()) === 0);
  h.check('节点表：部分核到账（二期 ¥80.00 / 还需 ¥120.00）', await rowBy(page, '二期进度款').getByText('¥80.00', { exact: true }).isVisible() && await rowBy(page, '二期进度款').getByText('¥120.00', { exact: true }).isVisible());
  h.check('节点表：到账时点随行（首期 2026-10-13 09:30:00）', (await rowBy(page, '首期开工款').getByText('2026-10-13 09:30:00').count()) >= 1);
  h.check('节点表：渠道流水号落值（CNL-20261013-0001）', (await rowBy(page, '首期开工款').getByText('CNL-20261013-0001').count()) >= 1);
  // 3c. 操作位按 4 态门控（互斥/不可达不出现——两待核验行各出核验/打回）
  h.check('节点表：核验/打回按钮仅两待核验行（4 态门控）', (await root.getByRole('button', { name: '到账核验', exact: true }).count()) === 2 && (await root.getByRole('button', { name: '打回', exact: true }).count()) === 2);
  // 3d. 凭证清单（四张平面、点行下载位在场）
  const voucherRows = root.locator('.n-data-table-tbody .n-data-table-tr').filter({ hasText: '.pdf' }).or(root.locator('.n-data-table-tbody .n-data-table-tr').filter({ hasText: '.png' })).or(root.locator('.n-data-table-tbody .n-data-table-tr').filter({ hasText: '.jpg' }));
  h.check('凭证清单：四张凭证平面渲染', (await voucherRows.count()) === 4, `实际 ${await voucherRows.count()}`);
  h.check('凭证清单：文件名＋所属节点（二期转账水单.png）', (await rowBy(page, '二期转账水单.png').count()) === 1);
  h.check('凭证清单：大小格式化（512 KB）', await root.getByText('512 KB', { exact: true }).first().isVisible());
  // 3e. 核验留痕时间线（新→旧：全额核验/部分核验/打回）
  h.check('留痕时间线：三行（跨节点新→旧）', (await root.locator('.n-timeline-item').count()) === 3);
  h.check('留痕时间线：动作名直读（到账核验/打回）', (await root.getByText('到账核验', { exact: true }).count()) >= 1 && (await root.getByText('打回', { exact: true }).count()) >= 1);
  h.check('留痕时间线：部分核验依据（首笔到账，差额待补）', (await root.getByText('首笔到账，差额待补').count()) >= 1);
  h.check('留痕时间线：实到金额＋操作者（¥300.00·运营甲）', (await root.getByText('¥300.00', { exact: true }).count()) >= 1 && (await root.getByText('运营甲').count()) >= 1);
  // 3f. 历史计划行收起态（摘要行——不含节点细节）
  h.check('历史计划：旧合同行渲染（SG-8K2QPA mono）', (await rowBy(page, 'SG-8K2QPA').count()) === 1);

  /* ================= 3g. 顶层关联跳转（项目名→项目详情 / 归属人→用户详情）＋nodeId 定位 ================= */
  await root.locator('.payment-project-link').click();
  await page.waitForURL(/\/aiplatform\/project\/7392120209100500010$/, { timeout: 15000 });
  await page.locator('.aiplatform-project-detail-page').waitFor({ timeout: 15000 });
  h.check('付款核验签项目名点击跳项目详情', new URL(page.url()).pathname === '/aiplatform/project/7392120209100500010');

  await page.goto(`${BASE}/aiplatform/order/${RICH_ORDER_ID}?tab=payment`);
  await page.locator('.payment-node-table').waitFor({ timeout: 15000 });
  await page.locator('.payment-owner-link').click();
  await page.waitForURL(/\/aiplatform\/user\/7395120209080100001$/, { timeout: 15000 });
  await page.locator('.aiplatform-user-detail-page').waitFor({ timeout: 15000 });
  h.check('付款核验签归属人点击跳平台用户详情', new URL(page.url()).pathname === '/aiplatform/user/7395120209080100001');

  await page.goto(`${BASE}/aiplatform/order/${RICH_ORDER_ID}?tab=payment&nodeId=${NODE_REJECT.id}`);
  await page.locator('.payment-node-table').waitFor({ timeout: 15000 });
  const targetNodeRow = page.locator('.aiplatform-order-detail-page .payment-node-row--target');
  await targetNodeRow.waitFor({ timeout: 5000 });
  h.check(
    '?tab=payment&nodeId= 直达并定位目标节点（高亮行＝验收款）',
    (await targetNodeRow.count()) === 1 && (await targetNodeRow.innerText()).includes('验收款'),
    await targetNodeRow.innerText().catch(() => '')
  );

  /* ================= 4. 到账核验（二次确认 → 补足差额 → 足额自动转已到账） ================= */
  await page.goto(`${BASE}/aiplatform/order/${RICH_ORDER_ID}?tab=payment`);
  await page.locator('.payment-node-table').waitFor({ timeout: 15000 });
  const readsBefore = planReads(calls, RICH_ORDER_ID);
  await rowBy(page, '二期进度款').getByRole('button', { name: '到账核验' }).click();
  const verifyModal = page.locator('.n-modal').filter({ has: page.locator('.n-form') }).first();
  await verifyModal.getByPlaceholder('请输入实到金额').fill('120');
  const dateInput = verifyModal.locator('.n-date-picker input');
  await dateInput.click();
  await dateInput.fill('2026-11-03 14:30:00');
  await dateInput.press('Tab');
  await verifyModal.locator('.n-select').click();
  await page.locator('.n-base-select-option', { hasText: '二期补差说明.pdf' }).click();
  await verifyModal.getByPlaceholder('选填', { exact: true }).fill('CNL-20261103-0099');
  await verifyModal.getByPlaceholder('选填，至多 1000 字').fill('差额补足到账');
  await verifyModal.getByRole('button', { name: '确认核验' }).click();
  // 4a. 二次确认（payment:verify 高风险写口）：展示节点名与实到金额，确认后才发 POST
  const verifyConfirmDialog = page.locator('.n-dialog').filter({ hasText: '确认到账核验' });
  await verifyConfirmDialog.waitFor({ timeout: 5000 });
  h.check(
    '到账核验二次确认弹窗（节点名＋实到金额）',
    (await verifyConfirmDialog.innerText()).includes('二期进度款') &&
      (await verifyConfirmDialog.innerText()).includes('120.00')
  );
  const verifyPostsBeforeConfirm = calls.filter(c => c.method === 'POST' && c.path.endsWith('/verify')).length;
  h.check('二次确认前未发核验 POST', verifyPostsBeforeConfirm === 0);
  await verifyConfirmDialog.getByRole('button', { name: /确\s*认/ }).click();
  const verifyToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('核验已录入')));
  h.check('核验成功 toast（回执不消费）', Boolean(verifyToast), JSON.stringify(verifyToast));
  const verifyCall = calls.findLast(c => c.path.endsWith(`/payment-nodes/${NODE_PARTIAL.id}/verify`) && c.method === 'POST');
  const verifyBody = JSON.parse(verifyCall?.body ?? '{}');
  h.check(
    'verify POST body（actualAmount 元转分/arrivedAt ISO/voucherId/channelRefNo/basis）',
    verifyBody.actualAmount === 12000 &&
      verifyBody.arrivedAt === '2026-11-03T14:30:00' &&
      verifyBody.voucherId === VOUCHER_PARTIAL_LATE.id &&
      verifyBody.channelRefNo === 'CNL-20261103-0099' &&
      verifyBody.basis === '差额补足到账',
    verifyCall?.body
  );
  h.check('核验成功后回读 plan detail（回执不含留痕全量）', planReads(calls, RICH_ORDER_ID) > readsBefore);
  await rowBy(page, '二期进度款').getByText('已到账', { exact: true }).waitFor({ timeout: 5000 });
  h.check('足额自动转已到账（全额判定归 provider）', (await rowBy(page, '二期进度款').getByText('已到账', { exact: true }).count()) === 1);
  h.check('累计核到账更新（二期 ¥200.00）', (await rowBy(page, '二期进度款').getByText('¥200.00', { exact: true }).count()) >= 1);
  h.check('概览累计更新（¥500.00）', await root.getByText('¥500.00', { exact: true }).first().isVisible());
  h.check('留痕顶行＝新核验（差额补足到账）', (await root.getByText('差额补足到账').count()) >= 1 && (await root.locator('.n-timeline-item').count()) === 4);

  /* ================= 5. 核验写失败代表样（400 ORD_041 注入——二次确认后提交仍透传） ================= */
  state.failNextPaymentVerify = true;
  await rowBy(page, '验收款').getByRole('button', { name: '到账核验' }).click();
  await verifyModal.getByPlaceholder('请输入实到金额').fill('150');
  const failDate = verifyModal.locator('.n-date-picker input');
  await failDate.click();
  await failDate.fill('2026-11-03 15:00:00');
  await failDate.press('Tab');
  await verifyModal.getByRole('button', { name: '确认核验' }).click();
  await verifyConfirmDialog.waitFor({ timeout: 5000 });
  await verifyConfirmDialog.getByRole('button', { name: /确\s*认/ }).click();
  const verifyFailToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('ORD_041')));
  h.check('核验写失败 400 ORD_041 透传 toast', Boolean(verifyFailToast), JSON.stringify(verifyFailToast));
  await verifyModal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  /* ================= 6. 打回（basis-only modal；回待支付不动累计） ================= */
  await rowBy(page, '验收款').getByRole('button', { name: '打回' }).click();
  const rejectModal = page.locator('.n-modal').filter({ hasText: '打回凭证' }).first();
  const rejectConfirm = rejectModal.getByRole('button', { name: '确认打回' });
  h.check('打回：依据空时确认禁用（ORD_042 前端先行）', await rejectConfirm.isDisabled());
  await rejectModal.getByPlaceholder('必填，至多 1000 字').fill('回单仍不清晰，请重新上传');
  await rejectConfirm.click();
  const rejectToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已打回')));
  h.check('打回成功 toast', Boolean(rejectToast), JSON.stringify(rejectToast));
  const rejectCall = calls.findLast(c => c.path.endsWith(`/payment-nodes/${NODE_REJECT.id}/reject`) && c.method === 'POST');
  const rejectBody = JSON.parse(rejectCall?.body ?? '{}');
  h.check('reject POST body（basis-only：voucherId null＋依据）', rejectBody.voucherId === null && rejectBody.basis === '回单仍不清晰，请重新上传', rejectCall?.body);
  await rowBy(page, '验收款').getByText('待支付', { exact: true }).waitFor({ timeout: 5000 });
  h.check('打回后回「待支付」（核验/打回钮随 4 态消失）', (await rowBy(page, '验收款').getByText('待支付', { exact: true }).count()) === 1 && (await root.getByRole('button', { name: '到账核验', exact: true }).count()) === 0);
  h.check('打回留痕顶行（回单仍不清晰，请重新上传）', (await root.getByText('回单仍不清晰，请重新上传').count()) >= 1);

  /* ================= 7. 凭证下载（无信封二进制流＋Content-Disposition 透传） ================= */
  await rowBy(page, '二期转账水单.png').getByRole('button', { name: '下载' }).click();
  const downloadToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('凭证下载成功')));
  h.check('凭证下载成功 toast', Boolean(downloadToast), JSON.stringify(downloadToast));
  h.check(
    '凭证内容 GET payment-vouchers/{id}/content（二进制端点）',
    calls.some(c => c.method === 'GET' && c.path === '/aiplatform/payment-vouchers/7399110209101200042/content')
  );
  await backToList();

  /* ================= 8. 节点录入整组替换（空计划首录：元转分＋开工门＋附言码定格） ================= */
  root = await openPaymentTab(EMPTY_ORDER_ID);
  await root.getByText('待录入付款节点').waitFor({ timeout: 10000 });
  h.check('空计划：节点区 NEmpty（待录入付款节点）', await root.getByText('待录入付款节点').isVisible());
  const enterBtn = root.getByRole('button', { name: '录入付款节点' });
  h.check('空计划：录入按钮文案（首录）', (await enterBtn.count()) === 1);
  await enterBtn.click();
  const nodesModal = page.locator('.n-modal').filter({ hasText: '付款节点录入' }).first();
  await nodesModal.getByPlaceholder('如：首期开工款').fill('首期款');
  await nodesModal.getByPlaceholder('正数金额').fill('172');
  await nodesModal.locator('.n-switch').first().click(); // 首节点设开工门
  await nodesModal.getByRole('button', { name: '添加节点' }).click();
  const rowInputs = nodesModal.getByPlaceholder('如：首期开工款');
  await rowInputs.nth(1).fill('尾款');
  await nodesModal.getByPlaceholder('正数金额').nth(1).fill('43');
  await nodesModal.getByRole('button', { name: '整组提交' }).click();
  const nodesToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('付款节点已录入')));
  h.check('录入成功 toast（回执不消费）', Boolean(nodesToast), JSON.stringify(nodesToast));
  const nodesCall = calls.findLast(c => c.path.endsWith('/payment-plan/nodes') && c.method === 'POST' && c.path.includes(EMPTY_ORDER_ID));
  const nodesBody = JSON.parse(nodesCall?.body ?? '{}');
  h.check(
    'nodes POST body 整组（元转分＋开工门布尔）',
    JSON.stringify(nodesBody) ===
      JSON.stringify({ nodes: [
        { name: '首期款', amount: 17200, kickoffGate: true },
        { name: '尾款', amount: 4300, kickoffGate: false }
      ] }),
    nodesCall?.body
  );
  await rowBy(page, '首期款').waitFor({ timeout: 5000 });
  h.check('录入后回读：两节点渲染（附言码自合同号定格 K1/K2）', (await rowBy(page, '首期款').getByText('SG-8JZMWB-K1').count()) === 1 && (await rowBy(page, '尾款').getByText('SG-8JZMWB-K2').count()) === 1);
  h.check('录入后回读：待支付态＋计划总额 ¥215.00', (await rowBy(page, '首期款').getByText('待支付', { exact: true }).count()) === 1 && (await root.getByText('¥215.00', { exact: true }).count()) >= 1);

  /* ================= 9. 节点重录写失败代表样（409 ORD_044 注入——不预判窗口的兜底透传） ================= */
  state.failNextPaymentNodes = true;
  h.check('已录入：按钮文案切换（重录付款节点）', (await root.getByRole('button', { name: '重录付款节点' }).count()) === 1);
  await root.getByRole('button', { name: '重录付款节点' }).click();
  await nodesModal.getByRole('button', { name: '整组提交' }).click();
  const nodesFailToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('ORD_044')));
  h.check('重录写失败 409 ORD_044 透传 toast（弹窗保持可修正）', Boolean(nodesFailToast) && (await nodesModal.getByPlaceholder('如：首期开工款').count()) === 2, JSON.stringify(nodesFailToast));
  await nodesModal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  /* ================= 10. 付款写码门控（payment:write 录入·打回／payment:verify 核验） ================= */
  async function withPermissions(codes, run) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const p = await ctx.newPage();
      p.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
      const mock = await installAiplatformMocks(p, {
        order: orderFixtures,
        payment: freshPaymentFixtures(),
        project: projectFixtures,
        user: userFixtures,
        authOverride: { roleCodes: ['OPERATOR'], permissions: codes }
      });
      await login(p);
      await run(p, mock);
    } finally {
      await ctx.close();
    }
  }

  // 10a. 仅 payment:read（+order:read）：签可读但三写按钮全不出现、零写请求
  await withPermissions(['admin:aiplatform:order:read', 'admin:aiplatform:payment:read'], async (p, mock) => {
    await p.goto(`${BASE}/aiplatform/order/${RICH_ORDER_ID}?tab=payment`);
    await p.locator('.payment-node-table').waitFor({ timeout: 15000 });
    h.check(
      '仅 payment:read：录入/重录、到账核验、打回按钮全部不出现',
      (await p.getByRole('button', { name: /录入付款节点|重录付款节点/ }).count()) === 0 &&
        (await p.getByRole('button', { name: '到账核验', exact: true }).count()) === 0 &&
        (await p.getByRole('button', { name: '打回', exact: true }).count()) === 0
    );
    h.check(
      '仅 payment:read：零付款写请求',
      mock.calls.every(c => !(c.method === 'POST' && c.path.startsWith('/aiplatform/orders')))
    );
  });

  // 10b. payment:write（无 payment:verify）：录入/重录＋打回在场，到账核验不出现
  await withPermissions(
    ['admin:aiplatform:order:read', 'admin:aiplatform:payment:read', 'admin:aiplatform:payment:write'],
    async (p, mock) => {
      await p.goto(`${BASE}/aiplatform/order/${RICH_ORDER_ID}?tab=payment`);
      await p.locator('.payment-node-table').waitFor({ timeout: 15000 });
      h.check(
        '有 payment:write 无 payment:verify：重录付款节点＋打回在场，到账核验不出现',
        (await p.getByRole('button', { name: '重录付款节点' }).count()) === 1 &&
          (await p.getByRole('button', { name: '打回', exact: true }).count()) === 2 &&
          (await p.getByRole('button', { name: '到账核验', exact: true }).count()) === 0
      );
      h.check('有 payment:write 无 verify：零核验写请求', mock.calls.every(c => !c.path.endsWith('/verify')));
    }
  );

  // 10c. payment:verify（无 payment:write）：到账核验在场，录入/重录＋打回不出现
  await withPermissions(
    ['admin:aiplatform:order:read', 'admin:aiplatform:payment:read', 'admin:aiplatform:payment:verify'],
    async (p, mock) => {
      await p.goto(`${BASE}/aiplatform/order/${RICH_ORDER_ID}?tab=payment`);
      await p.locator('.payment-node-table').waitFor({ timeout: 15000 });
      h.check(
        '有 payment:verify 无 payment:write：到账核验在场（两待核验节点），录入/打回不出现',
        (await p.getByRole('button', { name: '到账核验', exact: true }).count()) === 2 &&
          (await p.getByRole('button', { name: /录入付款节点|重录付款节点/ }).count()) === 0 &&
          (await p.getByRole('button', { name: '打回', exact: true }).count()) === 0
      );
      h.check(
        '有 payment:verify 无 write：零录入/打回写请求',
        mock.calls.every(c => !c.path.endsWith('/payment-plan/nodes') && !c.path.endsWith('/reject'))
      );
    }
  );

  /* ================= 11. 待核验付款清单页（#142，/aiplatform/payment/pending） ================= */
  const PENDING_PATH = '/aiplatform/payment/pending';
  const PENDING_CALL = '/aiplatform/payment-nodes/pending';
  const PENDING_EXPECTED_PAGE1_CONTRACTS = [
    'SG-8K2QPD',
    'SG-PD02',
    'SG-PD03',
    'SG-PD04',
    'SG-PD05',
    'SG-PD06',
    'SG-PD07',
    'SG-PD08',
    'SG-PD09',
    'SG-PD10'
  ];
  const pendingCallsOf = mock => mock.calls.filter(c => c.method === 'GET' && c.path === PENDING_CALL);
  const pendingRows = p => p.locator('.pending-payment-table .n-data-table-tbody .n-data-table-tr');
  const pendingContractNos = async p =>
    (await p.locator('.pending-payment-table .pending-contract-no').allInnerTexts()).map(text => text.trim());

  /** 独立上下文跑待核验清单（可覆盖待核验节点 fixtures／权限；payment 计划用导入快照克隆防串味）。 */
  async function withPendingContext({ pending, permissions } = {}, run) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const p = await ctx.newPage();
      p.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));
      const paymentOverride = { ...freshPaymentFixtures() };
      if (pending !== undefined) paymentOverride.PENDING_PAYMENT_NODES = pending;
      const mock = await installAiplatformMocks(p, {
        order: orderFixtures,
        payment: paymentOverride,
        project: projectFixtures,
        user: userFixtures,
        ...(permissions ? { authOverride: { roleCodes: ['OPERATOR'], permissions } } : {})
      });
      await login(p);
      await run(p, mock);
    } finally {
      await ctx.close();
    }
  }

  // 11a. 清单全量：直达／标题／面包屑／分页 1-based／服务端定序不重排／字段／跳转
  await withPendingContext({}, async (p, mock) => {
    await p.goto(`${BASE}${PENDING_PATH}`);
    await p.locator('.pending-payment-page').waitFor({ timeout: 15000 });
    await pendingRows(p).first().waitFor({ timeout: 15000 });
    h.check('待核验清单：/aiplatform/payment/pending 可直达', new URL(p.url()).pathname === PENDING_PATH);
    h.check(
      '待核验清单：标题（待核验付款清单）',
      (await p.locator('.pending-payment-title').innerText()).trim() === '待核验付款清单'
    );
    const pendingCrumb = ((await p.locator('.n-breadcrumb').first().innerText().catch(() => '')) ?? '').trim();
    h.check(
      '待核验清单：面包屑 AI 平台 → 资金与成本 → 待核验付款清单',
      pendingCrumb.includes('AI 平台') &&
        pendingCrumb.includes('资金与成本') &&
        pendingCrumb.includes('待核验付款清单'),
      pendingCrumb
    );
    const firstPendingCall = mock.calls.find(c => c.method === 'GET' && c.path === PENDING_CALL);
    const firstPendingQ = new URLSearchParams(firstPendingCall?.query ?? '');
    h.check(
      '待核验清单：首屏 GET /payment-nodes/pending 1 次（page=1&size=10，1-based 直传）',
      pendingCallsOf(mock).length === 1 && firstPendingQ.get('page') === '1' && firstPendingQ.get('size') === '10',
      `calls=${pendingCallsOf(mock).length}, query=${firstPendingCall?.query}`
    );
    const rows = pendingRows(p);
    h.check('待核验清单：第 1 页渲染 10 行（total=12）', (await rows.count()) === 10, `实际 ${await rows.count()}`);
    const page1Contracts = await pendingContractNos(p);
    h.check(
      '待核验清单：服务端 submittedAt 升序原样呈现不重排（SG-8K2QPD → … → SG-PD10）',
      JSON.stringify(page1Contracts) === JSON.stringify(PENDING_EXPECTED_PAGE1_CONTRACTS),
      JSON.stringify(page1Contracts)
    );

    // 字段齐全（首行＝最旧：订单 0010／二期进度款）
    const firstRow = rows.filter({ hasText: 'SG-8K2QPD' });
    const cellText = async selector => (await firstRow.locator(selector).innerText()).trim();
    h.check(
      '待核验首行：订单号／合同号／节点名／节点 ID 齐全',
      (await cellText('.pending-order-id')) === '7393120209100500010' &&
        (await cellText('.pending-contract-no')) === 'SG-8K2QPD' &&
        (await cellText('.pending-node-name')) === '二期进度款' &&
        (await cellText('.pending-node-id')) === '7398110209101200032'
    );
    h.check(
      '待核验首行：金额按元（应付 ¥200.00 / 累计核到账 ¥80.00 / 还需 ¥120.00）',
      (await cellText('.pending-amount')) === '¥200.00' &&
        (await cellText('.pending-settled')) === '¥80.00' &&
        (await cellText('.pending-remaining')) === '¥120.00'
    );
    h.check(
      '待核验首行：凭证张数 2＋提交时间格式化（2026-10-12 09:00:00）',
      (await cellText('.pending-voucher-count')) === '2' &&
        (await cellText('.pending-submitted-at')) === '2026-10-12 09:00:00'
    );
    h.check(
      '待核验首行：项目名／归属账号可点击',
      (await firstRow.locator('.pending-project-link').innerText()).trim() === '校园社团招新小程序' &&
        (await firstRow.locator('.pending-owner-link').innerText()).trim() === '赵六'
    );
    // 访客行（SG-PD02）不可点、展示 ownerKindName；项目缺档行（SG-PD03）显 -
    const guestRow = rows.filter({ hasText: 'SG-PD02' });
    const missingProjectRow = rows.filter({ hasText: 'SG-PD03' });
    h.check(
      '待核验访客行：归属显示「访客」且无账户链接（不可点）',
      (await guestRow.locator('.pending-owner-link').count()) === 0 &&
        (await guestRow.locator('.pending-owner-guest').innerText()).trim() === '访客' &&
        (await guestRow.locator('.pending-project-link').innerText()).trim() === '宠物店官网'
    );
    h.check(
      '待核验项目缺档行：projectName=null 如实显 -（无项目链接）',
      (await missingProjectRow.locator('.pending-project-link').count()) === 0 &&
        (await missingProjectRow.locator('.pending-project-name').innerText()).trim() === '-'
    );
    h.check(
      '待核验清单：无写按钮（核验／打回在订单付款核验签完成）',
      (await p.getByRole('button', { name: /录入付款节点|重录付款节点|到账核验|打回/ }).count()) === 0
    );

    // 分页：第 2 页 2 行（page=2&size=10 1-based）
    await p.locator('.n-pagination-item').filter({ hasText: '2' }).first().click();
    await p.locator('.pending-contract-no').filter({ hasText: 'SG-PD11' }).waitFor({ timeout: 5000 });
    const page2Call = pendingCallsOf(mock).findLast(c => new URLSearchParams(c.query).get('page') === '2');
    const page2Q = new URLSearchParams(page2Call?.query ?? '');
    const page2Contracts = await pendingContractNos(p);
    h.check(
      '待核验清单：翻第 2 页（page=2&size=10，余 SG-PD11 → SG-PD12 两行）',
      page2Q.get('page') === '2' &&
        page2Q.get('size') === '10' &&
        (await rows.count()) === 2 &&
        JSON.stringify(page2Contracts) === JSON.stringify(['SG-PD11', 'SG-PD12']),
      `query=${page2Call?.query}, rows=${JSON.stringify(page2Contracts)}`
    );
    await p.locator('.n-pagination-item').filter({ hasText: '1' }).first().click();
    await p.locator('.pending-contract-no').filter({ hasText: 'SG-8K2QPD' }).waitFor({ timeout: 5000 });

    // 行点击 → 订单详情付款核验签（?tab=payment&nodeId= 定位高亮）
    await rows.filter({ hasText: 'SG-8K2QPD' }).locator('.pending-node-name').click();
    await p.waitForURL(url => url.pathname === `/aiplatform/order/${RICH_ORDER_ID}`, { timeout: 15000 });
    const orderJumpUrl = new URL(p.url());
    h.check(
      '待核验行点击：跳订单详情付款核验签并带 tab=payment&nodeId',
      orderJumpUrl.searchParams.get('tab') === 'payment' &&
        orderJumpUrl.searchParams.get('nodeId') === NODE_PARTIAL.id,
      p.url()
    );
    await p.locator('.payment-node-table').waitFor({ timeout: 15000 });
    await p.locator('.payment-node-row--target').waitFor({ timeout: 5000 });
    h.check(
      '待核验行点击：订单付款核验签高亮定位目标节点（二期进度款）',
      (await p.locator('.payment-node-row--target').count()) === 1 &&
        (await p.locator('.payment-node-row--target').innerText()).includes('二期进度款')
    );

    // 项目名可点击 → 项目详情
    await p.goto(`${BASE}${PENDING_PATH}`);
    await pendingRows(p).first().waitFor({ timeout: 15000 });
    await pendingRows(p).first().locator('.pending-project-link').click();
    await p.waitForURL(/\/aiplatform\/project\/7392120209100500010$/, { timeout: 15000 });
    await p.locator('.aiplatform-project-detail-page').waitFor({ timeout: 15000 });
    h.check('待核验清单项目名点击跳项目详情', new URL(p.url()).pathname === '/aiplatform/project/7392120209100500010');

    // 归属账号可点击 → 用户详情
    await p.goto(`${BASE}${PENDING_PATH}`);
    await pendingRows(p).first().waitFor({ timeout: 15000 });
    await pendingRows(p).first().locator('.pending-owner-link').click();
    await p.waitForURL(/\/aiplatform\/user\/7395120209080100001$/, { timeout: 15000 });
    await p.locator('.aiplatform-user-detail-page').waitFor({ timeout: 15000 });
    h.check('待核验清单归属账号点击跳平台用户详情', new URL(p.url()).pathname === '/aiplatform/user/7395120209080100001');

    // 工作台条目口径：?orderId=&nodeId= 高亮目标行
    await p.goto(`${BASE}${PENDING_PATH}?orderId=${RICH_ORDER_ID}&nodeId=${NODE_PARTIAL.id}`);
    const targetPendingRow = p.locator('.pending-payment-row--target');
    await targetPendingRow.waitFor({ timeout: 15000 });
    h.check(
      '待核验清单 ?orderId=&nodeId=（工作台条目口径）高亮定位目标行',
      (await targetPendingRow.count()) === 1 && (await targetPendingRow.innerText()).includes('SG-8K2QPD')
    );

    // 返回 → 工作台
    await p.locator('.pending-payment-back-btn').click();
    await p.waitForURL(url => url.pathname === '/workbench', { timeout: 15000 });
    h.check('待核验清单返回按钮回工作台', new URL(p.url()).pathname === '/workbench');
  });

  // 11b. 空态（空页 200——无待核验节点）
  await withPendingContext({ pending: [] }, async (p, mock) => {
    await p.goto(`${BASE}${PENDING_PATH}`);
    await p.locator('.pending-payment-page').waitFor({ timeout: 15000 });
    await p.locator('.pending-payment-empty').waitFor({ timeout: 10000 });
    h.check(
      '待核验清单空态：空页 200 显示「暂无待核验付款节点」且零行',
      (await p.locator('.pending-payment-empty').innerText()).includes('暂无待核验付款节点') &&
        (await pendingRows(p).count()) === 0
    );
    h.check('待核验清单空态：读口仍发 1 次 GET', pendingCallsOf(mock).length === 1);
  });

  // 11c. 读码门控：无 payment:read → 不发请求、403 无权提示（含权限码）
  await withPendingContext({ permissions: ['admin:aiplatform:order:read'] }, async (p, mock) => {
    await p.goto(`${BASE}${PENDING_PATH}`);
    await p.locator('.pending-payment-denied').waitFor({ timeout: 10000 });
    h.check(
      '待核验清单无 payment:read：403 无权提示含权限码',
      (await p.locator('.pending-payment-denied').innerText()).includes('admin:aiplatform:payment:read')
    );
    h.check('待核验清单无 payment:read：读口零请求', pendingCallsOf(mock).length === 0);
  });

  // 11d. 仅 payment:read：清单可读（不因缺写码不可见），无写按钮、零写请求
  await withPendingContext({ permissions: ['admin:aiplatform:payment:read'] }, async (p, mock) => {
    await p.goto(`${BASE}${PENDING_PATH}`);
    await pendingRows(p).first().waitFor({ timeout: 15000 });
    h.check(
      '待核验清单仅 payment:read：清单正常渲染且无写按钮',
      (await pendingRows(p).count()) === 10 &&
        (await p.getByRole('button', { name: /录入付款节点|重录付款节点|到账核验|打回/ }).count()) === 0
    );
    h.check(
      '待核验清单仅 payment:read：零写请求',
      mock.calls.every(c => !(c.method === 'POST' && c.path.startsWith('/aiplatform')))
    );
  });
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    // 浏览器不关闭会挂住 Node 事件循环（异常路径也要收口）
    if (browser) await browser.close();
    h.summary('aiplatform-payment E2E');
  });
