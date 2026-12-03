/**
 * AI 平台智能体配置 E2E（#69 初建；#118 重设改版）——headless Chrome＋page.route 全量 mock。
 * 覆盖：
 * - 两座（main/executor；无 designer，全程零 /agent-configs/designer 请求）、页面级一次模型配置清单；
 * - 13 件读面（生效值两件＋覆盖标记 tag「已覆盖/枚举默认」＋枚举默认预览＋增强工具开关两件存储态＋写者与时刻/无覆盖行 null）；
 * - 4 件全量 PUT（初始化拉齐；未覆盖字段不误刷覆盖；显式「清空覆盖」按钮回落枚举默认；工具开关编辑随 4 件保存生效）；
 * - 12 件留痕（倒序＋仅变化项＋null 显「（默认）」＋统一 modelConfigKey 一族＋4 件快照回滚）；
 * - 边缘调用点四把（naming/compaction/classification/refinement；无 precheck、全程零 /edge/precheck 请求；窄体仅 {modelConfigKey}＋显式清空覆盖＋收起留痕）；
 * - 工具面（两座槽位、当前只余 main 一行、无 subagent 槽；骨架锁死＋web_search/fetch_url 增强开关即时 PUT＋403 PRJ_036 失败回滚）；
 * - PRJ_034/074/075 写失败透传 toast 且表单保留。
 *
 * 前置：dev server 跑在 :3001（`pnpm dev`）。运行：`node e2e/agent-config.e2e.mjs`。
 */
import { chromium } from 'playwright-core';
import { createHarness, installAiplatformMocks, sleep, waitForMessage } from './support/harness.mjs';
import * as modelConfigFixtures from './support/model-config-fixtures.mjs';
import * as orderFixtures from './support/order-fixtures.mjs';
import * as skillFixtures from './support/skill-fixtures.mjs';

const BASE = 'http://localhost:3001';
const OVERRIDE_PROMPT = skillFixtures.MAIN_OVERRIDE_PROMPT;
const DEFAULT_PROMPT = skillFixtures.MAIN_DEFAULT_PROMPT;
const OVERRIDE_MODEL = skillFixtures.MAIN_OVERRIDE_MODEL;
const NEW_MODEL = 'doubao-flagship';

/** #118 全量替换语义：PUT body 恰 4 件（sorted keys 断言锚）。 */
const FULL_PUT_KEYS = 'fetchUrlEnabled,modelConfigKey,systemPrompt,webSearchEnabled';

const h = createHarness();
let browser = null;

function configGetCount(calls, key) {
  return calls.filter(c => c.method === 'GET' && c.path === `/aiplatform/agent-configs/${key}`).length;
}

function lastConfigPut(calls, key) {
  const call = calls.filter(c => c.method === 'PUT' && c.path === `/aiplatform/agent-configs/${key}`).at(-1);
  return call ? JSON.parse(call.body ?? '{}') : null;
}

function lastEdgePut(calls, key) {
  const call = calls.filter(c => c.method === 'PUT' && c.path === `/aiplatform/agent-configs/edge/${key}`).at(-1);
  return call ? JSON.parse(call.body ?? '{}') : null;
}

function lastToolPut(calls, toolName) {
  const call = calls.filter(c => c.method === 'PUT' && c.path === `/aiplatform/agent-tools/${toolName}`).at(-1);
  return call ? JSON.parse(call.body ?? '{}') : null;
}

async function traceCount(page) {
  return page.locator('.n-timeline-item').count();
}

async function newestTraceText(page) {
  return page.locator('.n-timeline-item').first().textContent();
}

async function chooseModelConfig(page, label) {
  await page.locator('.n-card').first().locator('.n-select').first().click();
  await page.locator('.n-select-menu:visible').last().locator('.n-base-select-option').filter({ hasText: label }).click();
}

async function main() {
  try {
    const res = await fetch(BASE);
    h.check('dev server :3001 可访问', res.ok);
  } catch {
    h.check('dev server :3001 可访问', false, '先跑 pnpm dev（端口必须落 3001）');
    return h.summary('aiplatform-agent-config E2E');
  }

  browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('pageerror', err => console.log('  [pageerror]', err.message.split('\n')[0]));

  const { calls, state } = await installAiplatformMocks(page, {
    order: orderFixtures,
    skill: skillFixtures,
    modelConfig: modelConfigFixtures
  });

  /* ================= 1. 登录 → 菜单「智能体配置」→ 直达配置页（main 座进入即加载） ================= */
  await page.goto(`${BASE}/auth/login`);
  await page.getByPlaceholder('请输入用户名').fill('admin');
  await page.getByPlaceholder('请输入密码').fill('Hcy@2026');
  await page.getByRole('button', { name: /确\s*认/ }).click();
  await page.waitForURL(/aiplatform\/order/, { timeout: 15000 });
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「智能体配置」叶子（动态菜单 240）', menuItemTexts.some(t => t.includes('智能体配置')));

  await page.goto(`${BASE}/aiplatform/agent/config`);
  await page.locator('.n-timeline-item').first().waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/agent/config 且 main 座读面渲染', page.url().includes('/aiplatform/agent/config'));
  h.check('进入即加载 GET /agent-configs/main ＋ /traces', configGetCount(calls, 'main') >= 1);
  h.check('模型配置清单页面级只拉一次', calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/model-configs').length === 1);

  /* ================= 2. 两座四签＋main 读面 13 件完整呈现 ================= */
  const tabTexts = await page.locator('.n-tabs-tab').allTextContents();
  h.check(
    '仅四签：主智能体 / run 执行体 / 边缘调用点 / 工具面（无设计执行体）',
    tabTexts.length === 4 &&
      ['主智能体', 'run 执行体', '边缘调用点', '工具面'].every(label => tabTexts.some(t => t.includes(label))) &&
      !tabTexts.some(t => t.includes('设计执行体')),
    JSON.stringify(tabTexts)
  );

  const editCard = page.locator('.n-card').first();
  const promptTextarea = editCard.locator('textarea').first();
  h.check('systemPrompt 预填＝覆盖原文', (await promptTextarea.inputValue()) === OVERRIDE_PROMPT);

  const modelSelect = editCard.locator('.n-select').first();
  h.check('仅单模型配置下拉（无路由强档下拉）', (await editCard.locator('.n-select').count()) === 1);
  h.check('modelConfigKey 下拉显示已绑定停用配置现值', (await modelSelect.textContent()).includes('旧 Pro 档'));

  await modelSelect.click();
  const configMenu = page.locator('.n-select-menu:visible').last();
  await configMenu.locator('.n-base-select-option').first().waitFor({ timeout: 5000 });
  const disabledOption = configMenu.locator('.n-base-select-option').filter({ hasText: '旧 Pro 档' });
  h.check(
    '配置选项＝显示名＋模型名辅助；停用配置带标且 disabled',
    (await configMenu.textContent()).includes('deepseek-v4-flash-ga-260731') &&
      (await disabledOption.textContent()).includes('已停用') &&
      (await disabledOption.getAttribute('class'))?.includes('n-base-select-option--disabled'),
    JSON.stringify({ disabled: await disabledOption.textContent(), class: await disabledOption.getAttribute('class') })
  );
  await page.keyboard.press('Escape');
  h.check('已绑定停用配置旁挂 warning「已停用」tag', (await editCard.locator('.n-tag', { hasText: '已停用' }).count()) === 1);

  const editCardText = await editCard.textContent();
  h.check(
    '覆盖状态 tag「已覆盖」×2（systemPrompt＋modelConfigKey）＋默认预览（查看默认＋flash）',
    (editCardText.match(/已覆盖/g) ?? []).length === 2 &&
      editCardText.includes('查看默认') &&
      editCardText.includes('flash'),
    editCardText.slice(0, 160)
  );
  h.check(
    '显式「清空覆盖」按钮在场（prompt 与 modelConfigKey 各一）',
    (await editCard.locator('[data-clear-override="systemPrompt"]').count()) === 1 &&
      (await editCard.locator('[data-clear-override="modelConfigKey"]').count()) === 1
  );

  // 增强工具开关两件存储态（webSearchEnabled=true 开 / fetchUrlEnabled=false 关）
  const webSearchSwitch = editCard.locator('[data-tool-switch="webSearchEnabled"] .n-switch');
  const fetchUrlSwitch = editCard.locator('[data-tool-switch="fetchUrlEnabled"] .n-switch');
  h.check(
    '增强工具开关两件存储态呈现（webSearch 开 / fetchUrl 关）',
    (await webSearchSwitch.count()) === 1 &&
      (await fetchUrlSwitch.count()) === 1 &&
      ((await webSearchSwitch.getAttribute('class')) ?? '').includes('n-switch--active') &&
      !((await fetchUrlSwitch.getAttribute('class')) ?? '').includes('n-switch--active')
  );

  // 「查看默认」弹层见枚举默认 prompt 全文
  await editCard.getByText('查看默认').click();
  await page.locator('.n-popover').waitFor({ timeout: 5000 });
  h.check('「查看默认」弹层见枚举默认 prompt 全文', (await page.locator('.n-popover').textContent()).includes(DEFAULT_PROMPT.slice(0, 18)));
  await page.keyboard.press('Escape');
  await sleep(300);

  h.check('最近写者留痕行（operatorName 直读）', editCardText.includes('运营·技能管理员'));
  h.check('保存钮在（agent-config:update 门控下渲染）', (await page.getByRole('button', { name: /保存配置/ }).count()) === 1);
  h.check(
    '四族旧字段（routing/verify/形态开关/decisionHint）DOM 不在场',
    (await page.locator('[data-speedup-section], [data-routing-signal-section]').count()) === 0 &&
      !editCardText.includes('路由强档') &&
      !editCardText.includes('验证在场闸') &&
      !editCardText.includes('决策注入')
  );

  /* ================= 3. main 留痕 12 件初始态：倒序＋仅变化项＋null 显（默认） ================= */
  h.check('main 留痕 2 条（倒序＝最近先）', (await traceCount(page)) === 2, `实际 ${await traceCount(page)} 条`);
  const newestText = await newestTraceText(page);
  h.check(
    '最新痕只渲染变化项（仅 网页抓取：开→关；其余三件未动不显）',
    newestText.includes('网页抓取') &&
      newestText.includes('开') &&
      newestText.includes('关') &&
      !newestText.includes('系统提示词') &&
      !newestText.includes('模型配置') &&
      !newestText.includes('联网搜索'),
    newestText ?? ''
  );
  const oldestText = await page.locator('.n-timeline-item').last().textContent();
  h.check(
    '最旧痕双字段变化＋null 显「（默认）」（prompt＋modelConfigKey；两 flag 未动不显）',
    oldestText.includes('（默认）') &&
      oldestText.includes(OVERRIDE_PROMPT.slice(0, 14)) &&
      oldestText.includes(OVERRIDE_MODEL) &&
      !oldestText.includes('联网搜索') &&
      !oldestText.includes('网页抓取'),
    oldestText ?? ''
  );
  h.check('条目操作者直读＋回滚钮在', oldestText.includes('王建设') && (await page.locator('.n-timeline-item .n-button', { hasText: '回滚' }).count()) === 2);

  /* ================= 4. 保存失败注入：PRJ_034/074/075 透传 toast、表单保留 ================= */
  const mainGetsBeforeSave = configGetCount(calls, 'main');
  await chooseModelConfig(page, '豆包旗舰');
  state.failNextAgentConfigUpdate = true;
  await page.getByRole('button', { name: /保存配置/ }).click();
  const failToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_034')));
  h.check('保存失败 toast 透传 provider message（PRJ_034）', Boolean(failToast), JSON.stringify(failToast));
  await sleep(500);
  h.check('失败后不回读、表单保留', configGetCount(calls, 'main') === mainGetsBeforeSave && (await modelSelect.textContent()).includes('豆包旗舰'));

  state.failNextAgentConfigMissingConfig = true;
  await page.getByRole('button', { name: /保存配置/ }).click();
  const missingToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_074')));
  h.check('缺配置 400 PRJ_074 原样透传且表单保留', Boolean(missingToast) && (await modelSelect.textContent()).includes('豆包旗舰'), JSON.stringify(missingToast));

  state.failNextAgentConfigDisabledConfig = true;
  await page.getByRole('button', { name: /保存配置/ }).click();
  const disabledToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_075')));
  h.check('停用配置 400 PRJ_075 原样透传且表单保留', Boolean(disabledToast) && (await modelSelect.textContent()).includes('豆包旗舰'), JSON.stringify(disabledToast));

  /* ================= 5. 保存成功：4 件全量 PUT（含增强工具开关存储态修改） ================= */
  await fetchUrlSwitch.click(); // 关→开
  await page.getByRole('button', { name: /保存配置/ }).click();
  const savedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已保存') && m.includes('主智能体')));
  h.check('保存成功 toast（座名插值）', Boolean(savedToast), JSON.stringify(savedToast));
  const putBody = lastConfigPut(calls, 'main');
  h.check(
    'PUT body 恰好 4 件全量（prompt 原覆盖、modelConfigKey 新值、webSearch 开、fetchUrl 新开）',
    Boolean(putBody) &&
      Object.keys(putBody).sort().join(',') === FULL_PUT_KEYS &&
      putBody.systemPrompt === OVERRIDE_PROMPT &&
      putBody.modelConfigKey === NEW_MODEL &&
      putBody.webSearchEnabled === true &&
      putBody.fetchUrlEnabled === true,
    putBody ? JSON.stringify(putBody) : 'no PUT call'
  );
  await sleep(500);
  h.check('保存后回读刷新＋fetchUrl 开关存储态生效＋留痕增至 3 条', configGetCount(calls, 'main') === mainGetsBeforeSave + 1 && ((await fetchUrlSwitch.getAttribute('class')) ?? '').includes('n-switch--active') && (await traceCount(page)) === 3);
  const saveTraceText = await newestTraceText(page);
  h.check(
    '新痕渲染 modelConfigKey 与 fetchUrl 变化，未动项不显',
    saveTraceText.includes(OVERRIDE_MODEL) &&
      saveTraceText.includes(NEW_MODEL) &&
      saveTraceText.includes('网页抓取') &&
      !saveTraceText.includes('系统提示词') &&
      !saveTraceText.includes('联网搜索'),
    saveTraceText ?? ''
  );

  /* ================= 6. 显式「清空覆盖」按钮：回落枚举默认＋4 件全量 PUT ================= */
  await editCard.locator('[data-clear-override="systemPrompt"]').click();
  const clearedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('清空') && m.includes('系统提示词')));
  h.check('显式清空 systemPrompt 覆盖 toast', Boolean(clearedToast), JSON.stringify(clearedToast));
  const clearPromptPut = lastConfigPut(calls, 'main');
  h.check(
    '清空覆盖 PUT body 恰好 4 件全量（systemPrompt:null，modelConfigKey 与两开关原样保持）',
    Boolean(clearPromptPut) &&
      Object.keys(clearPromptPut).sort().join(',') === FULL_PUT_KEYS &&
      clearPromptPut.systemPrompt === null &&
      clearPromptPut.modelConfigKey === NEW_MODEL &&
      clearPromptPut.webSearchEnabled === true &&
      clearPromptPut.fetchUrlEnabled === true,
    clearPromptPut ? JSON.stringify(clearPromptPut) : 'no clear PUT'
  );
  await sleep(500);
  h.check(
    '清空覆盖后回读：prompt 回落枚举默认原文、tag 变「枚举默认」、清空按钮消失、留痕 4 条',
    (await promptTextarea.inputValue()) === DEFAULT_PROMPT &&
      (await editCard.locator('.n-tag', { hasText: '枚举默认' }).count()) === 1 &&
      (await editCard.locator('.n-tag', { hasText: '已覆盖' }).count()) === 1 &&
      (await editCard.locator('[data-clear-override="systemPrompt"]').count()) === 0 &&
      (await traceCount(page)) === 4
  );

  /* ================= 7. executor 座：无覆盖行（标记 false、写者与时刻 null）＋初始化拉齐防误覆盖 ================= */
  await page.locator('.n-tabs-tab').filter({ hasText: 'run 执行体' }).click();
  await page.locator('textarea').first().waitFor({ timeout: 10000 });
  await sleep(500);
  h.check('切签加载 GET /agent-configs/executor', configGetCount(calls, 'executor') >= 1);
  const execCard = page.locator('.n-card').first();
  const execCardText = await execCard.textContent();
  h.check(
    'executor 无覆盖行：默认原文＋「枚举默认」×2＋「已覆盖」×0＋无清空覆盖钮＋从未配置＋留痕空态',
    (await execCard.locator('textarea').first().inputValue()) === skillFixtures.EXECUTOR_DEFAULT_PROMPT &&
      (await execCard.locator('.n-tag', { hasText: '枚举默认' }).count()) === 2 &&
      (await execCard.locator('.n-tag', { hasText: '已覆盖' }).count()) === 0 &&
      (await execCard.locator('[data-clear-override]').count()) === 0 &&
      execCardText.includes('从未配置') &&
      (await traceCount(page)) === 0,
    execCardText.slice(0, 160)
  );
  h.check(
    'executor 工具开关存储态双开（无覆盖行缺省 true）',
    ((await execCard.locator('[data-tool-switch="webSearchEnabled"] .n-switch').getAttribute('class')) ?? '').includes('n-switch--active') &&
      ((await execCard.locator('[data-tool-switch="fetchUrlEnabled"] .n-switch').getAttribute('class')) ?? '').includes('n-switch--active')
  );

  // 仅修改 executor 的 modelConfigKey，验证未覆盖的 systemPrompt 不被误覆盖（PUT 传 null）
  await chooseModelConfig(page, '强模型档');
  await page.getByRole('button', { name: /保存配置/ }).click();
  const execSavedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已保存') && m.includes('run 执行体')));
  h.check('executor 保存成功 toast', Boolean(execSavedToast), JSON.stringify(execSavedToast));
  const execPutBody = lastConfigPut(calls, 'executor');
  h.check(
    'executor 4 件全量 PUT：未修改的未覆盖 systemPrompt 保持 null（不误刷覆盖），modelConfigKey=pro，两开关 true',
    Boolean(execPutBody) &&
      Object.keys(execPutBody).sort().join(',') === FULL_PUT_KEYS &&
      execPutBody.systemPrompt === null &&
      execPutBody.modelConfigKey === 'pro' &&
      execPutBody.webSearchEnabled === true &&
      execPutBody.fetchUrlEnabled === true,
    execPutBody ? JSON.stringify(execPutBody) : 'no executor PUT'
  );
  await sleep(500);
  h.check(
    'executor 保存后：modelConfigKey 变「已覆盖」、systemPrompt 仍「枚举默认」、留痕 1 条',
    (await execCard.locator('.n-tag', { hasText: '已覆盖' }).count()) === 1 &&
      (await execCard.locator('.n-tag', { hasText: '枚举默认' }).count()) === 1 &&
      (await traceCount(page)) === 1
  );

  // executor 显式清空 modelConfigKey 覆盖回落 flash
  await execCard.locator('[data-clear-override="modelConfigKey"]').click();
  await waitForMessage(page, msgs => msgs.some(m => m.includes('清空') && m.includes('模型配置')));
  const execClearPut = lastConfigPut(calls, 'executor');
  h.check(
    'executor 显式清空 modelConfigKey 覆盖 PUT 4 件全量（双 null＋双 true）',
    Boolean(execClearPut) &&
      Object.keys(execClearPut).sort().join(',') === FULL_PUT_KEYS &&
      execClearPut.systemPrompt === null &&
      execClearPut.modelConfigKey === null &&
      execClearPut.webSearchEnabled === true &&
      execClearPut.fetchUrlEnabled === true,
    execClearPut ? JSON.stringify(execClearPut) : 'no executor clear PUT'
  );
  await sleep(500);
  h.check(
    'executor 清空后回落 flash＋双「枚举默认」tag＋留痕 2 条',
    (await execCard.locator('.n-select').first().textContent()).includes('flash') &&
      (await execCard.locator('.n-tag', { hasText: '枚举默认' }).count()) === 2 &&
      (await traceCount(page)) === 2
  );

  /* ================= 8. 回 main 座回滚：4 件 old 快照 PUT 写回 ================= */
  await page.locator('.n-tabs-tab').filter({ hasText: '主智能体' }).click();
  await page.locator('.n-timeline-item').first().waitFor({ timeout: 10000 });
  await sleep(500);
  h.check('回签重挂回读（main 痕 4 条）', (await traceCount(page)) === 4, `实际 ${await traceCount(page)} 条`);
  // 最新痕是刚才清空 prompt 的变更（oldSystemPrompt=OVERRIDE_PROMPT, oldModelConfigKey=NEW_MODEL, 两开关 true）
  await page.locator('.n-timeline-item').first().locator('.n-button', { hasText: '回滚' }).click();
  await sleep(300);
  h.check('回滚二次确认弹窗（$dialog.warning）', (await page.locator('.n-dialog').count()) === 1);
  await page.locator('.n-dialog').getByRole('button', { name: /确\s*认/ }).click();
  const rollbackToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已回滚')));
  h.check('回滚成功 toast', Boolean(rollbackToast), JSON.stringify(rollbackToast));
  const rollbackBody = lastConfigPut(calls, 'main');
  h.check(
    '回滚 PUT body 恰好 4 件全量（old 快照写回）',
    Boolean(rollbackBody) &&
      Object.keys(rollbackBody).sort().join(',') === FULL_PUT_KEYS &&
      rollbackBody.systemPrompt === OVERRIDE_PROMPT &&
      rollbackBody.modelConfigKey === NEW_MODEL &&
      rollbackBody.webSearchEnabled === true &&
      rollbackBody.fetchUrlEnabled === true,
    rollbackBody ? JSON.stringify(rollbackBody) : 'no rollback PUT'
  );
  await sleep(500);
  h.check(
    '回滚后回读：prompt 恢复覆盖原文＋「已覆盖」×2＋留痕 5 条',
    (await page.locator('textarea').first().inputValue()) === OVERRIDE_PROMPT &&
      (await page.locator('.n-card').first().locator('.n-tag', { hasText: '已覆盖' }).count()) === 2 &&
      (await traceCount(page)) === 5
  );
  h.check('多次切签仍共享页面级一次模型配置清单', calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/model-configs').length === 1);

  /* ================= 9. 边缘调用点：四把含 refinement 删 precheck＋窄写 {modelConfigKey}＋显式清空 ================= */
  await page.locator('.n-tabs-tab').filter({ hasText: '边缘调用点' }).click();
  const namingCard = page.locator('[data-edge-key="naming"]');
  await namingCard.waitFor({ timeout: 10000 });
  await sleep(500);
  const edgePaneText = await page.locator('.n-tab-pane').textContent();
  h.check(
    '边缘四把纵排（项目取名 / 上下文压缩 / 入口分类 / 候选经验提炼；无技能预检）',
    (await page.locator('[data-edge-key]').count()) === 4 &&
      ['项目取名', '上下文压缩', '入口分类', '候选经验提炼'].every(label => edgePaneText.includes(label)) &&
      !edgePaneText.includes('技能预检'),
    edgePaneText.slice(0, 160)
  );
  h.check(
    '边缘四块各加载 GET config＋traces（含 refinement）',
    skillFixtures.EDGE_KEYS.every(
      key =>
        calls.some(c => c.method === 'GET' && c.path === `/aiplatform/agent-configs/edge/${key}`) &&
        calls.some(c => c.method === 'GET' && c.path === `/aiplatform/agent-configs/edge/${key}/traces`)
    )
  );
  h.check('边缘窄面板仅一模型配置下拉（无 prompt/工具开关）', (await namingCard.locator('.n-select').count()) === 1 && (await namingCard.locator('textarea').count()) === 0);

  const refinementCard = page.locator('[data-edge-key="refinement"]');
  h.check(
    'refinement 未覆盖：代码缺省 tag＋从未配置＋无清空覆盖钮',
    ((await refinementCard.textContent()) ?? '').includes('从未配置') &&
      (await refinementCard.locator('.n-tag', { hasText: '代码缺省' }).count()) === 1 &&
      (await refinementCard.locator('[data-clear-override]').count()) === 0
  );

  h.check('边缘留痕默认收起', (await namingCard.locator('.n-timeline-item').count()) === 0);
  await namingCard.getByText('变更留痕', { exact: true }).click();
  await namingCard.locator('.n-timeline-item').first().waitFor({ timeout: 5000 });
  const edgeTraceText = await namingCard.locator('.n-timeline-item').first().textContent();
  h.check(
    '展开留痕渲染 modelConfigKey old/new＋操作者',
    edgeTraceText.includes('模型配置') && edgeTraceText.includes('（默认）') && edgeTraceText.includes('pro') && edgeTraceText.includes('运营·智能体管理员'),
    edgeTraceText ?? ''
  );

  const namingSelect = namingCard.locator('.n-select');
  await namingSelect.click();
  await page.locator('.n-base-select-option:visible').filter({ hasText: '豆包旗舰' }).click();
  await namingCard.getByRole('button', { name: /保存配置/ }).click();
  await sleep(500);
  const edgePutBody = lastEdgePut(calls, 'naming');
  h.check(
    '边缘写命令体严格仅 {modelConfigKey}',
    Boolean(edgePutBody) && Object.keys(edgePutBody).join(',') === 'modelConfigKey' && edgePutBody.modelConfigKey === 'doubao-flagship',
    edgePutBody ? JSON.stringify(edgePutBody) : 'no edge PUT'
  );

  // 边缘显式清空覆盖按钮
  await namingCard.locator('[data-clear-override="modelConfigKey"]').click();
  await sleep(500);
  const edgeClearBody = lastEdgePut(calls, 'naming');
  h.check(
    '边缘显式清空覆盖写 {modelConfigKey:null}',
    Boolean(edgeClearBody) && Object.keys(edgeClearBody).join(',') === 'modelConfigKey' && edgeClearBody.modelConfigKey === null,
    edgeClearBody ? JSON.stringify(edgeClearBody) : 'no edge clear PUT'
  );
  h.check(
    '边缘清空后回读 flash＋代码缺省 tag',
    (await namingSelect.textContent()).includes('flash') && (await namingCard.locator('.n-tag', { hasText: '代码缺省' }).count()) === 1
  );

  /* ================= 10. 工具面签：只余 main 一行（无 subagent）＋web_search/fetch_url 开关 ================= */
  await page.locator('.n-tabs-tab').filter({ hasText: '工具面' }).click();
  await page.locator('.n-data-table-tbody .n-data-table-tr').first().waitFor({ timeout: 15000 });
  await sleep(500);
  const blockTitles = await page.locator('.n-tab-pane .n-card .n-card-header__main').allTextContents();
  h.check(
    '工具面当前只余 main 一行（主智能体；无子智能体槽）',
    blockTitles.length === 1 && blockTitles[0].includes('主智能体') && !blockTitles.some(b => b.includes('子智能体')),
    JSON.stringify(blockTitles)
  );
  const toolPaneText = await page.locator('.n-tab-pane').textContent();
  h.check('kind tag 端侧映射（骨架/增强）', toolPaneText.includes('骨架') && toolPaneText.includes('增强'));

  const skeletonRow = page.locator('.n-data-table-tr').filter({ hasText: 'ask_user' });
  h.check('骨架行 switch disabled 恒开', (await skeletonRow.locator('.n-switch--disabled.n-switch--active').count()) === 1);

  const webSearchRow = page.locator('.n-data-table-tr').filter({ hasText: 'web_search' });
  const fetchUrlRow = page.locator('.n-data-table-tr').filter({ hasText: 'fetch_url' });
  h.check(
    '增强件挂载态与 main 配置存储态同源（经步骤 5 开启后双开）',
    (await webSearchRow.locator('.n-switch--active').count()) === 1 && (await fetchUrlRow.locator('.n-switch--active').count()) === 1
  );
  h.check('增强行 switch 可操作（toggle 码门控下 enabled）', (await fetchUrlRow.locator('.n-switch:not(.n-switch--disabled)').count()) === 1);

  // 即时关 fetch_url → PUT {enabled:false}
  await fetchUrlRow.locator('.n-switch').click();
  const toggleToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('fetch_url') && m.includes('关闭')));
  h.check('开关成功 toast（工具名＋目标态）', Boolean(toggleToast), JSON.stringify(toggleToast));
  const toggleBody = lastToolPut(calls, 'fetch_url');
  h.check('开关 PUT body＝{enabled:false}（受控即时写、无确认弹窗）', Boolean(toggleBody) && toggleBody.enabled === false, JSON.stringify(toggleBody));
  await sleep(500);
  h.check('成功后清单回读（fetch_url 视觉态变为关）', (await fetchUrlRow.locator('.n-switch--active').count()) === 0);

  // 开关失败注入：403 PRJ_036 透传＋受控值回滚
  state.failNextAgentToolToggle = true;
  await webSearchRow.locator('.n-switch').click();
  const toggleFailToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_036')));
  h.check('开关失败 toast 透传 provider message（PRJ_036）', Boolean(toggleFailToast), JSON.stringify(toggleFailToast));
  await sleep(500);
  h.check('失败回滚：受控开关视觉态不动（web_search 仍开）', (await webSearchRow.locator('.n-switch--active').count()) === 1);

  /* ================= 11. 全局零退役端点请求 ================= */
  h.check(
    '全程零 designer 与 precheck 请求',
    !calls.some(c => c.path.includes('/agent-configs/designer') || c.path.includes('/edge/precheck')),
    JSON.stringify(calls.filter(c => c.path.includes('designer') || c.path.includes('precheck')))
  );
}

main()
  .catch(err => {
    console.error('E2E 执行异常：', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (browser) await browser.close();
    h.summary('aiplatform-agent-config E2E');
  });
