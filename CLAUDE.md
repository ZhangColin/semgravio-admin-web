# semgravio-admin-web（语义引力）

前端项目，基于 Soybean Admin v2.2（Vue3 + Vite + NaiveUI）。品牌：英文 `Semgravio` / 中文「语义引力」——全仓不得出现旧品牌名（2026-10-30 已整体改名）。

## 技术栈

- Soybean Admin v2.2：Vue 3 / Vite 8 / TypeScript（strict）/ Naive UI / Pinia / UnoCSS
- 路由：`@elegant-router/vue`（文件式路由；支持 `static` / `dynamic` 两种鉴权路由模式，由 `VITE_AUTH_ROUTE_MODE` 控制）
- 请求：`@sa/axios`（封装的 axios，flat request 返回 `{ data, error }`）
- 包管理：pnpm（workspace monorepo，`packages/*` 为 `@sa/*` 内部包）
- 路径别名：`@/*` → `./src/*`

## 常用命令

- 开发：`pnpm dev`（端口 3001，与后端 CORS 放行一致；mode `test`）
- 构建：`pnpm build`（prod）
- 代码检查：`pnpm lint`（`oxlint --fix && eslint --fix`）
- 类型检查：`pnpm typecheck`（`vue-tsc`）
- 路由生成：`pnpm gen-route`（新增 `src/views/**` 页面后跑）

## 编码规范

- 组件：Vue 3 `<script setup lang="ts">` + 组合式 API
- 状态管理：Pinia store，放 `src/store/modules/`
- 样式：UnoCSS 原子类；图标走 iconify（`<SvgIcon icon="..."/>`）
- 请求：统一经 `src/service/request`（`@sa/axios` 封装），业务 API 放 `src/service/api/`——**不直接 fetch**。dev 经 Vite 反代（`/proxy-default` → `VITE_SERVICE_BASE_URL`）打后端。
- 后端契约：`ApiResponse{code,message,data,requestId,errors}`，`code` = HTTP 状态码本身（200=成功）；**业务错以 HTTP 非 2xx 返回**，走 axios error 拦截器 `onError`（见 [docs/adr/0001](docs/adr/0001-error-handling-in-onerror.md)——`onBackendFail` 对本后端是死代码）。
- Long / 雪花 id 后端序列化为**字符串**，前端按 `string` 处理防精度丢失。

## Agent skills

### Issue tracker

Issues are tracked as GitHub issues in this repo (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-label vocabulary (needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context — one `GLOSSARY.md` + `docs/adr/` at the repo root. See `docs/agents/domain.md`.


## 平台架构上下文
本应用（admin-web）是统一后台前端（应用层），内部门户 SPA。完整架构与决策在兄弟仓库 ../semgravio-architecture/（起步包 docs/starters/admin-web.md）。

稳定不变式（务必遵守）：
- 前端不直接调各能力域——经 admin 后端 BFF 聚合（前端只调 admin 后端）。
- 权限控制用登录已拉取的 `permissions`/`roleCodes`（Soybean：`useAuth().hasAuth(code)` + `v-if`），别在 UI 硬编码角色判断。
- 鉴权链路：`/auth/login` 取 token（`localStg` 存）→ `/auth/current` 取 `{user,roleCodes,permissions,menus}` → 映射进 auth store；路由守卫在 `router.beforeEach`（`src/router/guard/route.ts`）读 token 判登录。
- 新页（部门/岗位/财务视图）跟 admin 后端新增同步。

当前进度（Soybean 重写后）：T1 登录闭环已打通（#12 / commit `73f1643`）；T2 用户管理页已打通（tracer bullet——搬 example 外壳 + 自写 CRUD + 改 defaultTransform，建立整套 CRUD 适配范式，详见 GLOSSARY.md「T2 用户管理页」）；T3 角色管理页已打通（含分配菜单/权限，REQ-7 已修）。**动态菜单 T2 已翻 `VITE_AUTH_ROUTE_MODE=dynamic`**（#22——sidebar 导航由 `GET /menus/my` 驱动，static 代码全保留、翻回 env 即回退；非超管矩阵 + 菜单页 toast = #23）。**aiplatform 域 A 批＋B 批对接已交付并真链联调收口**（#79/#80，2026-11-04——合同六态/付款核验/生产承接/模型通道·档位/智能体配置档位化；mock E2E 全绿＋真链 35 端点全触达＋UI 33/33，详见 GLOSSARY「#79/#80 联调收口」段）。**平台「从零重设」追平批次（#110，子票 #111–#119）已全量落地并收口**（2026-12-05——模型档位改名模型配置、技能草稿／指派预检／设计资产包下线、智能体配置收两座、候选队列抽屉、账户运营五操作挂项目抽屉、飞轮三个数页、知识观测页；mock E2E 19 域 1148/1148；真链遗留两项与线上发版待办见 GLOSSARY「#110 批次收口」段）。**对接 #149 追平批次（#122，子票 #123–#131）已全量落地并收口**（2026-12-15——供应商账号改名＋余额提醒、能力配置页、审核计数页、智能体配置安全开关／三上限／工具双槽位、模型配置输入模态、单价表计费项、成本按计费项；mock E2E 22 域 1479/1479；本地真链 130 端点对账／20 叶／86 码，真链缺口与线上发版待办见 GLOSSARY「#122 批次收口」段）。**对接 #160 统一后台 AI 平台运营面重设计批次（#133，子票 #134–#147）已全量落地并收口**（2026-12-30——工作台取代旧首页 mock 看板、平台用户页＋用户详情独立页、余额与流水页、待核验付款清单；菜单重组为工作台＋AI 平台 5 目录 19 叶，退役三叶并入页签；权限码 87→46；项目／订单／合同／供应商账号／技能／模型配置／能力配置／智能体配置改独立详情页；全站 keyword／项目可搜索下拉／关联可点击跳转／元金额输入；mock E2E 22 域 2159/2159；本地真链 142 端点逐操作对账、36 条深链零 pageerror；线上已发 2026-12-30 `v2026.12.30.1`——线上复测 39 条深链零 pageerror、菜单 30 叶路由键全覆盖，真链缺口见 GLOSSARY「#133 批次收口」段）。工作台已取代旧首页 mock 看板；菜单/部门/岗位/财务未做。

深度（平台自带应用定位）：读架构仓库 architecture.md §5.3、CONTEXT.md，以及 admin 后端起步包 docs/starters/admin.md（契约 + 必修 bug）。
本项目自己的设计演进 → 本项目的 GLOSSARY.md + docs/adr/。
