/**
 * AI 平台模型配置域 E2E（#111——#554 改名整体替换模型档位域脚本，无兼容期）——headless Chrome
 * ＋ page.route 全量 mock（fixtures 派生自 admin HEAD DTO，见 support/model-config-fixtures.mjs）。
 *
 * 唯一 seam＝既有 mock E2E harness：页面外部行为＋HTTP 请求体，不触组件内部。
 * 覆盖：改名（菜单/路由/端点/载荷 configKey）＋thinkingEnabled 深度思考开关一族（列/表单/留痕）
 * ＋#128 输入模态（列标签/空数组「未填」/表单多选标签增删与自定义/创建显式数组/更新清空显式
 * [] 与未修改携带当前数组/留痕 old→new 与回滚预填、旧 null 按清空）＋候选队列抽屉（增缺省队尾/
 * 改缺省原地/删压实/最后候选 409 PRJ_092/回执＝整队列/编排留痕）。
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/model-config.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as providerAccountFixtures from './support/provider-account-fixtures.mjs';
import * as modelConfigFixtures from './support/model-config-fixtures.mjs';

const BASE = 'http://localhost:3001';
const ROW = '.n-data-table-tbody .n-data-table-tr';

const h = createHarness();
let browser = null;

/** 行定位器（按 configKey 锚定——键即寻址）。 */
function rowByKey(page, configKey) {
  return page.locator(ROW).filter({ hasText: configKey });
}

async function main() {
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-model-config E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, {
    order: orderFixtures,
    providerAccount: providerAccountFixtures,
    modelConfig: modelConfigFixtures
  });

  /* ================= 1. 登录 → 动态菜单「模型配置」（V27 改名 280）→ 直达配置页 ================= */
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
  h.check('侧栏渲染「模型配置」叶子（V27 改名 280，id 不变）', menuTexts.some(t => t.includes('模型配置')));
  h.check('旧「模型档位」菜单名不在场', menuTexts.every(t => !t.includes('模型档位')));

  // 菜单→路由跳转与 addRoute 时序竞态（#58 坑与定案）——直达 URL 规避
  await page.goto(`${BASE}/aiplatform/model/config`);
  await page.locator(ROW).first().waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/model/config 且列表渲染', page.url().includes('/aiplatform/model/config'));

  /* ================= 2. 清单契约字段渲染（无分页全量直灌＋thinkingEnabled 列） ================= */
  h.check('全量 4 行直灌（无分页）', (await page.locator(ROW).count()) === 4, `实际 ${await page.locator(ROW).count()} 行`);
  const listCall = calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/model-configs').at(-1);
  h.check('清单走 /model-configs 且无分页参数（全量直灌）', Boolean(listCall) && (listCall?.query === '' || listCall?.query === null), listCall?.query);
  h.check('无分页器渲染', (await page.locator('.n-pagination').count()) === 0);

  const flashRow = rowByKey(page, 'flash');
  h.check('configKey mono 列（flash）', String(await flashRow.getByText('flash', { exact: true }).first().getAttribute('class')).includes('font-mono'));
  h.check('modelName mono 列', String(await flashRow.getByText('deepseek-v4-flash-ga-260731').getAttribute('class')).includes('font-mono'));
  h.check('displayName null 回落 configKey（灰显）', String(await flashRow.getByText('flash', { exact: true }).last().getAttribute('class')).includes('text-gray-400'));
  h.check('flash 最近写者（陈运营）', (await flashRow.getByText('陈运营').count()) > 0);
  h.check('flash 深度思考开态 tag（thinkingEnabled=true）', (await flashRow.locator('.n-tag', { hasText: '开' }).count()) > 0);
  const seedRow = rowByKey(page, 'doubao-flagship');
  h.check('种子行操作者占位（-）', (await seedRow.getByText('-', { exact: true }).count()) > 0);
  h.check('种子行深度思考关态 tag', (await seedRow.locator('.n-tag', { hasText: '关' }).count()) > 0);
  const disabledRow = rowByKey(page, 'legacy-pro');
  h.check('停用配置如实呈现（停用 tag）', (await disabledRow.locator('.n-tag', { hasText: '停用' }).count()) > 0);
  // #128 输入模态列：标签渲染＋空数组「未填」
  const flagshipRow = rowByKey(page, 'doubao-flagship');
  h.check(
    '清单输入模态标签（doubao-flagship text/image）',
    (await flagshipRow.locator('.n-tag', { hasText: 'text' }).count()) > 0 &&
      (await flagshipRow.locator('.n-tag', { hasText: 'image' }).count()) > 0
  );
  h.check('空数组输入模态显示「未填」（pro）', (await rowByKey(page, 'pro').getByText('未填', { exact: true }).count()) > 0);

  /* ================= 3. 创建配置：先建供应商账号再挂配置（400 PRJ_071 透传）→ 成功刷新 ================= */
  await page.getByRole('button', { name: /创建配置/ }).click();
  const modal = page.locator('.n-modal');
  await modal.getByText('创建配置').first().waitFor({ timeout: 5000 });
  h.check('空表单确认禁用', await modal.getByRole('button', { name: /确认创建/ }).isDisabled());
  await modal.getByPlaceholder('必填，运营短名，如 flash / pro').fill('lite');
  await modal.getByPlaceholder('必填，如 volcengine（先建供应商账号再挂配置）').fill('missing-provider');
  await modal.getByPlaceholder('必填，供应商账号侧 Model ID，如 doubao-seed-1-6-250615').fill('deepseek-v4-lite');
  await modal.getByPlaceholder('选填；留空＝清空显示名，回落语义键展示').fill('轻量档');
  h.check('创建表单停用语义随注', (await modal.getByText('停用配置不可作新绑定，既有引用保留').count()) > 0);
  h.check('创建表单深度思考语义随注（缺省关）', (await modal.getByText('缺省关＝不拖慢首 token').count()) > 0);
  await modal.getByRole('button', { name: /确认创建/ }).click();
  const missingProviderToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_071')));
  h.check('供应商账号不存在 400 PRJ_071 透传 toast', Boolean(missingProviderToast));
  h.check('失败保持创建弹窗可修正', (await modal.getByText('创建配置').count()) > 0);
  const failedCreate = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/model-configs').at(-1);
  h.check('失败命令体原样发出（前端不预校验供应商账号存在性）', failedCreate?.body?.includes('missing-provider'), failedCreate?.body);
  const failedCreateBody = failedCreate?.body ? JSON.parse(failedCreate.body) : null;
  h.check(
    '创建命令体始终显式携带 inputModalities 数组（空＝[]，不省略）',
    Array.isArray(failedCreateBody?.inputModalities) && failedCreateBody.inputModalities.length === 0,
    failedCreate?.body
  );

  await modal.getByPlaceholder('必填，如 volcengine（先建供应商账号再挂配置）').fill('deepseek');
  // #128 输入模态多选标签：预置项＋自定义值；可增删——加 text、加自定义 audio，再删 text，留 audio
  const createModalityItem = modal.locator('.n-form-item').filter({ hasText: '输入模态' });
  h.check(
    '创建表单输入模态字段＋空＝未填语义随注',
    (await createModalityItem.count()) === 1 && (await createModalityItem.getByText('空＝未填（当作不支持看图）').count()) > 0
  );
  const createModalityInput = createModalityItem.locator('input').first();
  await createModalityItem.locator('.n-base-selection').click();
  await createModalityInput.fill('text');
  await createModalityInput.press('Enter');
  await sleep(200);
  await createModalityInput.fill('audio');
  await createModalityInput.press('Enter');
  await sleep(200);
  h.check('输入模态可加预置值与自定义值（text/audio）', (await createModalityItem.locator('.n-tag__content').allTextContents()).join(',') === 'text,audio');
  await createModalityItem.locator('.n-tag').filter({ hasText: 'text' }).locator('.n-tag__close').click();
  await sleep(200);
  h.check('输入模态标签可删（剩 audio）', (await createModalityItem.locator('.n-tag__content').allTextContents()).join(',') === 'audio');
  // 点表单标题收起下拉菜单（否则菜单浮层遮挡确认按钮）
  await modal.getByText('创建配置').first().click();
  await sleep(200);
  await modal.getByRole('button', { name: /确认创建/ }).click();
  const createdToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('配置已创建')));
  h.check('创建成功 toast（回执不消费）', Boolean(createdToast));
  const createCall = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/model-configs').at(-1);
  const createBody = createCall?.body ? JSON.parse(createCall.body) : null;
  h.check(
    'POST 命令体全量六肢（enabled 显式 true＋thinkingEnabled 缺省 false＋inputModalities 显式数组）',
    createBody?.configKey === 'lite' && createBody?.providerKey === 'deepseek' && createBody?.modelName === 'deepseek-v4-lite' && createBody?.displayName === '轻量档' && createBody?.enabled === true && createBody?.thinkingEnabled === false && Array.isArray(createBody?.inputModalities) && createBody.inputModalities.join(',') === 'audio',
    createCall?.body
  );
  await sleep(600);
  h.check('新行入清单＋写者落痕', (await rowByKey(page, 'lite').getByText('轻量档').count()) > 0 && (await rowByKey(page, 'lite').getByText('E2E Mock').count()) > 0);

  /* ================= 4. 更新配置：三肢终态替换＋displayName 空＝清空＋双开关显式传 ================= */
  await rowByKey(page, 'doubao-flagship').getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option', { hasText: '编辑' }).click();
  await modal.getByText('编辑配置').first().waitFor({ timeout: 5000 });
  h.check('更新 configKey 固定显（无输入框）', (await modal.getByText('doubao-flagship').count()) > 0 && (await modal.getByPlaceholder('必填，运营短名，如 flash / pro').count()) === 0);
  h.check('providerKey/modelName/displayName 预填现值',
    (await modal.getByPlaceholder('必填，如 volcengine（先建供应商账号再挂配置）').inputValue()) === 'volcengine' &&
      (await modal.getByPlaceholder('必填，供应商账号侧 Model ID，如 doubao-seed-1-6-250615').inputValue()) === 'doubao-seed-1-6-250615' &&
      (await modal.getByPlaceholder('选填；留空＝清空显示名，回落语义键展示').inputValue()) === '豆包旗舰'
  );
  h.check('enabled 开关预填（开）＋thinkingEnabled 预填（关）', (await modal.locator('.n-switch.n-switch--active').count()) === 1);
  const updateModalityItem = modal.locator('.n-form-item').filter({ hasText: '输入模态' });
  h.check(
    '编辑表单预填当前输入模态（text/image）',
    (await updateModalityItem.locator('.n-tag__content').allTextContents()).join(',') === 'text,image'
  );
  h.check('displayName 空＝清空回落表单明示', (await modal.getByText('留空即清空（非保持现值）').count()) > 0);
  await modal.getByPlaceholder('必填，如 volcengine（先建供应商账号再挂配置）').fill('deepseek');
  await modal.getByPlaceholder('必填，供应商账号侧 Model ID，如 doubao-seed-1-6-250615').fill('deepseek-v4-pro');
  await modal.getByPlaceholder('选填；留空＝清空显示名，回落语义键展示').fill('');
  // 两开关各点一次：enabled 开→关、thinkingEnabled 关→开（显式翻转才入体）
  const switches = modal.locator('.n-switch');
  await switches.nth(0).click();
  await switches.nth(1).click();
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const putCall = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/model-configs/doubao-flagship').at(-1);
  const putBody = putCall?.body ? JSON.parse(putCall.body) : null;
  h.check(
    'PUT 命令体：指向终态替换＋displayName null 清空＋enabled/thinkingEnabled 显式翻转＋未修改 inputModalities 提交当前数组',
    putBody?.providerKey === 'deepseek' &&
      putBody?.modelName === 'deepseek-v4-pro' &&
      putBody?.displayName === null &&
      putBody?.enabled === false &&
      putBody?.thinkingEnabled === true &&
      Array.isArray(putBody?.inputModalities) &&
      putBody.inputModalities.join(',') === 'text,image',
    putCall?.body
  );
  const savedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('配置已保存')));
  h.check('更新成功 toast（回执不消费）', Boolean(savedToast));
  await sleep(600);
  const updatedRow = rowByKey(page, 'doubao-flagship');
  h.check('刷新后新指向入列', (await updatedRow.getByText('deepseek-v4-pro').count()) > 0);
  h.check('清空显示名后回落 configKey 灰显', String(await updatedRow.getByText('doubao-flagship', { exact: true }).last().getAttribute('class')).includes('text-gray-400'));
  h.check('停用配置新态入列', (await updatedRow.locator('.n-tag', { hasText: '停用' }).count()) > 0);
  h.check('深度思考开态新值入列', (await updatedRow.locator('.n-tag', { hasText: '开' }).count()) > 0);
  h.check(
    '未修改输入模态保存后标签保留（text/image）',
    (await updatedRow.locator('.n-tag', { hasText: 'text' }).count()) > 0 &&
      (await updatedRow.locator('.n-tag', { hasText: 'image' }).count()) > 0
  );

  /* ================= 4b. 清空输入模态：提交显式 []（不归一 null/省略）→ 清单显「未填」 ================= */
  await rowByKey(page, 'doubao-flagship').getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option', { hasText: '编辑' }).click();
  await modal.getByText('编辑配置').first().waitFor({ timeout: 5000 });
  const clearModalityItem = modal.locator('.n-form-item').filter({ hasText: '输入模态' });
  h.check(
    '再次编辑仍预填当前模态（text/image）',
    (await clearModalityItem.locator('.n-tag__content').allTextContents()).join(',') === 'text,image'
  );
  await clearModalityItem.locator('.n-base-selection').hover();
  await sleep(200);
  await clearModalityItem.locator('.n-base-clear').click({ force: true });
  await sleep(200);
  h.check('输入模态可清空（标签全空）', (await clearModalityItem.locator('.n-tag__content').count()) === 0);
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const clearedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('配置已保存')));
  h.check('清空模态保存成功 toast', Boolean(clearedToast));
  const clearCall = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/model-configs/doubao-flagship').at(-1);
  const clearBody = clearCall?.body ? JSON.parse(clearCall.body) : null;
  h.check(
    '清空输入模态提交显式 []（字段在场、数组空、不归一 null/省略）',
    Boolean(clearBody) &&
      Object.prototype.hasOwnProperty.call(clearBody, 'inputModalities') &&
      Array.isArray(clearBody.inputModalities) &&
      clearBody.inputModalities.length === 0,
    clearCall?.body
  );
  await sleep(600);
  h.check('清空后清单行显「未填」', (await rowByKey(page, 'doubao-flagship').getByText('未填', { exact: true }).count()) > 0);

  /* ================= 5. 删除：绑定引用 409 PRJ_073 透传＋竞态注入＋删成刷新 ================= */
  const dialog = page.locator('.n-dialog');
  const boundRow = page.locator(ROW).filter({ has: page.getByText('pro', { exact: true }) });
  await boundRow.getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option', { hasText: '删除' }).click();
  await dialog.getByText('删除配置').waitFor({ timeout: 5000 });
  h.check('删除确认框：键名对账＋停用指路', (await dialog.getByText('pro').count()) > 0 && (await dialog.getByText('临时下线请改用停用').count()) > 0);
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const boundToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_073')));
  h.check('被绑定引用 409 PRJ_073 透传 toast', Boolean(boundToast));
  await sleep(500);
  h.check('被拒后行留列（pro）', (await boundRow.count()) > 0);

  state.failNextConfigDelete = true;
  await rowByKey(page, 'lite').getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option', { hasText: '删除' }).click();
  await dialog.getByText('删除配置').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const raceToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_073')));
  h.check('竞态注入 409 PRJ_073 透传 toast', Boolean(raceToast));
  await sleep(500);
  h.check('竞态被拒后行留列（lite）', (await rowByKey(page, 'lite').count()) > 0);

  await rowByKey(page, 'lite').getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option', { hasText: '删除' }).click();
  await dialog.getByText('删除配置').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const deletedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('配置已删除')));
  h.check('删成 toast＋DELETE 端点命中', Boolean(deletedToast) && calls.some(c => c.method === 'DELETE' && c.path === '/aiplatform/model-configs/lite'));
  await sleep(600);
  h.check('删后行消失、清单回 4 行', (await rowByKey(page, 'lite').count()) === 0 && (await page.locator(ROW).count()) === 4);

  /* ================= 6. 留痕 drawer：时间倒序＋per-trace 回滚（行在＝编辑预填旧值） ================= */
  const drawer = page.locator('.n-drawer');
  await rowByKey(page, 'flash').getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option:visible', { hasText: '留痕' }).click();
  await drawer.getByText('配置变更留痕').first().waitFor({ timeout: 10000 });
  await sleep(600);
  h.check('留痕走 GET traces', calls.some(c => c.method === 'GET' && c.path === '/aiplatform/model-configs/flash/traces'));
  let timelineItems = drawer.locator('.n-timeline-item');
  h.check('flash 两痕全量（时间倒序）', (await timelineItems.count()) === 2, `实际 ${await timelineItems.count()} 痕`);
  const upgradeTrace = timelineItems.filter({ hasText: 'deepseek-v3-flash-250101' }).first();
  h.check('升版痕 old→new 模型名', (await upgradeTrace.getByText('deepseek-v4-flash-ga-260731').count()) > 0);
  h.check('升版痕深度思考开关翻转可见（关→开）', (await upgradeTrace.getByText('深度思考').count()) > 0);
  h.check('清显示名痕 null 如实呈「（无）」', (await upgradeTrace.getByText('（无）').count()) > 0);
  h.check(
    '升版痕输入模态 old→new 变化项可见（text → text、image）',
    (await upgradeTrace.getByText('输入模态').count()) > 0 && (await upgradeTrace.getByText('text、image').count()) > 0
  );
  const createTrace = timelineItems.filter({ hasText: '创建' }).first();
  h.check('创建痕标注（old 全 null）＋无回滚钮', (await createTrace.getByText('创建', { exact: true }).count()) > 0 && (await createTrace.getByRole('button', { name: /回\s*滚/ }).count()) === 0);
  h.check(
    '创建痕输入模态 old null 呈「（无）」→ text',
    (await createTrace.getByText('输入模态').count()) > 0 && (await createTrace.getByText('text', { exact: true }).count()) > 0
  );

  await upgradeTrace.getByRole('button', { name: /回\s*滚/ }).click();
  await modal.getByText('编辑配置').first().waitFor({ timeout: 5000 });
  h.check('回滚预填旧值 providerKey/modelName/displayName',
    (await modal.getByPlaceholder('必填，如 volcengine（先建供应商账号再挂配置）').inputValue()) === 'deepseek' &&
      (await modal.getByPlaceholder('必填，供应商账号侧 Model ID，如 doubao-seed-1-6-250615').inputValue()) === 'deepseek-v3-flash-250101' &&
      (await modal.getByPlaceholder('选填；留空＝清空显示名，回落语义键展示').inputValue()) === '旧快模型'
  );
  h.check('回滚双开关按旧值预填（enabled 开＋thinkingEnabled 关）', (await modal.locator('.n-switch.n-switch--active').count()) === 1);
  const rollbackModalityItem = modal.locator('.n-form-item').filter({ hasText: '输入模态' });
  h.check(
    '回滚预填旧快照输入模态（仅旧值 text，不含当前 image）',
    (await rollbackModalityItem.locator('.n-tag__content').allTextContents()).join(',') === 'text'
  );
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const rollbackCall = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/model-configs/flash').at(-1);
  const rollbackBody = rollbackCall?.body ? JSON.parse(rollbackCall.body) : null;
  h.check(
    '回滚链 PUT body＝该痕 old 六件（含旧输入模态数组）',
    rollbackBody?.providerKey === 'deepseek' &&
      rollbackBody?.modelName === 'deepseek-v3-flash-250101' &&
      rollbackBody?.displayName === '旧快模型' &&
      rollbackBody?.enabled === true &&
      rollbackBody?.thinkingEnabled === false &&
      Array.isArray(rollbackBody?.inputModalities) &&
      rollbackBody.inputModalities.join(',') === 'text',
    rollbackCall?.body
  );
  await waitForMessage(page, msgs => msgs.some(m => m.includes('配置已保存')));
  await sleep(600);
  h.check('回滚后行入新事实（旧模型/旧显示名）', (await rowByKey(page, 'flash').getByText('deepseek-v3-flash-250101').count()) > 0 && (await rowByKey(page, 'flash').getByText('旧快模型').count()) > 0);
  h.check(
    '回滚后输入模态新事实入列（仅 text，image 不再在）',
    (await rowByKey(page, 'flash').getByText('text', { exact: true }).count()) > 0 &&
      (await rowByKey(page, 'flash').getByText('image', { exact: true }).count()) === 0
  );
  timelineItems = drawer.locator('.n-timeline-item');
  h.check(
    '写成功后留痕同步回读（3 痕、最新 E2E Mock 含输入模态变化项）',
    (await timelineItems.count()) === 3 &&
      (await timelineItems.first().getByText('E2E Mock').count()) > 0 &&
      (await timelineItems.first().getByText('输入模态').count()) > 0
  );
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 7. 留痕跨行存活：行删后删除痕仍在，回滚＝创建按旧值预填重建 ================= */
  await rowByKey(page, 'legacy-pro').getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option:visible', { hasText: '留痕' }).click();
  await drawer.getByText('配置变更留痕').first().waitFor({ timeout: 10000 });
  await sleep(600);
  h.check('legacy-pro 初始两痕（停用→创建）', (await drawer.locator('.n-timeline-item').count()) === 2);
  const legacyDisableTrace = drawer.locator('.n-timeline-item').first();
  h.check(
    '旧痕 oldInputModalities null 如实呈「（无）」→ text',
    (await legacyDisableTrace.getByText('输入模态').count()) > 0 && (await legacyDisableTrace.getByText('（无）').count()) > 0
  );
  // 回滚旧 null 输入模态按清空预填（不保留现值、不把 null 传回表单）——取消弹窗不改数据
  await legacyDisableTrace.getByRole('button', { name: /回\s*滚/ }).click();
  await modal.getByText('编辑配置').first().waitFor({ timeout: 5000 });
  const legacyRollbackModality = modal.locator('.n-form-item').filter({ hasText: '输入模态' });
  h.check(
    '回滚旧 null 输入模态按清空预填（空标签，非现值 text）',
    (await legacyRollbackModality.locator('.n-tag__content').count()) === 0
  );
  await modal.getByRole('button', { name: /取\s*消/ }).click();
  await sleep(400);

  // 模拟并行运营在抽屉开着时删除同一行：DOM 触发绕开抽屉遮罩，仍走完整 UI 删除链；
  // 延迟清单回读让删除痕先可达，钉住「行已删即走创建」的竞态窗口（review 回归）。
  await rowByKey(page, 'legacy-pro').getByRole('button', { name: /操\s*作/ }).dispatchEvent('click');
  const drawerDeleteOption = page.locator('.n-dropdown-option', { hasText: '删除' });
  await drawerDeleteOption.waitFor({ state: 'visible', timeout: 5000 });
  await drawerDeleteOption.click();
  await dialog.getByText('删除配置').waitFor({ timeout: 5000 });
  state.delayNextConfigList = true;
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  await waitForMessage(page, msgs => msgs.some(m => m.includes('配置已删除')));
  await drawer.locator('.n-timeline-item').filter({ hasText: '删除' }).first().waitFor({ timeout: 5000 });
  h.check('删除成功即同步移除本地行（不等清单回读）', (await rowByKey(page, 'legacy-pro').count()) === 0);
  timelineItems = drawer.locator('.n-timeline-item');
  h.check('删除痕入列且留痕跨行存活（3 痕）', (await timelineItems.count()) === 3, `实际 ${await timelineItems.count()} 痕`);
  const deleteTrace = timelineItems.first();
  h.check('删除痕标注（new 全 null）', (await deleteTrace.getByText('删除', { exact: true }).count()) > 0);
  h.check(
    '删除痕输入模态 old→new null 呈「（无）」',
    (await deleteTrace.getByText('输入模态').count()) > 0 && (await deleteTrace.getByText('（无）').count()) > 0
  );
  h.check('删除痕有回滚钮（旧终值可重建）', (await deleteTrace.getByRole('button', { name: /回\s*滚/ }).count()) > 0);

  await deleteTrace.getByRole('button', { name: /回\s*滚/ }).click();
  await modal.getByText('创建配置').first().waitFor({ timeout: 5000 });
  h.check('行已删回滚走创建而非 PUT', calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/model-configs/legacy-pro').length === 0);
  h.check('重建 configKey 固定显（痕主体定格）', (await modal.getByText('legacy-pro').count()) > 0 && (await modal.getByPlaceholder('必填，运营短名，如 flash / pro').count()) === 0);
  h.check('重建按旧值预填三肢',
    (await modal.getByPlaceholder('必填，如 volcengine（先建供应商账号再挂配置）').inputValue()) === 'volcengine' &&
      (await modal.getByPlaceholder('必填，供应商账号侧 Model ID，如 doubao-seed-1-6-250615').inputValue()) === 'doubao-pro-1-250k-230615' &&
      (await modal.getByPlaceholder('选填；留空＝清空显示名，回落语义键展示').inputValue()) === '旧 Pro 档'
  );
  h.check('重建 enabled 按旧值预填（停用）', (await modal.locator('.n-switch.n-switch--active').count()) === 0);
  await modal.getByRole('button', { name: /确认创建/ }).click();
  const recreateCall = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/model-configs').at(-1);
  const recreateBody = recreateCall?.body ? JSON.parse(recreateCall.body) : null;
  h.check(
    '重建 POST body＝删除痕 old 六件＋configKey（含旧输入模态数组）',
    recreateBody?.configKey === 'legacy-pro' &&
      recreateBody?.providerKey === 'volcengine' &&
      recreateBody?.modelName === 'doubao-pro-1-250k-230615' &&
      recreateBody?.displayName === '旧 Pro 档' &&
      recreateBody?.enabled === false &&
      recreateBody?.thinkingEnabled === false &&
      Array.isArray(recreateBody?.inputModalities) &&
      recreateBody.inputModalities.join(',') === 'text',
    recreateCall?.body
  );
  await waitForMessage(page, msgs => msgs.some(m => m.includes('配置已创建')));
  await sleep(600);
  const recreatedRow = rowByKey(page, 'legacy-pro');
  h.check('重建行回清单且停用态保留', (await recreatedRow.getByText('旧 Pro 档').count()) > 0 && (await recreatedRow.locator('.n-tag', { hasText: '停用' }).count()) > 0);
  h.check('重建行输入模态按删除痕旧值恢复（text）', (await recreatedRow.locator('.n-tag', { hasText: 'text' }).count()) > 0);
  h.check('重建留新痕（创建痕最近先）', (await drawer.locator('.n-timeline-item').first().getByText('创建', { exact: true }).count()) > 0);
  await drawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 8. 候选队列抽屉：队列呈现＋增缺省队尾＋改缺省原地＋删压实＋整队列回执 ================= */
  const candidateDrawer = page.locator('.n-drawer');
  await rowByKey(page, 'flash').getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option', { hasText: '候选' }).click();
  await candidateDrawer.getByText('候选队列').first().waitFor({ timeout: 10000 });
  await sleep(600);
  h.check('候选清单走 GET /model-configs/flash/candidates', calls.some(c => c.method === 'GET' && c.path === '/aiplatform/model-configs/flash/candidates'));
  let queueRows = candidateDrawer.locator('.n-data-table-tbody .n-data-table-tr');
  h.check('flash 两候选直灌（priority 升序）', (await queueRows.count()) === 2, `实际 ${await queueRows.count()} 行`);
  h.check('主备＝前两名 tag（主/备）', (await candidateDrawer.locator('.n-tag', { hasText: '主' }).count()) > 0 && (await candidateDrawer.locator('.n-tag', { hasText: '备' }).count()) > 0);
  h.check('空队列语义提示随注', (await candidateDrawer.getByText('空队列时配置行现列即隐式首选候选').count()) > 0);

  // 增：priority 留空＝追加队尾（body priority null）
  await candidateDrawer.getByRole('button', { name: /新增候选/ }).click();
  await modal.getByText('新增候选').first().waitFor({ timeout: 5000 });
  h.check('增表单空确认禁用', await modal.getByRole('button', { name: /确认新增/ }).isDisabled());
  h.check('增缺省＝追加队尾随注', (await modal.getByText('留空＝追加队尾').count()) > 0);
  await modal.getByPlaceholder('必填，供应商账号键，如 deepseek-2（先建供应商账号行）').fill('moonshot');
  await modal.getByPlaceholder('必填，供应商账号侧 Model ID；供应商账号×模型名在队列内唯一').fill('moonshot-v1-8k');
  await modal.getByRole('button', { name: /确认新增/ }).click();
  const addToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('候选已入队')));
  h.check('增成功 toast', Boolean(addToast));
  const addCall = calls.filter(c => c.method === 'POST' && c.path === '/aiplatform/model-configs/flash/candidates').at(-1);
  const addBody = addCall?.body ? JSON.parse(addCall.body) : null;
  h.check(
    '增 POST body：priority null＝追加队尾＋enabled 显式 true',
    addBody?.providerKey === 'moonshot' && addBody?.modelName === 'moonshot-v1-8k' && addBody?.priority === null && addBody?.enabled === true,
    addCall?.body
  );
  await sleep(500);
  queueRows = candidateDrawer.locator('.n-data-table-tbody .n-data-table-tr');
  h.check('回执＝整队列直接替换（3 行、新候选落队尾 priority 3）', (await queueRows.count()) === 3 && (await queueRows.nth(2).getByText('moonshot-v1-8k').count()) > 0);

  // 改：priority 留空＝原地不动（body priority null）；停用第二候选（行级 enabled 翻转）
  await queueRows.nth(1).getByRole('button', { name: /编\s*辑/ }).click();
  await modal.getByText('编辑候选').first().waitFor({ timeout: 5000 });
  h.check('改缺省＝原地不动随注', (await modal.getByText('留空＝原地不动').count()) > 0);
  h.check('改表单预填现值（providerKey/modelName）',
    (await modal.getByPlaceholder('必填，供应商账号键，如 deepseek-2（先建供应商账号行）').inputValue()) === 'volcengine' &&
      (await modal.getByPlaceholder('必填，供应商账号侧 Model ID；供应商账号×模型名在队列内唯一').inputValue()) === 'deepseek-v4-flash-ga-260731'
  );
  await modal.locator('.n-switch').click();
  await modal.getByRole('button', { name: /确认保存/ }).click();
  const candidateUpdatedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('候选已保存')));
  h.check('改成功 toast', Boolean(candidateUpdatedToast));
  const updateCall = calls.filter(c => c.method === 'PUT' && c.path === '/aiplatform/model-configs/flash/candidates/2').at(-1);
  const updateBody = updateCall?.body ? JSON.parse(updateCall.body) : null;
  h.check(
    '改 PUT body：priority null＝原地＋enabled 显式 false',
    updateBody?.providerKey === 'volcengine' && updateBody?.modelName === 'deepseek-v4-flash-ga-260731' && updateBody?.enabled === false && updateBody?.priority === null,
    updateCall?.body
  );
  await sleep(500);
  queueRows = candidateDrawer.locator('.n-data-table-tbody .n-data-table-tr');
  h.check('改后行级停用入列（回执整队列刷新）', (await queueRows.nth(1).locator('.n-tag', { hasText: '停用' }).count()) > 0);

  // 删：队尾候选删除→压实；回执＝整队列
  await queueRows.nth(2).getByRole('button', { name: /删\s*除/ }).click();
  await dialog.getByText('删除候选').waitFor({ timeout: 5000 });
  h.check('删除确认框：身份对账＋最后候选指路', (await dialog.getByText('moonshot-v1-8k').count()) > 0 && (await dialog.getByText('最后一个候选不可删').count()) > 0);
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const candidateDeletedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('候选已删除')));
  h.check('删成 toast＋DELETE 挂 priority 路径段', Boolean(candidateDeletedToast) && calls.some(c => c.method === 'DELETE' && c.path === '/aiplatform/model-configs/flash/candidates/3'));
  await sleep(500);
  queueRows = candidateDrawer.locator('.n-data-table-tbody .n-data-table-tr');
  h.check('删后队列压实回 2 行（回执整队列刷新）', (await queueRows.count()) === 2);

  // 留痕签：编排留痕时间线（新增/删除/启停痕如实呈现）
  await candidateDrawer.locator('.n-tabs-tab', { hasText: '留痕' }).click();
  await sleep(600);
  h.check('编排留痕走 GET /candidates/traces', calls.some(c => c.method === 'GET' && c.path === '/aiplatform/model-configs/flash/candidates/traces'));
  const candidateTraces = candidateDrawer.locator('.n-timeline-item');
  h.check('编排留痕入列（增/改/删三动各留痕）', (await candidateTraces.count()) >= 5, `实际 ${await candidateTraces.count()} 痕`);
  h.check('删除痕标注（new 全 null）', (await candidateTraces.first().getByText('删除', { exact: true }).count()) > 0);
  await candidateDrawer.locator('.n-base-close').first().click();
  await sleep(400);

  /* ================= 9. 最后一个候选不可删：409 PRJ_092 透传 ================= */
  const proRow = page.locator(ROW).filter({ has: page.getByText('pro', { exact: true }) });
  await proRow.getByRole('button', { name: /操\s*作/ }).click();
  await page.locator('.n-dropdown-option', { hasText: '候选' }).click();
  await candidateDrawer.getByText('候选队列').first().waitFor({ timeout: 10000 });
  await sleep(600);
  queueRows = candidateDrawer.locator('.n-data-table-tbody .n-data-table-tr');
  h.check('pro 单候选在列', (await queueRows.count()) === 1);
  await queueRows.first().getByRole('button', { name: /删\s*除/ }).click();
  await dialog.getByText('删除候选').waitFor({ timeout: 5000 });
  await dialog.getByRole('button', { name: /确\s*认/ }).click();
  const lastCandidateToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_092')));
  h.check('最后一个候选 409 PRJ_092 透传 toast（前端不预判）', Boolean(lastCandidateToast));
  await sleep(500);
  h.check('被拒后候选留列', (await candidateDrawer.locator('.n-data-table-tbody .n-data-table-tr').count()) === 1);
  await candidateDrawer.locator('.n-base-close').first().click();
  await sleep(400);

  await sleep(200);
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
    h.summary('aiplatform-model-config E2E');
  });
