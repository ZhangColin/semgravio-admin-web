/**
 * AI 平台资源面域 E2E（#108 验收）——headless Chrome（playwright-core 系统 channel，免下载浏览器）
 * + page.route 全量 mock（fixtures 派生自 /v3/api-docs，见 support/resource-fixtures.mjs）。
 *
 * 覆盖验收（#108，BFF #128 镜像 aiplatform #489／ADR-0045）：
 * 大盘六面（host 三字节＋path 对账锚＋使用率／docker 四类计数＋体量〔十进制基一位小数〕／
 * orphans 无主计数／lostWorkspaceCount 在册失联计数＋出口＝一键回收注／sampledAt 新鲜度
 * 「采样于 N 分钟前」／lastSweep 最近清扫留痕 operator 两列＋四类计数）；
 * null＝缺测≠0＝真零两态分示（dockerUnreachable→docker 八列「缺测」tag、host/orphans 两态不动；
 * neverSampled→host·docker·orphans 整面「采样中」＋sampledAt「未采样」；sweep 收编后 orphans
 * 呈现真零「0」而非缺测）；lastSweepNone→「从未手动清扫」；
 * 手动清扫（sweep 码门控按钮＋$dialog 确认语义〔无主收编·在册/宽限不动·不消费可回收口径〕＋
 * 回执 modal：回执头 operator/graceLine/计数＋items 逐项处置表〔SWEPT/SKIPPED/FAILED tag 分色＋
 * skipReason 三因端侧映射〔SWEPT/FAILED 恒 '-'〕＋resourceCreatedAt 在册项 null '-'〕＋关弹窗
 * 回读大盘〔lastSweep 定格＋orphans 清零真零〕）；registryReachable=false＝一刀未动警示
 * （计数全零＋items 空态，如实呈报不重试）；failNextSweep＝500 WSP_002 走 onError 透传 toast。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/resource.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as resourceFixtures from './support/resource-fixtures.mjs';

const BASE = 'http://localhost:3001';
/** 页内六面锚（host/docker/orphans/lost/sampled/lastSweep——两态分示断言的范围限定）。 */
const HOST = '.host-face';
const DOCKER = '.docker-face';
const ORPHANS = '.orphans-face';
const LOST = '.lost-face';
const LAST_SWEEP = '.last-sweep-face';

const h = createHarness();

/** 浏览器引用提升（main 的 finally 要收口关闭；不关闭会挂住 node 事件循环）。 */
let browser = null;

/** ISO/本地 ISO 形 → 本地时区 'YYYY-MM-DD HH:mm:ss'（镜像页侧 formatDateTime 折算）。 */
const pad = n => String(n).padStart(2, '0');
function localFmt(text) {
  const d = new Date(text);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

async function main() {
  // ---- 前置：dev server 须在 :3001（CORS 只放行 3001，残留旧 server 会顺延 3002） ----
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-resource E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  // order fixtures 一并挂载（域间关联先例）；#134 起登录默认落 /workbench
  const { calls, state } = await installAiplatformMocks(page, { order: orderFixtures, resource: resourceFixtures });

  /** 页头刷新钮（回读大盘各态靶统一入口）。 */
  const refresh = () => page.getByRole('button', { name: /刷\s*新/ }).click();

  /* ================= 1. 登录 → 侧栏「资源面」菜单 → 直达资源面页 ================= */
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
  h.check('侧栏渲染「资源面」叶子（V25 种子 300）', menuItemTexts.some(t => t.includes('资源面')));
  // 菜单→路由跳转与 addRoute 时序竞态（#58 坑与定案）——直达 URL 规避
  await page.goto(`${BASE}/aiplatform/resource`);
  await page.locator(HOST).waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/resource 且大盘渲染', page.url().includes('/aiplatform/resource'));
  h.check('初始一次 overview GET（纯读库观测面）',
    calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/resources/overview').length === 1);

  /* ================= 2. 大盘六面（正常采样档全契约呈现） ================= */
  // host 面：path 对账锚＋三字节（df -h 1024 基）＋使用率（used/total 派生）
  const host = page.locator(HOST);
  h.check('host 面：测量锚路径 /var/lib/docker', (await host.getByText('/var/lib/docker', { exact: true }).count()) > 0);
  h.check('host 面：总量 500 GB／已用 200 GB／可用 300 GB',
    (await host.getByText('500 GB', { exact: true }).count()) > 0 &&
      (await host.getByText('200 GB', { exact: true }).count()) > 0 &&
      (await host.getByText('300 GB', { exact: true }).count()) > 0);
  h.check('host 面：使用率 40%（used/total 派生）', (await host.getByText('40%', { exact: true }).count()) > 0);
  // docker 面：四类计数＋体量（docker 显示同基十进制、保留一位小数）
  const docker = page.locator(DOCKER);
  h.check('docker 面：镜像 12／4.4 GB', (await docker.getByText('4.4 GB', { exact: true }).count()) > 0 && (await docker.getByText('12', { exact: true }).count()) > 0);
  h.check('docker 面：容器 8／2.1 GB＋本地卷 9／12.9 GB＋Build Cache 20／3.2 GB',
    (await docker.getByText('2.1 GB', { exact: true }).count()) > 0 &&
      (await docker.getByText('12.9 GB', { exact: true }).count()) > 0 &&
      (await docker.getByText('3.2 GB', { exact: true }).count()) > 0);
  // orphans 面：无主计数非零档＋在册失联计数＋出口＝一键回收注（不得当无主自动清）
  const orphans = page.locator(ORPHANS);
  h.check('orphans 面：无主容器 1／无主卷 1', (await orphans.getByText('1', { exact: true }).count()) >= 2);
  const lost = page.locator(LOST);
  h.check('在册失联面：失联计数 2＋出口＝一键回收注（在册≠无主）',
    (await lost.getByText('2', { exact: true }).count()) > 0 && (await lost.getByText(/一键回收/).count()) > 0);
  // sampledAt 新鲜度标注（3 分钟档——fixtures 相对 now 动态生成）
  h.check('大盘头：采样于 3 分钟前（新鲜度标注）', (await page.getByText(/采样于\s*3\s*分钟前/).count()) > 0);
  // lastSweep 面：操作者两列＋收编/跳过计数＋清扫时刻（本地折算）
  const lastSweep = page.locator(LAST_SWEEP);
  h.check('lastSweep 面：操作者两列（陈运营）＋时刻（本地折算）',
    (await lastSweep.getByText('陈运营').count()) > 0 && (await lastSweep.getByText(localFmt('2026-11-13T08:00:00')).count()) > 0);
  h.check('lastSweep 面：收编 1 容器＋1 卷、跳过 3、未成 0',
    (await lastSweep.getByText('1', { exact: true }).count()) >= 2 && (await lastSweep.getByText('3', { exact: true }).count()) > 0 && (await lastSweep.getByText('0', { exact: true }).count()) > 0);

  /* ================= 3. docker 不可达轮：docker 八列「缺测」、host/orphans 两态不动 ================= */
  state.dockerUnreachable = true;
  await refresh();
  await sleep(400);
  h.check('缺测轮：docker 面 8 列「缺测」tag（null＝缺测）', (await docker.getByText('缺测').count()) === 8);
  h.check('缺测轮：host 面不动（仍 500 GB）', (await host.getByText('500 GB', { exact: true }).count()) > 0);
  h.check('缺测轮：orphans 面不动（仍 1/1 真值）', (await orphans.getByText('1', { exact: true }).count()) >= 2);
  h.check('缺测轮：「采样于」新鲜度照常（docker 缺测≠未采样）', (await page.getByText(/采样于\s*3\s*分钟前/).count()) > 0);
  state.dockerUnreachable = false;

  /* ================= 4. 从未采样（首个扫描窗内）：整面「采样中」＋sampledAt「未采样」 ================= */
  state.neverSampled = true;
  await refresh();
  await sleep(400);
  h.check('未采样轮：host/docker/orphans 三面「采样中」占位',
    (await host.getByText('采样中').count()) > 0 && (await docker.getByText('采样中').count()) > 0 && (await orphans.getByText('采样中').count()) > 0);
  h.check('未采样轮：sampledAt 呈现「未采样」而非零/缺测', (await page.getByText('未采样', { exact: true }).count()) > 0);
  state.neverSampled = false;

  /* ================= 5. lastSweep null：「从未手动清扫」如实空态 ================= */
  state.lastSweepNone = true;
  await refresh();
  await sleep(400);
  h.check('从未清扫档：呈现「从未手动清扫」', (await lastSweep.getByText('从未手动清扫').count()) > 0);
  state.lastSweepNone = false;
  await refresh();
  await sleep(400);
  h.check('恢复档：lastSweep 回到陈运营痕（翻转复位确认）', (await lastSweep.getByText('陈运营').count()) > 0);

  /* ================= 6. 手动清扫：确认语义 → 逐项处置回执 → 关窗回读大盘 ================= */
  await page.getByRole('button', { name: /手动清扫/ }).click();
  await sleep(300);
  // $dialog 确认语义：无主收编＋在册（含休眠保卷）/宽限窗不动＋不消费「可回收」口径
  h.check('清扫确认框：收编语义＋在册/宽限不动提示', (await page.getByText(/无主/).count()) > 0 && (await page.getByText(/宽限/).count()) > 0);
  await page.getByRole('button', { name: /确\s*认/ }).click();
  // 回执特有锚（确认框文案无「逐项处置」——规避关闭中确认框的残留命中）
  const receiptModal = page.locator('.n-modal:visible');
  await receiptModal.getByText(/逐项处置/).waitFor({ timeout: 10000 });
  // 回执头：操作者＋宽限线＋计数（收编 1/1、跳过 3、未成 1）
  h.check('回执头：操作者 E2E Mock＋宽限线随行', (await receiptModal.getByText('E2E Mock').count()) > 0 && (await receiptModal.getByText(/宽限线/).count()) > 0);
  h.check('回执头：计数 1/1/3/1（与 items 逐项一致）',
    (await receiptModal.getByText('1', { exact: true }).count()) >= 2 && (await receiptModal.getByText('3', { exact: true }).count()) > 0);
  // items 逐项处置：SWEPT/SKIPPED/FAILED 标签色分示＋skipReason 三因映射＋null 恒 '-'
  h.check('items：处置标签三态（已收编/跳过/删除未成）齐',
    (await receiptModal.getByText('已收编', { exact: true }).count()) === 2 &&
      (await receiptModal.getByText('跳过', { exact: true }).count()) === 3 &&
      (await receiptModal.getByText('删除未成', { exact: true }).count()) === 1);
  h.check('items：跳过原因三因齐（在册/宽限窗内/时刻不可读）',
    (await receiptModal.getByText('在册', { exact: true }).count()) > 0 &&
      (await receiptModal.getByText('宽限窗内', { exact: true }).count()) > 0 &&
      (await receiptModal.getByText('时刻不可读', { exact: true }).count()) > 0);
  h.check('items：SWEPT/FAILED 行跳过原因恒「-」占位（只有跳过才有原因）',
    (await receiptModal.locator('.sweep-items').getByText('-', { exact: true }).count()) >= 4);
  h.check('items：资源类映射（容器/卷）＋资源名 mono＋创建时刻本地折算',
    (await receiptModal.locator('.sweep-items').getByText('ws-7394120209100500099').count()) > 0 &&
      (await receiptModal.locator('.sweep-items').getByText('容器', { exact: true }).count()) > 0 &&
      (await receiptModal.locator('.sweep-items').getByText('卷', { exact: true }).count()) > 0 &&
      (await receiptModal.locator('.sweep-items').getByText(localFmt('2026-11-13T08:40:00')).count()) > 0);
  // 关弹窗 → 回读大盘：lastSweep 定格（受理者痕）＋orphans 清零（真零呈现——非缺测）
  await receiptModal.getByRole('button', { name: /知道了/ }).click();
  await sleep(400);
  h.check('清扫后回读：lastSweep 定格为本次受理者（E2E Mock）', (await lastSweep.getByText('E2E Mock').count()) > 0);
  h.check('清扫后回读：orphans 呈现真零「0」（≠缺测 tag）',
    (await orphans.getByText('0', { exact: true }).count()) >= 2 && (await orphans.getByText('缺测').count()) === 0);

  /* ================= 7. 库不可达轮：一刀未动如实呈报（警示＋计数全零＋items 空态） ================= */
  state.sweepRegistryUnreachable = true;
  await page.getByRole('button', { name: /手动清扫/ }).click();
  await sleep(300);
  await page.getByRole('button', { name: /确\s*认/ }).click();
  // 空态轮不渲染 items 表——锚回执特有的「逐项处置」节标题（两态回执共有的稳定锚）
  await receiptModal.getByText(/逐项处置/).waitFor({ timeout: 10000 });
  h.check('库不可达：警示「一刀未动·如实呈报·不重试」', (await receiptModal.getByText(/一刀未动/).count()) > 0);
  h.check('库不可达：计数全零＋items 空态', (await receiptModal.getByText('无处置项').count()) > 0);
  await receiptModal.getByRole('button', { name: /知道了/ }).click();
  await sleep(400);

  /* ================= 8. docker CLI 失败 500 WSP_002：onError 透传 toast（不留痕定格） ================= */
  state.failNextSweep = true;
  await page.getByRole('button', { name: /手动清扫/ }).click();
  await sleep(300);
  await page.getByRole('button', { name: /确\s*认/ }).click();
  const errToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('WSP_002')));
  h.check('清扫失败：500 WSP_002 透传 toast', Boolean(errToast), errToast?.join(' | '));
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    // 浏览器不关闭会挂住 node 事件循环（异常路径也要收口）
    if (browser) await browser.close();
    h.summary('aiplatform-resource E2E');
  });
