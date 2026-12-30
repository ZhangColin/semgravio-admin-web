/**
 * AI 平台智能体配置 E2E（#69 初建；#118 重设改版；#127 追平 #122）——headless Chrome＋page.route 全量 mock。
 * 覆盖：
 * - 两座（main/executor；无 designer，全程零 /agent-configs/designer 请求）、页面级一次模型配置清单；
 * - 23 件读面（prompt/model 生效值＋安全审核开关＋三生成上限生效值/覆盖标记/代码缺省预览 0／180／500000000＋两工具开关存储态＋写者与时刻）；
 * - 8 件全量 PUT（初始化拉齐；未覆盖且等于默认传 null；0 显式保留为 0；空输入传 null；未修改的安全开关与上限携带当前值；
 *   小数输入层拦截＋后端 400 PRJ_093 原文透传；PRJ_034/074/075 失败透传）；
 * - 单字段清空覆盖（任意清空均发 8 件全量、其余字段保持已保存当前值）；
 * - 20 件留痕（倒序＋仅变化项＋（默认）＋上限 0 显不限＋新增四组字段＋8 件旧快照回滚；边缘同形且新件恒缺省态不显示为变化）；
 * - 边缘调用点四把（naming/compaction/classification/refinement；无 precheck；窄体仅 {modelConfigKey}＋显式清空覆盖）；
 * - 工具面两行槽位（标题直读 slotName、不硬编码清单；main＋executor 同名增强工具各自独立；loading 按槽位隔离互不串）；
 *   槽位写口 PUT /agent-tools/{slot}/{toolName} 体含 {enabled}；成功 toast＋清单回读；失败透传 PRJ_034/035/036/037 且受控开关不回弹；
 *   骨架锁死；缺 agent-config:write 码时增强工具禁用（#135 工具开关并入该写码）。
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

/** #127 全量替换语义：PUT body 恰好 8 件（sorted keys 断言锚）。 */
const FULL_PUT_KEYS =
  'durationLimitMinutes,fetchUrlEnabled,modelConfigKey,promptTokensLimit,roundsLimit,safetyCheckEnabled,systemPrompt,webSearchEnabled';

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

function lastToolPut(calls, slot, toolName) {
  const call = calls.filter(c => c.method === 'PUT' && c.path === `/aiplatform/agent-tools/${slot}/${toolName}`).at(-1);
  return call ? JSON.parse(call.body ?? '{}') : null;
}

function hasAllPutKeys(body) {
  return Boolean(body) && Object.keys(body).sort().join(',') === FULL_PUT_KEYS;
}

function limitInput(card, key) {
  return card.locator(`[data-limit-input="${key}"] input`);
}

function slotScope(page, slot) {
  return page.locator(`[data-tool-slot="${slot}"]`);
}

function toolRow(scope, toolName) {
  return scope.locator('.n-data-table-tr').filter({ hasText: toolName });
}

async function traceCount(page) {
  return page.locator('.n-timeline-item').count();
}

async function traceTextAt(page, index) {
  return (await page.locator('.n-timeline-item').nth(index).textContent()) ?? '';
}

async function newestTraceText(page) {
  return traceTextAt(page, 0);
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
  await page.waitForURL(/\/workbench/, { timeout: 15000 });
  await page.locator('[role=menuitem], [role=treeitem]').first().waitFor({ timeout: 10000 });
  // #134 登录默认落 /workbench（AI 平台目录非当前路径默认折叠）——展开后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('AI 平台', { exact: true }).first().click();
  await sleep(300);
  // #135 二级目录分组：展开「平台配置」目录后再断言叶子菜单在场
  await page.locator('#__GLOBAL_SIDER_MENU__').getByText('平台配置', { exact: true }).first().click();
  await sleep(300);
  const menuItemTexts = await page.locator('[role=menuitem], [role=treeitem]').allTextContents();
  h.check('侧栏渲染「智能体配置」叶子（动态菜单 240）', menuItemTexts.some(t => t.includes('智能体配置')));

  await page.goto(`${BASE}/aiplatform/agent/config`);
  await page.locator('.n-timeline-item').first().waitFor({ timeout: 15000 });
  h.check('落 /aiplatform/agent/config 且 main 座读面渲染', page.url().includes('/aiplatform/agent/config'));
  h.check('进入即加载 GET /agent-configs/main ＋ /traces', configGetCount(calls, 'main') >= 1);
  h.check(
    '模型配置清单页面级只拉一次',
    calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/model-configs').length === 1
  );

  /* ================= 2. 两座四签＋main 读面 23 件完整呈现 ================= */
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

  // 覆盖标记：main＝prompt/model/safety/rounds/duration 已覆盖（5）＋promptTokens 枚举默认（1）
  h.check(
    'main 覆盖标记：已覆盖×5（prompt/model/安全开关/轮数/时长）＋枚举默认×1（提示词 Token）',
    (await editCard.locator('.n-tag', { hasText: '已覆盖' }).count()) === 5 &&
      (await editCard.locator('.n-tag', { hasText: '枚举默认' }).count()) === 1,
    `已覆盖=${await editCard.locator('.n-tag', { hasText: '已覆盖' }).count()} 枚举默认=${await editCard.locator('.n-tag', { hasText: '枚举默认' }).count()}`
  );
  h.check(
    '显式「清空覆盖」按钮：prompt/model/安全开关/轮数/时长在场，提示词 Token（枚举默认）不在场',
    (await editCard.locator('[data-clear-override="systemPrompt"]').count()) === 1 &&
      (await editCard.locator('[data-clear-override="modelConfigKey"]').count()) === 1 &&
      (await editCard.locator('[data-clear-override="safetyCheckEnabled"]').count()) === 1 &&
      (await editCard.locator('[data-clear-override="roundsLimit"]').count()) === 1 &&
      (await editCard.locator('[data-clear-override="durationLimitMinutes"]').count()) === 1 &&
      (await editCard.locator('[data-clear-override="promptTokensLimit"]').count()) === 0
  );

  // 安全审核开关存储态＝显式关（false），旁挂已覆盖 tag＋清空覆盖钮
  const safetySwitch = editCard.locator('[data-safety-switch="safetyCheckEnabled"] .n-switch');
  h.check(
    '内容安全审核开关＝显式关（false）且已覆盖（清空覆盖钮在场）',
    (await safetySwitch.count()) === 1 &&
      !((await safetySwitch.getAttribute('class')) ?? '').includes('n-switch--active') &&
      (await editCard.locator('[data-safety-switch="safetyCheckEnabled"]').textContent()).includes('已覆盖')
  );

  // 三上限生效值＋代码缺省预览（0／180／500000000）
  const roundsInput = limitInput(editCard, 'roundsLimit');
  const durationInput = limitInput(editCard, 'durationLimitMinutes');
  const promptTokensInput = limitInput(editCard, 'promptTokensLimit');
  h.check(
    '三上限生效值预填（轮数 300／时长 0 显式不限／提示词 Token 500000000）',
    (await roundsInput.inputValue()) === '300' &&
      (await durationInput.inputValue()) === '0' &&
      (await promptTokensInput.inputValue()) === '500000000',
    JSON.stringify({
      rounds: await roundsInput.inputValue(),
      duration: await durationInput.inputValue(),
      tokens: await promptTokensInput.inputValue()
    })
  );
  const roundsFieldText = (await editCard.locator('[data-limit-field="roundsLimit"]').textContent()) ?? '';
  const durationFieldText = (await editCard.locator('[data-limit-field="durationLimitMinutes"]').textContent()) ?? '';
  const tokensFieldText = (await editCard.locator('[data-limit-field="promptTokensLimit"]').textContent()) ?? '';
  h.check(
    '三上限后端默认预览（0／180／500000000）＋覆盖标记区分',
    roundsFieldText.includes('清空覆盖后回落 0') &&
      roundsFieldText.includes('已覆盖') &&
      durationFieldText.includes('清空覆盖后回落 180') &&
      durationFieldText.includes('已覆盖') &&
      tokensFieldText.includes('清空覆盖后回落 500000000') &&
      tokensFieldText.includes('枚举默认'),
    JSON.stringify({ roundsFieldText, durationFieldText, tokensFieldText })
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

  const editCardText = await editCard.textContent();
  h.check('最近写者留痕行（operatorName 直读）', editCardText.includes('运营·技能管理员'));
  h.check('保存钮在（agent-config:update 门控下渲染）', (await page.getByRole('button', { name: /保存配置/ }).count()) === 1);
  h.check(
    '四族旧字段（routing/verify/形态开关/decisionHint）DOM 不在场',
    (await page.locator('[data-speedup-section], [data-routing-signal-section]').count()) === 0 &&
      !editCardText.includes('路由强档') &&
      !editCardText.includes('验证在场闸') &&
      !editCardText.includes('决策注入')
  );

  /* ================= 3. main 留痕 20 件初始态：倒序＋仅变化项＋（默认）/不限 ================= */
  h.check('main 留痕 4 条（倒序＝最近先）', (await traceCount(page)) === 4, `实际 ${await traceCount(page)} 条`);
  const newestText = await newestTraceText(page);
  h.check(
    '最新痕只渲染变化项：安全开关 开→关＋网页抓取 开→关＋时长上限（默认）→不限',
    newestText.includes('内容安全审核') &&
      newestText.includes('开') &&
      newestText.includes('关') &&
      newestText.includes('网页抓取') &&
      newestText.includes('时长上限（分钟）') &&
      newestText.includes('（默认）') &&
      newestText.includes('不限') &&
      !newestText.includes('轮数上限') &&
      !newestText.includes('提示词 Token 上限') &&
      !newestText.includes('系统提示词') &&
      !newestText.includes('模型配置') &&
      !newestText.includes('联网搜索'),
    newestText
  );
  const secondText = await traceTextAt(page, 1);
  h.check(
    '次新痕仅提示词 Token 上限 500000000→（默认）',
    secondText.includes('提示词 Token 上限') &&
      secondText.includes('500000000') &&
      secondText.includes('（默认）') &&
      !secondText.includes('内容安全审核') &&
      !secondText.includes('轮数上限') &&
      !secondText.includes('时长上限'),
    secondText
  );
  const thirdText = await traceTextAt(page, 2);
  h.check(
    '第三条痕仅轮数上限（默认）→300',
    thirdText.includes('轮数上限') &&
      thirdText.includes('（默认）') &&
      thirdText.includes('300') &&
      !thirdText.includes('提示词 Token') &&
      !thirdText.includes('内容安全审核') &&
      !thirdText.includes('时长上限') &&
      !thirdText.includes('网页抓取'),
    thirdText
  );
  const oldestText = await traceTextAt(page, 3);
  h.check(
    '最旧痕双字段变化＋null 显「（默认）」（prompt＋modelConfigKey；其余未动不显）',
    oldestText.includes('（默认）') &&
      oldestText.includes(OVERRIDE_PROMPT.slice(0, 14)) &&
      oldestText.includes(OVERRIDE_MODEL) &&
      !oldestText.includes('联网搜索') &&
      !oldestText.includes('网页抓取') &&
      !oldestText.includes('内容安全审核') &&
      !oldestText.includes('上限'),
    oldestText
  );
  h.check('条目操作者直读＋回滚钮在', oldestText.includes('王建设') && (await page.locator('.n-timeline-item .n-button', { hasText: '回滚' }).count()) === 4);

  /* ================= 4. 小数输入层拦截＋保存失败注入：PRJ_034/074/075/093 透传 toast、表单保留 ================= */
  await chooseModelConfig(page, '豆包旗舰');

  await roundsInput.fill('1.5');
  await sleep(200);
  const afterDecimalFill = await roundsInput.inputValue();
  h.check(
    '小数在输入层拦截（轮数输入拒绝 1.5，值保持原数字）',
    afterDecimalFill === '300' && !afterDecimalFill.includes('.'),
    `实际值=${afterDecimalFill}`
  );

  const mainGetsBeforeSave = configGetCount(calls, 'main');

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

  state.failNextAgentConfigDecimalLimit = true;
  await page.getByRole('button', { name: /保存配置/ }).click();
  const decimalToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_093')));
  h.check(
    '生成上限小数 400 PRJ_093 原文透传且表单保留',
    Boolean(decimalToast) && (await modelSelect.textContent()).includes('豆包旗舰') && (await roundsInput.inputValue()) === '300',
    JSON.stringify(decimalToast)
  );

  /* ================= 5. 保存成功：8 件全量 PUT（未修改安全开关/上限携带当前值） ================= */
  await fetchUrlSwitch.click(); // 关→开
  await page.getByRole('button', { name: /保存配置/ }).click();
  const savedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已保存') && m.includes('主智能体')));
  h.check('保存成功 toast（座名插值）', Boolean(savedToast), JSON.stringify(savedToast));
  const putBody = lastConfigPut(calls, 'main');
  h.check(
    'PUT body 恰好 8 件全量（prompt 原覆盖、model 新值、两工具开关、安全开关保持 false、轮数 300、时长 0、提示词 Token null）',
    hasAllPutKeys(putBody) &&
      putBody.systemPrompt === OVERRIDE_PROMPT &&
      putBody.modelConfigKey === NEW_MODEL &&
      putBody.webSearchEnabled === true &&
      putBody.fetchUrlEnabled === true &&
      putBody.safetyCheckEnabled === false &&
      putBody.roundsLimit === 300 &&
      putBody.durationLimitMinutes === 0 &&
      putBody.promptTokensLimit === null,
    putBody ? JSON.stringify(putBody) : 'no PUT call'
  );
  await sleep(500);
  h.check(
    '保存后回读刷新＋fetchUrl 开关存储态生效＋留痕增至 5 条',
    configGetCount(calls, 'main') === mainGetsBeforeSave + 1 &&
      ((await fetchUrlSwitch.getAttribute('class')) ?? '').includes('n-switch--active') &&
      (await traceCount(page)) === 5
  );
  const saveTraceText = await newestTraceText(page);
  h.check(
    '新痕渲染 modelConfigKey 与网页抓取变化，未动项（安全/上限/提示词/联网）不显',
    saveTraceText.includes(OVERRIDE_MODEL) &&
      saveTraceText.includes(NEW_MODEL) &&
      saveTraceText.includes('网页抓取') &&
      !saveTraceText.includes('系统提示词') &&
      !saveTraceText.includes('联网搜索') &&
      !saveTraceText.includes('内容安全审核') &&
      !saveTraceText.includes('轮数上限') &&
      !saveTraceText.includes('时长上限') &&
      !saveTraceText.includes('提示词 Token'),
    saveTraceText
  );

  /* ================= 6. 显式「清空覆盖」：回落枚举默认＋8 件全量 PUT ================= */
  await editCard.locator('[data-clear-override="systemPrompt"]').click();
  const clearedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('清空') && m.includes('系统提示词')));
  h.check('显式清空 systemPrompt 覆盖 toast', Boolean(clearedToast), JSON.stringify(clearedToast));
  const clearPromptPut = lastConfigPut(calls, 'main');
  h.check(
    '清空覆盖 PUT body 恰好 8 件全量（systemPrompt:null，其余七件保持已保存当前值）',
    hasAllPutKeys(clearPromptPut) &&
      clearPromptPut.systemPrompt === null &&
      clearPromptPut.modelConfigKey === NEW_MODEL &&
      clearPromptPut.webSearchEnabled === true &&
      clearPromptPut.fetchUrlEnabled === true &&
      clearPromptPut.safetyCheckEnabled === false &&
      clearPromptPut.roundsLimit === 300 &&
      clearPromptPut.durationLimitMinutes === 0 &&
      clearPromptPut.promptTokensLimit === null,
    clearPromptPut ? JSON.stringify(clearPromptPut) : 'no clear PUT'
  );
  await sleep(500);
  h.check(
    '清空覆盖后回读：prompt 回落枚举默认原文、tag 变枚举默认、清空按钮消失、留痕 6 条',
    (await promptTextarea.inputValue()) === DEFAULT_PROMPT &&
      (await editCard.locator('.n-tag', { hasText: '枚举默认' }).count()) === 2 &&
      (await editCard.locator('.n-tag', { hasText: '已覆盖' }).count()) === 4 &&
      (await editCard.locator('[data-clear-override="systemPrompt"]').count()) === 0 &&
      (await traceCount(page)) === 6
  );

  /* ================= 6b. 上限三态：0 显式保留为 0、空输入传 null、未覆盖等于默认传 null ================= */
  await roundsInput.fill('0');
  await durationInput.fill('');
  await page.getByRole('button', { name: /保存配置/ }).click();
  const limitSavedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已保存') && m.includes('主智能体')));
  h.check('上限保存成功 toast', Boolean(limitSavedToast), JSON.stringify(limitSavedToast));
  const limitPut = lastConfigPut(calls, 'main');
  h.check(
    '上限 PUT 8 件全量：轮数 0 显式保留为 0、时长空输入传 null、提示词 Token 未覆盖默认传 null、安全开关 false 携带',
    hasAllPutKeys(limitPut) &&
      limitPut.roundsLimit === 0 &&
      limitPut.durationLimitMinutes === null &&
      limitPut.promptTokensLimit === null &&
      limitPut.safetyCheckEnabled === false &&
      limitPut.webSearchEnabled === true &&
      limitPut.fetchUrlEnabled === true &&
      limitPut.systemPrompt === null &&
      limitPut.modelConfigKey === NEW_MODEL,
    limitPut ? JSON.stringify(limitPut) : 'no limit PUT'
  );
  await sleep(500);
  const limitTraceText = await newestTraceText(page);
  h.check(
    '上限回读与留痕：轮数 0 呈「已覆盖」＋不限；时长回落 180 默认；痕 轮数 300→不限、时长 不限→（默认）',
    (await roundsInput.inputValue()) === '0' &&
      (await durationInput.inputValue()) === '180' &&
      (await editCard.locator('.n-tag', { hasText: '已覆盖' }).count()) === 3 &&
      (await editCard.locator('.n-tag', { hasText: '枚举默认' }).count()) === 3 &&
      (await editCard.locator('[data-clear-override="durationLimitMinutes"]').count()) === 0 &&
      limitTraceText.includes('轮数上限') &&
      limitTraceText.includes('不限') &&
      limitTraceText.includes('时长上限（分钟）') &&
      limitTraceText.includes('（默认）') &&
      (await traceCount(page)) === 7,
    `${limitTraceText} || inputs=${await roundsInput.inputValue()},${await durationInput.inputValue()}`
  );

  /* ================= 6c. 安全开关清空覆盖：回落默认开＋8 件全量 PUT ================= */
  await editCard.locator('[data-clear-override="safetyCheckEnabled"]').click();
  const safetyClearToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('清空') && m.includes('内容安全审核')));
  h.check('显式清空安全审核开关覆盖 toast', Boolean(safetyClearToast), JSON.stringify(safetyClearToast));
  const clearSafetyPut = lastConfigPut(calls, 'main');
  h.check(
    '清空安全开关覆盖 PUT 8 件全量（safetyCheckEnabled:null、其余保持当前值）',
    hasAllPutKeys(clearSafetyPut) &&
      clearSafetyPut.safetyCheckEnabled === null &&
      clearSafetyPut.systemPrompt === null &&
      clearSafetyPut.modelConfigKey === NEW_MODEL &&
      clearSafetyPut.webSearchEnabled === true &&
      clearSafetyPut.fetchUrlEnabled === true &&
      clearSafetyPut.roundsLimit === 0 &&
      clearSafetyPut.durationLimitMinutes === null &&
      clearSafetyPut.promptTokensLimit === null,
    clearSafetyPut ? JSON.stringify(clearSafetyPut) : 'no safety clear PUT'
  );
  await sleep(500);
  const safetyTraceText = await newestTraceText(page);
  h.check(
    '清空安全开关后回读：开关回开、tag 枚举默认、清空钮消失、痕渲染 关→开、痕 8 条',
    ((await safetySwitch.getAttribute('class')) ?? '').includes('n-switch--active') &&
      (await editCard.locator('[data-clear-override="safetyCheckEnabled"]').count()) === 0 &&
      (await editCard.locator('.n-tag', { hasText: '已覆盖' }).count()) === 2 &&
      (await editCard.locator('.n-tag', { hasText: '枚举默认' }).count()) === 4 &&
      safetyTraceText.includes('内容安全审核') &&
      safetyTraceText.includes('关') &&
      safetyTraceText.includes('开') &&
      !safetyTraceText.includes('轮数上限') &&
      (await traceCount(page)) === 8,
    safetyTraceText
  );

  /* ================= 7. executor 座：无覆盖行（23 件默认态）＋未覆盖默认传 null＋清空覆盖 ================= */
  await page.locator('.n-tabs-tab').filter({ hasText: 'run 执行体' }).click();
  await page.locator('textarea').first().waitFor({ timeout: 10000 });
  await sleep(500);
  h.check('切签加载 GET /agent-configs/executor', configGetCount(calls, 'executor') >= 1);
  const execCard = page.locator('.n-card').first();
  const execCardText = await execCard.textContent();
  h.check(
    'executor 无覆盖行：默认原文＋枚举默认×6＋已覆盖×0＋无清空覆盖钮＋从未配置＋留痕空态',
    (await execCard.locator('textarea').first().inputValue()) === skillFixtures.EXECUTOR_DEFAULT_PROMPT &&
      (await execCard.locator('.n-tag', { hasText: '枚举默认' }).count()) === 6 &&
      (await execCard.locator('.n-tag', { hasText: '已覆盖' }).count()) === 0 &&
      (await execCard.locator('[data-clear-override]').count()) === 0 &&
      execCardText.includes('从未配置') &&
      (await traceCount(page)) === 0,
    execCardText.slice(0, 160)
  );
  h.check(
    'executor 工具开关双开＋安全开关默认开＋三上限默认值（0／180／500000000）',
    ((await execCard.locator('[data-tool-switch="webSearchEnabled"] .n-switch').getAttribute('class')) ?? '').includes('n-switch--active') &&
      ((await execCard.locator('[data-tool-switch="fetchUrlEnabled"] .n-switch').getAttribute('class')) ?? '').includes('n-switch--active') &&
      ((await execCard.locator('[data-safety-switch="safetyCheckEnabled"] .n-switch').getAttribute('class')) ?? '').includes('n-switch--active') &&
      (await limitInput(execCard, 'roundsLimit').inputValue()) === '0' &&
      (await limitInput(execCard, 'durationLimitMinutes').inputValue()) === '180' &&
      (await limitInput(execCard, 'promptTokensLimit').inputValue()) === '500000000'
  );

  // 仅修改 executor 的 modelConfigKey：未覆盖默认字段全部传 null，安全开关与上限当前值不误改
  await chooseModelConfig(page, '强模型档');
  await page.getByRole('button', { name: /保存配置/ }).click();
  const execSavedToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已保存') && m.includes('run 执行体')));
  h.check('executor 保存成功 toast', Boolean(execSavedToast), JSON.stringify(execSavedToast));
  const execPutBody = lastConfigPut(calls, 'executor');
  h.check(
    'executor 8 件全量 PUT：未覆盖且等于默认传 null（prompt/三上限），model=pro，三开关 true 携带',
    hasAllPutKeys(execPutBody) &&
      execPutBody.systemPrompt === null &&
      execPutBody.modelConfigKey === 'pro' &&
      execPutBody.webSearchEnabled === true &&
      execPutBody.fetchUrlEnabled === true &&
      execPutBody.safetyCheckEnabled === true &&
      execPutBody.roundsLimit === null &&
      execPutBody.durationLimitMinutes === null &&
      execPutBody.promptTokensLimit === null,
    execPutBody ? JSON.stringify(execPutBody) : 'no executor PUT'
  );
  await sleep(500);
  const execSaveTrace = await newestTraceText(page);
  h.check(
    'executor 保存后：modelConfigKey 变已覆盖、余 5 件枚举默认、留痕 1 条仅模型配置变化',
    (await execCard.locator('.n-tag', { hasText: '已覆盖' }).count()) === 1 &&
      (await execCard.locator('.n-tag', { hasText: '枚举默认' }).count()) === 5 &&
      (await traceCount(page)) === 1 &&
      execSaveTrace.includes('模型配置') &&
      execSaveTrace.includes('（默认）') &&
      execSaveTrace.includes('pro') &&
      !execSaveTrace.includes('内容安全审核') &&
      !execSaveTrace.includes('上限'),
    execSaveTrace
  );

  // executor 显式清空 modelConfigKey 覆盖回落 flash
  await execCard.locator('[data-clear-override="modelConfigKey"]').click();
  await waitForMessage(page, msgs => msgs.some(m => m.includes('清空') && m.includes('模型配置')));
  await sleep(300);
  const execClearPut = lastConfigPut(calls, 'executor');
  h.check(
    'executor 显式清空 modelConfigKey 覆盖 PUT 8 件全量（model null＋其余保持）',
    hasAllPutKeys(execClearPut) &&
      execClearPut.systemPrompt === null &&
      execClearPut.modelConfigKey === null &&
      execClearPut.webSearchEnabled === true &&
      execClearPut.fetchUrlEnabled === true &&
      execClearPut.safetyCheckEnabled === true &&
      execClearPut.roundsLimit === null &&
      execClearPut.durationLimitMinutes === null &&
      execClearPut.promptTokensLimit === null,
    execClearPut ? JSON.stringify(execClearPut) : 'no executor clear PUT'
  );
  await sleep(500);
  h.check(
    'executor 清空后回落 flash＋枚举默认×6＋留痕 2 条',
    (await execCard.locator('.n-select').first().textContent()).includes('flash') &&
      (await execCard.locator('.n-tag', { hasText: '枚举默认' }).count()) === 6 &&
      (await traceCount(page)) === 2
  );

  /* ================= 8. 回 main 座回滚：8 件 old 快照 PUT 写回 ================= */
  await page.locator('.n-tabs-tab').filter({ hasText: '主智能体' }).click();
  await page.locator('.n-timeline-item').first().waitFor({ timeout: 10000 });
  await sleep(500);
  h.check('回签重挂回读（main 痕 8 条）', (await traceCount(page)) === 8, `实际 ${await traceCount(page)} 条`);
  // 最新痕是清空安全开关（oldSafetyCheckEnabled=false, oldRoundsLimit=0, 其余 old 快照）
  await page.locator('.n-timeline-item').first().locator('.n-button', { hasText: '回滚' }).click();
  await sleep(300);
  h.check('回滚二次确认弹窗（$dialog.warning）', (await page.locator('.n-dialog').count()) === 1);
  await page.locator('.n-dialog').getByRole('button', { name: /确\s*认/ }).click();
  const rollbackToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('已回滚')));
  h.check('回滚成功 toast', Boolean(rollbackToast), JSON.stringify(rollbackToast));
  await sleep(300);
  const rollbackBody = lastConfigPut(calls, 'main');
  h.check(
    '回滚 PUT body 恰好 8 件全量（old 八件快照写回：安全 false、轮数 0、时长/提示词 null）',
    hasAllPutKeys(rollbackBody) &&
      rollbackBody.systemPrompt === null &&
      rollbackBody.modelConfigKey === NEW_MODEL &&
      rollbackBody.webSearchEnabled === true &&
      rollbackBody.fetchUrlEnabled === true &&
      rollbackBody.safetyCheckEnabled === false &&
      rollbackBody.roundsLimit === 0 &&
      rollbackBody.durationLimitMinutes === null &&
      rollbackBody.promptTokensLimit === null,
    rollbackBody ? JSON.stringify(rollbackBody) : 'no rollback PUT'
  );
  await sleep(500);
  h.check(
    '回滚后回读：安全开关回关（已覆盖）＋留痕 9 条',
    !((await page.locator('[data-safety-switch="safetyCheckEnabled"] .n-switch').getAttribute('class')) ?? '').includes('n-switch--active') &&
      (await page.locator('.n-card').first().locator('.n-tag', { hasText: '已覆盖' }).count()) === 3 &&
      (await traceCount(page)) === 9
  );
  h.check(
    '多次切签仍共享页面级一次模型配置清单',
    calls.filter(c => c.method === 'GET' && c.path === '/aiplatform/model-configs').length === 1
  );

  /* ================= 9. 边缘调用点：四把含 refinement 删 precheck＋窄写＋新件缺省不脏显 ================= */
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
  const edgeTraceText = (await namingCard.locator('.n-timeline-item').first().textContent()) ?? '';
  h.check(
    '边缘留痕同形渲染 modelConfigKey old/new＋操作者；新件恒缺省态不显示为变化',
    edgeTraceText.includes('模型配置') &&
      edgeTraceText.includes('（默认）') &&
      edgeTraceText.includes('pro') &&
      edgeTraceText.includes('运营·智能体管理员') &&
      !edgeTraceText.includes('内容安全审核') &&
      !edgeTraceText.includes('轮数上限') &&
      !edgeTraceText.includes('时长上限') &&
      !edgeTraceText.includes('提示词 Token 上限'),
    edgeTraceText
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

  /* ================= 10. 工具面签：main＋executor 两行槽位＋槽位级写口＋loading 隔离 ================= */
  await page.locator('.n-tabs-tab').filter({ hasText: '工具面' }).click();
  await page.locator('.n-data-table-tbody .n-data-table-tr').first().waitFor({ timeout: 15000 });
  await sleep(500);
  const blockTitles = await page.locator('.n-tab-pane .n-card .n-card-header__main').allTextContents();
  h.check(
    '工具面两行槽位：标题直读 slotName（主智能体 / run 执行体；无子智能体槽）',
    blockTitles.length === 2 &&
      blockTitles[0].includes('主智能体') &&
      blockTitles[1].includes('run 执行体') &&
      !blockTitles.some(b => b.includes('子智能体') || b.includes('生成内核标题硬编码')),
    JSON.stringify(blockTitles)
  );
  const mainSlot = slotScope(page, 'main');
  const executorSlot = slotScope(page, 'executor');
  h.check(
    '两行各自渲染清单（main 8 件含 read_document，executor 2 件同名增强）',
    (await mainSlot.locator('.n-data-table-tbody .n-data-table-tr').count()) === 8 &&
      (await executorSlot.locator('.n-data-table-tbody .n-data-table-tr').count()) === 2 &&
      (await toolRow(mainSlot, 'read_document').count()) === 1 &&
      (await toolRow(executorSlot, 'fetch_url').count()) === 1 &&
      (await toolRow(executorSlot, 'web_search').count()) === 1,
    `main=${await mainSlot.locator('.n-data-table-tbody .n-data-table-tr').count()} executor=${await executorSlot.locator('.n-data-table-tbody .n-data-table-tr').count()}`
  );
  const toolPaneText = await page.locator('.n-tab-pane').textContent();
  h.check('kind tag 端侧映射（骨架/增强）', toolPaneText.includes('骨架') && toolPaneText.includes('增强'));
  h.check(
    '骨架行 switch disabled 恒开（ask_user、read_document）',
    (await toolRow(mainSlot, 'ask_user').locator('.n-switch--disabled.n-switch--active').count()) === 1 &&
      (await toolRow(mainSlot, 'read_document').locator('.n-switch--disabled.n-switch--active').count()) === 1
  );

  const mainWsRow = toolRow(mainSlot, 'web_search');
  const mainFuRow = toolRow(mainSlot, 'fetch_url');
  const execWsRow = toolRow(executorSlot, 'web_search');
  const execFuRow = toolRow(executorSlot, 'fetch_url');
  h.check(
    '增强件挂载态与各自槽位配置存储态同源（两行两件均开）',
    (await mainWsRow.locator('.n-switch--active').count()) === 1 &&
      (await mainFuRow.locator('.n-switch--active').count()) === 1 &&
      (await execWsRow.locator('.n-switch--active').count()) === 1 &&
      (await execFuRow.locator('.n-switch--active').count()) === 1
  );
  h.check(
    '增强行 switch 可操作（toggle 码门控下 enabled）',
    (await mainFuRow.locator('.n-switch:not(.n-switch--disabled)').count()) === 1 &&
      (await execFuRow.locator('.n-switch:not(.n-switch--disabled)').count()) === 1
  );

  // 槽位级即时开关＋loading 互不串：executor web_search 关（延迟响应时仅 executor 行 loading）
  state.delayNextAgentToolToggleMs = 800;
  await execWsRow.locator('.n-switch').click();
  await sleep(180);
  const execWsLoading = ((await execWsRow.locator('.n-switch').getAttribute('class')) ?? '').includes('n-switch--loading');
  const mainWsLoading = ((await mainWsRow.locator('.n-switch').getAttribute('class')) ?? '').includes('n-switch--loading');
  h.check('同名工具 loading 互不串：executor 行 loading，main 行不 loading', execWsLoading && !mainWsLoading, `exec=${execWsLoading} main=${mainWsLoading}`);
  const toggleToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('web_search') && m.includes('关闭')));
  h.check('开关成功 toast（工具名＋目标态）', Boolean(toggleToast), JSON.stringify(toggleToast));
  await sleep(500);
  const execWsBody = lastToolPut(calls, 'executor', 'web_search');
  h.check(
    '槽位写口 PUT /agent-tools/executor/web_search 体含 {enabled:false}',
    Boolean(execWsBody) && execWsBody.enabled === false,
    JSON.stringify(execWsBody)
  );
  h.check(
    'executor web_search 生效关、main 同名 web_search 仍开（两行开关独立）',
    (await execWsRow.locator('.n-switch--active').count()) === 0 && (await mainWsRow.locator('.n-switch--active').count()) === 1
  );

  // 关 main fetch_url → 仅 main 行变、executor 同名 fetch_url 仍开
  await mainFuRow.locator('.n-switch').click();
  const mainFuToast = await waitForMessage(page, msgs => msgs.some(m => m.includes('fetch_url') && m.includes('关闭')));
  h.check('main fetch_url 开关成功 toast', Boolean(mainFuToast), JSON.stringify(mainFuToast));
  await sleep(500);
  const mainFuBody = lastToolPut(calls, 'main', 'fetch_url');
  h.check(
    '槽位写口 PUT /agent-tools/main/fetch_url 体含 {enabled:false}',
    Boolean(mainFuBody) && mainFuBody.enabled === false,
    JSON.stringify(mainFuBody)
  );
  h.check(
    'main fetch_url 生效关、executor 同名 fetch_url 仍开（两行开关独立）',
    (await mainFuRow.locator('.n-switch--active').count()) === 0 && (await execFuRow.locator('.n-switch--active').count()) === 1
  );

  /* ================= 10b. 工具开关失败透传：PRJ_034/037/035/036，受控开关状态不回弹 ================= */
  state.failNextAgentToolError = 'PRJ_034';
  await mainWsRow.locator('.n-switch').click();
  const tool034 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_034')));
  h.check(
    '工具开关失败 400 PRJ_034 原文透传且受控开关不回弹（main web_search 仍开）',
    Boolean(tool034) && (await mainWsRow.locator('.n-switch--active').count()) === 1,
    JSON.stringify(tool034)
  );

  state.failNextAgentToolError = 'PRJ_037';
  await execFuRow.locator('.n-switch').click();
  const tool037 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_037')));
  h.check(
    '工具开关失败 400 PRJ_037 原文透传且受控开关不回弹（executor fetch_url 仍开）',
    Boolean(tool037) && (await execFuRow.locator('.n-switch--active').count()) === 1,
    JSON.stringify(tool037)
  );

  state.failNextAgentToolError = 'PRJ_035';
  await mainFuRow.locator('.n-switch').click();
  const tool035 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_035')));
  h.check(
    '工具开关失败 404 PRJ_035 原文透传且受控开关不回弹（main fetch_url 仍关）',
    Boolean(tool035) && (await mainFuRow.locator('.n-switch--active').count()) === 0,
    JSON.stringify(tool035)
  );

  state.failNextAgentToolError = 'PRJ_036';
  await execWsRow.locator('.n-switch').click();
  const tool036 = await waitForMessage(page, msgs => msgs.some(m => m.includes('PRJ_036')));
  h.check(
    '工具开关失败 403 PRJ_036 原文透传且受控开关不回弹（executor web_search 仍关）',
    Boolean(tool036) && (await execWsRow.locator('.n-switch--active').count()) === 0,
    JSON.stringify(tool036)
  );

  const toolPuts = calls.filter(c => c.method === 'PUT' && c.path.startsWith('/aiplatform/agent-tools/'));
  h.check(
    '工具开关全程走槽位路径 /agent-tools/{slot}/{toolName}（零旧单段路径）',
    toolPuts.length === 6 &&
      toolPuts.every(c => /^\/aiplatform\/agent-tools\/(main|executor)\/(web_search|fetch_url)$/.test(c.path)),
    JSON.stringify(toolPuts.map(c => c.path))
  );

  /* ================= 11. 权限码门控（#135 收拢）：缺 agent-config:write 码时增强工具禁用 ================= */
  const noToggleCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  try {
    const noTogglePage = await noToggleCtx.newPage();
    const noToggleMock = await installAiplatformMocks(noTogglePage, {
      order: orderFixtures,
      skill: skillFixtures,
      modelConfig: modelConfigFixtures,
      authOverride: {
        roleCodes: ['OPERATOR'],
        permissions: [
          { code: 'admin:aiplatform:order:read', name: 'AI 平台 / 订单查看' },
          { code: 'admin:aiplatform:agent-config:read', name: 'AI 平台 / 智能体配置查看' },
          { code: 'admin:aiplatform:model-config:read', name: 'AI 平台 / 模型配置查看' }
        ]
      }
    });
    await noTogglePage.goto(`${BASE}/auth/login`);
    await noTogglePage.getByPlaceholder('请输入用户名').fill('operator');
    await noTogglePage.getByPlaceholder('请输入密码').fill('Hcy@2026');
    await noTogglePage.getByRole('button', { name: /确\s*认/ }).click();
    await noTogglePage.waitForURL(/\/workbench/, { timeout: 15000 });
    await noTogglePage.goto(`${BASE}/aiplatform/agent/config`);
    await noTogglePage.locator('.n-tabs-tab').filter({ hasText: '工具面' }).click();
    await noTogglePage.locator('.n-data-table-tbody .n-data-table-tr').first().waitFor({ timeout: 15000 });
    await sleep(400);
    const noToggleMain = slotScope(noTogglePage, 'main');
    const noToggleExec = slotScope(noTogglePage, 'executor');
    const enhancementRows = [
      toolRow(noToggleMain, 'web_search'),
      toolRow(noToggleMain, 'fetch_url'),
      toolRow(noToggleExec, 'web_search'),
      toolRow(noToggleExec, 'fetch_url')
    ];
    const enhancementDisabled = await Promise.all(
      enhancementRows.map(async row => (await row.locator('.n-switch--disabled').count()) === 1)
    );
    h.check(
      '缺 agent-config:write 码（工具开关并入该写码）：四件增强工具开关均 disabled（不可操作）',
      enhancementDisabled.every(Boolean),
      JSON.stringify(enhancementDisabled)
    );
    await enhancementRows[0].locator('.n-switch').click({ force: true }).catch(() => {});
    await sleep(300);
    h.check(
      '缺 agent-config:write 码点击增强开关零写请求',
      noToggleMock.calls.filter(c => c.method === 'PUT' && c.path.startsWith('/aiplatform/agent-tools/')).length === 0
    );
  } finally {
    await noToggleCtx.close();
  }

  /* ================= 12. 全局零退役端点请求 ================= */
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
